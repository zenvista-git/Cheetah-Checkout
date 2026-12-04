import crypto from 'crypto';
import { supabase, isSupabaseConfigured } from '../config/supabase.js';
import { ensureMerchantStore, isMissingTableError } from './storeService.js';

export const STORE_PRODUCT_CATALOG = [
  {
    sku: 'ZMS12',
    productTitle: '[ZMS12] Transparent Glass Perfume Bottle With Long Silver Matte Cap - 50ml',
    variantTitle: '50ml / Pack of 10',
    unitPrice: 630,
    imageUrl: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=180&q=80',
  },
  {
    sku: 'LUX08',
    productTitle: '[LUX08] Frosted Amber Serum Dropper Bottle - 30ml',
    variantTitle: '30ml / Pack of 12',
    unitPrice: 840,
    imageUrl: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=180&q=80',
  },
  {
    sku: 'MAT24',
    productTitle: '[MAT24] Matte Black Luxury Diffuser Reed Jar - 100ml',
    variantTitle: '100ml / Set of 6',
    unitPrice: 1120,
    imageUrl: 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=180&q=80',
  },
  {
    sku: 'GLD15',
    productTitle: '[GLD15] Champagne Mist Atomizer Bottle - 15ml',
    variantTitle: '15ml / Pack of 20',
    unitPrice: 520,
    imageUrl: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=180&q=80',
  },
];

export function formatOrderTime(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildFallbackOrderDetails(orderKey, baseSummary = {}) {
  const cleanId = String(orderKey || '#4390');
  const net = Number(baseSummary.rawAmount || 943.4);
  const shipping = net > 800 ? 200 : 0;
  const taxable = Math.max(1, (net - shipping) / 1.18);
  const tax = Number((net - shipping - taxable).toFixed(2));
  const subtotal = Number(taxable.toFixed(2));

  return {
    id: cleanId,
    orderNumber: baseSummary.orderNumber || (cleanId.startsWith('#') ? cleanId : `#${cleanId}`),
    paymentStatus: baseSummary.status || 'Paid',
    fulfillmentStatus: baseSummary.fulfillmentStatus || 'Unfulfilled',
    createdAt: baseSummary.date || 'Dec 1, 2026, 06:39 AM',
    prevOrderId: null,
    nextOrderId: null,
    items: [
      {
        id: 'item-1',
        sku: 'ZMS12',
        productTitle: '[ZMS12] Transparent Glass Perfume Bottle With Long Silver Matte Cap - 50ml',
        variantTitle: '50ml / Pack of 10',
        imageUrl: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=180&q=80',
        unitPrice: subtotal,
        quantity: 1,
        lineTotal: subtotal,
        fulfillmentStatus: baseSummary.fulfillmentStatus || 'Unfulfilled',
      },
    ],
    summary: {
      itemCount: 1,
      subtotal,
      shippingMethod: 'Standard',
      shippingFee: shipping,
      taxLabel: 'IGST 18%',
      taxAmount: tax,
      discount: 0,
      total: net,
      paid: net,
    },
    customer: {
      name: baseSummary.customer || 'Aadil Malik',
      orderCount: 1,
      email: baseSummary.email || 'aadil006@icloud.com',
      phone: baseSummary.phone || '+91 8899707008',
      shippingAddress: {
        fullName: baseSummary.customer || 'Aadil Malik',
        line1: '3226 Sector 71 Stadium Road',
        city: 'Mohali',
        state: 'Punjab',
        postalCode: '160071',
        country: 'India',
      },
      billingSameAsShipping: true,
    },
    attribution: {
      landingPage: '/products/zms12-transparent-glass-perfume-bottle-50ml',
      origReferer: 'https://www.google.com/',
      utmMedium: 'product_sync',
      utmContent: 'sag_organic',
      utmCampaign: 'cheetah_1click_scale',
      utmSource: 'google',
    },
    transactions: [
      {
        id: `CFREORD5${cleanId.replace(/[^A-Z0-9]/gi, '').slice(0, 8)}`,
        status: 'Success',
        amount: net,
        method: baseSummary.paymentMode || 'UPI',
        gateway: baseSummary.method || 'Cashfree Payments',
        paidAt: baseSummary.date || 'Dec 1, 2026, 06:39 AM',
      },
    ],
    timeline: [
      {
        id: 'ev-2',
        eventType: 'system',
        authorInitials: 'CC',
        authorName: 'CheetahCheckout',
        message: 'Customer placed the order',
        time: baseSummary.date || '06:39 AM',
      },
      {
        id: 'ev-1',
        eventType: 'system',
        authorInitials: 'CC',
        authorName: 'CheetahCheckout',
        message: 'Customer started checkout',
        time: '06:38 AM',
      },
    ],
  };
}

function normalizeCompactText(val) {
  return String(val || '').toLowerCase().replace(/[\s\-()]/g, '');
}

function matchesSearchField(order, query, searchField = 'all') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const qCompact = normalizeCompactText(q);

  const fields = {
    order_id: () => String(order.orderNumber || '').toLowerCase().includes(q) || normalizeCompactText(order.orderNumber).includes(qCompact),
    customer: () => String(order.customer || '').toLowerCase().includes(q),
    email: () => String(order.email || '').toLowerCase().includes(q),
    phone: () => String(order.phone || '').toLowerCase().includes(q) || normalizeCompactText(order.phone).includes(qCompact),
  };

  if (searchField && searchField !== 'all' && fields[searchField]) {
    return fields[searchField]();
  }
  return Object.values(fields).some((fn) => fn());
}

