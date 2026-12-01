import { supabase } from '../config/supabase.js';
import { ensureMerchantStore } from './storeService.js';
import { formatOrderTime } from './orderService.js';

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

export async function getDashboardOverviewFrom4NF(user, rangeKey = '7d') {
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

  const [
    channelsRes,
    methodsRes,
    stagesRes,
    gatewaysRes,
    storeGatewaysRes,
    couponsRes,
    sessionsRes,
    ordersRes,
  ] = await Promise.all([
    supabase.from('sales_channels').select('*'),
    supabase.from('payment_methods').select('*'),
    supabase.from('funnel_stages').select('*').order('step_order'),
    supabase.from('payment_gateways').select('*'),
    supabase.from('store_gateways').select('*').eq('store_id', store.id),
    supabase.from('coupons').select('*').eq('store_id', store.id).order('created_at', { ascending: false }),
    supabase
      .from('checkout_sessions')
      .select('*, shoppers(full_name, phone)')
      .eq('store_id', store.id)
      .gte('started_at', prevStart.toISOString())
      .order('started_at', { ascending: false }),
    supabase
      .from('orders')
      .select('*, shoppers(full_name, email, phone)')
      .eq('store_id', store.id)
      .gte('created_at', prevStart.toISOString())
      .order('created_at', { ascending: false }),
  ]);

  const channels = channelsRes.data || [];
  const methods = methodsRes.data || [];
  const stages = stagesRes.data || [];
  const gateways = gatewaysRes.data || [];
  const storeGateways = storeGatewaysRes.data || [];
  const coupons = couponsRes.data || [];
  const sessions = sessionsRes.data || [];
  const orders = ordersRes.data || [];

  const currOrderIds = orders.filter((o) => new Date(o.created_at) >= currStart).map((o) => o.id);
  const currSessionIds = sessions.filter((s) => new Date(s.started_at) >= currStart).map((s) => s.id);

  const fetchInChunks = async (table, col, ids) => {
    const out = [];
    for (let i = 0; i < ids.length; i += 200) {
      const { data } = await supabase.from(table).select('*').in(col, ids.slice(i, i + 200));
      if (data) out.push(...data);
    }
    return out;
  };

  const [funnelEvents, orderCoupons, transactions, allStoreOrderCoupons] = await Promise.all([
    fetchInChunks('checkout_funnel_events', 'session_id', currSessionIds),
    fetchInChunks('order_coupons', 'order_id', currOrderIds),
    fetchInChunks('payment_transactions', 'order_id', currOrderIds),
    fetchInChunks('order_coupons', 'order_id', orders.map((o) => o.id)),
  ]);

  const currSessions = sessions.filter((s) => new Date(s.started_at) >= currStart);
  const prevSessions = sessions.filter((s) => new Date(s.started_at) < currStart);
  const currOrders = orders.filter((o) => new Date(o.created_at) >= currStart);
  const prevOrders = orders.filter((o) => new Date(o.created_at) < currStart);

  const currSalesSum = currOrders.reduce((s, o) => s + Number(o.net_amount_inr || 0), 0);
  const prevSalesSum = prevOrders.reduce((s, o) => s + Number(o.net_amount_inr || 0), 0);
  const currOrderCount = currOrders.length;
  const prevOrderCount = prevOrders.length;

  const currAov = currOrderCount ? currSalesSum / currOrderCount : 0;
  const prevAov = prevOrderCount ? prevSalesSum / prevOrderCount : 0;
  const currRpv = currSessions.length ? currSalesSum / currSessions.length : 0;
  const prevRpv = prevSessions.length ? prevSalesSum / prevSessions.length : 0;

  const avgDurationSec = currSessions.length
    ? currSessions.reduce((s, x) => s + Number(x.duration_seconds || 0), 0) / currSessions.length
    : 0;

  const buckets = 8;
  const bucketSpanMs = ((windowDays + 1) * 86400000) / buckets;
  const currSeriesSales = Array(buckets).fill(0);
  const prevSeriesSales = Array(buckets).fill(0);
  const currSeriesOrders = Array(buckets).fill(0);
  const currSeriesSessions = Array(buckets).fill(0);
  const prevSeriesSessions = Array(buckets).fill(0);
  const bucketDates = [];

  for (let b = 0; b < buckets; b++) {
    bucketDates.push(formatShortDate(new Date(currStart.getTime() + b * bucketSpanMs)));
  }

  const bucketIndex = (ts, startMs) =>
    Math.min(buckets - 1, Math.max(0, Math.floor((new Date(ts).getTime() - startMs) / bucketSpanMs)));

  for (const o of currOrders) {
    const idx = bucketIndex(o.created_at, currStart.getTime());
    currSeriesSales[idx] += Number(o.net_amount_inr || 0);
    currSeriesOrders[idx] += 1;
  }
  for (const o of prevOrders) {
    prevSeriesSales[bucketIndex(o.created_at, prevStart.getTime())] += Number(o.net_amount_inr || 0);
  }
  for (const s of currSessions) {
    currSeriesSessions[bucketIndex(s.started_at, currStart.getTime())] += 1;
  }
  for (const s of prevSessions) {
    prevSeriesSessions[bucketIndex(s.started_at, prevStart.getTime())] += 1;
  }

  const aovCurrSeries = currSeriesSales.map((val, i) =>
    currSeriesOrders[i] ? Math.round(val / currSeriesOrders[i]) : Math.round(currAov)
  );
  const aovPrevSeries = prevSeriesSales.map((val) =>
    val && prevOrders.length ? Math.round(val / Math.max(1, Math.round(prevOrders.length / buckets))) : Math.round(prevAov)
  );
  const rpvCurrSeries = currSeriesSales.map((val, i) =>
    currSeriesSessions[i] ? Math.round(val / currSeriesSessions[i]) : Math.round(currRpv)
  );
  const rpvPrevSeries = prevSeriesSales.map((val, i) =>
    prevSeriesSessions[i] ? Math.round(val / prevSeriesSessions[i]) : Math.round(prevRpv)
  );

  const stageCounts = {};
  for (const ev of funnelEvents) {
    stageCounts[ev.stage_id] = (stageCounts[ev.stage_id] || 0) + 1;
  }
  const topFunnelCount = stageCounts[1] || currSessions.length || 1;
  const funnel = stages.map((st) => {
    const cnt = stageCounts[st.id] || 0;
    return { stage: st.label, count: cnt, pct: `${Math.round((cnt / topFunnelCount) * 100)}%` };
  });

  const couponOrderIdSet = new Set(orderCoupons.map((oc) => oc.order_id));
  const ordersWithCoupon = currOrders.filter((o) => couponOrderIdSet.has(o.id)).length;
  const ordersWithoutCoupon = currOrders.length - ordersWithCoupon;
  const sessionsWithCoupon = ordersWithCoupon;
  const sessionsWithoutCoupon = Math.max(1, currSessions.length - sessionsWithCoupon);
  const convWith = sessionsWithCoupon ? ((ordersWithCoupon / sessionsWithCoupon) * 100).toFixed(2) : '0.00';
  const convWithout = ((ordersWithoutCoupon / sessionsWithoutCoupon) * 100).toFixed(2);
  const liftVal = parseFloat(convWith) > 0 ? (parseFloat(convWith) - parseFloat(convWithout)).toFixed(2) : '0.00';

  const sessionById = new Map(currSessions.map((s) => [s.id, s]));
  const channelStats = channels
    .map((ch) => {
      const chSessions = currSessions.filter((s) => s.channel_id === ch.id);
      const chOrders = currOrders.filter((o) => sessionById.get(o.session_id)?.channel_id === ch.id);
      const chSales = chOrders.reduce((sum, o) => sum + Number(o.net_amount_inr || 0), 0);
      const conv = chSessions.length ? `${((chOrders.length / chSessions.length) * 100).toFixed(2)}%` : '0.00%';
      return { name: ch.display_name, color: ch.brand_color, sessions: chSessions.length, orders: chOrders.length, sales: formatInr(chSales), conv };
    })
    .filter((c) => c.sessions > 0 || c.orders > 0);

  const txTotal = transactions.length || 1;
  const paymentMethods = methods
    .map((m) => {
      const cnt = transactions.filter((t) => t.method_id === m.id).length;
      return { label: m.display_name, color: m.brand_color, pct: Number(((cnt / txTotal) * 100).toFixed(1)) };
    })
    .filter((m) => m.pct > 0);

  const txByOrderId = new Map(transactions.map((t) => [t.order_id, t]));
  const recentOrders = currOrders.slice(0, 25).map((o) => {
    const tx = txByOrderId.get(o.id);
    const methodObj = methods.find((m) => m.id === tx?.method_id);
    return {
      id: o.id,
      orderNumber: o.order_number,
      customer: o.shoppers?.full_name || 'Guest Shopper',
      email: o.shoppers?.email || 'shopper@example.com',
      phone: o.shoppers?.phone || '+91 98••• •••••',
      method: tx?.provider_detail || '1-Tap UPI',
      paymentMode: (methodObj?.display_name || 'UPI').toUpperCase(),
      amount: formatInr(o.net_amount_inr),
      rawAmount: Number(o.net_amount_inr || 0),
      status: o.order_status === 'Settled' ? 'Paid' : o.order_status,
      fulfillmentStatus: o.fulfillment_status || 'Unfulfilled',
      latency: `${((tx?.auth_latency_ms || 180) / 1000).toFixed(2)}s`,
      date: formatOrderTime(o.created_at),
    };
  });

  const stageNameById = new Map(stages.map((st) => [st.id, st.label]));
  const abandonedCheckouts = currSessions
    .filter((s) => s.status === 'ABANDONED')
    .slice(0, 6)
    .map((s, idx) => ({
      id: `#AB-${400 + idx + 1}`,
      customer: s.shoppers?.full_name || 'Guest Shopper',
      cart: formatInr(s.cart_amount_inr),
      stage: `${stageNameById.get(s.drop_stage_id) || 'Payment'} Step`,
      risk: s.drop_stage_id >= 4 ? 'Low' : 'Medium',
      recoveryStatus: s.recovery_status || 'WhatsApp Nudge Sent',
    }));

  const couponRedemptions = {};
  for (const oc of allStoreOrderCoupons) {
    couponRedemptions[oc.coupon_id] = (couponRedemptions[oc.coupon_id] || 0) + 1;
  }
  const formattedCoupons = coupons.map((c) => ({
    id: c.id,
    code: c.code,
    type: c.offer_label,
    redemptions: couponRedemptions[c.id] || 0,
    uplift: c.uplift_label,
    active: c.is_active,
  }));

  const gwById = new Map(gateways.map((g) => [g.id, g]));
  const formattedGateways = storeGateways.map((sg) => {
    const gw = gwById.get(sg.gateway_id);
    return { name: gw?.display_name || 'Smart PG', uptime: `${gw?.uptime_pct || 99.95}%`, share: `${Math.round(Number(sg.traffic_share_pct))}%`, active: sg.is_active };
  });

  const netDelta = pctChange(currSalesSum, prevSalesSum);
  const aovDelta = pctChange(currAov, prevAov);
  const rpvDelta = pctChange(currRpv, prevRpv);
  const ordDelta = pctChange(currOrderCount, prevOrderCount);
  const maxY = Math.max(25000, Math.ceil(Math.max(...currSeriesSales, ...prevSeriesSales, 5000) / 5000) * 5000);

  return {
    missingSchema: false,
    store,
    cockpit: {
      dataSource: 'supabase_4nf',
      storeName: store.store_name,
      storeDomain: store.store_domain,
      plan: user.plan || 'STARTER',
      availableCredits: `₹${Number(store.available_credits_inr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      avgCheckoutLatency: `${(Number(store.avg_auth_latency_ms || 180) / 1000).toFixed(2)}s`,
      analytics: {
        label: `${bucketDates[0]} - ${bucketDates[bucketDates.length - 1]}`,
        currLegend: `${bucketDates[0]} - ${bucketDates[bucketDates.length - 1]}`,
        prevLabel: `Prior ${windowDays}d`,
        netSales: { value: formatInr(currSalesSum), delta: netDelta.delta, positive: netDelta.positive, previous: formatInr(prevSalesSum), maxY, current: currSeriesSales, prev: prevSeriesSales, xLabels: [bucketDates[0], bucketDates[2], bucketDates[5], bucketDates[7]], dates: bucketDates },
        aov: { value: formatInr(currAov), delta: aovDelta.delta, positive: aovDelta.positive, current: aovCurrSeries, prev: aovPrevSeries },
        rpv: { value: formatInr(currRpv), delta: rpvDelta.delta, positive: rpvDelta.positive, current: rpvCurrSeries, prev: rpvPrevSeries },
        totalOrders: { value: String(currOrderCount), delta: ordDelta.delta, positive: ordDelta.positive, series: currSeriesOrders },
        avgSession: formatDuration(avgDurationSec),
        funnel,
        discount: {
          lift: `${liftVal}%`,
          withCoupons: { conversions: `${convWith}%`, orders: ordersWithCoupon, sessions: sessionsWithCoupon },
          withoutCoupons: { conversions: `${convWithout}%`, orders: ordersWithoutCoupon, sessions: sessionsWithoutCoupon },
        },
        channels: channelStats,
        paymentMethods,
      },
      recentOrders,
      abandonedCheckouts,
      coupons: formattedCoupons,
      gateways: formattedGateways,
    },
  };
}
