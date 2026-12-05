import { useRef, useState } from 'react';
import { Check, CreditCard, Edit3, Eye, EyeOff, GripVertical, Plus, Upload, Wallet, X } from 'lucide-react';

export function ToggleRow({ title, desc, checked, onChange, badge }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="space-y-0.5">
        <div className="flex items-center gap-2">
          <p className="text-xs sm:text-sm font-bold text-[#2B1600]">{title}</p>
          {badge && (
            <span
              className={`rounded-full px-2 py-0.5 text-[0.5625rem] font-bold uppercase tracking-wider ${
                badge === 'Recommended'
                  ? 'bg-purple-100 text-purple-800 border border-purple-200'
                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
              }`}
            >
              {badge}
            </span>
          )}
        </div>
        {desc && <p className="text-xs text-[#2B1600]/60 leading-relaxed">{desc}</p>}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-5.5 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          checked ? 'bg-[#2B1600]' : 'bg-[#2B1600]/20'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
            checked ? 'translate-x-5 bg-[#CFB37F]' : 'translate-x-1 bg-white'
          }`}
        />
      </button>
    </div>
  );
}

function ColorSwatchField({ label, value, onChange }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4]/70 p-2.5 hover:border-[#CFB37F]">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        className="h-8 w-8 shrink-0 cursor-pointer rounded-lg border border-[#2B1600]/15 bg-transparent p-0"
      />
      <div className="min-w-0">
        <p className="text-xs font-bold text-[#2B1600] truncate">{label}</p>
        <p className="font-mono text-[0.6875rem] text-[#2B1600]/60">{value}</p>
      </div>
    </label>
  );
}

export function GeneralTabPanel({ data, onChange }) {
  const fileRef = useRef(null);
  const [dragIdx, setDragIdx] = useState(null);

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onChange({ logoDataUrl: reader.result });
    };
    reader.readAsDataURL(file);
  };

  const handleLayoutDrop = (targetIdx) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    const next = [...(data.layoutOrder || [])];
    const [moved] = next.splice(dragIdx, 1);
    next.splice(targetIdx, 0, moved);
    onChange({ layoutOrder: next });
    setDragIdx(null);
  };

  return (
    <div className="space-y-6 rounded-2xl border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-xs divide-y divide-[#2B1600]/8">
      {/* Logo */}
      <div className="space-y-3 pb-5">
        <p className="text-xs font-bold uppercase tracking-wider text-[#A76F2E]">Store Logo</p>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-28 items-center justify-center rounded-xl border border-[#CFB37F]/45 bg-[#FAF8F4] p-2">
            {data.logoDataUrl ? (
              <img src={data.logoDataUrl} alt="Logo preview" className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2B1600] font-script text-lg text-[#CFB37F]">
                C
              </span>
            )}
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleLogoUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex flex-1 min-w-[14rem] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#CFB37F] bg-[#FAF8F4]/70 px-4 py-3 text-center transition-colors hover:bg-[#FAF8F4]"
          >
            <Upload className="h-4 w-4 text-[#A76F2E]" />
            <p className="mt-1 text-xs font-bold text-[#2B1600]">Click here to upload logo</p>
            <p className="text-[0.6875rem] text-[#2B1600]/55">WEBP, PNG, JPG or GIF (max 150 × 40 px)</p>
          </button>

          {data.logoDataUrl && (
            <button
              type="button"
              onClick={() => onChange({ logoDataUrl: '' })}
              className="cursor-pointer rounded-xl border border-[#2B1600]/15 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {/* Color Scheme */}
      <div className="space-y-3 py-5">
        <p className="text-xs font-bold uppercase tracking-wider text-[#A76F2E]">Color Scheme</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <ColorSwatchField
            label="Primary Color"
            value={data.primaryColor}
            onChange={(v) => onChange({ primaryColor: v })}
          />
          <ColorSwatchField
            label="Text Color"
            value={data.textColor}
            onChange={(v) => onChange({ textColor: v })}
          />
          <ColorSwatchField
            label="Upselling Bg Color"
            value={data.upsellBgColor}
            onChange={(v) => onChange({ upsellBgColor: v })}
          />
        </div>
      </div>

      {/* Checkout Mode */}
      <div className="space-y-3 py-5">
        <div className="flex items-center gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#A76F2E]">Checkout Mode</p>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[0.5625rem] font-bold text-emerald-800">
            New
          </span>
        </div>
        {[
          {
            id: 'standard',
            title: 'Standard',
            desc: 'Customers confirm their delivery address before they reach payment.',
          },
          {
            id: 'one_click',
            title: 'One-Click Checkout ✨',
            desc: 'Returning shoppers skip the address step and land straight on payment with saved details.',
          },
        ].map((mode) => (
          <label
            key={mode.id}
            onClick={() => onChange({ checkoutMode: mode.id })}
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all ${
              data.checkoutMode === mode.id
                ? 'border-[#CFB37F] bg-[#FAF8F4]'
                : 'border-[#2B1600]/10 hover:border-[#CFB37F]/50'
            }`}
          >
            <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${data.checkoutMode === mode.id ? 'border-[#2B1600]' : 'border-[#2B1600]/30'}`}>
              {data.checkoutMode === mode.id && <span className="h-2 w-2 rounded-full bg-[#2B1600]" />}
            </span>
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#2B1600]">{mode.title}</p>
              <p className="text-xs text-[#2B1600]/60">{mode.desc}</p>
            </div>
          </label>
        ))}
      </div>

      {/* Layout Reorder */}
      <div className="space-y-3 py-5">
        <p className="text-xs font-bold uppercase tracking-wider text-[#A76F2E]">
          Layout (Drag to Reorder in Checkout)
        </p>
        <div className="space-y-2">
          {(data.layoutOrder || []).map((block, idx) => (
            <div
              key={block}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleLayoutDrop(idx)}
              className="flex cursor-grab active:cursor-grabbing items-center gap-3 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4]/75 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#2B1600] hover:border-[#CFB37F]"
            >
              <GripVertical className="h-4 w-4 text-[#A76F2E]" />
              <span>{block}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Exit Checkout Flow */}
      <div className="space-y-2.5 py-5">
        <div className="flex items-center gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#A76F2E]">Exit Checkout Flow</p>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[0.5625rem] font-bold text-emerald-800">
            New
          </span>
        </div>
        {[
          { id: 'default', title: 'Default', desc: 'Standard exit confirmation without extra prompt.' },
          { id: 'out_of_stock', title: 'Out of Stock Warning', desc: 'Warns shoppers items in cart may sell out soon.' },
          { id: 'savings_reminder', title: 'Savings Reminder', desc: 'Highlights active coupon savings before user leaves.' },
          { id: 'survey', title: 'Survey', desc: 'Collects exit reason feedback to optimize checkout conversion.' },
        ].map((ex) => (
          <label
            key={ex.id}
            onClick={() => onChange({ exitFlow: ex.id })}
            className="flex cursor-pointer items-start gap-2.5 py-1.5"
          >
            <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${data.exitFlow === ex.id ? 'border-[#2B1600]' : 'border-[#2B1600]/30'}`}>
              {data.exitFlow === ex.id && <span className="h-2 w-2 rounded-full bg-[#2B1600]" />}
            </span>
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#2B1600]">{ex.title}</p>
              <p className="text-xs text-[#2B1600]/60">{ex.desc}</p>
            </div>
          </label>
        ))}
      </div>

      {/* Coupon & Order Summary Layouts */}
      <div className="space-y-4 py-5">
        <p className="text-xs font-bold uppercase tracking-wider text-[#A76F2E]">Coupon Layout</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { id: 'layout_1', title: 'Layout 1', sub: 'Compact Coupons bar' },
            { id: 'layout_2', title: 'Layout 2', sub: 'Featured active coupon + instant Apply' },
          ].map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => onChange({ couponLayout: l.id })}
              className={`cursor-pointer rounded-xl border p-3.5 text-left transition-all ${
                data.couponLayout === l.id
                  ? 'border-[#2B1600] bg-[#FAF8F4] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                  : 'border-[#2B1600]/12 hover:border-[#CFB37F]'
              }`}
            >
              <p className="text-xs font-bold text-[#2B1600]">{l.title}</p>
              <p className="mt-1 text-[0.6875rem] text-[#A76F2E] font-semibold">{l.sub}</p>
            </button>
          ))}
        </div>

        <p className="pt-2 text-xs font-bold uppercase tracking-wider text-[#A76F2E]">
          Order Summary Layout (Mobile)
        </p>
        <div className="grid grid-cols-2 gap-3">
          {[
            { id: 'layout_1', title: 'Layout 1', sub: 'Expanded summary drawer' },
            { id: 'layout_2', title: 'Layout 2', sub: 'Top pinned total pill' },
          ].map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => onChange({ orderSummaryLayout: l.id })}
              className={`cursor-pointer rounded-xl border p-3 text-left transition-all ${
                data.orderSummaryLayout === l.id
                  ? 'border-[#2B1600] bg-[#FAF8F4] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                  : 'border-[#2B1600]/12 hover:border-[#CFB37F]'
              }`}
            >
              <p className="text-xs font-bold text-[#2B1600]">{l.title}</p>
              <p className="text-[0.6875rem] text-[#2B1600]/60">{l.sub}</p>
            </button>
          ))}
        </div>

        <div className="pt-2 divide-y divide-[#2B1600]/8">
          <ToggleRow
            title="Show Quantity Changer"
            badge="Recommended"
            desc="Allow customers to change item quantity directly inside Order Summary."
            checked={data.showQuantityChanger}
            onChange={(v) => onChange({ showQuantityChanger: v })}
          />
          <ToggleRow
            title="Show Additional Product Details"
            desc="Display variant details or notes below each product in Order Summary."
            checked={data.showAdditionalProductDetails}
            onChange={(v) => onChange({ showAdditionalProductDetails: v })}
          />
          <ToggleRow
            title="Show Compare-at Price"
            desc="Show strikethrough original MRP next to discounted price."
            checked={data.showCompareAtPrice}
            onChange={(v) => onChange({ showCompareAtPrice: v })}
          />
        </div>
      </div>

      {/* Upselling & Redirect */}
      <div className="space-y-4 py-5">
        <div>
          <div className="flex items-center justify-between text-xs font-bold text-[#2B1600]">
            <span>Upselling Section Title</span>
            <span className="font-mono text-[#2B1600]/50">{(data.upsellTitle || '').length}/30</span>
          </div>
          <input
            type="text"
            maxLength={30}
            value={data.upsellTitle}
            onChange={(e) => onChange({ upsellTitle: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#2B1600] outline-none focus:border-[#CFB37F] focus:bg-white"
          />
        </div>

        <ToggleRow
          title="Redirect to Shopify checkout"
          desc="Show a fallback button linking out to native Shopify checkout."
          checked={data.redirectToShopify}
          onChange={(v) => onChange({ redirectToShopify: v })}
        />

        <div>
          <div className="flex items-center justify-between text-xs font-bold text-[#2B1600]">
            <span>Redirect Text</span>
            <span className="font-mono text-[#2B1600]/50">{(data.redirectText || '').length}/50</span>
          </div>
          <input
            type="text"
            maxLength={50}
            value={data.redirectText}
            onChange={(e) => onChange({ redirectText: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/50 px-3.5 py-2 text-xs sm:text-sm text-[#2B1600] outline-none focus:border-[#CFB37F] focus:bg-white"
          />
        </div>
      </div>

      {/* Other General Toggles */}
      <div className="space-y-1 pt-5 divide-y divide-[#2B1600]/8">
        <p className="pb-2 text-xs font-bold uppercase tracking-wider text-[#A76F2E]">Other Settings</p>
        <ToggleRow
          title="Show Gift Card CTA"
          desc="Prompt shoppers to redeem store gift cards during checkout."
          checked={data.showGiftCardCta}
          onChange={(v) => onChange({ showGiftCardCta: v })}
        />
        <ToggleRow
          title="Expand Delivery Options"
          badge="New"
          desc="List available shipping speeds and prices right on the payment page."
          checked={data.expandDeliveryOptions}
          onChange={(v) => onChange({ expandDeliveryOptions: v })}
        />
        <ToggleRow
          title="Show Automatic Coupons"
          badge="New"
          desc="Display automatic eligible discounts without manual code entry."
          checked={data.showAutomaticCoupons}
          onChange={(v) => onChange({ showAutomaticCoupons: v })}
        />
        <ToggleRow
          title="Automatic Coupon Removable"
          badge="New"
          desc="Allow customers to remove an auto-applied offer and enter another code."
          checked={data.automaticCouponRemovable}
          onChange={(v) => onChange({ automaticCouponRemovable: v })}
        />
        <ToggleRow
          title="Show COD Availability Reasons"
          badge="New"
          desc="Explain why COD is disabled (e.g., high pincode RTO or cart threshold)."
          checked={data.showCodAvailabilityReasons}
          onChange={(v) => onChange({ showCodAvailabilityReasons: v })}
        />
        <ToggleRow
          title="Auto Redirect International Visitors to Shopify Checkout"
          desc="Automatically route non-India traffic to Shopify native international checkout."
          checked={data.autoRedirectInternational}
          onChange={(v) => onChange({ autoRedirectInternational: v })}
        />
      </div>
    </div>
  );
}

const TRUST_BADGE_CHOICES = [
  '100% Secure UPI',
  'Verified GST Invoice',
  '7-Day Easy Returns',
  'Ships in 24 Hrs',
];

export function StepConfigTabPanel({ stepType, data, onChange }) {
  const [badgeInputOpen, setBadgeInputOpen] = useState(false);
  const [editingMethodId, setEditingMethodId] = useState(null);
  const [methodDragIdx, setMethodDragIdx] = useState(null);

  const updateBanner = (idx, patch) => {
    const next = (data.banners || []).map((b, i) => (i === idx ? { ...b, ...patch } : b));
    onChange({ banners: next });
  };

  const updatePaymentMethod = (id, patch) => {
    const next = (data.paymentMethods || []).map((m) => (m.id === id ? { ...m, ...patch } : m));
    onChange({ paymentMethods: next });
  };

  const handleMethodDrop = (targetIdx) => {
    if (methodDragIdx === null || methodDragIdx === targetIdx) return;
    const next = [...(data.paymentMethods || [])];
    const [moved] = next.splice(methodDragIdx, 1);
    next.splice(targetIdx, 0, moved);
    onChange({ paymentMethods: next });
    setMethodDragIdx(null);
  };

  return (
    <div className="space-y-6 rounded-2xl border border-[#2B1600]/10 bg-white p-5 sm:p-6 shadow-xs divide-y divide-[#2B1600]/8">
      {/* Banners Section (Shared cleanly across Login, Address, Payments) */}
      <div className="space-y-3 pb-5">
        <ToggleRow
          title="Banners"
          desc="Show promotional announcement strips inside this checkout step."
          checked={data.bannersEnabled}
          onChange={(v) => onChange({ bannersEnabled: v })}
        />

        <div className="space-y-2">
          {(data.banners || []).map((b, idx) => (
            <div
              key={b.id}
              className="flex items-center gap-2.5 rounded-xl border border-[#2B1600]/12 bg-[#FAF8F4]/70 px-3 py-2"
            >
              <GripVertical className="h-4 w-4 shrink-0 text-[#2B1600]/35" />
              <input
                type="text"
                value={b.text}
                onChange={(e) => updateBanner(idx, { text: e.target.value })}
                placeholder="Add banner text here"
                className="flex-1 bg-transparent text-xs text-[#2B1600] placeholder-[#2B1600]/40 outline-none"
              />
              <button
                type="button"
                onClick={() => updateBanner(idx, { visible: !b.visible })}
                aria-label="Toggle banner line"
                className="cursor-pointer rounded-lg p-1 text-[#2B1600]/55 hover:bg-white hover:text-[#2B1600]"
              >
                {b.visible ? <Eye className="h-3.5 w-3.5 text-[#A76F2E]" /> : <EyeOff className="h-3.5 w-3.5" />}
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <ColorSwatchField
            label="Banner background color"
            value={data.bannerBgColor}
            onChange={(v) => onChange({ bannerBgColor: v })}
          />
          <ColorSwatchField
            label="Banner Text Color"
            value={data.bannerTextColor}
            onChange={(v) => onChange({ bannerTextColor: v })}
          />
        </div>
      </div>

      {/* Primary Button Text (Login & Address) */}
      {(stepType === 'login' || stepType === 'address') && (
        <div className="space-y-2 py-5">
          <div className="flex items-center justify-between text-xs font-bold text-[#2B1600]">
            <span>Button Text</span>
            <span className="font-mono text-[#2B1600]/50">{(data.buttonText || '').length}/30</span>
          </div>
          <input
            type="text"
            maxLength={30}
            value={data.buttonText}
            onChange={(e) => onChange({ buttonText: e.target.value })}
            className="w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#2B1600] outline-none focus:border-[#CFB37F] focus:bg-white"
          />
        </div>
      )}

      {/* Coupons */}
      <div className="space-y-3 py-5">
        <ToggleRow
          title="Show Coupons"
          desc="Display coupon strip during this step for instant discount discovery."
          checked={data.showCoupons}
          onChange={(v) => onChange({ showCoupons: v })}
        />
        {stepType === 'login' && (
          <ToggleRow
            title="Show Locked Coupon Message"
            desc="Prompt guests to verify OTP first to unlock member-only coupons."
            checked={data.showLockedCouponMessage}
            onChange={(v) => onChange({ showLockedCouponMessage: v })}
          />
        )}
        <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-[#2B1600]">
          {[
            { id: 'cards', label: 'As coupon cards' },
            { id: 'input', label: 'As code entry field' },
          ].map((ui) => (
            <label
              key={ui.id}
              onClick={() => onChange({ couponUi: ui.id })}
              className="flex cursor-pointer items-center gap-2"
            >
              <span className={`flex h-4 w-4 items-center justify-center rounded-full border ${data.couponUi === ui.id ? 'border-[#2B1600]' : 'border-[#2B1600]/30'}`}>
                {data.couponUi === ui.id && <span className="h-2 w-2 rounded-full bg-[#2B1600]" />}
              </span>
              <span>{ui.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Step-Specific Feature Sections */}
      <div className="space-y-1 py-5 divide-y divide-[#2B1600]/8">
        <ToggleRow
          title="Show Upselling"
          desc="Display personalized add-on recommendations inside this checkout screen."
          checked={data.showUpselling}
          onChange={(v) => onChange({ showUpselling: v })}
        />

        {stepType === 'payments' && (
          <>
            <ToggleRow
              title="Show Billing & GST Section"
              desc="Allow B2B & GST buyers to enter GSTIN and company billing details for tax invoice."
              checked={data.showBillingAndGst}
              onChange={(v) => onChange({ showBillingAndGst: v })}
            />
            <ToggleRow
              title="Show COD confirmation popup"
              desc="Require confirmation before placing a Cash on Delivery order to prevent accidental COD."
              checked={data.showCodConfirmationPopup}
              onChange={(v) => onChange({ showCodConfirmationPopup: v })}
            />
            <ToggleRow
              title="Show UPI apps and QR on checkout"
              desc="Let customers pay directly via 1-tap UPI app intent on mobile or scannable QR on desktop."
              checked={data.showUpiAppsAndQr}
              onChange={(v) => onChange({ showUpiAppsAndQr: v })}
            />
          </>
        )}

        <ToggleRow
          title="Auto Scroll to Action"
          desc="Automatically scroll straight to the primary CTA or input field on mobile."
          checked={data.autoScrollToAction}
          onChange={(v) => onChange({ autoScrollToAction: v })}
        />

        {stepType === 'address' && (
          <>
            <ToggleRow
              title="Show Additional Address Line"
              desc="Add landmark / apartment floor input inside delivery address form."
              checked={data.showAdditionalAddressLine}
              onChange={(v) => onChange({ showAdditionalAddressLine: v })}
            />
            <ToggleRow
              title="Make Additional Address Line a Required Field"
              desc="Enforce landmark / street details before proceeding to payment."
              checked={data.requireAdditionalAddressLine}
              onChange={(v) => onChange({ requireAdditionalAddressLine: v })}
            />
          </>
        )}
      </div>

      {/* Trust Badges (Login) OR Payment Method UI Layouts (Payments) */}
      {stepType === 'login' && (
        <div className="space-y-3 pt-5">
          <ToggleRow
            title="Trust Badges"
            desc="Display verified trust pills directly under contact input to boost OTP completion."
            checked={data.trustBadgesEnabled}
            onChange={(v) => onChange({ trustBadgesEnabled: v })}
          />

          <div className="flex flex-wrap items-center gap-2">
            {(data.trustBadges || []).map((b) => (
              <span
                key={b}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB37F] bg-[#FAF8F4] px-3 py-1 text-xs font-bold text-[#2B1600]"
              >
                <span>{b}</span>
                <button
                  type="button"
                  onClick={() => onChange({ trustBadges: data.trustBadges.filter((x) => x !== b) })}
                  className="cursor-pointer text-[#A76F2E] hover:text-rose-600"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}

            <button
              type="button"
              onClick={() => setBadgeInputOpen((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-dashed border-[#CFB37F] px-3 py-1.5 text-xs font-bold text-[#A76F2E] hover:bg-[#FAF8F4]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add badges</span>
            </button>
          </div>

          {badgeInputOpen && (
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-3">
              {TRUST_BADGE_CHOICES.filter((c) => !(data.trustBadges || []).includes(c)).map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => onChange({ trustBadges: [...(data.trustBadges || []), choice] })}
                  className="cursor-pointer rounded-lg border border-[#CFB37F]/60 bg-white px-2.5 py-1 text-xs font-semibold text-[#2B1600] hover:bg-[#2B1600] hover:text-[#CFB37F]"
                >
                  + {choice}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {stepType === 'payments' && (
        <div className="space-y-4 pt-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#A76F2E]">Payment method UI</p>
          <div className="space-y-3">
            {/* Layout 1 */}
            <button
              type="button"
              onClick={() => onChange({ paymentMethodLayout: 'layout_1' })}
              className={`w-full cursor-pointer rounded-2xl border p-3.5 text-left transition-all space-y-2.5 ${
                data.paymentMethodLayout === 'layout_1'
                  ? 'border-[#2B1600] bg-[#FAF8F4] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                  : 'border-[#2B1600]/12 bg-white hover:border-[#CFB37F]'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`h-4 w-4 rounded-full border flex items-center justify-center ${data.paymentMethodLayout === 'layout_1' ? 'border-[#2B1600]' : 'border-[#2B1600]/30'}`}>
                  {data.paymentMethodLayout === 'layout_1' && <span className="h-2 w-2 rounded-full bg-[#2B1600]" />}
                </span>
                <span className="text-xs font-bold text-[#2B1600]">Layout 1</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-[#2B1600]/10 bg-white px-3.5 py-2.5">
                <Wallet className="h-4 w-4 shrink-0 text-[#A76F2E]" />
                <div>
                  <p className="text-xs font-bold text-[#2B1600]">UPI</p>
                  <p className="text-[0.6875rem] text-[#2B1600]/60">Pay with installed apps, or any UPI ID</p>
                </div>
              </div>
            </button>

            {/* Layout 2 */}
            <button
              type="button"
              onClick={() => onChange({ paymentMethodLayout: 'layout_2' })}
              className={`w-full cursor-pointer rounded-2xl border p-3.5 text-left transition-all space-y-2.5 ${
                data.paymentMethodLayout === 'layout_2'
                  ? 'border-[#2B1600] bg-[#FAF8F4] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                  : 'border-[#2B1600]/12 bg-white hover:border-[#CFB37F]'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`h-4 w-4 rounded-full border flex items-center justify-center ${data.paymentMethodLayout === 'layout_2' ? 'border-[#2B1600]' : 'border-[#2B1600]/30'}`}>
                  {data.paymentMethodLayout === 'layout_2' && <span className="h-2 w-2 rounded-full bg-[#2B1600]" />}
                </span>
                <span className="text-xs font-bold text-[#2B1600]">Layout 2</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2B1600]/10 bg-white px-3.5 py-2.5">
                <div className="flex items-center gap-3">
                  <Wallet className="h-4 w-4 shrink-0 text-[#A76F2E]" />
                  <div>
                    <p className="text-xs font-bold text-[#2B1600]">UPI</p>
                    <p className="text-[0.6875rem] text-[#2B1600]/60">Pay with installed apps, or any UPI ID</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-xs font-black text-emerald-700">₹712.45</p>
                  <p className="text-[0.625rem] font-bold text-[#2B1600]/60">5% off</p>
                </div>
              </div>
            </button>

            {/* Layout 3 */}
            <button
              type="button"
              onClick={() => onChange({ paymentMethodLayout: 'layout_3' })}
              className={`w-full cursor-pointer rounded-2xl border p-3.5 text-left transition-all space-y-2.5 ${
                data.paymentMethodLayout === 'layout_3'
                  ? 'border-[#2B1600] bg-[#FAF8F4] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                  : 'border-[#2B1600]/12 bg-white hover:border-[#CFB37F]'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`h-4 w-4 rounded-full border flex items-center justify-center ${data.paymentMethodLayout === 'layout_3' ? 'border-[#2B1600]' : 'border-[#2B1600]/30'}`}>
                  {data.paymentMethodLayout === 'layout_3' && <span className="h-2 w-2 rounded-full bg-[#2B1600]" />}
                </span>
                <span className="text-xs font-bold text-[#2B1600]">Layout 3</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2B1600]/10 bg-white px-3.5 py-2.5">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-black text-[#2B1600]">₹712.45</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[0.5625rem] font-bold text-emerald-800">
                      Extra 5% off
                    </span>
                  </div>
                  <p className="mt-0.5 text-[0.6875rem] font-semibold text-[#2B1600]/65">Pay via UPI</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="rounded-md bg-purple-100 px-1.5 py-0.5 text-[0.5625rem] font-bold text-purple-800">Pe</span>
                  <span className="rounded-md bg-sky-100 px-1.5 py-0.5 text-[0.5625rem] font-bold text-sky-800">GPay</span>
                  <span className="rounded-md bg-blue-100 px-1.5 py-0.5 text-[0.5625rem] font-bold text-blue-800">Paytm</span>
                </div>
              </div>
            </button>
          </div>

          {/* Draggable Payment Methods List (matching Screenshots 1–3) */}
          <div className="pt-5 space-y-3 border-t border-[#2B1600]/8">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-[#A76F2E]">
                Payment methods (Drag to Reorder)
              </p>
              <span className="font-mono text-[0.6875rem] text-[#2B1600]/55">
                {(data.paymentMethods || []).filter((m) => m.visible).length} visible
              </span>
            </div>

            <div className="space-y-2.5">
              {(data.paymentMethods || []).map((pm, idx) => {
                const isEditing = editingMethodId === pm.id;
                return (
                  <div
                    key={pm.id}
                    draggable
                    onDragStart={() => setMethodDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleMethodDrop(idx)}
                    className={`rounded-2xl border p-3 transition-all ${
                      pm.visible
                        ? 'border-[#2B1600]/12 bg-[#FAF8F4]/70 hover:border-[#CFB37F]'
                        : 'border-[#2B1600]/8 bg-stone-50/70 opacity-65'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <span
                            title="Drag to reorder"
                            className="cursor-grab active:cursor-grabbing text-[#2B1600]/40 hover:text-[#2B1600]"
                          >
                            <GripVertical className="h-4 w-4" />
                          </span>
                          <span className="font-mono text-xs font-black tracking-wide text-[#2B1600]">
                            {pm.code}
                          </span>
                        </div>

                        <div className="rounded-xl border border-[#2B1600]/10 bg-white px-3.5 py-2.5">
                          {isEditing ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                autoFocus
                                value={pm.label}
                                onChange={(e) => updatePaymentMethod(pm.id, { label: e.target.value })}
                                className="flex-1 text-xs font-semibold text-[#2B1600] outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setEditingMethodId(null)}
                                className="cursor-pointer rounded-lg bg-[#2B1600] px-2 py-1 text-[0.625rem] font-bold text-[#CFB37F]"
                              >
                                <Check className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <p className="text-xs font-semibold text-[#2B1600]/80">{pm.label}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => updatePaymentMethod(pm.id, { visible: !pm.visible })}
                          aria-label={`Toggle ${pm.code} visibility`}
                          className="cursor-pointer rounded-lg border border-[#2B1600]/12 bg-white p-1.5 text-[#2B1600]/65 hover:border-[#CFB37F] hover:text-[#2B1600]"
                        >
                          {pm.visible ? (
                            <Eye className="h-3.5 w-3.5 text-[#A76F2E]" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMethodId(isEditing ? null : pm.id)}
                          aria-label={`Edit ${pm.code} label`}
                          className="cursor-pointer rounded-lg border border-[#2B1600]/12 bg-white p-1.5 text-[#2B1600]/65 hover:border-[#CFB37F] hover:bg-[#2B1600] hover:text-[#CFB37F]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
