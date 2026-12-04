import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import {
  appendStoreLog,
  ensureMerchantStore,
  getAllStoreModuleConfigs,
  upsertStoreModuleConfig,
} from '../services/storeService.js';

const router = express.Router();

// Clean editorial starter template (non-store-specific defaults)
export function buildDefaultCustomization() {
  return {
    general: {
      logoDataUrl: '',
      primaryColor: '#2B1600',
      textColor: '#CFB37F',
      upsellBgColor: '#F3ECE0',
      checkoutMode: 'one_click',
      layoutOrder: ['Banner', 'Order Summary', 'Coupons', 'Upselling'],
      exitFlow: 'default',
      couponLayout: 'layout_2',
      orderSummaryLayout: 'layout_1',
      showQuantityChanger: true,
      showAdditionalProductDetails: false,
      showCompareAtPrice: true,
      upsellTitle: 'Products you may like',
      redirectToShopify: false,
      redirectText: 'Ordering from outside India?',
      showGiftCardCta: false,
      expandDeliveryOptions: true,
      showAutomaticCoupons: true,
      automaticCouponRemovable: true,
      showCodAvailabilityReasons: true,
      autoRedirectInternational: false,
    },
    login: {
      bannersEnabled: false,
      banners: [
        { id: 'lb-1', text: '', visible: false },
        { id: 'lb-2', text: '', visible: false },
        { id: 'lb-3', text: '', visible: false },
      ],
      bannerBgColor: '#2B1600',
      bannerTextColor: '#CFB37F',
      buttonText: 'Continue',
      showCoupons: true,
      showLockedCouponMessage: false,
      couponUi: 'cards',
      showUpselling: true,
      autoScrollToAction: true,
      trustBadgesEnabled: true,
      trustBadges: ['100% Secure Checkout', 'Verified GST Invoice'],
    },
    address: {
      bannersEnabled: false,
      banners: [
        { id: 'ab-1', text: '', visible: false },
        { id: 'ab-2', text: '', visible: false },
        { id: 'ab-3', text: '', visible: false },
      ],
      bannerBgColor: '#2B1600',
      bannerTextColor: '#FFFFFF',
      buttonText: 'Continue',
      showCoupons: true,
      couponUi: 'cards',
      showUpselling: true,
      autoScrollToAction: true,
      showAdditionalAddressLine: false,
      requireAdditionalAddressLine: true,
    },
    payments: {
      bannersEnabled: false,
      banners: [
        { id: 'pb-1', text: '', visible: false },
        { id: 'pb-2', text: '', visible: false },
        { id: 'pb-3', text: '', visible: false },
      ],
      bannerBgColor: '#A76F2E',
      bannerTextColor: '#FFFFFF',
      showCoupons: true,
      couponUi: 'cards',
      showUpselling: true,
      showBillingAndGst: true,
      showCodConfirmationPopup: true,
      autoScrollToAction: true,
      showUpiAppsAndQr: true,
      paymentMethodLayout: 'layout_3',
      paymentMethods: [
        { id: 'upi', code: 'UPI', label: 'Pay via UPI', visible: true, prepaid: true, badge: '', amt: '' },
        { id: 'cod', code: 'COD', label: 'Cash on Delivery', visible: true, prepaid: false, badge: '', amt: '' },
        { id: 'emi', code: 'EMI', label: 'Pay via EMI', visible: true, prepaid: true, badge: '', amt: '' },
        { id: 'snapmint', code: 'SNAPMINT', label: 'Pay with EMI on Snapmint', visible: false, prepaid: true, badge: '', amt: '' },
        { id: 'card', code: 'CARD', label: 'Pay via Debit/Credit cards', visible: true, prepaid: true, badge: '', amt: '' },
        { id: 'wallet', code: 'WALLET', label: 'Pay via Wallets', visible: true, prepaid: true, badge: '', amt: '' },
        { id: 'pay_later', code: 'PAY LATER', label: 'Pay Later', visible: true, prepaid: true, badge: '', amt: '' },
        { id: 'netbanking', code: 'NET BANKING', label: 'Pay via NetBanking', visible: true, prepaid: true, badge: '', amt: '' },
        { id: 'partial_cod', code: 'PARTIAL COD', label: 'Partial Payment on Delivery', visible: false, prepaid: false, badge: '', amt: '' },
        { id: 'redirect_shopify', code: 'REDIRECT SHOPIFY', label: 'Use gift cards or other credits', visible: false, prepaid: false, badge: '', amt: '' },
        { id: 'velocity', code: 'VELOCITY', label: 'Pay with EMI on Velocity', visible: false, prepaid: true, badge: '', amt: '' },
      ],
    },
  };
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    const def = buildDefaultCustomization();
    if (!store?.id) return res.json({ success: true, config: def });

    const configs = await getAllStoreModuleConfigs(store.id);
    const saved = configs.customization || {};
    const validMethods =
      Array.isArray(saved.payments?.paymentMethods) && saved.payments.paymentMethods.length > 0
        ? saved.payments.paymentMethods
        : def.payments.paymentMethods;

    return res.json({
      success: true,
      config: {
        general: { ...def.general, ...(saved.general || {}) },
        login: { ...def.login, ...(saved.login || {}) },
        address: { ...def.address, ...(saved.address || {}) },
        payments: {
          ...def.payments,
          ...(saved.payments || {}),
          paymentMethods: validMethods,
        },
      },
    });
  })
);

router.put(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    if (!store?.id) throw new AppError('Store not found.', { statusCode: 404, code: 'STORE_NOT_FOUND' });

    const payload = req.body || {};
    await upsertStoreModuleConfig(store.id, 'customization', payload);
    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: 'Updated 1-Click Checkout customization theme',
      actorEmail: req.user.email,
    });

    return res.json({ success: true, config: payload });
  })
);

router.post(
  '/reset',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    if (!store?.id) throw new AppError('Store not found.', { statusCode: 404, code: 'STORE_NOT_FOUND' });

    const def = buildDefaultCustomization();
    await upsertStoreModuleConfig(store.id, 'customization', def);
    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: 'Reset 1-Click Checkout theme to defaults',
      actorEmail: req.user.email,
    });
    return res.json({ success: true, config: def });
  })
);

export default router;
