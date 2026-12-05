import { AppError } from '../middleware/errorHandler.js';
import { getShopifyClientForUser } from './shopifyClient.js';
import {
  appendStoreLog,
  ensureMerchantStore,
  getAllStoreModuleConfigs,
  upsertStoreModuleConfig,
} from './storeService.js';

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

function mergeWithDefaults(saved = {}) {
  const def = buildDefaultCustomization();
  const validMethods =
    Array.isArray(saved.payments?.paymentMethods) && saved.payments.paymentMethods.length > 0
      ? saved.payments.paymentMethods
      : def.payments.paymentMethods;

  return {
    general: { ...def.general, ...(saved.general || {}) },
    login: { ...def.login, ...(saved.login || {}) },
    address: { ...def.address, ...(saved.address || {}) },
    payments: {
      ...def.payments,
      ...(saved.payments || {}),
      paymentMethods: validMethods,
    },
  };
}

async function fetchLiveShopifyCustomizationContext(userId, store, configs = {}) {
  const offers = Array.isArray(configs.payment_offers?.items)
    ? configs.payment_offers.items.filter((o) => o.active)
    : [];
  const rto = configs.rto_suite || {};
  const upsellCount = Array.isArray(configs.upsell_rules?.productIds)
    ? configs.upsell_rules.productIds.length
    : 0;

  const baseCtx = {
    connected: Boolean(store?.shopify_connected),
    storeName: store?.store_name || 'Your Store',
    shopifyDomain: store?.shopify_domain || '',
    currency: store?.currency || 'INR',
    originState: store?.origin_state || '',
    taxesIncluded: store?.taxes_included ?? true,
    activeThemeName: '',
    brandLogoUrl: '',
    brandPrimaryColor: '',
    brandTextColor: '',
    sampleProduct: null,
    sampleCouponCode: '',
    upsellCount,
    activeOffersCount: offers.length,
    upiOfferBadge: offers[0]?.customTitle || (offers[0]?.code ? `Offer: ${offers[0].code}` : ''),
    partialCodEnabled: Boolean(rto?.partialCod?.enabled),
    partialCodPct: Number(rto?.partialCod?.percentage || 15),
  };

  if (!store?.shopify_connected) {
    return baseCtx;
  }

  try {
    const client = await getShopifyClientForUser(userId);
    const data = await client.graphql(`
      query CustomizationShopifyContext {
        shop {
          name
          currencyCode
        }
        themes(first: 5, roles: [MAIN]) {
          nodes { id name role }
        }
        products(first: 1, query: "status:active") {
          nodes {
            id
            title
            featuredImage { url }
            variants(first: 1) {
              nodes { title price compareAtPrice }
            }
          }
        }
        discountNodes(first: 5) {
          nodes {
            discount {
              ... on DiscountCodeBasic {
                status
                codes(first: 1) { nodes { code } }
              }
            }
          }
        }
      }
    `);

    const shopNode = data?.shop || {};
    const mainTheme = (data?.themes?.nodes || [])[0];
    const prod = (data?.products?.nodes || [])[0];
    const variant = prod?.variants?.nodes?.[0];
    const activeCodeNode = (data?.discountNodes?.nodes || []).find(
      (n) => String(n?.discount?.status || '').toUpperCase() === 'ACTIVE' && n?.discount?.codes?.nodes?.[0]?.code
    );

    return {
      ...baseCtx,
      storeName: shopNode.name || baseCtx.storeName,
      currency: shopNode.currencyCode || baseCtx.currency,
      activeThemeName: mainTheme?.name || '',
      sampleProduct: prod
        ? {
            title: prod.title,
            variantTitle: variant?.title === 'Default Title' ? '' : variant?.title || '',
            imageUrl: prod.featuredImage?.url || '',
            price: Number(variant?.price || 0),
            compareAtPrice: variant?.compareAtPrice ? Number(variant.compareAtPrice) : null,
          }
        : null,
      sampleCouponCode: activeCodeNode?.discount?.codes?.nodes?.[0]?.code || '',
    };
  } catch (err) {
    console.warn('[customizationService] Shopify context skipped:', err.message);
    return baseCtx;
  }
}

export async function getCustomizationWorkspace(user) {
  const store = await ensureMerchantStore(user);
  if (!store || store.missingSchema) {
    return { config: buildDefaultCustomization(), shopifyContext: { connected: false } };
  }

  const configs = await getAllStoreModuleConfigs(store.id);
  const merged = mergeWithDefaults(configs.customization || {});
  const shopifyContext = await fetchLiveShopifyCustomizationContext(user.id, store, configs);

  return { config: merged, shopifyContext };
}

export async function syncBrandingFromShopify(user) {
  const store = await ensureMerchantStore(user);
  if (!store?.shopify_connected) {
    throw new AppError('Connect your Shopify store first to sync branding.', {
      statusCode: 400,
      code: 'SHOPIFY_NOT_CONNECTED',
    });
  }

  const configs = await getAllStoreModuleConfigs(store.id);
  const current = mergeWithDefaults(configs.customization || {});
  const ctx = await fetchLiveShopifyCustomizationContext(user.id, store, configs);

  const next = {
    ...current,
    general: {
      ...current.general,
      ...(ctx.brandLogoUrl ? { logoDataUrl: ctx.brandLogoUrl } : {}),
      ...(ctx.brandPrimaryColor ? { primaryColor: ctx.brandPrimaryColor.toUpperCase() } : {}),
      ...(ctx.brandTextColor ? { textColor: ctx.brandTextColor.toUpperCase() } : {}),
    },
  };

  await upsertStoreModuleConfig(store.id, 'customization', next);
  await appendStoreLog(store.id, {
    logType: 'activity',
    eventName: `Synced Shopify brand assets & theme (${ctx.activeThemeName || store.shopify_domain})`,
    actorEmail: user.email,
  });

  return { config: next, shopifyContext: ctx };
}

export async function saveCustomizationConfig(user, payload = {}) {
  const store = await ensureMerchantStore(user);
  if (!store?.id) throw new AppError('Store not found.', { statusCode: 404, code: 'STORE_NOT_FOUND' });

  const merged = mergeWithDefaults(payload);
  await upsertStoreModuleConfig(store.id, 'customization', merged);
  await appendStoreLog(store.id, {
    logType: 'activity',
    eventName: 'Updated 1-Click Checkout customization theme',
    actorEmail: user.email,
  });
  return merged;
}

export async function resetCustomizationConfig(user) {
  const store = await ensureMerchantStore(user);
  if (!store?.id) throw new AppError('Store not found.', { statusCode: 404, code: 'STORE_NOT_FOUND' });

  const def = buildDefaultCustomization();
  await upsertStoreModuleConfig(store.id, 'customization', def);
  await appendStoreLog(store.id, {
    logType: 'activity',
    eventName: 'Reset 1-Click Checkout theme to defaults',
    actorEmail: user.email,
  });
  return def;
}
