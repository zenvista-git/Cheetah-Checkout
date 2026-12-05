import crypto from 'crypto';
import { supabase } from '../config/supabase.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  createCashfreePaymentLink,
  resolveCashfreeCredentials,
  upsertPaymentTransaction,
} from './cashfreeService.js';
import { signCheckoutRecoveryToken } from './checkoutService.js';
import { sendAbandonedRecoveryEmail } from './emailService.js';
import { getShopifyClientForUser } from './shopifyClient.js';
import { getShopifyEnvConfig } from './shopifyCrypto.js';
import { appendStoreLog, ensureMerchantStore, getAllStoreModuleConfigs } from './storeService.js';

function formatCheckoutDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatMoney(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function mapStageToSessionState(stage = '') {
  switch (String(stage || '').toLowerCase()) {
    case 'login':
      return 'Login Completed';
    case 'address':
      return 'Address Added';
    case 'payment':
      return 'Payment Page';
    case 'processing':
      return 'Payment Initiated';
    default:
      return 'Payment Page';
  }
}

async function fetchAbandonedActivityMap(storeId) {
  const { data } = await supabase
    .from('store_logs')
    .select('id, event_name, actor_email, payload, created_at')
    .eq('store_id', storeId)
    .eq('log_type', 'activity')
    .in('event_name', ['abandoned:comment', 'abandoned:nudge', 'abandoned:recovered', 'checkout:session_meta'])
    .order('created_at', { ascending: false })
    .limit(250);

  const commentsByCheckout = {};
  const nudgeByCheckout = {};
  const recoveredByCheckout = {};
  const sessionMetaById = {};
  for (const row of data || []) {
    if (row.event_name === 'checkout:session_meta' && row.payload?.sessionId) {
      if (!sessionMetaById[row.payload.sessionId] && row.payload.shippingAddress) {
        sessionMetaById[row.payload.sessionId] = row.payload.shippingAddress;
      }
      continue;
    }

    const cid = row.payload?.checkoutId;
    if (!cid) continue;
    if (row.event_name === 'abandoned:comment') {
      commentsByCheckout[cid] = [
        ...(commentsByCheckout[cid] || []),
        {
          id: row.id,
          eventType: 'comment',
          authorInitials: row.payload?.authorInitials || 'AD',
          authorName: row.payload?.authorName || row.actor_email || 'Admin',
          message: row.payload?.message || '',
          time: formatCheckoutDate(row.created_at),
        },
      ];
    } else if (row.event_name === 'abandoned:nudge' && !nudgeByCheckout[cid]) {
      nudgeByCheckout[cid] = {
        channel: row.payload?.channel || 'WhatsApp',
        sentAtIso: row.created_at,
        sentAtLabel: formatCheckoutDate(row.created_at),
        paymentLinkUrl: row.payload?.paymentLinkUrl || '',
        recoveryUrl: row.payload?.recoveryUrl || '',
        whatsappUrl: row.payload?.whatsappUrl || '',
        emailSent: Boolean(row.payload?.emailSent),
      };
    } else if (row.event_name === 'abandoned:recovered' && !recoveredByCheckout[cid]) {
      recoveredByCheckout[cid] = {
        orderNumber: row.payload?.orderNumber || '',
        shopifyOrderId: row.payload?.shopifyOrderId || '',
        recoveredAt: formatCheckoutDate(row.created_at),
      };
    }
  }
  return { commentsByCheckout, nudgeByCheckout, recoveredByCheckout, sessionMetaById };
}

async function fetchLiveShopifyAbandoned(userId) {
  try {
    const client = await getShopifyClientForUser(userId);
    const data = await client.graphql(`
      query ListAbandonedCheckouts {
        abandonedCheckouts(first: 50, sortKey: CREATED_AT, reverse: true) {
          edges {
            node {
              id
              name
              createdAt
              updatedAt
              abandonedCheckoutUrl
              totalPriceSet { shopMoney { amount } }
              subtotalPriceSet { shopMoney { amount } }
              totalTaxSet { shopMoney { amount } }
              customer {
                firstName
                lastName
                email
                phone
                numberOfOrders
              }
              shippingAddress {
                name
                address1
                address2
                city
                province
                zip
                country
              }
              lineItems(first: 20) {
                edges {
                  node {
                    id
                    title
                    quantity
                    image { url }
                    variant { title price }
                  }
                }
              }
            }
          }
        }
      }
    `);

    return {
      protectedDataPending: false,
      rows: (data?.abandonedCheckouts?.edges || []).map(({ node: c }) => {
        const rawAmount = Number(c.totalPriceSet?.shopMoney?.amount || 0);
        const subtotal = Number(c.subtotalPriceSet?.shopMoney?.amount || rawAmount);
        const taxAmount = Number(c.totalTaxSet?.shopMoney?.amount || 0);
        const name = [c.customer?.firstName, c.customer?.lastName].filter(Boolean).join(' ') || c.shippingAddress?.name || 'Guest Shopper';
        const items = (c.lineItems?.edges || []).map(({ node: li }) => {
          const price = Number(li.variant?.price || 0);
          return {
            id: li.id,
            title: li.title,
            variantTitle: li.variant?.title === 'Default Title' ? '' : li.variant?.title || '',
            imageUrl: li.image?.url || '',
            unitPrice: price,
            quantity: Number(li.quantity || 1),
            lineTotal: price * Number(li.quantity || 1),
          };
        });

        const sa = c.shippingAddress;
        return {
          id: encodeURIComponent(c.id),
          rawId: c.id,
          checkoutNumber: c.name || `#AB-${String(c.id).split('/').pop()}`,
          customer: name,
          email: c.customer?.email || '',
          phone: c.customer?.phone || '',
          amount: formatMoney(rawAmount),
          rawAmount,
          sessionState: sa ? 'Address Added' : 'Payment Page',
          date: formatCheckoutDate(c.createdAt),
          updatedAt: formatCheckoutDate(c.updatedAt || c.createdAt),
          createdAtIso: c.createdAt,
          updatedAtIso: c.updatedAt || c.createdAt,
          recoveryUrl: c.abandonedCheckoutUrl || '',
          items,
          summary: {
            itemCount: items.reduce((s, it) => s + it.quantity, 0),
            subtotal,
            shippingFee: Math.max(0, rawAmount - subtotal - taxAmount),
            taxAmount,
            discount: 0,
            total: rawAmount,
          },
          customerProfile: {
            name,
            orderCountLabel: `${c.customer?.numberOfOrders || 0} orders`,
            email: c.customer?.email || '',
            phone: c.customer?.phone || '',
            shippingAddress: sa
              ? {
                  fullName: sa.name || name,
                  line1: [sa.address1, sa.address2].filter(Boolean).join(', '),
                  city: sa.city || '',
                  state: sa.province || '',
                  postalCode: sa.zip || '',
                  country: sa.country || 'India',
                }
              : null,
          },
          attribution: { landingPage: '/', origReferer: 'shopify', utmSource: '', utmMedium: '' },
          transactions: [],
        };
      }),
    };
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    const isPcd = msg.includes('not approved to access') || msg.includes('protected customer data');
    if (err.code !== 'SHOPIFY_NOT_CONNECTED' && !isPcd) {
      console.warn('[abandonedService] Shopify abandonedCheckouts skipped:', err.message);
    }
    return { protectedDataPending: isPcd, rows: [] };
  }
}

async function getCombinedAbandonedRows(user) {
  const store = await ensureMerchantStore(user);
  if (!store || store.missingSchema) {
    return { shopifyConnected: false, protectedDataPending: false, rows: [], commentsByCheckout: {}, nudgeByCheckout: {} };
  }

  const [sessionsRes, activityMap, shopifyRes] = await Promise.all([
    supabase
      .from('checkout_sessions')
      .select('*')
      .eq('store_id', store.id)
      .eq('status', 'ABANDONED')
      .order('created_at', { ascending: false })
      .limit(100),
    fetchAbandonedActivityMap(store.id),
    store.shopify_connected
      ? fetchLiveShopifyAbandoned(user.id)
      : Promise.resolve({ protectedDataPending: false, rows: [] }),
  ]);

  const envCfg = getShopifyEnvConfig();
  const shopSlug = encodeURIComponent(store.shopify_domain || store.id);
  const buildRecoveryUrl = (cid) => {
    const rt = signCheckoutRecoveryToken({ storeId: store.id, checkoutId: cid });
    return `${envCfg.clientUrl}/checkout/${shopSlug}?recover=${encodeURIComponent(cid)}&rt=${encodeURIComponent(rt)}`;
  };

  const dbRows = (sessionsRes.data || []).map((s) => {
    const items = Array.isArray(s.cart_items) ? s.cart_items : [];
    const total = Number(s.cart_total_inr || 0);
    const sa =
      s.shipping_address && Object.keys(s.shipping_address).length > 0
        ? s.shipping_address
        : activityMap.sessionMetaById[s.id] || null;
    const stateLabel = s.failure_reason ? 'Payment Failed' : mapStageToSessionState(s.funnel_stage);

    return {
      id: s.id,
      rawId: s.id,
      checkoutNumber: s.shopify_checkout_token || `#CHK-${s.id.slice(0, 6).toUpperCase()}`,
      customer: s.shopper_name || s.shopper_phone || sa?.fullName || 'Shopper',
      email: s.shopper_email || '',
      phone: s.shopper_phone || sa?.phone || '',
      amount: formatMoney(total),
      rawAmount: total,
      sessionState: stateLabel,
      failureReason: s.failure_reason || '',
      date: formatCheckoutDate(s.created_at),
      updatedAt: formatCheckoutDate(s.updated_at || s.created_at),
      createdAtIso: s.created_at,
      updatedAtIso: s.updated_at || s.created_at,
      recoveryUrl: buildRecoveryUrl(s.id),
      cashfreePaymentLinkUrl: s.cashfree_payment_link_url || '',
      items,
      summary: {
        itemCount: items.reduce((sum, it) => sum + Number(it.quantity || 1), 0),
        subtotal: total + Number(s.discount_inr || 0),
        shippingFee: 0,
        taxAmount: 0,
        discount: Number(s.discount_inr || 0),
        total,
      },
      customerProfile: {
        name: s.shopper_name || sa?.fullName || 'Guest Shopper',
        orderCountLabel: '1-Click Checkout Session',
        email: s.shopper_email || '',
        phone: s.shopper_phone || sa?.phone || '',
        shippingAddress: sa,
      },
      attribution: {
        landingPage: '/',
        origReferer: s.utm_source || 'direct',
        utmSource: s.utm_source || '',
        utmMedium: s.utm_medium || '',
      },
      transactions: [],
    };
  });

  const combined = [...dbRows, ...shopifyRes.rows].map((row) => {
    const cid = row.rawId || row.id;
    const nudge = activityMap.nudgeByCheckout[row.id] || activityMap.nudgeByCheckout[cid] || null;
    const rec = activityMap.recoveredByCheckout[row.id] || activityMap.recoveredByCheckout[cid] || null;
    return {
      ...row,
      shopifyRecoveryUrl: row.recoveryUrl || '',
      recoveryUrl: buildRecoveryUrl(cid),
      cashfreePaymentLinkUrl: nudge?.paymentLinkUrl || row.cashfreePaymentLinkUrl || '',
      nudgeInfo: nudge,
      recoveredInfo: rec,
    };
  });

  return {
    shopifyConnected: Boolean(store.shopify_connected),
    protectedDataPending: Boolean(shopifyRes.protectedDataPending),
    rows: combined,
    commentsByCheckout: activityMap.commentsByCheckout,
    nudgeByCheckout: activityMap.nudgeByCheckout,
  };
}

export async function listAbandonedCheckouts(user, filters = {}) {
  const { shopifyConnected, protectedDataPending, rows } = await getCombinedAbandonedRows(user);

  const q = String(filters.search || '').trim().toLowerCase();
  const searchField = String(filters.searchField || 'all');
  const minAmt = filters.minAmount !== '' && filters.minAmount !== undefined ? Number(filters.minAmount) : null;
  const maxAmt = filters.maxAmount !== '' && filters.maxAmount !== undefined ? Number(filters.maxAmount) : null;
  const fromMs = filters.fromDate ? new Date(`${filters.fromDate}T00:00:00`).getTime() : null;
  const toMs = filters.toDate ? new Date(`${filters.toDate}T23:59:59.999`).getTime() : null;

  const filtered = rows.filter((row) => {
    if (filters.sessionState && filters.sessionState !== 'all') {
      if (row.sessionState.toLowerCase() !== filters.sessionState.toLowerCase()) return false;
    }
    if (minAmt !== null && !Number.isNaN(minAmt) && row.rawAmount < minAmt) return false;
    if (maxAmt !== null && !Number.isNaN(maxAmt) && row.rawAmount > maxAmt) return false;
    const ms = new Date(row.createdAtIso).getTime();
    if (fromMs !== null && !Number.isNaN(fromMs) && ms < fromMs) return false;
    if (toMs !== null && !Number.isNaN(toMs) && ms > toMs) return false;

    if (q) {
      if (searchField === 'checkout_id') return row.checkoutNumber.toLowerCase().includes(q) || row.id.toLowerCase().includes(q);
      if (searchField === 'email') return row.email.toLowerCase().includes(q);
      if (searchField === 'phone') return row.phone.toLowerCase().includes(q);
      if (searchField === 'customer') return row.customer.toLowerCase().includes(q);
      return (
        row.checkoutNumber.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.phone.toLowerCase().includes(q) ||
        row.customer.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const dir = filters.sortDir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    if (filters.sortBy === 'amount') return (a.rawAmount - b.rawAmount) * dir;
    const aMs = new Date(filters.sortBy === 'updated_at' ? a.updatedAtIso : a.createdAtIso).getTime();
    const bMs = new Date(filters.sortBy === 'updated_at' ? b.updatedAtIso : b.createdAtIso).getTime();
    return (aMs - bMs) * dir;
  });

  const page = Math.max(1, Number(filters.page || 1));
  const limit = Math.max(1, Math.min(500, Number(filters.limit || 10)));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;

  return {
    shopifyConnected,
    protectedDataPending,
    checkouts: filtered.slice(start, start + limit),
    pagination: {
      page: safePage,
      limit,
      total,
      totalPages,
      hasPrev: safePage > 1,
      hasNext: safePage < totalPages,
    },
  };
}

export async function getAbandonedCheckoutDetails(user, checkoutKey) {
  const { rows, commentsByCheckout, nudgeByCheckout } = await getCombinedAbandonedRows(user);
  const cleanKey = decodeURIComponent(String(checkoutKey || '')).replace(/^#/, '').toLowerCase();
  const idx = rows.findIndex(
    (c) =>
      c.id.toLowerCase() === cleanKey ||
      decodeURIComponent(c.id).toLowerCase() === cleanKey ||
      c.checkoutNumber.replace(/^#/, '').toLowerCase() === cleanKey
  );
  if (idx < 0) return null;

  const row = rows[idx];
  const baseTimeline = [
    ...(row.recoveredInfo
      ? [
          {
            id: `sys-recovered-${row.id}`,
            eventType: 'system',
            authorInitials: 'CF',
            authorName: 'Cashfree Recovery',
            message: `Checkout recovered & converted to Shopify order ${row.recoveredInfo.orderNumber}`,
            time: row.recoveredInfo.recoveredAt,
          },
        ]
      : []),
    ...(row.nudgeInfo
      ? [
          {
            id: `sys-nudge-${row.id}`,
            eventType: 'system',
            authorInitials: row.nudgeInfo.channel === 'Email' ? 'EM' : 'WA',
            authorName: 'Recovery Engine',
            message: `${row.nudgeInfo.channel} nudge triggered${row.nudgeInfo.paymentLinkUrl ? ' with Cashfree Pay Link' : ''}`,
            time: row.nudgeInfo.sentAtLabel,
          },
        ]
      : []),
    {
      id: `sys-created-${row.id}`,
      eventType: 'system',
      authorInitials: 'CC',
      authorName: 'CheetahCheckout',
      message: row.failureReason
        ? `Checkout dropped (${row.failureReason})`
        : `Checkout abandoned at stage: ${row.sessionState}`,
      time: row.date,
    },
  ];
  const customEvents = commentsByCheckout[row.id] || [];

  return {
    ...row,
    nudgeInfo: nudgeByCheckout[row.id] || null,
    prevCheckoutId: idx > 0 ? rows[idx - 1].id : null,
    nextCheckoutId: idx < rows.length - 1 ? rows[idx + 1].id : null,
    timeline: [...customEvents, ...baseTimeline],
  };
}

export async function addAbandonedComment(user, checkoutId, message) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) throw new AppError('Comment cannot be empty.', { statusCode: 400, code: 'VALIDATION_ERROR' });

  const store = await ensureMerchantStore(user);
  const initials = (user?.name || 'AD')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  await appendStoreLog(store.id, {
    logType: 'activity',
    eventName: 'abandoned:comment',
    actorEmail: user.email,
    payload: {
      checkoutId,
      authorInitials: initials,
      authorName: user?.name || user?.email || 'Admin',
      message: cleanMsg,
    },
  });

  return {
    id: `cmt-${Date.now()}`,
    eventType: 'comment',
    authorInitials: initials,
    authorName: user?.name || 'Admin',
    message: cleanMsg,
    time: formatCheckoutDate(new Date().toISOString()),
  };
}

export async function triggerAbandonedNudge(
  user,
  checkoutId,
  channelOrOpts = 'WhatsApp'
) {
  const opts =
    typeof channelOrOpts === 'string'
      ? { channel: channelOrOpts, includeCashfreeLink: true }
      : channelOrOpts || {};
  const channel = opts.channel || 'WhatsApp';
  const includeCashfreeLink = opts.includeCashfreeLink !== false;

  const store = await ensureMerchantStore(user);
  const nowIso = new Date().toISOString();
  const envCfg = getShopifyEnvConfig();
  const shopSlug = encodeURIComponent(store.shopify_domain || store.id);
  const rt = signCheckoutRecoveryToken({ storeId: store.id, checkoutId });
  const recoveryUrl = `${envCfg.clientUrl}/checkout/${shopSlug}?recover=${encodeURIComponent(checkoutId)}&rt=${encodeURIComponent(rt)}`;

  const details = await getAbandonedCheckoutDetails(user, checkoutId).catch(() => null);
  const configs = await getAllStoreModuleConfigs(store.id);
  const creds = resolveCashfreeCredentials(store, configs);

  let paymentLinkUrl = details?.cashfreePaymentLinkUrl || '';
  let linkId = '';
  let linkError = '';

  if (includeCashfreeLink && creds.configured && details && Number(details.rawAmount || 0) >= 1) {
    try {
      linkId = `cflink_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const isUuid = /^[0-9a-f-]{36}$/i.test(String(details.id || checkoutId));
      const cfLink = await createCashfreePaymentLink({
        creds,
        linkId,
        amountInr: details.rawAmount,
        currency: store.currency || 'INR',
        customer: {
          name: details.customer || details.customerProfile?.name || 'Shopper',
          phone: details.phone || details.customerProfile?.phone || '',
          email: details.email || details.customerProfile?.email || '',
        },
        purpose: `Complete ${details.checkoutNumber} (${store.store_name || store.shopify_domain})`,
        returnUrl: `${envCfg.clientUrl}/checkout/${shopSlug}?cf_link_paid=${encodeURIComponent(linkId)}&recover=${encodeURIComponent(details.id)}`,
        notifyUrl: `${envCfg.appUrl}/api/checkout/webhooks/cashfree`,
        linkNotes: {
          storeId: store.id,
          abandonedCheckoutId: String(details.id),
          sessionId: isUuid ? String(details.id) : '',
        },
      });

      paymentLinkUrl = cfLink.linkUrl;

      await upsertPaymentTransaction({
        store_id: store.id,
        session_id: isUuid ? String(details.id) : null,
        abandoned_checkout_id: String(details.id),
        gateway: 'cashfree',
        environment: creds.environment,
        gateway_order_id: linkId,
        payment_link_id: linkId,
        payment_link_url: paymentLinkUrl,
        payment_method: 'payment_link',
        amount_inr: Number(details.rawAmount || 0),
        currency: store.currency || 'INR',
        status: 'CREATED',
        customer_snapshot: {
          shopper: {
            name: details.customer,
            email: details.email,
            phone: details.phone,
          },
          shippingAddress: details.customerProfile?.shippingAddress || {},
        },
        cart_snapshot: details.items || [],
      });

      if (isUuid) {
        await supabase
          .from('checkout_sessions')
          .update({
            cashfree_payment_link_id: linkId,
            cashfree_payment_link_url: paymentLinkUrl,
            recovery_token: rt,
            recovery_channel: channel,
            recovery_sent_at: nowIso,
          })
          .eq('id', details.id)
          .eq('store_id', store.id)
          .then(() => {}, () => {});
      }
    } catch (err) {
      linkError = err.message || 'Cashfree link generation skipped';
      console.warn('[abandonedService] Cashfree payment link warning:', linkError);
    }
  }

  let emailSent = false;
  if (channel === 'Email' && details?.email) {
    const mailRes = await sendAbandonedRecoveryEmail({
      toEmail: details.email,
      customerName: details.customer || 'Shopper',
      storeName: store.store_name || store.shopify_domain || 'CheetahCheckout Store',
      checkoutNumber: details.checkoutNumber || '',
      amountLabel: details.amount || '',
      items: details.items || [],
      recoveryUrl,
      paymentLinkUrl,
    });
    emailSent = Boolean(mailRes?.emailSent);
  }

  const digits = String(details?.phone || '').replace(/\D/g, '');
  const waPhone = digits.length === 10 ? `91${digits}` : digits;
  const waText = encodeURIComponent(
    `Hi ${details?.customer || 'there'}, your cart (${details?.amount || ''}) on ${
      store.store_name || store.shopify_domain || 'our store'
    } is reserved! Pay instantly: ${paymentLinkUrl || recoveryUrl}`
  );
  const whatsappUrl = waPhone ? `https://wa.me/${waPhone}?text=${waText}` : '';

  await appendStoreLog(store.id, {
    logType: 'activity',
    eventName: 'abandoned:nudge',
    actorEmail: user.email,
    payload: {
      checkoutId,
      channel,
      recoveryUrl,
      paymentLinkUrl,
      linkId,
      whatsappUrl,
      emailSent,
    },
  });

  return {
    recoveryUrl,
    paymentLinkUrl,
    linkId,
    linkError: linkError || undefined,
    whatsappUrl,
    emailSent,
    nudgeInfo: {
      channel,
      sentAtIso: nowIso,
      sentAtLabel: formatCheckoutDate(nowIso),
      paymentLinkUrl,
      recoveryUrl,
      whatsappUrl,
      emailSent,
    },
    event: {
      id: `nudge-${Date.now()}`,
      eventType: 'system',
      authorInitials: channel === 'Email' ? 'EM' : 'WA',
      authorName: 'Recovery Engine',
      message: `${channel} recovery nudge ${
        paymentLinkUrl ? '+ Cashfree Pay Link ' : ''
      }generated for checkout ${details?.checkoutNumber || checkoutId}${
        emailSent ? ' (Email Sent)' : ''
      }`,
      time: formatCheckoutDate(nowIso),
    },
  };
}
