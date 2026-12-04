import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ExternalLink, Link2, RefreshCw, ShieldCheck, Store, X } from 'lucide-react';
import {
  buildShopifyOAuthDescriptor,
  disconnectShopifyStore,
  normalizeShopDomain,
  requestShopifyAuthUrl,
  SHOPIFY_OAUTH_SCOPES,
  syncShopifyStore,
} from '../../services/settingsApi';

export default function ShopifyConnectModal({
  user,
  storeDetails,
  onClose,
  onConnected,
  onDisconnect,
}) {
  const [shopInput, setShopInput] = useState(
    storeDetails?.shopifyDomain || (user?.store_domain?.endsWith('.myshopify.com') ? user.store_domain : '') || ''
  );
  const [customUrl, setCustomUrl] = useState(storeDetails?.storeUrl || '');
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState('');

  const descriptor = useMemo(
    () => buildShopifyOAuthDescriptor({ shopDomain: shopInput }),
    [shopInput]
  );

  const handleConnect = async () => {
    const clean = normalizeShopDomain(shopInput);
    if (!clean || !clean.endsWith('.myshopify.com')) {
      setError('Enter your valid Shopify store domain (e.g. my-brand.myshopify.com).');
      return;
    }

    setError('');
    setConnecting(true);

    try {
      const res = await requestShopifyAuthUrl({
        shopDomain: clean,
        customDomain: customUrl.trim(),
      });

      if (!res?.authUrl) {
        throw new Error('Backend did not return Shopify authorization URL.');
      }

      // Real multi-tenant Shopify OAuth redirect (ZenPost pattern)
      window.location.href = res.authUrl;
    } catch (err) {
      setError(err.message || 'Could not initiate Shopify OAuth connection.');
      setConnecting(false);
    }
  };

  const handleSyncNow = async () => {
    setError('');
    setSyncing(true);
    try {
      const res = await syncShopifyStore();
      if (res?.store) {
        await onConnected?.({
          ...res.store,
          shopifyConnectedAt: res.store.shopifyConnectedAt
            ? new Date(res.store.shopifyConnectedAt).toLocaleString('en-IN')
            : '',
        });
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Could not sync store details from Shopify.');
    } finally {
      setSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    setError('');
    setDisconnecting(true);
    try {
      await disconnectShopifyStore();
      await onDisconnect?.();
    } catch (err) {
      setError(err.message || 'Could not disconnect Shopify store.');
      setDisconnecting(false);
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/65 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-[1.75rem] border border-[#CFB37F]/50 bg-white shadow-2xl"
      >
        {/* Espresso Header */}
        <div className="flex items-center justify-between bg-[#2B1600] px-6 py-4 text-[#FAF8F4]">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#CFB37F]/45 bg-emerald-500/20 text-emerald-300">
              <Store className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="font-arch text-lg font-black text-[#CFB37F]">
                Connect Your Shopify Store
              </h3>
              <p className="text-[0.6875rem] text-[#FAF8F4]/70">
                Multi-tenant Shopify OAuth bound to user ID{' '}
                <span className="font-mono">{user?.id?.slice(0, 8) || 'merchant'}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl p-1.5 text-[#CFB37F]/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#FAF8F4]/40 p-6 space-y-5 text-xs sm:text-sm">
          {storeDetails?.shopifyConnected && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Connected to <strong className="font-mono">{storeDetails.shopifyDomain}</strong>
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleSyncNow}
                  className="inline-flex cursor-pointer items-center gap-1 font-bold text-emerald-800 hover:text-[#2B1600] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
                </button>
                <a
                  href={`https://${storeDetails.shopifyDomain}/admin`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-emerald-800 underline hover:text-[#2B1600]"
                >
                  <span>Open Store Admin</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}

          <div className="space-y-3 rounded-2xl border border-[#2B1600]/10 bg-white p-4">
            <div>
              <label className="block text-xs font-bold text-[#2B1600]">
                Your Shopify Store Domain (`*.myshopify.com`)
              </label>
              <div className="mt-1.5 flex items-center rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/60 px-3 py-2 focus-within:border-[#CFB37F] focus-within:bg-white">
                <Link2 className="h-4 w-4 shrink-0 text-[#A76F2E]" />
                <input
                  type="text"
                  value={shopInput}
                  onChange={(e) => setShopInput(e.target.value)}
                  placeholder="your-brand.myshopify.com"
                  className="ml-2 w-full bg-transparent font-mono text-xs sm:text-sm font-semibold text-[#2B1600] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2B1600]">
                Public Storefront Domain (optional)
              </label>
              <input
                type="text"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="yourbrand.com"
                className="mt-1.5 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/60 px-3 py-2 font-mono text-xs text-[#2B1600] outline-none focus:border-[#CFB37F] focus:bg-white"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-[#CFB37F]/45 bg-[#FAF8F4] p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#2B1600]">
                <ShieldCheck className="h-4 w-4 text-[#A76F2E]" />
                <span>Shopify OAuth Scopes ({SHOPIFY_OAUTH_SCOPES.length})</span>
              </span>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[0.625rem] font-bold text-emerald-700">
                Live OAuth Server Signed
              </span>
            </div>

            <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
              {SHOPIFY_OAUTH_SCOPES.map((sc) => (
                <span
                  key={sc}
                  className="rounded-full border border-[#CFB37F]/50 bg-white px-2.5 py-0.5 font-mono text-[0.625rem] font-bold text-[#A76F2E]"
                >
                  {sc}
                </span>
              ))}
            </div>

            <div className="rounded-xl border border-[#2B1600]/10 bg-white p-2.5 font-mono text-[0.6875rem] text-[#2B1600]/75 break-all">
              <span className="font-bold text-[#2B1600]">Callback URI: </span>
              {descriptor.redirectUri}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2B1600]/10 bg-white px-6 py-4">
          {storeDetails?.shopifyConnected ? (
            <button
              type="button"
              disabled={disconnecting}
              onClick={handleDisconnect}
              className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              {disconnecting ? 'Disconnecting...' : 'Disconnect Store'}
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-[#2B1600]/15 px-3.5 py-2 text-xs font-bold text-[#2B1600]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={connecting}
              onClick={handleConnect}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] transition-all hover:-translate-y-0.5 disabled:opacity-50"
            >
              <span>{connecting ? 'Redirecting to Shopify...' : 'Redirect & Connect Store'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
