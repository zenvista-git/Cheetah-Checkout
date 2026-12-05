import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Activity,
  Blocks,
  CreditCard,
  Key,
  Lock,
  Receipt,
  Store,
  Users,
  Wallet,
  Webhook,
} from 'lucide-react';
import {
  addStoreTeamMember,
  appendActivity,
  createStoreApiKey,
  deleteStoreTeamMember,
  fetchLiveStoreMe,
  fetchSettings,
  mergeRemoteWorkspaceIntoSettings,
  revokeStoreApiKey,
  resendTeamInvite,
  saveLiveStoreMe,
  saveSettings,
  sendTestStoreWebhook,
  testPaymentGatewayConnection,
  topUpStoreCredits,
  updateStoreTeamMember,
} from '../../services/settingsApi';
import ShopifyConnectModal from './ShopifyConnectModal';
import {
  IntegrationsTab,
  PaymentsGatewayTab,
  StoreDetailsTab,
  TaxesDutiesTab,
} from './StoreAndIntegrationsTabs';
import {
  ActivityLogsTab,
  ApiKeysTab,
  BillingUsageTab,
  ChangePasswordTab,
  UsersPermissionsTab,
  WebhookLogsTab,
} from './OpsAndSecurityTabs';

const SETTINGS_NAV = [
  { id: 'store', label: 'Store Details', Icon: Store },
  { id: 'payments', label: 'Payments', Icon: CreditCard },
  { id: 'taxes', label: 'Taxes & Duties', Icon: Receipt },
  { id: 'integrations', label: 'Integrations', Icon: Blocks },
  { id: 'api-keys', label: 'API Keys', Icon: Key },
  { id: 'billing', label: 'Billing & Usage', Icon: Wallet },
  { id: 'users', label: 'Users & Permissions', Icon: Users },
  { id: 'activity', label: 'Activity Logs', Icon: Activity },
  { id: 'webhook-logs', label: 'Webhook Logs', Icon: Webhook },
  { id: 'change-password', label: 'Change Password', Icon: Lock },
];

