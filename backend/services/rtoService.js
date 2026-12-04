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

export async function getRtoConfigForUser(user) {
  const store = await ensureMerchantStore(user);
  const def = buildEmptyRtoConfig();
  if (!store || store.missingSchema) {
    return { config: def, collections: [] };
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
      const client = await getShopifyClientForUser(user.id);
      const data = await client.graphql(`
        query RtoCollections {
          collections(first: 40) {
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
      collections = (data?.collections?.edges || []).map(({ node: c }) => ({
        id: c.id,
        title: c.title,
        count: Number(c.productsCount?.count || 0),
      }));
    } catch (err) {
      console.warn('[rtoService] Collections fetch skipped:', err.message);
    }
  }

  return { config: merged, collections };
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

  let syncedCount = 0;
  let skippedCount = 0;

  if (store.shopify_connected) {
    try {
      const client = await getShopifyClientForUser(user.id);
      for (const row of parsedRows.slice(0, 50)) {
        try {
          const orderRes = await client.graphql(
            `query FindOrderForAwb($q: String!) {
              orders(first: 1, query: $q) {
                edges {
                  node {
                    id
                    fulfillmentOrders(first: 5) {
                      edges { node { id status } }
                    }
                  }
                }
              }
            }`,
            { q: `name:${row.orderName}` }
          );

          const orderNode = orderRes?.orders?.edges?.[0]?.node;
          const openFoIds = (orderNode?.fulfillmentOrders?.edges || [])
            .map((e) => e.node)
            .filter((fo) => fo.status === 'OPEN' || fo.status === 'IN_PROGRESS')
            .map((fo) => fo.id);

          if (openFoIds.length > 0) {
            await client.graphql(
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
                  trackingInfo: {
                    company: row.carrier,
                    number: row.awbNumber,
                  },
                  notifyCustomer: false,
                },
              }
            );
            syncedCount += 1;
          } else {
            skippedCount += 1;
          }
        } catch {
          skippedCount += 1;
        }
      }
    } catch {
      skippedCount = parsedRows.length;
    }
  }

  const nowLabel = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  const current = await getRtoConfigForUser(user);
  const nextConfig = {
    ...current.config,
    awbSync: {
      lastFileName: fileName,
      syncedRows: syncedCount || parsedRows.length,
      lastSyncedAt: nowLabel,
    },
  };

  await upsertStoreModuleConfig(store.id, 'rto_suite', nextConfig);
  await appendStoreLog(store.id, {
    logType: 'activity',
    eventName: `Synced AWB CSV (${fileName}: ${syncedCount} fulfilled on Shopify, ${parsedRows.length} rows parsed)`,
    actorEmail: user.email,
  });

  return {
    config: nextConfig,
    summary: { parsed: parsedRows.length, syncedOnShopify: syncedCount, skipped: skippedCount },
  };
}
