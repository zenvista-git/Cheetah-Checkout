import { apiRequest } from './api';

export function computeTotalInventory(product) {
  return (product.variants || []).reduce((sum, v) => sum + Number(v.available || 0), 0);
}

export function fetchUpsellCatalog(q = '') {
  const qs = q ? `?q=${encodeURIComponent(q)}` : '';
  return apiRequest(`/api/upsell/catalog${qs}`);
}

export function fetchUpsellProducts() {
  return apiRequest('/api/upsell/products');
}

export function toggleUpsellProductStatus(productId) {
  return apiRequest(`/api/upsell/products/${encodeURIComponent(productId)}/toggle`, {
    method: 'PATCH',
  });
}

export function removeUpsellProduct(productId) {
  return apiRequest(`/api/upsell/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
  });
}

export function removeUpsellVariant(productId, variantId) {
  return apiRequest(
    `/api/upsell/products/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}`,
    { method: 'DELETE' }
  );
}

export function reorderUpsellProducts(fromIndex, toIndex) {
  return apiRequest('/api/upsell/products/reorder', {
    method: 'PATCH',
    body: { fromIndex, toIndex },
  });
}

export function addCatalogProductToUpsell(prod) {
  return apiRequest('/api/upsell/products', {
    method: 'POST',
    body: { id: prod?.id },
  });
}

export function fetchUpsellCollections() {
  return apiRequest('/api/upsell/collections');
}

export function addUpsellCollection(col) {
  return apiRequest('/api/upsell/collections', {
    method: 'POST',
    body: { id: col?.id },
  });
}

export function removeUpsellCollection(collectionId) {
  return apiRequest(`/api/upsell/collections/${encodeURIComponent(collectionId)}`, {
    method: 'DELETE',
  });
}

export function reorderUpsellCollections(fromIndex, toIndex) {
  return apiRequest('/api/upsell/collections/reorder', {
    method: 'PATCH',
    body: { fromIndex, toIndex },
  });
}
