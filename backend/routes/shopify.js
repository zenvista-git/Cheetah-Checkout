import express from 'express';
import { supabase } from '../config/supabase.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import {
  buildShopifyAuthUrl,
  ensureStorefrontAccessToken,
  exchangeCodeForAccessToken,
  fetchShopifyShopProfile,
  getShopifyClientForUser,
  installStoreScriptTag,
  listStoreScriptTags,
  registerDefaultScriptTag,
  registerDefaultWebhooks,
  uninstallStoreScriptTag,
} from '../services/shopifyClient.js';
import {
  encryptToken,
  encryptTokenBundle,
  getShopifyEnvConfig,
  maskSecretToken,
  normalizeShopDomain,
  verifyOAuthState,
  verifyShopifyOAuthHmac,
  verifyShopifyWebhookHmac,
} from '../services/shopifyCrypto.js';
import {
  appendStoreLog,
  ensureMerchantStore,
  sanitizeStoreForClient,
} from '../services/storeService.js';

const router = express.Router();
export const shopifyWebhookRouter = express.Router();

// GET /api/shopify/status — Current merchant's live Shopify connection summary (masked tokens only)
router.get(
  '/status',
  requireAuth,
  asyncHandler(async (req, res) => {
    const cfg = getShopifyEnvConfig();
    const store = await ensureMerchantStore(req.user);

    return res.json({
      success: true,
      oauthConfigured: cfg.isConfigured,
      redirectUri: cfg.redirectUri,
      configuredScopes: cfg.scopes,
      connection: sanitizeStoreForClient(store),
    });
  })
);

// GET /api/shopify/auth-url?shop=brand.myshopify.com&customDomain=brand.com
router.get(
  '/auth-url',
  requireAuth,
  asyncHandler(async (req, res) => {
    const shopInput = String(req.query.shop || req.user?.store_domain || '').trim();
    const customDomain = String(req.query.customDomain || '').trim();

    if (!shopInput) {
      throw new AppError('Enter your Shopify store domain (*.myshopify.com) first.', {
        statusCode: 400,
        code: 'SHOPIFY_SHOP_REQUIRED',
      });
    }

    await ensureMerchantStore(req.user);
    const result = buildShopifyAuthUrl({
      userId: req.user.id,
      shop: shopInput,
      customDomain,
    });

    return res.json({
      success: true,
      ...result,
    });
  })
);

