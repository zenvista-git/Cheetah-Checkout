import crypto from 'crypto';
import { supabase } from '../config/supabase.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  createCashfreeOrder,
  fetchCashfreeOrderStatus,
  fetchCashfreePaymentLink,
  findPaymentTransactionByOrderOrLink,
  isMissingPaymentTableError,
  resolveCashfreeCredentials,
  upsertPaymentTransaction,
  verifyCashfreeWebhookSignature,
} from './cashfreeService.js';
import { sendOtpEmail } from './emailService.js';
import {
  buildShopifyClientForStore,
  getShopifyClientByShop,
  resolvePublicStoreByIdentifier,
} from './shopifyClient.js';
import { getShopifyEnvConfig } from './shopifyCrypto.js';
import { appendStoreLog, dispatchStoreWebhooks, getAllStoreModuleConfigs } from './storeService.js';

const FUNNEL_RANK = {
  started: 1,
  login: 2,
  address: 3,
  payment: 4,
  purchased: 5,
};

const INDIA_STATE_ALIASES = {
  dl: 'delhi',
  'new delhi': 'delhi',
  mh: 'maharashtra',
  ka: 'karnataka',
  tn: 'tamil nadu',
  up: 'uttar pradesh',
  gj: 'gujarat',
  rj: 'rajasthan',
  wb: 'west bengal',
  hr: 'haryana',
  pb: 'punjab',
  ts: 'telangana',
  tg: 'telangana',
  ap: 'andhra pradesh',
  kl: 'kerala',
  mp: 'madhya pradesh',
  br: 'bihar',
  or: 'odisha',
  od: 'odisha',
  as: 'assam',
  jh: 'jharkhand',
  uk: 'uttarakhand',
  ga: 'goa',
  ch: 'chandigarh',
};

function normalizeStateName(raw = '') {
  const s = String(raw || '').trim().toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ');
  return INDIA_STATE_ALIASES[s] || s;
}

function getSigningSecret() {
  return process.env.JWT_SECRET || process.env.TOKEN_ENCRYPTION_KEY || 'cheetah_checkout_engine_secret';
}

function toVariantGid(idOrGid) {
  const raw = String(idOrGid || '').trim();
  if (!raw) return '';
  if (raw.startsWith('gid://shopify/ProductVariant/')) return raw;
  const digits = raw.replace(/\D/g, '');
  return digits ? `gid://shopify/ProductVariant/${digits}` : raw;
}

function roundMoney(num) {
  return Math.round((Number(num || 0) + Number.EPSILON) * 100) / 100;
}

