import { supabase, isSupabaseConfigured } from '../config/supabase.js';
import { AppError } from '../middleware/errorHandler.js';
import { decryptToken, decryptTokenBundle, encryptToken, maskSecretToken } from './shopifyCrypto.js';

export function isMissingTableError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  return msg.includes('relation') || msg.includes('does not exist') || msg.includes('schema cache');
}

export function sanitizeStoreForClient(store) {
  if (!store || store.missingSchema) return store || null;

  let adminTokenMasked = '';
  let storefrontTokenMasked = '';
  let tokenExpiresAt = null;
  try {
    if (store.shopify_access_token_enc) {
      const bundle = decryptTokenBundle(store.shopify_access_token_enc);
      adminTokenMasked = maskSecretToken(bundle.accessToken, 'shpat_');
      tokenExpiresAt = bundle.expiresAt || null;
    }
    if (store.shopify_storefront_token_enc) {
      storefrontTokenMasked = maskSecretToken(decryptToken(store.shopify_storefront_token_enc), 'shpsf_');
    }
  } catch {
    adminTokenMasked = store.shopify_connected ? 'shpat_••••••••••••••••••••' : '';
  }

  return {
    id: store.id,
    ownerUserId: store.owner_user_id,
    storeName: store.store_name || '',
    shopifyDomain: store.shopify_domain || '',
    customDomain: store.custom_domain || '',
    shopifyConnected: Boolean(store.shopify_connected),
    shopifyScopes: store.shopify_scopes || '',
    shopifyConnectedAt: store.shopify_connected_at || null,
    adminTokenMasked,
    storefrontTokenMasked,
    tokenExpiresAt,
    originState: store.origin_state || '',
    currency: store.currency || 'INR',
    taxesIncluded: Boolean(store.taxes_included),
    taxOnShipping: Boolean(store.tax_on_shipping),
    planTier: store.plan_tier || 'TIER_1',
    creditsBalanceInr: Number(store.credits_balance_inr || 0),
    isActive: Boolean(store.is_active),
    createdAt: store.created_at,
    updatedAt: store.updated_at,
  };
}

export async function ensureMerchantStore(user) {
  if (!isSupabaseConfigured || !supabase) {
    throw new AppError('Supabase is not configured in backend/.env.', {
      statusCode: 500,
      code: 'SUPABASE_NOT_CONFIGURED',
    });
  }
  if (!user?.id) return null;

  const { data: existingStore, error: storeErr } = await supabase
    .from('stores')
    .select('*')
    .eq('owner_user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (storeErr) {
    if (isMissingTableError(storeErr)) return { missingSchema: true };
    throw storeErr;
  }

  if (existingStore && existingStore.shopify_connected) {
    return existingStore;
  }

  // Check if user is an ACTIVE team member of another merchant's store
  const cleanEmail = String(user.email || '').trim().toLowerCase();
  const { data: membershipByUid } = await supabase
    .from('store_team_members')
    .select('id, store_id, user_id')
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  let membership = membershipByUid;
  if (!membership && cleanEmail) {
    const { data: membershipByEmail } = await supabase
      .from('store_team_members')
      .select('id, store_id, user_id')
      .eq('email', cleanEmail)
      .eq('status', 'ACTIVE')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    membership = membershipByEmail;
    if (membership && !membership.user_id) {
      await supabase.from('store_team_members').update({ user_id: user.id }).eq('id', membership.id);
    }
  }

  if (membership?.store_id) {
    const { data: sharedStore } = await supabase
      .from('stores')
      .select('*')
      .eq('id', membership.store_id)
      .maybeSingle();
    if (sharedStore) {
      return sharedStore;
    }
  }

  if (existingStore) {
    return existingStore;
  }

  const rawDomain = String(user.store_domain || '').trim().toLowerCase();
  const cleanShopifyDomain = rawDomain.endsWith('.myshopify.com') ? rawDomain : '';
  const initialName = String(user.company_name || user.name || 'My Store').trim();

  const { data: created, error: createErr } = await supabase
    .from('stores')
    .insert({
      owner_user_id: user.id,
      store_name: initialName,
      shopify_domain: cleanShopifyDomain,
      custom_domain: rawDomain,
      shopify_connected: false,
      credits_balance_inr: 0,
      is_active: true,
    })
    .select('*')
    .single();

  if (createErr) {
    if (isMissingTableError(createErr)) return { missingSchema: true };
    throw createErr;
  }

  return created;
}

