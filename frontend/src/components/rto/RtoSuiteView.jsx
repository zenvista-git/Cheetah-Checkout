import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  FileDown,
  FileUp,
  FolderKanban,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  createDefaultRtoConfig,
  fetchAwbSampleCsv,
  fetchRtoConfig,
  saveRtoConfig,
  searchRtoCustomers,
  syncRtoCollections,
  uploadAwbSyncCsv,
} from '../../services/rtoApi';

function SwitchToggle({ checked, onChange, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={ariaLabel}
      aria-checked={Boolean(checked)}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? 'bg-[#2B1600]' : 'bg-[#2B1600]/20'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
          checked ? 'translate-x-5 bg-[#CFB37F]' : 'translate-x-1 bg-white'
        }`}
      />
    </button>
  );
}

const PARTIAL_MODES = [
  { id: 'only_cod_fee', label: 'Charge only COD amount' },
  { id: 'fixed', label: 'Charge a fixed amount' },
  { id: 'pct_excluding_cod', label: 'Charge % of the total order value (excluding of COD charges)' },
  { id: 'pct_including_cod', label: 'Charge % of the total order value (including of COD charges)' },
];

export default function RtoSuiteView() {
  const [config, setConfig] = useState(() => createDefaultRtoConfig());
  const [collectionsPool, setCollectionsPool] = useState([]);
  const [shopifyConnected, setShopifyConnected] = useState(false);
  const [codTab, setCodTab] = useState('collections'); // 'collections' | 'pincodes' | 'users'
  const [collectionSearch, setCollectionSearch] = useState('');
  const [browseCollectionsOpen, setBrowseCollectionsOpen] = useState(false);
  const [syncingCols, setSyncingCols] = useState(false);

  const [phoneInput, setPhoneInput] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [customerResults, setCustomerResults] = useState([]);
  const [searchingCustomers, setSearchingCustomers] = useState(false);

  const [saving, setSaving] = useState(false);
  const [syncingAwb, setSyncingAwb] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    let active = true;
    fetchRtoConfig()
      .then((res) => {
        if (!active) return;
        setShopifyConnected(Boolean(res?.shopifyConnected));
        if (res?.config) setConfig(res.config);
        if (Array.isArray(res?.collections)) setCollectionsPool(res.collections);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Debounced live Shopify customer lookup inside Users tab
  useEffect(() => {
    if (codTab !== 'users' || !shopifyConnected) return;
    let active = true;
    const timer = setTimeout(() => {
      setSearchingCustomers(true);
      searchRtoCustomers(phoneInput.trim())
        .then((res) => {
          if (active && Array.isArray(res?.customers)) {
            setCustomerResults(res.customers);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setSearchingCustomers(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [codTab, phoneInput, shopifyConnected]);

  const awbFileRef = useRef(null);
  const pinFileRef = useRef(null);

  const patchSection = (section, patch) => {
    setConfig((prev) => ({
      ...prev,
      [section]: { ...prev[section], ...patch },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await saveRtoConfig(config);
      if (res?.config) setConfig(res.config);
      setSavedNotice('RTO Shield & Partial COD rules saved!');
      setTimeout(() => setSavedNotice(''), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleAwbUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSyncingAwb(true);
    try {
      const csvText = await file.text();
      const res = await uploadAwbSyncCsv({ fileName: file.name, csvText });
      if (res?.config) setConfig(res.config);
      const sum = res?.summary || {};
      setSavedNotice(
        `AWB synced: ${sum.createdFulfillments || 0} fulfilled, ${sum.updatedTracking || 0} tracking updated, ${sum.skipped || 0} skipped.`
      );
      setTimeout(() => setSavedNotice(''), 4000);
    } catch (err) {
      setSavedNotice(err.message || 'AWB CSV upload failed.');
      setTimeout(() => setSavedNotice(''), 4000);
    } finally {
      setSyncingAwb(false);
    }
  };

  const handleDownloadSampleAwb = async () => {
    try {
      const res = await fetchAwbSampleCsv();
      const csv = res?.csv || 'order_number,awb_number,carrier\n#1001,AWB1000201,Delhivery';
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sample-awb-sync.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore download errors
    }
  };

  const handleSyncCollections = async () => {
    setSyncingCols(true);
    try {
      const res = await syncRtoCollections();
      if (Array.isArray(res?.collections)) {
        setCollectionsPool(res.collections);
        setSavedNotice(`Synced ${res.collections.length} Shopify collections.`);
        setTimeout(() => setSavedNotice(''), 2500);
      }
    } catch (err) {
      setSavedNotice(err.message || 'Failed to sync Shopify collections.');
      setTimeout(() => setSavedNotice(''), 2500);
    } finally {
      setSyncingCols(false);
    }
  };

  const handlePinCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const pins = Array.from(
      new Set(
        text
          .split(/[\r\n,;]+/)
          .map((s) => s.trim())
          .filter((s) => /^\d{6}$/.test(s))
      )
    );
    const nextConfig = {
      ...config,
      codAvailability: {
        ...config.codAvailability,
        pincodeFileName: file.name,
        blockedPincodes: pins,
      },
    };
    setConfig(nextConfig);
    await saveRtoConfig(nextConfig);
    setSavedNotice(`Uploaded & saved ${pins.length} PIN codes!`);
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleDownloadSamplePins = () => {
    const csv = ['pincode,reason', '190001,High RTO history', '795001,Remote region', '462037,Partial COD preferred']
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-rto-pincodes.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleCollectionItem = (title) => {
    const cur = config.codAvailability.blockedCollections || [];
    const next = cur.includes(title) ? cur.filter((x) => x !== title) : [...cur, title];
    patchSection('codAvailability', { blockedCollections: next });
  };

  const handleAddUser = () => {
    const cleaned = phoneInput.replace(/\s+/g, '').trim();
    if (!cleaned || cleaned.replace(/\D/g, '').length < 10) {
      setPhoneError('Enter a valid 10-digit phone number.');
      return;
    }
    setPhoneError('');
    const formatted = cleaned.startsWith('+') ? cleaned : `+91 ${cleaned.slice(-10)}`;
    const cur = config.codAvailability.blockedUsers || [];
    if (!cur.includes(formatted)) {
      patchSection('codAvailability', { blockedUsers: [...cur, formatted] });
    }
    setPhoneInput('');
  };

  const cod = config.codAvailability;
  const pCod = config.partialCod;
  const filteredPool = collectionsPool.filter((c) =>
    c.title.toLowerCase().includes(collectionSearch.trim().toLowerCase())
  );

  const sampleOrder = 2000;
  const upfrontSample =
    pCod.chargeMode === 'only_cod_fee'
      ? 60
      : pCod.chargeMode === 'fixed'
      ? Number(pCod.fixedAmount || 0)
      : Math.round((sampleOrder * Number(pCod.percentage || 0)) / 100);

  return (
    <div className="dash-card-in space-y-5">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] border border-[#CFB37F]/40 bg-white px-6 py-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2B1600] text-[#CFB37F]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-arch text-lg sm:text-xl font-black text-[#2B1600]">
              AI RTO Shield &amp; Partial COD
            </h2>
            <p className="text-xs text-[#2B1600]/60">
              Sync AWB history, block high-risk COD collections/pincodes/buyers, and enforce upfront tokens
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
              <Check className="h-3.5 w-3.5" />
              {savedNotice}
            </span>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] transition-all hover:-translate-y-0.5 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save RTO Rules'}</span>
          </button>
        </div>
      </div>

      {/* Card 1: External Tracking & AWB Synchronization */}
      <section className="rounded-[1.5rem] border border-[#CFB37F]/35 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div>
          <h3 className="font-arch text-base font-black text-[#2B1600]">
            External Tracking &amp; AWB Synchronization
          </h3>
          <p className="mt-0.5 text-xs text-[#2B1600]/60">
            Keep your tracking details up to date by uploading your external Air Waybill (AWB) data. Upload a CSV file
            containing your latest tracking information.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#CFB37F]/45 bg-[#FAF8F4]/70 p-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CFB37F]/50 bg-white text-[#A76F2E]">
              <FileUp className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#2B1600]">
                {config.awbSync.lastFileName
                  ? `${config.awbSync.lastFileName} • ${config.awbSync.syncedRows} AWBs synced to Shopify`
                  : 'Upload your AWB CSV file'}
              </p>
              <p className="text-[0.6875rem] text-[#2B1600]/55">
                {config.awbSync.lastSyncedAt
                  ? `Last synced at ${config.awbSync.lastSyncedAt}${
                      config.awbSync.lastSummary
                        ? ` (${config.awbSync.lastSummary.createdFulfillments || 0} fulfilled, ${
                            config.awbSync.lastSummary.updatedTracking || 0
                          } updated, ${config.awbSync.lastSummary.skipped || 0} skipped)`
                        : ''
                    }`
                  : 'Columns: order_number, awb_number, carrier. Pushes tracking directly to Shopify Orders.'}
              </p>
            </div>
          </div>

          <input
            ref={awbFileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleAwbUpload}
            className="hidden"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSampleAwb}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/15 bg-white px-3.5 py-2 text-xs font-bold text-[#2B1600] hover:border-[#CFB37F]"
            >
              <FileDown className="h-3.5 w-3.5 text-[#A76F2E]" />
              <span>Sample CSV</span>
            </button>
            <button
              type="button"
              disabled={syncingAwb}
              onClick={() => awbFileRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFB37F] bg-white px-4 py-2 text-xs font-bold text-[#2B1600] transition-all hover:bg-[#2B1600] hover:text-[#CFB37F] disabled:opacity-50"
            >
              {syncingAwb ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileUp className="h-3.5 w-3.5" />
              )}
              <span>{syncingAwb ? 'Syncing to Shopify...' : 'Browse Files'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Card 2: COD Availability (Collections | PIN Codes | Users) */}
      <section className="rounded-[1.5rem] border border-[#CFB37F]/35 bg-white p-5 sm:p-6 shadow-xs space-y-5">
        <div>
          <h3 className="font-arch text-base font-black text-[#2B1600]">COD Availability</h3>
          <p className="mt-0.5 text-xs text-[#2B1600]/60">
            Set up COD availability based on multiple rules. All the rules are applied together.
          </p>
        </div>

        {/* 3 Sub-Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 border-b border-[#2B1600]/10">
          {[
            {
              id: 'collections',
              Icon: FolderKanban,
              title: 'Filter based on Collections',
              sub: 'Choose collections for COD filtering.',
            },
            {
              id: 'pincodes',
              Icon: MapPin,
              title: 'Filter based on PIN Codes',
              sub: 'Choose pin codes for COD filtering.',
            },
            {
              id: 'users',
              Icon: Users,
              title: 'Filter based on Users',
              sub: 'Choose users for COD filtering.',
            },
          ].map((t) => {
            const Icon = t.Icon;
            const active = codTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setCodTab(t.id)}
                className={`flex cursor-pointer items-start gap-2.5 border-b-2 px-4 py-3 text-left transition-all ${
                  active
                    ? 'border-[#2B1600] bg-[#FAF8F4]/70'
                    : 'border-transparent hover:bg-[#FAF8F4]/40'
                }`}
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-[#A76F2E]' : 'text-[#2B1600]/45'}`} />
                <div>
                  <p className={`text-xs font-bold ${active ? 'text-[#2B1600]' : 'text-[#2B1600]/70'}`}>
                    {t.title}
                  </p>
                  <p className="text-[0.6875rem] text-[#2B1600]/50">{t.sub}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Collections */}
        {codTab === 'collections' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#2B1600]">Enable Collection filtering</p>
                  <p className="text-[0.6875rem] text-[#2B1600]/55">Customize how collections affect COD rules.</p>
                </div>
                <SwitchToggle
                  ariaLabel="Enable Collection filtering"
                  checked={cod.collectionFilteringEnabled}
                  onChange={(v) => patchSection('codAvailability', { collectionFilteringEnabled: v })}
                />
              </div>

              <select
                value={cod.collectionRuleMode}
                onChange={(e) => patchSection('codAvailability', { collectionRuleMode: e.target.value })}
                className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold text-[#2B1600] outline-none"
              >
                <option value="block">Block COD orders for products under these collections</option>
                <option value="allow_only">Allow COD ONLY for products under these collections</option>
              </select>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#2B1600]">Manage collections here</p>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-1 min-w-[14rem] items-center rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4]/60 px-3 py-2 text-xs focus-within:border-[#CFB37F] focus-within:bg-white">
                  <Search className="h-3.5 w-3.5 text-[#A76F2E]" />
                  <input
                    type="text"
                    value={collectionSearch}
                    onChange={(e) => setCollectionSearch(e.target.value)}
                    placeholder="Search collections..."
                    className="ml-2 w-full bg-transparent text-[#2B1600] outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setBrowseCollectionsOpen(true)}
                  className="cursor-pointer rounded-xl border border-[#CFB37F] bg-white px-4 py-2 text-xs font-bold text-[#2B1600] hover:bg-[#2B1600] hover:text-[#CFB37F]"
                >
                  Browse ({collectionsPool.length})
                </button>
                {shopifyConnected && (
                  <button
                    type="button"
                    disabled={syncingCols}
                    onClick={handleSyncCollections}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#2B1600] hover:border-[#CFB37F] disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 text-[#A76F2E] ${syncingCols ? 'animate-spin' : ''}`} />
                    <span>{syncingCols ? 'Syncing...' : 'Sync Shopify'}</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {(cod.blockedCollections || [])
                  .filter((name) => name.toLowerCase().includes(collectionSearch.trim().toLowerCase()))
                  .map((col) => (
                    <span
                      key={col}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB37F] bg-[#FAF8F4] px-3 py-1 text-xs font-bold text-[#2B1600]"
                    >
                      <span>{col}</span>
                      <button
                        type="button"
                        onClick={() => toggleCollectionItem(col)}
                        className="cursor-pointer text-[#A76F2E] hover:text-rose-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: PIN Codes */}
        {codTab === 'pincodes' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#2B1600]">Enable PIN Code filtering</p>
                  <p className="text-[0.6875rem] text-[#2B1600]/55">Customize how pin codes affect COD rules.</p>
                </div>
                <SwitchToggle
                  ariaLabel="Enable PIN Code filtering"
                  checked={cod.pincodeFilteringEnabled}
                  onChange={(v) => patchSection('codAvailability', { pincodeFilteringEnabled: v })}
                />
              </div>

              <select
                value={cod.pincodeRuleMode}
                onChange={(e) => patchSection('codAvailability', { pincodeRuleMode: e.target.value })}
                className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold text-[#2B1600] outline-none"
              >
                <option value="block">Block COD orders for products under these pin codes</option>
                <option value="allow_only">Allow COD ONLY for these pin codes</option>
              </select>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#2B1600]">Upload your CSV file here</p>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFB37F]/45 bg-[#FAF8F4]/70 p-3.5 max-w-xl">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#CFB37F]/50 bg-white text-[#A76F2E]">
                    <FileUp className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#2B1600]">
                      {cod.pincodeFileName
                        ? `${cod.pincodeFileName} (${cod.blockedPincodes.length} PINs)`
                        : `Upload CSV (${cod.blockedPincodes.length} active PINs)`}
                    </p>
                    <p className="text-[0.6875rem] text-[#2B1600]/55">Upload file from your computer.</p>
                  </div>
                </div>
                <input
                  ref={pinFileRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handlePinCsvUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => pinFileRef.current?.click()}
                  className="cursor-pointer rounded-xl border border-[#CFB37F] bg-white px-4 py-1.5 text-xs font-bold text-[#2B1600] hover:bg-[#2B1600] hover:text-[#CFB37F]"
                >
                  Upload
                </button>
              </div>
              <p className="text-[0.6875rem] text-[#2B1600]/60">
                Please make sure that the file you provided is in the right format.{' '}
                <button
                  type="button"
                  onClick={handleDownloadSamplePins}
                  className="cursor-pointer font-bold text-[#A76F2E] underline hover:text-[#2B1600]"
                >
                  Download a sample file.
                </button>
              </p>
            </div>
          </div>
        )}

        {/* Tab 3: Users */}
        {codTab === 'users' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#2B1600]">Enable User filtering</p>
                  <p className="text-[0.6875rem] text-[#2B1600]/55">Customize how high-risk buyers affect COD rules.</p>
                </div>
                <SwitchToggle
                  ariaLabel="Enable User filtering"
                  checked={cod.userFilteringEnabled}
                  onChange={(v) => patchSection('codAvailability', { userFilteringEnabled: v })}
                />
              </div>

              <select
                value={cod.userRuleMode}
                onChange={(e) => patchSection('codAvailability', { userRuleMode: e.target.value })}
                className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold text-[#2B1600] outline-none"
              >
                <option value="block">Block COD for these high-RTO phone numbers</option>
                <option value="partial_cod_only">Require Partial COD token for these buyers</option>
              </select>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#2B1600]">Manage users here</p>
              <div className="flex flex-wrap items-center gap-2 max-w-xl">
                <div className="flex flex-1 items-center rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4]/60 px-3 py-2 text-xs focus-within:border-[#CFB37F] focus-within:bg-white">
                  <Search className="h-3.5 w-3.5 text-[#A76F2E]" />
                  <input
                    type="text"
                    value={phoneInput}
                    onChange={(e) => {
                      setPhoneInput(e.target.value);
                      setPhoneError('');
                    }}
                    placeholder="Enter or search phone no..."
                    className="ml-2 w-full font-mono text-[#2B1600] outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddUser}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>
              {phoneError && <p className="text-xs font-semibold text-rose-600">{phoneError}</p>}

              {shopifyConnected && (searchingCustomers || customerResults.length > 0) && (
                <div className="rounded-xl border border-[#CFB37F]/45 bg-[#FAF8F4]/70 p-3 max-w-xl space-y-2">
                  <div className="flex items-center justify-between text-[0.6875rem] font-bold uppercase tracking-wider text-[#A76F2E]">
                    <span>Shopify Store Customers</span>
                    {searchingCustomers && <RefreshCw className="h-3 w-3 animate-spin" />}
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1.5">
                    {customerResults.map((cust) => {
                      const targetVal = cust.phone || cust.email || cust.name;
                      const alreadyBlocked = (cod.blockedUsers || []).includes(targetVal);
                      return (
                        <div
                          key={cust.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#2B1600]/10 bg-white px-3 py-1.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-[#2B1600] truncate">{cust.name}</p>
                            <p className="font-mono text-[0.6875rem] text-[#2B1600]/60 truncate">
                              {cust.phone || cust.email || 'No contact'} • {cust.ordersCount} orders
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={alreadyBlocked || !targetVal}
                            onClick={() => {
                              if (targetVal && !alreadyBlocked) {
                                patchSection('codAvailability', {
                                  blockedUsers: [...(cod.blockedUsers || []), targetVal],
                                });
                              }
                            }}
                            className="shrink-0 cursor-pointer rounded-lg border border-[#CFB37F] px-2.5 py-1 text-[0.6875rem] font-bold text-[#2B1600] hover:bg-[#2B1600] hover:text-[#CFB37F] disabled:opacity-45"
                          >
                            {alreadyBlocked ? 'Added' : '+ Add'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {(cod.blockedUsers || []).map((ph) => (
                  <span
                    key={ph}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB37F] bg-[#FAF8F4] px-3 py-1 font-mono text-xs font-bold text-[#2B1600]"
                  >
                    <span>{ph}</span>
                    <button
                      type="button"
                      onClick={() =>
                        patchSection('codAvailability', {
                          blockedUsers: cod.blockedUsers.filter((x) => x !== ph),
                        })
                      }
                      className="cursor-pointer text-[#A76F2E] hover:text-rose-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Card 3: Partial COD */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 rounded-[1.5rem] border border-[#CFB37F]/35 bg-white p-5 sm:p-6 shadow-xs">
        <div className="lg:col-span-5 space-y-2">
          <h3 className="font-arch text-base font-black text-[#2B1600]">Enable Partial COD</h3>
          <ul className="space-y-1.5 text-xs text-[#2B1600]/65 list-disc pl-4">
            <li>Let customers pay a part upfront on COD orders to reduce RTO risk.</li>
            <li>Control availability using a minimum order value.</li>
          </ul>

          <div className="mt-4 rounded-xl border border-[#CFB37F]/45 bg-[#FAF8F4] p-3.5 text-xs">
            <p className="font-bold text-[#A76F2E] uppercase tracking-wider text-[0.625rem]">
              Live Checkout Example (₹2,000 Order)
            </p>
            <p className="mt-1 font-semibold text-[#2B1600]">
              Shopper pays <strong className="font-mono text-[#A76F2E]">₹{upfrontSample}</strong> upfront via
              UPI &amp; <strong className="font-mono">₹{Math.max(0, sampleOrder - upfrontSample)}</strong> on delivery.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between border-b border-[#2B1600]/10 pb-3">
            <div>
              <p className="font-arch text-base font-black text-[#2B1600]">Partial COD</p>
              <p className="text-xs text-[#2B1600]/60">Accept partial payment for COD orders and avoid heavy RTO</p>
            </div>
            <SwitchToggle
              ariaLabel="Enable Partial COD"
              checked={pCod.enabled}
              onChange={(v) => patchSection('partialCod', { enabled: v })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <p className="text-xs font-bold text-[#2B1600]">Minimum Order Value</p>
              <p className="text-[0.6875rem] text-[#2B1600]/55">Only apply partial COD on orders above this amount</p>
            </div>
            <div className="flex items-center rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/60 px-3 py-2 text-xs">
              <span className="mr-1.5 font-mono font-bold text-[#A76F2E]">₹</span>
              <input
                type="number"
                min="0"
                value={pCod.minOrderValue}
                onChange={(e) => patchSection('partialCod', { minOrderValue: e.target.value })}
                className="w-full bg-transparent font-mono font-bold text-[#2B1600] outline-none"
              />
            </div>

            {pCod.chargeMode === 'fixed' ? (
              <>
                <div>
                  <p className="text-xs font-bold text-[#2B1600]">Partial Fixed Upfront Amount</p>
                  <p className="text-[0.6875rem] text-[#2B1600]/55">Flat prepaid token amount collected at checkout</p>
                </div>
                <div className="flex items-center rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/60 px-3 py-2 text-xs">
                  <span className="mr-1.5 font-mono font-bold text-[#A76F2E]">₹</span>
                  <input
                    type="number"
                    min="1"
                    value={pCod.fixedAmount}
                    onChange={(e) => patchSection('partialCod', { fixedAmount: e.target.value })}
                    className="w-full bg-transparent font-mono font-bold text-[#2B1600] outline-none"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-xs font-bold text-[#2B1600]">Partial Amount Percentage</p>
                  <p className="text-[0.6875rem] text-[#2B1600]/55">Charge a percentage of the order as partial amount</p>
                </div>
                <div className="flex items-center rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/60 px-3 py-2 text-xs">
                  <input
                    type="number"
                    min="0"
                    max="95"
                    value={pCod.percentage}
                    onChange={(e) => patchSection('partialCod', { percentage: e.target.value })}
                    className="w-full bg-transparent font-mono font-bold text-[#2B1600] outline-none"
                  />
                  <span className="ml-1.5 font-mono font-bold text-[#A76F2E]">%</span>
                </div>
              </>
            )}
          </div>

          <div className="space-y-2 pt-2">
            <p className="text-xs font-bold text-[#2B1600]">How should the customer be charged?</p>
            <div className="flex flex-wrap gap-2">
              {PARTIAL_MODES.map((m) => {
                const selected = pCod.chargeMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => patchSection('partialCod', { chargeMode: m.id })}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                      selected
                        ? 'border-[#2B1600] bg-[#FAF8F4] text-[#2B1600] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                        : 'border-[#2B1600]/12 bg-white text-[#2B1600]/75 hover:border-[#CFB37F]'
                    }`}
                  >
                    <span>{m.label}</span>
                    {selected && <Check className="h-3.5 w-3.5 text-[#A76F2E]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Collection Browser Modal (Portal) */}
      {browseCollectionsOpen &&
        createPortal(
          <div
            onClick={() => setBrowseCollectionsOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/55 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-[#2B1600] px-5 py-4 text-[#CFB37F]">
                <h3 className="font-arch text-base font-black">Select Shopify Collections</h3>
                <button
                  type="button"
                  onClick={() => setBrowseCollectionsOpen(false)}
                  className="cursor-pointer rounded-lg p-1 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-4 space-y-2 max-h-[60vh] overflow-y-auto bg-[#FAF8F4]/50">
                {filteredPool.length === 0 ? (
                  <p className="py-6 text-center text-xs font-bold text-[#2B1600]/60">
                    {shopifyConnected
                      ? 'No Shopify collections match your search.'
                      : 'Connect your Shopify store in Settings to load collections.'}
                  </p>
                ) : (
                  filteredPool.map((c) => {
                    const selected = (cod.blockedCollections || []).includes(c.title);
                    return (
                      <label
                        key={c.id}
                        onClick={() => toggleCollectionItem(c.title)}
                        className="flex cursor-pointer items-center justify-between rounded-xl border border-[#2B1600]/10 bg-white px-3.5 py-2.5 text-xs font-bold text-[#2B1600] hover:border-[#CFB37F]"
                      >
                        <span>{c.title}</span>
                        <span className="font-mono text-[#A76F2E]">{selected ? 'Selected ✓' : `${c.count} items`}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
