import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ChevronRight, Clock, Percent, ShoppingCart, UserCheck, X } from 'lucide-react';
import { describePaymentOffer, savePaymentOffer } from '../../services/offersApi';

const STEPS = [
  { id: 1, label: 'SETUP', Icon: CheckCircle2 },
  { id: 2, label: 'CONDITION', Icon: ShoppingCart },
  { id: 3, label: 'USER ELIGIBILITY', Icon: UserCheck },
  { id: 4, label: 'USAGE LIMITS', Icon: Clock },
];

const INDIVIDUAL_MODES = [
  { id: 'upi', label: 'UPI (PhonePe / GPay / Paytm)' },
  { id: 'card', label: 'Credit / Debit Card' },
  { id: 'netbanking', label: 'Net Banking' },
  { id: 'wallet', label: 'Wallets' },
];

function RadioOption({ selected, onClick, label }) {
  return (
    <label
      onClick={onClick}
      className="flex cursor-pointer items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#2B1600]"
    >
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
          selected ? 'border-[#2B1600]' : 'border-[#2B1600]/30'
        }`}
      >
        {selected && <span className="h-2 w-2 rounded-full bg-[#2B1600]" />}
      </span>
      <span>{label}</span>
    </label>
  );
}

export default function PaymentOfferWizardModal({ offer, onClose, onSaved }) {
  const isEditing = Boolean(offer?.id);
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState(() => ({
    id: offer?.id || '',
    code: offer?.code || '',
    hasCustomTitle: offer?.hasCustomTitle ?? false,
    customTitle: offer?.customTitle || '',
    discountType: offer?.discountType || 'percentage',
    applyScope: offer?.applyScope || 'all_online',
    globalValue: offer?.globalValue ?? 5,
    modeRules: offer?.modeRules || {
      upi: { enabled: true, value: 5 },
      card: { enabled: false, value: 0 },
      netbanking: { enabled: false, value: 0 },
      wallet: { enabled: false, value: 0 },
    },
    hasMaxCap: offer?.hasMaxCap ?? false,
    maxCapAmount: offer?.maxCapAmount ?? '',
    minRequirementType: offer?.minRequirementType || 'none',
    minRequirementValue: offer?.minRequirementValue ?? '',
    eligibility: offer?.eligibility || 'all',
    hasTotalUsageLimit: offer?.hasTotalUsageLimit ?? false,
    totalUsageLimit: offer?.totalUsageLimit ?? '',
    onePerCustomer: offer?.onePerCustomer ?? false,
    startDate: offer?.startDate || new Date().toISOString().slice(0, 16),
    hasEndDate: offer?.hasEndDate ?? false,
    endDate: offer?.endDate || '',
    active: offer?.active ?? true,
  }));

  const setField = (key, val) => {
    setError('');
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const updateModeRule = (modeId, patch) => {
    setError('');
    setForm((prev) => ({
      ...prev,
      modeRules: {
        ...prev.modeRules,
        [modeId]: { ...prev.modeRules[modeId], ...patch },
      },
    }));
  };

  const liveSummary = useMemo(() => describePaymentOffer(form), [form]);

  const handleNext = () => {
    if (step === 1 && !form.code.trim()) {
      setError('Please enter a Discount Code before continuing.');
      return;
    }
    setError('');
    setStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = async () => {
    if (!form.code.trim()) {
      setStep(1);
      setError('Discount Code is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await savePaymentOffer({
        ...form,
        code: form.code.trim().toUpperCase(),
        globalValue: Number(form.globalValue || 0),
        maxCapAmount: form.hasMaxCap ? Number(form.maxCapAmount || 0) : '',
        minRequirementValue:
          form.minRequirementType !== 'none' ? Number(form.minRequirementValue || 0) : '',
        totalUsageLimit: form.hasTotalUsageLimit ? Number(form.totalUsageLimit || 0) : '',
      });
      onSaved();
    } catch (err) {
      setError(err.message || 'Could not save payment offer.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2B1600]/65 p-3 sm:p-6 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-[1.75rem] border border-[#CFB37F]/45 bg-white shadow-2xl"
      >
        {/* Luxury Deep Espresso Header */}
        <div className="flex items-center justify-between border-b border-[#CFB37F]/25 bg-[#2B1600] px-6 py-4 text-[#FAF8F4]">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#CFB37F]/45 bg-[#CFB37F]/15 text-[#CFB37F]">
              <Percent className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-arch text-lg sm:text-xl font-black text-[#CFB37F]">
                {isEditing ? 'Edit Payment Offer' : 'Create Payment Offer'}
              </h2>
              <p className="text-[0.6875rem] text-[#FAF8F4]/65">
                Incentivize prepaid UPI, Card &amp; Net Banking conversions inside 1-Click Checkout
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wizard"
            className="cursor-pointer rounded-xl p-1.5 text-[#CFB37F]/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto bg-[#FAF8F4]/35 p-5 sm:p-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 Columns: 4-Step Stepper + Form */}
            <div className="lg:col-span-8 space-y-6">
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#CFB37F]/35 bg-white p-3 shadow-2xs">
                {STEPS.map((st, idx) => {
                  const Icon = st.Icon;
                  const active = step === st.id;
                  const completed = step > st.id;
                  return (
                    <div key={st.id} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStep(st.id)}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[0.6875rem] font-bold tracking-wide transition-all ${
                          active
                            ? 'border-[#CFB37F] bg-[#2B1600] text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                            : completed
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-[#2B1600]/12 bg-[#FAF8F4] text-[#2B1600]/60 hover:text-[#2B1600]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{st.label}</span>
                      </button>
                      {idx < STEPS.length - 1 && (
                        <ChevronRight className="h-3.5 w-3.5 text-[#2B1600]/30 hidden sm:inline" />
                      )}
                    </div>
                  );
                })}
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
                  {error}
                </div>
              )}

              <div className="rounded-2xl border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-xs divide-y divide-[#2B1600]/8">
                {step === 1 && (
                  <>
                    {/* Row 1: How does the discount apply? */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pb-6">
                      <div className="md:col-span-5 space-y-1.5">
                        <p className="text-sm font-bold text-[#2B1600]">How does the discount apply?</p>
                        <ul className="space-y-1 text-xs text-[#2B1600]/60 list-disc pl-4">
                          <li>Applies automatically when user selects payment method</li>
                        </ul>
                      </div>
                      <div className="md:col-span-7 space-y-3">
                        <div>
                          <label className="block text-xs font-bold text-[#2B1600]">Discount Code</label>
                          <input
                            type="text"
                            value={form.code}
                            onChange={(e) => setField('code', e.target.value.toUpperCase())}
                            placeholder="e.g. UPI5SAVE"
                            className="mt-1.5 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/40 px-3.5 py-2.5 font-mono text-sm font-bold uppercase text-[#2B1600] outline-none focus:border-[#CFB37F] focus:bg-white"
                          />
                        </div>

                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#2B1600]">
                          <input
                            type="checkbox"
                            checked={form.hasCustomTitle}
                            onChange={(e) => setField('hasCustomTitle', e.target.checked)}
                            className="h-4 w-4 rounded accent-[#2B1600]"
                          />
                          <span>Custom discount title</span>
                        </label>

                        {form.hasCustomTitle && (
                          <input
                            type="text"
                            value={form.customTitle}
                            onChange={(e) => setField('customTitle', e.target.value)}
                            placeholder="e.g. Instant 5% Off on UPI"
                            className="w-full rounded-xl border border-[#CFB37F]/55 bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold text-[#2B1600] outline-none"
                          />
                        )}
                      </div>
                    </div>

                    {/* Row 2: What is the discount value? */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 py-6">
                      <div className="md:col-span-5 space-y-1.5">
                        <p className="text-sm font-bold text-[#2B1600]">What is the discount value?</p>
                        <ul className="space-y-1 text-xs text-[#2B1600]/60 list-disc pl-4">
                          <li>Percentage off: Customers get a percentage off on their purchase.</li>
                          <li>Fixed amount: Customers get a fixed amount off on their purchase.</li>
                        </ul>
                      </div>
                      <div className="md:col-span-7 space-y-2.5">
                        <RadioOption
                          selected={form.discountType === 'percentage'}
                          onClick={() => setField('discountType', 'percentage')}
                          label="Percentage off"
                        />
                        <RadioOption
                          selected={form.discountType === 'fixed'}
                          onClick={() => setField('discountType', 'fixed')}
                          label="Fixed amount"
                        />
                      </div>
                    </div>

                    {/* Row 3: What to apply discounts to? */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-6">
                      <div className="md:col-span-5 space-y-1.5">
                        <p className="text-sm font-bold text-[#2B1600]">What to apply discounts to?</p>
                        <ul className="space-y-1 text-xs text-[#2B1600]/60 list-disc pl-4">
                          <li>All online payment modes: Applicable to all online payment methods.</li>
                          <li>Set individual payment methods: Applicable to specific payment methods.</li>
                        </ul>
                      </div>
                      <div className="md:col-span-7 space-y-3">
                        <div className="space-y-2">
                          <RadioOption
                            selected={form.applyScope === 'all_online'}
                            onClick={() => setField('applyScope', 'all_online')}
                            label="All online payment modes"
                          />
                          <RadioOption
                            selected={form.applyScope === 'individual'}
                            onClick={() => setField('applyScope', 'individual')}
                            label="Set for individual payment modes"
                          />
                        </div>

                        {form.applyScope === 'all_online' ? (
                          <div>
                            <label className="block text-xs font-bold text-[#2B1600]">
                              {form.discountType === 'percentage' ? 'Percentage off' : 'Fixed amount off'}
                            </label>
                            <div className="mt-1.5 flex max-w-[11rem] items-center rounded-xl border border-[#2B1600]/15 bg-white px-3 py-2 focus-within:border-[#CFB37F]">
                              {form.discountType === 'fixed' && (
                                <span className="mr-1.5 font-mono text-sm font-bold text-[#A76F2E]">₹</span>
                              )}
                              <input
                                type="number"
                                min="0"
                                max={form.discountType === 'percentage' ? 100 : undefined}
                                value={form.globalValue}
                                onChange={(e) => setField('globalValue', e.target.value)}
                                className="w-full font-mono text-sm font-bold text-[#2B1600] outline-none"
                              />
                              {form.discountType === 'percentage' && (
                                <span className="ml-1.5 font-mono text-sm font-bold text-[#A76F2E]">%</span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-[#CFB37F]/45 bg-[#FAF8F4] p-3.5 space-y-2.5">
                            {INDIVIDUAL_MODES.map((m) => {
                              const cfg = form.modeRules[m.id] || { enabled: false, value: 0 };
                              return (
                                <div key={m.id} className="flex items-center justify-between gap-3">
                                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#2B1600]">
                                    <input
                                      type="checkbox"
                                      checked={cfg.enabled}
                                      onChange={(e) => updateModeRule(m.id, { enabled: e.target.checked })}
                                      className="h-4 w-4 rounded accent-[#2B1600]"
                                    />
                                    <span>{m.label}</span>
                                  </label>
                                  {cfg.enabled && (
                                    <div className="flex w-24 items-center rounded-lg border border-[#2B1600]/15 bg-white px-2 py-1 text-xs">
                                      {form.discountType === 'fixed' && (
                                        <span className="mr-1 font-mono font-bold text-[#A76F2E]">₹</span>
                                      )}
                                      <input
                                        type="number"
                                        min="0"
                                        value={cfg.value}
                                        onChange={(e) => updateModeRule(m.id, { value: Number(e.target.value || 0) })}
                                        className="w-full font-mono font-bold text-[#2B1600] outline-none"
                                      />
                                      {form.discountType === 'percentage' && (
                                        <span className="ml-1 font-mono font-bold text-[#A76F2E]">%</span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#2B1600]">
                          <input
                            type="checkbox"
                            checked={form.hasMaxCap}
                            onChange={(e) => setField('hasMaxCap', e.target.checked)}
                            className="h-4 w-4 rounded accent-[#2B1600]"
                          />
                          <span>Maximum purchase amount cap</span>
                        </label>

                        {form.hasMaxCap && (
                          <div className="flex max-w-[12rem] items-center rounded-xl border border-[#CFB37F]/55 bg-[#FAF8F4] px-3 py-2">
                            <span className="mr-1.5 font-mono text-xs font-bold text-[#A76F2E]">₹</span>
                            <input
                              type="number"
                              min="1"
                              placeholder="Max ₹ cap"
                              value={form.maxCapAmount}
                              onChange={(e) => setField('maxCapAmount', e.target.value)}
                              className="w-full bg-transparent font-mono text-xs font-bold text-[#2B1600] outline-none"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}

                {step === 2 && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-5 space-y-1.5">
                      <p className="text-sm font-bold text-[#2B1600]">Cart Condition</p>
                      <p className="text-xs text-[#2B1600]/60">
                        Set minimum cart subtotal or quantity before auto-applying this payment offer.
                      </p>
                    </div>
                    <div className="md:col-span-7 space-y-3">
                      <RadioOption
                        selected={form.minRequirementType === 'none'}
                        onClick={() => setField('minRequirementType', 'none')}
                        label="No minimum requirement (Applicable on all carts)"
                      />
                      <RadioOption
                        selected={form.minRequirementType === 'amount'}
                        onClick={() => setField('minRequirementType', 'amount')}
                        label="Minimum order value (₹)"
                      />
                      {form.minRequirementType === 'amount' && (
                        <div className="ml-6 flex max-w-[12rem] items-center rounded-xl border border-[#CFB37F]/55 bg-[#FAF8F4] px-3 py-2">
                          <span className="mr-1.5 font-mono text-xs font-bold text-[#A76F2E]">₹</span>
                          <input
                            type="number"
                            min="1"
                            placeholder="e.g. 499"
                            value={form.minRequirementValue}
                            onChange={(e) => setField('minRequirementValue', e.target.value)}
                            className="w-full bg-transparent font-mono text-xs font-bold text-[#2B1600] outline-none"
                          />
                        </div>
                      )}
                      <RadioOption
                        selected={form.minRequirementType === 'qty'}
                        onClick={() => setField('minRequirementType', 'qty')}
                        label="Minimum item quantity"
                      />
                      {form.minRequirementType === 'qty' && (
                        <input
                          type="number"
                          min="1"
                          placeholder="e.g. 2"
                          value={form.minRequirementValue}
                          onChange={(e) => setField('minRequirementValue', e.target.value)}
                          className="ml-6 w-32 rounded-xl border border-[#CFB37F]/55 bg-[#FAF8F4] px-3 py-2 font-mono text-xs font-bold text-[#2B1600] outline-none"
                        />
                      )}
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-5 space-y-1.5">
                      <p className="text-sm font-bold text-[#2B1600]">User Eligibility</p>
                      <p className="text-xs text-[#2B1600]/60">
                        Choose which verified shoppers qualify for this instant prepaid incentive.
                      </p>
                    </div>
                    <div className="md:col-span-7 space-y-2.5">
                      <RadioOption
                        selected={form.eligibility === 'all'}
                        onClick={() => setField('eligibility', 'all')}
                        label="For all customers"
                      />
                      <RadioOption
                        selected={form.eligibility === 'new_customers'}
                        onClick={() => setField('eligibility', 'new_customers')}
                        label="First-time shoppers only"
                      />
                      <RadioOption
                        selected={form.eligibility === 'returning'}
                        onClick={() => setField('eligibility', 'returning')}
                        label="Returning customers only"
                      />
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="md:col-span-5 space-y-1.5">
                        <p className="text-sm font-bold text-[#2B1600]">Usage Limits</p>
                        <p className="text-xs text-[#2B1600]/60">Cap campaign budget and redemptions.</p>
                      </div>
                      <div className="md:col-span-7 space-y-3">
                        <label className="flex cursor-pointer items-center gap-2 text-xs sm:text-sm font-semibold text-[#2B1600]">
                          <input
                            type="checkbox"
                            checked={form.hasTotalUsageLimit}
                            onChange={(e) => setField('hasTotalUsageLimit', e.target.checked)}
                            className="h-4 w-4 rounded accent-[#2B1600]"
                          />
                          <span>Limit total number of times this offer can be used</span>
                        </label>
                        {form.hasTotalUsageLimit && (
                          <input
                            type="number"
                            min="1"
                            placeholder="e.g. 500"
                            value={form.totalUsageLimit}
                            onChange={(e) => setField('totalUsageLimit', e.target.value)}
                            className="ml-6 w-36 rounded-xl border border-[#CFB37F]/55 bg-[#FAF8F4] px-3 py-2 font-mono text-xs font-bold text-[#2B1600] outline-none"
                          />
                        )}
                        <label className="flex cursor-pointer items-center gap-2 text-xs sm:text-sm font-semibold text-[#2B1600]">
                          <input
                            type="checkbox"
                            checked={form.onePerCustomer}
                            onChange={(e) => setField('onePerCustomer', e.target.checked)}
                            className="h-4 w-4 rounded accent-[#2B1600]"
                          />
                          <span>Limit to one use per customer</span>
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-5 text-xs">
                      <div className="md:col-span-5 space-y-1.5">
                        <p className="text-sm font-bold text-[#2B1600]">Schedule</p>
                        <p className="text-xs text-[#2B1600]/60">Active start &amp; optional expiry window.</p>
                      </div>
                      <div className="md:col-span-7 space-y-3">
                        <div>
                          <label className="block font-bold text-[#2B1600]">Start date &amp; time</label>
                          <input
                            type="datetime-local"
                            value={form.startDate}
                            onChange={(e) => setField('startDate', e.target.value)}
                            className="mt-1 w-full max-w-xs rounded-xl border border-[#2B1600]/15 px-3 py-2 font-mono text-xs text-[#2B1600] outline-none focus:border-[#CFB37F]"
                          />
                        </div>
                        <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#2B1600]">
                          <input
                            type="checkbox"
                            checked={form.hasEndDate}
                            onChange={(e) => setField('hasEndDate', e.target.checked)}
                            className="h-4 w-4 rounded accent-[#2B1600]"
                          />
                          <span>Set end date</span>
                        </label>
                        {form.hasEndDate && (
                          <input
                            type="datetime-local"
                            value={form.endDate}
                            onChange={(e) => setField('endDate', e.target.value)}
                            className="w-full max-w-xs rounded-xl border border-[#CFB37F]/55 bg-[#FAF8F4] px-3 py-2 font-mono text-xs text-[#2B1600] outline-none"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right 4 Columns: Live Summary Box */}
            <div className="lg:col-span-4 rounded-2xl border border-[#CFB37F]/45 bg-white p-5 shadow-xs space-y-4 sticky top-0">
              <div className="flex items-center justify-between border-b border-[#2B1600]/10 pb-3">
                <span className="font-mono text-sm font-black tracking-wide text-[#2B1600]">
                  {form.code.trim() ? form.code.trim() : 'No discount code yet'}
                </span>
                <span className="rounded-full bg-[#FAF8F4] border border-[#CFB37F]/50 px-2.5 py-0.5 text-[0.625rem] font-bold text-[#A76F2E]">
                  Live Setup
                </span>
              </div>

              {[
                { title: 'SETUP', items: liveSummary.setup },
                { title: 'CONDITION', items: liveSummary.condition },
                { title: 'ELIGIBILITY', items: liveSummary.eligibility },
                { title: 'LIMITS', items: liveSummary.limits },
              ].map((blk) => (
                <div key={blk.title} className="space-y-1">
                  <p className="text-[0.625rem] font-bold uppercase tracking-wider text-[#A76F2E]">
                    {blk.title}
                  </p>
                  <ul className="space-y-1 text-xs text-[#2B1600]/80">
                    {blk.items.map((line, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#CFB37F]" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#2B1600]/10 bg-white px-6 py-4">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((s) => s - 1) : onClose())}
            className="cursor-pointer rounded-xl border border-[#2B1600]/15 bg-white px-4 py-2 text-xs font-bold text-[#2B1600] hover:bg-[#FAF8F4]"
          >
            {step > 1 ? 'Back' : 'Cancel'}
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="cursor-pointer rounded-xl bg-[#2B1600] px-6 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] transition-all hover:-translate-y-0.5"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              className="cursor-pointer rounded-xl bg-[#2B1600] px-6 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] transition-all hover:-translate-y-0.5 disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEditing ? 'Update Offer' : 'Save Payment Offer'}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