// GET /api/shopify/callback — Public Shopify OAuth callback
router.get(
  '/callback',
  asyncHandler(async (req, res) => {
    const cfg = getShopifyEnvConfig();
    const settingsRedirectBase = `${cfg.clientUrl}/dashboard/settings/store`;

    try {
      const { code, shop, state, hmac } = req.query;
      if (!code || !shop || !state || !hmac) {
        throw new AppError('Missing required Shopify OAuth callback parameters.', {
          statusCode: 400,
          code: 'SHOPIFY_CALLBACK_INVALID',
        });
      }

      if (!verifyShopifyOAuthHmac(req.query)) {
        throw new AppError('Shopify HMAC verification failed. Request denied.', {
          statusCode: 403,
          code: 'SHOPIFY_HMAC_INVALID',
        });
      }

      const decodedState = verifyOAuthState(String(state));
      const cleanShop = normalizeShopDomain(String(shop));
      if (cleanShop !== decodedState.shop) {
        throw new AppError('Shop mismatch in OAuth callback state.', {
          statusCode: 403,
          code: 'SHOPIFY_SHOP_MISMATCH',
        });
      }

      const tokenData = await exchangeCodeForAccessToken({
        shop: cleanShop,
        code: String(code),
      });
      const { accessToken, refreshToken, expiresIn, refreshTokenExpiresIn, scope } = tokenData;

      const [shopProfile, storefrontToken, webhookResult, scriptTagResult] = await Promise.all([
        fetchShopifyShopProfile({ shop: cleanShop, accessToken }),
        ensureStorefrontAccessToken({ shop: cleanShop, accessToken }),
        registerDefaultWebhooks({ shop: cleanShop, accessToken }),
        registerDefaultScriptTag({ shop: cleanShop, accessToken }),
      ]);

      const { data: existingStore, error: lookupErr } = await supabase
        .from('stores')
        .select('id, custom_domain')
        .eq('owner_user_id', decodedState.userId)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (lookupErr) throw lookupErr;

      const storePatch = {
        owner_user_id: decodedState.userId,
        store_name: shopProfile.storeName || cleanShop,
        shopify_domain: cleanShop,
        custom_domain:
          decodedState.customDomain ||
          existingStore?.custom_domain ||
          shopProfile.customDomain ||
          cleanShop,
        shopify_connected: true,
        shopify_access_token_enc: encryptTokenBundle({
          accessToken,
          refreshToken,
          expiresIn,
          refreshTokenExpiresIn,
        }),
        shopify_storefront_token_enc: storefrontToken ? encryptToken(storefrontToken) : '',
        shopify_scopes: scope,
        shopify_connected_at: new Date().toISOString(),
        origin_state: shopProfile.originState || '',
        currency: shopProfile.currency || 'INR',
        taxes_included: shopProfile.taxesIncluded,
        tax_on_shipping: shopProfile.taxOnShipping,
        is_active: true,
      };

      let savedStoreId = existingStore?.id;
      if (existingStore?.id) {
        const { error: updErr } = await supabase
          .from('stores')
          .update(storePatch)
          .eq('id', existingStore.id);
        if (updErr) throw updErr;
      } else {
        const { data: insData, error: insErr } = await supabase
          .from('stores')
          .insert(storePatch)
          .select('id')
          .single();
        if (insErr) throw insErr;
        savedStoreId = insData?.id;
      }

      // Keep cheetah_users profile store_domain synced
      await supabase
        .from('cheetah_users')
        .update({
          store_domain: cleanShop,
          updated_at: new Date().toISOString(),
        })
        .eq('id', decodedState.userId);

      if (savedStoreId) {
        await appendStoreLog(savedStoreId, {
          logType: 'activity',
          eventName: `Connected Shopify store (${cleanShop})`,
          actorEmail: shopProfile.email || 'shopify-oauth',
          statusCode: 200,
          payload: {
            scopes: scope,
            webhooksRegistered: webhookResult.registered,
            webhooksSkipped: webhookResult.skippedReason,
            scriptTagInstalled: scriptTagResult.installed,
            adminTokenMasked: maskSecretToken(accessToken, 'shpat_'),
          },
        });
      }

      return res.redirect(
        `${settingsRedirectBase}?connected=shopify_success&shop=${encodeURIComponent(cleanShop)}`
      );
    } catch (err) {
      console.error('[shopify/callback] Error:', err.message);
      return res.redirect(
        `${settingsRedirectBase}?shopify_error=${encodeURIComponent(err.message || 'Shopify connection failed')}`
      );
    }
  })
);

// POST /api/shopify/sync — Re-sync store profile, tax defaults & storefront token from live Shopify
router.post(
  '/sync',
  requireAuth,
  asyncHandler(async (req, res) => {
    const client = await getShopifyClientForUser(req.user.id);
    const accessToken = client.accessToken;

    const [profile, sfToken] = await Promise.all([
      fetchShopifyShopProfile({ shop: client.shop, accessToken }),
      ensureStorefrontAccessToken({ shop: client.shop, accessToken }),
    ]);

    const { data: updated, error } = await supabase
      .from('stores')
      .update({
        store_name: profile.storeName,
        custom_domain: client.store.custom_domain || profile.customDomain,
        origin_state: profile.originState || client.store.origin_state,
        currency: profile.currency || 'INR',
        taxes_included: profile.taxesIncluded,
        tax_on_shipping: profile.taxOnShipping,
        ...(sfToken ? { shopify_storefront_token_enc: encryptToken(sfToken) } : {}),
      })
      .eq('id', client.store.id)
      .select('*')
      .single();

    if (error) throw error;

    await appendStoreLog(client.store.id, {
      logType: 'activity',
      eventName: `Synced live Shopify metadata (${client.shop})`,
      actorEmail: req.user.email,
      statusCode: 200,
    });

    return res.json({
      success: true,
      store: sanitizeStoreForClient(updated),
      shopifyProfile: profile,
    });
  })
);

// POST /api/shopify/disconnect — Disconnect merchant's Shopify store & clear tokens
router.post(
  '/disconnect',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    if (!store?.id) {
      throw new AppError('Merchant store record not found.', { statusCode: 404, code: 'STORE_NOT_FOUND' });
    }

    const { data: updated, error } = await supabase
      .from('stores')
      .update({
        shopify_connected: false,
        shopify_access_token_enc: '',
        shopify_storefront_token_enc: '',
        shopify_scopes: '',
      })
      .eq('id', store.id)
      .select('*')
      .single();

    if (error) throw error;

    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: `Disconnected Shopify store (${store.shopify_domain || 'store'})`,
      actorEmail: req.user.email,
      statusCode: 200,
    });

    return res.json({
      success: true,
      store: sanitizeStoreForClient(updated),
    });
  })
);