export async function updateMerchantStoreProfile(userId, patch = {}) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;

  const updates = {};
  if (patch.storeName !== undefined) updates.store_name = String(patch.storeName).trim();
  if (patch.shopifyDomain !== undefined) updates.shopify_domain = String(patch.shopifyDomain).trim().toLowerCase();
  if (patch.customDomain !== undefined) updates.custom_domain = String(patch.customDomain).trim().toLowerCase();
  if (patch.storeDomain !== undefined && !updates.shopify_domain) {
    const val = String(patch.storeDomain).trim().toLowerCase();
    if (val.endsWith('.myshopify.com')) updates.shopify_domain = val;
    else updates.custom_domain = val;
  }
  if (patch.originState !== undefined) updates.origin_state = String(patch.originState).trim();
  if (patch.taxesIncluded !== undefined) updates.taxes_included = Boolean(patch.taxesIncluded);
  if (patch.taxOnShipping !== undefined) updates.tax_on_shipping = Boolean(patch.taxOnShipping);

  if (Object.keys(updates).length === 0) {
    return null;
  }

  const { data, error } = await supabase
    .from('stores')
    .update(updates)
    .eq('owner_user_id', userId)
    .select('*')
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
  return data;
}

export async function getAllStoreModuleConfigs(storeId) {
  if (!supabase || !storeId) return {};
  const { data, error } = await supabase
    .from('store_module_configs')
    .select('module_key, config_json, updated_at')
    .eq('store_id', storeId);

  if (error) {
    if (isMissingTableError(error)) return {};
    throw error;
  }

  const map = {};
  for (const row of data || []) {
    map[row.module_key] = row.config_json || {};
  }
  return map;
}

export function sanitizePaymentGatewaysForClient(payCfg = {}) {
  const port = process.env.PORT || 5000;
  const appUrl = String(process.env.APP_URL || `http://localhost:${port}`).trim().replace(/\/+$/, '');
  const platformCashfreeReady = Boolean(
    String(process.env.CASHFREE_CLIENT_ID || '').trim() &&
      String(process.env.CASHFREE_CLIENT_SECRET || '').trim()
  );

  const rawGateways = Array.isArray(payCfg?.gateways) && payCfg.gateways.length > 0
    ? payCfg.gateways
    : [{ id: 'cashfree', name: 'Cashfree Payments', active: platformCashfreeReady, intl: false, keyId: '' }];
  const hasCashfree = rawGateways.some((g) => g.id === 'cashfree');
  const normalizedList = hasCashfree
    ? rawGateways
    : [...rawGateways, { id: 'cashfree', name: 'Cashfree Payments', active: platformCashfreeReady, intl: false, keyId: '' }];

  const gateways = normalizedList.map((gw) => {
    const hasCustomSecret = Boolean(gw.keySecretEnc || gw.keySecret);
    const environment =
      String(gw.environment || (gw.id === 'cashfree' ? process.env.CASHFREE_ENV || 'SANDBOX' : 'SANDBOX')).toUpperCase() === 'PRODUCTION'
        ? 'PRODUCTION'
        : 'SANDBOX';

    const copy = {
      id: gw.id,
      name: gw.name,
      active: Boolean(gw.active),
      intl: Boolean(gw.intl),
      keyId: gw.keyId || '',
      environment,
      hasSecret: hasCustomSecret,
      keySecretMasked: hasCustomSecret ? 'cfsk_••••••••••••••••••••' : '',
      usingPlatformSandbox: Boolean(gw.id === 'cashfree' && !gw.keyId && !hasCustomSecret && platformCashfreeReady),
      platformFallbackAvailable: gw.id === 'cashfree' ? platformCashfreeReady : false,
      webhookUrl: gw.id === 'cashfree' ? `${appUrl}/api/checkout/webhooks/cashfree` : '',
      lastTestedAt: gw.lastTestedAt || null,
      lastTestOk: typeof gw.lastTestOk === 'boolean' ? gw.lastTestOk : null,
      lastTestMessage: gw.lastTestMessage || '',
    };
    return copy;
  });

  return {
    ...(payCfg || {}),
    gateways,
  };
}

