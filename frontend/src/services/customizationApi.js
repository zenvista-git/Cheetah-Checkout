const STORAGE_KEY = 'cc_checkout_customization_v1';

export function createDefaultCustomization() {
  return {
    general: {
      logoDataUrl: '',
      primaryColor: '#2B1600',
      textColor: '#CFB37F',
      upsellBgColor: '#F3ECE0',
      checkoutMode: 'one_click', // 'standard' | 'one_click'
      layoutOrder: ['Banner', 'Order Summary', 'Coupons', 'Upselling'],
      exitFlow: 'default', // 'default' | 'out_of_stock' | 'savings_reminder' | 'survey'
      couponLayout: 'layout_2', // 'layout_1' | 'layout_2'
      orderSummaryLayout: 'layout_1', // 'layout_1' | 'layout_2'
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
      bannersEnabled: true,
      banners: [
        { id: 'lb-1', text: 'Extra 5% Instant Off on UPI Checkout', visible: true },
        { id: 'lb-2', text: 'Free Express Dispatch on Orders ₹999+', visible: false },
        { id: 'lb-3', text: '', visible: false },
      ],
      bannerBgColor: '#2B1600',
      bannerTextColor: '#CFB37F',
      buttonText: 'Continue',
      showCoupons: true,
      showLockedCouponMessage: false,
      couponUi: 'cards', // 'cards' | 'input'
      showUpselling: true,
      autoScrollToAction: true,
      trustBadgesEnabled: true,
      trustBadges: ['100% Secure UPI', 'Verified GST Invoice'],
    },
    address: {
      bannersEnabled: false,
      banners: [
        { id: 'ab-1', text: 'Same-day dispatch from Zenvista warehouse', visible: true },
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
      bannersEnabled: true,
      banners: [
        { id: 'pb-1', text: 'Save ₹120 instantly when paying via PhonePe / GPay', visible: true },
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
      paymentMethodLayout: 'layout_3', // 'layout_1' | 'layout_2' | 'layout_3'
      paymentMethods: [
        { id: 'upi', code: 'UPI', label: 'Pay via UPI', visible: true, prepaid: true, badge: 'Extra 5% off', amt: '₹1,686.20' },
        { id: 'cod', code: 'COD', label: 'Cash on Delivery', visible: true, prepaid: false, badge: '', amt: '₹1,824.95' },
        { id: 'emi', code: 'EMI', label: 'Pay via EMI', visible: true, prepaid: true, badge: 'Extra 5% off', amt: '₹1,686.20' },
        { id: 'snapmint', code: 'SNAPMINT', label: 'Pay with EMI on Snapmint', visible: true, prepaid: true, badge: 'Extra 5% off', amt: '₹1,686.20' },
        { id: 'card', code: 'CARD', label: 'Pay via Debit/Credit cards', visible: true, prepaid: true, badge: 'Extra 5% off', amt: '₹1,686.20' },
        { id: 'wallet', code: 'WALLET', label: 'Pay via Wallets', visible: true, prepaid: true, badge: 'Extra 5% off', amt: '₹1,686.20' },
        { id: 'pay_later', code: 'PAY LATER', label: 'Pay Later', visible: true, prepaid: true, badge: 'Extra 5% off', amt: '₹1,686.20' },
        { id: 'netbanking', code: 'NET BANKING', label: 'Pay via NetBanking', visible: true, prepaid: true, badge: 'Extra 5% off', amt: '₹1,686.20' },
        { id: 'partial_cod', code: 'PARTIAL COD', label: 'Partial Payment (Pay ₹1,425.00 on delivery)', visible: true, prepaid: false, badge: 'Token ₹399', amt: '₹399.00' },
        { id: 'redirect_shopify', code: 'REDIRECT SHOPIFY', label: 'Use gift cards or other credits', visible: false, prepaid: false, badge: '', amt: '₹1,824.95' },
        { id: 'velocity', code: 'VELOCITY', label: 'Pay with EMI on Velocity', visible: false, prepaid: true, badge: 'Extra 5% off', amt: '₹1,686.20' },
      ],
    },
  };
}

export function fetchCustomization() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const defaults = createDefaultCustomization();
      const parsedPayments = parsed.payments || {};
      const validMethods =
        Array.isArray(parsedPayments.paymentMethods) && parsedPayments.paymentMethods.length > 0
          ? parsedPayments.paymentMethods
          : defaults.payments.paymentMethods;

      return {
        general: { ...defaults.general, ...(parsed.general || {}) },
        login: { ...defaults.login, ...(parsed.login || {}) },
        address: { ...defaults.address, ...(parsed.address || {}) },
        payments: {
          ...defaults.payments,
          ...parsedPayments,
          paymentMethods: validMethods,
        },
      };
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultCustomization();
}

export async function saveCustomization(config) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore quota issues
  }
  return { success: true, config };
}

export async function resetCustomization() {
  const defaults = createDefaultCustomization();
  await saveCustomization(defaults);
  return { success: true, config: defaults };
}