function applyOrderFiltersAndSort(rows, filters = {}) {
  const {
    search = '',
    searchField = 'all',
    status = 'all',
    paymentMode = 'all',
    fulfillmentStatus = 'all',
    minAmount = '',
    maxAmount = '',
    fromDate = '',
    toDate = '',
    sortBy = 'created_at',
    sortDir = 'desc',
  } = filters;

  const minAmt = minAmount !== '' && minAmount !== null && minAmount !== undefined ? Number(minAmount) : null;
  const maxAmt = maxAmount !== '' && maxAmount !== null && maxAmount !== undefined ? Number(maxAmount) : null;
  const fromMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
  const toMs = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null;

  const filtered = rows.filter((o) => {
    if (status && status !== 'all') {
      const targetStatus = status.toLowerCase();
      const rowStatus = String(o.status || '').toLowerCase();
      const isPaidAlias = targetStatus === 'paid' && (rowStatus === 'paid' || rowStatus === 'settled');
      if (!isPaidAlias && rowStatus !== targetStatus) return false;
    }

    if (paymentMode && paymentMode !== 'all') {
      const targetMode = paymentMode.toLowerCase().trim();
      const rowMode = String(o.paymentMode || '').toLowerCase().trim();
      const isCodAlias = (targetMode === 'cod' || targetMode === 'partial cod') && (rowMode === 'cod' || rowMode === 'partial cod');
      if (!isCodAlias && rowMode !== targetMode) return false;
    }

    if (fulfillmentStatus && fulfillmentStatus !== 'all') {
      if (String(o.fulfillmentStatus || 'Unfulfilled').toLowerCase() !== fulfillmentStatus.toLowerCase()) {
        return false;
      }
    }

    if (minAmt !== null && !Number.isNaN(minAmt) && Number(o.rawAmount || 0) < minAmt) {
      return false;
    }
    if (maxAmt !== null && !Number.isNaN(maxAmt) && Number(o.rawAmount || 0) > maxAmt) {
      return false;
    }

    if (fromMs !== null && !Number.isNaN(fromMs)) {
      const createdMs = new Date(o.createdAtIso || o.date).getTime();
      if (!Number.isNaN(createdMs) && createdMs < fromMs) return false;
    }
    if (toMs !== null && !Number.isNaN(toMs)) {
      const createdMs = new Date(o.createdAtIso || o.date).getTime();
      if (!Number.isNaN(createdMs) && createdMs > toMs) return false;
    }

    if (!matchesSearchField(o, search, searchField)) {
      return false;
    }

    return true;
  });

  const dirMultiplier = String(sortDir).toLowerCase() === 'asc' ? 1 : -1;
  return [...filtered].sort((a, b) => {
    const aIso = sortBy === 'updated_at' ? a.updatedAtIso || a.createdAtIso : a.createdAtIso;
    const bIso = sortBy === 'updated_at' ? b.updatedAtIso || b.createdAtIso : b.createdAtIso;
    const diff = (new Date(aIso).getTime() || 0) - (new Date(bIso).getTime() || 0);
    if (diff !== 0) return diff * dirMultiplier;
    return String(a.orderNumber || '').localeCompare(String(b.orderNumber || '')) * dirMultiplier;
  });
}