export async function prepareModuleConfigForStorage(storeId, moduleKey, configJson = {}) {
  if (moduleKey !== 'payment_gateways' || !supabase || !storeId) {
    return configJson || {};
  }

  const { data: existingRow } = await supabase
    .from('store_module_configs')
    .select('config_json')
    .eq('store_id', storeId)
    .eq('module_key', 'payment_gateways')
    .maybeSingle();

  const prevGateways = Array.isArray(existingRow?.config_json?.gateways)
    ? existingRow.config_json.gateways
    : [];
  const prevById = new Map(prevGateways.map((g) => [g.id, g]));

  const incomingGateways = Array.isArray(configJson?.gateways)
    ? configJson.gateways
    : prevGateways;

  const mergedGateways = incomingGateways.map((gw) => {
    const prev = prevById.get(gw.id) || {};
    const rawSecretInput = typeof gw.keySecret === 'string' ? gw.keySecret.trim() : '';
    const isMaskedPlaceholder = rawSecretInput.includes('••••');

    let nextSecretEnc = prev.keySecretEnc || '';
    if (gw.clearSecret) {
      nextSecretEnc = '';
    } else if (rawSecretInput && !isMaskedPlaceholder) {
      nextSecretEnc = encryptToken(rawSecretInput);
    }

    const nextEnv =
      String(gw.environment || prev.environment || 'SANDBOX').toUpperCase() === 'PRODUCTION'
        ? 'PRODUCTION'
        : 'SANDBOX';

    const cleanGw = {
      id: gw.id,
      name: gw.name || prev.name || gw.id,
      active: gw.active !== undefined ? Boolean(gw.active) : Boolean(prev.active),
      intl: gw.intl !== undefined ? Boolean(gw.intl) : Boolean(prev.intl),
      keyId: gw.keyId !== undefined ? String(gw.keyId).trim() : String(prev.keyId || ''),
      environment: nextEnv,
      ...(nextSecretEnc ? { keySecretEnc: nextSecretEnc } : {}),
      ...(gw.lastTestedAt !== undefined
        ? { lastTestedAt: gw.lastTestedAt }
        : prev.lastTestedAt
        ? { lastTestedAt: prev.lastTestedAt }
        : {}),
      ...(gw.lastTestOk !== undefined
        ? { lastTestOk: gw.lastTestOk }
        : typeof prev.lastTestOk === 'boolean'
        ? { lastTestOk: prev.lastTestOk }
        : {}),
      ...(gw.lastTestMessage !== undefined
        ? { lastTestMessage: gw.lastTestMessage }
        : prev.lastTestMessage
        ? { lastTestMessage: prev.lastTestMessage }
        : {}),
    };
    return cleanGw;
  });

  return {
    ...(existingRow?.config_json || {}),
    ...(configJson || {}),
    gateways: mergedGateways,
    routing: {
      ...(existingRow?.config_json?.routing || {}),
      ...(configJson?.routing || {}),
    },
  };
}

export async function upsertStoreModuleConfig(storeId, moduleKey, configJson) {
  if (!supabase || !storeId || !moduleKey) return null;
  const prepared = await prepareModuleConfigForStorage(storeId, moduleKey, configJson || {});
  const { data, error } = await supabase
    .from('store_module_configs')
    .upsert(
      {
        store_id: storeId,
        module_key: moduleKey,
        config_json: prepared,
      },
      { onConflict: 'store_id,module_key' }
    )
    .select('module_key, config_json, updated_at')
    .single();

  if (error) throw error;
  return data;
}

