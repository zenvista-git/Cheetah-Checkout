import { useEffect, useState } from 'react';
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
import { appendActivity, fetchSettings, saveSettings } from '../../services/settingsApi';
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
  onChangeTab,
  onSaveStore,
  onOpenCustomizationPayments,
}) {
  const [activeSubTab, setActiveSubTab] = useState(initialTab);
  const [settings, setSettings] = useState(() => fetchSettings(user));
  const [shopifyModalOpen, setShopifyModalOpen] = useState(false);

  useEffect(() => {
    setActiveSubTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setSettings(fetchSettings(user));
  }, [user?.id]);

  const selectSubTab = (id) => {
    setActiveSubTab(id);
    onChangeTab?.(id);
  };

  const commitUpdate = async (updaterFn, activityLabel = '') => {
    setSettings((prev) => {
      const updated = updaterFn(prev);
      const withLog = activityLabel
        ? { ...updated, activityLogs: appendActivity(updated, user, activityLabel) }
        : updated;
      saveSettings(withLog, user);
      return withLog;
    });
  };

  const handleShopifyConnected = async (patch) => {
    await commitUpdate(
      (prev) => ({
        ...prev,
        storeDetails: { ...prev.storeDetails, ...patch },
      }),
      `Connected Shopify store (${patch.shopifyDomain})`
    );
    if (onSaveStore && patch.shopifyDomain) {
      await onSaveStore({ storeDomain: patch.shopifyDomain });
    }
  };

  const handleShopifyDisconnect = async () => {
    await commitUpdate(
      (prev) => ({
        ...prev,
        storeDetails: {
          ...prev.storeDetails,
          shopifyConnected: false,
          adminApiToken: '',
          storefrontApiToken: '',
        },
      }),
      'Disconnected Shopify store connection'
    );
    setShopifyModalOpen(false);
  };

  return (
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
                (prev) => ({ ...prev, storeDetails: { ...prev.storeDetails, ...patch } }),
                logText
              )
            }
          />
        )}

        {activeSubTab === 'payments' && (
          <PaymentsGatewayTab
            paymentsConfig={settings.paymentsConfig}
            onOpenCustomizationPayments={onOpenCustomizationPayments}
            onUpdatePayments={(patch, logText) =>
              commitUpdate(
                (prev) => ({ ...prev, paymentsConfig: { ...prev.paymentsConfig, ...patch } }),
                logText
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
                logText
              )
            }
          />
        )}

        {activeSubTab === 'integrations' && (
          <IntegrationsTab
            integrations={settings.integrations}
            storeDetails={settings.storeDetails}
            onOpenShopifyConnect={() => setShopifyModalOpen(true)}
            onUpdateIntegration={(itemId, patch, itemName) =>
              commitUpdate(
                (prev) => ({
                  ...prev,
                  integrations: {
                    ...prev.integrations,
                    items: (prev.integrations.items || []).map((it) =>
                      it.id === itemId ? { ...it, ...patch } : it
                    ),
                  },
                }),
                `Updated integration: ${itemName}`
              )
            }
          />
        )}

        {activeSubTab === 'api-keys' && (
          <ApiKeysTab
            apiKeys={settings.apiKeys || []}
            onGenerateKey={(label) =>
              commitUpdate(
                (prev) => ({
                  ...prev,
                  apiKeys: [
                    {
                      id: `key-${Date.now()}`,
                      label,
                      publicKey: `ck_live_${Math.random().toString(36).slice(2, 14)}`,
                      secretKey: `ck_sec_${Math.random().toString(36).slice(2, 18)}`,
                      createdAt: new Date().toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      }),
                    },
                    ...(prev.apiKeys || []),
                  ],
                }),
                `Generated API key (${label})`
              )
            }
            onRevokeKey={(id) =>
              commitUpdate(
                (prev) => ({
                  ...prev,
                  apiKeys: (prev.apiKeys || []).filter((k) => k.id !== id),
                }),
                'Revoked API key'
              )
            }
          />
        )}

        {activeSubTab === 'billing' && (
          <BillingUsageTab
            billing={settings.billing}
            onAddCredits={(amount) =>
              commitUpdate(
                (prev) => ({
                  ...prev,
                  billing: {
                    ...prev.billing,
                    creditsBalance: Number(prev.billing.creditsBalance || 0) + amount,
                  },
                }),
                `Added ₹${amount} checkout credits`
              )
            }
          />
        )}

        {activeSubTab === 'users' && (
          <UsersPermissionsTab
            user={user}
            storeDetails={settings.storeDetails}
            teamUsers={settings.teamUsers || []}
            onAddUser={(u) => {
              const initials = u.name
                .trim()
                .split(/\s+/)
                .map((w) => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();
              commitUpdate(
                (prev) => ({
                  ...prev,
                  teamUsers: [
                    { id: `u-${Date.now()}`, initials, ...u, lastLogin: 'Never' },
                    ...(prev.teamUsers || []),
                  ],
                }),
                `Added team user (${u.email})`
              );
            }}
            onDeleteUser={(id) =>
              commitUpdate(
                (prev) => ({
                  ...prev,
                  teamUsers: (prev.teamUsers || []).filter((u) => u.id !== id),
                }),
                'Removed team user'
              )
            }
          />
        )}

        {activeSubTab === 'activity' && <ActivityLogsTab logs={settings.activityLogs || []} />}

        {activeSubTab === 'webhook-logs' && <WebhookLogsTab logs={settings.webhookLogs || []} />}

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
  );
}
