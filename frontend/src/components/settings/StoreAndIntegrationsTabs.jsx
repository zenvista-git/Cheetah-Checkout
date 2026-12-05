import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Info,
  KeyRound,
  Link2,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
  Store,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { INDIA_TAX_REGIONS } from '../../services/settingsApi';
import {
  fetchShopifyScriptTagStatus,
  installShopifyScriptTag,
  uninstallShopifyScriptTag,
} from '../../services/checkoutApi';

/* ------------------------- 1. STORE DETAILS TAB ------------------------- */
export function StoreDetailsTab({
  storeDetails,
  onUpdateStoreDetails,
  onOpenShopifyConnect,
  onNavigateTab,
}) {
  const [showAdminToken, setShowAdminToken] = useState(false);
  const [showSfToken, setShowSfToken] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  const [editBusinessOpen, setEditBusinessOpen] = useState(false);
  const [bizForm, setBizForm] = useState({});

  const [contactModal, setContactModal] = useState(null); // null | {} | contact
  const [contactForm, setContactForm] = useState({ name: '', role: '', email: '', phone: '' });

  const [scriptTagInfo, setScriptTagInfo] = useState(null);
  const [scriptBusy, setScriptBusy] = useState(false);
  const [scriptMsg, setScriptMsg] = useState('');

  useEffect(() => {
    if (!storeDetails.shopifyConnected) {
      setScriptTagInfo(null);
      return;
    }
    let active = true;
    fetchShopifyScriptTagStatus()
      .then((res) => {
        if (active) setScriptTagInfo(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [storeDetails.shopifyConnected, storeDetails.shopifyDomain]);

  const handleEnableOnShopifyTheme = async () => {
    setScriptBusy(true);
    setScriptMsg('');
    try {
      const res = await installShopifyScriptTag();
      if (res?.supported === false) {
        const editorUrl =
          res.themeEditorUrl ||
          scriptTagInfo?.themeEditorUrl ||
          `https://${shopDomain}/admin/themes/current/editor?context=apps`;
        window.open(editorUrl, '_blank', 'noopener,noreferrer');
        setScriptMsg(
          'Shopify Theme Editor opened — switch ON "Cheetah 1-Click Checkout" under App Embeds and click Save.'
        );
        return;
      }
      setScriptMsg(
        res.alreadyInstalled
          ? '1-Click Checkout is already active on your Shopify storefront!'
          : '1-Click Checkout enabled on your Shopify storefront!'
      );
      const refreshed = await fetchShopifyScriptTagStatus();
      setScriptTagInfo(refreshed);
    } catch (err) {
      setScriptMsg(err.message || 'Unable to enable theme embed.');
    } finally {
      setScriptBusy(false);
    }
  };

  const handleUninstallScriptTag = async () => {
    setScriptBusy(true);
    setScriptMsg('');
    try {
      await uninstallShopifyScriptTag();
      setScriptMsg('Removed CheetahCheckout ScriptTag from Shopify.');
      const refreshed = await fetchShopifyScriptTagStatus();
      setScriptTagInfo(refreshed);
    } catch (err) {
      setScriptMsg(err.message || 'Failed to uninstall ScriptTag.');
    } finally {
      setScriptBusy(false);
    }
  };

  const handleCopy = async (id, val) => {
    try {
      await navigator.clipboard.writeText(String(val || ''));
    } catch {
      // ignore clipboard restrictions
    }
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  const maskToken = (tok, visible) => {
    if (!tok) return 'Not connected';
    if (visible) return tok;
    const tail = tok.slice(-6);
    return `${'•'.repeat(24)}${tail}`;
  };

  const openEditBusiness = () => {
    setBizForm({
      tradeName: storeDetails.tradeName,
      legalName: storeDetails.legalName,
      category: storeDetails.category,
      registrationType: storeDetails.registrationType,
      gstCompanyName: storeDetails.gstCompanyName,
      gstin: storeDetails.gstin,
      address: storeDetails.address,
    });
    setEditBusinessOpen(true);
  };

  const saveBusinessDetails = (e) => {
    e.preventDefault();
    onUpdateStoreDetails(bizForm, 'Updated business detail');
    setEditBusinessOpen(false);
  };

  const openContactModal = (cnt = null) => {
    setContactModal(cnt || {});
    setContactForm({
      name: cnt?.name || '',
      role: cnt?.role || 'Finance',
      email: cnt?.email || '',
      phone: cnt?.phone || '',
    });
  };

  const saveContact = (e) => {
    e.preventDefault();
    if (!contactForm.name.trim()) return;
    const initials = contactForm.name
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    const list = [...(storeDetails.contacts || [])];
    if (contactModal?.id) {
      const idx = list.findIndex((c) => c.id === contactModal.id);
      if (idx >= 0) list[idx] = { ...list[idx], ...contactForm, initials };
    } else {
      list.push({ id: `cnt-${Date.now()}`, ...contactForm, initials });
    }
    onUpdateStoreDetails({ contacts: list }, 'Updated finance billing contact');
    setContactModal(null);
  };

  const removeContact = (id) => {
    const next = (storeDetails.contacts || []).filter((c) => c.id !== id);
    onUpdateStoreDetails({ contacts: next }, 'Removed finance billing contact');
  };

  const shopDomain = storeDetails.shopifyDomain || '';
  const adminTokenVal = storeDetails.adminTokenMasked || storeDetails.adminApiToken || '';
  const storefrontTokenVal = storeDetails.storefrontTokenMasked || storeDetails.storefrontApiToken || '';

  return (
    <div className="space-y-5">
      {/* Card 1: Store & Shopify Connection + Credentials */}
      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2B1600]/8 pb-4">
          <div className="flex items-center gap-2.5">
            <h3 className="font-arch text-base font-black text-[#2B1600]">Store &amp; Shopify Connection</h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold ${
                storeDetails.shopifyConnected
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-amber-100 text-amber-800 border border-amber-200'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  storeDetails.shopifyConnected ? 'bg-emerald-600' : 'bg-amber-600'
                }`}
              />
              {storeDetails.shopifyConnected ? 'Shopify Connected' : 'Not Connected'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {storeDetails.shopifyConnected && (
              <a
                href={`https://${shopDomain}/admin`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFB37F] bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#2B1600] hover:bg-white"
              >
                <span>Open My Store</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#A76F2E]" />
              </a>
            )}
            <button
              type="button"
              onClick={onOpenShopifyConnect}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-4 py-1.5 text-xs font-bold text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F] transition-all hover:-translate-y-0.5"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>{storeDetails.shopifyConnected ? 'Connect / Manage Shopify Store' : 'Connect to your Store'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
          <div className="flex items-start gap-2.5">
            <Store className="mt-0.5 h-4 w-4 text-[#A76F2E]" />
            <div>
              <p className="text-[0.6875rem] font-semibold text-[#2B1600]/55">Store Name</p>
              <p className="font-bold text-[#2B1600]">{storeDetails.storeName || 'Not set'}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Globe className="mt-0.5 h-4 w-4 text-[#A76F2E]" />
            <div>
              <p className="text-[0.6875rem] font-semibold text-[#2B1600]/55">Store URL</p>
              {storeDetails.storeUrl ? (
                <a
                  href={`https://${storeDetails.storeUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-semibold text-[#0284C7] hover:underline"
                >
                  {storeDetails.storeUrl}
                </a>
              ) : (
                <p className="text-xs text-[#2B1600]/45">Connect Shopify to sync URL</p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Link2 className="mt-0.5 h-4 w-4 text-[#A76F2E]" />
            <div>
              <p className="text-[0.6875rem] font-semibold text-[#2B1600]/55">Shopify Domain Name</p>
              <p className="font-mono font-bold text-[#2B1600]">
                {shopDomain || 'Not connected yet'}
              </p>
            </div>
          </div>

          {storeDetails.shopifyConnectedAt && (
            <div className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 text-emerald-600" />
              <div>
                <p className="text-[0.6875rem] font-semibold text-[#2B1600]/55">Last Authorized</p>
                <p className="font-mono text-xs font-semibold text-[#2B1600]/80">
                  {storeDetails.shopifyConnectedAt}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Credentials */}
        <div className="border-t border-[#2B1600]/8 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#A76F2E]">Credentials</p>
            <span className="text-[0.6875rem] text-[#2B1600]/55">
              OAuth tokens are exchanged server-side &amp; masked here
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4]/70 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[0.6875rem] font-bold text-[#2B1600]/65">
                <span className="inline-flex items-center gap-1">
                  <KeyRound className="h-3 w-3 text-[#A76F2E]" />
                  Admin API Access Token
                </span>
                {adminTokenVal && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy('adm', adminTokenVal)}
                      className="cursor-pointer text-[#A76F2E] hover:text-[#2B1600]"
                      title="Copy masked preview"
                    >
                      {copiedKey === 'adm' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAdminToken((v) => !v)}
                      className="cursor-pointer text-[#2B1600]/60 hover:text-[#2B1600]"
                      title="Toggle visibility"
                    >
                      {showAdminToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                )}
              </div>
              <p className="font-mono text-xs text-[#2B1600] break-all">
                {maskToken(adminTokenVal, showAdminToken)}
              </p>
            </div>

            <div className="rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4]/70 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[0.6875rem] font-bold text-[#2B1600]/65">
                <span className="inline-flex items-center gap-1">
                  <KeyRound className="h-3 w-3 text-[#A76F2E]" />
                  Storefront API Access Token
                </span>
                {storefrontTokenVal && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy('sf', storefrontTokenVal)}
                      className="cursor-pointer text-[#A76F2E] hover:text-[#2B1600]"
                      title="Copy masked preview"
                    >
                      {copiedKey === 'sf' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSfToken((v) => !v)}
                      className="cursor-pointer text-[#2B1600]/60 hover:text-[#2B1600]"
                      title="Toggle visibility"
                    >
                      {showSfToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                )}
              </div>
              <p className="font-mono text-xs text-[#2B1600] break-all">
                {maskToken(storefrontTokenVal, showSfToken)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Card 1B: 1-Click Checkout Storefront Activation (Public Merchant UX) */}
      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2B1600]/8 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2B1600] text-[#CFB37F]">
              <Zap className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-arch text-base font-black text-[#2B1600]">
                  1-Click Storefront Checkout
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.625rem] font-bold ${
                    storeDetails.shopifyConnected
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-100 text-amber-800 border border-amber-200'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      storeDetails.shopifyConnected ? 'bg-emerald-600' : 'bg-amber-600'
                    }`}
                  />
                  {scriptTagInfo?.installed
                    ? 'Active on Storefront'
                    : storeDetails.shopifyConnected
                    ? 'Ready to Enable'
                    : 'Connect Store First'}
                </span>
              </div>
              <p className="text-xs text-[#2B1600]/60">
                Automatically replaces Shopify Checkout &amp; Buy Now buttons with your branded 1-Click Drawer.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {storeDetails.shopifyConnected && (
              <Link
                to={`/checkout/${encodeURIComponent(shopDomain)}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>Preview Live Checkout</span>
              </Link>
            )}
            {storeDetails.shopifyConnected && (
              scriptTagInfo?.installed ? (
                <button
                  type="button"
                  disabled={scriptBusy}
                  onClick={handleUninstallScriptTag}
                  className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  {scriptBusy ? 'Updating...' : 'Disable on Store'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={scriptBusy}
                  onClick={handleEnableOnShopifyTheme}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-4 py-1.5 text-xs font-bold text-[#CFB37F] hover:opacity-95 disabled:opacity-50"
                >
                  <span>{scriptBusy ? 'Opening...' : 'Enable in Shopify Theme'}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )
            )}
          </div>
        </div>

        {scriptMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
            {scriptMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-3.5 space-y-1">
            <p className="font-bold text-[#2B1600]">1. Store Synced</p>
            <p className="text-[#2B1600]/65">
              Products, Shopify coupons, shipping zones &amp; taxes automatically sync with{' '}
              <strong className="text-[#2B1600]">{shopDomain || 'your store'}</strong>.
            </p>
          </div>
          <div className="rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-3.5 space-y-1">
            <p className="font-bold text-[#2B1600]">2. One-Click Theme Toggle</p>
            <p className="text-[#2B1600]/65">
              Click <strong>Enable in Shopify Theme</strong> to jump straight to App Embeds and turn on CheetahCheckout — no code needed.
            </p>
          </div>
          <div className="rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-3.5 space-y-1">
            <p className="font-bold text-[#2B1600]">3. Instant Test Mode</p>
            <p className="text-[#2B1600]/65">
              Click <strong>Preview Live Checkout</strong> anytime to test real orders, OTP login, RTO rules &amp; payments.
            </p>
          </div>
        </div>
      </section>

      {/* Card 2: Business Details */}
      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-arch text-base font-black text-[#2B1600]">Business Details</h3>
            <p className="text-xs text-[#2B1600]/60">Comprehensive information about the business &amp; GST entity.</p>
          </div>
          <button
            type="button"
            onClick={openEditBusiness}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFB37F] bg-[#FAF8F4] px-3.5 py-1.5 text-xs font-bold text-[#2B1600] hover:bg-[#2B1600] hover:text-[#CFB37F]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
          {[
            ['Trade Name', storeDetails.tradeName, Building2],
            ['Legal Name', storeDetails.legalName, Building2],
            ['Category', storeDetails.category, FileText],
            ['Registration Type', storeDetails.registrationType, FileText],
            ['Company Name on GST', storeDetails.gstCompanyName, Building2],
            ['GSTIN', storeDetails.gstin, FileText],
          ].map(([label, val, Icon]) => (
            <div key={label} className="flex items-start gap-2.5">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#A76F2E]" />
              <div>
                <p className="text-[0.6875rem] font-semibold text-[#2B1600]/55">{label}</p>
                <p className="font-bold text-[#2B1600] font-mono text-xs sm:text-sm">{val}</p>
              </div>
            </div>
          ))}

          <div className="md:col-span-2 flex items-start gap-2.5 pt-1 border-t border-[#2B1600]/8">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#A76F2E]" />
            <div>
              <p className="text-[0.6875rem] font-semibold text-[#2B1600]/55">Registered Address</p>
              <p className="text-xs sm:text-sm font-medium text-[#2B1600]">{storeDetails.address}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Card 3: Finance Point of Contact for Billing */}
      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-arch text-base font-black text-[#2B1600]">
              Finance Point of Contact for Billing
            </h3>
            <p className="text-xs text-[#2B1600]/60">
              The individuals managing all billing and financial matters.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openContactModal()}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#CFB37F] bg-[#FAF8F4] px-3.5 py-1.5 text-xs font-bold text-[#2B1600] hover:bg-[#2B1600] hover:text-[#CFB37F]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add contact</span>
          </button>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] px-3.5 py-2 text-xs text-[#2B1600]/75">
          <Info className="h-3.5 w-3.5 shrink-0 text-[#A76F2E]" />
          <span>
            Adding a contact here does not give dashboard access — add users in{' '}
            <button
              type="button"
              onClick={() => onNavigateTab('users')}
              className="cursor-pointer font-bold text-[#2B1600] underline hover:text-[#A76F2E]"
            >
              Users &amp; Permissions
            </button>
            .
          </span>
        </div>

        <div className="space-y-3">
          {(storeDetails.contacts || []).map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4]/55 p-4"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2B1600] text-xs font-bold text-[#CFB37F]">
                  {c.initials}
                </span>
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-sm text-[#2B1600]">{c.name}</p>
                  <p className="text-[#A76F2E] font-semibold">{c.role}</p>
                  <p className="text-[#2B1600]/70">Email: {c.email}</p>
                  <p className="font-mono text-[#2B1600]/70">Phone: {c.phone}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openContactModal(c)}
                  className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white p-1.5 text-[#2B1600]/75 hover:border-[#CFB37F]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeContact(c.id)}
                  className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white p-1.5 text-[#2B1600]/75 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Edit Business Details Modal */}
      {editBusinessOpen &&
        createPortal(
          <div
            onClick={() => setEditBusinessOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/60 p-4 backdrop-blur-xs"
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={saveBusinessDetails}
              className="w-full max-w-lg overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-[#2B1600] px-6 py-4 text-[#CFB37F]">
                <h3 className="font-arch text-lg font-black">Edit Business Details</h3>
                <button type="button" onClick={() => setEditBusinessOpen(false)} className="cursor-pointer p-1">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  ['tradeName', 'Trade Name'],
                  ['legalName', 'Legal Name'],
                  ['gstCompanyName', 'Company Name on GST'],
                  ['gstin', 'GSTIN'],
                  ['category', 'Category'],
                  ['registrationType', 'Registration Type'],
                ].map(([k, lbl]) => (
                  <label key={k} className="block font-bold text-[#2B1600]">
                    {lbl}
                    <input
                      type="text"
                      value={bizForm[k] || ''}
                      onChange={(e) => setBizForm((p) => ({ ...p, [k]: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 outline-none focus:border-[#CFB37F]"
                    />
                  </label>
                ))}
                <label className="sm:col-span-2 block font-bold text-[#2B1600]">
                  Address
                  <textarea
                    rows={2}
                    value={bizForm.address || ''}
                    onChange={(e) => setBizForm((p) => ({ ...p, address: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 outline-none focus:border-[#CFB37F]"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#2B1600]/10 px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => setEditBusinessOpen(false)}
                  className="cursor-pointer rounded-xl border border-[#2B1600]/15 px-4 py-2 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#2B1600] px-5 py-2 text-xs font-bold text-[#CFB37F]"
                >
                  Save Business Details
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Add / Edit Contact Modal */}
      {contactModal !== null &&
        createPortal(
          <div
            onClick={() => setContactModal(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/60 p-4 backdrop-blur-xs"
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={saveContact}
              className="w-full max-w-md overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-[#2B1600] px-6 py-4 text-[#CFB37F]">
                <h3 className="font-arch text-lg font-black">
                  {contactModal.id ? 'Edit Finance Contact' : 'Add Finance Contact'}
                </h3>
                <button type="button" onClick={() => setContactModal(null)} className="cursor-pointer p-1">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                {[
                  ['name', 'Full Name', 'text'],
                  ['role', 'Role / Department', 'text'],
                  ['email', 'Email', 'email'],
                  ['phone', 'Phone', 'text'],
                ].map(([k, lbl, t]) => (
                  <label key={k} className="block font-bold text-[#2B1600]">
                    {lbl}
                    <input
                      type={t}
                      required={k === 'name' || k === 'email'}
                      value={contactForm[k]}
                      onChange={(e) => setContactForm((p) => ({ ...p, [k]: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 outline-none focus:border-[#CFB37F]"
                    />
                  </label>
                ))}
              </div>
              <div className="flex justify-end gap-2 border-t border-[#2B1600]/10 px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => setContactModal(null)}
                  className="cursor-pointer rounded-xl border border-[#2B1600]/15 px-4 py-2 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#2B1600] px-5 py-2 text-xs font-bold text-[#CFB37F]"
                >
                  Save Contact
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}

/* ------------------------- 2. PAYMENTS TAB ------------------------- */
export function PaymentsGatewayTab({
  paymentsConfig,
  onUpdatePayments,
  onTestGateway,
  onOpenCustomizationPayments,
}) {
  const [configGateway, setConfigGateway] = useState(null);
  const [gwKey, setGwKey] = useState('');
  const [gwSecret, setGwSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [gwEnv, setGwEnv] = useState('SANDBOX');
  const [gwActive, setGwActive] = useState(false);
  const [clearSecret, setClearSecret] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testBanner, setTestBanner] = useState(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const domestic = (paymentsConfig.gateways || []).filter((g) => !g.intl);
  const intl = (paymentsConfig.gateways || []).filter((g) => g.intl);
  const activeNames = (paymentsConfig.gateways || []).filter((g) => g.active).map((g) => g.name);

  const openConfig = (gw) => {
    setConfigGateway(gw);
    setGwKey(gw.keyId || '');
    setGwSecret('');
    setShowSecret(false);
    setGwEnv(gw.environment === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX');
    setGwActive(Boolean(gw.active));
    setClearSecret(false);
    setTestBanner(
      gw.lastTestMessage
        ? { ok: gw.lastTestOk !== false, text: gw.lastTestMessage }
        : null
    );
  };

  const handleTestConnection = async () => {
    if (!onTestGateway || !configGateway || testing) return;
    setTesting(true);
    setTestBanner(null);
    try {
      const res = await onTestGateway({
        gatewayId: configGateway.id,
        keyId: gwKey.trim(),
        keySecret: gwSecret.trim(),
        environment: gwEnv,
      });
      setTestBanner({ ok: Boolean(res.connected), text: res.message || 'Connection checked.' });
    } catch (err) {
      setTestBanner({ ok: false, text: err.message || 'Connection test failed.' });
    } finally {
      setTesting(false);
    }
  };

  const saveGateway = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const nextGateways = (paymentsConfig.gateways || []).map((g) =>
        g.id === configGateway.id
          ? {
              ...g,
              keyId: gwKey.trim(),
              ...(gwSecret.trim() ? { keySecret: gwSecret.trim() } : {}),
              ...(clearSecret ? { clearSecret: true } : {}),
              environment: gwEnv,
              active: gwActive,
            }
          : g
      );
      await onUpdatePayments(
        { gateways: nextGateways },
        `Configured ${configGateway.name} (${gwEnv}) payment gateway`
      );
      setConfigGateway(null);
    } finally {
      setSaving(false);
    }
  };

  const copyWebhookUrl = async (url) => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // clipboard fallback
    }
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  const updateRouting = (modeKey, gwName) => {
    onUpdatePayments(
      { routing: { ...(paymentsConfig.routing || {}), [modeKey]: gwName } },
      `Routed ${modeKey.toUpperCase()} payments via ${gwName}`
    );
  };

  const renderGatewayCard = (gw) => (
    <div
      key={gw.id}
      className={`rounded-2xl border p-4 transition-all space-y-3 ${
        gw.active
          ? 'border-emerald-400 bg-emerald-50/35 shadow-xs'
          : 'border-[#2B1600]/10 bg-white hover:border-[#CFB37F]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-arch text-sm font-black text-[#2B1600]">{gw.name}</span>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[0.625rem] font-bold ${
            gw.active
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
              : 'bg-stone-100 text-stone-600'
          }`}
        >
          {gw.active ? 'Active' : 'Inactive'}
        </span>
      </div>

      {gw.id === 'cashfree' && (
        <div className="flex flex-wrap items-center gap-1.5 text-[0.625rem] font-bold">
          <span
            className={`rounded-md px-2 py-0.5 ${
              gw.environment === 'PRODUCTION'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-sky-100 text-sky-800'
            }`}
          >
            {gw.environment === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX FREE'}
          </span>
          {gw.hasSecret && gw.keyId ? (
            <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-800">
              Own Merchant Keys
            </span>
          ) : gw.usingPlatformSandbox || gw.platformFallbackAvailable ? (
            <span className="rounded-md bg-[#FAF8F4] border border-[#CFB37F]/50 px-2 py-0.5 text-[#A76F2E]">
              Platform Sandbox Connected
            </span>
          ) : (
            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-stone-600">
              Keys Not Set
            </span>
          )}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => openConfig(gw)}
          className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#A76F2E] hover:text-[#2B1600]"
        >
          <span>Configure</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {domestic.map(renderGatewayCard)}
      </div>

      <div className="space-y-3 pt-2">
        <p className="text-xs font-bold uppercase tracking-wider text-[#A76F2E]">International Providers</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {intl.map(renderGatewayCard)}
        </div>
      </div>

      {/* Payment Methods Routing Table */}
      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-3">
        <h3 className="font-arch text-base font-black text-[#2B1600]">Payment Methods Routing</h3>
        <div className="divide-y divide-[#2B1600]/8">
          {[
            ['upi', 'UPI / QR Code'],
            ['emi', 'EMIs'],
            ['cards', 'Debit/Credit cards'],
            ['wallets', 'Wallets'],
            ['payLater', 'Pay Later'],
            ['netbanking', 'Netbanking'],
          ].map(([key, label]) => (
            <div key={key} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#2B1600]">
                <CreditCard className="h-4 w-4 text-[#A76F2E]" />
                <span>{label}</span>
              </div>
              <select
                value={paymentsConfig.routing?.[key] || activeNames[0] || 'Cashfree Payments'}
                onChange={(e) => updateRouting(key, e.target.value)}
                className="w-48 cursor-pointer rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#2B1600] outline-none"
              >
                {(paymentsConfig.gateways || []).map((g) => (
                  <option key={g.id} value={g.name}>
                    {g.name} {g.active ? '(Active)' : ''}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </section>

      {/* Payment methods visibility link */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFB37F] bg-[#FAF8F4] px-5 py-4">
        <div>
          <p className="text-xs sm:text-sm font-bold text-[#2B1600]">Payment methods visibility</p>
          <p className="text-xs text-[#2B1600]/65">
            You can manage your payment provider&apos;s order and visibility inside Customization.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCustomizationPayments}
          className="cursor-pointer rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
        >
          Manage Visibility
        </button>
      </div>

      {configGateway &&
        createPortal(
          <div
            onClick={() => setConfigGateway(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/60 p-4 backdrop-blur-xs"
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={saveGateway}
              className="w-full max-w-md overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-[#2B1600] px-6 py-4 text-[#CFB37F]">
                <h3 className="font-arch text-lg font-black">Configure {configGateway.name}</h3>
                <button type="button" onClick={() => setConfigGateway(null)} className="cursor-pointer p-1">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 space-y-4 text-xs">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-4 py-3 font-bold text-[#2B1600]">
                  <span>Enable {configGateway.name} Gateway</span>
                  <input
                    type="checkbox"
                    checked={gwActive}
                    onChange={(e) => setGwActive(e.target.checked)}
                    className="h-4 w-4 accent-[#2B1600]"
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="block font-bold text-[#2B1600]">Environment Mode</span>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'SANDBOX', label: 'Sandbox (Free Test)' },
                      { id: 'PRODUCTION', label: 'Production (Live)' },
                    ].map((envOpt) => (
                      <button
                        key={envOpt.id}
                        type="button"
                        onClick={() => setGwEnv(envOpt.id)}
                        className={`cursor-pointer rounded-xl border px-3 py-2 font-bold transition-all ${
                          gwEnv === envOpt.id
                            ? 'border-[#2B1600] bg-[#2B1600] text-[#CFB37F]'
                            : 'border-[#2B1600]/15 bg-[#FAF8F4] text-[#2B1600]/75 hover:border-[#CFB37F]'
                        }`}
                      >
                        {envOpt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block font-bold text-[#2B1600]">
                  Merchant App ID / Client ID
                  <input
                    type="text"
                    value={gwKey}
                    onChange={(e) => setGwKey(e.target.value)}
                    placeholder={
                      configGateway.id === 'cashfree'
                        ? 'TEST... (or leave blank to use Platform Sandbox)'
                        : `Enter ${configGateway.name} Client ID`
                    }
                    className="mt-1.5 w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 font-mono outline-none focus:border-[#CFB37F]"
                  />
                </label>

                <label className="block font-bold text-[#2B1600]">
                  <span className="flex items-center justify-between">
                    <span>Client Secret Key (AES-256 Encrypted)</span>
                    {configGateway.hasSecret && !clearSecret && (
                      <button
                        type="button"
                        onClick={() => {
                          setClearSecret(true);
                          setGwKey('');
                          setGwSecret('');
                        }}
                        className="cursor-pointer text-[0.6875rem] font-bold text-rose-600 hover:underline"
                      >
                        Reset to Platform Sandbox
                      </button>
                    )}
                  </span>
                  <div className="relative mt-1.5">
                    <input
                      type={showSecret ? 'text' : 'password'}
                      value={gwSecret}
                      onChange={(e) => {
                        setGwSecret(e.target.value);
                        setClearSecret(false);
                      }}
                      placeholder={
                        configGateway.hasSecret && !clearSecret
                          ? '•••• Configured (leave blank to keep existing)'
                          : 'Enter Secret Key (cfsk_...)'
                      }
                      className="w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 pr-9 font-mono outline-none focus:border-[#CFB37F]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecret((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[#2B1600]/45 hover:text-[#2B1600]"
                    >
                      {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>

                {configGateway.id === 'cashfree' && configGateway.webhookUrl && (
                  <div className="rounded-xl border border-[#CFB37F]/40 bg-[#FAF8F4] p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#2B1600]">Cashfree Webhook URL</span>
                      <button
                        type="button"
                        onClick={() => copyWebhookUrl(configGateway.webhookUrl)}
                        className="inline-flex cursor-pointer items-center gap-1 font-bold text-[#A76F2E] hover:text-[#2B1600]"
                      >
                        {copiedWebhook ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <p className="break-all font-mono text-[0.6875rem] text-[#2B1600]/70">
                      {configGateway.webhookUrl}
                    </p>
                  </div>
                )}

                {testBanner && (
                  <div
                    className={`rounded-xl border px-3 py-2.5 font-bold ${
                      testBanner.ok
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    {testBanner.text}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2B1600]/10 px-5 py-3.5">
                {configGateway.id === 'cashfree' ? (
                  <button
                    type="button"
                    disabled={testing}
                    onClick={handleTestConnection}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFB37F] bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#2B1600] hover:bg-white disabled:opacity-50"
                  >
                    {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5 text-[#A76F2E]" />}
                    <span>{testing ? 'Testing...' : 'Test Cashfree'}</span>
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfigGateway(null)}
                    className="cursor-pointer rounded-xl border border-[#2B1600]/15 px-4 py-2 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="cursor-pointer rounded-xl bg-[#2B1600] px-5 py-2 text-xs font-bold text-[#CFB37F] disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save Gateway'}
                  </button>
                </div>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}

/* ------------------------- 3. TAXES & DUTIES TAB ------------------------- */
export function TaxesDutiesTab({ taxesConfig, onUpdateTaxes }) {
  const [regionPage, setRegionPage] = useState(1);
  const [overrideModal, setOverrideModal] = useState(false);
  const [ovCollection, setOvCollection] = useState('Perfume Bottles');
  const [ovRate, setOvRate] = useState(12);

  const perPage = 8;
  const totalPages = Math.ceil(INDIA_TAX_REGIONS.length / perPage);
  const visibleRegions = INDIA_TAX_REGIONS.slice((regionPage - 1) * perPage, regionPage * perPage);

  const handleAddOverride = (e) => {
    e.preventDefault();
    const next = [
      ...(taxesConfig.overrides || []),
      { id: `ov-${Date.now()}`, collection: ovCollection, ratePct: Number(ovRate) },
    ];
    onUpdateTaxes({ overrides: next }, `Added ${ovRate}% GST override for ${ovCollection}`);
    setOverrideModal(false);
  };

  return (
    <div className="space-y-5">
      {/* GST Mode & Origin Summary Strip */}
      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-arch text-base font-black text-[#2B1600]">Regional Settings &amp; GST Mode</h3>
            <p className="text-xs text-[#2B1600]/60">
              Base Taxes synchronized with Shopify + IGST / CGST+SGST state calculation rule
            </p>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[0.6875rem] font-bold text-emerald-800">
            Synced with Shopify Taxes
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-3 font-bold text-[#2B1600]">
            Origin Warehouse State
            <input
              type="text"
              value={taxesConfig.originState}
              onChange={(e) => onUpdateTaxes({ originState: e.target.value })}
              className="mt-1.5 w-full rounded-lg border border-[#2B1600]/15 bg-white px-2.5 py-1.5 font-semibold outline-none"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-3 font-bold text-[#2B1600]">
            <span>MRP Includes GST (Tax Inclusive)</span>
            <input
              type="checkbox"
              checked={Boolean(taxesConfig.taxesIncluded)}
              onChange={(e) => onUpdateTaxes({ taxesIncluded: e.target.checked }, 'Updated GST inclusive mode')}
              className="h-4 w-4 accent-[#2B1600]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-3 font-bold text-[#2B1600]">
            <span>Charge GST on Shipping</span>
            <input
              type="checkbox"
              checked={Boolean(taxesConfig.taxOnShipping)}
              onChange={(e) => onUpdateTaxes({ taxOnShipping: e.target.checked }, 'Updated shipping tax setting')}
              className="h-4 w-4 accent-[#2B1600]"
            />
          </label>
        </div>

        {/* Regions Table */}
        <div className="overflow-x-auto rounded-2xl border border-[#2B1600]/10">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#FAF8F4] border-b border-[#2B1600]/10 text-[#A76F2E] font-bold">
                <th className="py-3 px-4">Regions</th>
                <th className="py-3 px-4">Rate</th>
                <th className="py-3 px-4">Tax Type</th>
                <th className="py-3 px-4">Rule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2B1600]/8">
              {visibleRegions.map(([region, rate, typeLabel]) => (
                <tr key={region} className="hover:bg-[#FAF8F4]/55">
                  <td className="py-3 px-4 font-semibold text-[#2B1600]">{region}</td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1 rounded-lg border border-[#2B1600]/15 bg-white px-2.5 py-1 font-mono font-bold text-[#2B1600]">
                      {rate} <span className="text-[#A76F2E]">%</span>
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-[#2B1600]">{typeLabel}</td>
                  <td className="py-3 px-4 text-[#2B1600]/65">
                    {typeLabel.includes('CGST') ? 'Intra-state split GST' : `instead of ${rate}% federal tax`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            disabled={regionPage <= 1}
            onClick={() => setRegionPage((p) => Math.max(1, p - 1))}
            className="cursor-pointer rounded-lg border border-[#2B1600]/12 bg-[#FAF8F4] p-1.5 disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono text-xs font-bold text-[#2B1600] px-2">
            {regionPage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={regionPage >= totalPages}
            onClick={() => setRegionPage((p) => Math.min(totalPages, p + 1))}
            className="cursor-pointer rounded-lg border border-[#2B1600]/12 bg-[#FAF8F4] p-1.5 disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Product Overrides */}
      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-arch text-base font-black text-[#2B1600]">Tax Rates &amp; Product Overrides</h3>
            <p className="text-xs text-[#2B1600]/60">Customize GST slabs (5%, 12%, 18%, 28%) for specific collections.</p>
          </div>
          <button
            type="button"
            onClick={() => setOverrideModal(true)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#CFB37F] bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#2B1600] hover:bg-[#2B1600] hover:text-[#CFB37F]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add override</span>
          </button>
        </div>

        {(taxesConfig.overrides || []).length > 0 && (
          <div className="space-y-2">
            {taxesConfig.overrides.map((ov) => (
              <div
                key={ov.id}
                className="flex items-center justify-between rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] px-4 py-2.5 text-xs"
              >
                <span className="font-bold text-[#2B1600]">{ov.collection}</span>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-black text-[#A76F2E]">{ov.ratePct}% GST</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTaxes({
                        overrides: taxesConfig.overrides.filter((x) => x.id !== ov.id),
                      })
                    }
                    className="cursor-pointer text-rose-600 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {overrideModal &&
        createPortal(
          <div
            onClick={() => setOverrideModal(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/60 p-4 backdrop-blur-xs"
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleAddOverride}
              className="w-full max-w-sm overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-[#2B1600] px-5 py-4 text-[#CFB37F]">
                <h3 className="font-arch text-base font-black">Add GST Collection Override</h3>
                <button type="button" onClick={() => setOverrideModal(false)} className="cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <label className="block font-bold text-[#2B1600]">
                  Collection Name
                  <input
                    type="text"
                    required
                    value={ovCollection}
                    onChange={(e) => setOvCollection(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 outline-none"
                  />
                </label>
                <label className="block font-bold text-[#2B1600]">
                  GST Slab (%)
                  <select
                    value={ovRate}
                    onChange={(e) => setOvRate(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 font-mono font-bold outline-none"
                  >
                    <option value={0}>0% (Exempt)</option>
                    <option value={5}>5% GST</option>
                    <option value={12}>12% GST</option>
                    <option value={18}>18% GST</option>
                    <option value={28}>28% GST</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#2B1600]/10 px-5 py-3">
                <button type="button" onClick={() => setOverrideModal(false)} className="cursor-pointer px-3 py-1.5 text-xs font-bold">
                  Cancel
                </button>
                <button type="submit" className="cursor-pointer rounded-xl bg-[#2B1600] px-4 py-1.5 text-xs font-bold text-[#CFB37F]">
                  Save Override
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}

/* ------------------------- 4. INTEGRATIONS TAB (WITH SHOPIFY PLATFORM CONNECT) ------------------------- */
export function IntegrationsTab({
  integrations,
  storeDetails,
  onUpdateIntegration,
  onOpenShopifyConnect,
}) {
  const [modalItem, setModalItem] = useState(null);
  const [configKey, setConfigKey] = useState('');
  const [enabled, setEnabled] = useState(false);

  const groups = ['Ads & Analytics', 'Coin & Rewards', 'Marketing Automation'];

  const openModal = (item) => {
    setModalItem(item);
    setConfigKey(item.configKey || '');
    setEnabled(item.enabled);
  };

  const saveModal = (e) => {
    e.preventDefault();
    onUpdateIntegration(modalItem.id, { configKey: configKey.trim(), enabled }, modalItem.name);
    setModalItem(null);
  };

  return (
    <div className="space-y-6">
      {groups.map((group) => {
        const items = (integrations.items || []).filter((it) => it.group === group);
        return (
          <section key={group} className="space-y-2.5">
            <h3 className="font-arch text-sm font-black text-[#2B1600]">{group}</h3>
            <div className="overflow-hidden rounded-2xl border border-[#2B1600]/10 bg-white divide-y divide-[#2B1600]/8 shadow-xs">
              {items.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => openModal(it)}
                  className="flex w-full cursor-pointer items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-[#FAF8F4]"
                >
                  <span className="text-xs sm:text-sm font-bold text-[#2B1600]">{it.name}</span>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold ${
                        it.enabled
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {it.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#2B1600]/45" />
                  </div>
                </button>
              ))}
            </div>
          </section>
        );
      })}

      {/* Platform -> Shopify Connect to your Store */}
      <section className="space-y-2.5">
        <h3 className="font-arch text-sm font-black text-[#2B1600]">Platform</h3>
        <div className="rounded-2xl border border-[#CFB37F] bg-white p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2B1600] text-emerald-400">
              <Store className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <p className="font-arch text-base font-black text-[#2B1600]">Shopify</p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[0.625rem] font-bold ${
                    storeDetails.shopifyConnected
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-100 text-amber-800 border border-amber-200'
                  }`}
                >
                  {storeDetails.shopifyConnected ? 'Connected' : 'Not Connected'}
                </span>
              </div>
              <p className="font-mono text-xs text-[#2B1600]/65">
                {storeDetails.shopifyConnected
                  ? `${storeDetails.shopifyDomain} • Redirect & manage OAuth scopes`
                  : 'Connect your Shopify store to sync orders, products, taxes & 1-Click Checkout'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenShopifyConnect}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] transition-all hover:-translate-y-0.5"
          >
            <span>{storeDetails.shopifyConnected ? 'Manage / Connect Store' : 'Connect to your Store'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {modalItem &&
        createPortal(
          <div
            onClick={() => setModalItem(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/60 p-4 backdrop-blur-xs"
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={saveModal}
              className="w-full max-w-md overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-[#2B1600] px-5 py-4 text-[#CFB37F]">
                <h3 className="font-arch text-base font-black">Configure {modalItem.name}</h3>
                <button type="button" onClick={() => setModalItem(null)} className="cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 space-y-4 text-xs">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-4 py-3 font-bold text-[#2B1600]">
                  <span>Enable {modalItem.name}</span>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#2B1600]"
                  />
                </label>
                <label className="block font-bold text-[#2B1600]">
                  Pixel ID / Measurement ID / Webhook URL
                  <input
                    type="text"
                    value={configKey}
                    onChange={(e) => setConfigKey(e.target.value)}
                    placeholder="Enter tracking ID or webhook URL..."
                    className="mt-1 w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 font-mono outline-none focus:border-[#CFB37F]"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#2B1600]/10 px-5 py-3.5">
                <button type="button" onClick={() => setModalItem(null)} className="cursor-pointer px-4 py-2 text-xs font-bold">
                  Cancel
                </button>
                <button type="submit" className="cursor-pointer rounded-xl bg-[#2B1600] px-5 py-2 text-xs font-bold text-[#CFB37F]">
                  Save Integration
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
