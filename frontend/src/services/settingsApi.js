import { apiRequest } from './api';
import { formatRelativeLogTimestamp } from '../utils/dateRange';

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
  'read_order_edits',
  'write_order_edits',
  'read_draft_orders',
  'write_draft_orders',
  'read_checkouts',
  'read_customers',
  'write_customers',
  'read_products',
  'read_inventory',
  'read_publications',
  'read_shipping',
  'write_shipping',
  'read_locations',
  'read_markets',
  'read_fulfillments',
  'write_fulfillments',
  'read_merchant_managed_fulfillment_orders',
  'write_merchant_managed_fulfillment_orders',
  'read_discounts',
  'write_discounts',
  'read_price_rules',
  'write_price_rules',
  'read_themes',
  'read_script_tags',
  'write_script_tags',
  'read_pixels',
  'write_pixels',
  'read_analytics',
  'unauthenticated_read_product_listings',
  'unauthenticated_read_checkouts',
  'unauthenticated_write_checkouts',
];

function getStorageKey(user) {
  return `${STORAGE_PREFIX}${user?.id || 'guest'}`;
}

export function normalizeShopDomain(input = '') {
  const cleaned = String(input)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
  if (!cleaned) return '';
  return cleaned.includes('.') ? cleaned : `${cleaned}.myshopify.com`;
}

export function buildShopifyOAuthDescriptor({ shopDomain } = {}) {
  const shop = normalizeShopDomain(shopDomain);
  const apiBaseUrl = import.meta?.env?.VITE_API_URL || 'http://localhost:5000';
  return {
    mode: 'live',
    shop,
    redirectUri: `${apiBaseUrl}/api/shopify/callback`,
    scopes: SHOPIFY_OAUTH_SCOPES,
  };
}

export function fetchShopifyStatus() {
  return apiRequest('/api/shopify/status');
}

export function requestShopifyAuthUrl({ shopDomain, customDomain = '' }) {
  const cleanShop = normalizeShopDomain(shopDomain);
  const params = new URLSearchParams({ shop: cleanShop });
  if (customDomain) params.set('customDomain', customDomain.trim());
  return apiRequest(`/api/shopify/auth-url?${params.toString()}`);
}

export function syncShopifyStore() {
  return apiRequest('/api/shopify/sync', { method: 'POST' });
}

export function disconnectShopifyStore() {
  return apiRequest('/api/shopify/disconnect', { method: 'POST' });
}

export function fetchLiveStoreMe() {
  return apiRequest('/api/stores/me');
}

export function saveLiveStoreMe(payload) {
  return apiRequest('/api/stores/me', { method: 'PATCH', body: payload });
}

export function createStoreApiKey(label) {
  return apiRequest('/api/stores/api-keys', { method: 'POST', body: { label } });
}

export function revokeStoreApiKey(keyId) {
  return apiRequest(`/api/stores/api-keys/${encodeURIComponent(keyId)}`, { method: 'DELETE' });
}

export function addStoreTeamMember(member) {
  return apiRequest('/api/stores/team', { method: 'POST', body: member });
}

export function deleteStoreTeamMember(memberId) {
  return apiRequest(`/api/stores/team/${encodeURIComponent(memberId)}`, { method: 'DELETE' });
}

export function resendTeamInvite(memberId) {
  return apiRequest(`/api/stores/team/${encodeURIComponent(memberId)}/resend`, { method: 'POST' });
}