// GET /api/shopify/script-tag — Check live CheetahCheckout ScriptTag installation status on Shopify
router.get(
  '/script-tag',
  requireAuth,
  asyncHandler(async (req, res) => {
    const cfg = getShopifyEnvConfig();
    const store = await ensureMerchantStore(req.user);
    if (!store?.shopify_connected) {
      return res.json({
        success: true,
        shopifyConnected: false,
        installed: false,
        scriptTag: null,
        recommendedScriptUrl: `${cfg.appUrl}/api/checkout/launcher.js`,
      });
    }

    const result = await listStoreScriptTags(req.user.id);
    return res.json({
      success: true,
      shopifyConnected: true,
      installed: Boolean(result.cheetahTag),
      scriptTag: result.cheetahTag,
      allScriptTagsCount: result.tags.length,
      themeEditorUrl: result.themeEditorUrl,
      recommendedScriptUrl: `${cfg.appUrl}/api/checkout/launcher.js?shop=${encodeURIComponent(result.shop)}`,
      isHttpsAppUrl: cfg.appUrl.startsWith('https://'),
    });
  })
);

// POST /api/shopify/script-tag/install — Install 1-Click Checkout ScriptTag onto merchant Shopify store
router.post(
  '/script-tag/install',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await installStoreScriptTag(req.user.id, {
      scriptUrl: req.body?.scriptUrl,
    });
    const store = await ensureMerchantStore(req.user);
    if (store?.id) {
      await appendStoreLog(store.id, {
        logType: 'activity',
        eventName: `Installed 1-Click Storefront ScriptTag (${result.shop})`,
        actorEmail: req.user.email,
        statusCode: 200,
        payload: { src: result.scriptTag?.src || '' },
      });
    }
    return res.json({ success: true, ...result });
  })
);

// DELETE /api/shopify/script-tag — Uninstall CheetahCheckout ScriptTag from merchant Shopify store
router.delete(
  '/script-tag',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await uninstallStoreScriptTag(req.user.id);
    const store = await ensureMerchantStore(req.user);
    if (store?.id) {
      await appendStoreLog(store.id, {
        logType: 'activity',
        eventName: `Removed 1-Click Storefront ScriptTag (${result.shop})`,
        actorEmail: req.user.email,
        statusCode: 200,
      });
    }
    return res.json({ success: true, ...result });
  })
);

// POST /api/shopify/webhooks/:topic — Mounted with express.raw() BEFORE express.json()
shopifyWebhookRouter.post(
  '/:topic',
  asyncHandler(async (req, res) => {
    const hmacHeader = req.headers['x-shopify-hmac-sha256'] || '';
    const shopHeader = String(req.headers['x-shopify-shop-domain'] || '').trim().toLowerCase();
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));

    if (!verifyShopifyWebhookHmac(rawBody, hmacHeader)) {
      throw new AppError('Invalid Shopify webhook HMAC signature.', {
        statusCode: 401,
        code: 'SHOPIFY_WEBHOOK_HMAC_INVALID',
      });
    }

    let payload = {};
    try {
      payload = JSON.parse(rawBody.toString('utf8') || '{}');
    } catch {
      payload = {};
    }

    const topicSlug = String(req.params.topic || '').trim().toLowerCase();
    const { data: matchedStores } = await supabase
      .from('stores')
      .select('id')
      .eq('shopify_domain', shopHeader);

    for (const row of matchedStores || []) {
      await appendStoreLog(row.id, {
        logType: 'webhook',
        eventName: `shopify:${topicSlug}`,
        actorEmail: shopHeader || 'shopify-webhook',
        statusCode: 200,
        payload: { id: payload?.id || null, name: payload?.name || payload?.title || null },
      });

      if (topicSlug === 'app-uninstalled') {
        await supabase
          .from('stores')
          .update({
            shopify_connected: false,
            shopify_access_token_enc: '',
            shopify_storefront_token_enc: '',
          })
          .eq('id', row.id);
      }
    }

    return res.status(200).json({ received: true });
  })
);

export default router;
