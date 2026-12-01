import crypto from 'crypto';
import { supabase, isSupabaseConfigured } from '../config/supabase.js';

export function isMissingTableError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  return msg.includes('relation') || msg.includes('does not exist') || msg.includes('schema cache');
}

function isoDateDaysAgo(daysAgo, hour = 12) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  d.setUTCHours(hour, Math.floor(Math.random() * 50), 0, 0);
  return d.toISOString();
}

async function chunkInsert(table, rows, size = 250) {
  for (let i = 0; i < rows.length; i += size) {
    const slice = rows.slice(i, i + size);
    const { error } = await supabase.from(table).insert(slice);
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

async function seedInitialStoreTelemetry(store) {
  await supabase.from('store_gateways').upsert(
    [
      { store_id: store.id, gateway_id: 1, traffic_share_pct: 54, is_active: true },
      { store_id: store.id, gateway_id: 2, traffic_share_pct: 28, is_active: true },
      { store_id: store.id, gateway_id: 3, traffic_share_pct: 18, is_active: true },
    ],
    { onConflict: 'store_id,gateway_id' }
  );

  const { data: couponRows } = await supabase
    .from('coupons')
    .upsert(
      [
        { store_id: store.id, code: 'CHEETAH10', offer_label: 'Prepaid 10% Off', discount_type: 'PERCENT', discount_value: 10, uplift_label: '+28% Prepaid Share', is_active: true },
        { store_id: store.id, code: 'FIRST150', offer_label: 'Flat ₹150 Off', discount_type: 'FLAT', discount_value: 150, uplift_label: '+14% Conversion', is_active: true },
        { store_id: store.id, code: 'RTONUDGE5', offer_label: 'UPI Switch ₹50 Off', discount_type: 'FLAT', discount_value: 50, uplift_label: '-39% COD Risk', is_active: true },
      ],
      { onConflict: 'store_id,code' }
    )
    .select('*');

  const mainCouponId = couponRows?.[0]?.id || null;

  const shopperProfiles = [
    { full_name: 'Aadil Malik', phone: '+91 88997 07008', email: 'aadil006@icloud.com' },
    { full_name: 'Ananya Sharma', phone: '+91 98110 10042', email: 'ananya.sharma@example.com' },
    { full_name: 'Rohan Malhotra', phone: '+91 98201 20018', email: 'rohan.m@example.com' },
    { full_name: 'Sneha Narang', phone: '+91 89300 13383', email: 'narangsneha@gmail.com' },
    { full_name: 'Vikram Patel', phone: '+91 97654 30090', email: 'vikram.patel@example.com' },
    { full_name: 'Meera Iyer', phone: '+91 99001 40077', email: 'meera.iyer@example.com' },
    { full_name: 'Kabir Khanna', phone: '+91 98992 50031', email: 'kabir.k@example.com' },
    { full_name: 'Pooja Nair', phone: '+91 98450 80033', email: 'pooja.nair@example.com' },
  ];

  const { data: shoppers } = await supabase
    .from('shoppers')
    .upsert(shopperProfiles, { onConflict: 'phone' })
    .select('*');

  const shopperList = shoppers || [];
  const pickShopper = (idx) => shopperList[idx % Math.max(1, shopperList.length)];

  const dailyOrderTargetsCurr = [1, 4, 2, 2, 7, 1, 7, 5];
  const dailyNetTargetsCurr = [1400, 10100, 900, 20600, 6800, 6200, 19800, 7064];
  const dailyOrderTargetsPrev = [2, 3, 4, 3, 6, 3, 4, 2];
  const dailyNetTargetsPrev = [2200, 5900, 8100, 17900, 4800, 4200, 12800, 9112];

  const sessionRows = [];
  const funnelEvents = [];
  const orderRows = [];
  const orderCouponRows = [];
  const txRows = [];

  let orderCounter = 4390;
  const channelCycle = [2, 2, 2, 2, 5, 5, 3, 1];
  const methodCycle = [1, 1, 1, 1, 1, 2, 1, 3];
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
      const remainder = totalDaySales - baseAmount * oCount;

      for (let k = 0; k < oCount; k++) {
        orderCounter++;
        const sessionId = crypto.randomUUID();
        const orderId = crypto.randomUUID();
        const chId = channelCycle[(d + k) % channelCycle.length];
        const methodId = methodCycle[(d + k) % methodCycle.length];
        const gwId = ((d + k) % 3) + 1;
        const amt = baseAmount + (k === 0 ? remainder : 0);
        const startedAt = isoDateDaysAgo(daysAgo, 10 + (k % 10));
        const shp = pickShopper(orderCounter);

        sessionRows.push({
          id: sessionId,
          store_id: store.id,
          shopper_id: shp?.id || null,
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
          shopper_id: shp?.id || null,
          order_number: `#${orderCounter}`,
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

      const abandonedCount = dayStartOffset === 0 ? 27 : 25;
      for (let a = 0; a < abandonedCount; a++) {
        const sessionId = crypto.randomUUID();
        const dropStage = a < 13 ? 1 : a < 14 ? 2 : a < 17 ? 3 : a < 25 ? 4 : 5;
        const chId = channelCycle[(d + a) % channelCycle.length];
        const startedAt = isoDateDaysAgo(daysAgo, 9 + (a % 12));
        const shp = pickShopper(a + d);
        const recoveryLabels = ['WhatsApp Nudge Sent', '10% Prepaid Coupon Sent', 'Pending Auto-Retry'];

        sessionRows.push({
          id: sessionId,
          store_id: store.id,
          shopper_id: shp?.id || null,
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

  await chunkInsert('checkout_sessions', sessionRows);
  await chunkInsert('checkout_funnel_events', funnelEvents);
  await chunkInsert('orders', orderRows);
  if (orderCouponRows.length) await chunkInsert('order_coupons', orderCouponRows);
  await chunkInsert('payment_transactions', txRows);

  // Seed modular Order Details extension tables if supabase_4nf_orders_details.sql is installed
  try {
    const itemCatalog = [
      { sku: 'ZMS12', title: 'Transparent Glass Perfume Bottle With Long Silver Matte Cap - 50ml', variant: '50ml / Pack of 10', price: 630, img: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=180&q=80' },
      { sku: 'LUX08', title: 'Frosted Amber Serum Dropper Bottle - 30ml', variant: '30ml / Pack of 12', price: 840, img: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=180&q=80' },
      { sku: 'MAT24', title: 'Matte Black Luxury Diffuser Reed Jar - 100ml', variant: '100ml / Set of 6', price: 1120, img: 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=180&q=80' },
    ];
    const cities = [
      { line1: '3226 Sector 71 Stadium Road', city: 'Mohali', state: 'Punjab', pin: '160071' },
      { line1: 'A-27 Janakpuri West Block', city: 'New Delhi', state: 'Delhi', pin: '110058' },
      { line1: '402 Linking Road Bandra West', city: 'Mumbai', state: 'Maharashtra', pin: '400050' },
      { line1: '18 Indiranagar 100 Feet Road', city: 'Bengaluru', state: 'Karnataka', pin: '560038' },
    ];
    const channelNames = { 1: 'facebook', 2: 'google', 3: 'instagram', 4: 'youtube', 5: 'direct' };

    const itemRows = [];
    const addrRows = [];
    const attrRows = [];
    const timelineRows = [];

    orderRows.forEach((ord, idx) => {
      const cat = itemCatalog[idx % itemCatalog.length];
      const city = cities[idx % cities.length];
      const shp = shopperList.find((s) => s.id === ord.shopper_id);
      const sess = sessionRows.find((s) => s.id === ord.session_id);
      const chName = channelNames[sess?.channel_id] || 'google';
      const qty = Math.max(1, Math.round(Number(ord.net_amount_inr) / cat.price));
      const unitP = Number((Number(ord.net_amount_inr) / qty).toFixed(2));

      itemRows.push({
        id: crypto.randomUUID(),
        order_id: ord.id,
        sku: cat.sku,
        product_title: `[${cat.sku}] ${cat.title}`,
        variant_title: cat.variant,
        image_url: cat.img,
        unit_price_inr: unitP,
        quantity: qty,
        line_total_inr: Number(ord.net_amount_inr),
        fulfillment_status: 'Unfulfilled',
        created_at: ord.created_at,
      });

      addrRows.push(
        {
          order_id: ord.id,
          address_type: 'shipping',
          same_as_shipping: false,
          full_name: shp?.full_name || 'Guest Shopper',
          address_line1: city.line1,
          city: city.city,
          state: city.state,
          postal_code: city.pin,
          country: 'India',
        },
        {
          order_id: ord.id,
          address_type: 'billing',
          same_as_shipping: true,
          full_name: shp?.full_name || 'Guest Shopper',
          address_line1: city.line1,
          city: city.city,
          state: city.state,
          postal_code: city.pin,
          country: 'India',
        }
      );

      attrRows.push({
        order_id: ord.id,
        landing_page: `/products/${cat.sku.toLowerCase()}-luxury-packaging`,
        orig_referrer: chName === 'google' ? 'https://www.google.com/' : chName === 'facebook' ? 'https://l.facebook.com/' : 'direct',
        utm_source: chName,
        utm_medium: 'product_sync',
        utm_campaign: 'cheetah_1click_scale',
        utm_content: 'sag_organic',
        created_at: ord.created_at,
      });

      const placedMs = new Date(ord.created_at).getTime();
      timelineRows.push(
        {
          id: crypto.randomUUID(),
          order_id: ord.id,
          event_type: 'system',
          author_initials: 'CC',
          author_name: 'CheetahCheckout',
          message: 'Customer started checkout',
          created_at: new Date(placedMs - 60000).toISOString(),
        },
        {
          id: crypto.randomUUID(),
          order_id: ord.id,
          event_type: 'system',
          author_initials: 'CC',
          author_name: 'CheetahCheckout',
          message: 'Customer placed the order',
          created_at: ord.created_at,
        }
      );
    });

    await chunkInsert('order_items', itemRows);
    await chunkInsert('order_addresses', addrRows);
    await chunkInsert('order_attribution', attrRows);
    await chunkInsert('order_timeline_events', timelineRows);
  } catch (extErr) {
    console.warn('[storeService] Order details extension seed skipped:', extErr.message);
  }
}

export async function ensureMerchantStore(user) {
  if (!isSupabaseConfigured || !supabase || !user?.id) return null;

  const { data: existingStore, error: storeErr } = await supabase
    .from('stores')
    .select('*')
    .eq('owner_user_id', user.id)
    .maybeSingle();

  if (storeErr) {
    if (isMissingTableError(storeErr)) return { missingSchema: true };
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
      if (isMissingTableError(createErr)) return { missingSchema: true };
      throw new Error(createErr.message);
    }
    store = created;
  }

  const { count } = await supabase
    .from('checkout_sessions')
    .select('id', { count: 'exact', head: true })
    .eq('store_id', store.id);

  if (!count) {
    await seedInitialStoreTelemetry(store);
  }

  return store;
}

export async function updateMerchantStoreProfile(userId, { storeDomain, storeName }) {
  if (!isSupabaseConfigured || !supabase) return null;
  const updates = { updated_at: new Date().toISOString() };
  if (storeDomain) {
    updates.store_domain = storeDomain;
    updates.store_name = storeDomain;
  } else if (storeName) {
    updates.store_name = storeName;
  }

  const { data, error } = await supabase
    .from('stores')
    .update(updates)
    .eq('owner_user_id', userId)
    .select('*')
    .maybeSingle();

  if (error && !isMissingTableError(error)) {
    throw new Error(error.message);
  }
  return data;
}
