import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { upsertUser, sanitizeUser } from '../services/userStore.js';
import { ensureMerchantStore, updateMerchantStoreProfile } from '../services/storeService.js';

const router = express.Router();

router.get('/me', requireAuth, async (req, res) => {
  try {
    const store = await ensureMerchantStore(req.user);
    return res.json({ success: true, store });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.patch('/me', requireAuth, async (req, res) => {
  try {
    const cleanDomain = String(req.body?.storeDomain || '').trim().toLowerCase();
    const cleanPhone = String(req.body?.phone || '').trim();
    const cleanName = String(req.body?.name || '').trim();

    const updates = { email: req.user.email };
    if (cleanDomain) updates.store_domain = cleanDomain;
    if (cleanPhone) updates.phone = cleanPhone;
    if (cleanName) updates.name = cleanName;

    const updatedUser = await upsertUser(updates);
    await updateMerchantStoreProfile(req.user.id, {
      storeDomain: cleanDomain,
      storeName: cleanName,
    });

    return res.json({ success: true, user: sanitizeUser(updatedUser) });
  } catch (err) {
    console.error('[stores/me] Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update store configuration.' });
  }
});

export default router;
