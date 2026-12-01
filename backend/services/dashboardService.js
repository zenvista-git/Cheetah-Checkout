import crypto from 'crypto';
import { supabase, isSupabaseConfigured } from '../config/supabase.js';

function isMissing4NFTableError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  return msg.includes('relation') || msg.includes('does not exist') || msg.includes('schema cache');
}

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

function isoDateDaysAgo(daysAgo, hour = 12) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  d.setUTCHours(hour, Math.floor(Math.random() * 50), 0, 0);
  return d.toISOString();
}

function formatShortDate(dateObj) {
  return dateObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function formatOrderTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function seedInitial4NFStoreData(store, user) {
  // 1. Store Gateways (4NF store_gateways)
  await supabase.from('store_gateways').upsert(
    [
      { store_id: store.id, gateway_id: 1, traffic_share_pct: 54, is_active: true },
      { store_id: store.id, gateway_id: 2, traffic_share_pct: 28, is_active: true },
      { store_id: store.id, gateway_id: 3, traffic_share_pct: 18, is_active: true },
    ],
    { onConflict: 'store_id,gateway_id' }
  );

  // 2. Coupons
  const { data: couponRows } = await supabase
    .from('coupons')
    .upsert(
      [
        {
          store_id: store.id,
          code: 'CHEETAH10',
          offer_label: 'Prepaid 10% Off',
          discount_type: 'PERCENT',
          discount_value: 10,
          uplift_label: '+28% Prepaid Share',
          is_active: true,
        },
        {
          store_id: store.id,
          code: 'FIRST150',
          offer_label: 'Flat ₹150 Off',
          discount_type: 'FLAT',
          discount_value: 150,
          uplift_label: '+14% Conversion',
          is_active: true,
        },
        {
          store_id: store.id,
          code: 'RTONUDGE5',
          offer_label: 'UPI Switch ₹50 Off',
          discount_type: 'FLAT',
          discount_value: 50,
          uplift_label: '-39% COD Risk',
          is_active: true,
        },
      ],
      { onConflict: 'store_id,code' }
    )
    .select('*');

  const mainCouponId = couponRows?.[0]?.id || null;

  // 3. Shoppers
  const shopperProfiles = [
    { full_name: 'Ananya Sharma', phone: '+91 98110 10042', email: 'ananya.sharma@example.com' },
    { full_name: 'Rohan Malhotra', phone: '+91 98201 20018', email: 'rohan.m@example.com' },
    { full_name: 'Vikram Patel', phone: '+91 97654 30090', email: 'vikram.patel@example.com' },
    { full_name: 'Meera Iyer', phone: '+91 99001 40077', email: 'meera.iyer@example.com' },
    { full_name: 'Kabir Khanna', phone: '+91 98992 50031', email: 'kabir.k@example.com' },
    { full_name: 'Neha Verma', phone: '+91 98104 60011', email: 'neha.verma@example.com' },
    { full_name: 'Siddharth Rao', phone: '+91 99102 70022', email: 'siddharth.r@example.com' },
    { full_name: 'Pooja Nair', phone: '+91 98450 80033', email: 'pooja.nair@example.com' },
  ];

  const { data: shoppers } = await supabase
    .from('shoppers')
    .upsert(shopperProfiles, { onConflict: 'phone' })
    .select('*');

  const shopperList = shoppers || [];
  const pickShopper = (idx) => shopperList[idx % Math.max(1, shopperList.length)]?.id || null;

  // 4. Generate 14 days of realistic 4NF checkout_sessions, funnel_events, orders, order_coupons & payment_transactions
  //    Days 0..7 = Current 7d window (~₹72,864 across 29 orders, ~248 sessions)
  //    Days 8..15 = Previous 7d window (~₹65,012 across 27 orders)
  const dailyOrderTargetsCurr = [1, 4, 2, 2, 7, 1, 7, 5]; // 29 orders
  const dailyNetTargetsCurr = [1400, 10100, 900, 20600, 6800, 6200, 19800, 7064]; // 72,864 total (reversed: index 7 = 7 days ago -> index 0 = today)
  const dailyOrderTargetsPrev = [2, 3, 4, 3, 6, 3, 4, 2]; // 27 orders
  const dailyNetTargetsPrev = [2200, 5900, 8100, 17900, 4800, 4200, 12800, 9112]; // 65,012 total

  const sessionRows = [];
  const funnelEvents = [];
  const orderRows = [];
  const orderCouponRows = [];
  const txRows = [];

  let orderCounter = 9500;
  const channelCycle = [2, 2, 2, 2, 5, 5, 3, 1]; // mostly Google & Direct, plus Instagram & Facebook
  const methodCycle = [1, 1, 1, 1, 1, 2, 1, 3]; // ~79% UPI, ~17% Card, ~4% Net Banking
  const providerDetails = {
    1: ['UPI Intent (PhonePe)', 'UPI Intent (GPay)', 'UPI Intent (Paytm)'],
    2: ['Saved Card + 1-Tap', 'Visa Platinum 1-Tap'],
    3: ['Net Banking (HDFC)'],
  };

  const addWindow = (dayStartOffset, orderCounts, netTotals) => {
    for (let d = 0; d < orderCounts.length; d++) {
      const daysAgo = dayStartOffset + d;
      const oCount = orderCounts[d];
      const totalDaySales = netTotals[d];
      const baseAmount = Math.floor(totalDaySales / Math.max(1, oCount));
      let remainder = totalDaySales - baseAmount * oCount;

      // Completed order sessions
      for (let k = 0; k < oCount; k++) {
        orderCounter++;
        const sessionId = crypto.randomUUID();
        const orderId = crypto.randomUUID();
        const chId = channelCycle[(d + k) % channelCycle.length];
        const methodId = methodCycle[(d + k) % methodCycle.length];
        const gwId = ((d + k) % 3) + 1;
        const amt = baseAmount + (k === 0 ? remainder : 0);
        const startedAt = isoDateDaysAgo(daysAgo, 10 + (k % 10));
        const shopperId = pickShopper(orderCounter);

        sessionRows.push({
          id: sessionId,
          store_id: store.id,
          shopper_id: shopperId,
          channel_id: chId,
          cart_amount_inr: amt,
          duration_seconds: 185 + ((d * 17 + k * 23) % 90),
          status: 'COMPLETED',
          drop_stage_id: null,
          recovery_status: null,
          started_at: startedAt,
        });

        for (let stage = 1; stage <= 6; stage++) {
          funnelEvents.push({ session_id: sessionId, stage_id: stage, reached_at: startedAt });
        }

        const usedCoupon = d === 2 && k === 0 && mainCouponId;
        const discountAmt = usedCoupon ? 150 : 0;

        orderRows.push({
          id: orderId,
          store_id: store.id,
          session_id: sessionId,
          shopper_id: shopperId,
          order_number: `#CC-${orderCounter}`,
          subtotal_inr: amt + discountAmt,
          discount_inr: discountAmt,
          net_amount_inr: amt,
          order_status: k === 2 && d % 2 === 0 ? 'RTO Shielded' : 'Settled',
          created_at: startedAt,
        });

        if (usedCoupon) {
          orderCouponRows.push({
            order_id: orderId,
            coupon_id: mainCouponId,
            discount_applied_inr: discountAmt,
          });
        }

        const pOptions = providerDetails[methodId] || ['UPI Intent'];
        txRows.push({
          id: crypto.randomUUID(),
          order_id: orderId,
          method_id: methodId,
          gateway_id: gwId,
          provider_detail: pOptions[(d + k) % pOptions.length],
          amount_inr: amt,
          auth_latency_ms: 145 + ((d * 13 + k * 19) % 85),
          tx_status: 'SUCCESS',
          paid_at: startedAt,
        });
      }

      // Abandoned checkout sessions (~26-28 per day to shape the realistic funnel)
      const abandonedCount = dayStartOffset === 0 ? 27 : 25;
      for (let a = 0; a < abandonedCount; a++) {
        const sessionId = crypto.randomUUID();
        const dropStage = a < 13 ? 1 : a < 14 ? 2 : a < 17 ? 3 : a < 25 ? 4 : 5;
        const chId = channelCycle[(d + a) % channelCycle.length];
        const startedAt = isoDateDaysAgo(daysAgo, 9 + (a % 12));
        const shopperId = pickShopper(a + d);
        const recoveryLabels = ['WhatsApp Nudge Sent', '10% Prepaid Coupon Sent', 'Pending Auto-Retry'];

        sessionRows.push({
          id: sessionId,
          store_id: store.id,
          shopper_id: shopperId,
          channel_id: chId,
          cart_amount_inr: 1450 + ((a * 310) % 2400),
          duration_seconds: 170 + ((a * 29) % 110),
          status: 'ABANDONED',
          drop_stage_id: dropStage,
          recovery_status: recoveryLabels[a % recoveryLabels.length],
          started_at: startedAt,
        });

        for (let stage = 1; stage <= dropStage; stage++) {
          funnelEvents.push({ session_id: sessionId, stage_id: stage, reached_at: startedAt });
        }
      }
    }
  };

  addWindow(0, dailyOrderTargetsCurr, dailyNetTargetsCurr);
  addWindow(8, dailyOrderTargetsPrev, dailyNetTargetsPrev);

  // Batch insert in clean chunks
  const chunkInsert = async (table, rows, size = 250) => {
    for (let i = 0; i < rows.length; i += size) {
      const slice = rows.slice(i, i + size);
      const { error } = await supabase.from(table).insert(slice);
      if (error) throw new Error(`${table}: ${error.message}`);
    }
  };

  await chunkInsert('checkout_sessions', sessionRows);
  await chunkInsert('checkout_funnel_events', funnelEvents);
  await chunkInsert('orders', orderRows);
  if (orderCouponRows.length) await chunkInsert('order_coupons', orderCouponRows);
  await chunkInsert('payment_transactions', txRows);
}

export async function ensureMerchantStore(user) {
  if (!isSupabaseConfigured || !supabase || !user?.id) return null;

  const { data: existingStore, error: storeErr } = await supabase
    .from('stores')
    .select('*')
    .eq('owner_user_id', user.id)
    .maybeSingle();

  if (storeErr) {
    if (isMissing4NFTableError(storeErr)) return { missingSchema: true };
    throw new Error(storeErr.message);
  }

  let store = existingStore;
  if (!store) {
    const cleanDomain =
      (user.store_domain || '').trim().toLowerCase() ||
      `${(user.name || 'merchant').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${user.id.slice(0, 6)}.myshopify.com`;

    const { data: created, error: createErr } = await supabase
      .from('stores')
      .insert({
        owner_user_id: user.id,
        store_name: user.store_domain || user.name || 'Merchant Store',
        store_domain: cleanDomain,
        available_credits_inr: 3191.38,
        avg_auth_latency_ms: 180,
      })
      .select('*')
      .single();

    if (createErr) {
      if (isMissing4NFTableError(createErr)) return { missingSchema: true };
      throw new Error(createErr.message);
    }
    store = created;
  }

  // Check if this store already has checkout_sessions; seed initial 4NF rows if brand-new
  const { count } = await supabase
    .from('checkout_sessions')
    .select('id', { count: 'exact', head: true })
    .eq('store_id', store.id);

  if (!count) {
    await seedInitial4NFStoreData(store, user);
  }

  return store;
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

  // Fetch all normalized entities & lookups in parallel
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
      .select('*, shoppers(full_name, phone)')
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

  const currOrderIds = orders
    .filter((o) => new Date(o.created_at) >= currStart)
    .map((o) => o.id);

  const currSessionIds = sessions
    .filter((s) => new Date(s.started_at) >= currStart)
    .map((s) => s.id);

  // Fetch 4NF junction rows (funnel events, order_coupons, payment_transactions)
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
    fetchInChunks(
      'order_coupons',
      'order_id',
      orders.map((o) => o.id)
    ),
  ]);

  const currSessions = sessions.filter((s) => new Date(s.started_at) >= currStart);
  const prevSessions = sessions.filter((s) => new Date(s.started_at) < currStart);
  const currOrders = orders.filter((o) => new Date(o.created_at) >= currStart);
  const prevOrders = orders.filter((o) => new Date(o.created_at) < currStart);

  // Totals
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

  // Build 8 time-series buckets for Current & Previous periods
  const buckets = 8;
  const bucketSpanMs = ((windowDays + 1) * 86400000) / buckets;
  const currSeriesSales = Array(buckets).fill(0);
  const prevSeriesSales = Array(buckets).fill(0);
  const currSeriesOrders = Array(buckets).fill(0);
  const currSeriesSessions = Array(buckets).fill(0);
  const prevSeriesSessions = Array(buckets).fill(0);
  const bucketDates = [];

  for (let b = 0; b < buckets; b++) {
    const d = new Date(currStart.getTime() + b * bucketSpanMs);
    bucketDates.push(formatShortDate(d));
  }

  const bucketIndex = (ts, startMs) =>
    Math.min(buckets - 1, Math.max(0, Math.floor((new Date(ts).getTime() - startMs) / bucketSpanMs)));

  for (const o of currOrders) {
    const idx = bucketIndex(o.created_at, currStart.getTime());
    currSeriesSales[idx] += Number(o.net_amount_inr || 0);
    currSeriesOrders[idx] += 1;
  }
  for (const o of prevOrders) {
    const idx = bucketIndex(o.created_at, prevStart.getTime());
    prevSeriesSales[idx] += Number(o.net_amount_inr || 0);
  }
  for (const s of currSessions) {
    const idx = bucketIndex(s.started_at, currStart.getTime());
    currSeriesSessions[idx] += 1;
  }
  for (const s of prevSessions) {
    const idx = bucketIndex(s.started_at, prevStart.getTime());
    prevSeriesSessions[idx] += 1;
  }

  const aovCurrSeries = currSeriesSales.map((val, i) =>
    currSeriesOrders[i] ? Math.round(val / currSeriesOrders[i]) : Math.round(currAov)
  );
  const aovPrevSeries = prevSeriesSales.map((val, i) =>
    val && prevOrders.length ? Math.round(val / Math.max(1, Math.round(prevOrders.length / buckets))) : Math.round(prevAov)
  );
  const rpvCurrSeries = currSeriesSales.map((val, i) =>
    currSeriesSessions[i] ? Math.round(val / currSeriesSessions[i]) : Math.round(currRpv)
  );
  const rpvPrevSeries = prevSeriesSales.map((val, i) =>
    prevSeriesSessions[i] ? Math.round(val / prevSeriesSessions[i]) : Math.round(prevRpv)
  );

  // Funnel stages computed from checkout_funnel_events
  const stageCounts = {};
  for (const ev of funnelEvents) {
    stageCounts[ev.stage_id] = (stageCounts[ev.stage_id] || 0) + 1;
  }
  const topFunnelCount = stageCounts[1] || currSessions.length || 1;
  const funnel = stages.map((st) => {
    const cnt = stageCounts[st.id] || 0;
    const pct = `${Math.round((cnt / topFunnelCount) * 100)}%`;
    return { stage: st.label, count: cnt, pct };
  });

  // Discount Performance via 4NF order_coupons junction
  const couponOrderIdSet = new Set(orderCoupons.map((oc) => oc.order_id));
  const ordersWithCoupon = currOrders.filter((o) => couponOrderIdSet.has(o.id)).length;
  const ordersWithoutCoupon = currOrders.length - ordersWithCoupon;
  const sessionsWithCoupon = ordersWithCoupon;
  const sessionsWithoutCoupon = Math.max(1, currSessions.length - sessionsWithCoupon);

  const convWith = sessionsWithCoupon ? ((ordersWithCoupon / sessionsWithCoupon) * 100).toFixed(2) : '0.00';
  const convWithout = ((ordersWithoutCoupon / sessionsWithoutCoupon) * 100).toFixed(2);
  const liftVal = parseFloat(convWith) > 0 ? (parseFloat(convWith) - parseFloat(convWithout)).toFixed(2) : '0.00';

  // Sales Channels computed from sessions + orders
  const sessionById = new Map(currSessions.map((s) => [s.id, s]));
  const channelStats = channels
    .map((ch) => {
      const chSessions = currSessions.filter((s) => s.channel_id === ch.id);
      const chOrders = currOrders.filter((o) => sessionById.get(o.session_id)?.channel_id === ch.id);
      const chSales = chOrders.reduce((sum, o) => sum + Number(o.net_amount_inr || 0), 0);
      const conv = chSessions.length ? `${((chOrders.length / chSessions.length) * 100).toFixed(2)}%` : '0.00%';
      return {
        name: ch.display_name,
        color: ch.brand_color,
        sessions: chSessions.length,
        orders: chOrders.length,
        sales: formatInr(chSales),
        conv,
      };
    })
    .filter((c) => c.sessions > 0 || c.orders > 0);

  // Payment Method Usage computed from payment_transactions + payment_methods
  const txTotal = transactions.length || 1;
  const paymentMethods = methods
    .map((m) => {
      const cnt = transactions.filter((t) => t.method_id === m.id).length;
      return {
        label: m.display_name,
        color: m.brand_color,
        pct: Number(((cnt / txTotal) * 100).toFixed(1)),
      };
    })
    .filter((m) => m.pct > 0);

  // Recent Orders joined with shopper & transaction
  const txByOrderId = new Map(transactions.map((t) => [t.order_id, t]));
  const recentOrders = currOrders.slice(0, 10).map((o) => {
    const tx = txByOrderId.get(o.id);
    return {
      id: o.order_number,
      customer: o.shoppers?.full_name || 'Guest Shopper',
      phone: o.shoppers?.phone || '+91 98••• •••••',
      method: tx?.provider_detail || '1-Tap UPI',
      amount: formatInr(o.net_amount_inr),
      status: o.order_status,
      latency: `${((tx?.auth_latency_ms || 180) / 1000).toFixed(2)}s`,
      date: formatOrderTime(o.created_at),
    };
  });

  // Abandoned Checkouts joined with shopper & stage label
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

  // Coupons with live redemption counts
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

  // Gateways
  const gwById = new Map(gateways.map((g) => [g.id, g]));
  const formattedGateways = storeGateways.map((sg) => {
    const gw = gwById.get(sg.gateway_id);
    return {
      name: gw?.display_name || 'Smart PG',
      uptime: `${gw?.uptime_pct || 99.95}%`,
      share: `${Math.round(Number(sg.traffic_share_pct))}%`,
      active: sg.is_active,
    };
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
        netSales: {
          value: formatInr(currSalesSum),
          delta: netDelta.delta,
          positive: netDelta.positive,
          previous: formatInr(prevSalesSum),
          maxY,
          current: currSeriesSales,
          prev: prevSeriesSales,
          xLabels: [bucketDates[0], bucketDates[2], bucketDates[5], bucketDates[7]],
          dates: bucketDates,
        },
        aov: {
          value: formatInr(currAov),
          delta: aovDelta.delta,
          positive: aovDelta.positive,
          current: aovCurrSeries,
          prev: aovPrevSeries,
        },
        rpv: {
          value: formatInr(currRpv),
          delta: rpvDelta.delta,
          positive: rpvDelta.positive,
          current: rpvCurrSeries,
          prev: rpvPrevSeries,
        },
        totalOrders: {
          value: String(currOrderCount),
          delta: ordDelta.delta,
          positive: ordDelta.positive,
          series: currSeriesOrders,
        },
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

export async function createLiveCheckoutOrder(user, { customerName, phone, amount, methodCode = 'upi', channelCode = 'google', couponCode = '' }) {
  const store = await ensureMerchantStore(user);
  if (!store || store.missingSchema) {
    throw new Error('Run backend/supabase_4nf_dashboard.sql first before inserting live 4NF orders.');
  }

  const [{ data: channel }, { data: method }, { data: shopper }] = await Promise.all([
    supabase.from('sales_channels').select('id').eq('code', channelCode).maybeSingle(),
    supabase.from('payment_methods').select('id').eq('code', methodCode).maybeSingle(),
    supabase
      .from('shoppers')
      .upsert({ full_name: customerName || 'Walk-in Shopper', phone: phone || `+91 ${Math.floor(9000000000 + Math.random() * 999999999)}` }, { onConflict: 'phone' })
      .select('*')
      .single(),
  ]);

  const sessionId = crypto.randomUUID();
  const orderId = crypto.randomUUID();
  const now = new Date().toISOString();
  const subtotal = Math.max(1, Number(amount) || 1999);
  let discountAmt = 0;
  let appliedCoupon = null;

  if (couponCode) {
    const { data: cp } = await supabase
      .from('coupons')
      .select('*')
      .eq('store_id', store.id)
      .eq('code', couponCode.trim().toUpperCase())
      .eq('is_active', true)
      .maybeSingle();
    if (cp) {
      appliedCoupon = cp;
      discountAmt = cp.discount_type === 'PERCENT' ? Math.round((subtotal * Number(cp.discount_value)) / 100) : Number(cp.discount_value);
    }
  }

  const netAmt = Math.max(1, subtotal - discountAmt);

  await supabase.from('checkout_sessions').insert({
    id: sessionId,
    store_id: store.id,
    shopper_id: shopper?.id || null,
    channel_id: channel?.id || 2,
    cart_amount_inr: netAmt,
    duration_seconds: 165,
    status: 'COMPLETED',
    started_at: now,
  });

  await supabase.from('checkout_funnel_events').insert(
    [1, 2, 3, 4, 5, 6].map((stage_id) => ({ session_id: sessionId, stage_id, reached_at: now }))
  );

  const orderNumber = `#CC-${Math.floor(10000 + Math.random() * 89999)}`;
  const { data: createdOrder, error: ordErr } = await supabase
    .from('orders')
    .insert({
      id: orderId,
      store_id: store.id,
      session_id: sessionId,
      shopper_id: shopper?.id || null,
      order_number: orderNumber,
      subtotal_inr: subtotal,
      discount_inr: discountAmt,
      net_amount_inr: netAmt,
      order_status: 'Settled',
      created_at: now,
    })
    .select('*')
    .single();

  if (ordErr) throw new Error(ordErr.message);

  if (appliedCoupon) {
    await supabase.from('order_coupons').insert({
      order_id: orderId,
      coupon_id: appliedCoupon.id,
      discount_applied_inr: discountAmt,
    });
  }

  await supabase.from('payment_transactions').insert({
    order_id: orderId,
    method_id: method?.id || 1,
    gateway_id: 1,
    provider_detail: methodCode === 'card' ? 'Saved Card + 1-Tap' : methodCode === 'net_banking' ? 'Net Banking (HDFC)' : 'UPI Intent (PhonePe)',
    amount_inr: netAmt,
    auth_latency_ms: 175,
    tx_status: 'SUCCESS',
    paid_at: now,
  });

  return createdOrder;
}
