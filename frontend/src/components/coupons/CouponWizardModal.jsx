import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  Percent,
  ShoppingCart,
  UserCheck,
  X,
} from 'lucide-react';
import { describeCouponSummary, saveCoupon } from '../../services/couponsApi';
import { fetchProductCatalog } from '../../services/ordersApi';

const STEPS = [
  { id: 1, label: 'SETUP', Icon: CheckCircle2 },
  { id: 2, label: 'CONDITION', Icon: ShoppingCart },
  { id: 3, label: 'USER ELIGIBILITY', Icon: UserCheck },
  { id: 4, label: 'USAGE LIMITS', Icon: Clock },
  { id: 5, label: 'PREVIEW', Icon: Eye },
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

export default function CouponWizardModal({ coupon, onClose, onSaved }) {
  const isEditing = Boolean(coupon?.id);
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [productChoices, setProductChoices] = useState([]);

  const [form, setForm] = useState(() => ({
    id: coupon?.id || '',
    code: coupon?.code || '',
    source: coupon?.source || 'Cheetah',
    visibleInCheckout: coupon ? Boolean(coupon.visibleInCheckout) : true,
    active: coupon?.active ?? true,
    applyMode: coupon?.applyMode || 'code',
    targetType: coupon?.targetType || 'order',
    selectedProducts: coupon?.selectedProducts || [],
    discountType: coupon?.discountType || 'percentage',
    discountValue: coupon?.discountValue ?? 5,
    hasMaxCap: coupon?.hasMaxCap ?? false,
    maxCapAmount: coupon?.maxCapAmount ?? '',
    minRequirementType: coupon?.minRequirementType || 'none',
    minRequirementValue: coupon?.minRequirementValue ?? '',
    eligibility: coupon?.eligibility || 'all',
    paymentRestriction: coupon?.paymentRestriction || 'all',
    hasTotalUsageLimit: coupon?.hasTotalUsageLimit ?? false,
    totalUsageLimit: coupon?.totalUsageLimit ?? '',
    onePerCustomer: coupon?.onePerCustomer ?? false,
    startDate: coupon?.startDate || new Date().toISOString().slice(0, 16),
    hasEndDate: coupon?.hasEndDate ?? false,
    endDate: coupon?.endDate || '',
  }));

  const setField = (key, val) => {
    setError('');
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const toggleProduct = (title) => {
    setForm((prev) => {
      const exists = prev.selectedProducts.includes(title);
      return {
        ...prev,
        selectedProducts: exists
          ? prev.selectedProducts.filter((p) => p !== title)
          : [...prev.selectedProducts, title],
      };
    });
  };

  useEffect(() => {
    if (form.targetType !== 'products' || productChoices.length > 0) return;
    let active = true;
    fetchProductCatalog('')
      .then((res) => {
        if (active && Array.isArray(res?.products)) {
          const uniqueTitles = Array.from(new Set(res.products.map((p) => p.productTitle)));
          setProductChoices(uniqueTitles);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [form.targetType, productChoices.length]);

  const liveSummary = useMemo(() => describeCouponSummary(form), [form]);

  const handleNext = () => {
    if (step === 1 && !form.code.trim()) {
      setError('Please enter a Discount Code before continuing.');
      return;
    }
    setError('');
    setStep((s) => Math.min(5, s + 1));
  };

  const handleSubmit = async () => {
    if (!form.code.trim()) {
      setStep(1);
      setError('Discount code is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await saveCoupon({
        ...form,
        code: form.code.trim().toUpperCase(),
        discountValue: Number(form.discountValue || 0),
        maxCapAmount: form.hasMaxCap ? Number(form.maxCapAmount || 0) : '',
        minRequirementValue:
          form.minRequirementType !== 'none' ? Number(form.minRequirementValue || 0) : '',
        totalUsageLimit: form.hasTotalUsageLimit ? Number(form.totalUsageLimit || 0) : '',
      });
      onSaved();
    } catch (err) {
      setError(err.message || 'Could not save coupon.');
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
                {isEditing
                  ? 'Edit Amount off Products/Order Discount'
                  : 'Create Amount off Products/Order Discount'}
              </h2>
              <p className="text-[0.6875rem] text-[#FAF8F4]/65">
                Configure 1-Click Checkout discount rules, eligibility &amp; usage caps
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
            {/* Left 8 Columns: 5-Step Stepper + Form */}
            <div className="lg:col-span-8 space-y-6">
              {/* 5-Step Pill Stepper */}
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

              {/* Step Content Card */}
              <div className="rounded-2xl border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-xs divide-y divide-[#2B1600]/8">
                {step === 1 && (
                  <>
                    {/* Row 1: How does discount apply? */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pb-6">
                      <div className="md:col-span-5 space-y-1.5">
                        <p className="text-sm font-bold text-[#2B1600]">How does the discount apply?</p>
                        <ul className="space-y-1 text-xs text-[#2B1600]/60 list-disc pl-4">
                          <li>Coupon Code: Customers must enter this code at checkout.</li>
                          <li>Automatic Discount: Customers will see this in their cart and at checkout.</li>
                        </ul>
                      </div>
                      <div className="md:col-span-7 space-y-3">
                        <div className="space-y-2">
                          <RadioOption
                            selected={form.applyMode === 'code'}
                            onClick={() => setField('applyMode', 'code')}
                            label="Coupon Code"
                          />
                          <RadioOption
                            selected={form.applyMode === 'automatic'}
                            onClick={() => setField('applyMode', 'automatic')}
                            label="Automatic"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#2B1600]">Discount Code</label>
                          <input
                            type="text"
                            value={form.code}
                            onChange={(e) => setField('code', e.target.value.toUpperCase())}
                            placeholder="e.g. THANKYOU5"
                            className="mt-1.5 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/40 px-3.5 py-2.5 font-mono text-sm font-bold uppercase text-[#2B1600] outline-none focus:border-[#CFB37F] focus:bg-white"
                          />
                        </div>

                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#2B1600]/80">
                          <input
                            type="checkbox"
                            checked={form.visibleInCheckout}
                            onChange={(e) => setField('visibleInCheckout', e.target.checked)}
                            className="h-4 w-4 rounded accent-[#2B1600]"
                          />
                          <span>Show coupon inside 1-Click Checkout drawer</span>
                        </label>
                      </div>
                    </div>

                    {/* Row 2: What should this discount do? */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 py-6">
                      <div className="md:col-span-5 space-y-1.5">
                        <p className="text-sm font-bold text-[#2B1600]">What should this discount do?</p>
                        <ul className="space-y-1 text-xs text-[#2B1600]/60 list-disc pl-4">
                          <li>
                            Discount on cart/products: Discount on specific products, collections of products, or on the
                            total order amount.
                          </li>
                        </ul>
                      </div>
                      <div className="md:col-span-7 space-y-2.5">
                        <RadioOption
                          selected={form.targetType === 'order'}
                          onClick={() => setField('targetType', 'order')}
                          label="Amount off order"
                        />
                        <RadioOption
                          selected={form.targetType === 'products'}
                          onClick={() => setField('targetType', 'products')}
                          label="Amount off products"
                        />

                        {form.targetType === 'products' && (
                          <div className="mt-2 rounded-xl border border-[#CFB37F]/45 bg-[#FAF8F4] p-3 space-y-1.5">
                            <p className="text-[0.6875rem] font-bold uppercase text-[#A76F2E]">
                              Select Eligible Shopify Products
                            </p>
                            {productChoices.length === 0 ? (
                              <p className="text-xs text-[#2B1600]/55">
                                Connect Shopify store with products to select specific products.
                              </p>
                            ) : (
                              productChoices.map((prod) => (
                                <label
                                  key={prod}
                                  className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2B1600]"
                                >
                                  <input
                                    type="checkbox"
                                    checked={form.selectedProducts.includes(prod)}
                                    onChange={() => toggleProduct(prod)}
                                    className="h-3.5 w-3.5 rounded accent-[#2B1600]"
                                  />
                                  <span>{prod}</span>
                                </label>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Row 3: What is the discount value? */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-6">
                      <div className="md:col-span-5 space-y-1.5">
                        <p className="text-sm font-bold text-[#2B1600]">What is the discount value?</p>
                        <ul className="space-y-1 text-xs text-[#2B1600]/60 list-disc pl-4">
                          <li>Percentage off: Customers get a percentage off on their purchase.</li>
                          <li>Fixed amount: Customers get a fixed amount off on their purchase.</li>
                        </ul>
                      </div>
                      <div className="md:col-span-7 space-y-3">
                        <div className="space-y-2">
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
                              value={form.discountValue}
                              onChange={(e) => setField('discountValue', e.target.value)}
                              className="w-full font-mono text-sm font-bold text-[#2B1600] outline-none"
                            />
                            {form.discountType === 'percentage' && (
                              <span className="ml-1.5 font-mono text-sm font-bold text-[#A76F2E]">%</span>
                            )}
                          </div>
                        </div>

                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#2B1600]">
                          <input
                            type="checkbox"
                            checked={form.hasMaxCap}
                            onChange={(e) => setField('hasMaxCap', e.target.checked)}
                            className="h-4 w-4 rounded accent-[#2B1600]"
                          />
                          <span>Maximum discount / purchase cap</span>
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
                      <p className="text-sm font-bold text-[#2B1600]">Minimum purchase requirements</p>
                      <p className="text-xs text-[#2B1600]/60">
                        Control minimum cart subtotal or item quantity required to unlock this coupon at checkout.
                      </p>
                    </div>
                    <div className="md:col-span-7 space-y-3">
                      <RadioOption
                        selected={form.minRequirementType === 'none'}
                        onClick={() => setField('minRequirementType', 'none')}
                        label="No minimum requirements (Applicable on all carts)"
                      />
                      <RadioOption
                        selected={form.minRequirementType === 'amount'}
                        onClick={() => setField('minRequirementType', 'amount')}
                        label="Minimum purchase amount (₹)"
                      />
                      {form.minRequirementType === 'amount' && (
                        <div className="ml-6 flex max-w-[12rem] items-center rounded-xl border border-[#CFB37F]/55 bg-[#FAF8F4] px-3 py-2">
                          <span className="mr-1.5 font-mono text-xs font-bold text-[#A76F2E]">₹</span>
                          <input
                            type="number"
                            min="1"
                            placeholder="e.g. 999"
                            value={form.minRequirementValue}
                            onChange={(e) => setField('minRequirementValue', e.target.value)}
                            className="w-full bg-transparent font-mono text-xs font-bold text-[#2B1600] outline-none"
                          />
                        </div>
                      )}
                      <RadioOption
                        selected={form.minRequirementType === 'qty'}
                        onClick={() => setField('minRequirementType', 'qty')}
                        label="Minimum quantity of items"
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
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="md:col-span-5 space-y-1.5">
                        <p className="text-sm font-bold text-[#2B1600]">Customer eligibility</p>
                        <p className="text-xs text-[#2B1600]/60">
                          Restrict coupon to first-time buyers or repeat shoppers verified via 1-Click OTP.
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
                          label="First-time / New customers only"
                        />
                        <RadioOption
                          selected={form.eligibility === 'returning'}
                          onClick={() => setField('eligibility', 'returning')}
                          label="Returning customers"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-5">
                      <div className="md:col-span-5 space-y-1.5">
                        <p className="text-sm font-bold text-[#2B1600]">Payment method nudge</p>
                        <p className="text-xs text-[#2B1600]/60">
                          Convert COD shoppers to prepaid UPI / Cards by tying discount eligibility to payment mode.
                        </p>
                      </div>
                      <div className="md:col-span-7 space-y-2.5">
                        <RadioOption
                          selected={form.paymentRestriction === 'all'}
                          onClick={() => setField('paymentRestriction', 'all')}
                          label="All payment methods"
                        />
                        <RadioOption
                          selected={form.paymentRestriction === 'prepaid'}
                          onClick={() => setField('paymentRestriction', 'prepaid')}
                          label="Prepaid only (UPI / Card / Net Banking)"
                        />
                        <RadioOption
                          selected={form.paymentRestriction === 'upi'}
                          onClick={() => setField('paymentRestriction', 'upi')}
                          label="UPI Intent only (PhonePe / GPay / Paytm)"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="md:col-span-5 space-y-1.5">
                        <p className="text-sm font-bold text-[#2B1600]">Maximum discount uses</p>
                        <p className="text-xs text-[#2B1600]/60">Prevent coupon abuse with total and per-buyer caps.</p>
                      </div>
                      <div className="md:col-span-7 space-y-3">
                        <label className="flex cursor-pointer items-center gap-2 text-xs sm:text-sm font-semibold text-[#2B1600]">
                          <input
                            type="checkbox"
                            checked={form.hasTotalUsageLimit}
                            onChange={(e) => setField('hasTotalUsageLimit', e.target.checked)}
                            className="h-4 w-4 rounded accent-[#2B1600]"
                          />
                          <span>Limit number of times this discount can be used in total</span>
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

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-5">
                      <div className="md:col-span-5 space-y-1.5">
                        <p className="text-sm font-bold text-[#2B1600]">Active dates</p>
                        <p className="text-xs text-[#2B1600]/60">Schedule start and optional expiry window.</p>
                      </div>
                      <div className="md:col-span-7 space-y-3 text-xs">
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

                {step === 5 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-[#2B1600]/10 pb-3">
                      <div>
                        <p className="font-arch text-lg font-black text-[#2B1600]">
                          Review Discount Rules
                        </p>
                        <p className="text-xs text-[#2B1600]/60">
                          Ready to publish into CheetahCheckout 1-Click Drawer
                        </p>
                      </div>
                      <span className="rounded-full border border-[#CFB37F] bg-[#2B1600] px-3.5 py-1 font-mono text-xs font-bold text-[#CFB37F]">
                        {form.code || 'NEWCODE'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      {[
                        { title: 'SETUP', items: liveSummary.setup },
                        { title: 'CONDITION', items: liveSummary.condition },
                        { title: 'ELIGIBILITY', items: liveSummary.eligibility },
                        { title: 'LIMITS', items: liveSummary.limits },
                      ].map((blk) => (
                        <div key={blk.title} className="rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-4 space-y-1.5">
                          <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-[#A76F2E]">
                            {blk.title}
                          </p>
                          <ul className="space-y-1 text-[#2B1600]/80">
                            {blk.items.map((line, i) => (
                              <li key={i}>• {line}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right 4 Columns: Live Summary Box matching Screenshot 3 */}
            <div className="lg:col-span-4 rounded-2xl border border-[#CFB37F]/45 bg-white p-5 shadow-xs space-y-4 sticky top-0">
              <div className="flex items-center justify-between border-b border-[#2B1600]/10 pb-3">
                <span className="font-mono text-sm font-black tracking-wide text-[#2B1600]">
                  {form.code || 'DISCOUNT_CODE'}
                </span>
                <span className="rounded-full bg-[#FAF8F4] border border-[#CFB37F]/50 px-2.5 py-0.5 text-[0.625rem] font-bold text-[#A76F2E]">
                  Live Summary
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

        {/* Sticky Footer */}
        <div className="flex items-center justify-between border-t border-[#2B1600]/10 bg-white px-6 py-4">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((s) => s - 1) : onClose())}
            className="cursor-pointer rounded-xl border border-[#2B1600]/15 bg-white px-4 py-2 text-xs font-bold text-[#2B1600] hover:bg-[#FAF8F4]"
          >
            {step > 1 ? 'Back' : 'Cancel'}
          </button>

          <div className="flex items-center gap-2.5">
            {step < 5 ? (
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
                {saving ? 'Saving...' : isEditing ? 'Update Coupon' : 'Save Coupon'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
