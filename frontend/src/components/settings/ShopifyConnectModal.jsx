import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ExternalLink, Link2, ShieldCheck, Store, X } from 'lucide-react';
import {
  buildShopifyOAuthDescriptor,
  normalizeShopDomain,
  SHOPIFY_OAUTH_SCOPES,
} from '../../services/settingsApi';

export default function ShopifyConnectModal({
  user,
  storeDetails,
  onClose,
  onConnected,
  onDisconnect,
}) {
  const [shopInput, setShopInput] = useState(
    storeDetails?.shopifyDomain || user?.store_domain || ''
  );
  const [customUrl, setCustomUrl] = useState(storeDetails?.storeUrl || '');
  const [openExternalAdmin, setOpenExternalAdmin] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');

  const descriptor = useMemo(
    () =>
      buildShopifyOAuthDescriptor({
        shopDomain: shopInput,
        userId: user?.id,
      }),
    [shopInput, user?.id]
  );

  const handleConnect = async () => {
    const clean = normalizeShopDomain(shopInput);
    if (!clean) {
      setError('Enter your Shopify store domain first (e.g. my-brand.myshopify.com).');
      return;
    }

    setError('');
    setConnecting(true);

    // ZenPost OAuth Pattern:
    // - Live mode: redirect browser to Shopify /admin/oauth/authorize?client_id=...&state=<userId_b64>
    // - Frontend/Sandbox mode: optionally open merchant's Shopify store admin & persist masked connection per user.id
    if (descriptor.mode === 'live' && descriptor.authUrl) {
      window.location.href = descriptor.authUrl;
      return;
    }

    if (openExternalAdmin && descriptor.authUrl) {
      window.open(descriptor.authUrl, '_blank', 'noopener,noreferrer');
    }

    const tokenTail = Math.random().toString(36).slice(2, 8).toUpperCase();
    try {
      await onConnected({
        shopifyDomain: clean,
        storeUrl: customUrl.trim() || clean,
        shopifyConnected: true,
        shopifyMode: descriptor.mode,
        shopifyConnectedAt: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        // Note: In production, raw shpat_ stays ONLY in server Supabase `stores` table; UI holds masked suffix only.
        adminTokenMasked: `shpat_${'•'.repeat(20)}${tokenTail}`,
        storefrontTokenMasked: `shpsf_${'•'.repeat(18)}${tokenTail.slice(0, 4)}`,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save store connection.');
    } finally {
      setConnecting(false);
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
                Multi-tenant Shopify OAuth flow bound to merchant ID <span className="font-mono">{user?.id?.slice(0, 8) || 'merchant'}</span>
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

            <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-semibold text-[#2B1600]/80">
              <input
                type="checkbox"
                checked={openExternalAdmin}
                onChange={(e) => setOpenExternalAdmin(e.target.checked)}
                className="h-4 w-4 rounded accent-[#2B1600]"
              />
              <span>Redirect me to my Shopify Store Admin tab when connecting</span>
            </label>
          </div>

          {/* OAuth Architecture Preview (ZenPost-style multi-user binding) */}
          <div className="rounded-2xl border border-[#CFB37F]/45 bg-[#FAF8F4] p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#2B1600]">
                <ShieldCheck className="h-4 w-4 text-[#A76F2E]" />
                <span>Shopify OAuth Scopes &amp; Token Exchange</span>
              </span>
              <span className="rounded-full bg-white border border-[#CFB37F]/60 px-2 py-0.5 font-mono text-[0.625rem] font-bold text-[#A76F2E]">
                {descriptor.mode === 'live' ? 'Live OAuth Ready' : 'Frontend Sandbox Mode'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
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
              onClick={onDisconnect}
              className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              Disconnect Store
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
              <span>Redirect &amp; Connect Store</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