export async function appendStoreLog(
  storeId,
  { logType = 'activity', eventName, actorEmail = 'system', statusCode = 200, payload = {} }
) {
  if (!supabase || !storeId || !eventName) return null;
  try {
    const { data } = await supabase
      .from('store_logs')
      .insert({
        store_id: storeId,
        log_type: logType === 'webhook' ? 'webhook' : 'activity',
        event_name: eventName,
        actor_email: actorEmail || 'system',
        status_code: Number(statusCode || 200),
        payload: payload || {},
      })
      .select('*')
      .single();
    return data || null;
  } catch (err) {
    console.warn('[storeService] appendStoreLog failed:', err.message);
    return null;
  }
}

export async function dispatchStoreWebhooks(
  store,
  configs = {},
  { eventName = 'checkout/event', statusCode = 200, payload = {} } = {}
) {
  if (!supabase || !store?.id) return [];
  const items = Array.isArray(configs?.integrations?.items) ? configs.integrations.items : [];
  const targets = items.filter(
    (it) => it.enabled && typeof it.configKey === 'string' && /^https?:\/\//i.test(it.configKey.trim())
  );

  const apiVersion = process.env.SHOPIFY_API_VERSION || '2026-01';
  const results = [];

  if (targets.length === 0) {
    const shopDomain = store.shopify_domain || store.custom_domain || 'storefront';
    const dest = `https://${shopDomain}/admin/api/${apiVersion}/webhooks/${eventName}`;
    await appendStoreLog(store.id, {
      logType: 'webhook',
      eventName,
      actorEmail: dest,
      statusCode,
      payload: {
        destination: dest,
        event: eventName,
        version: apiVersion,
        attempts: 1,
        ...payload,
      },
    });
    results.push({ destination: dest, statusCode });
    return results;
  }

  for (const target of targets) {
    const url = target.configKey.trim();
    let code = 200;
    let errText = '';
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CheetahCheckout-Topic': eventName,
          'X-Shopify-API-Version': apiVersion,
        },
        body: JSON.stringify({ event: eventName, shop: store.shopify_domain, ...payload }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      code = res.status;
    } catch (err) {
      code = 500;
      errText = err.message || 'Delivery failed';
    }

    await appendStoreLog(store.id, {
      logType: 'webhook',
      eventName,
      actorEmail: url,
      statusCode: code,
      payload: {
        destination: url,
        integrationName: target.name,
        event: eventName,
        version: apiVersion,
        attempts: 1,
        ...(errText ? { error: errText } : {}),
        ...payload,
      },
    });
    results.push({ destination: url, statusCode: code });
  }

  return results;
}

export async function fetchStoreWorkspaceBundle(user) {
  const store = await ensureMerchantStore(user);
  if (!store || store.missingSchema) {
    return { missingSchema: true, store: null };
  }

  const [moduleConfigs, apiKeysRes, teamRes, activityRes, webhookRes, billingRes] = await Promise.all([
    getAllStoreModuleConfigs(store.id),
    supabase
      .from('store_api_keys')
      .select('id, label, key_prefix, is_active, last_used_at, created_at')
      .eq('store_id', store.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('store_team_members')
      .select('id, name, email, role, status, created_at')
      .eq('store_id', store.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('store_logs')
      .select('id, log_type, event_name, actor_email, status_code, payload, created_at')
      .eq('store_id', store.id)
      .eq('log_type', 'activity')
      .neq('event_name', 'checkout:session_meta')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('store_logs')
      .select('id, log_type, event_name, actor_email, status_code, payload, created_at')
      .eq('store_id', store.id)
      .eq('log_type', 'webhook')
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('store_billing_ledger')
      .select('id, entry_type, orders_count, gmv_inr, amount_inr, balance_after_inr, description, created_at')
      .eq('store_id', store.id)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  const safeModuleConfigs = {
    ...(moduleConfigs || {}),
    payment_gateways: sanitizePaymentGatewaysForClient(moduleConfigs?.payment_gateways || {}),
  };

  return {
    missingSchema: false,
    store: sanitizeStoreForClient(store),
    moduleConfigs: safeModuleConfigs,
    apiKeys: apiKeysRes.data || [],
    teamUsers: teamRes.data || [],
    activityLogs: activityRes.data || [],
    webhookLogs: webhookRes.data || [],
    billingLedger: billingRes.data || [],
  };
}
