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
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { changeAccountPassword } from '../../services/settingsApi';
import { isIsoWithinDateWindow } from '../../utils/dateRange';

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
export function BillingUsageTab({ billing, dateWindow = null, onAddCredits }) {
  const [subTab, setSubTab] = useState('usage'); // 'usage' | 'invoices'
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [topupAmt, setTopupAmt] = useState(2000);

  const allEntries = Array.isArray(billing.usageHistory) ? billing.usageHistory : [];
  const filteredEntries = allEntries.filter((row) => isIsoWithinDateWindow(row.createdAtIso, dateWindow));
  const topupInvoices = filteredEntries.filter((row) => row.entryType === 'CREDIT_TOPUP' || row.creditsDelta > 0);
  const feeSpendTotal = filteredEntries
    .filter((row) => row.entryType === 'FEE_DEDUCTION' || row.entryType === 'DAILY_USAGE')
    .reduce((sum, row) => sum + Math.abs(Number(row.creditsDelta || 0)), 0);
  const realCycleGmv = filteredEntries.reduce((sum, row) => Math.max(sum, Number(row.cumulativeGmv || 0)), Number(billing.cycleGmv || 0));
  const tierLabel = realCycleGmv >= 500000 ? 'Tier 3 • sales ₹5L+' : realCycleGmv >= 150000 ? 'Tier 2 • sales ₹1.50L – ₹5L' : 'Tier 1 • sales ₹0 – ₹1.50L';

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
            <p className="font-bold text-[#2B1600]">
              {dateWindow?.label || 'Current billing window'}
            </p>
            <p>
              Spend in window: ₹{feeSpendTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })} • {tierLabel.split('•')[0].trim()} active
            </p>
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
            <h4 className="font-arch text-lg font-black text-[#2B1600]">{tierLabel}</h4>
          </div>
          <span className="font-mono text-xs font-bold text-[#2B1600]">
            This cycle ₹{(realCycleGmv / 1000).toFixed(1)}K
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
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center font-sans text-xs text-[#2B1600]/55">
                      No billing ledger entries in selected date range ({dateWindow?.label || 'All'}).
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((row, idx) => (
                    <tr key={row.id || `${row.date}-${idx}`} className="hover:bg-[#FAF8F4]">
                      <td className="py-3 font-sans font-bold text-[#0284C7]">{row.date}</td>
                      <td className="py-3">{row.orders}</td>
                      <td className="py-3">₹{Number(row.dailyGmv || 0).toLocaleString('en-IN')}</td>
                      <td className="py-3">₹{Number(row.cumulativeGmv || 0).toLocaleString('en-IN')}</td>
                      <td className="py-3">
                        <span className="rounded-full bg-[#FAF8F4] border border-[#CFB37F] px-2 py-0.5 text-[0.625rem] font-bold text-[#A76F2E]">
                          {row.tier}
                        </span>
                      </td>
                      <td
                        className={`py-3 font-bold ${
                          Number(row.creditsDelta || 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {Number(row.creditsDelta || 0) >= 0 ? '+' : '−'}₹{Math.abs(Number(row.creditsDelta || 0)).toFixed(2)}
                      </td>
                      <td className="py-3 text-right font-bold text-[#2B1600]">
                        ₹{Number(row.balance || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-2.5">
            {topupInvoices.length === 0 ? (
              <div className="rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-6 text-center text-xs text-[#2B1600]/55">
                No credit top-up invoices recorded in this date window yet.
              </div>
            ) : (
              topupInvoices.map((inv, idx) => (
                <div
                  key={inv.id || idx}
                  className="rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-4 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-[#2B1600]">
                      INV-{String(inv.id || idx).slice(0, 8).toUpperCase()} • {inv.date}
                    </p>
                    <p className="text-[#2B1600]/60">
                      {inv.description || 'Checkout Credits Top-Up'} • ₹{Math.abs(Number(inv.creditsDelta || 0)).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">Paid</span>
                </div>
              ))
            )}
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
export function UsersPermissionsTab({
  user,
  storeDetails,
  teamUsers,
  onAddUser,
  onResendInvite,
  onUpdateRole,
  onDeleteUser,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', role: 'OPERATIONS' });
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState({ type: '', text: '', inviteUrl: '' });
  const [copiedInvite, setCopiedInvite] = useState(false);

  const ownerInitials = (storeDetails.storeName || user?.name || 'M')
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    setSubmitting(true);
    setNotice({ type: '', text: '', inviteUrl: '' });
    try {
      const res = await onAddUser(form);
      setNotice({
        type: 'ok',
        text: res?.message || `Invitation email sent to ${form.email.trim()}.`,
        inviteUrl: res?.inviteUrl || '',
      });
      setForm({ name: '', email: '', role: 'OPERATIONS' });
      setModalOpen(false);
    } catch (err) {
      setNotice({
        type: 'error',
        text: err.message || 'Could not invite user.',
        inviteUrl: '',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async (member) => {
    if (!onResendInvite) return;
    setBusyId(member.id);
    setNotice({ type: '', text: '', inviteUrl: '' });
    try {
      const res = await onResendInvite(member.id);
      setNotice({
        type: 'ok',
        text: res?.message || `Invitation email resent to ${member.email}.`,
        inviteUrl: res?.inviteUrl || '',
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err.message || 'Failed to resend invitation.',
        inviteUrl: '',
      });
    } finally {
      setBusyId('');
    }
  };

  const handleCopyInvite = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      // ignore clipboard errors
    }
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
            <p className="text-xs text-[#2B1600]/60">Manage team access &amp; email invitations for your CheetahCheckout platform.</p>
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

        {notice.text && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold ${
              notice.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            <span>{notice.text}</span>
            {notice.inviteUrl && (
              <button
                type="button"
                onClick={() => handleCopyInvite(notice.inviteUrl)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[0.6875rem] font-bold text-emerald-800"
              >
                <Copy className="h-3 w-3" />
                <span>{copiedInvite ? 'Copied Link!' : 'Copy Invite Link'}</span>
              </button>
            )}
          </div>
        )}

        <div className="space-y-2.5">
          {teamUsers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CFB37F] bg-[#FAF8F4]/60 p-8 text-center text-xs text-[#2B1600]/60">
              No team members invited yet. Click <strong>Add user</strong> to invite staff by email.
            </div>
          ) : (
            teamUsers.map((u) => {
              const isActive = u.status === 'ACTIVE' || u.lastLogin === 'Active';
              return (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4]/55 p-4 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#CFB37F] bg-white font-bold text-[#A76F2E]">
                      {u.initials}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-bold text-sm text-[#2B1600]">{u.name}</p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[0.625rem] font-bold ${
                            isActive
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-100 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {isActive ? 'Active' : 'Invited'}
                        </span>
                      </div>
                      <p className="text-[#2B1600]/70">{u.email}</p>
                      <p className="text-[#2B1600]/50">Status: {u.lastLogin}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={u.role || 'VIEWER'}
                      onChange={(e) => onUpdateRole?.(u.id, e.target.value)}
                      className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white px-2.5 py-1.5 font-mono text-[0.6875rem] font-bold text-[#2B1600] outline-none"
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="OPERATIONS">OPERATIONS</option>
                      <option value="FINANCE">FINANCE</option>
                      <option value="VIEWER">VIEWER</option>
                    </select>
                    <button
                      type="button"
                      disabled={busyId === u.id}
                      onClick={() => handleResend(u)}
                      title="Send / Resend invitation email"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#CFB37F] bg-white px-3 py-1.5 font-bold text-[#2B1600] hover:bg-[#FAF8F4] disabled:opacity-50"
                    >
                      <Mail className="h-3.5 w-3.5 text-[#A76F2E]" />
                      <span>{busyId === u.id ? 'Sending...' : 'Send Invite'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteUser(u.id)}
                      className="cursor-pointer rounded-xl border border-[#2B1600]/12 bg-white p-2 text-[#2B1600]/65 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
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
                    <option value="ADMIN">Admin</option>
                    <option value="OPERATIONS">Operations</option>
                    <option value="FINANCE">Finance</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#2B1600]/10 px-5 py-3.5">
                <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer px-4 py-2 text-xs font-bold">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cursor-pointer rounded-xl bg-[#2B1600] px-4 py-2 text-xs font-bold text-[#CFB37F] disabled:opacity-50"
                >
                  {submitting ? 'Sending Invite...' : 'Send Invitation'}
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
export function ActivityLogsTab({ logs, dateWindow = null }) {
  const [limit, setLimit] = useState(10);
  const dateFiltered = logs.filter((ev) => isIsoWithinDateWindow(ev.createdAtIso, dateWindow));
  const visible = dateFiltered.slice(0, limit);

  return (
    <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex items-center justify-between text-xs text-[#2B1600]/60">
        <span>Showing {visible.length} of {dateFiltered.length} events</span>
        {dateWindow?.label && <span className="font-mono font-bold text-[#A76F2E]">{dateWindow.label}</span>}
      </div>
      {dateFiltered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CFB37F] bg-[#FAF8F4]/60 p-8 text-center text-xs text-[#2B1600]/55">
          No activity events recorded in this date range.
        </div>
      ) : (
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
      )}

      {limit < dateFiltered.length && (
        <button
          type="button"
          onClick={() => setLimit((l) => l + 10)}
          className="cursor-pointer text-xs font-bold text-[#0284C7] hover:underline"
        >
          ⌄ Load More
        </button>
      )}
    </section>
  );
}

/* ------------------------- 9. WEBHOOK LOGS TAB ------------------------- */
export function WebhookLogsTab({ logs, dateWindow = null, onSendTestWebhook, onRefreshLogs }) {
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'delivered' | 'failed'
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sendingTest, setSendingTest] = useState(false);
  const [inspectRow, setInspectRow] = useState(null);
  const perPage = 15;

  const dateFiltered = logs.filter((l) => isIsoWithinDateWindow(l.createdAtIso, dateWindow));
  const totalEvents = dateFiltered.length;
  const deliveredCount = dateFiltered.filter(
    (l) => l.isOk ?? (Number(l.statusCode || 200) >= 200 && Number(l.statusCode || 200) < 300)
  ).length;
  const failedCount = Math.max(0, totalEvents - deliveredCount);

  const filtered = dateFiltered.filter((l) => {
    const ok = l.isOk ?? (Number(l.statusCode || 200) >= 200 && Number(l.statusCode || 200) < 300);
    if (statusFilter === 'delivered' && !ok) return false;
    if (statusFilter === 'failed' && ok) return false;
    if (
      search.trim() &&
      !String(l.destination || '').toLowerCase().includes(search.toLowerCase()) &&
      !String(l.event || l.topic || '').toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  const handleTriggerTest = async () => {
    if (!onSendTestWebhook) return;
    setSendingTest(true);
    try {
      await onSendTestWebhook();
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-arch text-base font-black text-[#2B1600]">Webhook &amp; Logs</h3>
          <p className="text-xs text-[#2B1600]/60">
            Monitor webhook deliveries, inspect events, and troubleshoot endpoints.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onRefreshLogs && (
            <button
              type="button"
              onClick={onRefreshLogs}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-white px-3 py-1.5 text-xs font-bold text-[#2B1600] hover:border-[#CFB37F]"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#A76F2E]" />
              <span>Refresh</span>
            </button>
          )}
          {onSendTestWebhook && (
            <button
              type="button"
              disabled={sendingTest}
              onClick={handleTriggerTest}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-3.5 py-1.5 text-xs font-bold text-[#CFB37F] hover:opacity-95 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sendingTest ? 'Sending...' : 'Send Test Webhook'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#CFB37F]/40 bg-white p-4 shadow-xs">
          <p className="text-[0.6875rem] font-bold uppercase text-[#2B1600]/55">Total Events</p>
          <p className="mt-1 font-arch text-2xl font-black text-[#2B1600]">{totalEvents}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
          <p className="text-[0.6875rem] font-bold uppercase text-[#2B1600]/55">Delivered</p>
          <p className="mt-1 font-arch text-2xl font-black text-emerald-700">{deliveredCount}</p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-white p-4 shadow-xs">
          <p className="text-[0.6875rem] font-bold uppercase text-[#2B1600]/55">Failed</p>
          <p className="mt-1 font-arch text-2xl font-black text-rose-600">{failedCount}</p>
        </div>
      </div>

      <section className="rounded-[1.5rem] border border-[#CFB37F]/40 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-1 text-xs font-bold">
            {[
              { id: 'all', label: 'All' },
              { id: 'delivered', label: 'Delivered' },
              { id: 'failed', label: 'Failed' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setStatusFilter(t.id);
                  setPage(1);
                }}
                className={`cursor-pointer rounded-lg px-3 py-1 transition-all ${
                  statusFilter === t.id
                    ? 'bg-[#2B1600] text-[#CFB37F] shadow-xs'
                    : 'text-[#2B1600]/65 hover:text-[#2B1600]'
                }`}
              >
                {t.label}
              </button>
            ))}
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
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[#2B1600]/55">
                    No webhook deliveries recorded in {dateWindow?.label || 'this period'} yet. Click{' '}
                    <strong>Send Test Webhook</strong> or run a 1-Click Checkout to inspect live events.
                  </td>
                </tr>
              ) : (
                paged.map((row) => {
                  const ok =
                    row.isOk ??
                    (Number(row.statusCode || 200) >= 200 && Number(row.statusCode || 200) < 300);
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setInspectRow(row)}
                      className="cursor-pointer transition-colors hover:bg-[#FAF8F4]"
                    >
                      <td className="py-3 font-mono text-[#2B1600] max-w-[18rem] truncate">
                        <span className="block truncate">{row.destination}</span>
                        <span className="text-[0.625rem] font-sans font-semibold text-[#A76F2E]">
                          {row.event || row.topic}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className="rounded-full bg-[#FAF8F4] border border-[#CFB37F] px-2.5 py-0.5 font-mono text-[0.6875rem] font-bold text-[#A76F2E]">
                          {row.version || '2026-01'}
                        </span>
                      </td>
                      <td className={`py-3 font-mono font-bold ${ok ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {row.status}
                      </td>
                      <td className="py-3 text-[#2B1600]/70">{row.attempts || '1 attempt'}</td>
                      <td className="py-3 text-right font-mono text-[#2B1600]/65">{row.date}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-[#2B1600]/8 pt-3 text-xs">
          <span className="text-[#2B1600]/60">
            Showing {paged.length} of {filtered.length} events (Page {safePage} of {totalPages})
          </span>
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

      {inspectRow &&
        createPortal(
          <div
            onClick={() => setInspectRow(null)}
            className="fixed inset-0 z-[120] flex items-center justify-center bg-[#2B1600]/60 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-[#2B1600] px-5 py-4 text-[#CFB37F]">
                <h3 className="font-arch text-base font-black">Webhook Delivery Payload</h3>
                <button type="button" onClick={() => setInspectRow(null)} className="cursor-pointer p-1">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <div className="space-y-1 font-mono">
                  <p>
                    <strong className="font-sans text-[#2B1600]/60">Topic:</strong> {inspectRow.event}
                  </p>
                  <p className="break-all">
                    <strong className="font-sans text-[#2B1600]/60">Destination:</strong> {inspectRow.destination}
                  </p>
                  <p>
                    <strong className="font-sans text-[#2B1600]/60">Status:</strong> {inspectRow.status} •{' '}
                    {inspectRow.date}
                  </p>
                </div>
                <pre className="max-h-72 overflow-auto rounded-xl bg-[#2B1600] p-3.5 font-mono text-[0.6875rem] text-[#CFB37F]">
                  {JSON.stringify(inspectRow.payload || {}, null, 2)}
                </pre>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

/* ------------------------- 10. CHANGE PASSWORD TAB ------------------------- */
export function ChangePasswordTab({ onPasswordUpdated }) {
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [show, setShow] = useState({ old: false, nw: false, cf: false });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const canSubmit = oldPw.length >= 6 && newPw.length >= 8 && newPw === confirmPw && !saving;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) {
      setMsg({ type: 'error', text: 'New password must be 8+ characters and match confirmation.' });
      return;
    }
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      await changeAccountPassword({ oldPassword: oldPw, newPassword: newPw });
      setMsg({ type: 'ok', text: 'Password updated securely in database.' });
      onPasswordUpdated?.();
      setOldPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Could not update password.' });
    } finally {
      setSaving(false);
    }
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