export async function listOrders(user, filters = {}) {
  const { page = 1, limit = 10 } = filters;
  const store = await ensureMerchantStore(user);
  if (!store || store.missingSchema) {
    return {
      missingSchema: true,
      orders: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 1, hasPrev: false, hasNext: false },
    };
  }

  const [{ data: orders, error }, { data: methods }, { data: transactions }] = await Promise.all([
    supabase
      .from('orders')
      .select('*, shoppers(full_name, email, phone)')
      .eq('store_id', store.id)
      .order('created_at', { ascending: false })
      .limit(500),
    supabase.from('payment_methods').select('*'),
    supabase.from('payment_transactions').select('*').order('paid_at', { ascending: false }),
  ]);

  if (error) {
    if (isMissingTableError(error)) {
      return {
        missingSchema: true,
        orders: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 1, hasPrev: false, hasNext: false },
      };
    }
    throw new Error(error.message);
  }

  const methodsMap = new Map((methods || []).map((m) => [m.id, m.display_name]));
  const txByOrder = new Map((transactions || []).map((t) => [t.order_id, t]));

  const normalized = (orders || []).map((o) => {
    const tx = txByOrder.get(o.id);
    const mode = (methodsMap.get(tx?.method_id) || 'UPI').toUpperCase();
    const mappedStatus = o.order_status === 'Settled' ? 'Paid' : o.order_status;
    const createdAtIso = o.created_at;
    const updatedAtIso = o.updated_at || tx?.paid_at || o.created_at;

    return {
      id: o.id,
      orderNumber: o.order_number,
      customer: o.shoppers?.full_name || 'Guest Shopper',
      email: o.shoppers?.email || 'shopper@example.com',
      phone: o.shoppers?.phone || '+91 98••• •••••',
      method: tx?.provider_detail || '1-Tap UPI',
      paymentMode: mode,
      amount: `₹${Number(o.net_amount_inr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      rawAmount: Number(o.net_amount_inr || 0),
      status: mappedStatus,
      fulfillmentStatus: o.fulfillment_status || 'Unfulfilled',
      latency: `${((tx?.auth_latency_ms || 180) / 1000).toFixed(2)}s`,
      date: formatOrderTime(createdAtIso),
      updatedAt: formatOrderTime(updatedAtIso),
      createdAtIso,
      updatedAtIso,
    };
  });

  const list = applyOrderFiltersAndSort(normalized, filters);

  const pageSize = Math.max(1, Math.min(500, Number(limit) || 10));
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const startIdx = (safePage - 1) * pageSize;
  const pagedOrders = list.slice(startIdx, startIdx + pageSize);

  return {
    missingSchema: false,
    orders: pagedOrders,
    pagination: {
      page: safePage,
      limit: pageSize,
      total,
      totalPages,
      hasPrev: safePage > 1,
      hasNext: safePage < totalPages,
    },
  };
}

export async function getOrderDetails(user, orderKey) {
  const store = await ensureMerchantStore(user);
  if (!store || store.missingSchema) {
    return { missingSchema: true, order: buildFallbackOrderDetails(orderKey) };
  }

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(orderKey));
  const cleanNumber = String(orderKey).startsWith('#') ? String(orderKey) : `#${orderKey}`;

  const { data: orderRow, error: ordErr } = await supabase
    .from('orders')
    .select('*, shoppers(*)')
    .eq('store_id', store.id)
    .eq(isUuid ? 'id' : 'order_number', isUuid ? orderKey : cleanNumber)
    .maybeSingle();

  if (ordErr) {
    if (isMissingTableError(ordErr)) return { missingSchema: true, order: buildFallbackOrderDetails(orderKey) };
    throw new Error(ordErr.message);
  }

  if (!orderRow) return { missingSchema: false, order: null };

  const [{ data: storeOrders }, { count: customerOrders }] = await Promise.all([
    supabase.from('orders').select('id').eq('store_id', store.id).order('created_at', { ascending: false }).limit(100),
    orderRow.shopper_id
      ? supabase.from('orders').select('id', { count: 'exact', head: true }).eq('store_id', store.id).eq('shopper_id', orderRow.shopper_id)
      : Promise.resolve({ count: 1 }),
  ]);

  const idx = (storeOrders || []).findIndex((o) => o.id === orderRow.id);
  const prevOrderId = idx > 0 ? storeOrders[idx - 1].id : null;
  const nextOrderId = idx >= 0 && idx < (storeOrders?.length || 0) - 1 ? storeOrders[idx + 1].id : null;

  const [txRes, methodsRes, gatewaysRes, itemsRes, addrRes, attrRes, timelineRes] = await Promise.all([
    supabase.from('payment_transactions').select('*').eq('order_id', orderRow.id),
    supabase.from('payment_methods').select('*'),
    supabase.from('payment_gateways').select('*'),
    supabase.from('order_items').select('*').eq('order_id', orderRow.id),
    supabase.from('order_addresses').select('*').eq('order_id', orderRow.id),
    supabase.from('order_attribution').select('*').eq('order_id', orderRow.id).maybeSingle(),
    supabase.from('order_timeline_events').select('*').eq('order_id', orderRow.id).order('created_at', { ascending: false }),
  ]);

  const methodsMap = new Map((methodsRes.data || []).map((m) => [m.id, m.display_name]));
  const gatewaysMap = new Map((gatewaysRes.data || []).map((g) => [g.id, g.display_name]));

  const net = Number(orderRow.net_amount_inr || 0);
  const shippingFee = Number(orderRow.shipping_fee_inr || 0);
  const taxAmt = Number(orderRow.tax_inr || 0);
  const fallback = buildFallbackOrderDetails(orderRow.id, {
    orderNumber: orderRow.order_number,
    rawAmount: net,
    customer: orderRow.shoppers?.full_name,
    email: orderRow.shoppers?.email,
    phone: orderRow.shoppers?.phone,
    status: orderRow.order_status === 'Settled' ? 'Paid' : orderRow.order_status,
    date: formatOrderTime(orderRow.created_at),
  });

  const items = !itemsRes.error && itemsRes.data?.length
    ? itemsRes.data.map((it) => ({
        id: it.id,
        sku: it.sku,
        productTitle: it.product_title,
        variantTitle: it.variant_title,
        imageUrl: it.image_url,
        unitPrice: Number(it.unit_price_inr),
        quantity: it.quantity,
        lineTotal: Number(it.line_total_inr),
        fulfillmentStatus: it.fulfillment_status,
      }))
    : fallback.items;

  const shippingAddr = !addrRes.error && addrRes.data?.find((a) => a.address_type === 'shipping');
  const billingAddr = !addrRes.error && addrRes.data?.find((a) => a.address_type === 'billing');
  const computedSubtotal = items.reduce((s, x) => s + x.lineTotal, 0);

  return {
    missingSchema: false,
    order: {
      id: orderRow.id,
      orderNumber: orderRow.order_number,
      paymentStatus: orderRow.order_status === 'Settled' ? 'Paid' : orderRow.order_status,
      fulfillmentStatus: orderRow.fulfillment_status || 'Unfulfilled',
      createdAt: formatOrderTime(orderRow.created_at),
      prevOrderId,
      nextOrderId,
      items,
      summary: {
        itemCount: items.reduce((s, x) => s + x.quantity, 0),
        subtotal: computedSubtotal,
        shippingMethod: orderRow.shipping_method || 'Standard',
        shippingFee,
        taxLabel: orderRow.tax_label || 'IGST 18%',
        taxAmount: taxAmt,
        discount: Number(orderRow.discount_inr || 0),
        total: net,
        paid: net,
      },
      customer: {
        name: orderRow.shoppers?.full_name || 'Guest Shopper',
        orderCount: customerOrders || 1,
        email: orderRow.shoppers?.email || 'shopper@example.com',
        phone: orderRow.shoppers?.phone || '+91 98110 10042',
        shippingAddress: shippingAddr
          ? {
              fullName: shippingAddr.full_name,
              line1: shippingAddr.address_line1,
              city: shippingAddr.city,
              state: shippingAddr.state,
              postalCode: shippingAddr.postal_code,
              country: shippingAddr.country,
            }
          : fallback.customer.shippingAddress,
        billingSameAsShipping: billingAddr ? billingAddr.same_as_shipping : true,
      },
      attribution: !attrRes.error && attrRes.data
        ? {
            landingPage: attrRes.data.landing_page,
            origReferer: attrRes.data.orig_referrer,
            utmMedium: attrRes.data.utm_medium,
            utmContent: attrRes.data.utm_content,
            utmCampaign: attrRes.data.utm_campaign,
            utmSource: attrRes.data.utm_source,
          }
        : fallback.attribution,
      transactions: (txRes.data || []).length
        ? txRes.data.map((t) => ({
            id: t.gateway_tx_ref || `CFREORD${t.id.slice(0, 8).toUpperCase()}`,
            status: t.tx_status === 'SUCCESS' ? 'Success' : t.tx_status,
            amount: Number(t.amount_inr),
            method: methodsMap.get(t.method_id) || 'UPI',
            gateway: gatewaysMap.get(t.gateway_id) || t.provider_detail,
            paidAt: formatOrderTime(t.paid_at),
          }))
        : fallback.transactions,
      timeline: !timelineRes.error && timelineRes.data?.length
        ? timelineRes.data.map((ev) => ({
            id: ev.id,
            eventType: ev.event_type,
            authorInitials: ev.author_initials || 'CC',
            authorName: ev.author_name || 'System',
            message: ev.message,
            time: formatOrderTime(ev.created_at),
          }))
        : fallback.timeline,
    },
  };
}

export async function createOrder(user, { customerName, email, phone, amount, methodCode = 'upi', channelCode = 'google', couponCode = '' }) {
  const store = await ensureMerchantStore(user);
  if (!store || store.missingSchema) {
    throw new Error('Run supabase_4nf_dashboard.sql first to create orders.');
  }

  const [{ data: channel }, { data: method }, { data: shopper }] = await Promise.all([
    supabase.from('sales_channels').select('id').eq('code', channelCode).maybeSingle(),
    supabase.from('payment_methods').select('id').eq('code', methodCode).maybeSingle(),
    supabase
      .from('shoppers')
      .upsert(
        {
          full_name: customerName || 'Walk-in Shopper',
          email: email || 'shopper@example.com',
          phone: phone || `+91 ${Math.floor(9000000000 + Math.random() * 999999999)}`,
        },
        { onConflict: 'phone' }
      )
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

  const orderNumber = `#${Math.floor(4500 + Math.random() * 4500)}`;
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

export async function addTimelineComment(user, orderId, message) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) throw new Error('Comment cannot be empty.');
  const initials = (user?.name || 'ZS')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('order_timeline_events')
      .insert({
        id: crypto.randomUUID(),
        order_id: orderId,
        event_type: 'comment',
        author_initials: initials,
        author_name: user?.name || 'Admin',
        message: cleanMsg,
      })
      .select('*')
      .single();

    if (!error && data) {
      return {
        id: data.id,
        eventType: data.event_type,
        authorInitials: data.author_initials,
        authorName: data.author_name,
        message: data.message,
        time: formatOrderTime(data.created_at),
      };
    }
  }

  return {
    id: crypto.randomUUID(),
    eventType: 'comment',
    authorInitials: initials,
    authorName: user?.name || 'Admin',
    message: cleanMsg,
    time: 'Just now',
  };
}

export async function updateOrderStatus(user, orderId, payload = {}) {
  const store = await ensureMerchantStore(user);
  const {
    fulfillmentStatus,
    orderStatus,
    items,
    shippingMethod,
    shippingFee,
    taxLabel,
    taxAmount,
    reason,
  } = payload;

  // Compute updated financial totals if items or shipping/tax were edited
  let subtotalInr;
  let discountInr;
  let netAmountInr;

  if (Array.isArray(items) && items.length > 0) {
    subtotalInr = items.reduce((s, it) => s + Number(it.unitPrice || 0) * Number(it.quantity || 1), 0);
    discountInr = items.reduce((s, it) => s + Number(it.discountAmount || 0), 0);
    const ship = Number(shippingFee || 0);
    const tax = Number(taxAmount || 0);
    netAmountInr = Math.max(0, Number((subtotalInr - discountInr + ship + tax).toFixed(2)));
  }

  if (!store || store.missingSchema) {
    return null;
  }

  const updates = {};
  if (fulfillmentStatus) updates.fulfillment_status = fulfillmentStatus;
  if (orderStatus) updates.order_status = orderStatus;
  if (subtotalInr !== undefined) updates.subtotal_inr = subtotalInr;
  if (discountInr !== undefined) updates.discount_inr = discountInr;
  if (netAmountInr !== undefined) updates.net_amount_inr = netAmountInr;
  if (shippingMethod !== undefined) updates.shipping_method = shippingMethod;
  if (shippingFee !== undefined) updates.shipping_fee_inr = Number(shippingFee || 0);
  if (taxLabel !== undefined) updates.tax_label = taxLabel;
  if (taxAmount !== undefined) updates.tax_inr = Number(taxAmount || 0);

  const { data, error } = await supabase
    .from('orders')
    .update(updates)
    .eq('store_id', store.id)
    .eq('id', orderId)
    .select('*')
    .maybeSingle();

  if (error && !isMissingTableError(error)) {
    throw new Error(error.message);
  }

  // Update modular 4NF order_items if edited & extension table exists
  if (Array.isArray(items) && items.length > 0) {
    try {
      await supabase.from('order_items').delete().eq('order_id', orderId);
      const nextRows = items.map((it) => {
        const qty = Math.max(1, Number(it.quantity || 1));
        const unit = Number(it.unitPrice || 0);
        const disc = Number(it.discountAmount || 0);
        return {
          id: crypto.randomUUID(),
          order_id: orderId,
          sku: it.sku || '',
          product_title: it.productTitle,
          variant_title: it.variantTitle || '',
          image_url: it.imageUrl || '',
          unit_price_inr: unit,
          quantity: qty,
          line_total_inr: Math.max(0, Number((unit * qty - disc).toFixed(2))),
          fulfillment_status: fulfillmentStatus || it.fulfillmentStatus || 'Unfulfilled',
        };
      });
      await supabase.from('order_items').insert(nextRows);
    } catch (itemErr) {
      console.warn('[orderService] order_items update skipped:', itemErr.message);
    }
  }

  // Log edit event into order_timeline_events if a reason or item edit happened
  if (reason || (Array.isArray(items) && items.length > 0)) {
    try {
      const initials = (user?.name || 'ZS')
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      const note = reason ? `Order edited: ${reason}` : 'Order items & summary updated';
      await supabase.from('order_timeline_events').insert({
        id: crypto.randomUUID(),
        order_id: orderId,
        event_type: 'system',
        author_initials: initials,
        author_name: user?.name || 'Admin',
        message: note,
      });
    } catch {
      // Ignore if optional timeline table isn't created yet
    }
  }

  return data;
}
