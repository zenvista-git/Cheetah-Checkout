import { AppError } from '../middleware/errorHandler.js';
import { getShopifyClientForUser } from './shopifyClient.js';
import {
  ensureMerchantStore,
  getAllStoreModuleConfigs,
  upsertStoreModuleConfig,
} from './storeService.js';

function mapShopifyProduct(p, { disabledIds = new Set(), removedVars = new Set() } = {}) {
  const variants = (p.variants?.edges || [])
    .map((e) => e.node)
    .filter((v) => !removedVars.has(v.id))
    .map((v) => ({
      id: v.id,
      title: v.title === 'Default Title' ? 'Default Variant' : v.title,
      available: Number(v.inventoryQuantity || 0),
      price: Number(v.price || 0),
      imageUrl: v.image?.url || p.featuredImage?.url || '',
    }));

  return {
    id: p.id,
    title: p.title,
    imageUrl: p.featuredImage?.url || variants[0]?.imageUrl || '',
    status: disabledIds.has(p.id) ? 'Inactive' : 'Active',
    totalVariants: Number(p.totalVariants || variants.length),
    variants,
  };
}

function mapShopifyCollection(c) {
  return {
    id: c.id,
    title: c.title,
    totalProducts: Number(c.productsCount?.count || 0),
    imageUrl: c.image?.url || '',
  };
}

async function fetchStoreCatalogFromShopify(userId, q = '') {
  const client = await getShopifyClientForUser(userId);
  const queryStr = String(q || '').trim() || null;

  const [prodData, colData] = await Promise.all([
    client.graphql(
      `query UpsellProductsCatalog($q: String) {
        products(first: 40, query: $q) {
          edges {
            node {
              id
              title
              totalVariants
              featuredImage { url }
              variants(first: 20) {
                edges {
                  node {
                    id
                    title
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
      { q: queryStr }
    ),
    client.graphql(
      `query UpsellCollectionsCatalog($q: String) {
        collections(first: 30, query: $q) {
          edges {
            node {
              id
              title
              productsCount { count }
              image { url }
            }
          }
        }
      }`,
      { q: queryStr }
    ),
  ]);

  return {
    products: (prodData?.products?.edges || []).map((e) => mapShopifyProduct(e.node)),
    collections: (colData?.collections?.edges || []).map((e) => mapShopifyCollection(e.node)),
  };
}

export async function getUpsellCatalog(user, q = '') {
  const store = await ensureMerchantStore(user);
  if (!store?.shopify_connected) {
    return { shopifyConnected: false, products: [], collections: [] };
  }
  const catalog = await fetchStoreCatalogFromShopify(user.id, q);
  return { shopifyConnected: true, ...catalog };
}

export async function getConfiguredUpsellProducts(user) {
  const store = await ensureMerchantStore(user);
  if (!store?.shopify_connected) {
    return { shopifyConnected: false, products: [] };
  }

  const [configs, catalog] = await Promise.all([
    getAllStoreModuleConfigs(store.id),
    fetchStoreCatalogFromShopify(user.id),
  ]);

  const rules = configs.upsell_rules || {};
  const selectedIds = Array.isArray(rules.productIds) ? rules.productIds : [];
  const disabledSet = new Set(rules.disabledProductIds || []);
  const removedVarsMap = rules.removedVariantIdsByProduct || {};

  const byId = new Map(catalog.products.map((p) => [p.id, p]));
  const result = [];
  for (const id of selectedIds) {
    const prod = byId.get(id);
    if (!prod) continue;
    const removedVars = new Set(removedVarsMap[id] || []);
    result.push({
      ...prod,
      status: disabledSet.has(id) ? 'Inactive' : 'Active',
      variants: prod.variants.filter((v) => !removedVars.has(v.id)),
    });
  }

  return { shopifyConnected: true, products: result };
}

export async function getConfiguredUpsellCollections(user) {
  const store = await ensureMerchantStore(user);
  if (!store?.shopify_connected) {
    return { shopifyConnected: false, collections: [] };
  }

  const [configs, catalog] = await Promise.all([
    getAllStoreModuleConfigs(store.id),
    fetchStoreCatalogFromShopify(user.id),
  ]);

  const rules = configs.upsell_rules || {};
  const selectedIds = Array.isArray(rules.collectionIds) ? rules.collectionIds : [];
  const byId = new Map(catalog.collections.map((c) => [c.id, c]));

  const collections = selectedIds.map((id) => byId.get(id)).filter(Boolean);
  return { shopifyConnected: true, collections };
}

export async function mutateUpsellRules(user, mutatorFn) {
  const store = await ensureMerchantStore(user);
  if (!store?.shopify_connected) {
    throw new AppError('Connect your Shopify store first.', {
      statusCode: 400,
      code: 'SHOPIFY_NOT_CONNECTED',
    });
  }
  const configs = await getAllStoreModuleConfigs(store.id);
  const rules = {
    productIds: [],
    collectionIds: [],
    disabledProductIds: [],
    removedVariantIdsByProduct: {},
    ...(configs.upsell_rules || {}),
  };

  mutatorFn(rules);
  await upsertStoreModuleConfig(store.id, 'upsell_rules', rules);
  return rules;
}
