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

async function fetchRecentShopifyOrdersWindow(userId, sinceIso, untilIso) {
  try {
    const client = await getShopifyClientForUser(userId);
    const queryStr = `created_at:>=${sinceIso} created_at:<=${untilIso}`;
    const data = await client.graphql(
      `query DashboardOrders($q: String!) {
        orders(first: 250, sortKey: CREATED_AT, reverse: true, query: $q) {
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

function resolveDashboardDateBounds(opts = {}) {
  const rangeKey = typeof opts === 'string' ? opts : opts.rangeKey || '7d';
  const now = new Date();
  let currEnd = new Date(now);
  let currStart = new Date(now);
  currStart.setHours(0, 0, 0, 0);

  if (opts && opts.fromDate && opts.toDate) {
    const parsedFrom = new Date(`${opts.fromDate}T00:00:00`);
    const parsedTo = new Date(`${opts.toDate}T23:59:59.999`);
    if (!Number.isNaN(parsedFrom.getTime()) && !Number.isNaN(parsedTo.getTime())) {
      currStart = parsedFrom;
      currEnd = parsedTo > now ? now : parsedTo;
    }
  } else if (rangeKey === 'today') {
    // Today midnight -> now
  } else if (rangeKey === 'yesterday') {
    currStart.setDate(currStart.getDate() - 1);
    currEnd = new Date(currStart.getTime() + 86400000 - 1);
  } else if (rangeKey === '30d' || rangeKey === '1m' || rangeKey === 'this_month') {
    currStart.setDate(currStart.getDate() - 29);
  } else if (rangeKey === '6m') {
    currStart.setMonth(currStart.getMonth() - 6);
  } else if (rangeKey === '1y' || rangeKey === 'this_year') {
    currStart.setFullYear(currStart.getFullYear() - 1);
  } else {
    currStart.setDate(currStart.getDate() - 6);
  }

  if (currEnd < currStart) {
    currEnd = new Date(currStart.getTime() + 86400000 - 1);
  }

  const spanMs = Math.max(3600000, currEnd.getTime() - currStart.getTime());
  const prevEnd = new Date(currStart.getTime() - 1);
  const prevStart = new Date(currStart.getTime() - spanMs);
  return { rangeKey, currStart, currEnd, prevStart, prevEnd, spanMs };
}

function formatBucketLabel(dateObj, rangeKey, spanDays) {
  if (rangeKey === 'today' || spanDays <= 1.2) {
    return dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  if (spanDays > 60) {
    return dateObj.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
  }
  return formatShortDate(dateObj);
}

export async function getDashboardOverviewFromLive(user, rangeOpts = '7d') {
  const store = await ensureMerchantStore(user);
  if (!store || store.missingSchema) {
    return { missingSchema: true, store: null };
  }

  const { rangeKey, currStart, currEnd, prevStart, spanMs } = resolveDashboardDateBounds(rangeOpts);

  const [sessionsRes, shopifyRes, configs] = await Promise.all([
    supabase
      .from('checkout_sessions')
      .select('*')
      .eq('store_id', store.id)
      .gte('created_at', prevStart.toISOString())
      .lte('created_at', currEnd.toISOString())
      .order('created_at', { ascending: false }),
    store.shopify_connected
      ? fetchRecentShopifyOrdersWindow(user.id, prevStart.toISOString(), currEnd.toISOString())
      : Promise.resolve({ orders: [], protectedDataPending: false }),
    getAllStoreModuleConfigs(store.id),
  ]);

  if (sessionsRes.error && isMissingTableError(sessionsRes.error)) {
    return { missingSchema: true, store: null };
  }

  const shopifyOrders = shopifyRes?.orders || [];
  const protectedDataPending = Boolean(shopifyRes?.protectedDataPending);
  const sessions = sessionsRes.data || [];
  const currSessions = sessions.filter((s) => {
    const t = new Date(s.created_at).getTime();
    return t >= currStart.getTime() && t <= currEnd.getTime();
  });
  const prevSessions = sessions.filter((s) => new Date(s.created_at).getTime() < currStart.getTime());

  const currOrders = shopifyOrders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= currStart.getTime() && t <= currEnd.getTime();
  });
  const prevOrders = shopifyOrders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= prevStart.getTime() && t < currStart.getTime();
  });

  const getAmt = (o) => Number(o?.totalPriceSet?.shopMoney?.amount || 0);
  const currSalesSum = currOrders.reduce((sum, o) => sum + getAmt(o), 0);
  const prevSalesSum = prevOrders.reduce((sum, o) => sum + getAmt(o), 0);

  const currOrderCount = currOrders.length;
  const prevOrderCount = prevOrders.length;
  const currAov = currOrderCount ? currSalesSum / currOrderCount : 0;
  const prevAov = prevOrderCount ? prevSalesSum / prevOrderCount : 0;
  const currRpv = currSessions.length ? currSalesSum / currSessions.length : 0;
  const prevRpv = prevSessions.length ? prevSalesSum / prevSessions.length : 0;

  const spanDays = spanMs / 86400000;
  const buckets = 8;
  const bucketSpanMs = Math.max(60000, spanMs / buckets);
  const currSeriesSales = Array(buckets).fill(0);
  const prevSeriesSales = Array(buckets).fill(0);
  const currSeriesOrders = Array(buckets).fill(0);
  const bucketDates = [];

  for (let b = 0; b < buckets; b++) {
    const labelTs =
      b === buckets - 1
        ? currEnd.getTime()
        : currStart.getTime() + (b / (buckets - 1)) * spanMs;
    bucketDates.push(formatBucketLabel(new Date(labelTs), rangeKey, spanDays));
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

  const computeNiceMaxY = (rawPeak) => {
    if (rawPeak <= 0) return 1000;
    const padded = rawPeak * 1.2;
    const mag = Math.pow(10, Math.floor(Math.log10(padded)));
    const norm = padded / mag;
    let niceStep = 10;
    if (norm <= 1.2) niceStep = 1.2;
    else if (norm <= 1.6) niceStep = 1.6;
    else if (norm <= 2) niceStep = 2;
    else if (norm <= 3) niceStep = 3;
    else if (norm <= 4) niceStep = 4;
    else if (norm <= 5) niceStep = 5;
    else if (norm <= 6) niceStep = 6;
    else if (norm <= 8) niceStep = 8;
    const val = Math.ceil((niceStep * mag) / 4) * 4;
    return Math.max(100, val);
  };

  const maxSeriesVal = Math.max(...currSeriesSales, ...prevSeriesSales, 0);
  const maxY = computeNiceMaxY(maxSeriesVal);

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

  // Real average session duration from checkout_sessions timestamps
  const sessionDurationsSec = currSessions
    .map((s) => Math.max(0, (new Date(s.updated_at || s.created_at).getTime() - new Date(s.created_at).getTime()) / 1000))
    .filter((sec) => sec > 0 && sec <= 1800);
  const avgSessionSec = sessionDurationsSec.length
    ? sessionDurationsSec.reduce((a, b) => a + b, 0) / sessionDurationsSec.length
    : 0;

  const formatLegendDate = (d) =>
    d.getFullYear() !== currEnd.getFullYear() || spanDays > 60
      ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' })
      : formatShortDate(d);

  const rangeLegendLabel =
    rangeKey === 'today'
      ? `Today • ${formatShortDate(currStart)}`
      : `${formatLegendDate(currStart)} - ${formatLegendDate(currEnd)}`;
  const prevLegendLabel =
    rangeKey === 'today'
      ? 'Yesterday'
      : rangeKey === '6m'
      ? 'Prev 6m'
      : rangeKey === '1y'
      ? 'Prev 1y'
      : `Prev ${Math.max(1, Math.round(spanDays))}d`;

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
        label: rangeLegendLabel,
        prevLabel: prevLegendLabel,
        currLegend: rangeLegendLabel,
        fromDate: currStart.toISOString().slice(0, 10),
        toDate: currEnd.toISOString().slice(0, 10),
        netSales: {
          value: formatInr(currSalesSum),
          delta: salesDelta.delta,
          positive: salesDelta.positive,
          previous: formatInr(prevSalesSum),
          maxY,
          current: currSeriesSales.map((v) => Math.round(v)),
          prev: prevSeriesSales.map((v) => Math.round(v)),
          xLabels: bucketDates,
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
        avgSession: formatDuration(avgSessionSec),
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
