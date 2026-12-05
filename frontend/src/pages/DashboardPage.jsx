import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  Bell,
  FileDown,
  Menu,
  RefreshCw,
  ShieldCheck,
  Store,
  TrendingUp,
  Zap,
} from 'lucide-react';
import ArchedExtrudedText from '../components/ArchedExtrudedText';
import DashboardSidebar, { SIDEBAR_ITEMS } from '../components/dashboard/DashboardSidebar';
import DashboardErrorBoundary from '../components/dashboard/DashboardErrorBoundary';
import {
  ConversionFunnelCard,
  NetSalesCard,
  PaymentDonutCard,
  TopKpiRow,
} from '../components/dashboard/DashboardCharts';
import CustomizationStudioView from '../components/customization/CustomizationStudioView';
import RtoSuiteView from '../components/rto/RtoSuiteView';
import SettingsStudioView from '../components/settings/SettingsStudioView';
import AbandonedLedger from '../components/abandoned/AbandonedLedger';
import AbandonedDetailView from '../components/abandoned/AbandonedDetailView';
import CouponsLedger from '../components/coupons/CouponsLedger';
import PaymentOffersLedger from '../components/offers/PaymentOffersLedger';
import UpsellStudioView from '../components/upsell/UpsellStudioView';
import OrdersLedger from '../components/orders/OrdersLedger';
import OrderDetailView from '../components/orders/OrderDetailView';
import ShippingProfilesView from '../components/shipping/ShippingProfilesView';
import ShippingZonesView from '../components/shipping/ShippingZonesView';
import { useAuth } from '../context/AuthContext';
import { fetchDashboardOverview } from '../services/dashboardApi';
import { updateStoreSettings } from '../services/storesApi';
import DateRangePickerModal from '../components/dashboard/DateRangePickerModal';
import { resolveDateRangeWindow, toLocalDateInputValue } from '../utils/dateRange';

