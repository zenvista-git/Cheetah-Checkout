import { AppError } from '../middleware/errorHandler.js';
import { getShopifyClientForUser } from './shopifyClient.js';
import {
  appendStoreLog,
  ensureMerchantStore,
  getAllStoreModuleConfigs,
  upsertStoreModuleConfig,
} from './storeService.js';

export function buildEmptyRtoConfig() {
  return {
    awbSync: {
      lastFileName: '',
      syncedRows: 0,
      lastSyncedAt: '',
      lastSummary: null,
    },
    codAvailability: {
      collectionFilteringEnabled: false,
      collectionRuleMode: 'block',
      blockedCollections: [],
      pincodeFilteringEnabled: false,
      pincodeRuleMode: 'block',
      pincodeFileName: '',
      blockedPincodes: [],
      userFilteringEnabled: false,
      userRuleMode: 'block',
      blockedUsers: [],
    },
    partialCod: {
      enabled: false,
      minOrderValue: 999,
      percentage: 15,
      fixedAmount: 199,
      chargeMode: 'pct_excluding_cod',
    },
  };
}

export async function fetchShopifyRtoCollections(userId) {
  const client = await getShopifyClientForUser(userId);
  const data = await client.graphql(`
    query RtoCollections {
      collections(first: 50) {
        edges {
          node {
            id
            title
            productsCount { count }
          }
        }
      }
    }
  `);
  return (data?.collections?.edges || []).map(({ node: c }) => ({
    id: c.id,
    title: c.title,
    count: Number(c.productsCount?.count || 0),
  }));
}

export async function getRtoConfigForUser(user) {
  const store = await ensureMerchantStore(user);
  const def = buildEmptyRtoConfig();
  if (!store || store.missingSchema) {
    return { shopifyConnected: false, config: def, collections: [] };
  }

  const configs = await getAllStoreModuleConfigs(store.id);
  const saved = configs.rto_suite || {};
  const merged = {
    awbSync: { ...def.awbSync, ...(saved.awbSync || {}) },
    codAvailability: { ...def.codAvailability, ...(saved.codAvailability || {}) },
    partialCod: { ...def.partialCod, ...(saved.partialCod || {}) },
  };

  let collections = [];
  if (store.shopify_connected) {
    try {
      collections = await fetchShopifyRtoCollections(user.id);
    } catch (err) {
      console.warn('[rtoService] Collections fetch skipped:', err.message);
    }
  }

  return {
    shopifyConnected: Boolean(store.shopify_connected),
    config: merged,
    collections,
  };
}

