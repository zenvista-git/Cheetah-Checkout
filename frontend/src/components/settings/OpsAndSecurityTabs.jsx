import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Key,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';

/* ------------------------- 5. API KEYS TAB ------------------------- */
export function ApiKeysTab({ apiKeys, onGenerateKey, onRevokeKey }) {
  const [label, setLabel] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState('');

  const handleCopy = async (id, val) => {
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      // ignore clipboard restrictions
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 1500);
  };

  const handleCreate = (e) => {
    e.preventDefault();
    onGenerateKey(label.trim() || 'Server-to-Server API Key');
    setLabel('');
    setModalOpen(false);
  };

  return (
    <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-arch text-base font-black text-[#2B1600]">API Keys</h3>
          <p className="text-xs text-[#2B1600]/60">Manage API keys for your platform &amp; custom headless integrations.</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Generate API Key</span>
        </button>
      </div>

      {apiKeys.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CFB37F] bg-[#FAF8F4]/60 p-10 text-center">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFB37F] bg-white px-4 py-2 text-xs font-bold text-[#2B1600]"
          >
            <Plus className="h-3.5 w-3.5 text-[#A76F2E]" />
            <span>Generate API Key</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {apiKeys.map((k) => (
            <div
              key={k.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4]/60 p-4 text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Key className="h-3.5 w-3.5 text-[#A76F2E]" />
                  <span className="font-bold text-sm text-[#2B1600]">{k.label}</span>
                  <span className="font-mono text-[0.6875rem] text-[#2B1600]/50">Created {k.createdAt}</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[#2B1600]/80">
                  <span>Public: <strong>{k.publicKey}</strong></span>
                  <button
                    type="button"
                    onClick={() => handleCopy(k.id, k.publicKey)}
                    className="inline-flex cursor-pointer items-center gap-1 text-[#A76F2E] hover:text-[#2B1600]"
                  >
                    {copiedId === k.id ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedId === k.id ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRevokeKey(k.id)}
                className="cursor-pointer rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
              >
                Revoke
              </button>
            </div>
          ))}
        </div>
      )}

      {modalOpen &&
        createPortal(
          <div
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/60 p-4 backdrop-blur-xs"
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleCreate}
              className="w-full max-w-sm overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-[#2B1600] px-5 py-4 text-[#CFB37F]">
                <h3 className="font-arch text-base font-black">Generate New API Key</h3>
                <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 text-xs">
                <label className="block font-bold text-[#2B1600]">
                  Key Label
                  <input
                    type="text"
                    required
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="e.g. Shopify Custom Headless Bridge"
                    className="mt-1.5 w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 outline-none focus:border-[#CFB37F]"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#2B1600]/10 px-5 py-3.5">
                <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer px-4 py-2 text-xs font-bold">
                  Cancel
                </button>
                <button type="submit" className="cursor-pointer rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F]">
                  Generate Key
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </section>
  );
}

/* ------------------------- 6. BILLING & USAGE TAB ------------------------- */
export function BillingUsageTab({ billing, onAddCredits }) {
  const [subTab, setSubTab] = useState('usage'); // 'usage' | 'invoices'
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [topupAmt, setTopupAmt] = useState(2000);

  return (
    <div className="space-y-5">
      {/* Credits Header Card */}
      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-arch text-base font-black text-[#2B1600]">Billing &amp; Usage</h3>
            <p className="text-xs text-[#2B1600]/60">Manage checkout credits, tier fee slabs &amp; invoices.</p>
          </div>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Credits</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#CFB37F]/45 bg-[#FAF8F4] p-4">
          <div>
            <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-[#A76F2E]">Available credits</p>
            <p className="mt-1 font-arch text-2xl font-black text-[#2B1600]">
              ₹{Number(billing.creditsBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
          </div>
          <div className="text-xs text-[#2B1600]/70">
            <p className="font-bold text-[#2B1600]">About 45 days of credit left</p>
            <p>Spending ₹64.52 a day • Tier 1 active</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-emerald-100 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
              Active
            </span>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="cursor-pointer rounded-xl border border-[#CFB37F] bg-white px-3.5 py-1.5 text-xs font-bold text-[#2B1600] hover:bg-[#2B1600] hover:text-[#CFB37F]"
            >
              Add credits →
            </button>
          </div>
        </div>
      </section>

      {/* Tiers Grid */}
      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-[#A76F2E]">
              Your current tier • this cycle
            </p>
            <h4 className="font-arch text-lg font-black text-[#2B1600]">Tier 1 • sales ₹0 – ₹1.50L</h4>
          </div>
          <span className="font-mono text-xs font-bold text-[#2B1600]">
            This cycle ₹{(Number(billing.cycleGmv || 0) / 1000).toFixed(1)}K
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
          <div className="rounded-2xl border-2 border-[#2B1600] bg-[#FAF8F4] p-4 space-y-2">
            <div className="flex justify-between font-bold">
              <span className="text-[#A76F2E]">TIER 1</span>
              <span className="text-[#2B1600]">Current</span>
            </div>
            <p className="font-mono text-sm font-black text-[#2B1600]">₹0 - ₹1.50L</p>
            <div className="flex justify-between pt-2 border-t border-[#2B1600]/10">
              <span className="text-[#2B1600]/65">Basic Plan</span>
              <span className="font-mono font-bold text-[#0284C7]">₹2,000.00</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#2B1600]/10 bg-white p-4 space-y-1.5">
            <div className="flex justify-between font-bold">
              <span>TIER 2</span>
              <span className="text-[#A76F2E]">Next</span>
            </div>
            <p className="font-mono text-sm font-black text-[#2B1600]">₹1.50L - ₹5L</p>
            <div className="pt-1 space-y-1 text-[#2B1600]/75">
              <div className="flex justify-between"><span>COD Order</span><strong className="font-mono">1.2%</strong></div>
              <div className="flex justify-between"><span>Partial COD</span><strong className="font-mono">1.2%</strong></div>
              <div className="flex justify-between"><span>Paid Order</span><strong className="font-mono">1.2%</strong></div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#2B1600]/10 bg-white p-4 space-y-1.5">
            <div className="flex justify-between font-bold">
              <span>TIER 3</span>
            </div>
            <p className="font-mono text-sm font-black text-[#2B1600]">₹5L+</p>
            <div className="pt-1 space-y-1 text-[#2B1600]/75">
              <div className="flex justify-between"><span>COD Order</span><strong className="font-mono">1%</strong></div>
              <div className="flex justify-between"><span>Partial COD</span><strong className="font-mono">1%</strong></div>
              <div className="flex justify-between"><span>Paid Order</span><strong className="font-mono">1%</strong></div>
            </div>
          </div>
        </div>
      </section>

      {/* Usage History / Invoices */}
      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="inline-flex items-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-1 text-xs">
          {[
            ['usage', 'Usage History'],
            ['invoices', 'Invoices'],
          ].map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 font-bold ${
                subTab === id ? 'bg-[#2B1600] text-[#CFB37F]' : 'text-[#2B1600]/65'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {subTab === 'usage' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#2B1600]/10 text-[#2B1600]/55 uppercase">
                  <th className="pb-2.5 font-bold">Date</th>
                  <th className="pb-2.5 font-bold">Orders</th>
                  <th className="pb-2.5 font-bold">Daily GMV</th>
                  <th className="pb-2.5 font-bold">Cumulative GMV</th>
                  <th className="pb-2.5 font-bold">Tier</th>
                  <th className="pb-2.5 font-bold">Credits In/Out</th>
                  <th className="pb-2.5 font-bold text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B1600]/8 font-mono">
                {(billing.usageHistory || []).map((row) => (
                  <tr key={row.date} className="hover:bg-[#FAF8F4]">
                    <td className="py-3 font-sans font-bold text-[#0284C7]">{row.date}</td>
                    <td className="py-3">{row.orders}</td>
                    <td className="py-3">₹{row.dailyGmv.toLocaleString('en-IN')}</td>
                    <td className="py-3">₹{row.cumulativeGmv.toLocaleString('en-IN')}</td>
                    <td className="py-3">
                      <span className="rounded-full bg-[#FAF8F4] border border-[#CFB37F] px-2 py-0.5 text-[0.625rem] font-bold text-[#A76F2E]">
                        {row.tier}
                      </span>
                    </td>
                    <td className="py-3 text-rose-600">₹{Math.abs(row.creditsDelta).toFixed(2)} ↗</td>
                    <td className="py-3 text-right font-bold text-[#2B1600]">₹{row.balance.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-4 flex items-center justify-between text-xs">
            <div>
              <p className="font-bold text-[#2B1600]">INV-CC-2026-11 • November Platform Cycle</p>
              <p className="text-[#2B1600]/60">Paid via Credits Balance • ₹2,000.00 + 18% GST</p>
            </div>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">Paid</span>
          </div>
        )}
      </section>

      {addModalOpen &&
        createPortal(
          <div
            onClick={() => setAddModalOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/60 p-4 backdrop-blur-xs"
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                onAddCredits(Number(topupAmt || 0));
                setAddModalOpen(false);
              }}
              className="w-full max-w-sm overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-[#2B1600] px-5 py-4 text-[#CFB37F]">
                <h3 className="font-arch text-base font-black">Add Checkout Credits</h3>
                <button type="button" onClick={() => setAddModalOpen(false)} className="cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <div className="flex gap-2">
                  {[1000, 2000, 5000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setTopupAmt(v)}
                      className={`flex-1 cursor-pointer rounded-xl border py-2 font-mono font-bold ${
                        Number(topupAmt) === v ? 'border-[#2B1600] bg-[#FAF8F4]' : 'border-[#2B1600]/15'
                      }`}
                    >
                      ₹{v}
                    </button>
                  ))}
                </div>
                <label className="block font-bold text-[#2B1600]">
                  Custom Top-Up Amount (₹)
                  <input
                    type="number"
                    min="500"
                    value={topupAmt}
                    onChange={(e) => setTopupAmt(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 font-mono font-bold outline-none"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#2B1600]/10 px-5 py-3.5">
                <button type="button" onClick={() => setAddModalOpen(false)} className="cursor-pointer px-4 py-2 text-xs font-bold">
                  Cancel
                </button>
                <button type="submit" className="cursor-pointer rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F]">
                  Add ₹{topupAmt} Credits
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}

/* ------------------------- 7. USERS & PERMISSIONS TAB ------------------------- */
export function UsersPermissionsTab({ user, storeDetails, teamUsers, onAddUser, onDeleteUser }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', role: 'Staff' });

  const ownerInitials = (storeDetails.storeName || user?.name || 'M')
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    onAddUser(form);
    setForm({ name: '', email: '', role: 'Staff' });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-3">
        <div>
          <h3 className="font-arch text-base font-black text-[#2B1600]">Store owner</h3>
          <p className="text-xs text-[#2B1600]/55">Note: some owner permissions can&apos;t be assigned to staff.</p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4] p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2B1600] text-xs font-bold text-[#CFB37F]">
            {ownerInitials}
          </span>
          <div className="text-xs">
            <p className="font-bold text-sm text-[#2B1600]">{storeDetails.storeName || user?.name || 'Merchant Owner'}</p>
            <p className="text-[#2B1600]/70">{user?.email || 'Not set'}</p>
            <p className="text-[#2B1600]/50 mt-0.5">Last login: Active 2-Step Verified Session</p>
          </div>
        </div>
      </section>

      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-arch text-base font-black text-[#2B1600]">Users and Permissions</h3>
            <p className="text-xs text-[#2B1600]/60">Manage team access for your CheetahCheckout platform.</p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add user</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {teamUsers.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4]/55 p-4 text-xs"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#CFB37F] bg-white font-bold text-[#A76F2E]">
                  {u.initials}
                </span>
                <div>
                  <p className="font-bold text-sm text-[#2B1600]">
                    {u.name} <span className="ml-1.5 rounded-full bg-white border border-[#CFB37F]/50 px-2 py-0.5 text-[0.625rem] text-[#A76F2E]">{u.role}</span>
                  </p>
                  <p className="text-[#2B1600]/70">{u.email}</p>
                  <p className="text-[#2B1600]/50">Last login: {u.lastLogin}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDeleteUser(u.id)}
                className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white p-2 text-[#2B1600]/65 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {modalOpen &&
        createPortal(
          <div
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/60 p-4 backdrop-blur-xs"
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSubmit}
              className="w-full max-w-sm overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-[#2B1600] px-5 py-4 text-[#CFB37F]">
                <h3 className="font-arch text-base font-black">Invite Staff User</h3>
                <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <label className="block font-bold text-[#2B1600]">
                  Name
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 outline-none"
                  />
                </label>
                <label className="block font-bold text-[#2B1600]">
                  Email
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 outline-none"
                  />
                </label>
                <label className="block font-bold text-[#2B1600]">
                  Role
                  <select
                    value={form.role}
                    onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-[#2B1600]/15 px-3 py-2 outline-none"
                  >
                    <option value="Admin">Admin</option>
                    <option value="Staff">Staff</option>
                    <option value="Developer">Developer</option>
                    <option value="Finance">Finance</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#2B1600]/10 px-5 py-3.5">
                <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer px-4 py-2 text-xs font-bold">
                  Cancel
                </button>
                <button type="submit" className="cursor-pointer rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F]">
                  Add User
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}

/* ------------------------- 8. ACTIVITY LOGS TAB ------------------------- */
export function ActivityLogsTab({ logs }) {
  const [limit, setLimit] = useState(5);
  const visible = logs.slice(0, limit);

  return (
    <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
      <div className="divide-y divide-[#2B1600]/8">
        {visible.map((ev) => (
          <div key={ev.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2B1600] text-xs font-bold text-[#CFB37F]">
                {(ev.actor || 'M').trim().slice(0, 2).toUpperCase()}
              </span>
              <div className="text-xs space-y-0.5">
                <p className="font-bold text-[#2B1600]">{ev.actor}</p>
                <p className="text-[#2B1600]/55">{ev.email}</p>
                <p className="font-semibold text-[#A76F2E] pt-0.5">{ev.action}</p>
              </div>
            </div>
            <span className="font-mono text-xs text-[#2B1600]/60">{ev.date}</span>
          </div>
        ))}
      </div>

      {limit < logs.length && (
        <button
          type="button"
          onClick={() => setLimit((l) => l + 5)}
          className="cursor-pointer text-xs font-bold text-[#0284C7] hover:underline"
        >
          ⌄ Load More
        </button>
      )}
    </section>
  );
}

/* ------------------------- 9. WEBHOOK LOGS TAB ------------------------- */
export function WebhookLogsTab({ logs }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 10;

  const filtered = logs.filter(
    (l) =>
      !search.trim() ||
      l.destination.toLowerCase().includes(search.toLowerCase()) ||
      l.event.toLowerCase().includes(search.toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#CFB37F]/40 bg-white p-4 shadow-xs">
          <p className="text-[0.6875rem] font-bold uppercase text-[#2B1600]/55">Total Events</p>
          <p className="mt-1 font-arch text-2xl font-black text-[#2B1600]">119</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
          <p className="text-[0.6875rem] font-bold uppercase text-[#2B1600]/55">Delivered</p>
          <p className="mt-1 font-arch text-2xl font-black text-emerald-700">119</p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-white p-4 shadow-xs">
          <p className="text-[0.6875rem] font-bold uppercase text-[#2B1600]/55">Failed</p>
          <p className="mt-1 font-arch text-2xl font-black text-rose-600">0</p>
        </div>
      </div>

      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-arch text-base font-black text-[#2B1600]">Webhook &amp; Logs</h3>
            <p className="text-xs text-[#2B1600]/60">Monitor webhook deliveries, inspect events, and troubleshoot endpoints.</p>
          </div>
          <div className="flex items-center rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4] px-3 py-1.5 text-xs">
            <Search className="h-3.5 w-3.5 text-[#A76F2E]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search destination or event..."
              className="ml-2 w-48 bg-transparent text-[#2B1600] outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#2B1600]/10 text-[#2B1600]/55 uppercase">
                <th className="pb-2.5 font-bold">Destination</th>
                <th className="pb-2.5 font-bold">Webhook Version</th>
                <th className="pb-2.5 font-bold">Status</th>
                <th className="pb-2.5 font-bold">Attempts</th>
                <th className="pb-2.5 font-bold text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2B1600]/8">
              {paged.map((row) => (
                <tr key={row.id} className="hover:bg-[#FAF8F4]">
                  <td className="py-3 font-mono text-[#2B1600] max-w-[16rem] truncate">{row.destination}</td>
                  <td className="py-3">
                    <span className="rounded-full bg-[#FAF8F4] border border-[#CFB37F] px-2.5 py-0.5 font-mono text-[0.6875rem] font-bold text-[#A76F2E]">
                      {row.version}
                    </span>
                  </td>
                  <td className="py-3 font-mono font-bold text-emerald-700">{row.status}</td>
                  <td className="py-3 text-[#2B1600]/70">{row.attempts}</td>
                  <td className="py-3 text-right font-mono text-[#2B1600]/65">{row.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-[#2B1600]/8 pt-3 text-xs">
          <span className="text-[#2B1600]/60">Page {safePage} of {totalPages}</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="cursor-pointer rounded-lg border border-[#2B1600]/12 px-2.5 py-1 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="cursor-pointer rounded-lg border border-[#2B1600]/12 px-2.5 py-1 disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ------------------------- 10. CHANGE PASSWORD TAB ------------------------- */
export function ChangePasswordTab({ onPasswordUpdated }) {
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [show, setShow] = useState({ old: false, nw: false, cf: false });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const canSubmit = oldPw.length >= 6 && newPw.length >= 8 && newPw === confirmPw;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) {
      setMsg({ type: 'error', text: 'New password must be 8+ characters and match confirmation.' });
      return;
    }
    setMsg({ type: 'ok', text: 'Password updated cleanly for your merchant cockpit.' });
    onPasswordUpdated?.();
    setOldPw('');
    setNewPw('');
    setConfirmPw('');
  };

  return (
    <section className="max-w-xl rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-6 shadow-xs space-y-4">
      <h3 className="font-arch text-base font-black text-[#2B1600]">Change Password</h3>

      {msg.text && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-bold ${
            msg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
        {[
          ['old', 'Old Password', oldPw, setOldPw],
          ['nw', 'New Password', newPw, setNewPw],
          ['cf', 'Confirm Password', confirmPw, setConfirmPw],
        ].map(([key, label, val, setter]) => (
          <div key={key}>
            <label className="block text-xs font-bold text-[#2B1600]">{label}</label>
            <div className="mt-1.5 flex items-center rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/50 px-3.5 py-2.5 focus-within:border-[#CFB37F] focus-within:bg-white">
              <input
                type={show[key] ? 'text' : 'password'}
                value={val}
                onChange={(e) => setter(e.target.value)}
                className="flex-1 bg-transparent text-[#2B1600] outline-none"
              />
              <button
                type="button"
                onClick={() => setShow((p) => ({ ...p, [key]: !p[key] }))}
                className="cursor-pointer text-[#2B1600]/50 hover:text-[#2B1600]"
              >
                {show[key] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        ))}

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={!canSubmit}
            className="cursor-pointer rounded-xl bg-[#2B1600] px-5 py-2.5 text-xs font-bold text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Change Password
          </button>
        </div>
      </form>
    </section>
  );
}
