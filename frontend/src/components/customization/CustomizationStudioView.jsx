import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Paintbrush, RefreshCw, RotateCcw, Save, Zap } from 'lucide-react';
import {
  createDefaultCustomization,
  fetchCustomization,
  resetCustomization,
  saveCustomization,
  syncCustomizationFromShopify,
} from '../../services/customizationApi';
import CheckoutLivePreview from './CheckoutLivePreview';
import { GeneralTabPanel, StepConfigTabPanel } from './CustomizationSubTabs';

const TABS = [
  { id: 'general', label: 'General' },
  { id: 'login', label: 'Login' },
  { id: 'address', label: 'Address' },
  { id: 'payments', label: 'Payments' },
];

export default function CustomizationStudioView({ initialTab = 'general', onChangeTab }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [config, setConfig] = useState(() => createDefaultCustomization());
  const [shopifyContext, setShopifyContext] = useState(null);
  const [previewDevice, setPreviewDevice] = useState('mobile'); // 'mobile' | 'desktop'
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    let active = true;
    fetchCustomization()
      .then((res) => {
        if (!active) return;
        if (res?.config) setConfig(res.config);
        if (res?.shopifyContext) setShopifyContext(res.shopifyContext);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    onChangeTab?.(tabId);
  };

  const patchSection = (sectionKey, patch) => {
    setConfig((prev) => ({
      ...prev,
      [sectionKey]: { ...prev[sectionKey], ...patch },
    }));
  };

  const handleSyncShopify = async () => {
    setSyncing(true);
    try {
      const res = await syncCustomizationFromShopify();
      if (res?.config) setConfig(res.config);
      if (res?.shopifyContext) setShopifyContext(res.shopifyContext);
      setSavedNotice('Synced store logo, brand colors & active Shopify theme!');
      setTimeout(() => setSavedNotice(''), 3000);
    } catch (err) {
      setSavedNotice(err.message || 'Could not sync Shopify brand assets.');
      setTimeout(() => setSavedNotice(''), 3000);
    } finally {
      setSyncing(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveCustomization(config);
      setSavedNotice('Theme customization saved for 1-Click Checkout!');
      setTimeout(() => setSavedNotice(''), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    const res = await resetCustomization();
    if (res?.config) setConfig(res.config);
    setSavedNotice('Reset to CheetahCheckout editorial defaults.');
    setTimeout(() => setSavedNotice(''), 2500);
  };

  return (
    <section className="dash-card-in space-y-5">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] border border-[#CFB37F]/40 bg-white px-5 sm:px-6 py-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2B1600] text-[#CFB37F]">
            <Paintbrush className="h-4.5 w-4.5" />
          </div>
          <div className="inline-flex items-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTab(t.id)}
                className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                  activeTab === t.id
                    ? 'bg-[#2B1600] text-[#CFB37F] shadow-xs'
                    : 'text-[#2B1600]/65 hover:text-[#2B1600]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {shopifyContext?.activeThemeName && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[0.6875rem] font-bold text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Shopify Theme: {shopifyContext.activeThemeName}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
              <Check className="h-3.5 w-3.5" />
              {savedNotice}
            </span>
          )}
          {shopifyContext?.connected && (
            <>
              <Link
                to={`/checkout/${encodeURIComponent(shopifyContext.shopifyDomain || '')}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>Test Live 1-Click Drawer</span>
              </Link>
              <button
                type="button"
                disabled={syncing}
                onClick={handleSyncShopify}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFB37F] bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#2B1600] hover:bg-white disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 text-[#A76F2E] ${syncing ? 'animate-spin' : ''}`} />
                <span>{syncing ? 'Syncing...' : 'Sync Shopify Brand'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/15 bg-white px-3.5 py-2 text-xs font-bold text-[#2B1600] hover:bg-[#FAF8F4]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#A76F2E]" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] transition-all hover:-translate-y-0.5 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Customization'}</span>
          </button>
        </div>
      </div>

      {/* 2-Column Builder Grid: Left Settings + Right Sticky Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className={previewDevice === 'desktop' ? 'xl:col-span-6' : 'xl:col-span-8'}>
          {activeTab === 'general' && (
            <GeneralTabPanel
              data={config.general}
              onChange={(patch) => patchSection('general', patch)}
            />
          )}
          {activeTab === 'login' && (
            <StepConfigTabPanel
              stepType="login"
              data={config.login}
              onChange={(patch) => patchSection('login', patch)}
            />
          )}
          {activeTab === 'address' && (
            <StepConfigTabPanel
              stepType="address"
              data={config.address}
              onChange={(patch) => patchSection('address', patch)}
            />
          )}
          {activeTab === 'payments' && (
            <StepConfigTabPanel
              stepType="payments"
              data={config.payments}
              onChange={(patch) => patchSection('payments', patch)}
            />
          )}
        </div>

        <div className={previewDevice === 'desktop' ? 'xl:col-span-6' : 'xl:col-span-4'}>
          <CheckoutLivePreview
            config={config}
            shopifyContext={shopifyContext}
            activeStepTab={activeTab}
            previewDevice={previewDevice}
            onToggleDevice={() =>
              setPreviewDevice((d) => (d === 'mobile' ? 'desktop' : 'mobile'))
            }
            onSelectStepTab={handleSelectTab}
          />
        </div>
      </div>
    </section>
  );
}
