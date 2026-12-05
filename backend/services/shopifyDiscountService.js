import { AppError } from '../middleware/errorHandler.js';
import { getShopifyClientForUser } from './shopifyClient.js';
import {
  appendStoreLog,
  ensureMerchantStore,
  getAllStoreModuleConfigs,
  upsertStoreModuleConfig,
} from './storeService.js';

function mapDiscountNodeToUi(node, override = {}, orderMetricsMap = {}) {
  const d = node?.discount || {};
  const typename = d.__typename || '';
  const isAuto = typename.includes('Automatic');
  const isFreeShipping = typename.includes('FreeShipping');
  const code = isAuto
    ? String(d.title || 'AUTO').toUpperCase().replace(/\s+/g, '')
    : d.codes?.nodes?.[0]?.code || d.title || 'COUPON';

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

  const minReq = d.minimumRequirement || {};
  let minRequirementType = 'none';
  let minRequirementValue = '';
  if (minReq.__typename === 'DiscountMinimumSubtotal') {
    minRequirementType = 'amount';
    minRequirementValue = Number(minReq.greaterThanOrEqualToSubtotal?.amount || 0);
  } else if (minReq.__typename === 'DiscountMinimumQuantity') {
    minRequirementType = 'qty';
    minRequirementValue = Number(minReq.greaterThanOrEqualToQuantity || 0);
  }

  const orderStats = orderMetricsMap[code.toUpperCase()] || {};
  const ordersCount = Math.max(Number(d.asyncUsageCount || 0), Number(orderStats.orders || 0));
  const grossSales = Number(orderStats.grossSales || d.totalSales?.amount || 0);
  const netSales = Number(orderStats.netSales || d.totalSales?.amount || 0);
  const discountAmount = Number(orderStats.discountAmount || 0);
  const discountLabel = isFreeShipping
    ? 'Free Shipping'
    : isPct
    ? `${discountValue}% OFF`
    : `₹${discountValue.toLocaleString('en-IN')} OFF`;

  return {
    id: node.id,
    shopifyDiscountId: node.id,
    code,
    title: d.title || code,
    source: override.source || 'Shopify',
    visibleInCheckout:
      override.visibleInCheckout !== undefined ? Boolean(override.visibleInCheckout) : false,
    active: String(d.status || '').toUpperCase() === 'ACTIVE',
    applyMode: isAuto ? 'automatic' : 'code',
    targetType: override.targetType || 'order',
    selectedProducts: Array.isArray(override.selectedProducts) ? override.selectedProducts : [],
    discountType,
    discountValue,
    discountLabel,
    hasMaxCap: Boolean(override.hasMaxCap),
    maxCapAmount: override.maxCapAmount || '',
    minRequirementType,
    minRequirementValue,
    eligibility: override.eligibility || 'all',
    paymentRestriction: override.paymentRestriction || 'all',
    hasTotalUsageLimit: Boolean(d.usageLimit),
    totalUsageLimit: d.usageLimit || '',
    onePerCustomer: Boolean(d.appliesOncePerCustomer),
    startDate: d.startsAt || '',
    hasEndDate: Boolean(d.endsAt),
    endDate: d.endsAt || '',
    orders: ordersCount,
    grossSales,
    discountAmount,
    netSales,
    createdAtIso: d.startsAt || new Date().toISOString(),
  };
}

