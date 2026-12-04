import { AppError } from '../middleware/errorHandler.js';
import { getShopifyClientForUser } from './shopifyClient.js';
import { appendStoreLog, ensureMerchantStore } from './storeService.js';

export const STORE_PRODUCT_CATALOG = [];

export function formatOrderTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso || '');
  return d.toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toOrderGid(orderKey) {
  const s = String(orderKey || '').trim();
  if (s.startsWith('gid://shopify/Order/')) return s;
  if (/^\d+$/.test(s)) return `gid://shopify/Order/${s}`;
  return null;
}

function extractNumericId(gid = '') {
  return String(gid || '').split('/').pop() || '';
}

function mapFinancialStatus(displayStatus = '') {
  const s = String(displayStatus || '').toUpperCase();
  if (s === 'PAID' || s === 'PARTIALLY_PAID' || s === 'AUTHORIZED') return 'Paid';
  if (s === 'REFUNDED' || s === 'PARTIALLY_REFUNDED') return 'Refunded';
  if (s === 'VOIDED') return 'Cancelled';
  return 'Pending';
}

function mapFulfillmentStatus(displayStatus = '') {
  const s = String(displayStatus || '').toUpperCase();
  if (s === 'FULFILLED' || s === 'PARTIALLY_FULFILLED') return 'Fulfilled';
  return 'Unfulfilled';
}

function inferPaymentMode(gatewayNames = [], financialStatus = '') {
  const joined = (gatewayNames || []).join(' ').toLowerCase();
  if (joined.includes('upi')) return 'UPI';
  if (joined.includes('netbank') || joined.includes('net_banking')) return 'NET BANKING';
  if (joined.includes('cod') || joined.includes('cash on delivery')) {
    return financialStatus === 'PARTIALLY_PAID' ? 'PARTIAL COD' : 'COD';
  }
  if (joined.includes('card') || joined.includes('razorpay') || joined.includes('cashfree') || joined.includes('shopify')) {
    return 'CARD';
  }
  return (gatewayNames[0] || 'SHOPIFY').toUpperCase();
}

export async function searchProductCatalog(user, q = '') {
  const store = await ensureMerchantStore(user);
  if (!store?.shopify_connected) {
    return [];
  }

  const client = await getShopifyClientForUser(user.id);
  const queryStr = String(q || '').trim();
  const data = await client.graphql(
    `query SearchCatalogProducts($q: String) {
      products(first: 25, query: $q) {
        edges {
          node {
            id
            title
            featuredImage { url }
            variants(first: 10) {
              edges {
                node {
                  id
                  title
                  sku
                  price
                  inventoryQuantity
                  image { url }
                }
              }
            }
          }
        }
      }
    }`,
    { q: queryStr || null }
  );

  const items = [];
  for (const pEdge of data?.products?.edges || []) {
    const p = pEdge.node;
    for (const vEdge of p.variants?.edges || []) {
      const v = vEdge.node;
      items.push({
        shopifyProductId: p.id,
        shopifyVariantId: v.id,
        sku: v.sku || extractNumericId(v.id),
        productTitle: p.title,
        variantTitle: v.title === 'Default Title' ? '' : v.title,
        imageUrl: v.image?.url || p.featuredImage?.url || '',
        unitPrice: Number(v.price || 0),
        available: Number(v.inventoryQuantity || 0),
      });
    }
  }
  return items;
}

