import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  getConfiguredUpsellCollections,
  getConfiguredUpsellProducts,
  getUpsellCatalog,
  mutateUpsellRules,
} from '../services/shopifyUpsellService.js';

const router = express.Router();

// GET /api/upsell/catalog?q= — Live Shopify products & collections picker
router.get(
  '/catalog',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await getUpsellCatalog(req.user, req.query.q || '');
    return res.json({ success: true, ...result });
  })
);

// GET /api/upsell/products
router.get(
  '/products',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await getConfiguredUpsellProducts(req.user);
    return res.json({ success: true, ...result });
  })
);

// POST /api/upsell/products — Add Shopify product to upsell shelf
router.post(
  '/products',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.body?.id || '').trim();
    if (id) {
      await mutateUpsellRules(req.user, (rules) => {
        if (!rules.productIds.includes(id)) rules.productIds.unshift(id);
      });
    }
    const result = await getConfiguredUpsellProducts(req.user);
    return res.json({ success: true, ...result });
  })
);

// PATCH /api/upsell/products/reorder
router.patch(
  '/products/reorder',
  requireAuth,
  asyncHandler(async (req, res) => {
    const fromIndex = Number(req.body?.fromIndex);
    const toIndex = Number(req.body?.toIndex);
    await mutateUpsellRules(req.user, (rules) => {
      const list = [...rules.productIds];
      if (
        fromIndex >= 0 &&
        toIndex >= 0 &&
        fromIndex < list.length &&
        toIndex < list.length
      ) {
        const [moved] = list.splice(fromIndex, 1);
        list.splice(toIndex, 0, moved);
        rules.productIds = list;
      }
    });
    const result = await getConfiguredUpsellProducts(req.user);
    return res.json({ success: true, ...result });
  })
);

// PATCH /api/upsell/products/:id/toggle
router.patch(
  '/products/:id/toggle',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = decodeURIComponent(req.params.id);
    await mutateUpsellRules(req.user, (rules) => {
      const set = new Set(rules.disabledProductIds || []);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      rules.disabledProductIds = Array.from(set);
    });
    const result = await getConfiguredUpsellProducts(req.user);
    return res.json({ success: true, ...result });
  })
);

// DELETE /api/upsell/products/:id/variants/:variantId
router.delete(
  '/products/:id/variants/:variantId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = decodeURIComponent(req.params.id);
    const variantId = decodeURIComponent(req.params.variantId);
    await mutateUpsellRules(req.user, (rules) => {
      const map = rules.removedVariantIdsByProduct || {};
      map[id] = Array.from(new Set([...(map[id] || []), variantId]));
      rules.removedVariantIdsByProduct = map;
    });
    const result = await getConfiguredUpsellProducts(req.user);
    return res.json({ success: true, ...result });
  })
);

// DELETE /api/upsell/products/:id
router.delete(
  '/products/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = decodeURIComponent(req.params.id);
    await mutateUpsellRules(req.user, (rules) => {
      rules.productIds = (rules.productIds || []).filter((pid) => pid !== id);
    });
    const result = await getConfiguredUpsellProducts(req.user);
    return res.json({ success: true, ...result });
  })
);

// GET /api/upsell/collections
router.get(
  '/collections',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await getConfiguredUpsellCollections(req.user);
    return res.json({ success: true, ...result });
  })
);

// POST /api/upsell/collections
router.post(
  '/collections',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.body?.id || '').trim();
    if (id) {
      await mutateUpsellRules(req.user, (rules) => {
        if (!rules.collectionIds.includes(id)) rules.collectionIds.push(id);
      });
    }
    const result = await getConfiguredUpsellCollections(req.user);
    return res.json({ success: true, ...result });
  })
);

// PATCH /api/upsell/collections/reorder
router.patch(
  '/collections/reorder',
  requireAuth,
  asyncHandler(async (req, res) => {
    const fromIndex = Number(req.body?.fromIndex);
    const toIndex = Number(req.body?.toIndex);
    await mutateUpsellRules(req.user, (rules) => {
      const list = [...rules.collectionIds];
      if (
        fromIndex >= 0 &&
        toIndex >= 0 &&
        fromIndex < list.length &&
        toIndex < list.length
      ) {
        const [moved] = list.splice(fromIndex, 1);
        list.splice(toIndex, 0, moved);
        rules.collectionIds = list;
      }
    });
    const result = await getConfiguredUpsellCollections(req.user);
    return res.json({ success: true, ...result });
  })
);

// DELETE /api/upsell/collections/:id
router.delete(
  '/collections/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = decodeURIComponent(req.params.id);
    await mutateUpsellRules(req.user, (rules) => {
      rules.collectionIds = (rules.collectionIds || []).filter((cid) => cid !== id);
    });
    const result = await getConfiguredUpsellCollections(req.user);
    return res.json({ success: true, ...result });
  })
);

export default router;