export default function DashboardPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    orderId: routeOrderId,
    checkoutId: routeCheckoutId,
    profileId: routeShippingProfileId,
    customTab: routeCustomTab,
    settingsTab: routeSettingsTab,
  } = useParams();
  const { user, isAuthenticated, isLoading: authLoading, logout, refreshUser } = useAuth();

  const [activeTab, setActiveTab] = useState(() => {
    if (routeOrderId || location.pathname.startsWith('/dashboard/orders')) return 'orders';
    if (routeCheckoutId || location.pathname.startsWith('/dashboard/abandoned')) return 'abandoned';
    if (routeShippingProfileId || location.pathname.startsWith('/dashboard/shipping')) return 'shipping';
    if (location.pathname.startsWith('/dashboard/coupons')) return 'coupons';
    if (location.pathname.startsWith('/dashboard/payment-offers')) return 'offers';
    if (location.pathname.startsWith('/dashboard/upsell')) return 'upsell';
    if (location.pathname.startsWith('/dashboard/customization')) return 'customization';
    if (location.pathname.startsWith('/dashboard/rto-suite')) return 'rto';
    if (location.pathname.startsWith('/dashboard/settings')) return 'settings';
    return 'dashboard';
  });
  const [selectedOrderSummary, setSelectedOrderSummary] = useState(null);
  const [sidebarPinned, setSidebarPinned] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dateRange, setDateRange] = useState('7d');
  const [customFrom, setCustomFrom] = useState(() => toLocalDateInputValue());
  const [customTo, setCustomTo] = useState(() => toLocalDateInputValue());
  const dateWindow = resolveDateRangeWindow(dateRange, customFrom, customTo);
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [showAlerts, setShowAlerts] = useState(false);
  const [exportNotice, setExportNotice] = useState('');

  const [cockpit, setCockpit] = useState(null);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    if (routeOrderId || location.pathname.startsWith('/dashboard/orders')) {
      setActiveTab('orders');
    } else if (routeCheckoutId || location.pathname.startsWith('/dashboard/abandoned')) {
      setActiveTab('abandoned');
    } else if (routeShippingProfileId || location.pathname.startsWith('/dashboard/shipping')) {
      setActiveTab('shipping');
    } else if (location.pathname.startsWith('/dashboard/coupons')) {
      setActiveTab('coupons');
    } else if (location.pathname.startsWith('/dashboard/payment-offers')) {
      setActiveTab('offers');
    } else if (location.pathname.startsWith('/dashboard/upsell')) {
      setActiveTab('upsell');
    } else if (location.pathname.startsWith('/dashboard/customization')) {
      setActiveTab('customization');
    } else if (location.pathname.startsWith('/dashboard/rto-suite')) {
      setActiveTab('rto');
    } else if (location.pathname.startsWith('/dashboard/settings')) {
      setActiveTab('settings');
    } else {
      setActiveTab('dashboard');
    }
  }, [routeOrderId, routeCheckoutId, routeShippingProfileId, routeCustomTab, routeSettingsTab, location.pathname]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/login', { replace: true });
    }
  }, [authLoading, isAuthenticated, navigate]);

  const loadOverview = async (win = dateWindow) => {
    const data = await fetchDashboardOverview(win);
    if (data?.cockpit) {
      setCockpit(data.cockpit);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    (async () => {
      try {
        const data = await fetchDashboardOverview({
          rangeKey: dateRange,
          fromDate: dateWindow.fromDate,
          toDate: dateWindow.toDate,
        });
        if (active && data?.cockpit) {
          setCockpit(data.cockpit);
        }
      } catch (err) {
        console.error('Dashboard fetch failed:', err.message);
      } finally {
        if (active) setLoadingData(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isAuthenticated, dateRange, customFrom, customTo]);

  const handleSelectSidebarTab = (tabId) => {
    setActiveTab(tabId);
    if (tabId === 'orders') {
      navigate('/dashboard/orders');
    } else if (tabId === 'abandoned') {
      navigate('/dashboard/abandoned');
    } else if (tabId === 'shipping') {
      navigate('/dashboard/shipping');
    } else if (tabId === 'coupons') {
      navigate('/dashboard/coupons');
    } else if (tabId === 'offers') {
      navigate('/dashboard/payment-offers');
    } else if (tabId === 'upsell') {
      navigate('/dashboard/upsell/products');
    } else if (tabId === 'customization') {
      navigate('/dashboard/customization/general');
    } else if (tabId === 'rto') {
      navigate('/dashboard/rto-suite');
    } else if (tabId === 'settings') {
      navigate('/dashboard/settings/store');
    } else if (location.pathname !== '/dashboard') {
      navigate('/dashboard');
    }
  };

  const handleSelectOrder = (orderKey, summary = null) => {
    setSelectedOrderSummary(summary);
    const cleanKey = encodeURIComponent(String(orderKey).replace(/^#/, ''));
    navigate(`/dashboard/orders/${cleanKey}`);
  };

  const handleSelectAbandoned = (checkoutKey) => {
    const cleanKey = encodeURIComponent(String(checkoutKey).replace(/^#/, ''));
    navigate(`/dashboard/abandoned/${cleanKey}`);
  };

  const handleSelectShippingProfile = (profileId) => {
    navigate(`/dashboard/shipping/profile/${encodeURIComponent(profileId)}`);
  };

  const handleSaveStore = async (payload = {}) => {
    try {
      if (!payload?.refreshOnly) {
        await updateStoreSettings(payload);
      }
      await refreshUser();
      await loadOverview(dateWindow);
      return true;
    } catch {
      return false;
    }
  };

  const handleExportCsv = (name) => {
    const analytics = cockpit?.analytics;
    if (!analytics) return;
    const rows = [
      ['Metric', 'Value'],
      ['Range', analytics.label],
      ['Net Sales', analytics.netSales.value],
      ['Average Order Value', analytics.aov.value],
      ['Total Orders', analytics.totalOrders.value],
    ]
      .map((r) => r.join(','))
      .join('\n');

    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cheetah-${name}-${dateWindow.fromDate}-to-${dateWindow.toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportNotice(`Exported ${name} report (${analytics.label}).`);
    setTimeout(() => setExportNotice(''), 3000);
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  if (authLoading || (!isAuthenticated && loadingData) || !cockpit) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center text-[#2B1600]">
        <div className="flex items-center gap-3 rounded-full border border-[#2B1600]/10 bg-white px-6 py-3 shadow-sm">
          <RefreshCw className="h-4 w-4 animate-spin text-[#A76F2E]" />
          <span className="text-sm font-bold">Loading CheetahCheckout Cockpit...</span>
        </div>
      </div>
    );
  }

  const analytics = cockpit.analytics;
  const currentTabTitle = SIDEBAR_ITEMS.find((i) => i.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#2B1600] relative">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 top-0 h-[28rem] w-[60rem] -translate-x-1/2 rounded-full opacity-25 blur-[7rem]"
        style={{ background: 'radial-gradient(circle, #CFB37F 0%, transparent 70%)' }}
      />

      <DashboardSidebar
        activeTab={activeTab}
        onSelectTab={handleSelectSidebarTab}
        pinnedOpen={sidebarPinned}
        onTogglePin={() => setSidebarPinned((p) => !p)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        credits={cockpit.availableCredits}
        onSignOut={handleSignOut}
      />

      <div className={`relative min-w-0 flex flex-col transition-all duration-300 ${sidebarPinned ? 'lg:pl-[16rem]' : 'lg:pl-[4.75rem]'}`}>
        <header className="sticky top-0 z-30 flex h-[4.5rem] items-center justify-between border-b border-[#2B1600]/8 bg-white/85 px-5 sm:px-8 lg:px-10 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] text-[#2B1600] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#CFB37F]/45 bg-[#FAF8F4] px-3.5 py-1 text-xs font-bold text-[#A76F2E]">
              <span
                className={`h-2 w-2 rounded-full ${
                  cockpit.shopifyConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                }`}
              />
              {cockpit.shopifyConnected ? 'Shopify Live' : 'Store Not Connected'} • {cockpit.avgCheckoutLatency} auth
            </span>
          </div>

          <div className="relative flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowAlerts((v) => !v)}
              aria-label="Notifications"
              className="relative flex h-9.5 w-9.5 cursor-pointer items-center justify-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] text-[#2B1600] transition-all hover:border-[#CFB37F] hover:bg-white"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#A76F2E]" />
            </button>

            {showAlerts && (
              <div className="absolute right-0 top-12 w-72 rounded-2xl border border-[#2B1600]/12 bg-white p-4 shadow-xl z-40 text-xs">
                <p className="font-bold text-[#2B1600]">Store &amp; Session Status</p>
                <p className="mt-1.5 text-[#2B1600]/70">
                  2-Step verified admin session active for <strong>{user?.email}</strong>.
                </p>
                <p
                  className={`mt-1.5 font-semibold ${
                    cockpit.shopifyConnected ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {cockpit.shopifyConnected
                    ? `Shopify synced: ${cockpit.storeDomain}`
                    : 'Connect your Shopify store in Settings to sync live data.'}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleSelectSidebarTab('settings')}
              className="flex cursor-pointer items-center gap-2 rounded-full border border-[#2B1600]/12 bg-[#FAF8F4] px-4 py-2 text-xs sm:text-sm font-bold text-[#2B1600] transition-all hover:-translate-y-0.5 hover:border-[#CFB37F] hover:bg-white hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
            >
              <Store className="h-4 w-4 text-[#A76F2E]" />
              <span className="max-w-[12rem] truncate">{cockpit.storeName}</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[92rem] flex-1 px-5 sm:px-8 lg:px-10 py-7 sm:py-9 space-y-7">
          {!routeOrderId && !routeCheckoutId && !routeShippingProfileId && (
            <div className="flex flex-wrap items-end justify-between gap-4 pb-1">
              <div>
                <div className="flex items-center gap-3">
                  <div className="text-3xl sm:text-4xl leading-none">
                    <ArchedExtrudedText
                      key={activeTab}
                      text={currentTabTitle}
                      arch={false}
                      small
                      introOnMount
                      className="!justify-start"
                    />
                  </div>
                  <span
                    title="2-Step Verified Admin Cockpit"
                    className="inline-flex items-center gap-1 rounded-full border border-[#CFB37F]/50 bg-white px-3 py-1 text-[0.6875rem] font-bold text-[#A76F2E] shadow-2xs"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified
                  </span>
                </div>
                <p className="mt-2 text-xs sm:text-sm text-[#2B1600]/65">
                  Welcome back, <strong className="text-[#2B1600]">{user?.name || 'Merchant Admin'}</strong> • Live telemetry for{' '}
                  <span className="font-mono text-[#A76F2E]">{cockpit.storeDomain}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {exportNotice && (
                  <span className="rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700 border border-emerald-200">
                    {exportNotice}
                  </span>
                )}
                <DateRangePickerModal
                  value={dateWindow}
                  onApply={({ rangeKey, fromDate, toDate }) => {
                    setDateRange(rangeKey);
                    setCustomFrom(fromDate);
                    setCustomTo(toDate);
                  }}
                />
              </div>
            </div>
          )}

          <DashboardErrorBoundary
            resetKey={location.pathname}
            onGoHome={() => handleSelectSidebarTab('dashboard')}
          >
          {routeOrderId ? (
            <OrderDetailView
              orderKey={routeOrderId}
              initialSummary={selectedOrderSummary}
              user={user}
              onBack={() => navigate('/dashboard/orders')}
              onSelectOrder={(nextKey) => handleSelectOrder(nextKey)}
              onOrderUpdated={() => loadOverview(dateWindow)}
            />
          ) : routeCheckoutId ? (
            <AbandonedDetailView
              checkoutKey={routeCheckoutId}
              user={user}
              onBack={() => navigate('/dashboard/abandoned')}
              onSelectCheckout={(nextKey) => handleSelectAbandoned(nextKey)}
            />
          ) : routeShippingProfileId ? (
            <ShippingZonesView
              profileId={routeShippingProfileId}
              onBack={() => navigate('/dashboard/shipping')}
            />
          ) : activeTab === 'dashboard' ? (
            <div className="space-y-7">
              <TopKpiRow key={`kpi-${dateWindow.fromDate}-${dateWindow.toDate}`} analytics={analytics} avgCheckoutLatency={cockpit.avgCheckoutLatency} />

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
                <div className="xl:col-span-8 flex flex-col [&>*]:flex-1">
                  <NetSalesCard
                    key={`ns-${dateWindow.fromDate}-${dateWindow.toDate}`}
                    data={analytics.netSales}
                    currLegend={analytics.currLegend}
                    prevLabel={analytics.prevLabel}
                  />
                </div>
                <div className="xl:col-span-4">
                  <PaymentDonutCard
                    methods={analytics.paymentMethods}
                    filter={paymentFilter}
                    onChangeFilter={setPaymentFilter}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
                <div className="xl:col-span-7 flex flex-col [&>*]:flex-1">
                  <ConversionFunnelCard
                    key={`fun-${dateWindow.fromDate}-${dateWindow.toDate}`}
                    funnel={analytics.funnel}
                    onExport={() => handleExportCsv('conversion-funnel')}
                  />
                </div>

                <article className="dash-card-in xl:col-span-5 rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-6 sm:p-7 shadow-[0_0.75rem_2.25rem_-0.75rem_rgba(43,22,0,0.06)] transition-all duration-300 hover:border-[#CFB37F] hover:shadow-[0_1.25rem_3rem_-0.75rem_rgba(43,22,0,0.1)] flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-arch text-xl font-black text-[#2B1600]">Discount Performance</h2>
                      <p className="mt-0.5 text-xs text-[#2B1600]/60">Coupon lift across checkout sessions</p>
                    </div>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200/70">
                      +{analytics.discount.lift}
                      <TrendingUp className="h-3 w-3" />
                    </span>
                  </div>

                  <div className="mt-5 space-y-4">
                    <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/40 p-4.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#2B1600]">With Coupons</span>
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[0.6875rem] font-bold text-emerald-800">
                          High Intent
                        </span>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-3">
                        <div>
                          <p className="text-[0.6875rem] text-[#2B1600]/55">Conversions</p>
                          <p className="font-arch text-xl font-black text-emerald-700">{analytics.discount.withCoupons.conversions}</p>
                        </div>
                        <div>
                          <p className="text-[0.6875rem] text-[#2B1600]/55">Orders</p>
                          <p className="font-arch text-xl font-black text-[#2B1600]">{analytics.discount.withCoupons.orders}</p>
                        </div>
                        <div>
                          <p className="text-[0.6875rem] text-[#2B1600]/55">Sessions</p>
                          <p className="font-arch text-xl font-black text-[#2B1600]">{analytics.discount.withCoupons.sessions}</p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4] p-4.5">
                      <span className="text-xs font-bold text-[#2B1600]">Without Coupons</span>
                      <div className="mt-3 grid grid-cols-3 gap-3">
                        <div>
                          <p className="text-[0.6875rem] text-[#2B1600]/55">Conversions</p>
                          <p className="font-arch text-xl font-black text-[#2B1600]">{analytics.discount.withoutCoupons.conversions}</p>
                        </div>
                        <div>
                          <p className="text-[0.6875rem] text-[#2B1600]/55">Orders</p>
                          <p className="font-arch text-xl font-black text-[#2B1600]">{analytics.discount.withoutCoupons.orders}</p>
                        </div>
                        <div>
                          <p className="text-[0.6875rem] text-[#2B1600]/55">Sessions</p>
                          <p className="font-arch text-xl font-black text-[#2B1600]">{analytics.discount.withoutCoupons.sessions}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
                <article className="dash-card-in xl:col-span-8 rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-6 sm:p-7 shadow-[0_0.75rem_2.25rem_-0.75rem_rgba(43,22,0,0.06)] transition-all duration-300 hover:border-[#CFB37F] hover:shadow-[0_1.25rem_3rem_-0.75rem_rgba(43,22,0,0.1)]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-arch text-xl font-black text-[#2B1600]">Sales Channels</h2>
                      <p className="mt-0.5 text-xs text-[#2B1600]/60">Acquisition sources converting inside 1-click checkout</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExportCsv('sales-channels')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#2B1600] transition-all hover:-translate-y-0.5 hover:border-[#CFB37F] hover:bg-[#2B1600] hover:text-[#CFB37F]"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      <span>Get report</span>
                    </button>
                  </div>

                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-[#2B1600]/10 text-[0.6875rem] uppercase tracking-wider text-[#2B1600]/50">
                          <th className="pb-3 font-bold">Channel</th>
                          <th className="pb-3 font-bold text-center">Sessions</th>
                          <th className="pb-3 font-bold text-center">Orders</th>
                          <th className="pb-3 font-bold text-right">Total Sales</th>
                          <th className="pb-3 font-bold text-right">Conversions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#2B1600]/8">
                        {analytics.channels.map((ch) => (
                          <tr key={ch.name} className="hover:bg-[#FAF8F4]/90 transition-colors">
                            <td className="py-4 font-bold text-[#2B1600]">
                              <div className="flex items-center gap-3">
                                <span
                                  className="flex h-8 w-8 items-center justify-center rounded-xl text-xs font-black text-white shadow-xs"
                                  style={{ backgroundColor: ch.color }}
                                >
                                  {ch.name[0]}
                                </span>
                                <span>{ch.name}</span>
                              </div>
                            </td>
                            <td className="py-4 text-center font-mono text-[#2B1600]/75">{ch.sessions}</td>
                            <td className="py-4 text-center font-mono font-bold text-[#2B1600]">{ch.orders}</td>
                            <td className="py-4 text-right font-mono font-bold text-[#2B1600]">{ch.sales}</td>
                            <td className="py-4 text-right font-mono font-bold text-[#0284C7]">{ch.conv}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>

                <article className="dash-card-in xl:col-span-4 rounded-[1.625rem] border border-[#2B1600]/10 bg-white p-6 sm:p-7 shadow-[0_0.75rem_2.25rem_-0.75rem_rgba(43,22,0,0.06)] transition-all duration-300 hover:border-[#CFB37F] hover:shadow-[0_1.25rem_3rem_-0.75rem_rgba(43,22,0,0.1)] flex flex-col justify-between space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-arch text-xl font-black text-[#2B1600]">Smart PG Rails</h2>
                      <p className="mt-0.5 text-xs text-[#2B1600]/60">Live payment gateway uptime</p>
                    </div>
                    <Activity className="h-5 w-5 text-[#0284C7]" />
                  </div>

                  <div className="space-y-3.5">
                    {(cockpit.gateways || []).map((gw) => (
                      <div key={gw.name} className="rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4] p-4 transition-colors hover:bg-white">
                        <div className="flex items-center justify-between text-xs font-bold text-[#2B1600]">
                          <span className="inline-flex items-center gap-2">
                            <Zap className="h-3.5 w-3.5 text-[#A76F2E]" />
                            {gw.name}
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[0.6875rem] text-emerald-800">
                            {gw.uptime}
                          </span>
                        </div>
                        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#2B1600]/10">
                          <div style={{ width: gw.share }} className="h-full rounded-full bg-gradient-to-r from-[#0284C7] to-[#10B981]" />
                        </div>
                        <p className="mt-1.5 text-right font-mono text-[0.6875rem] font-semibold text-[#2B1600]/60">
                          {gw.share} traffic share
                        </p>
                      </div>
                    ))}
                  </div>
                </article>
              </div>
            </div>
          ) : activeTab === 'orders' ? (
            <OrdersLedger
              fallbackOrders={cockpit.recentOrders}
              dateWindow={dateWindow}
              onSelectOrder={handleSelectOrder}
            />
          ) : activeTab === 'abandoned' ? (
            <AbandonedLedger dateWindow={dateWindow} onSelectCheckout={handleSelectAbandoned} />
          ) : activeTab === 'shipping' ? (
            <ShippingProfilesView onSelectProfile={handleSelectShippingProfile} />
          ) : activeTab === 'coupons' ? (
            <CouponsLedger dateWindow={dateWindow} />
          ) : activeTab === 'offers' ? (
            <PaymentOffersLedger dateWindow={dateWindow} />
          ) : activeTab === 'upsell' ? (
            <UpsellStudioView
              initialSubTab={
                location.pathname.endsWith('/collection') ? 'collection' : 'products'
              }
              onChangeSubTab={(sub) =>
                navigate(sub === 'collection' ? '/dashboard/upsell/collection' : '/dashboard/upsell/products')
              }
            />
          ) : activeTab === 'customization' ? (
            <CustomizationStudioView
              initialTab={
                ['general', 'login', 'address', 'payments'].includes(routeCustomTab)
                  ? routeCustomTab
                  : 'general'
              }
              onChangeTab={(tab) => navigate(`/dashboard/customization/${tab}`)}
            />
          ) : activeTab === 'rto' ? (
            <RtoSuiteView />
          ) : (
            <SettingsStudioView
              initialTab={routeSettingsTab || 'store'}
              user={user}
              dateWindow={dateWindow}
              onChangeTab={(sub) => navigate(`/dashboard/settings/${sub}`)}
              onSaveStore={handleSaveStore}
              onOpenCustomizationPayments={() => navigate('/dashboard/customization/payments')}
            />
          )}
          </DashboardErrorBoundary>
        </main>
      </div>
    </div>
  );
}