function splitFullName(fullName = '') {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: 'Shopper', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: 'Customer' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

function normalizePhone(phone = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return digits.startsWith('+') ? digits : `+${digits}`;
}

function safeTimingEqual(a = '', b = '') {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function pickHigherStage(currentStage = 'started', nextStage = 'started') {
  const currRank = FUNNEL_RANK[currentStage] || 1;
  const nextRank = FUNNEL_RANK[nextStage] || 1;
  return nextRank >= currRank && FUNNEL_RANK[nextStage] ? nextStage : currentStage;
}

async function saveSessionSnapshotLog(storeId, sessionId, payload) {
  if (!storeId || !sessionId) return;
  await appendStoreLog(storeId, {
    logType: 'activity',
    eventName: 'checkout:session_meta',
    actorEmail: payload?.shopper?.email || payload?.shopper?.phone || 'storefront',
    statusCode: 200,
    payload: { sessionId, ...payload },
  });
}

async function safeUpdateCheckoutSession(sessionId, storeId, corePatch = {}, extPatch = {}) {
  if (!supabase || !sessionId || !storeId) return null;
  const fullPatch = { ...corePatch, ...extPatch };
  if (Object.keys(fullPatch).length === 0) return null;

  const { data, error } = await supabase
    .from('checkout_sessions')
    .update(fullPatch)
    .eq('id', sessionId)
    .eq('store_id', storeId)
    .select('*')
    .maybeSingle();

  if (!error) return data;
  if (isMissingPaymentTableError(error) && Object.keys(corePatch).length > 0) {
    const safeCore = { ...corePatch };
    if (safeCore.status === 'RECOVERED') safeCore.status = 'CONVERTED';
    const { data: retryData } = await supabase
      .from('checkout_sessions')
      .update(safeCore)
      .eq('id', sessionId)
      .eq('store_id', storeId)
      .select('*')
      .maybeSingle();
    return retryData || null;
  }
  return null;
}

export function signCheckoutRecoveryToken({ storeId, checkoutId, expiresInSec = 7 * 24 * 3600 }) {
  const payload = {
    storeId: String(storeId || ''),
    checkoutId: String(checkoutId || ''),
    exp: Math.floor(Date.now() / 1000) + expiresInSec,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyCheckoutRecoveryToken(token = '') {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(body).digest('base64url');
  if (!safeTimingEqual(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (parsed.exp && Math.floor(Date.now() / 1000) > Number(parsed.exp)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function resolvePublicContext(shopOrStoreId) {
  const store = await resolvePublicStoreByIdentifier(shopOrStoreId);
  const [configs, client] = await Promise.all([
    getAllStoreModuleConfigs(store.id),
    store.shopify_connected
      ? buildShopifyClientForStore(store).catch(() => null)
      : Promise.resolve(null),
  ]);
  return { store, configs, client };
}

async function hydrateCartItemsWithShopify(client, rawItems = []) {
  const inputList = Array.isArray(rawItems) ? rawItems : [];
  if (inputList.length === 0) return [];

  const variantGids = [];
  for (const item of inputList) {
    const gid = toVariantGid(item.variantId || item.variant_id || item.id);
    if (gid && gid.startsWith('gid://shopify/ProductVariant/')) {
      variantGids.push(gid);
    }
  }

  const byVariantGid = new Map();
  if (client && variantGids.length > 0) {
    try {
      const uniqueGids = [...new Set(variantGids)];
      const data = await client.graphql(
        `query HydrateCheckoutVariants($ids: [ID!]!) {
          nodes(ids: $ids) {
            ... on ProductVariant {
              id
              title
              sku
              price
              compareAtPrice
              image { url }
              inventoryItem {
                measurement {
                  weight { value unit }
                }
              }
              product {
                id
                title
                featuredImage { url }
                collections(first: 15) {
                  nodes { id title }
                }
              }
            }
          }
        }`,
        { ids: uniqueGids }
      );
      for (const node of data?.nodes || []) {
        if (node?.id) byVariantGid.set(node.id, node);
      }
    } catch (err) {
      console.warn('[checkoutService] Variant hydration fallback:', err.message);
    }
  }

  return inputList.map((item) => {
    const gid = toVariantGid(item.variantId || item.variant_id || item.id);
    const live = byVariantGid.get(gid);
    const qty = Math.max(1, Number(item.quantity || 1));

    const unitWeightGrams = (() => {
      const w = live?.inventoryItem?.measurement?.weight;
      if (!w?.value) return Number(item.grams || item.weightGrams || 250);
      if (w.unit === 'KILOGRAMS') return Number(w.value) * 1000;
      if (w.unit === 'OUNCES') return Number(w.value) * 28.35;
      if (w.unit === 'POUNDS') return Number(w.value) * 453.59;
      return Number(w.value);
    })();

    const collectionNodes = live?.product?.collections?.nodes || [];
    const unitPrice = roundMoney(
      live?.price !== undefined ? Number(live.price) : Number(item.unitPrice ?? item.price ?? 0)
    );

    return {
      variantId: live?.id || gid || '',
      productId: live?.product?.id || item.productId || '',
      title: live?.product?.title || item.title || 'Shopify Product',
      variantTitle:
        live?.title && live.title !== 'Default Title'
          ? live.title
          : item.variantTitle || '',
      sku: live?.sku || item.sku || '',
      imageUrl: live?.image?.url || live?.product?.featuredImage?.url || item.imageUrl || item.image || '',
      quantity: qty,
      unitPrice,
      compareAtPrice: live?.compareAtPrice
        ? Number(live.compareAtPrice)
        : item.compareAtPrice
        ? Number(item.compareAtPrice)
        : null,
      lineTotal: roundMoney(unitPrice * qty),
      weightKg: roundMoney((unitWeightGrams * qty) / 1000),
      collectionIds: collectionNodes.map((c) => c.id),
      collectionTitles: collectionNodes.map((c) => c.title),
    };
  });
}

async function fetchPublicUpsellProducts(client, configs) {
  if (!client) return [];
  const rules = configs.upsell_rules || {};
  const selectedIds = Array.isArray(rules.productIds) ? rules.productIds : [];
  if (selectedIds.length === 0) return [];
  const disabledSet = new Set(rules.disabledProductIds || []);
  const activeIds = selectedIds.filter((id) => !disabledSet.has(id)).slice(0, 8);
  if (activeIds.length === 0) return [];

  try {
    const data = await client.graphql(
      `query PublicCheckoutUpsells($ids: [ID!]!) {
        nodes(ids: $ids) {
          ... on Product {
            id
            title
            featuredImage { url }
            variants(first: 5) {
              nodes {
                id
                title
                price
                compareAtPrice
                image { url }
              }
            }
          }
        }
      }`,
      { ids: activeIds }
    );
    const removedVarsMap = rules.removedVariantIdsByProduct || {};
    return (data?.nodes || [])
      .filter(Boolean)
      .map((p) => {
        const removed = new Set(removedVarsMap[p.id] || []);
        const variants = (p.variants?.nodes || []).filter((v) => !removed.has(v.id));
        const v = variants[0];
        if (!v) return null;
        return {
          productId: p.id,
          variantId: v.id,
          title: p.title,
          variantTitle: v.title === 'Default Title' ? '' : v.title,
          unitPrice: Number(v.price || 0),
          compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
          imageUrl: v.image?.url || p.featuredImage?.url || '',
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function fetchActiveShopifyDiscounts(client, overrides = {}) {
  if (!client) return [];
  try {
    const data = await client.graphql(`
      query PublicCheckoutDiscounts {
        discountNodes(first: 40, sortKey: CREATED_AT, reverse: true) {
          edges {
            node {
              id
              discount {
                __typename
                ... on DiscountCodeBasic {
                  title
                  status
                  startsAt
                  endsAt
                  codes(first: 1) { nodes { code } }
                  customerGets {
                    value {
                      __typename
                      ... on DiscountPercentage { percentage }
                      ... on DiscountAmount { amount { amount } }
                    }
                  }
                  minimumRequirement {
                    __typename
                    ... on DiscountMinimumSubtotal { greaterThanOrEqualToSubtotal { amount } }
                    ... on DiscountMinimumQuantity { greaterThanOrEqualToQuantity }
                  }
                }
                ... on DiscountAutomaticBasic {
                  title
                  status
                  startsAt
                  endsAt
                  customerGets {
                    value {
                      __typename
                      ... on DiscountPercentage { percentage }
                      ... on DiscountAmount { amount { amount } }
                    }
                  }
                  minimumRequirement {
                    __typename
                    ... on DiscountMinimumSubtotal { greaterThanOrEqualToSubtotal { amount } }
                    ... on DiscountMinimumQuantity { greaterThanOrEqualToQuantity }
                  }
                }
                ... on DiscountCodeFreeShipping {
                  title
                  status
                  startsAt
                  endsAt
                  codes(first: 1) { nodes { code } }
                }
                ... on DiscountAutomaticBxgy {
                  title
                  status
                  startsAt
                  endsAt
                  customerGets {
                    value {
                      __typename
                      ... on DiscountOnQuantity {
                        effect {
                          ... on DiscountPercentage { percentage }
                        }
                      }
                    }
                  }
                }
                ... on DiscountCodeBxgy {
                  title
                  status
                  startsAt
                  endsAt
                  codes(first: 1) { nodes { code } }
                  customerGets {
                    value {
                      __typename
                      ... on DiscountOnQuantity {
                        effect {
                          ... on DiscountPercentage { percentage }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    `);

    const nowMs = Date.now();
    return (data?.discountNodes?.edges || [])
      .map(({ node }) => {
        const d = node?.discount || {};
        if (String(d.status || '').toUpperCase() !== 'ACTIVE') return null;
        if (d.startsAt && new Date(d.startsAt).getTime() > nowMs) return null;
        if (d.endsAt && new Date(d.endsAt).getTime() < nowMs) return null;

        const typename = d.__typename || '';
        const isAuto = typename.includes('Automatic');
        const isFreeShipping = typename.includes('FreeShipping');
        const code = isAuto
          ? String(d.title || 'AUTO').toUpperCase().replace(/\s+/g, '')
          : String(d.codes?.nodes?.[0]?.code || d.title || '').trim().toUpperCase();
        if (!code) return null;

        const valObj = d.customerGets?.value || {};
        const bxgyPct = valObj?.effect?.percentage;
        const isPct =
          valObj.__typename === 'DiscountPercentage' ||
          valObj.percentage !== undefined ||
          bxgyPct !== undefined;
        const discountType = isFreeShipping ? 'free_shipping' : isPct ? 'percentage' : 'fixed';
        const rawPct = valObj.percentage !== undefined ? valObj.percentage : bxgyPct;
        const discountValue = isFreeShipping
          ? 0
          : isPct
          ? Math.round(Number(rawPct || 0) * 100)
          : Number(valObj.amount?.amount || 0);

        const ov = overrides[node.id] || {};
        const minReq = d.minimumRequirement || {};
        let minType = 'none';
        let minVal = 0;
        if (minReq.__typename === 'DiscountMinimumSubtotal') {
          minType = 'amount';
          minVal = Number(minReq.greaterThanOrEqualToSubtotal?.amount || 0);
        } else if (minReq.__typename === 'DiscountMinimumQuantity') {
          minType = 'qty';
          minVal = Number(minReq.greaterThanOrEqualToQuantity || 0);
        }

        return {
          id: node.id,
          code,
          title: d.title || code,
          applyMode: isAuto ? 'automatic' : 'code',
          discountType,
          discountValue,
          minRequirementType: minType,
          minRequirementValue: minVal,
          hasMaxCap: Boolean(ov.hasMaxCap),
          maxCapAmount: Number(ov.maxCapAmount || 0),
          visibleInCheckout: ov.visibleInCheckout !== undefined ? Boolean(ov.visibleInCheckout) : true,
          paymentRestriction: ov.paymentRestriction || 'all',
        };
      })
      .filter(Boolean);
  } catch (err) {
    console.warn('[checkoutService] Discount sync skipped:', err.message);
    return [];
  }
}

async function lookupShopifyCustomerAddresses(client, { phone = '', email = '' } = {}) {
  if (!client || (!phone && !email)) return { customerId: '', addresses: [] };
  try {
    const cleanDigits = String(phone || '').replace(/\D/g, '').slice(-10);
    const searchQ = email
      ? `email:${String(email).trim()}`
      : cleanDigits
      ? `phone:*${cleanDigits}`
      : '';
    if (!searchQ) return { customerId: '', addresses: [] };

    const data = await client.graphql(
      `query FindCheckoutCustomer($q: String!) {
        customers(first: 1, query: $q) {
          nodes {
            id
            firstName
            lastName
            email
            phone
            addresses(first: 5) {
              id
              name
              address1
              address2
              city
              province
              zip
              country
              phone
            }
          }
        }
      }`,
      { q: searchQ }
    );
    const cust = data?.customers?.nodes?.[0];
    if (!cust) return { customerId: '', addresses: [] };

    return {
      customerId: cust.id,
      name: [cust.firstName, cust.lastName].filter(Boolean).join(' '),
      email: cust.email || '',
      phone: cust.phone || '',
      addresses: (cust.addresses || []).map((a) => ({
        id: a.id,
        fullName: a.name || [cust.firstName, cust.lastName].filter(Boolean).join(' '),
        line1: a.address1 || '',
        line2: a.address2 || '',
        city: a.city || '',
        state: a.province || '',
        postalCode: a.zip || '',
        country: a.country || 'India',
        phone: a.phone || cust.phone || '',
      })),
    };
  } catch {
    return { customerId: '', addresses: [] };
  }
}

export async function listPublicStoreProducts(shopOrStoreId, q = '') {
  const { store, client } = await resolvePublicContext(shopOrStoreId);
  if (!client) {
    return { storeName: store.store_name, shopifyDomain: store.shopify_domain, products: [] };
  }
  const data = await client.graphql(
    `query StorefrontCatalog($q: String) {
      products(first: 16, query: $q) {
        nodes {
          id
          title
          featuredImage { url }
          variants(first: 5) {
            nodes {
              id
              title
              sku
              price
              compareAtPrice
              inventoryQuantity
              image { url }
            }
          }
        }
      }
    }`,
    { q: String(q || '').trim() || 'status:active' }
  );
  const products = (data?.products?.nodes || [])
    .map((p) => {
      const v = (p.variants?.nodes || [])[0];
      if (!v) return null;
      return {
        productId: p.id,
        variantId: v.id,
        title: p.title,
        variantTitle: v.title === 'Default Title' ? '' : v.title,
        sku: v.sku || '',
        unitPrice: Number(v.price || 0),
        compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
        imageUrl: v.image?.url || p.featuredImage?.url || '',
        variants: (p.variants?.nodes || []).map((vv) => ({
          variantId: vv.id,
          title: vv.title === 'Default Title' ? 'Default' : vv.title,
          unitPrice: Number(vv.price || 0),
          compareAtPrice: vv.compareAtPrice ? Number(vv.compareAtPrice) : null,
        })),
      };
    })
    .filter(Boolean);

  return {
    storeName: store.store_name,
    shopifyDomain: store.shopify_domain,
    currency: store.currency || 'INR',
    products,
  };
}

export async function upsertCheckoutSession(payload = {}) {
  const shopKey = payload.shop || payload.storeDomain || payload.storeId;
  const { store, configs, client } = await resolvePublicContext(shopKey);

  const hydratedItems = await hydrateCartItemsWithShopify(client, payload.cartItems || payload.items || []);
  const computedTotal = roundMoney(hydratedItems.reduce((sum, it) => sum + Number(it.lineTotal || 0), 0));

  const nextStage = FUNNEL_RANK[payload.funnelStage] ? payload.funnelStage : 'started';
  const requestedStatus = ['ACTIVE', 'ABANDONED', 'CONVERTED', 'FAILED'].includes(payload.status)
    ? payload.status
    : null;

  const shopperName = String(
    payload.shopper?.name || payload.shippingAddress?.fullName || ''
  ).trim();
  const shopperPhone = String(payload.shopper?.phone || payload.shippingAddress?.phone || '').trim();
  const shopperEmail = String(payload.shopper?.email || '').trim();

  let sessionRow = null;
  if (payload.sessionId) {
    const { data: existing } = await supabase
      .from('checkout_sessions')
      .select('*')
      .eq('id', payload.sessionId)
      .eq('store_id', store.id)
      .maybeSingle();

    if (existing) {
      const mergedStage = pickHigherStage(existing.funnel_stage, nextStage);
      const nextStatus =
        existing.status === 'CONVERTED'
          ? 'CONVERTED'
          : requestedStatus || existing.status || 'ACTIVE';

      const patch = {
        funnel_stage: mergedStage,
        status: nextStatus,
        ...(hydratedItems.length > 0
          ? { cart_items: hydratedItems, cart_total_inr: computedTotal }
          : {}),
        ...(shopperName ? { shopper_name: shopperName } : {}),
        ...(shopperPhone ? { shopper_phone: shopperPhone } : {}),
        ...(shopperEmail ? { shopper_email: shopperEmail } : {}),
        ...(payload.couponCode !== undefined ? { coupon_code: String(payload.couponCode || '').toUpperCase() } : {}),
        ...(payload.paymentMethod !== undefined ? { payment_method: String(payload.paymentMethod || '') } : {}),
      };

      const { data: updated, error: updErr } = await supabase
        .from('checkout_sessions')
        .update(patch)
        .eq('id', existing.id)
        .select('*')
        .single();
      if (updErr) throw updErr;
      sessionRow = updated;
    }
  }

  if (!sessionRow) {
    const token =
      String(payload.shopifyCheckoutToken || '').trim() ||
      `CHK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const { data: created, error: insErr } = await supabase
      .from('checkout_sessions')
      .insert({
        store_id: store.id,
        shopify_checkout_token: token,
        shopper_phone: shopperPhone,
        shopper_email: shopperEmail,
        shopper_name: shopperName,
        cart_items: hydratedItems,
        cart_total_inr: computedTotal,
        funnel_stage: nextStage,
        status: requestedStatus || 'ACTIVE',
        utm_source: String(payload.utm?.source || payload.utmSource || 'direct').trim() || 'direct',
        utm_medium: String(payload.utm?.medium || payload.utmMedium || '').trim(),
        utm_campaign: String(payload.utm?.campaign || payload.utmCampaign || '').trim(),
      })
      .select('*')
      .single();
    if (insErr) throw insErr;
    sessionRow = created;
  }

  if (payload.shippingAddress || shopperPhone || shopperEmail) {
    if (payload.shippingAddress) {
      await safeUpdateCheckoutSession(sessionRow.id, store.id, {}, {
        shipping_address: payload.shippingAddress,
      });
    }
    await saveSessionSnapshotLog(store.id, sessionRow.id, {
      funnelStage: sessionRow.funnel_stage,
      status: sessionRow.status,
      shopper: { name: shopperName, phone: shopperPhone, email: shopperEmail },
      shippingAddress: payload.shippingAddress || null,
    });
  }

  if (sessionRow.status === 'ABANDONED') {
    dispatchStoreWebhooks(store, configs, {
      eventName: 'checkouts/abandoned',
      statusCode: 200,
      payload: {
        sessionId: sessionRow.id,
        shopperPhone,
        shopperEmail,
        cartTotal: sessionRow.cart_total_inr,
      },
    }).catch(() => {});
  } else if (!payload.sessionId) {
    dispatchStoreWebhooks(store, configs, {
      eventName: 'checkouts/started',
      statusCode: 200,
      payload: {
        sessionId: sessionRow.id,
        cartTotal: sessionRow.cart_total_inr,
      },
    }).catch(() => {});
  }

  const [upsells, shopifyDiscounts, customerLookup] = await Promise.all([
    fetchPublicUpsellProducts(client, configs),
    fetchActiveShopifyDiscounts(client, configs.coupon_overrides || {}),
    shopperPhone || shopperEmail
      ? lookupShopifyCustomerAddresses(client, { phone: shopperPhone, email: shopperEmail })
      : Promise.resolve({ customerId: '', addresses: [] }),
  ]);

  const paymentOffers = Array.isArray(configs.payment_offers?.items)
    ? configs.payment_offers.items.filter((o) => o.active)
    : [];

  const gatewaysCfg = configs.payment_gateways || {};
  const enabledGateways = (gatewaysCfg.gateways || [])
    .filter((g) => g.active)
    .map((g) => ({ id: g.id, name: g.name }));

  return {
    session: sessionRow,
    store: {
      id: store.id,
      storeName: store.store_name,
      shopifyDomain: store.shopify_domain,
      customDomain: store.custom_domain,
      currency: store.currency || 'INR',
      originState: store.origin_state || '',
      taxesIncluded: Boolean(store.taxes_included),
      taxOnShipping: Boolean(store.tax_on_shipping),
      shopifyConnected: Boolean(store.shopify_connected),
    },
    customization: configs.customization || {},
    upsells,
    availableCoupons: shopifyDiscounts.filter((d) => d.visibleInCheckout),
    paymentOffers: paymentOffers.map((o) => ({
      id: o.id,
      code: o.code,
      title: o.customTitle || o.code,
      discountType: o.discountType || 'percentage',
      discountValue: Number(o.discountValue || 0),
      applyScope: o.applyScope || 'prepaid',
      minOrderAmount: Number(o.minOrderAmount || 0),
      maxCapAmount: Number(o.maxCapAmount || 0),
    })),
    gateways: enabledGateways,
    routing: gatewaysCfg.routing || {},
    customerLookup,
  };
}

export async function sendCheckoutOtp({ shop, storeId, sessionId, phone = '', email = '' }) {
  const { store } = await resolvePublicContext(shop || storeId);
  const cleanPhone = String(phone || '').replace(/\D/g, '');
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (cleanPhone.length < 10 && !cleanEmail) {
    throw new AppError('Enter a valid 10-digit mobile number or email.', {
      statusCode: 400,
      code: 'OTP_TARGET_REQUIRED',
    });
  }

  const target = cleanEmail || normalizePhone(cleanPhone);
  const otp = String(crypto.randomInt(100000, 999999));
  const exp = Date.now() + 10 * 60 * 1000;
  const otpHash = crypto.createHmac('sha256', getSigningSecret()).update(`${store.id}|${target}|${otp}|${exp}`).digest('hex');

  const tokenPayload = Buffer.from(
    JSON.stringify({ storeId: store.id, target, exp, otpHash }),
    'utf8'
  ).toString('base64url');
  const tokenSig = crypto.createHmac('sha256', getSigningSecret()).update(tokenPayload).digest('base64url');
  const challengeToken = `${tokenPayload}.${tokenSig}`;

  let deliveryChannel = 'sandbox_otp';
  if (cleanEmail && process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const mailRes = await sendOtpEmail({
        toEmail: cleanEmail,
        otpCode: otp,
        recipientName: 'Shopper',
        purpose: 'checkout_otp',
      });
      if (mailRes?.emailSent) {
        deliveryChannel = 'email';
      }
    } catch (err) {
      console.warn('[checkoutService] Email OTP fallback to sandbox:', err.message);
    }
  }

  if (sessionId) {
    await supabase
      .from('checkout_sessions')
      .update({
        ...(cleanPhone ? { shopper_phone: normalizePhone(cleanPhone) } : {}),
        ...(cleanEmail ? { shopper_email: cleanEmail } : {}),
      })
      .eq('id', sessionId)
      .eq('store_id', store.id);
  }

  return {
    challengeToken,
    target,
    deliveryChannel,
    expiresInSeconds: 600,
    ...(deliveryChannel === 'sandbox_otp' && process.env.NODE_ENV !== 'production'
      ? { devTestOtp: otp }
      : {}),
  };
}

export async function verifyCheckoutOtp({
  shop,
  storeId,
  sessionId,
  phone = '',
  email = '',
  otp = '',
  challengeToken = '',
}) {
  const { store, client } = await resolvePublicContext(shop || storeId);
  const [tokenPayload, tokenSig] = String(challengeToken || '').split('.');
  if (!tokenPayload || !tokenSig) {
    throw new AppError('OTP challenge token missing or invalid.', {
      statusCode: 400,
      code: 'OTP_CHALLENGE_INVALID',
    });
  }

  const expectedTokenSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(tokenPayload)
    .digest('base64url');

  if (!safeTimingEqual(tokenSig, expectedTokenSig)) {
    throw new AppError('Invalid OTP verification signature.', { statusCode: 403, code: 'OTP_INVALID' });
  }

  const parsed = JSON.parse(Buffer.from(tokenPayload, 'base64url').toString('utf8'));
  if (parsed.storeId !== store.id || Date.now() > Number(parsed.exp || 0)) {
    throw new AppError('OTP expired. Please request a new code.', { statusCode: 400, code: 'OTP_EXPIRED' });
  }

  const computedOtpHash = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${store.id}|${parsed.target}|${String(otp || '').trim()}|${parsed.exp}`)
    .digest('hex');

  if (!safeTimingEqual(computedOtpHash, parsed.otpHash)) {
    throw new AppError('Incorrect OTP entered.', { statusCode: 400, code: 'OTP_MISMATCH' });
  }

  const normalizedPhone = phone ? normalizePhone(phone) : '';
  const cleanEmail = String(email || (parsed.target.includes('@') ? parsed.target : '')).trim();
  const customerLookup = await lookupShopifyCustomerAddresses(client, {
    phone: normalizedPhone || (!parsed.target.includes('@') ? parsed.target : ''),
    email: cleanEmail,
  });

  if (sessionId) {
    await supabase
      .from('checkout_sessions')
      .update({
        funnel_stage: 'login',
        ...(normalizedPhone ? { shopper_phone: normalizedPhone } : {}),
        ...(cleanEmail ? { shopper_email: cleanEmail } : {}),
        ...(customerLookup.name ? { shopper_name: customerLookup.name } : {}),
      })
      .eq('id', sessionId)
      .eq('store_id', store.id);
  }

  return {
    verified: true,
    target: parsed.target,
    customerLookup,
  };
}

function evaluateRtoCodRules({ rtoConfig = {}, items = [], shippingAddress = {}, shopper = {} }) {
  const cod = rtoConfig.codAvailability || {};
  const reasons = [];
  const blockedBy = [];

  if (cod.collectionFilteringEnabled) {
    const selectedCols = new Set();
    for (const c of cod.blockedCollections || []) {
      const raw = String(c?.id || c || '').trim();
      if (!raw) continue;
      selectedCols.add(raw);
      selectedCols.add(raw.split('/').pop());
    }
    const itemCollectionIds = items.flatMap((it) =>
      (it.collectionIds || []).flatMap((cid) => {
        const s = String(cid || '').trim();
        return s ? [s, s.split('/').pop()] : [];
      })
    );
    const mode = cod.collectionRuleMode || 'block';
    if (mode === 'block' && itemCollectionIds.some((cid) => selectedCols.has(cid))) {
      blockedBy.push('collection');
      reasons.push('COD is restricted for one or more collection items in your cart.');
    } else if (
      mode === 'allow' &&
      selectedCols.size > 0 &&
      items.some(
        (it) =>
          !(it.collectionIds || []).some((cid) => {
            const s = String(cid || '').trim();
            return selectedCols.has(s) || selectedCols.has(s.split('/').pop());
          })
      )
    ) {
      blockedBy.push('collection');
      reasons.push('COD is available only for selected collections.');
    }
  }

  const rawPin = String(shippingAddress?.postalCode || shippingAddress?.pincode || '').trim();
  if (cod.pincodeFilteringEnabled && rawPin) {
    const pinSet = new Set(
      (cod.blockedPincodes || [])
        .map((p) => String(p?.pincode || p?.code || p || '').trim())
        .filter(Boolean)
    );
    const mode = cod.pincodeRuleMode || 'block';
    if (mode === 'block' && pinSet.has(rawPin)) {
      blockedBy.push('pincode');
      reasons.push(`Cash on Delivery is unavailable for PIN code ${rawPin}.`);
    } else if (mode === 'allow' && pinSet.size > 0 && !pinSet.has(rawPin)) {
      blockedBy.push('pincode');
      reasons.push(`Cash on Delivery is restricted for PIN code ${rawPin}.`);
    }
  }

  if (cod.userFilteringEnabled) {
    const mode = cod.userRuleMode || 'block';
    const shopperPhoneDigits = String(shopper?.phone || shippingAddress?.phone || '').replace(/\D/g, '').slice(-10);
    const shopperEmail = String(shopper?.email || '').trim().toLowerCase();
    const matchUser = (cod.blockedUsers || []).some((u) => {
      let uEmail = '';
      let uPhone = '';
      if (typeof u === 'string') {
        const trimmed = u.trim();
        if (trimmed.includes('@')) {
          uEmail = trimmed.toLowerCase();
        } else {
          uPhone = trimmed.replace(/\D/g, '').slice(-10);
        }
      } else if (u && typeof u === 'object') {
        uEmail = String(u.email || '').trim().toLowerCase();
        uPhone = String(u.phone || '').replace(/\D/g, '').slice(-10);
      }
      return (shopperEmail && uEmail && shopperEmail === uEmail) || (shopperPhoneDigits && uPhone && shopperPhoneDigits === uPhone);
    });
    if (mode === 'block' && matchUser) {
      blockedBy.push('user');
      reasons.push('Cash on Delivery is disabled for this customer profile.');
    } else if (mode === 'allow' && (cod.blockedUsers || []).length > 0 && !matchUser) {
      blockedBy.push('user');
      reasons.push('Cash on Delivery is limited to allowlisted customers.');
    }
  }

  return {
    allowed: blockedBy.length === 0,
    reasons,
    blockedBy,
  };
}

async function resolveShippingOptions({ client, shippingRules = {}, subtotal = 0, totalWeightKg = 0.5, shippingAddress = {} }) {
  const countryCode = String(shippingAddress?.countryCode || shippingAddress?.country || 'IN')
    .trim()
    .toUpperCase();
  const isIndia = countryCode === 'IN' || countryCode === 'INDIA';

  const rateOverrides = shippingRules.rateOverrides || {};
  const deletedRateIds = new Set(shippingRules.deletedRateIds || []);
  const deletedZoneIds = new Set(shippingRules.deletedZoneIds || []);
  const options = [];

  if (client) {
    try {
      const data = await client.graphql(`
        query QuoteDeliveryProfiles {
          deliveryProfiles(first: 10) {
            edges {
              node {
                id
                profileLocationGroups {
                  locationGroupZones(first: 15) {
                    edges {
                      node {
                        zone {
                          id
                          name
                          countries { code { countryCode restOfWorld } }
                        }
                        methodDefinitions(first: 20) {
                          edges {
                            node {
                              id
                              active
                              name
                              description
                              rateProvider {
                                ... on DeliveryRateDefinition {
                                  price { amount }
                                }
                              }
                              methodConditions {
                                field
                                operator
                                conditionCriteria {
                                  __typename
                                  ... on MoneyV2 { amount }
                                  ... on Weight { unit value }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      `);

      for (const profEdge of data?.deliveryProfiles?.edges || []) {
        for (const lg of profEdge.node?.profileLocationGroups || []) {
          for (const zEdge of lg.locationGroupZones?.edges || []) {
            const zNode = zEdge.node;
            const zone = zNode.zone;
            if (!zone || deletedZoneIds.has(zone.id)) continue;

            const countries = (zone.countries || []).map((c) => c.code?.countryCode).filter(Boolean);
            const hasRest = (zone.countries || []).some((c) => c.code?.restOfWorld);
            const zoneMatches = isIndia
              ? countries.includes('IN') || zone.name.toUpperCase().includes('INDIA') || hasRest
              : countries.includes(countryCode) || hasRest;
            if (!zoneMatches) continue;

            for (const mEdge of zNode.methodDefinitions?.edges || []) {
              const m = mEdge.node;
              if (!m || deletedRateIds.has(m.id)) continue;
              const ov = rateOverrides[m.id] || {};
              const isActive = ov.active !== undefined ? Boolean(ov.active) : Boolean(m.active);
              if (!isActive) continue;

              const baseAmt = Number(m.rateProvider?.price?.amount || 0);
              let matchedCharge = baseAmt;

              if (Array.isArray(ov.conditions) && ov.conditions.length > 0) {
                const metric = ov.type === 'price' ? subtotal : totalWeightKg;
                const matchedCond = ov.conditions.find((c) => {
                  const minOk = metric >= Number(c.min || 0);
                  const maxOk =
                    c.max === '' || c.max === null || c.max === undefined
                      ? true
                      : metric <= Number(c.max);
                  return minOk && maxOk;
                });
                if (!matchedCond) continue;
                matchedCharge = Number(matchedCond.charge ?? baseAmt);
              }

              options.push({
                id: m.id,
                name: ov.name || m.name || 'Standard Shipping',
                estimatedTime: ov.estimatedTime || m.description || '3-5 business days',
                charge: roundMoney(matchedCharge),
                codActive: ov.codActive !== undefined ? Boolean(ov.codActive) : true,
              });
            }

            for (const customRate of shippingRules.customRatesByZone?.[zone.id] || []) {
              if (!deletedRateIds.has(customRate.id) && customRate.active !== false) {
                const c0 = customRate.conditions?.[0];
                options.push({
                  id: customRate.id,
                  name: customRate.name || 'Express Shipping',
                  estimatedTime: customRate.estimatedTime || '2-4 business days',
                  charge: roundMoney(Number(c0?.charge || 0)),
                  codActive: customRate.codActive !== false,
                });
              }
            }
          }
        }
      }
    } catch (err) {
      console.warn('[checkoutService] Shipping profile quote fallback:', err.message);
    }
  }

  if (options.length === 0) {
    options.push({
      id: 'standard_in',
      name: subtotal >= 999 ? 'Free Express Shipping' : 'Standard Delivery',
      estimatedTime: '3-5 business days',
      charge: subtotal >= 999 ? 0 : 0,
      codActive: true,
    });
  }

  return options;
}

function evaluateBestPaymentOffer({ offers = [], paymentMethod = '', netSubtotal = 0 }) {
  const pm = String(paymentMethod || '').toLowerCase();
  const isPrepaid = pm && pm !== 'cod';
  const eligible = [];

  for (const o of offers) {
    if (!o.active) continue;
    const scope = String(o.applyScope || 'prepaid').toLowerCase();
    const minAmt = Number(o.minOrderAmount || 0);
    if (netSubtotal < minAmt) continue;

    const methodMatch =
      scope === 'all' ||
      (scope === 'prepaid' && isPrepaid) ||
      (scope === 'upi' && pm === 'upi') ||
      (scope === 'card' && (pm === 'card' || pm === 'cards')) ||
      (scope === 'wallet' && pm === 'wallet') ||
      (scope === 'netbanking' && pm === 'netbanking') ||
      scope === pm;

    if (!methodMatch) continue;

    let discount =
      o.discountType === 'fixed'
        ? Number(o.discountValue || 0)
        : (netSubtotal * Number(o.discountValue || 0)) / 100;
    if (Number(o.maxCapAmount || 0) > 0) {
      discount = Math.min(discount, Number(o.maxCapAmount));
    }
    discount = roundMoney(Math.min(netSubtotal, Math.max(0, discount)));

    eligible.push({
      id: o.id,
      code: o.code,
      title: o.customTitle || o.code,
      discountAmount: discount,
    });
  }

  eligible.sort((a, b) => b.discountAmount - a.discountAmount);
  return eligible[0] || null;
}

export async function calculateCheckoutQuote(payload = {}) {
  const { store, configs, client } = await resolvePublicContext(
    payload.shop || payload.storeDomain || payload.storeId
  );

  const items = await hydrateCartItemsWithShopify(client, payload.cartItems || payload.items || []);
  if (items.length === 0) {
    throw new AppError('Cart is empty. Add at least one Shopify variant.', {
      statusCode: 400,
      code: 'CART_EMPTY',
    });
  }

  const subtotal = roundMoney(items.reduce((s, it) => s + Number(it.lineTotal || 0), 0));
  const totalQty = items.reduce((s, it) => s + Number(it.quantity || 1), 0);
  const totalWeightKg = roundMoney(items.reduce((s, it) => s + Number(it.weightKg || 0.25), 0));

  // 1. Live Shopify Coupons + Overrides
  const shopifyDiscounts = await fetchActiveShopifyDiscounts(client, configs.coupon_overrides || {});
  const requestedCode = String(payload.couponCode || '').trim().toUpperCase();
  const paymentMethod = String(payload.paymentMethod || 'upi').trim().toLowerCase();

  let matchedCoupon = null;
  let couponReason = '';
  if (requestedCode) {
    matchedCoupon = shopifyDiscounts.find((d) => d.code === requestedCode) || null;
    if (!matchedCoupon) {
      couponReason = `Coupon "${requestedCode}" is invalid or expired on ${store.store_name}.`;
    }
  } else if (configs.customization?.general?.showAutomaticCoupons !== false) {
    matchedCoupon = shopifyDiscounts.find((d) => d.applyMode === 'automatic') || null;
  }

  let couponDiscount = 0;
  let freeShippingFromCoupon = false;
  if (matchedCoupon) {
    if (
      matchedCoupon.minRequirementType === 'amount' &&
      subtotal < matchedCoupon.minRequirementValue
    ) {
      couponReason = `Minimum order ₹${matchedCoupon.minRequirementValue} required for ${matchedCoupon.code}.`;
      matchedCoupon = null;
    } else if (
      matchedCoupon.minRequirementType === 'qty' &&
      totalQty < matchedCoupon.minRequirementValue
    ) {
      couponReason = `Minimum ${matchedCoupon.minRequirementValue} items required for ${matchedCoupon.code}.`;
      matchedCoupon = null;
    } else if (
      matchedCoupon.paymentRestriction === 'prepaid' &&
      paymentMethod === 'cod'
    ) {
      couponReason = `${matchedCoupon.code} is valid only on Prepaid payments.`;
      matchedCoupon = null;
    } else if (matchedCoupon.discountType === 'free_shipping') {
      freeShippingFromCoupon = true;
    } else {
      couponDiscount =
        matchedCoupon.discountType === 'fixed'
          ? Number(matchedCoupon.discountValue || 0)
          : (subtotal * Number(matchedCoupon.discountValue || 0)) / 100;
      if (matchedCoupon.hasMaxCap && matchedCoupon.maxCapAmount > 0) {
        couponDiscount = Math.min(couponDiscount, matchedCoupon.maxCapAmount);
      }
      couponDiscount = roundMoney(Math.min(subtotal, Math.max(0, couponDiscount)));
    }
  }

  const afterCoupon = roundMoney(Math.max(0, subtotal - couponDiscount));

  // 2. Payment Offers
  const activeOffers = Array.isArray(configs.payment_offers?.items)
    ? configs.payment_offers.items
    : [];
  const appliedOffer = evaluateBestPaymentOffer({
    offers: activeOffers,
    paymentMethod,
    netSubtotal: afterCoupon,
  });
  const paymentOfferDiscount = Number(appliedOffer?.discountAmount || 0);

  const offersByMethod = {};
  for (const mKey of ['upi', 'card', 'wallet', 'netbanking', 'emi', 'partial_cod']) {
    const best = evaluateBestPaymentOffer({
      offers: activeOffers,
      paymentMethod: mKey,
      netSubtotal: afterCoupon,
    });
    if (best) offersByMethod[mKey] = best;
  }

  // 3. Shipping Rates
  const shippingOptions = await resolveShippingOptions({
    client,
    shippingRules: configs.shipping_rules || {},
    subtotal: afterCoupon,
    totalWeightKg,
    shippingAddress: payload.shippingAddress || {},
  });
  const chosenShipping =
    shippingOptions.find((opt) => opt.id === payload.shippingRateId) || shippingOptions[0];
  const shippingFee = freeShippingFromCoupon ? 0 : roundMoney(chosenShipping?.charge || 0);

  // 4. GST Rules (Origin State vs Destination State, Taxes Included, Tax on Shipping, Overrides)
  const originState = normalizeStateName(store.origin_state || '');
  const destState = normalizeStateName(payload.shippingAddress?.state || '');
  const isIntraState = Boolean(originState && destState && originState === destState);
  const taxType = isIntraState ? 'CGST+SGST' : 'IGST';

  const taxOverrides = Array.isArray(configs.tax_overrides?.overrides)
    ? configs.tax_overrides.overrides
    : [];

  let weightedGstPct = 18;
  if (taxOverrides.length > 0 && items.length > 0) {
    let totalItemTaxWeighted = 0;
    for (const it of items) {
      const ov = taxOverrides.find((o) =>
        (it.collectionTitles || []).some(
          (ct) => ct.toLowerCase() === String(o.collection || '').toLowerCase()
        )
      );
      const pct = ov ? Number(ov.ratePct) : 18;
      totalItemTaxWeighted += pct * it.lineTotal;
    }
    if (subtotal > 0) weightedGstPct = roundMoney(totalItemTaxWeighted / subtotal);
  }

  const netMerchandise = roundMoney(Math.max(0, afterCoupon - paymentOfferDiscount));
  const taxableBase = store.tax_on_shipping ? roundMoney(netMerchandise + shippingFee) : netMerchandise;

  let taxAmount = 0;
  let grandTotal = roundMoney(netMerchandise + shippingFee);
  if (store.taxes_included) {
    taxAmount = roundMoney(taxableBase - taxableBase / (1 + weightedGstPct / 100));
  } else {
    taxAmount = roundMoney((taxableBase * weightedGstPct) / 100);
    grandTotal = roundMoney(grandTotal + taxAmount);
  }

  const cgstAmount = isIntraState ? roundMoney(taxAmount / 2) : 0;
  const sgstAmount = isIntraState ? roundMoney(taxAmount - cgstAmount) : 0;
  const igstAmount = isIntraState ? 0 : taxAmount;

  // 5. RTO COD Availability & Partial COD Split
  const rtoConfig = configs.rto_suite || {};
  const codEligibility = evaluateRtoCodRules({
    rtoConfig,
    items,
    shippingAddress: payload.shippingAddress || {},
    shopper: payload.shopper || {},
  });

  if (chosenShipping && chosenShipping.codActive === false && codEligibility.allowed) {
    codEligibility.allowed = false;
    codEligibility.blockedBy.push('shipping_rate');
    codEligibility.reasons.push(`COD is disabled for "${chosenShipping.name}".`);
  }

  const pc = rtoConfig.partialCod || {};
  const partialCodMin = Number(pc.minOrderValue || 0);
  const partialEligible = Boolean(pc.enabled) && netMerchandise >= partialCodMin;
  let upfrontAmount = 0;
  let codBalanceAmount = grandTotal;
  if (partialEligible) {
    const mode = String(pc.chargeMode || 'pct_excluding_cod');
    if (mode === 'fixed' || mode === 'fixed_upfront') {
      upfrontAmount = roundMoney(Math.min(grandTotal, Number(pc.fixedAmount || 199)));
    } else {
      const base = mode.includes('including') ? grandTotal : netMerchandise;
      upfrontAmount = roundMoney(
        Math.min(grandTotal, Math.max(1, (base * Number(pc.percentage || 15)) / 100))
      );
    }
    codBalanceAmount = roundMoney(Math.max(0, grandTotal - upfrontAmount));
  }

  const payableNow =
    paymentMethod === 'cod'
      ? 0
      : paymentMethod === 'partial_cod' && partialEligible
      ? upfrontAmount
      : grandTotal;

  const totalDiscount = roundMoney(couponDiscount + paymentOfferDiscount);

  if (payload.sessionId) {
    await supabase
      .from('checkout_sessions')
      .update({
        cart_items: items,
        cart_total_inr: grandTotal,
        coupon_code: matchedCoupon?.code || requestedCode || '',
        discount_inr: totalDiscount,
        payment_method: paymentMethod,
      })
      .eq('id', payload.sessionId)
      .eq('store_id', store.id);
  }

  return {
    currency: store.currency || 'INR',
    items,
    subtotal,
    coupon: {
      applied: Boolean(matchedCoupon),
      code: matchedCoupon?.code || requestedCode || '',
      discountAmount: couponDiscount,
      freeShipping: freeShippingFromCoupon,
      reason: couponReason,
    },
    availableCoupons: shopifyDiscounts.filter((d) => d.visibleInCheckout),
    paymentOffer: appliedOffer
      ? { applied: true, ...appliedOffer }
      : { applied: false, code: '', title: '', discountAmount: 0 },
    offersByMethod,
    shipping: {
      selectedRateId: chosenShipping?.id || '',
      selectedRateName: chosenShipping?.name || 'Standard',
      shippingFee,
      options: shippingOptions,
    },
    gst: {
      taxType,
      ratePct: weightedGstPct,
      taxesIncluded: Boolean(store.taxes_included),
      taxOnShipping: Boolean(store.tax_on_shipping),
      originState: store.origin_state || '',
      destinationState: payload.shippingAddress?.state || '',
      cgstAmount,
      sgstAmount,
      igstAmount,
      taxAmount,
    },
    codEligibility,
    partialCod: {
      enabled: Boolean(pc.enabled),
      eligible: partialEligible,
      minOrderValue: partialCodMin,
      percentage: Number(pc.percentage || 15),
      upfrontAmount,
      codBalanceAmount,
    },
    totals: {
      subtotal,
      couponDiscount,
      paymentOfferDiscount,
      totalDiscount,
      shippingFee,
      taxAmount,
      grandTotal,
      payableNow,
    },
  };
}

function selectGatewayForMethod(configs = {}, paymentMethod = 'upi', explicitGateway = '', store = {}) {
  if (explicitGateway) return explicitGateway.toLowerCase();
  const pm = String(paymentMethod || 'upi').toLowerCase();
  if (pm === 'cod') return 'cod';

  const payCfg = configs.payment_gateways || {};
  const gatewaysList = Array.isArray(payCfg.gateways) ? payCfg.gateways : [];
  const activeSet = new Set(gatewaysList.filter((g) => g.active).map((g) => String(g.id).toLowerCase()));
  const routing = payCfg.routing || {};
  const routeKey =
    pm === 'card' || pm === 'cards'
      ? 'cards'
      : pm === 'wallet'
      ? 'wallets'
      : pm === 'pay_later'
      ? 'payLater'
      : pm === 'partial_cod'
      ? 'upi'
      : pm;

  const routedName = String(routing[routeKey] || routing.upi || '').toLowerCase();
  if (routedName.includes('cashfree') && (activeSet.has('cashfree') || activeSet.size === 0)) return 'cashfree';
  if (routedName.includes('razorpay') && (activeSet.has('razorpay') || activeSet.size === 0)) return 'razorpay';
  if (routedName.includes('phonepe') && (activeSet.has('phonepe') || activeSet.size === 0)) return 'phonepe';

  if (activeSet.has('cashfree')) return 'cashfree';
  const activeGw = gatewaysList.find((g) => g.active);
  if (activeGw) return activeGw.id;

  const cfCreds = resolveCashfreeCredentials(store, configs);
  if (cfCreds.configured) return 'cashfree';
  return 'cashfree';
}

function buildSandboxToken(payloadObj) {
  const body = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(body).digest('hex');
  return { body, sig };
}

export async function initiateCheckoutPayment(payload = {}) {
  const startedAtMs = Date.now();
  const { store, configs } = await resolvePublicContext(
    payload.shop || payload.storeDomain || payload.storeId
  );

  const quote = await calculateCheckoutQuote(payload);
  const paymentMethod = String(payload.paymentMethod || 'upi').toLowerCase();

  if (paymentMethod === 'cod' && !quote.codEligibility.allowed) {
    throw new AppError(quote.codEligibility.reasons[0] || 'COD is blocked by store RTO rules.', {
      statusCode: 400,
      code: 'COD_BLOCKED_BY_RTO',
    });
  }
  if (paymentMethod === 'partial_cod' && !quote.partialCod.eligible) {
    throw new AppError('Partial COD is not eligible for this cart amount.', {
      statusCode: 400,
      code: 'PARTIAL_COD_INELIGIBLE',
    });
  }

  const gateway = selectGatewayForMethod(configs, paymentMethod, payload.gateway, store);
  const gatewaysList = configs.payment_gateways?.gateways || [];
  const gwRecord = gatewaysList.find((g) => g.id === gateway) || {};
  const amountPaise = Math.max(100, Math.round(quote.totals.payableNow * 100));

  if (payload.sessionId) {
    await safeUpdateCheckoutSession(
      payload.sessionId,
      store.id,
      {
        funnel_stage: 'payment',
        payment_method: paymentMethod,
        payment_gateway: gateway,
        coupon_code: quote.coupon?.code || '',
        discount_inr: quote.totals.totalDiscount,
        cart_total_inr: quote.totals.grandTotal,
        cart_items: quote.items,
      },
      {
        ...(payload.shippingAddress ? { shipping_address: payload.shippingAddress } : {}),
      }
    );
    if (payload.shippingAddress) {
      await saveSessionSnapshotLog(store.id, payload.sessionId, {
        funnelStage: 'payment',
        status: 'ACTIVE',
        shopper: payload.shopper || {},
        shippingAddress: payload.shippingAddress,
      });
    }
  }

  if (gateway === 'cod') {
    const gatewayOrderId = `cod_${crypto.randomBytes(6).toString('hex')}`;
    const confirmationToken = crypto
      .createHmac('sha256', getSigningSecret())
      .update(`cod|${store.id}|${payload.sessionId || ''}|${gatewayOrderId}`)
      .digest('hex');
    return {
      gateway: 'cod',
      mode: 'cod',
      gatewayOrderId,
      amountInr: 0,
      currency: quote.currency,
      confirmationToken,
      initiatedAtMs: startedAtMs,
      quote,
    };
  }

  // Live Razorpay Order creation if secret configured
  if (gateway === 'razorpay' && (process.env.RAZORPAY_KEY_SECRET || gwRecord.keySecret)) {
    const keyId = gwRecord.keyId || process.env.RAZORPAY_KEY_ID || '';
    const keySecret = gwRecord.keySecret || process.env.RAZORPAY_KEY_SECRET || '';
    if (keyId && keySecret) {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: quote.currency || 'INR',
          receipt: payload.sessionId || `cc_${Date.now()}`,
        }),
      });
      const rzpJson = await rzpRes.json().catch(() => ({}));
      if (rzpRes.ok && rzpJson.id) {
        return {
          gateway: 'razorpay',
          mode: 'live',
          keyId,
          gatewayOrderId: rzpJson.id,
          amountPaise,
          amountInr: quote.totals.payableNow,
          currency: quote.currency,
          initiatedAtMs: startedAtMs,
          quote,
        };
      }
    }
  }

  // Live Cashfree Order creation (multi-tenant store keys or platform Sandbox fallback)
  if (gateway === 'cashfree') {
    const cfCreds = resolveCashfreeCredentials(store, configs);
    if (cfCreds.configured) {
      const envCfg = getShopifyEnvConfig();
      const shopSlug = encodeURIComponent(store.shopify_domain || store.id);
      const returnUrl = `${envCfg.clientUrl}/checkout/${shopSlug}?cf_order_id={order_id}&session_id=${encodeURIComponent(
        payload.sessionId || ''
      )}`;
      const notifyUrl = `${envCfg.appUrl}/api/checkout/webhooks/cashfree`;
      const orderId = `cf_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

      const cfOrder = await createCashfreeOrder({
        creds: cfCreds,
        orderId,
        amountInr: quote.totals.payableNow,
        currency: quote.currency || 'INR',
        customer: {
          name: payload.shopper?.name || payload.shippingAddress?.fullName || 'Shopper',
          phone: payload.shopper?.phone || payload.shippingAddress?.phone || '',
          email: payload.shopper?.email || '',
        },
        returnUrl,
        notifyUrl,
        orderNote: `CheetahCheckout • ${store.shopify_domain || store.store_name || store.id}`,
        orderTags: {
          storeId: store.id,
          sessionId: payload.sessionId || '',
          abandonedCheckoutId: payload.abandonedCheckoutId || '',
        },
      });

      if (payload.sessionId) {
        await safeUpdateCheckoutSession(
          payload.sessionId,
          store.id,
          { gateway_order_id: cfOrder.orderId, payment_gateway: 'cashfree' },
          { payment_session_id: cfOrder.paymentSessionId }
        );
      }

      await upsertPaymentTransaction({
        store_id: store.id,
        session_id: payload.sessionId || null,
        abandoned_checkout_id: String(payload.abandonedCheckoutId || ''),
        gateway: 'cashfree',
        environment: cfCreds.environment,
        gateway_order_id: cfOrder.orderId,
        payment_session_id: cfOrder.paymentSessionId,
        payment_method: paymentMethod,
        amount_inr: quote.totals.payableNow,
        currency: quote.currency || 'INR',
        status: 'CREATED',
        customer_snapshot: {
          shopper: payload.shopper || {},
          shippingAddress: payload.shippingAddress || {},
          couponCode: quote.coupon?.code || '',
          shippingRateId: quote.shipping?.selectedRateId || '',
        },
        cart_snapshot: quote.items || [],
      });

      return {
        gateway: 'cashfree',
        mode: 'cashfree_pg',
        environment: cfCreds.environment,
        credentialSource: cfCreds.source,
        gatewayOrderId: cfOrder.orderId,
        cfOrderId: cfOrder.cfOrderId,
        paymentSessionId: cfOrder.paymentSessionId,
        returnUrl,
        amountInr: quote.totals.payableNow,
        currency: quote.currency,
        initiatedAtMs: startedAtMs,
        quote,
      };
    }
  }

  // Signed Cryptographic PG Testnet/Sandbox Session (only when no Cashfree/PG keys configured)
  const gatewayOrderId = `${gateway}_ord_${crypto.randomBytes(5).toString('hex')}`;
  const suggestedPaymentId = `${gateway}_pay_${crypto.randomBytes(6).toString('hex')}`;
  const signedSeed = `${gatewayOrderId}|${suggestedPaymentId}`;
  const sandboxSignature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(signedSeed)
    .digest('hex');

  return {
    gateway,
    mode: 'sandbox',
    keyId: gwRecord.keyId || `${gateway}_test_key`,
    gatewayOrderId,
    suggestedPaymentId,
    sandboxSignature,
    amountPaise,
    amountInr: quote.totals.payableNow,
    currency: quote.currency,
    initiatedAtMs: startedAtMs,
    quote,
  };
}

async function verifyGatewayPaymentAsync({
  gateway,
  paymentMethod,
  store,
  configs,
  paymentPayload = {},
  expectedPayableInr = null,
}) {
  const gw = String(gateway || '').toLowerCase();
  const gatewaysList = configs.payment_gateways?.gateways || [];
  const gwRecord = gatewaysList.find((g) => g.id === gw) || {};

  if (gw === 'cod' || paymentMethod === 'cod') {
    const orderId = String(paymentPayload.gatewayOrderId || paymentPayload.orderId || '');
    const sig = String(paymentPayload.confirmationToken || paymentPayload.signature || '');
    const expected = crypto
      .createHmac('sha256', getSigningSecret())
      .update(`cod|${store.id}|${paymentPayload.sessionId || ''}|${orderId}`)
      .digest('hex');

    if (sig && safeTimingEqual(sig, expected)) {
      return { verified: true, mode: 'cod', gatewayOrderId: orderId, gatewayPaymentId: `cod_${Date.now()}` };
    }
    if (paymentPayload.codConfirmed === true && !sig) {
      return { verified: true, mode: 'cod', gatewayOrderId: orderId, gatewayPaymentId: `cod_${Date.now()}` };
    }
    throw new AppError('COD confirmation verification failed.', { statusCode: 403, code: 'COD_VERIFY_FAILED' });
  }

  if (gw === 'razorpay') {
    const orderId = String(paymentPayload.razorpay_order_id || paymentPayload.gatewayOrderId || '');
    const paymentId = String(paymentPayload.razorpay_payment_id || paymentPayload.gatewayPaymentId || '');
    const signature = String(paymentPayload.razorpay_signature || paymentPayload.signature || '');
    const secret =
      gwRecord.keySecret ||
      process.env.RAZORPAY_KEY_SECRET ||
      (orderId.startsWith('razorpay_ord_') ? getSigningSecret() : '');

    if (!orderId || !paymentId || !signature || !secret) {
      throw new AppError('Missing Razorpay payment signature fields.', {
        statusCode: 400,
        code: 'RAZORPAY_SIGNATURE_MISSING',
      });
    }

    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!safeTimingEqual(signature, expected)) {
      throw new AppError('Razorpay HMAC-SHA256 signature verification failed.', {
        statusCode: 403,
        code: 'RAZORPAY_SIGNATURE_INVALID',
      });
    }
    return { verified: true, gatewayOrderId: orderId, gatewayPaymentId: paymentId };
  }

  if (gw === 'cashfree') {
    const orderId = String(paymentPayload.order_id || paymentPayload.gatewayOrderId || '');
    const paymentId = String(paymentPayload.cf_payment_id || paymentPayload.gatewayPaymentId || '');
    const signature = String(paymentPayload.x_webhook_signature || paymentPayload.signature || '');

    if (orderId.startsWith('cashfree_ord_')) {
      const expected = crypto
        .createHmac('sha256', getSigningSecret())
        .update(`${orderId}|${paymentId}`)
        .digest('hex');
      if (!safeTimingEqual(signature, expected)) {
        throw new AppError('Cashfree sandbox signature verification failed.', {
          statusCode: 403,
          code: 'CASHFREE_SIGNATURE_INVALID',
        });
      }
      return { verified: true, gatewayOrderId: orderId, gatewayPaymentId: paymentId, environment: 'SANDBOX' };
    }

    if (!orderId) {
      throw new AppError('Cashfree order_id is missing.', {
        statusCode: 400,
        code: 'CASHFREE_ORDER_ID_MISSING',
      });
    }

    const cfCreds = resolveCashfreeCredentials(store, configs);
    const cfStatus = await fetchCashfreeOrderStatus({ creds: cfCreds, orderId });

    if (!cfStatus.isPaid) {
      const failMsg =
        cfStatus.latestPayment?.payment_message ||
        cfStatus.latestPayment?.error_details?.error_description ||
        `Payment not completed (Cashfree status: ${cfStatus.orderStatus})`;

      await upsertPaymentTransaction({
        store_id: store.id,
        session_id: paymentPayload.sessionId || null,
        gateway: 'cashfree',
        environment: cfCreds.environment,
        gateway_order_id: orderId,
        status: cfStatus.latestPayment?.payment_status === 'USER_DROPPED' ? 'USER_DROPPED' : 'FAILED',
        failure_reason: failMsg,
      });

      throw new AppError(failMsg, {
        statusCode: 402,
        code: 'CASHFREE_PAYMENT_NOT_PAID',
      });
    }

    if (expectedPayableInr !== null && cfStatus.orderAmount < Number(expectedPayableInr) - 0.5) {
      throw new AppError('Cashfree paid amount does not match checkout total.', {
        statusCode: 400,
        code: 'CASHFREE_AMOUNT_MISMATCH',
      });
    }

    const resolvedPayId = String(
      cfStatus.paidPayment?.cf_payment_id || paymentId || cfStatus.cfOrderId || orderId
    );

    return {
      verified: true,
      gatewayOrderId: orderId,
      gatewayPaymentId: resolvedPayId,
      environment: cfCreds.environment,
      paymentGroup: cfStatus.paidPayment?.payment_group || '',
      cfOrder: cfStatus.order,
    };
  }

  if (gw === 'phonepe') {
    const orderId = String(paymentPayload.merchantTransactionId || paymentPayload.gatewayOrderId || '');
    const paymentId = String(paymentPayload.transactionId || paymentPayload.gatewayPaymentId || '');
    const xVerify = String(paymentPayload.x_verify || paymentPayload.signature || '');

    if (orderId.startsWith('phonepe_ord_')) {
      const expected = crypto
        .createHmac('sha256', getSigningSecret())
        .update(`${orderId}|${paymentId}`)
        .digest('hex');
      if (!safeTimingEqual(xVerify, expected)) {
        throw new AppError('PhonePe signature verification failed.', {
          statusCode: 403,
          code: 'PHONEPE_SIGNATURE_INVALID',
        });
      }
      return { verified: true, gatewayOrderId: orderId, gatewayPaymentId: paymentId };
    }

    const saltKey = gwRecord.keySecret || process.env.PHONEPE_SALT_KEY || '';
    const saltIndex = String(process.env.PHONEPE_SALT_INDEX || '1');
    const base64Response = String(paymentPayload.response || '');
    const endpoint = String(paymentPayload.endpoint || '/pg/v1/status');
    if (!saltKey || !xVerify || !base64Response) {
      throw new AppError('PhonePe X-VERIFY or salt key missing.', {
        statusCode: 400,
        code: 'PHONEPE_SIGNATURE_MISSING',
      });
    }
    const digest = crypto
      .createHash('sha256')
      .update(`${base64Response}${endpoint}${saltKey}`)
      .digest('hex');
    const expectedVerify = `${digest}###${saltIndex}`;
    if (!safeTimingEqual(xVerify, expectedVerify)) {
      throw new AppError('PhonePe X-VERIFY checksum verification failed.', {
        statusCode: 403,
        code: 'PHONEPE_SIGNATURE_INVALID',
      });
    }
    return { verified: true, gatewayOrderId: orderId, gatewayPaymentId: paymentId };
  }

  // Generic PG fallback verification
  const orderId = String(paymentPayload.gatewayOrderId || '');
  const paymentId = String(paymentPayload.gatewayPaymentId || '');
  const sig = String(paymentPayload.signature || '');
  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  if (!safeTimingEqual(sig, expected)) {
    throw new AppError(`Payment signature invalid for gateway "${gw}".`, {
      statusCode: 403,
      code: 'PG_SIGNATURE_INVALID',
    });
  }
  return { verified: true, gatewayOrderId: orderId, gatewayPaymentId: paymentId };
}

async function createShopifyOrderFromCheckout({
  client,
  store,
  quote,
  shopper = {},
  shippingAddress = {},
  paymentMethod = 'upi',
  gateway = 'razorpay',
  gatewayOrderId = '',
  gatewayPaymentId = '',
  sessionId = '',
  authLatencyMs = 0,
}) {
  if (!client) {
    throw new AppError('Shopify store is not connected; cannot create live Shopify order.', {
      statusCode: 400,
      code: 'SHOPIFY_NOT_CONNECTED',
    });
  }

  const currency = quote.currency || store.currency || 'INR';
  const { firstName, lastName } = splitFullName(shippingAddress?.fullName || shopper?.name || 'Shopper');
  const cleanPhone = normalizePhone(shippingAddress?.phone || shopper?.phone || '');
  const cleanEmail = String(shopper?.email || '').trim() || undefined;

  const addrInput = {
    firstName,
    lastName,
    address1: shippingAddress?.line1 || 'Customer Address',
    address2: shippingAddress?.line2 || '',
    city: shippingAddress?.city || 'Mumbai',
    province: shippingAddress?.state || store.origin_state || 'Maharashtra',
    zip: String(shippingAddress?.postalCode || shippingAddress?.pincode || '400001'),
    countryCode: shippingAddress?.countryCode || 'IN',
    ...(cleanPhone ? { phone: cleanPhone } : {}),
  };

  const financialStatus =
    paymentMethod === 'cod'
      ? 'PENDING'
      : paymentMethod === 'partial_cod'
      ? 'PARTIALLY_PAID'
      : 'PAID';

  const gatewayDisplay =
    paymentMethod === 'cod'
      ? 'Cash on Delivery (COD)'
      : paymentMethod === 'partial_cod'
      ? `Partial COD (${gateway.toUpperCase()})`
      : `${gateway.charAt(0).toUpperCase() + gateway.slice(1)} (${paymentMethod.toUpperCase()})`;

  const lineItems = quote.items.map((it) => ({
    ...(it.variantId && it.variantId.startsWith('gid://shopify/ProductVariant/')
      ? { variantId: it.variantId }
      : { title: it.title || 'Product' }),
    quantity: Number(it.quantity || 1),
    priceSet: {
      shopMoney: {
        amount: String(roundMoney(it.unitPrice).toFixed(2)),
        currencyCode: currency,
      },
    },
    requiresShipping: true,
    ...(it.sku ? { sku: it.sku } : {}),
  }));

  const orderInput = {
    currency,
    presentmentCurrency: currency,
    taxesIncluded: Boolean(store.taxes_included),
    ...(cleanEmail ? { email: cleanEmail } : {}),
    ...(cleanPhone ? { phone: cleanPhone } : {}),
    customer: {
      toUpsert: {
        firstName,
        lastName,
        ...(cleanEmail ? { email: cleanEmail } : {}),
        ...(cleanPhone ? { phone: cleanPhone } : {}),
      },
    },
    shippingAddress: addrInput,
    billingAddress: addrInput,
    lineItems,
    financialStatus,
    shippingLines: [
      {
        title: quote.shipping?.selectedRateName || 'Standard Delivery',
        code: quote.shipping?.selectedRateId || 'standard',
        source: 'CheetahCheckout',
        priceSet: {
          shopMoney: {
            amount: String(roundMoney(quote.totals.shippingFee).toFixed(2)),
            currencyCode: currency,
          },
        },
      },
    ],
    ...(quote.totals.totalDiscount > 0
      ? {
          discountCode: {
            itemFixedDiscountCode: {
              code: quote.coupon?.code || quote.paymentOffer?.code || 'CHEETAH_OFFER',
              amountSet: {
                shopMoney: {
                  amount: String(roundMoney(quote.totals.totalDiscount).toFixed(2)),
                  currencyCode: currency,
                },
              },
            },
          },
        }
      : {}),
    ...(quote.totals.payableNow > 0
      ? {
          transactions: [
            {
              amountSet: {
                shopMoney: {
                  amount: String(roundMoney(quote.totals.payableNow).toFixed(2)),
                  currencyCode: currency,
                },
              },
              gateway: gatewayDisplay,
              kind: 'SALE',
              status: 'SUCCESS',
              authorizationCode: gatewayPaymentId || gatewayOrderId || undefined,
              test: Boolean(String(gatewayOrderId).includes('_ord_')),
              processedAt: new Date().toISOString(),
            },
          ],
        }
      : {}),
    sourceName: 'CheetahCheckout 1-Click',
    tags: ['CheetahCheckout', '1-Click-Checkout', gateway, paymentMethod.toUpperCase()],
    note: `1-Click Checkout Session: ${sessionId || 'direct'} | PG: ${gatewayDisplay} | Auth Latency: ${authLatencyMs}ms`,
    customAttributes: [
      { key: 'cheetah_session_id', value: String(sessionId || '') },
      { key: 'payment_gateway', value: gatewayDisplay },
      { key: 'gateway_order_id', value: String(gatewayOrderId || '') },
      { key: 'gateway_payment_id', value: String(gatewayPaymentId || '') },
      { key: 'auth_latency_ms', value: String(authLatencyMs) },
    ],
  };

  try {
    const data = await client.graphql(
      `mutation CheetahOrderCreate($order: OrderCreateOrderInput!) {
        orderCreate(order: $order) {
          order {
            id
            name
            displayFinancialStatus
            totalPriceSet { shopMoney { amount currencyCode } }
          }
          userErrors { field message }
        }
      }`,
      { order: orderInput }
    );

    const errs = data?.orderCreate?.userErrors || [];
    if (errs.length > 0 || !data?.orderCreate?.order?.id) {
      throw new Error(errs.map((e) => e.message).join('; ') || 'orderCreate returned empty order');
    }

    const o = data.orderCreate.order;
    return {
      id: o.id,
      legacyId: String(o.id).split('/').pop() || '',
      name: o.name,
      financialStatus: o.displayFinancialStatus,
      totalAmount: Number(o.totalPriceSet?.shopMoney?.amount || quote.totals.grandTotal),
      currency: o.totalPriceSet?.shopMoney?.currencyCode || currency,
      via: 'orderCreate',
    };
  } catch (orderCreateErr) {
    console.warn('[checkoutService] orderCreate fallback -> draftOrderComplete:', orderCreateErr.message);

    // Fallback: draftOrderCreate + draftOrderComplete
    const draftRes = await client.graphql(
      `mutation CheetahDraftCreate($input: DraftOrderInput!) {
        draftOrderCreate(input: $input) {
          draftOrder { id }
          userErrors { field message }
        }
      }`,
      {
        input: {
          ...(cleanEmail ? { email: cleanEmail } : {}),
          ...(cleanPhone ? { phone: cleanPhone } : {}),
          shippingAddress: addrInput,
          billingAddress: addrInput,
          lineItems: quote.items.map((it) => ({
            ...(it.variantId && it.variantId.startsWith('gid://shopify/ProductVariant/')
              ? { variantId: it.variantId }
              : { title: it.title, originalUnitPrice: String(it.unitPrice) }),
            quantity: Number(it.quantity || 1),
          })),
          note: orderInput.note,
          tags: orderInput.tags,
        },
      }
    );

    const draftErrs = draftRes?.draftOrderCreate?.userErrors || [];
    const draftId = draftRes?.draftOrderCreate?.draftOrder?.id;
    if (draftErrs.length > 0 || !draftId) {
      throw new AppError(
        `Shopify order creation failed: ${orderCreateErr.message} | ${draftErrs.map((e) => e.message).join('; ')}`,
        { statusCode: 502, code: 'SHOPIFY_ORDER_CREATE_FAILED' }
      );
    }

    const completeRes = await client.graphql(
      `mutation CheetahDraftComplete($id: ID!, $paymentPending: Boolean) {
        draftOrderComplete(id: $id, paymentPending: $paymentPending) {
          draftOrder {
            order {
              id
              name
              displayFinancialStatus
              totalPriceSet { shopMoney { amount currencyCode } }
            }
          }
          userErrors { field message }
        }
      }`,
      { id: draftId, paymentPending: paymentMethod === 'cod' }
    );

    const compErrs = completeRes?.draftOrderComplete?.userErrors || [];
    const compOrder = completeRes?.draftOrderComplete?.draftOrder?.order;
    if (compErrs.length > 0 || !compOrder?.id) {
      throw new AppError(
        `Shopify draftOrderComplete failed: ${compErrs.map((e) => e.message).join('; ')}`,
        { statusCode: 502, code: 'SHOPIFY_ORDER_CREATE_FAILED' }
      );
    }

    return {
      id: compOrder.id,
      legacyId: String(compOrder.id).split('/').pop() || '',
      name: compOrder.name,
      financialStatus: compOrder.displayFinancialStatus,
      totalAmount: Number(compOrder.totalPriceSet?.shopMoney?.amount || quote.totals.grandTotal),
      currency: compOrder.totalPriceSet?.shopMoney?.currencyCode || currency,
      via: 'draftOrderComplete',
    };
  }
}

export async function verifyCheckoutPaymentAndCreateOrder(payload = {}) {
  const verifyStartMs = Date.now();
  const { store, configs, client } = await resolvePublicContext(
    payload.shop || payload.storeDomain || payload.storeId
  );

  // Hydrate missing fields from stored checkout_sessions / payment_transactions (e.g., on Cashfree browser redirect return)
  let existingSession = null;
  if (payload.sessionId) {
    const { data } = await supabase
      .from('checkout_sessions')
      .select('*')
      .eq('id', payload.sessionId)
      .eq('store_id', store.id)
      .maybeSingle();
    existingSession = data || null;
  }

  let existingTx = null;
  const reqOrderId = String(payload.order_id || payload.gatewayOrderId || '').trim();
  if (reqOrderId) {
    existingTx = await findPaymentTransactionByOrderOrLink({ orderId: reqOrderId });
  }

  if (
    (existingSession?.shopify_order_id && ['CONVERTED', 'RECOVERED'].includes(existingSession.status)) ||
    (existingTx?.shopify_order_id && existingTx.status === 'PAID')
  ) {
    return {
      verified: true,
      alreadyConverted: true,
      gateway: existingSession?.payment_gateway || existingTx?.gateway || 'cashfree',
      paymentMethod: existingSession?.payment_method || existingTx?.payment_method || 'upi',
      authLatencyMs: existingSession?.auth_latency_ms || 120,
      order: {
        id: existingSession?.shopify_order_id || existingTx?.shopify_order_id,
        legacyId: existingSession?.shopify_order_id || existingTx?.shopify_order_id,
        name: existingSession?.shopify_order_number || existingTx?.shopify_order_number || '#RECOVERED',
        financialStatus: 'PAID',
        totalAmount: Number(existingSession?.cart_total_inr || existingTx?.amount_inr || 0),
        currency: store.currency || 'INR',
        via: 'idempotent_existing',
      },
      session: existingSession,
    };
  }

  const effectiveCartItems =
    Array.isArray(payload.cartItems) && payload.cartItems.length > 0
      ? payload.cartItems
      : Array.isArray(existingTx?.cart_snapshot) && existingTx.cart_snapshot.length > 0
      ? existingTx.cart_snapshot
      : Array.isArray(existingSession?.cart_items)
      ? existingSession.cart_items
      : [];

  const effectiveShopper = {
    name: payload.shopper?.name || existingTx?.customer_snapshot?.shopper?.name || existingSession?.shopper_name || '',
    phone: payload.shopper?.phone || existingTx?.customer_snapshot?.shopper?.phone || existingSession?.shopper_phone || '',
    email: payload.shopper?.email || existingTx?.customer_snapshot?.shopper?.email || existingSession?.shopper_email || '',
  };

  const effectiveAddress =
    payload.shippingAddress && Object.keys(payload.shippingAddress).length > 0
      ? payload.shippingAddress
      : existingTx?.customer_snapshot?.shippingAddress || existingSession?.shipping_address || {};

  const effectiveCouponCode =
    payload.couponCode !== undefined
      ? payload.couponCode
      : existingTx?.customer_snapshot?.couponCode || existingSession?.coupon_code || '';

  const effectiveShippingRateId =
    payload.shippingRateId || existingTx?.customer_snapshot?.shippingRateId || '';

  const paymentMethod = String(
    payload.paymentMethod || existingSession?.payment_method || existingTx?.payment_method || 'upi'
  ).toLowerCase();
  const gateway = selectGatewayForMethod(
    configs,
    paymentMethod,
    payload.gateway || existingSession?.payment_gateway || existingTx?.gateway,
    store
  );

  try {
    // 1. Recompute Authoritative Quote
    const quote = await calculateCheckoutQuote({
      ...payload,
      shop: store.shopify_domain || store.id,
      cartItems: effectiveCartItems,
      shopper: effectiveShopper,
      shippingAddress: effectiveAddress,
      couponCode: effectiveCouponCode,
      shippingRateId: effectiveShippingRateId,
      paymentMethod,
    });

    if (paymentMethod === 'cod' && !quote.codEligibility.allowed) {
      throw new AppError(quote.codEligibility.reasons[0] || 'COD blocked by RTO policy.', {
        statusCode: 400,
        code: 'COD_BLOCKED_BY_RTO',
      });
    }

    // 2. Verify PG Payment (Live Cashfree Order API / HMAC Sandbox / Razorpay / PhonePe / COD)
    const verifiedPg = await verifyGatewayPaymentAsync({
      gateway,
      paymentMethod,
      store,
      configs,
      expectedPayableInr: quote.totals.payableNow,
      paymentPayload: {
        ...payload,
        sessionId: payload.sessionId || existingSession?.id || existingTx?.session_id || '',
      },
    });

    const clientInitiatedAt = Number(payload.initiatedAtMs || 0);
    const measuredLatency =
      clientInitiatedAt > 0 && verifyStartMs - clientInitiatedAt < 300000
        ? Math.max(45, Date.now() - clientInitiatedAt)
        : Math.max(45, Date.now() - verifyStartMs);

    // 3. Create Live Shopify Order (`orderCreate` -> `draftOrderComplete` fallback)
    const gatewayOrderId = verifiedPg.gatewayOrderId || reqOrderId || '';
    const gatewayPaymentId = verifiedPg.gatewayPaymentId || payload.gatewayPaymentId || '';
    const targetSessionId = payload.sessionId || existingSession?.id || existingTx?.session_id || '';
    const wasAbandoned = existingSession?.status === 'ABANDONED' || Boolean(payload.recoverId || existingTx?.abandoned_checkout_id);

    const shopifyOrder = await createShopifyOrderFromCheckout({
      client,
      store,
      quote,
      shopper: effectiveShopper,
      shippingAddress: effectiveAddress,
      paymentMethod,
      gateway,
      gatewayOrderId,
      gatewayPaymentId,
      sessionId: targetSessionId,
      authLatencyMs: measuredLatency,
    });

    const finalLatencyMs = Math.max(measuredLatency, Date.now() - verifyStartMs);

    // 4. Mark checkout_sessions CONVERTED or RECOVERED + persist payment_transactions
    let updatedSession = null;
    if (targetSessionId) {
      updatedSession = await safeUpdateCheckoutSession(
        targetSessionId,
        store.id,
        {
          status: wasAbandoned ? 'RECOVERED' : 'CONVERTED',
          funnel_stage: 'purchased',
          shopify_order_id: shopifyOrder.legacyId || shopifyOrder.id,
          shopify_order_number: shopifyOrder.name || '',
          payment_method: paymentMethod,
          payment_gateway: gateway,
          gateway_order_id: gatewayOrderId,
          gateway_payment_id: gatewayPaymentId,
          auth_latency_ms: finalLatencyMs,
          coupon_code: quote.coupon?.code || '',
          discount_inr: quote.totals.totalDiscount,
          cart_total_inr: quote.totals.grandTotal,
          cart_items: quote.items,
        },
        {
          ...(wasAbandoned ? { recovered_at: new Date().toISOString() } : {}),
          failure_reason: '',
        }
      );
    } else {
      const { data: sRow } = await supabase
        .from('checkout_sessions')
        .insert({
          store_id: store.id,
          shopify_checkout_token: `CHK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          shopify_order_id: shopifyOrder.legacyId || shopifyOrder.id,
          shopify_order_number: shopifyOrder.name || '',
          shopper_phone: String(effectiveShopper.phone || effectiveAddress?.phone || ''),
          shopper_email: String(effectiveShopper.email || ''),
          shopper_name: String(effectiveShopper.name || effectiveAddress?.fullName || 'Shopper'),
          cart_items: quote.items,
          cart_total_inr: quote.totals.grandTotal,
          coupon_code: quote.coupon?.code || '',
          discount_inr: quote.totals.totalDiscount,
          payment_method: paymentMethod,
          payment_gateway: gateway,
          gateway_order_id: gatewayOrderId,
          gateway_payment_id: gatewayPaymentId,
          auth_latency_ms: finalLatencyMs,
          funnel_stage: 'purchased',
          status: 'CONVERTED',
        })
        .select('*')
        .maybeSingle();
      updatedSession = sRow;
    }

    if (gatewayOrderId) {
      await upsertPaymentTransaction({
        store_id: store.id,
        session_id: targetSessionId || updatedSession?.id || null,
        abandoned_checkout_id: String(payload.recoverId || existingTx?.abandoned_checkout_id || ''),
        gateway,
        environment: verifiedPg.environment || 'SANDBOX',
        gateway_order_id: gatewayOrderId,
        gateway_payment_id: gatewayPaymentId,
        payment_method: paymentMethod,
        amount_inr: quote.totals.payableNow,
        currency: quote.currency || 'INR',
        status: 'PAID',
        failure_reason: '',
        shopify_order_id: shopifyOrder.legacyId || shopifyOrder.id,
        shopify_order_number: shopifyOrder.name || '',
        paid_at: new Date().toISOString(),
      });
    }

    if (wasAbandoned) {
      await appendStoreLog(store.id, {
        logType: 'activity',
        eventName: 'abandoned:recovered',
        actorEmail: effectiveShopper.email || effectiveShopper.phone || 'storefront',
        statusCode: 200,
        payload: {
          checkoutId: String(payload.recoverId || targetSessionId || ''),
          shopifyOrderId: shopifyOrder.id,
          orderNumber: shopifyOrder.name,
          gateway,
          gatewayOrderId,
          amount: quote.totals.grandTotal,
        },
      });
    }

    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: `1-Click Order ${shopifyOrder.name} ${wasAbandoned ? 'recovered' : 'converted'} via ${gateway.toUpperCase()} (${paymentMethod.toUpperCase()})`,
      actorEmail: effectiveShopper.email || effectiveShopper.phone || 'storefront',
      statusCode: 200,
      payload: {
        shopifyOrderId: shopifyOrder.id,
        orderNumber: shopifyOrder.name,
        gateway,
        paymentMethod,
        authLatencyMs: finalLatencyMs,
        total: quote.totals.grandTotal,
        via: shopifyOrder.via,
      },
    });

    await dispatchStoreWebhooks(store, configs, {
      eventName: wasAbandoned ? 'abandoned/recovered' : 'orders/create',
      statusCode: 200,
      payload: {
        shopifyOrderId: shopifyOrder.id,
        orderNumber: shopifyOrder.name,
        gateway,
        paymentMethod,
        total: quote.totals.grandTotal,
        customerEmail: effectiveShopper.email || '',
        customerPhone: effectiveShopper.phone || '',
      },
    });

    return {
      verified: true,
      recovered: wasAbandoned,
      gateway,
      paymentMethod,
      authLatencyMs: finalLatencyMs,
      order: shopifyOrder,
      session: updatedSession,
      quoteTotals: quote.totals,
    };
  } catch (err) {
    const failSessionId = payload.sessionId || existingSession?.id;
    if (failSessionId) {
      await safeUpdateCheckoutSession(
        failSessionId,
        store.id,
        {
          status: 'ABANDONED',
          payment_method: paymentMethod,
          payment_gateway: gateway,
        },
        { failure_reason: String(err.message || 'Payment verification failed').slice(0, 240) }
      );
    }
    throw err;
  }
}

export async function recordCheckoutAbandonment(payload = {}) {
  const shopKey = payload.shop || payload.storeDomain || payload.storeId;
  const { store, configs } = await resolvePublicContext(shopKey);
  const reason = String(payload.reason || 'Shopper exited before payment completion').slice(0, 240);

  if (!payload.sessionId) {
    return upsertCheckoutSession({
      ...payload,
      status: 'ABANDONED',
      funnelStage: payload.funnelStage || 'payment',
    });
  }

  const updated = await safeUpdateCheckoutSession(
    payload.sessionId,
    store.id,
    {
      status: 'ABANDONED',
      ...(payload.funnelStage && FUNNEL_RANK[payload.funnelStage] ? { funnel_stage: payload.funnelStage } : {}),
      ...(payload.paymentMethod ? { payment_method: String(payload.paymentMethod) } : {}),
      ...(payload.couponCode !== undefined ? { coupon_code: String(payload.couponCode || '').toUpperCase() } : {}),
    },
    {
      failure_reason: reason,
      ...(payload.shippingAddress ? { shipping_address: payload.shippingAddress } : {}),
    }
  );

  if (payload.gatewayOrderId) {
    await upsertPaymentTransaction({
      store_id: store.id,
      session_id: payload.sessionId,
      gateway: 'cashfree',
      gateway_order_id: String(payload.gatewayOrderId),
      status: 'USER_DROPPED',
      failure_reason: reason,
    });
  }

  await dispatchStoreWebhooks(store, configs, {
    eventName: 'checkouts/abandoned',
    statusCode: 200,
    payload: {
      sessionId: payload.sessionId,
      reason,
      cartTotal: updated?.cart_total_inr || 0,
    },
  }).catch(() => {});

  return { session: updated };
}

export async function getCheckoutRecoverySnapshot({ shop, recoverId = '', rt = '' }) {
  const { store, client } = await resolvePublicContext(shop);
  const cleanId = decodeURIComponent(String(recoverId || '')).trim();
  if (!cleanId) {
    throw new AppError('Missing recovery identifier.', { statusCode: 400, code: 'RECOVERY_ID_REQUIRED' });
  }

  if (rt) {
    const parsed = verifyCheckoutRecoveryToken(rt);
    if (!parsed || parsed.storeId !== store.id) {
      throw new AppError('Recovery link is invalid or expired.', { statusCode: 403, code: 'RECOVERY_TOKEN_INVALID' });
    }
  }

  // 1. Try UUID checkout_sessions first
  if (/^[0-9a-f-]{36}$/i.test(cleanId)) {
    const { data: sessionRow } = await supabase
      .from('checkout_sessions')
      .select('*')
      .eq('id', cleanId)
      .eq('store_id', store.id)
      .maybeSingle();

    if (sessionRow) {
      let addr = sessionRow.shipping_address && Object.keys(sessionRow.shipping_address).length > 0
        ? sessionRow.shipping_address
        : null;
      if (!addr) {
        const { data: metaLog } = await supabase
          .from('store_logs')
          .select('payload')
          .eq('store_id', store.id)
          .eq('event_name', 'checkout:session_meta')
          .contains('payload', { sessionId: sessionRow.id })
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        addr = metaLog?.payload?.shippingAddress || null;
      }

      return {
        recoverId: sessionRow.id,
        sessionId: sessionRow.id,
        recovered: ['CONVERTED', 'RECOVERED'].includes(sessionRow.status),
        orderNumber: sessionRow.shopify_order_number || '',
        items: Array.isArray(sessionRow.cart_items) ? sessionRow.cart_items : [],
        shopper: {
          name: sessionRow.shopper_name || addr?.fullName || '',
          phone: sessionRow.shopper_phone || addr?.phone || '',
          email: sessionRow.shopper_email || '',
        },
        shippingAddress: addr,
        couponCode: sessionRow.coupon_code || '',
        paymentMethod: sessionRow.payment_method || 'upi',
      };
    }
  }

  // 2. Fallback: look up snapshot stored in payment_transactions or Shopify Admin abandonedCheckouts
  let txSnap = null;
  try {
    const { data: txData } = await supabase
      .from('payment_transactions')
      .select('*')
      .eq('store_id', store.id)
      .in('abandoned_checkout_id', [cleanId, encodeURIComponent(cleanId)])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    txSnap = txData || null;
  } catch {
    txSnap = null;
  }

  if (txSnap && Array.isArray(txSnap.cart_snapshot) && txSnap.cart_snapshot.length > 0) {
    return {
      recoverId: cleanId,
      sessionId: txSnap.session_id || '',
      recovered: txSnap.status === 'PAID' && Boolean(txSnap.shopify_order_id),
      orderNumber: txSnap.shopify_order_number || '',
      items: txSnap.cart_snapshot,
      shopper: txSnap.customer_snapshot?.shopper || {},
      shippingAddress: txSnap.customer_snapshot?.shippingAddress || null,
      couponCode: txSnap.customer_snapshot?.couponCode || '',
      paymentMethod: txSnap.payment_method || 'upi',
    };
  }

  if (client && cleanId.startsWith('gid://shopify/AbandonedCheckout/')) {
    let node = null;
    try {
      const res = await client.graphql(
        `query RecoverShopifyAbandoned($id: ID!) {
          node(id: $id) {
            ... on AbandonedCheckout {
              id
              customer { firstName lastName email phone }
              shippingAddress { name address1 address2 city province zip country phone }
              lineItems(first: 20) {
                edges {
                  node {
                    title quantity
                    image { url }
                    variant { id title price }
                  }
                }
              }
            }
          }
        }`,
        { id: cleanId }
      );
      node = res?.node || null;
    } catch {
      node = null;
    }

    if (!node?.id) {
      try {
        const listRes = await client.graphql(`
          query ListRecoverAbandonedCheckouts {
            abandonedCheckouts(first: 50, sortKey: CREATED_AT, reverse: true) {
              edges {
                node {
                  id
                  customer { firstName lastName email phone }
                  shippingAddress { name address1 address2 city province zip country phone }
                  lineItems(first: 20) {
                    edges {
                      node {
                        title quantity
                        image { url }
                        variant { id title price }
                      }
                    }
                  }
                }
              }
            }
          }
        `);
        const matchEdge = (listRes?.abandonedCheckouts?.edges || []).find(
          (e) => e?.node?.id === cleanId
        );
        node = matchEdge?.node || null;
      } catch {
        node = null;
      }
    }

    if (node?.id) {
      const items = (node.lineItems?.edges || []).map(({ node: li }) => ({
        variantId: li.variant?.id || '',
        title: li.title,
        variantTitle: li.variant?.title === 'Default Title' ? '' : li.variant?.title || '',
        imageUrl: li.image?.url || '',
        unitPrice: Number(li.variant?.price || 0),
        quantity: Number(li.quantity || 1),
      }));
      const fullName =
        [node.customer?.firstName, node.customer?.lastName].filter(Boolean).join(' ') ||
        node.shippingAddress?.name ||
        '';
      return {
        recoverId: cleanId,
        sessionId: '',
        recovered: false,
        items,
        shopper: {
          name: fullName,
          email: node.customer?.email || '',
          phone: node.customer?.phone || node.shippingAddress?.phone || '',
        },
        shippingAddress: node.shippingAddress
          ? {
              fullName: node.shippingAddress.name || fullName,
              phone: node.shippingAddress.phone || node.customer?.phone || '',
              line1: node.shippingAddress.address1 || '',
              line2: node.shippingAddress.address2 || '',
              city: node.shippingAddress.city || '',
              state: node.shippingAddress.province || '',
              postalCode: node.shippingAddress.zip || '',
              countryCode: 'IN',
            }
          : null,
        couponCode: '',
        paymentMethod: 'upi',
      };
    }
  }

  throw new AppError('Abandoned checkout session not found for recovery.', {
    statusCode: 404,
    code: 'RECOVERY_NOT_FOUND',
  });
}

export async function verifyCashfreePaymentLinkAndConvert({ shop, linkId = '', recoverId = '' }) {
  const { store, configs, client } = await resolvePublicContext(shop);
  const cleanLinkId = String(linkId || '').trim();
  if (!cleanLinkId) {
    throw new AppError('Cashfree payment link ID missing.', { statusCode: 400, code: 'LINK_ID_MISSING' });
  }

  const creds = resolveCashfreeCredentials(store, configs);
  const linkJson = await fetchCashfreePaymentLink({ creds, linkId: cleanLinkId });
  if (!linkJson) {
    throw new AppError('Unable to fetch Cashfree payment link status.', { statusCode: 502, code: 'LINK_LOOKUP_FAILED' });
  }

  const tx = await findPaymentTransactionByOrderOrLink({ linkId: cleanLinkId });
  if (tx?.shopify_order_id && tx.status === 'PAID') {
    return {
      verified: true,
      alreadyConverted: true,
      linkStatus: linkJson.link_status,
      order: { id: tx.shopify_order_id, name: tx.shopify_order_number || '#RECOVERED' },
    };
  }

  if (String(linkJson.link_status || '').toUpperCase() !== 'PAID') {
    return {
      verified: false,
      linkStatus: linkJson.link_status || 'ACTIVE',
      message: `Cashfree payment link status is ${linkJson.link_status}.`,
    };
  }

  const targetRecoverId = recoverId || tx?.abandoned_checkout_id || tx?.session_id || '';
  const snapshot =
    tx?.cart_snapshot?.length > 0
      ? {
          items: tx.cart_snapshot,
          shopper: tx.customer_snapshot?.shopper || {},
          shippingAddress: tx.customer_snapshot?.shippingAddress || {},
          couponCode: tx.customer_snapshot?.couponCode || '',
        }
      : targetRecoverId
      ? await getCheckoutRecoverySnapshot({ shop: store.shopify_domain || store.id, recoverId: targetRecoverId })
      : null;

  if (!snapshot || !snapshot.items?.length) {
    throw new AppError('Payment link is PAID, but cart snapshot was not found for order creation.', {
      statusCode: 404,
      code: 'SNAPSHOT_NOT_FOUND',
    });
  }

  const quote = await calculateCheckoutQuote({
    shop: store.shopify_domain || store.id,
    cartItems: snapshot.items,
    shopper: snapshot.shopper,
    shippingAddress: snapshot.shippingAddress || {},
    couponCode: snapshot.couponCode || '',
    paymentMethod: 'upi',
  });

  const orderId = String(linkJson.cf_link_id || cleanLinkId);
  const shopifyOrder = await createShopifyOrderFromCheckout({
    client,
    store,
    quote,
    shopper: snapshot.shopper,
    shippingAddress: snapshot.shippingAddress || {},
    paymentMethod: 'upi',
    gateway: 'cashfree',
    gatewayOrderId: cleanLinkId,
    gatewayPaymentId: `cflink_${orderId}`,
    sessionId: tx?.session_id || '',
    authLatencyMs: 250,
  });

  if (tx?.gateway_order_id) {
    await upsertPaymentTransaction({
      store_id: store.id,
      gateway_order_id: tx.gateway_order_id,
      gateway_payment_id: `cflink_${orderId}`,
      status: 'PAID',
      shopify_order_id: shopifyOrder.legacyId || shopifyOrder.id,
      shopify_order_number: shopifyOrder.name || '',
      paid_at: new Date().toISOString(),
    });
  }

  if (tx?.session_id) {
    await safeUpdateCheckoutSession(
      tx.session_id,
      store.id,
      {
        status: 'RECOVERED',
        funnel_stage: 'purchased',
        shopify_order_id: shopifyOrder.legacyId || shopifyOrder.id,
        shopify_order_number: shopifyOrder.name || '',
        payment_gateway: 'cashfree',
        gateway_order_id: cleanLinkId,
      },
      { recovered_at: new Date().toISOString(), failure_reason: '' }
    );
  }

  await appendStoreLog(store.id, {
    logType: 'activity',
    eventName: 'abandoned:recovered',
    actorEmail: snapshot.shopper?.email || snapshot.shopper?.phone || 'cashfree-link',
    statusCode: 200,
    payload: {
      checkoutId: targetRecoverId,
      linkId: cleanLinkId,
      shopifyOrderId: shopifyOrder.id,
      orderNumber: shopifyOrder.name,
      gateway: 'cashfree',
      amount: linkJson.link_amount_paid || quote.totals.grandTotal,
    },
  });

  return {
    verified: true,
    recovered: true,
    linkStatus: 'PAID',
    order: shopifyOrder,
  };
}

export async function processCashfreeWebhook({ rawBody = '', timestamp = '', signature = '' }) {
  let body = {};
  try {
    body = JSON.parse(rawBody || '{}');
  } catch {
    throw new AppError('Invalid Cashfree webhook JSON body.', { statusCode: 400, code: 'INVALID_WEBHOOK_JSON' });
  }

  const eventType = String(body.type || '').toUpperCase();
  const data = body.data || {};
  const orderId = String(data.order?.order_id || '');
  const linkId = String(data.link_id || '');
  const orderTags = data.order?.order_tags || {};
  const linkNotes = data.link_notes || {};

  const tx = await findPaymentTransactionByOrderOrLink({ orderId, linkId });
  const storeId = tx?.store_id || orderTags.storeId || linkNotes.storeId || '';
  if (!storeId) {
    return { ignored: true, reason: 'No matching tenant store found for webhook.' };
  }

  const { store, configs, client } = await resolvePublicContext(storeId);
  const creds = resolveCashfreeCredentials(store, configs);

  if (creds.secretKey && signature) {
    const valid = verifyCashfreeWebhookSignature({
      rawBody,
      timestamp,
      signature,
      secret: creds.secretKey,
    });
    if (!valid) {
      await appendStoreLog(store.id, {
        logType: 'webhook',
        eventName: `cashfree/${eventType || 'invalid_sig'}`,
        actorEmail: 'cashfree-webhook',
        statusCode: 401,
        payload: { orderId, linkId, error: 'Invalid HMAC signature' },
      });
      throw new AppError('Invalid Cashfree webhook signature.', {
        statusCode: 401,
        code: 'CASHFREE_WEBHOOK_HMAC_INVALID',
      });
    }
  }

  await appendStoreLog(store.id, {
    logType: 'webhook',
    eventName: `cashfree/${eventType || 'event'}`,
    actorEmail: 'cashfree-webhook',
    statusCode: 200,
    payload: { orderId, linkId, eventType },
  });

  // Payment Link paid webhook
  if (eventType === 'PAYMENT_LINK_EVENT' && String(data.link_status || '').toUpperCase() === 'PAID') {
    const conv = await verifyCashfreePaymentLinkAndConvert({
      shop: store.shopify_domain || store.id,
      linkId,
      recoverId: tx?.abandoned_checkout_id || linkNotes.abandonedCheckoutId || '',
    });
    return { handled: true, eventType, ...conv };
  }

  // Checkout Order Paid webhook -> idempotent conversion if browser closed early!
  if (eventType === 'PAYMENT_SUCCESS_WEBHOOK' && orderId) {
    if (tx?.shopify_order_id && tx.status === 'PAID') {
      return { handled: true, eventType, alreadyConverted: true, orderNumber: tx.shopify_order_number };
    }
    const cfPaymentId = String(data.payment?.cf_payment_id || '');
    const payGroup = String(data.payment?.payment_group || 'upi').toLowerCase();
    const sessionId = tx?.session_id || orderTags.sessionId || '';

    const conv = await verifyCheckoutPaymentAndCreateOrder({
      shop: store.shopify_domain || store.id,
      sessionId,
      gateway: 'cashfree',
      gatewayOrderId: orderId,
      gatewayPaymentId: cfPaymentId,
      paymentMethod: payGroup,
    });
    return { handled: true, eventType, converted: true, order: conv.order };
  }

  // Payment Failed / User Dropped -> move session to ABANDONED immediately
  if ((eventType === 'PAYMENT_FAILED_WEBHOOK' || eventType === 'PAYMENT_USER_DROPPED_WEBHOOK') && orderId) {
    const failReason = String(
      data.payment?.payment_message || data.error_details?.error_description || eventType
    ).slice(0, 240);
    const nextTxStatus = eventType === 'PAYMENT_USER_DROPPED_WEBHOOK' ? 'USER_DROPPED' : 'FAILED';

    await upsertPaymentTransaction({
      store_id: store.id,
      session_id: tx?.session_id || orderTags.sessionId || null,
      gateway: 'cashfree',
      gateway_order_id: orderId,
      status: nextTxStatus,
      failure_reason: failReason,
      raw_webhook_payload: body,
      webhook_verified: Boolean(signature),
    });

    const targetSessionId = tx?.session_id || orderTags.sessionId || '';
    if (targetSessionId) {
      await safeUpdateCheckoutSession(
        targetSessionId,
        store.id,
        { status: 'ABANDONED', funnel_stage: 'payment' },
        { failure_reason: failReason }
      );
    }

    return { handled: true, eventType, status: 'ABANDONED', reason: failReason };
  }

  return { handled: true, eventType, ignored: true };
}