export function updateStoreTeamMember(memberId, payload) {
  return apiRequest(`/api/stores/team/${encodeURIComponent(memberId)}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function fetchTeamInviteInfo(token) {
  return apiRequest(`/api/auth/invite-info?token=${encodeURIComponent(token)}`);
}

export function acceptTeamInvite({ token, name, password }) {
  return apiRequest('/api/auth/accept-invite', {
    method: 'POST',
    body: { token, name, password },
  });
}

export function topUpStoreCredits(amount) {
  return apiRequest('/api/stores/billing/topup', { method: 'POST', body: { amount } });
}

export function changeAccountPassword({ oldPassword, newPassword }) {
  return apiRequest('/api/auth/change-password', {
    method: 'POST',
    body: { oldPassword, newPassword },
  });
}

export function sendTestStoreWebhook(eventName = 'orders/test_ping') {
  return apiRequest('/api/stores/webhooks/test', {
    method: 'POST',
    body: { eventName },
  });
}

export function testPaymentGatewayConnection(payload) {
  return apiRequest('/api/stores/payment-gateways/test', {
    method: 'POST',
    body: payload,
  });
}

export function createDefaultSettings(user = {}) {
  const brandName = user?.company_name || user?.name || 'My Store';
  const rawDomain = (user?.store_domain || '').trim().toLowerCase();
  const isMyShopify = rawDomain.endsWith('.myshopify.com');

  return {
    storeDetails: {
      storeName: brandName,
      storeUrl: rawDomain && !isMyShopify ? rawDomain : '',
      shopifyDomain: isMyShopify ? rawDomain : '',
      shopifyConnected: false,
      shopifyConnectedAt: '',
      shopifyMode: 'live',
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
        { id: 'razorpay', name: 'Razorpay', active: false, intl: false, keyId: '', environment: 'SANDBOX' },
        { id: 'ccavenue', name: 'CCAvenue', active: false, intl: false, keyId: '', environment: 'SANDBOX' },
        { id: 'phonepe', name: 'PhonePe', active: false, intl: false, keyId: '', environment: 'SANDBOX' },
        { id: 'cashfree', name: 'Cashfree Payments', active: true, intl: false, keyId: '', environment: 'SANDBOX' },
        { id: 'easebuzz', name: 'Easebuzz', active: false, intl: false, keyId: '', environment: 'SANDBOX' },
        { id: 'payu', name: 'PayU', active: false, intl: false, keyId: '', environment: 'SANDBOX' },
        { id: 'snapmint', name: 'Snapmint', active: false, intl: false, keyId: '', environment: 'SANDBOX' },
        { id: 'velocity', name: 'Velocity', active: false, intl: false, keyId: '', environment: 'SANDBOX' },
        { id: 'decentro', name: 'Decentro', active: false, intl: false, keyId: '', environment: 'SANDBOX' },
        { id: 'paytm', name: 'Paytm', active: false, intl: false, keyId: '', environment: 'SANDBOX' },
        { id: 'xpay', name: 'xPay', active: false, intl: true, keyId: '', environment: 'SANDBOX' },
        { id: 'payglocal', name: 'PayGlocal', active: false, intl: true, keyId: '', environment: 'SANDBOX' },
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
      originState: '',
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
      creditsBalance: 0,
      currentTier: 1,
      cycleGmv: 0,
      usageHistory: [],
    },
    teamUsers: [],
    activityLogs: [],
    webhookLogs: [],
  };
}

export function mergeRemoteWorkspaceIntoSettings(base, workspace = {}) {
  const store = workspace.store || {};
  const configs = workspace.moduleConfigs || {};
  const biz = configs.business_details || {};
  const taxesOv = configs.tax_overrides || {};
  const payCfg = configs.payment_gateways || {};
  const intCfg = configs.integrations || {};

  return {
    ...base,
    storeDetails: {
      ...base.storeDetails,
      ...biz,
      storeName: store.storeName || base.storeDetails.storeName,
      storeUrl: store.customDomain || base.storeDetails.storeUrl,
      shopifyDomain: store.shopifyDomain || base.storeDetails.shopifyDomain,
      shopifyConnected: Boolean(store.shopifyConnected),
      shopifyConnectedAt: store.shopifyConnectedAt
        ? new Date(store.shopifyConnectedAt).toLocaleString('en-IN')
        : '',
      adminTokenMasked: store.adminTokenMasked || '',
      storefrontTokenMasked: store.storefrontTokenMasked || '',
    },
    paymentsConfig: (() => {
      const baseList = base.paymentsConfig?.gateways || [];
      const remoteList = Array.isArray(payCfg.gateways) ? payCfg.gateways : [];
      const remoteById = new Map(remoteList.map((g) => [g.id, g]));
      const mergedList = baseList.map((bg) => {
        const rg = remoteById.get(bg.id);
        return rg ? { ...bg, ...rg } : bg;
      });
      return {
        ...base.paymentsConfig,
        ...payCfg,
        gateways: mergedList,
        routing: {
          ...(base.paymentsConfig?.routing || {}),
          ...(payCfg.routing || {}),
        },
      };
    })(),
    taxesConfig: {
      ...base.taxesConfig,
      originState: store.originState ?? base.taxesConfig.originState,
      taxesIncluded: store.taxesIncluded ?? base.taxesConfig.taxesIncluded,
      taxOnShipping: store.taxOnShipping ?? base.taxesConfig.taxOnShipping,
      overrides: Array.isArray(taxesOv.overrides) ? taxesOv.overrides : base.taxesConfig.overrides,
    },
    integrations: {
      ...base.integrations,
      ...(Array.isArray(intCfg.items) ? { items: intCfg.items } : {}),
    },
    apiKeys: Array.isArray(workspace.apiKeys)
      ? workspace.apiKeys.map((k) => ({
          id: k.id,
          label: k.label,
          publicKey: `${k.key_prefix}••••••••`,
          createdAt: new Date(k.created_at).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
        }))
      : base.apiKeys,
    teamUsers: Array.isArray(workspace.teamUsers)
      ? workspace.teamUsers.map((m) => ({
          id: m.id,
          initials: (m.name || 'U')
            .trim()
            .split(/\s+/)
            .map((w) => w[0])
            .join('')
            .slice(0, 2)
            .toUpperCase(),
          name: m.name,
          email: m.email,
          role: m.role,
          status: m.status || 'INVITED',
          lastLogin: m.status === 'ACTIVE' ? 'Active' : m.status === 'INVITED' ? 'Invited' : m.status,
        }))
      : base.teamUsers,
    billing: {
      ...base.billing,
      creditsBalance: Number(store.creditsBalanceInr ?? base.billing.creditsBalance ?? 0),
      usageHistory: Array.isArray(workspace.billingLedger)
        ? workspace.billingLedger.map((entry) => ({
            id: entry.id,
            entryType: entry.entry_type || 'FEE_DEDUCTION',
            description: entry.description || '',
            date: new Date(entry.created_at).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            }),
            createdAtIso: entry.created_at,
            orders: Number(entry.orders_count || 0),
            dailyGmv: Number(entry.gmv_inr || 0),
            cumulativeGmv: Number(entry.gmv_inr || 0),
            tier: store.planTier || 'TIER_1',
            creditsDelta: Number(entry.amount_inr || 0),
            balance: Number(entry.balance_after_inr || 0),
          }))
        : base.billing.usageHistory,
    },
    activityLogs: Array.isArray(workspace.activityLogs)
      ? workspace.activityLogs.map((l) => ({
          id: l.id,
          actor: l.actor_email || 'Merchant',
          email: l.actor_email || '',
          action: l.event_name,
          date: formatRelativeLogTimestamp(l.created_at),
          createdAtIso: l.created_at,
        }))
      : base.activityLogs,
    webhookLogs: Array.isArray(workspace.webhookLogs)
      ? workspace.webhookLogs.map((l) => {
          const code = Number(l.status_code || 200);
          const isOk = code >= 200 && code < 300;
          const attemptsNum = Number(l.payload?.attempts || 1);
          return {
            id: l.id,
            destination:
              l.payload?.destination ||
              l.actor_email ||
              (store.shopifyDomain
                ? `https://${store.shopifyDomain}/admin/api/2026-01/webhooks/${l.event_name || 'event'}`
                : 'Shopify Webhook'),
            event: l.payload?.event || l.event_name || 'webhook',
            topic: l.event_name || 'webhook',
            version: l.payload?.version || '2026-01',
            statusCode: code,
            isOk,
            status: isOk ? `${code} OK` : `${code} ERR`,
            attempts: `${attemptsNum} ${attemptsNum === 1 ? 'attempt' : 'attempts'}`,
            date: formatRelativeLogTimestamp(l.created_at),
            createdAtIso: l.created_at,
            payload: l.payload,
          };
        })
      : base.webhookLogs,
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
    // ignore cache errors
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