export async function searchShopifyRtoCustomers(user, q = '') {
  const store = await ensureMerchantStore(user);
  if (!store?.shopify_connected) {
    return { shopifyConnected: false, protectedDataPending: false, customers: [] };
  }

  try {
    const client = await getShopifyClientForUser(user.id);
    const queryStr = String(q || '').trim() || null;
    const data = await client.graphql(
      `query SearchRtoCustomers($q: String) {
        customers(first: 15, query: $q) {
          edges {
            node {
              id
              firstName
              lastName
              email
              phone
              numberOfOrders
              amountSpent { amount currencyCode }
            }
          }
        }
      }`,
      { q: queryStr }
    );

    const customers = (data?.customers?.edges || []).map(({ node: c }) => ({
      id: c.id,
      name: [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email || 'Customer',
      email: c.email || '',
      phone: c.phone || '',
      ordersCount: Number(c.numberOfOrders || 0),
      amountSpent: Number(c.amountSpent?.amount || 0),
    }));

    return { shopifyConnected: true, protectedDataPending: false, customers };
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    const isPcd = msg.includes('not approved to access') || msg.includes('protected customer data');
    if (isPcd) {
      return { shopifyConnected: true, protectedDataPending: true, customers: [] };
    }
    throw err;
  }
}

export async function getAwbSampleCsvForUser(user) {
  const store = await ensureMerchantStore(user);
  const rows = [['order_number', 'awb_number', 'carrier']];

  if (store?.shopify_connected) {
    try {
      const client = await getShopifyClientForUser(user.id);
      const data = await client.graphql(`
        query SampleOrdersForAwb {
          orders(first: 3, sortKey: CREATED_AT, reverse: true) {
            edges { node { name } }
          }
        }
      `);
      const orderNames = (data?.orders?.edges || []).map((e) => e.node?.name).filter(Boolean);
      orderNames.forEach((name, idx) => {
        rows.push([name, `AWB100020${idx + 1}`, idx % 2 === 0 ? 'Delhivery' : 'BlueDart']);
      });
    } catch {
      // fall back to generic header + placeholder row if PCD disabled
    }
  }

  if (rows.length === 1) {
    rows.push(['#1001', 'AWB1000201', 'Delhivery']);
  }

  return rows.map((r) => r.join(',')).join('\n');
}

export async function saveRtoConfigForUser(user, nextConfig = {}) {
  const store = await ensureMerchantStore(user);
  if (!store?.id) throw new AppError('Store not found.', { statusCode: 404, code: 'STORE_NOT_FOUND' });

  const def = buildEmptyRtoConfig();
  const payload = {
    awbSync: { ...def.awbSync, ...(nextConfig.awbSync || {}) },
    codAvailability: { ...def.codAvailability, ...(nextConfig.codAvailability || {}) },
    partialCod: { ...def.partialCod, ...(nextConfig.partialCod || {}) },
  };

  await upsertStoreModuleConfig(store.id, 'rto_suite', payload);
  await appendStoreLog(store.id, {
    logType: 'activity',
    eventName: 'Updated RTO Shield & Partial COD rules',
    actorEmail: user.email,
  });

  return payload;
}

export async function syncAwbCsvToShopifyOrders(user, { fileName = 'awb.csv', csvText = '' }) {
  const store = await ensureMerchantStore(user);
  if (!store?.id) throw new AppError('Store not found.', { statusCode: 404, code: 'STORE_NOT_FOUND' });

  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new AppError('CSV file must include a header row and at least 1 AWB row.', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });
  }

  const parsedRows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols[0] && cols[1]) {
      parsedRows.push({
        orderName: cols[0].startsWith('#') ? cols[0] : `#${cols[0]}`,
        awbNumber: cols[1],
        carrier: cols[2] || 'Delhivery',
      });
    }
  }

  if (parsedRows.length === 0) {
    throw new AppError('No valid (order_number, awb_number) rows found in CSV.', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });
  }

  let createdFulfillments = 0;
  let updatedTracking = 0;
  let skipped = 0;
  const details = [];

  if (store.shopify_connected) {
    const client = await getShopifyClientForUser(user.id);
    for (const row of parsedRows.slice(0, 50)) {
      try {
        const orderRes = await client.graphql(
          `query FindOrderForAwb($q: String!) {
            orders(first: 1, query: $q) {
              edges {
                node {
                  id
                  name
                  fulfillmentOrders(first: 5) {
                    edges { node { id status } }
                  }
                  fulfillments(first: 5) {
                    id
                    status
                  }
                }
              }
            }
          }`,
          { q: `name:${row.orderName}` }
        );

        const orderNode = orderRes?.orders?.edges?.[0]?.node;
        if (!orderNode) {
          skipped += 1;
          details.push({ order: row.orderName, status: 'not_found' });
          continue;
        }

        const openFoIds = (orderNode.fulfillmentOrders?.edges || [])
          .map((e) => e.node)
          .filter((fo) => fo.status === 'OPEN' || fo.status === 'IN_PROGRESS')
          .map((fo) => fo.id);

        if (openFoIds.length > 0) {
          const mutRes = await client.graphql(
            `mutation SyncAwbTracking($fulfillment: FulfillmentV2Input!) {
              fulfillmentCreateV2(fulfillment: $fulfillment) {
                fulfillment { id }
                userErrors { message }
              }
            }`,
            {
              fulfillment: {
                lineItemsByFulfillmentOrder: openFoIds.map((fulfillmentOrderId) => ({
                  fulfillmentOrderId,
                })),
                trackingInfo: { company: row.carrier, number: row.awbNumber },
                notifyCustomer: false,
              },
            }
          );
          const errs = mutRes?.fulfillmentCreateV2?.userErrors || [];
          if (errs.length) {
            skipped += 1;
            details.push({ order: row.orderName, status: 'error', reason: errs[0].message });
          } else {
            createdFulfillments += 1;
            details.push({ order: row.orderName, status: 'fulfilled', awb: row.awbNumber });
          }
        } else if ((orderNode.fulfillments || []).length > 0) {
          const existingFulfillmentId = orderNode.fulfillments[0].id;
          const updRes = await client.graphql(
            `mutation UpdateAwbTracking($fulfillmentId: ID!, $trackingInfoInput: FulfillmentTrackingInput!) {
              fulfillmentTrackingInfoUpdateV2(
                fulfillmentId: $fulfillmentId,
                trackingInfoInput: $trackingInfoInput,
                notifyCustomer: false
              ) {
                fulfillment { id }
                userErrors { message }
              }
            }`,
            {
              fulfillmentId: existingFulfillmentId,
              trackingInfoInput: { company: row.carrier, number: row.awbNumber },
            }
          );
          const errs = updRes?.fulfillmentTrackingInfoUpdateV2?.userErrors || [];
          if (errs.length) {
            skipped += 1;
            details.push({ order: row.orderName, status: 'error', reason: errs[0].message });
          } else {
            updatedTracking += 1;
            details.push({ order: row.orderName, status: 'tracking_updated', awb: row.awbNumber });
          }
        } else {
          skipped += 1;
          details.push({ order: row.orderName, status: 'no_fulfillment_target' });
        }
      } catch (err) {
        skipped += 1;
        details.push({ order: row.orderName, status: 'error', reason: err.message });
      }
    }
  } else {
    skipped = parsedRows.length;
  }

  const nowLabel = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  const summary = {
    parsed: parsedRows.length,
    syncedOnShopify: createdFulfillments + updatedTracking,
    createdFulfillments,
    updatedTracking,
    skipped,
    details: details.slice(0, 20),
  };

  const current = await getRtoConfigForUser(user);
  const nextConfig = {
    ...current.config,
    awbSync: {
      lastFileName: fileName,
      syncedRows: summary.syncedOnShopify,
      lastSyncedAt: nowLabel,
      lastSummary: summary,
    },
  };

  await upsertStoreModuleConfig(store.id, 'rto_suite', nextConfig);
  await appendStoreLog(store.id, {
    logType: 'activity',
    eventName: `Synced AWB CSV (${fileName}: ${createdFulfillments} fulfilled, ${updatedTracking} updated, ${skipped} skipped)`,
    actorEmail: user.email,
  });

  return { config: nextConfig, summary };
}
