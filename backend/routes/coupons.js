import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { supabase } from '../config/supabase.js';
import { ensureMerchantStore, isMissingTableError } from '../services/storeService.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const store = await ensureMerchantStore(req.user);
    if (!store || store.missingSchema) {
      return res.json({ success: true, needsSqlMigration: true, coupons: [] });
    }
    const { data, error } = await supabase
      .from('coupons')
      .select('*')
      .eq('store_id', store.id)
      .order('created_at', { ascending: false });

    if (error && !isMissingTableError(error)) throw new Error(error.message);
    return res.json({ success: true, coupons: data || [] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const store = await ensureMerchantStore(req.user);
    if (!store || store.missingSchema) {
      return res.status(400).json({ success: false, message: 'Run 4NF schema SQL first.' });
    }
    const code = String(req.body?.code || '').trim().toUpperCase();
    const offerLabel = String(req.body?.offerLabel || '').trim();
    const discountType = req.body?.discountType === 'FLAT' ? 'FLAT' : 'PERCENT';
    const discountValue = Number(req.body?.discountValue || 10);

    if (!code || !offerLabel) {
      return res.status(400).json({ success: false, message: 'Coupon code and offer label are required.' });
    }

    const { data, error } = await supabase
      .from('coupons')
      .insert({
        store_id: store.id,
        code,
        offer_label: offerLabel,
        discount_type: discountType,
        discount_value: discountValue,
        uplift_label: '+15% Conversion',
        is_active: true,
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return res.status(201).json({ success: true, coupon: data });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

export default router;