export async function listShopifyCoupons(user, filters = {}) {
  const store = await ensureMerchantStore(user);
  const limit = Math.max(1, Math.min(100, Number(filters.limit || 10)));
  const page = Math.max(1, Number(filters.page || 1));

  if (!store?.shopify_connected) {
    return {
      shopifyConnected: false,
      coupons: [],
      pagination: { page: 1, limit, total: 0, totalPages: 1, hasPrev: false, hasNext: false },
    };
  }

  const [client, configs] = await Promise.all([
    getShopifyClientForUser(user.id),
    getAllStoreModuleConfigs(store.id),
  ]);
  const overrides = configs.coupon_overrides || {};

  const [data, ordersData] = await Promise.all([
    client.graphql(`
      query ListDiscountNodes {
        discountNodes(first: 100, sortKey: CREATED_AT, reverse: true) {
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
                  asyncUsageCount
                  usageLimit
                  appliesOncePerCustomer
                  totalSales { amount }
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
                  asyncUsageCount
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
                ... on DiscountAutomaticBxgy {
                  title
                  status
                  startsAt
                  endsAt
                  asyncUsageCount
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
                  asyncUsageCount
                  usageLimit
                  appliesOncePerCustomer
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
                ... on DiscountCodeFreeShipping {
                  title
                  status
                  startsAt
                  endsAt
                  asyncUsageCount
                  usageLimit
                  appliesOncePerCustomer
                  codes(first: 1) { nodes { code } }
                }
              }
            }
          }
        }
      }
    `),
    client
      .graphql(`
        query ListCouponOrdersStats {
          orders(first: 100, sortKey: CREATED_AT, reverse: true) {
            edges {
              node {
                discountCodes
                subtotalPriceSet { shopMoney { amount } }
                totalDiscountsSet { shopMoney { amount } }
                totalPriceSet { shopMoney { amount } }
              }
            }
          }
        }
      `)
      .catch(() => null),
  ]);

  const orderMetricsMap = {};
  for (const { node: o } of ordersData?.orders?.edges || []) {
    const codes = Array.isArray(o?.discountCodes) ? o.discountCodes : [];
    const net = Number(o?.totalPriceSet?.shopMoney?.amount || 0);
    const disc = Number(o?.totalDiscountsSet?.shopMoney?.amount || 0);
    const gross = Number(o?.subtotalPriceSet?.shopMoney?.amount || net + disc);
    for (const rawCode of codes) {
      const k = String(rawCode || '').trim().toUpperCase();
      if (!k) continue;
      if (!orderMetricsMap[k]) orderMetricsMap[k] = { orders: 0, grossSales: 0, discountAmount: 0, netSales: 0 };
      orderMetricsMap[k].orders += 1;
      orderMetricsMap[k].grossSales += gross;
      orderMetricsMap[k].discountAmount += disc;
      orderMetricsMap[k].netSales += net;
    }
  }

  const mapped = (data?.discountNodes?.edges || []).map(({ node }) =>
    mapDiscountNodeToUi(node, overrides[node.id] || {}, orderMetricsMap)
  );

  const q = String(filters.search || '').trim().toLowerCase();
  const statusTab = filters.statusTab || 'all';
  const discountType = filters.discountType || 'all';
  const source = filters.source || 'all';
  const fromMs = filters.fromDate ? new Date(`${filters.fromDate}T00:00:00`).getTime() : null;
  const toMs = filters.toDate ? new Date(`${filters.toDate}T23:59:59.999`).getTime() : null;

  const filtered = mapped.filter((c) => {
    if (statusTab === 'active' && !c.active) return false;
    if (statusTab === 'inactive' && c.active) return false;
    if (statusTab === 'visible' && !c.visibleInCheckout) return false;
    if (discountType !== 'all' && c.discountType !== discountType) return false;
    if (source !== 'all' && c.source.toLowerCase() !== source.toLowerCase()) return false;
    if (q && !c.code.toLowerCase().includes(q) && !c.title.toLowerCase().includes(q)) return false;
    const ms = new Date(c.createdAtIso).getTime();
    if (fromMs !== null && !Number.isNaN(fromMs) && !Number.isNaN(ms) && ms < fromMs) return false;
    if (toMs !== null && !Number.isNaN(toMs) && !Number.isNaN(ms) && ms > toMs) return false;
    return true;
  });

  const dir = filters.sortDir === 'asc' ? 1 : -1;
  const sortBy = filters.sortBy || 'created_at';
  filtered.sort((a, b) => {
    if (sortBy === 'code') return a.code.localeCompare(b.code) * dir;
    if (sortBy === 'orders') return (Number(a.orders) - Number(b.orders)) * dir;
    if (sortBy === 'netSales') return (Number(a.netSales) - Number(b.netSales)) * dir;
    return (new Date(a.createdAtIso).getTime() - new Date(b.createdAtIso).getTime()) * dir;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;

  return {
    shopifyConnected: true,
    coupons: filtered.slice(start, start + limit),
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

export async function saveShopifyCoupon(user, payload = {}) {
  const client = await getShopifyClientForUser(user.id);
  const code = String(payload.code || '').trim().toUpperCase();
  if (!code) {
    throw new AppError('Discount code is required.', { statusCode: 400, code: 'VALIDATION_ERROR' });
  }

  const isPercentage = payload.discountType !== 'fixed';
  const rawVal = Number(payload.discountValue || 0);
  if (rawVal <= 0) {
    throw new AppError('Discount value must be greater than 0.', { statusCode: 400, code: 'VALIDATION_ERROR' });
  }

  const startsAt = payload.startDate ? new Date(payload.startDate).toISOString() : new Date().toISOString();
  const endsAt = payload.hasEndDate && payload.endDate ? new Date(payload.endDate).toISOString() : null;

  let minimumRequirement;
  if (payload.minRequirementType === 'amount' && Number(payload.minRequirementValue) > 0) {
    minimumRequirement = { subtotal: { greaterThanOrEqualToSubtotal: Number(payload.minRequirementValue) } };
  } else if (payload.minRequirementType === 'qty' && Number(payload.minRequirementValue) > 0) {
    minimumRequirement = { quantity: { greaterThanOrEqualToQuantity: Number(payload.minRequirementValue) } };
  }

  const customerGets = {
    value: isPercentage
      ? { percentage: Math.min(1, Math.max(0.01, rawVal / 100)) }
      : { discountAmount: { amount: rawVal, appliesOnEachItem: false } },
    items: { all: true },
  };

  let discountNodeId = payload.id || '';

  if (discountNodeId && discountNodeId.startsWith('gid://shopify/DiscountCodeNode/')) {
    const res = await client.graphql(
      `mutation UpdateBasicCode($id: ID!, $basicCodeDiscount: DiscountCodeBasicInput!) {
        discountCodeBasicUpdate(id: $id, basicCodeDiscount: $basicCodeDiscount) {
          codeDiscountNode { id }
          userErrors { field message }
        }
      }`,
      {
        id: discountNodeId,
        basicCodeDiscount: {
          title: code,
          code,
          startsAt,
          ...(endsAt ? { endsAt } : { endsAt: null }),
          customerGets,
          ...(minimumRequirement ? { minimumRequirement } : {}),
          appliesOncePerCustomer: Boolean(payload.onePerCustomer),
          ...(payload.hasTotalUsageLimit && Number(payload.totalUsageLimit) > 0
            ? { usageLimit: Number(payload.totalUsageLimit) }
            : {}),
        },
      }
    );
    const errs = res?.discountCodeBasicUpdate?.userErrors || [];
    if (errs.length) throw new AppError(errs[0].message, { statusCode: 400, code: 'SHOPIFY_DISCOUNT_ERROR' });
  } else if (discountNodeId && discountNodeId.startsWith('gid://shopify/DiscountAutomaticNode/')) {
    const res = await client.graphql(
      `mutation UpdateAutoDiscount($id: ID!, $automaticBasicDiscount: DiscountAutomaticBasicInput!) {
        discountAutomaticBasicUpdate(id: $id, automaticBasicDiscount: $automaticBasicDiscount) {
          automaticDiscountNode { id }
          userErrors { field message }
        }
      }`,
      {
        id: discountNodeId,
        automaticBasicDiscount: {
          title: code,
          startsAt,
          ...(endsAt ? { endsAt } : { endsAt: null }),
          customerGets,
          ...(minimumRequirement ? { minimumRequirement } : {}),
        },
      }
    );
    const errs = res?.discountAutomaticBasicUpdate?.userErrors || [];
    if (errs.length) throw new AppError(errs[0].message, { statusCode: 400, code: 'SHOPIFY_DISCOUNT_ERROR' });
  } else if (payload.applyMode === 'automatic') {
    const res = await client.graphql(
      `mutation CreateAutoDiscount($automaticBasicDiscount: DiscountAutomaticBasicInput!) {
        discountAutomaticBasicCreate(automaticBasicDiscount: $automaticBasicDiscount) {
          automaticDiscountNode { id }
          userErrors { field message }
        }
      }`,
      {
        automaticBasicDiscount: {
          title: code,
          startsAt,
          ...(endsAt ? { endsAt } : {}),
          customerGets,
          ...(minimumRequirement ? { minimumRequirement } : {}),
        },
      }
    );
    const errs = res?.discountAutomaticBasicCreate?.userErrors || [];
    if (errs.length) throw new AppError(errs[0].message, { statusCode: 400, code: 'SHOPIFY_DISCOUNT_ERROR' });
    discountNodeId = res?.discountAutomaticBasicCreate?.automaticDiscountNode?.id || '';
  } else {
    const res = await client.graphql(
      `mutation CreateBasicCode($basicCodeDiscount: DiscountCodeBasicInput!) {
        discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
          codeDiscountNode { id }
          userErrors { field message }
        }
      }`,
      {
        basicCodeDiscount: {
          title: code,
          code,
          startsAt,
          ...(endsAt ? { endsAt } : {}),
          customerSelection: { all: true },
          customerGets,
          ...(minimumRequirement ? { minimumRequirement } : {}),
          appliesOncePerCustomer: Boolean(payload.onePerCustomer),
          ...(payload.hasTotalUsageLimit && Number(payload.totalUsageLimit) > 0
            ? { usageLimit: Number(payload.totalUsageLimit) }
            : {}),
        },
      }
    );
    const errs = res?.discountCodeBasicCreate?.userErrors || [];
    if (errs.length) throw new AppError(errs[0].message, { statusCode: 400, code: 'SHOPIFY_DISCOUNT_ERROR' });
    discountNodeId = res?.discountCodeBasicCreate?.codeDiscountNode?.id || '';
  }

  // Persist CheetahCheckout-specific rules in store_module_configs
  if (discountNodeId) {
    const configs = await getAllStoreModuleConfigs(client.store.id);
    const current = configs.coupon_overrides || {};
    current[discountNodeId] = {
      source: 'Cheetah',
      visibleInCheckout: Boolean(payload.visibleInCheckout),
      hasMaxCap: Boolean(payload.hasMaxCap),
      maxCapAmount: payload.maxCapAmount || '',
      eligibility: payload.eligibility || 'all',
      paymentRestriction: payload.paymentRestriction || 'all',
      targetType: payload.targetType || 'order',
      selectedProducts: payload.selectedProducts || [],
    };
    await upsertStoreModuleConfig(client.store.id, 'coupon_overrides', current);
  }

  await appendStoreLog(client.store.id, {
    logType: 'activity',
    eventName: `Saved Shopify discount ${code}`,
    actorEmail: user.email,
  });

  return { success: true, id: discountNodeId };
}

export async function toggleShopifyCouponField(user, couponId, field) {
  if (field === 'visibleInCheckout') {
    const store = await ensureMerchantStore(user);
    if (!store?.id) throw new AppError('Store not found.', { statusCode: 404, code: 'STORE_NOT_FOUND' });
    const configs = await getAllStoreModuleConfigs(store.id);
    const current = configs.coupon_overrides || {};
    const prev = current[couponId] || {};
    current[couponId] = { ...prev, visibleInCheckout: !prev.visibleInCheckout };
    await upsertStoreModuleConfig(store.id, 'coupon_overrides', current);
    return { success: true, visibleInCheckout: current[couponId].visibleInCheckout };
  }

  const client = await getShopifyClientForUser(user.id);

  // Toggle active status on Shopify
  const check = await client.graphql(
    `query CheckDiscount($id: ID!) {
      discountNode(id: $id) {
        id
        discount {
          __typename
          ... on DiscountCodeBasic { status }
          ... on DiscountCodeFreeShipping { status }
          ... on DiscountAutomaticBasic { status }
          ... on DiscountAutomaticBxgy { status }
          ... on DiscountCodeBxgy { status }
        }
      }
    }`,
    { id: couponId }
  );

  const disc = check?.discountNode?.discount;
  if (!disc) throw new AppError('Discount not found on Shopify.', { statusCode: 404, code: 'NOT_FOUND' });
  const currentlyActive = String(disc.status || '').toUpperCase() === 'ACTIVE';
  const isAuto = String(disc.__typename || '').includes('Automatic');

  if (isAuto) {
    const mut = currentlyActive ? 'discountAutomaticDeactivate' : 'discountAutomaticActivate';
    const res = await client.graphql(
      `mutation ToggleAuto($id: ID!) {
        ${mut}(id: $id) { userErrors { field message } }
      }`,
      { id: couponId }
    );
    const errs = res?.[mut]?.userErrors || [];
    if (errs.length) throw new AppError(errs[0].message, { statusCode: 400, code: 'SHOPIFY_DISCOUNT_ERROR' });
  } else {
    const mut = currentlyActive ? 'discountCodeDeactivate' : 'discountCodeActivate';
    const res = await client.graphql(
      `mutation ToggleCode($id: ID!) {
        ${mut}(id: $id) { userErrors { field message } }
      }`,
      { id: couponId }
    );
    const errs = res?.[mut]?.userErrors || [];
    if (errs.length) throw new AppError(errs[0].message, { statusCode: 400, code: 'SHOPIFY_DISCOUNT_ERROR' });
  }

  return { success: true, active: !currentlyActive };
}

export async function deleteShopifyCoupon(user, couponId) {
  const client = await getShopifyClientForUser(user.id);
  const isAuto = String(couponId).includes('Automatic');
  const mut = isAuto ? 'discountAutomaticDelete' : 'discountCodeDelete';

  const res = await client.graphql(
    `mutation DeleteDiscount($id: ID!) {
      ${mut}(id: $id) { userErrors { field message } }
    }`,
    { id: couponId }
  );
  const errs = res?.[mut]?.userErrors || [];
  if (errs.length) throw new AppError(errs[0].message, { statusCode: 400, code: 'SHOPIFY_DISCOUNT_ERROR' });

  const configs = await getAllStoreModuleConfigs(client.store.id);
  const overrides = configs.coupon_overrides || {};
  if (overrides[couponId]) {
    delete overrides[couponId];
    await upsertStoreModuleConfig(client.store.id, 'coupon_overrides', overrides);
  }
  return { success: true };
}

export async function bulkUpdateShopifyCoupons(user, ids = [], action) {
  const client = await getShopifyClientForUser(user.id);
  for (const id of ids) {
    if (action === 'delete') {
      await deleteShopifyCoupon(user, id);
    } else if (action === 'activate' || action === 'deactivate') {
      const isAuto = String(id).includes('Automatic');
      const mut =
        action === 'activate'
          ? isAuto
            ? 'discountAutomaticActivate'
            : 'discountCodeActivate'
          : isAuto
          ? 'discountAutomaticDeactivate'
          : 'discountCodeDeactivate';
      await client.graphql(
        `mutation BulkToggle($id: ID!) { ${mut}(id: $id) { userErrors { message } } }`,
        { id }
      );
    }
  }
  return { success: true };
}
