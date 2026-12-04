const STORAGE_PREFIX = 'cc_merchant_settings_v2_';

export const INDIA_TAX_REGIONS = [
  ['India (Base)', 18, 'Central GST Default'],
  ['Andaman and Nicobar Islands', 18, 'IGST'],
  ['Andhra Pradesh', 18, 'IGST'],
  ['Arunachal Pradesh', 18, 'IGST'],
  ['Assam', 18, 'IGST'],
  ['Bihar', 18, 'IGST'],
  ['Chandigarh', 18, 'IGST'],
  ['Chhattisgarh', 18, 'IGST'],
  ['Delhi', 18, 'IGST'],
  ['Goa', 18, 'IGST'],
  ['Gujarat', 18, 'IGST'],
  ['Haryana', 18, 'IGST'],
  ['Karnataka', 18, 'IGST'],
  ['Maharashtra', 18, 'IGST'],
  ['Punjab', 18, 'IGST'],
  ['Uttar Pradesh', 18, 'IGST'],
];

export const SHOPIFY_OAUTH_SCOPES = [
  'read_orders',
  'write_orders',
  'read_products',
  'read_customers',
  'read_shipping',
  'write_discounts',
];

function getStorageKey(user) {
  return `${STORAGE_PREFIX}${user?.id || 'guest'}`;
}

export function normalizeShopDomain(input = '') {
  const cleaned = String(input)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
  if (!cleaned) return '';
  return cleaned.includes('.') ? cleaned : `${cleaned}.myshopify.com`;
}

/**
 * Mirrors ZenPost's OAuth state/authUrl builder:
 * Binds userId + shop domain into base64 state so the backend callback knows WHICH merchant owns the store.
 */
export function buildShopifyOAuthDescriptor({ shopDomain, userId, apiBaseUrl = 'http://localhost:5000' }) {
  const shop = normalizeShopDomain(shopDomain);
  const clientId = import.meta?.env?.VITE_SHOPIFY_CLIENT_ID || '';
  const redirectUri = `${apiBaseUrl}/api/shopify/callback`;
  const stateObj = {
    userId: userId || 'merchant_pending',
    shop,
    ts: Date.now(),
    nonce: Math.random().toString(36).slice(2, 10),
  };
  const state = typeof btoa === 'function' ? btoa(JSON.stringify(stateObj)) : JSON.stringify(stateObj);

  if (!clientId) {
    return {
      mode: 'sandbox',
      shop,
      state,
      redirectUri,
      scopes: SHOPIFY_OAUTH_SCOPES,
      authUrl: shop ? `https://${shop}/admin/apps` : '',
    };
  }

  const params = new URLSearchParams({
    client_id: clientId,
    scope: SHOPIFY_OAUTH_SCOPES.join(','),
    redirect_uri: redirectUri,
    state,
  });

  return {
    mode: 'live',
    shop,
    state,
    redirectUri,
    scopes: SHOPIFY_OAUTH_SCOPES,
    authUrl: shop ? `https://${shop}/admin/oauth/authorize?${params.toString()}` : '',
  };
}

