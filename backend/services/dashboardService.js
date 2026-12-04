import { supabase } from '../config/supabase.js';
import { getShopifyClientForUser } from './shopifyClient.js';
import { ensureMerchantStore, getAllStoreModuleConfigs, isMissingTableError } from './storeService.js';

function formatInr(num) {
  return `₹${Math.round(Number(num) || 0).toLocaleString('en-IN')}`;
}

function formatDuration(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m} min ${rem} s`;
}

function pctChange(curr, prev) {
  if (!prev) return { delta: curr > 0 ? '100.00%' : '0.00%', positive: true };
  const diff = ((curr - prev) / prev) * 100;
  return {
    delta: `${diff.toFixed(2)}%`,
    positive: diff >= 0,
  };
}

function formatShortDate(dateObj) {
  return dateObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

async function fetchRecentShopifyOrdersWindow(userId, sinceIso) {
  try {
    const client = await getShopifyClientForUser(userId);
    const queryStr = `created_at:>=${sinceIso}`;
    const data = await client.graphql(
      `query DashboardOrders($q: String!) {
        orders(first: 150, sortKey: CREATED_AT, reverse: true, query: $q) {
          edges {
            node {
              id
              name
              createdAt
              displayFinancialStatus
              displayFulfillmentStatus
              paymentGatewayNames
              discountCodes
              totalPriceSet { shopMoney { amount currencyCode } }
              customer { firstName lastName email phone }
            }
          }
        }
      }`,
      { q: queryStr }
    );
    return { orders: (data?.orders?.edges || []).map((e) => e.node), protectedDataPending: false };
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    const isPcd = msg.includes('not approved to access') || msg.includes('protected customer data');
    if (err.code !== 'SHOPIFY_NOT_CONNECTED' && !isPcd) {
      console.warn('[dashboardService] Live Shopify orders skipped:', err.message);
    }
    return { orders: [], protectedDataPending: isPcd };
  }
}

export async function getDashboardOverviewFromLive(user, rangeKey = '7d') {
  const store = await ensureMerchantStore(user);
  if (!store || store.missingSchema) {
    return { missingSchema: true, store: null };
  }

  const windowDays = rangeKey === '30d' ? 30 : 7;
  const now = new Date();
  const currStart = new Date(now);
  currStart.setUTCDate(currStart.getUTCDate() - windowDays);
  currStart.setUTCHours(0, 0, 0, 0);

  const prevStart = new Date(currStart);
  prevStart.setUTCDate(prevStart.getUTCDate() - windowDays);

  const [sessionsRes, shopifyRes, configs] = await Promise.all([
    supabase
      .from('checkout_sessions')
      .select('*')
      .eq('store_id', store.id)
      .gte('created_at', prevStart.toISOString())
      .order('created_at', { ascending: false }),
    store.shopify_connected
      ? fetchRecentShopifyOrdersWindow(user.id, prevStart.toISOString())
      : Promise.resolve({ orders: [], protectedDataPending: false }),
    getAllStoreModuleConfigs(store.id),
  ]);

  if (sessionsRes.error && isMissingTableError(sessionsRes.error)) {
    return { missingSchema: true, store: null };
  }

  const shopifyOrders = shopifyRes?.orders || [];
  const protectedDataPending = Boolean(shopifyRes?.protectedDataPending);
  const sessions = sessionsRes.data || [];
  const currSessions = sessions.filter((s) => new Date(s.created_at) >= currStart);
  const prevSessions = sessions.filter((s) => new Date(s.created_at) < currStart);

  const currOrders = shopifyOrders.filter((o) => new Date(o.createdAt) >= currStart);
  const prevOrders = shopifyOrders.filter((o) => new Date(o.createdAt) < currStart);

  const getAmt = (o) => Number(o?.totalPriceSet?.shopMoney?.amount || 0);
  const currSalesSum = currOrders.reduce((sum, o) => sum + getAmt(o), 0);
  const prevSalesSum = prevOrders.reduce((sum, o) => sum + getAmt(o), 0);

  const currOrderCount = currOrders.length;
  const prevOrderCount = prevOrders.length;
  const currAov = currOrderCount ? currSalesSum / currOrderCount : 0;
  const prevAov = prevOrderCount ? prevSalesSum / prevOrderCount : 0;
  const currRpv = currSessions.length ? currSalesSum / currSessions.length : 0;
  const prevRpv = prevSessions.length ? prevSalesSum / prevSessions.length : 0;

  const buckets = 8;
  const bucketSpanMs = ((windowDays + 1) * 86400000) / buckets;
  const currSeriesSales = Array(buckets).fill(0);
  const prevSeriesSales = Array(buckets).fill(0);
  const currSeriesOrders = Array(buckets).fill(0);
  const bucketDates = [];

  for (let b = 0; b < buckets; b++) {
    bucketDates.push(formatShortDate(new Date(currStart.getTime() + b * bucketSpanMs)));
  }

  const bucketIndex = (ts, startMs) =>
    Math.min(buckets - 1, Math.max(0, Math.floor((new Date(ts).getTime() - startMs) / bucketSpanMs)));

  for (const o of currOrders) {
    const idx = bucketIndex(o.createdAt, currStart.getTime());
    currSeriesSales[idx] += getAmt(o);
    currSeriesOrders[idx] += 1;
  }
  for (const o of prevOrders) {
    const idx = bucketIndex(o.createdAt, prevStart.getTime());
    prevSeriesSales[idx] += getAmt(o);
  }

  const maxSeriesVal = Math.max(...currSeriesSales, ...prevSeriesSales, 0);
  const maxY = maxSeriesVal > 0 ? Math.ceil((maxSeriesVal * 1.15) / 5000) * 5000 : 10000;

  // Funnel from real checkout_sessions (0 if no sessions yet — NO dummy numbers)
  const stageRanks = { started: 1, login: 2, address: 3, payment: 4, purchased: 5 };
  const totalSess = currSessions.length;
  const atLeast = (minRank) =>
    currSessions.filter((s) => (stageRanks[s.funnel_stage] || 1) >= minRank).length;

  const funnel = [
    { stage: 'Checkout', count: totalSess, pct: totalSess ? '100%' : '0%' },
    {
      stage: 'Login',
      count: atLeast(2),
      pct: totalSess ? `${Math.round((atLeast(2) / totalSess) * 100)}%` : '0%',
    },
    {
      stage: 'Address',
      count: atLeast(3),
      pct: totalSess ? `${Math.round((atLeast(3) / totalSess) * 100)}%` : '0%',
    },
    {
      stage: 'Payment',
      count: atLeast(4),
      pct: totalSess ? `${Math.round((atLeast(4) / totalSess) * 100)}%` : '0%',
    },
    {
      stage: 'Processing',
      count: atLeast(4),
      pct: totalSess ? `${Math.round((atLeast(4) / totalSess) * 100)}%` : '0%',
    },
    {
      stage: 'Orders',
      count: currOrderCount,
      pct: totalSess ? `${Math.round((currOrderCount / totalSess) * 100)}%` : '0%',
    },
  ];

  // Payment methods breakdown from real Shopify orders
  const methodCounts = { UPI: 0, Card: 0, 'Net Banking': 0 };
  for (const o of currOrders) {
    const gw = (o.paymentGatewayNames || []).join(' ').toLowerCase();
    if (gw.includes('upi')) methodCounts.UPI += 1;
    else if (gw.includes('netbank')) methodCounts['Net Banking'] += 1;
    else if (gw.includes('card') || gw.includes('razorpay') || gw.includes('cashfree') || gw.includes('shopify')) {
      methodCounts.Card += 1;
    }
  }
  const totalPm = Object.values(methodCounts).reduce((a, b) => a + b, 0);
  const paymentMethods = [
    { label: 'UPI', pct: totalPm ? Math.round((methodCounts.UPI / totalPm) * 1000) / 10 : 0, color: '#10B981' },
    { label: 'Card', pct: totalPm ? Math.round((methodCounts.Card / totalPm) * 1000) / 10 : 0, color: '#2563EB' },
    { label: 'Net Banking', pct: totalPm ? Math.round((methodCounts['Net Banking'] / totalPm) * 1000) / 10 : 0, color: '#F59E0B' },
  ];

  // Discount stats from real Shopify orders
  const withDiscountCount = currOrders.filter((o) => (o.discountCodes || []).length > 0).length;
  const withoutDiscountCount = Math.max(0, currOrderCount - withDiscountCount);

  // Recent orders mapped cleanly (empty array if 0 orders)
  const recentOrders = currOrders.slice(0, 10).map((o) => {
    const rawId = String(o.id || '').split('/').pop();
    const customerName = [o.customer?.firstName, o.customer?.lastName].filter(Boolean).join(' ') || 'Guest Shopper';
    return {
      id: rawId,
      orderNumber: o.name,
      customer: customerName,
      email: o.customer?.email || '',
      phone: o.customer?.phone || '',
      method: (o.paymentGatewayNames || [])[0] || 'Shopify',
      paymentMode: 'PREPAID',
      amount: formatInr(getAmt(o)),
      rawAmount: getAmt(o),
      status: o.displayFinancialStatus || 'Pending',
      fulfillmentStatus: o.displayFulfillmentStatus || 'Unfulfilled',
      latency: '—',
      date: new Date(o.createdAt).toLocaleString('en-IN'),
    };
  });

  // Abandoned checkouts from real checkout_sessions
  const abandonedCheckouts = currSessions
    .filter((s) => s.status === 'ABANDONED')
    .slice(0, 10)
    .map((s) => ({
      id: s.shopify_checkout_token || s.id.slice(0, 8),
      customer: s.shopper_name || s.shopper_phone || 'Shopper',
      cart: formatInr(s.cart_total_inr),
      stage: s.funnel_stage,
      risk: 'Low',
      recoveryStatus: 'Pending',
    }));

  const salesDelta = pctChange(currSalesSum, prevSalesSum);
  const aovDelta = pctChange(currAov, prevAov);
  const rpvDelta = pctChange(currRpv, prevRpv);
  const ordersDelta = pctChange(currOrderCount, prevOrderCount);

  // Real Sales Channels aggregated from checkout_sessions.utm_source
  const channelColors = {
    facebook: '#1877F2',
    google: '#EA4335',
    instagram: '#E1306C',
    direct: '#2B1600',
  };
  const chMap = {};
  for (const s of currSessions) {
    const src = String(s.utm_source || 'direct').trim().toLowerCase() || 'direct';
    if (!chMap[src]) {
      chMap[src] = {
        name: src === 'direct' ? 'Direct Store' : src.charAt(0).toUpperCase() + src.slice(1),
        color: channelColors[src] || '#A76F2E',
        sessions: 0,
        orders: 0,
        salesRaw: 0,
      };
    }
    chMap[src].sessions += 1;
    if (s.status === 'CONVERTED') {
      chMap[src].orders += 1;
      chMap[src].salesRaw += Number(s.cart_total_inr || 0);
    }
  }
  const channels = Object.values(chMap).map((c) => ({
    name: c.name,
    color: c.color,
    sessions: c.sessions,
    orders: c.orders,
    sales: formatInr(c.salesRaw),
    conv: c.sessions ? `${((c.orders / c.sessions) * 100).toFixed(2)}%` : '0.00%',
  }));

  // Real active gateways configured in Settings -> Payments + latency from checkout_sessions
  const activeGws = (configs?.payment_gateways?.gateways || []).filter((g) => g.active);
  const latencySamples = currSessions.map((s) => Number(s.auth_latency_ms || 0)).filter((v) => v > 0);
  const avgLatencyMs = latencySamples.length
    ? Math.round(latencySamples.reduce((a, b) => a + b, 0) / latencySamples.length)
    : 0;
  const totalGwTx = currSessions.filter((s) => s.payment_gateway).length;
  const gateways = activeGws.map((g) => {
    const matchedTx = currSessions.filter(
      (s) => String(s.payment_gateway || '').toLowerCase() === String(g.id).toLowerCase()
    ).length;
    const sharePct = totalGwTx ? Math.round((matchedTx / totalGwTx) * 100) : Math.round(100 / activeGws.length);
    return {
      name: g.name,
      uptime: '100.0%',
      share: `${sharePct}%`,
      active: true,
    };
  });

  return {
    missingSchema: false,
    store,
    cockpit: {
      dataSource: store.shopify_connected ? 'shopify_live' : 'shopify_unconnected',
      shopifyConnected: Boolean(store.shopify_connected),
      protectedDataPending,
      storeName: store.store_name || 'My Store',
      storeDomain: store.shopify_domain || store.custom_domain || 'Not connected',
      plan: user.plan || store.plan_tier || 'STARTER',
      availableCredits: formatInr(store.credits_balance_inr || 0),
      avgCheckoutLatency: `${(avgLatencyMs / 1000).toFixed(2)}s`,
      analytics: {
        label: `${bucketDates[0]} - ${bucketDates[bucketDates.length - 1]}`,
        prevLabel: `Prev ${windowDays}d`,
        currLegend: `${bucketDates[0]} - ${bucketDates[bucketDates.length - 1]}`,
        netSales: {
          value: formatInr(currSalesSum),
          delta: salesDelta.delta,
          positive: salesDelta.positive,
          previous: formatInr(prevSalesSum),
          maxY,
          current: currSeriesSales.map((v) => Math.round(v)),
          prev: prevSeriesSales.map((v) => Math.round(v)),
          xLabels: [bucketDates[0], bucketDates[2], bucketDates[4], bucketDates[6]],
          dates: bucketDates,
        },
        aov: {
          value: formatInr(currAov),
          delta: aovDelta.delta,
          positive: aovDelta.positive,
          current: currSeriesSales.slice(0, 7).map((v) => Math.round(v)),
          prev: prevSeriesSales.slice(0, 7).map((v) => Math.round(v)),
        },
        rpv: {
          value: formatInr(currRpv),
          delta: rpvDelta.delta,
          positive: rpvDelta.positive,
          current: Array(7).fill(Math.round(currRpv)),
          prev: Array(7).fill(Math.round(prevRpv)),
        },
        totalOrders: {
          value: String(currOrderCount),
          delta: ordersDelta.delta,
          positive: ordersDelta.positive,
          series: currSeriesOrders,
        },
        avgSession: formatDuration(0),
        funnel,
        discount: {
          lift: withDiscountCount ? '100.00%' : '0.00%',
          withCoupons: {
            conversions: withDiscountCount ? '100.00%' : '0.00%',
            orders: withDiscountCount,
            sessions: withDiscountCount,
          },
          withoutCoupons: {
            conversions: withoutDiscountCount && totalSess ? `${((withoutDiscountCount / totalSess) * 100).toFixed(2)}%` : '0.00%',
            orders: withoutDiscountCount,
            sessions: Math.max(0, totalSess - withDiscountCount),
          },
        },
        channels,
        paymentMethods,
      },
      recentOrders,
      abandonedCheckouts,
      coupons: [],
      gateways,
    },
  };
}