export async function listOrders(user, filters = {}) {
  const store = await ensureMerchantStore(user);
  if (!store || store.missingSchema) {
    return { missingSchema: true, shopifyConnected: false, orders: [], pagination: { total: 0, page: 1, limit: 10, totalPages: 1 } };
  }

  const page = Math.max(1, Number(filters.page || 1));
  const limit = Math.max(1, Math.min(50, Number(filters.limit || 10)));

  if (!store.shopify_connected) {
    return {
      missingSchema: false,
      shopifyConnected: false,
      orders: [],
      pagination: { total: 0, page: 1, limit, totalPages: 1, hasPrev: false, hasNext: false },
    };
  }

  const client = await getShopifyClientForUser(user.id);
  const qParts = [];
  const search = String(filters.search || '').trim();
  const searchField = String(filters.searchField || 'all');

  if (search) {
    if (searchField === 'order_id') {
      qParts.push(`name:${search.startsWith('#') ? search : `#${search}`}`);
    } else if (searchField === 'email') {
      qParts.push(`email:${search}`);
    } else {
      qParts.push(search);
    }
  }

  if (filters.status && filters.status !== 'all') {
    const st = filters.status.toLowerCase();
    if (st === 'paid') qParts.push('financial_status:paid');
    else if (st === 'pending') qParts.push('financial_status:pending');
    else if (st === 'refunded') qParts.push('financial_status:refunded');
    else if (st === 'cancelled') qParts.push('status:cancelled');
  }

  if (filters.fulfillmentStatus && filters.fulfillmentStatus !== 'all') {
    const fs = filters.fulfillmentStatus.toLowerCase();
    if (fs === 'fulfilled') qParts.push('fulfillment_status:shipped');
    else if (fs === 'unfulfilled') qParts.push('fulfillment_status:unshipped');
  }

  if (filters.fromDate) qParts.push(`created_at:>=${filters.fromDate}`);
  if (filters.toDate) qParts.push(`created_at:<=${filters.toDate}T23:59:59Z`);

  const sortKey =
    filters.sortBy === 'amount' || filters.sortBy === 'rawAmount'
      ? 'TOTAL_PRICE'
      : 'CREATED_AT';
  const reverse = filters.sortDir !== 'asc';

  let data;
  try {
    data = await client.graphql(
      `query ListOrders($q: String, $sortKey: OrderSortKeys, $reverse: Boolean) {
        orders(first: 100, query: $q, sortKey: $sortKey, reverse: $reverse) {
          edges {
            node {
              id
              name
              createdAt
              displayFinancialStatus
              displayFulfillmentStatus
              paymentGatewayNames
              currentTotalPriceSet { shopMoney { amount currencyCode } }
              customer { firstName lastName email phone }
            }
          }
        }
      }`,
      {
        q: qParts.length ? qParts.join(' ') : null,
        sortKey,
        reverse,
      }
    );
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    if (msg.includes('not approved to access') || msg.includes('protected customer data')) {
      return {
        missingSchema: false,
        shopifyConnected: true,
        protectedDataPending: true,
        notice:
          'Shopify Protected Customer Data access is not enabled yet. In Shopify Partners/Dev Dashboard -> App -> API access -> Protected customer data access, select Level 1 & Level 2 data uses (instant on development stores).',
        orders: [],
        pagination: { total: 0, page: 1, limit, totalPages: 1, hasPrev: false, hasNext: false },
      };
    }
    throw err;
  }

  let mapped = (data?.orders?.edges || []).map(({ node: o }) => {
    const rawAmount = Number(o.currentTotalPriceSet?.shopMoney?.amount || 0);
    const customerName =
      [o.customer?.firstName, o.customer?.lastName].filter(Boolean).join(' ') || 'Guest Shopper';
    const paymentMode = inferPaymentMode(o.paymentGatewayNames || [], o.displayFinancialStatus);
    return {
      id: extractNumericId(o.id),
      shopifyOrderGid: o.id,
      orderNumber: o.name,
      customer: customerName,
      email: o.customer?.email || '',
      phone: o.customer?.phone || '',
      method: (o.paymentGatewayNames || [])[0] || paymentMode,
      paymentMode,
      amount: `₹${rawAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      rawAmount,
      status: mapFinancialStatus(o.displayFinancialStatus),
      fulfillmentStatus: mapFulfillmentStatus(o.displayFulfillmentStatus),
      latency: '—',
      date: formatOrderTime(o.createdAt),
      createdAtIso: o.createdAt,
    };
  });

  // Apply secondary local filters not natively indexed in Shopify search syntax
  if (filters.paymentMode && filters.paymentMode !== 'all') {
    const pm = filters.paymentMode.toLowerCase().trim();
    mapped = mapped.filter(
      (o) => o.paymentMode.toLowerCase() === pm || o.method.toLowerCase().includes(pm)
    );
  }

  if (search && searchField === 'phone') {
    const digits = search.replace(/\D/g, '');
    mapped = mapped.filter((o) => String(o.phone || '').replace(/\D/g, '').includes(digits || search));
  } else if (search && searchField === 'customer') {
    const qLower = search.toLowerCase();
    mapped = mapped.filter((o) => o.customer.toLowerCase().includes(qLower));
  }

  const minAmt = filters.minAmount !== '' && filters.minAmount !== undefined ? Number(filters.minAmount) : null;
  const maxAmt = filters.maxAmount !== '' && filters.maxAmount !== undefined ? Number(filters.maxAmount) : null;
  if (minAmt !== null && !Number.isNaN(minAmt)) {
    mapped = mapped.filter((o) => o.rawAmount >= minAmt);
  }
  if (maxAmt !== null && !Number.isNaN(maxAmt)) {
    mapped = mapped.filter((o) => o.rawAmount <= maxAmt);
  }

  const total = mapped.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;

  return {
    missingSchema: false,
    shopifyConnected: true,
    orders: mapped.slice(start, start + limit),
    pagination: {
      total,
      page: safePage,
      limit,
      totalPages,
      hasPrev: safePage > 1,
      hasNext: safePage < totalPages,
    },
  };
}

async function resolveShopifyOrderGid(client, orderKey) {
  const direct = toOrderGid(orderKey);
  if (direct) return direct;

  const cleanName = String(orderKey || '').trim().replace(/^#/, '');
  const lookup = await client.graphql(
    `query FindOrderByName($q: String!) {
      orders(first: 1, query: $q) {
        edges { node { id } }
      }
    }`,
    { q: `name:#${cleanName}` }
  );
  return lookup?.orders?.edges?.[0]?.node?.id || null;
}

export async function getOrderDetails(user, orderKey) {
  const store = await ensureMerchantStore(user);
  if (!store || store.missingSchema) {
    return { missingSchema: true, order: null };
  }
  if (!store.shopify_connected) {
    return { missingSchema: false, order: null };
  }

  const client = await getShopifyClientForUser(user.id);
  const orderGid = await resolveShopifyOrderGid(client, orderKey);
  if (!orderGid) {
    return { missingSchema: false, order: null };
  }

  const data = await client.graphql(
    `query GetOrderDetail($id: ID!) {
      order(id: $id) {
        id
        name
        createdAt
        note
        displayFinancialStatus
        displayFulfillmentStatus
        paymentGatewayNames
        subtotalPriceSet { shopMoney { amount } }
        totalShippingPriceSet { shopMoney { amount } }
        totalTaxSet { shopMoney { amount } }
        totalDiscountsSet { shopMoney { amount } }
        currentTotalPriceSet { shopMoney { amount } }
        totalReceivedSet { shopMoney { amount } }
        taxLines { title ratePercentage }
        shippingLines(first: 5) { edges { node { title originalPriceSet { shopMoney { amount } } } } }
        lineItems(first: 50) {
          edges {
            node {
              id
              title
              variantTitle
              sku
              quantity
              image { url }
              variant { id image { url } }
              originalUnitPriceSet { shopMoney { amount } }
              totalDiscountSet { shopMoney { amount } }
              discountedTotalSet { shopMoney { amount } }
              fulfillmentStatus
            }
          }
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
        billingAddress {
          name
          address1
          city
          province
          zip
        }
        customer {
          firstName
          lastName
          email
          phone
          numberOfOrders
        }
        customerJourneySummary {
          firstVisit {
            landingPage
            referrerUrl
            utmParameters { source medium campaign content }
          }
        }
        transactions(first: 10) {
          id
          kind
          status
          gateway
          formattedGateway
          amountSet { shopMoney { amount } }
          createdAt
        }
        events(first: 20, sortKey: CREATED_AT, reverse: true) {
          edges {
            node {
              id
              message
              createdAt
            }
          }
        }
      }
    }`,
    { id: orderGid }
  );

  const o = data?.order;
  if (!o) return { missingSchema: false, order: null };

  const items = (o.lineItems?.edges || []).map(({ node: li }) => {
    const unitPrice = Number(li.originalUnitPriceSet?.shopMoney?.amount || 0);
    const discountAmount = Number(li.totalDiscountSet?.shopMoney?.amount || 0);
    const lineTotal = Number(li.discountedTotalSet?.shopMoney?.amount || unitPrice * li.quantity);
    return {
      id: li.id,
      shopifyVariantId: li.variant?.id || '',
      sku: li.sku || '',
      productTitle: li.title,
      variantTitle: li.variantTitle === 'Default Title' ? '' : li.variantTitle || '',
      imageUrl: li.image?.url || li.variant?.image?.url || '',
      unitPrice,
      quantity: Number(li.quantity || 1),
      discountAmount,
      lineTotal,
      fulfillmentStatus: li.fulfillmentStatus === 'FULFILLED' ? 'Fulfilled' : 'Unfulfilled',
    };
  });

  const shippingLine = o.shippingLines?.edges?.[0]?.node;
  const taxLine = o.taxLines?.[0];
  const shipAddr = o.shippingAddress || {};
  const billAddr = o.billingAddress || {};
  const visit = o.customerJourneySummary?.firstVisit || {};
  const utm = visit.utmParameters || {};

  const timeline = (o.events?.edges || []).map(({ node: ev }) => ({
    id: ev.id,
    eventType: 'system',
    authorInitials: 'SH',
    authorName: 'Shopify',
    message: ev.message,
    time: formatOrderTime(ev.createdAt),
  }));

  if (o.note) {
    timeline.unshift({
      id: 'order-note',
      eventType: 'comment',
      authorInitials: 'NT',
      authorName: 'Merchant Note',
      message: o.note,
      time: formatOrderTime(o.createdAt),
    });
  }

  return {
    missingSchema: false,
    order: {
      id: extractNumericId(o.id),
      shopifyOrderGid: o.id,
      orderNumber: o.name,
      paymentStatus: mapFinancialStatus(o.displayFinancialStatus),
      fulfillmentStatus: mapFulfillmentStatus(o.displayFulfillmentStatus),
      createdAt: formatOrderTime(o.createdAt),
      prevOrderId: null,
      nextOrderId: null,
      items,
      summary: {
        itemCount: items.reduce((s, it) => s + Number(it.quantity || 0), 0),
        subtotal: Number(o.subtotalPriceSet?.shopMoney?.amount || 0),
        shippingMethod: shippingLine?.title || 'Standard',
        shippingFee: Number(o.totalShippingPriceSet?.shopMoney?.amount || 0),
        taxLabel: taxLine ? `${taxLine.title} ${taxLine.ratePercentage || 0}%` : 'GST',
        taxAmount: Number(o.totalTaxSet?.shopMoney?.amount || 0),
        discount: Number(o.totalDiscountsSet?.shopMoney?.amount || 0),
        total: Number(o.currentTotalPriceSet?.shopMoney?.amount || 0),
        paid: Number(o.totalReceivedSet?.shopMoney?.amount || 0),
      },
      timeline,
      customer: {
        name: [o.customer?.firstName, o.customer?.lastName].filter(Boolean).join(' ') || shipAddr.name || 'Guest Shopper',
        orderCount: Number(o.customer?.numberOfOrders || 1),
        email: o.customer?.email || '',
        phone: o.customer?.phone || '',
        shippingAddress: {
          fullName: shipAddr.name || '',
          line1: [shipAddr.address1, shipAddr.address2].filter(Boolean).join(', '),
          city: shipAddr.city || '',
          state: shipAddr.province || '',
          postalCode: shipAddr.zip || '',
          country: shipAddr.country || 'India',
        },
        billingSameAsShipping:
          !billAddr.address1 || billAddr.address1 === shipAddr.address1,
      },
      attribution: {
        landingPage: visit.landingPage || '',
        origReferer: visit.referrerUrl || '',
        utmMedium: utm.medium || '',
        utmContent: utm.content || '',
        utmCampaign: utm.campaign || '',
        utmSource: utm.source || '',
      },
      transactions: (o.transactions || []).map((tx) => ({
        id: extractNumericId(tx.id),
        status: tx.status || 'SUCCESS',
        amount: Number(tx.amountSet?.shopMoney?.amount || 0),
        method: tx.kind || 'SALE',
        gateway: tx.formattedGateway || tx.gateway || 'Shopify',
        paidAt: formatOrderTime(tx.createdAt),
      })),
    },
  };
}

export function buildFallbackOrderDetails() {
  return null;
}

export async function addTimelineComment(user, orderKey, message) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) {
    throw new AppError('Comment message is required.', { statusCode: 400, code: 'VALIDATION_ERROR' });
  }

  const client = await getShopifyClientForUser(user.id);
  const orderGid = await resolveShopifyOrderGid(client, orderKey);
  if (!orderGid) {
    throw new AppError('Shopify order not found.', { statusCode: 404, code: 'ORDER_NOT_FOUND' });
  }

  const existing = await client.graphql(
    `query ReadNote($id: ID!) { order(id: $id) { note } }`,
    { id: orderGid }
  );
  const prevNote = existing?.order?.note ? `${existing.order.note}\n` : '';
  const stamped = `[${user?.name || user?.email || 'Admin'}]: ${cleanMsg}`;

  const res = await client.graphql(
    `mutation UpdateOrderNote($input: OrderInput!) {
      orderUpdate(input: $input) {
        order { id note }
        userErrors { field message }
      }
    }`,
    {
      input: {
        id: orderGid,
        note: `${prevNote}${stamped}`,
      },
    }
  );

  const userErrors = res?.orderUpdate?.userErrors || [];
  if (userErrors.length) {
    throw new AppError(userErrors[0].message, { statusCode: 400, code: 'SHOPIFY_ORDER_UPDATE_ERROR' });
  }

  return {
    id: `cmt-${Date.now()}`,
    eventType: 'comment',
    authorInitials: (user?.name || 'AD').slice(0, 2).toUpperCase(),
    authorName: user?.name || user?.email || 'Merchant Admin',
    message: cleanMsg,
    time: formatOrderTime(new Date().toISOString()),
  };
}

async function applyShopifyFulfillment(client, orderGid) {
  const foRes = await client.graphql(
    `query OpenFulfillments($id: ID!) {
      order(id: $id) {
        fulfillmentOrders(first: 10) {
          edges {
            node { id status }
          }
        }
      }
    }`,
    { id: orderGid }
  );

  const openIds = (foRes?.order?.fulfillmentOrders?.edges || [])
    .map((e) => e.node)
    .filter((fo) => fo.status === 'OPEN' || fo.status === 'IN_PROGRESS')
    .map((fo) => fo.id);

  if (openIds.length === 0) {
    throw new AppError('No open fulfillment orders found to fulfill on Shopify.', {
      statusCode: 400,
      code: 'NO_OPEN_FULFILLMENT_ORDER',
    });
  }

  const res = await client.graphql(
    `mutation FulfillOrder($fulfillment: FulfillmentV2Input!) {
      fulfillmentCreateV2(fulfillment: $fulfillment) {
        fulfillment { id status }
        userErrors { field message }
      }
    }`,
    {
      fulfillment: {
        lineItemsByFulfillmentOrder: openIds.map((fulfillmentOrderId) => ({
          fulfillmentOrderId,
        })),
        notifyCustomer: false,
      },
    }
  );

  const errs = res?.fulfillmentCreateV2?.userErrors || [];
  if (errs.length) {
    throw new AppError(errs[0].message, { statusCode: 400, code: 'SHOPIFY_FULFILLMENT_ERROR' });
  }
}

async function applyShopifyOrderEdit(client, orderGid, payload) {
  const beginRes = await client.graphql(
    `mutation BeginEdit($id: ID!) {
      orderEditBegin(id: $id) {
        calculatedOrder {
          id
          lineItems(first: 50) {
            edges {
              node {
                id
                quantity
                variant { id }
                title
              }
            }
          }
        }
        userErrors { field message }
      }
    }`,
    { id: orderGid }
  );

  const beginErrs = beginRes?.orderEditBegin?.userErrors || [];
  if (beginErrs.length) {
    throw new AppError(beginErrs[0].message, { statusCode: 400, code: 'SHOPIFY_ORDER_EDIT_BEGIN_ERROR' });
  }

  const calcOrder = beginRes?.orderEditBegin?.calculatedOrder;
  if (!calcOrder?.id) {
    throw new AppError('Could not initiate Shopify order edit session.', {
      statusCode: 500,
      code: 'SHOPIFY_ORDER_EDIT_ERROR',
    });
  }

  const existingCalcItems = (calcOrder.lineItems?.edges || []).map((e) => e.node);
  const nextItems = Array.isArray(payload.items) ? payload.items : [];

  // Map existing items by variant ID or title to compute qty updates / removals / additions
  for (const calcItem of existingCalcItems) {
    const match = nextItems.find(
      (n) =>
        (n.shopifyVariantId && calcItem.variant?.id === n.shopifyVariantId) ||
        (n.productTitle && calcItem.title === n.productTitle)
    );
    const desiredQty = match ? Math.max(0, Number(match.quantity || 1)) : 0;
    if (desiredQty !== Number(calcItem.quantity || 0)) {
      const qtyRes = await client.graphql(
        `mutation SetQty($id: ID!, $lineItemId: ID!, $quantity: Int!) {
          orderEditSetQuantity(id: $id, lineItemId: $lineItemId, quantity: $quantity) {
            userErrors { field message }
          }
        }`,
        { id: calcOrder.id, lineItemId: calcItem.id, quantity: desiredQty }
      );
      const qErr = qtyRes?.orderEditSetQuantity?.userErrors || [];
      if (qErr.length) {
        throw new AppError(qErr[0].message, { statusCode: 400, code: 'SHOPIFY_ORDER_EDIT_QTY_ERROR' });
      }
    }
  }

  for (const item of nextItems) {
    const alreadyExists = existingCalcItems.some(
      (c) =>
        (item.shopifyVariantId && c.variant?.id === item.shopifyVariantId) ||
        (item.productTitle && c.title === item.productTitle)
    );
    if (!alreadyExists && item.shopifyVariantId) {
      const addRes = await client.graphql(
        `mutation AddVariant($id: ID!, $variantId: ID!, $quantity: Int!) {
          orderEditAddVariant(id: $id, variantId: $variantId, quantity: $quantity) {
            userErrors { field message }
          }
        }`,
        {
          id: calcOrder.id,
          variantId: item.shopifyVariantId,
          quantity: Math.max(1, Number(item.quantity || 1)),
        }
      );
      const aErr = addRes?.orderEditAddVariant?.userErrors || [];
      if (aErr.length) {
        throw new AppError(aErr[0].message, { statusCode: 400, code: 'SHOPIFY_ORDER_EDIT_ADD_ERROR' });
      }
    }
  }

  const commitRes = await client.graphql(
    `mutation CommitEdit($id: ID!, $notifyCustomer: Boolean, $staffNote: String) {
      orderEditCommit(id: $id, notifyCustomer: $notifyCustomer, staffNote: $staffNote) {
        order { id }
        userErrors { field message }
      }
    }`,
    {
      id: calcOrder.id,
      notifyCustomer: Boolean(payload.sendInvoice),
      staffNote: payload.reason ? String(payload.reason) : 'Edited via CheetahCheckout',
    }
  );

  const commitErrs = commitRes?.orderEditCommit?.userErrors || [];
  if (commitErrs.length) {
    throw new AppError(commitErrs[0].message, { statusCode: 400, code: 'SHOPIFY_ORDER_EDIT_COMMIT_ERROR' });
  }
}

export async function updateOrderStatus(user, orderKey, payload = {}) {
  const client = await getShopifyClientForUser(user.id);
  const orderGid = await resolveShopifyOrderGid(client, orderKey);
  if (!orderGid) {
    throw new AppError('Shopify order not found.', { statusCode: 404, code: 'ORDER_NOT_FOUND' });
  }

  if (payload.fulfillmentStatus === 'Fulfilled') {
    await applyShopifyFulfillment(client, orderGid);
  }

  if (Array.isArray(payload.items) && payload.items.length > 0) {
    await applyShopifyOrderEdit(client, orderGid, payload);
  }

  await appendStoreLog(client.store.id, {
    logType: 'activity',
    eventName: `Updated Shopify order ${orderKey}`,
    actorEmail: user.email,
  });

  return { success: true };
}

export async function createOrder() {
  throw new AppError('Direct order creation moves into 1-Click Checkout in Phase 4.', {
    statusCode: 501,
    code: 'PHASE_4_PENDING',
  });
}
