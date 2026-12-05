import { apiRequest } from './api';

export function createDefaultCustomization() {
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

export function fetchCustomization() {
  return apiRequest('/api/customization');
}

export function syncCustomizationFromShopify() {
  return apiRequest('/api/customization/sync-shopify', { method: 'POST' });
}

export function saveCustomization(config) {
  return apiRequest('/api/customization', {
    method: 'PUT',
    body: config,
  });
}

export function resetCustomization() {
  return apiRequest('/api/customization/reset', {
    method: 'POST',
  });
}