export function createDefaultSettings(user = {}) {
  const brandName = user?.company_name || user?.name || 'My Store';
  const rawDomain = (user?.store_domain || '').trim().toLowerCase();
  const hasRealCustomShopify = Boolean(rawDomain && rawDomain.endsWith('.myshopify.com') && !rawDomain.includes('--'));

  return {
    storeDetails: {
      storeName: brandName,
      storeUrl: hasRealCustomShopify ? rawDomain : '',
      shopifyDomain: rawDomain || '',
      shopifyConnected: false,
      shopifyConnectedAt: '',
      shopifyMode: 'sandbox', // 'live' | 'sandbox'
      adminTokenMasked: '',
      storefrontTokenMasked: '',
      tradeName: brandName,
      legalName: user?.company_name || '',
      category: '',
      registrationType: 'Registered Business - Regular',
      gstCompanyName: user?.company_name || '',
      gstin: '',
      address: '',
      contacts: [],
    },
    paymentsConfig: {
      gateways: [
        { id: 'razorpay', name: 'Razorpay', active: false, intl: false, keyId: '' },
        { id: 'ccavenue', name: 'CCAvenue', active: false, intl: false, keyId: '' },
        { id: 'phonepe', name: 'PhonePe', active: false, intl: false, keyId: '' },
        { id: 'cashfree', name: 'Cashfree Payments', active: true, intl: false, keyId: '' },
        { id: 'easebuzz', name: 'Easebuzz', active: false, intl: false, keyId: '' },
        { id: 'payu', name: 'PayU', active: false, intl: false, keyId: '' },
        { id: 'snapmint', name: 'Snapmint', active: false, intl: false, keyId: '' },
        { id: 'velocity', name: 'Velocity', active: false, intl: false, keyId: '' },
        { id: 'decentro', name: 'Decentro', active: false, intl: false, keyId: '' },
        { id: 'paytm', name: 'Paytm', active: false, intl: false, keyId: '' },
        { id: 'xpay', name: 'xPay', active: false, intl: true, keyId: '' },
        { id: 'payglocal', name: 'PayGlocal', active: false, intl: true, keyId: '' },
      ],
      routing: {
        upi: 'Cashfree Payments',
        emi: 'Cashfree Payments',
        cards: 'Cashfree Payments',
        wallets: 'Cashfree Payments',
        payLater: 'Cashfree Payments',
        netbanking: 'Cashfree Payments',
      },
    },
    taxesConfig: {
      originState: 'Maharashtra',
      taxesIncluded: true,
      taxOnShipping: false,
      overrides: [],
    },
    integrations: {
      items: [
        { id: 'meta-pixel', group: 'Ads & Analytics', name: 'Meta Pixels', enabled: false, configKey: '' },
        { id: 'ga4', group: 'Ads & Analytics', name: 'Google Analytics', enabled: false, configKey: '' },
        { id: 'google-ads', group: 'Ads & Analytics', name: 'Google Ads', enabled: false, configKey: '' },
        { id: 'customer-labs', group: 'Ads & Analytics', name: 'Customers Labs', enabled: false, configKey: '' },
        { id: 'snapchat-pixel', group: 'Ads & Analytics', name: 'Snapchat Pixels', enabled: false, configKey: '' },
        { id: 'nector', group: 'Coin & Rewards', name: 'Nector', enabled: false, configKey: '' },
        { id: 'reward-rally', group: 'Coin & Rewards', name: 'Reward Rally', enabled: false, configKey: '' },
        { id: 'axentra', group: 'Coin & Rewards', name: 'Axentra', enabled: false, configKey: '' },
        { id: 'yuko', group: 'Coin & Rewards', name: 'Yuko', enabled: false, configKey: '' },
        { id: 'abandoned-webhooks', group: 'Marketing Automation', name: 'Abandoned Checkout Webhooks', enabled: false, configKey: '' },
        { id: '11za', group: 'Marketing Automation', name: '11za', enabled: false, configKey: '' },
        { id: 'retner', group: 'Marketing Automation', name: 'Retner', enabled: false, configKey: '' },
        { id: 'updatrr', group: 'Marketing Automation', name: 'Updatrr', enabled: false, configKey: '' },
        { id: 'bitespeed', group: 'Marketing Automation', name: 'BiteSpeed', enabled: false, configKey: '' },
        { id: 'spurnow', group: 'Marketing Automation', name: 'SpurNow', enabled: false, configKey: '' },
        { id: 'delightchat', group: 'Marketing Automation', name: 'DelightChat', enabled: false, configKey: '' },
        { id: 'convertway', group: 'Marketing Automation', name: 'ConvertWay', enabled: false, configKey: '' },
      ],
    },
    apiKeys: [],
    billing: {
      creditsBalance: 500,
      currentTier: 1,
      cycleGmv: 0,
      usageHistory: [],
    },
    teamUsers: [],
    activityLogs: [
      {
        id: 'act-init',
        actor: brandName,
        email: user?.email || '',
        action: 'Initialized multi-tenant CheetahCheckout merchant workspace',
        date: new Date().toLocaleString('en-IN', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ],
    webhookLogs: [],
  };
}

export function fetchSettings(user = {}) {
  const def = createDefaultSettings(user);
  try {
    const raw = localStorage.getItem(getStorageKey(user));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...def,
        ...parsed,
        storeDetails: { ...def.storeDetails, ...(parsed.storeDetails || {}) },
        paymentsConfig: { ...def.paymentsConfig, ...(parsed.paymentsConfig || {}) },
        taxesConfig: { ...def.taxesConfig, ...(parsed.taxesConfig || {}) },
        integrations: { ...def.integrations, ...(parsed.integrations || {}) },
        billing: { ...def.billing, ...(parsed.billing || {}) },
      };
    }
  } catch {
    // ignore storage errors
  }
  return def;
}

export async function saveSettings(nextSettings, user = {}) {
  try {
    localStorage.setItem(getStorageKey(user), JSON.stringify(nextSettings));
  } catch {
    // ignore quota issues
  }
  return { success: true, settings: nextSettings };
}

export function appendActivity(settings, user, action) {
  const entry = {
    id: `act-${Date.now()}`,
    actor: settings.storeDetails?.storeName || user?.company_name || user?.name || 'Merchant Admin',
    email: user?.email || '',
    action,
    date: new Date().toLocaleString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
  return [entry, ...(settings.activityLogs || [])];
}