export default function SettingsStudioView({
  initialTab = 'store',
  user,
  dateWindow = null,
  onChangeTab,
  onSaveStore,
  onOpenCustomizationPayments,
}) {
  const location = useLocation();
  const [activeSubTab, setActiveSubTab] = useState(initialTab);
  const [settings, setSettings] = useState(() => fetchSettings(user));
  const [shopifyModalOpen, setShopifyModalOpen] = useState(false);
  const [shopifyBanner, setShopifyBanner] = useState(null);

  useEffect(() => {
    setActiveSubTab(initialTab);
  }, [initialTab]);

  const hydrateFromBackend = async () => {
    try {
      const bundle = await fetchLiveStoreMe();
      if (bundle?.success && bundle?.store) {
        setSettings((prev) => {
          const merged = mergeRemoteWorkspaceIntoSettings(prev, bundle);
          saveSettings(merged, user);
          return merged;
        });
      }
    } catch (err) {
      console.warn('[Settings] Live store hydration failed:', err.message);
    }
  };

  useEffect(() => {
    setSettings(fetchSettings(user));
    if (user?.id) {
      hydrateFromBackend();
    }
  }, [user?.id]);

  // Handle Shopify OAuth redirect return (?connected=shopify_success | ?shopify_error=...)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const connected = params.get('connected');
    const shop = params.get('shop');
    const errMsg = params.get('shopify_error');

    if (connected === 'shopify_success') {
      setShopifyBanner({
        type: 'success',
        text: `Shopify store ${shop || ''} connected and synced successfully.`,
      });
      hydrateFromBackend();
      onSaveStore?.({ refreshOnly: true });
      window.history.replaceState({}, '', location.pathname);
    } else if (errMsg) {
      setShopifyBanner({
        type: 'error',
        text: errMsg,
      });
      window.history.replaceState({}, '', location.pathname);
    }
  }, [location.search]);

  const selectSubTab = (id) => {
    setActiveSubTab(id);
    onChangeTab?.(id);
  };

  const commitUpdate = async (updaterFn, activityLabel = '', remotePatch = null) => {
    setSettings((prev) => {
      const updated = updaterFn(prev);
      const withLog = activityLabel
        ? { ...updated, activityLogs: appendActivity(updated, user, activityLabel) }
        : updated;
      saveSettings(withLog, user);
      return withLog;
    });

    if (remotePatch) {
      try {
        const res = await saveLiveStoreMe({
          ...remotePatch,
          ...(activityLabel ? { activityLabel } : {}),
        });
        if (res?.moduleKey === 'payment_gateways' && res?.moduleConfig) {
          setSettings((prev) => {
            const nextPay = { ...prev.paymentsConfig, ...res.moduleConfig };
            const updated = { ...prev, paymentsConfig: nextPay };
            saveSettings(updated, user);
            return updated;
          });
        }
        return res;
      } catch (err) {
        console.warn('[Settings] Remote persist skipped:', err.message);
      }
    }
  };

  const handleShopifyConnected = async (patch) => {
    await commitUpdate(
      (prev) => ({
        ...prev,
        storeDetails: { ...prev.storeDetails, ...patch },
      }),
      `Synced Shopify store (${patch.shopifyDomain || ''})`
    );
    await hydrateFromBackend();
    await onSaveStore?.({ storeDomain: patch.shopifyDomain });
  };

  const handleShopifyDisconnect = async () => {
    await commitUpdate(
      (prev) => ({
        ...prev,
        storeDetails: {
          ...prev.storeDetails,
          shopifyConnected: false,
          adminTokenMasked: '',
          storefrontTokenMasked: '',
        },
      }),
      'Disconnected Shopify store connection'
    );
    await onSaveStore?.({ refreshOnly: true });
    setShopifyModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {shopifyBanner && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs sm:text-sm font-bold ${
            shopifyBanner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <span>{shopifyBanner.text}</span>
          <button
            type="button"
            onClick={() => setShopifyBanner(null)}
            className="cursor-pointer rounded-lg px-2 py-0.5 text-xs underline"
          >
            Dismiss
          </button>
        </div>
      )}

    <section className="dash-card-in grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Settings Sub-Sidebar */}
      <aside className="lg:col-span-3 rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-2.5 shadow-xs space-y-1">
        {SETTINGS_NAV.map((item) => {
          const Icon = item.Icon;
          const active = activeSubTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectSubTab(item.id)}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs sm:text-sm font-bold transition-all ${
                active
                  ? 'bg-[#2B1600] text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                  : 'text-[#2B1600]/70 hover:bg-[#FAF8F4] hover:text-[#2B1600]'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#CFB37F]' : 'text-[#A76F2E]'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Right Active Settings Content */}
      <div className="lg:col-span-9">
        {activeSubTab === 'store' && (
          <StoreDetailsTab
            storeDetails={settings.storeDetails}
            onOpenShopifyConnect={() => setShopifyModalOpen(true)}
            onNavigateTab={selectSubTab}
            onUpdateStoreDetails={(patch, logText) =>
              commitUpdate(
                (prev) => {
                  const nextStore = { ...prev.storeDetails, ...patch };
                  return { ...prev, storeDetails: nextStore };
                },
                logText,
                {
                  moduleKey: 'business_details',
                  configJson: { ...settings.storeDetails, ...patch },
                }
              )
            }
          />
        )}

        {activeSubTab === 'payments' && (
          <PaymentsGatewayTab
            paymentsConfig={settings.paymentsConfig}
            onOpenCustomizationPayments={onOpenCustomizationPayments}
            onTestGateway={async (payload) => {
              const res = await testPaymentGatewayConnection(payload);
              await hydrateFromBackend();
              return res;
            }}
            onUpdatePayments={(patch, logText) =>
              commitUpdate(
                (prev) => ({ ...prev, paymentsConfig: { ...prev.paymentsConfig, ...patch } }),
                logText,
                {
                  moduleKey: 'payment_gateways',
                  configJson: { ...settings.paymentsConfig, ...patch },
                }
              )
            }
          />
        )}

        {activeSubTab === 'taxes' && (
          <TaxesDutiesTab
            taxesConfig={settings.taxesConfig}
            onUpdateTaxes={(patch, logText) =>
              commitUpdate(
                (prev) => ({ ...prev, taxesConfig: { ...prev.taxesConfig, ...patch } }),
                logText,
                {
                  originState: patch.originState,
                  taxesIncluded: patch.taxesIncluded,
                  taxOnShipping: patch.taxOnShipping,
                  ...(patch.overrides !== undefined
                    ? { moduleKey: 'tax_overrides', configJson: { overrides: patch.overrides } }
                    : {}),
                }
              )
            }
          />
        )}

        {activeSubTab === 'integrations' && (
          <IntegrationsTab
            integrations={settings.integrations}
            storeDetails={settings.storeDetails}
            onOpenShopifyConnect={() => setShopifyModalOpen(true)}
            onUpdateIntegration={(itemId, patch, itemName) => {
              const nextItems = (settings.integrations.items || []).map((it) =>
                it.id === itemId ? { ...it, ...patch } : it
              );
              return commitUpdate(
                (prev) => ({
                  ...prev,
                  integrations: {
                    ...prev.integrations,
                    items: nextItems,
                  },
                }),
                `Updated integration: ${itemName}`,
                {
                  moduleKey: 'integrations',
                  configJson: { items: nextItems },
                }
              );
            }}
          />
        )}

        {activeSubTab === 'api-keys' && (
          <ApiKeysTab
            apiKeys={settings.apiKeys || []}
            onGenerateKey={async (label) => {
              const res = await createStoreApiKey(label);
              if (res?.apiKey) {
                commitUpdate(
                  (prev) => ({
                    ...prev,
                    apiKeys: [res.apiKey, ...(prev.apiKeys || [])],
                  }),
                  `Generated API key (${label})`
                );
              }
            }}
            onRevokeKey={async (id) => {
              await revokeStoreApiKey(id);
              commitUpdate(
                (prev) => ({
                  ...prev,
                  apiKeys: (prev.apiKeys || []).filter((k) => k.id !== id),
                }),
                'Revoked API key'
              );
            }}
          />
        )}

        {activeSubTab === 'billing' && (
          <BillingUsageTab
            billing={settings.billing}
            dateWindow={dateWindow}
            onAddCredits={async (amount) => {
              const res = await topUpStoreCredits(amount);
              await hydrateFromBackend();
              await onSaveStore?.({ refreshOnly: true });
              if (res?.creditsBalance !== undefined) {
                commitUpdate(
                  (prev) => ({
                    ...prev,
                    billing: { ...prev.billing, creditsBalance: res.creditsBalance },
                  }),
                  `Added ₹${amount} checkout credits`
                );
              }
            }}
          />
        )}

        {activeSubTab === 'users' && (
          <UsersPermissionsTab
            user={user}
            storeDetails={settings.storeDetails}
            teamUsers={settings.teamUsers || []}
            onAddUser={async (u) => {
              const res = await addStoreTeamMember(u);
              if (res?.member) {
                commitUpdate(
                  (prev) => {
                    const filtered = (prev.teamUsers || []).filter((x) => x.id !== res.member.id);
                    return {
                      ...prev,
                      teamUsers: [res.member, ...filtered],
                    };
                  },
                  `Invited team user (${u.email})`
                );
              }
              return res;
            }}
            onResendInvite={(id) => resendTeamInvite(id)}
            onUpdateRole={async (id, role) => {
              const res = await updateStoreTeamMember(id, { role });
              if (res?.member) {
                commitUpdate(
                  (prev) => ({
                    ...prev,
                    teamUsers: (prev.teamUsers || []).map((u) =>
                      u.id === id ? { ...u, role: res.member.role } : u
                    ),
                  }),
                  `Updated team member role (${res.member.email})`
                );
              }
              return res;
            }}
            onDeleteUser={async (id) => {
              await deleteStoreTeamMember(id);
              commitUpdate(
                (prev) => ({
                  ...prev,
                  teamUsers: (prev.teamUsers || []).filter((u) => u.id !== id),
                }),
                'Removed team user'
              );
            }}
          />
        )}

        {activeSubTab === 'activity' && (
          <ActivityLogsTab logs={settings.activityLogs || []} dateWindow={dateWindow} />
        )}

        {activeSubTab === 'webhook-logs' && (
          <WebhookLogsTab
            logs={settings.webhookLogs || []}
            dateWindow={dateWindow}
            onSendTestWebhook={async () => {
              await sendTestStoreWebhook('orders/test_ping');
              await hydrateFromBackend();
            }}
            onRefreshLogs={hydrateFromBackend}
          />
        )}

        {activeSubTab === 'change-password' && (
          <ChangePasswordTab
            onPasswordUpdated={() =>
              commitUpdate((prev) => prev, 'Updated account security password')
            }
          />
        )}
      </div>

      {/* Shopify Store Redirect & OAuth Connect Modal */}
      {shopifyModalOpen && (
        <ShopifyConnectModal
          user={user}
          storeDetails={settings.storeDetails}
          onClose={() => setShopifyModalOpen(false)}
          onConnected={handleShopifyConnected}
          onDisconnect={handleShopifyDisconnect}
        />
      )}
    </section>
    </div>
  );
}
