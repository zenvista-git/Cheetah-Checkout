import { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  MapPin,
  Monitor,
  Percent,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
} from 'lucide-react';

export default function CheckoutLivePreview({
  config,
  activeStepTab,
  previewDevice,
  onToggleDevice,
  onSelectStepTab,
}) {
  const [qty, setQty] = useState(2);
  const g = config.general;
  const stepCfg =
    activeStepTab === 'address'
      ? config.address
      : activeStepTab === 'payments'
      ? config.payments
      : config.login;

  const isDesktop = previewDevice === 'desktop';
  const subtotal = 1020.25 * qty;
  const visibleBanner = stepCfg.bannersEnabled
    ? (stepCfg.banners || []).find((b) => b.visible && b.text?.trim())
    : null;

  const renderSectionByName = (name) => {
    if (name === 'Banner' && visibleBanner) {
      return (
        <div
          key="Banner"
          style={{ backgroundColor: stepCfg.bannerBgColor, color: stepCfg.bannerTextColor }}
          className="rounded-lg px-3 py-1.5 text-center text-[0.6875rem] font-bold"
        >
          {visibleBanner.text}
        </div>
      );
    }

    if (name === 'Order Summary') {
      return (
        <div key="Order Summary" className="rounded-xl border border-[#2B1600]/12 bg-white p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-[#2B1600]">
            <span>Order Summary • {qty} items</span>
            <span className="font-mono">
              ₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-[0.6875rem]">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-[#FAF8F4] border border-[#2B1600]/10 flex items-center justify-center font-mono text-[0.625rem] font-bold text-[#A76F2E]">
                ZMS
              </div>
              <div>
                <p className="font-semibold text-[#2B1600] leading-tight">Glass Perfume 50ml</p>
                {g.showAdditionalProductDetails && (
                  <p className="text-[0.625rem] text-[#2B1600]/55">Pack of 10 • Matte Cap</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {g.showCompareAtPrice && (
                <span className="line-through text-[0.625rem] text-[#2B1600]/40 font-mono">
                  ₹{(subtotal * 1.15).toFixed(0)}
                </span>
              )}
              {g.showQuantityChanger && (
                <div className="inline-flex items-center rounded-md border border-[#2B1600]/15 text-[0.625rem] font-bold">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="px-1.5 py-0.5 cursor-pointer hover:bg-[#FAF8F4]"
                  >
                    −
                  </button>
                  <span className="px-1.5 font-mono">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => q + 1)}
                    className="px-1.5 py-0.5 cursor-pointer hover:bg-[#FAF8F4]"
                  >
                    +
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (name === 'Coupons' && stepCfg.showCoupons !== false) {
      return (
        <div
          key="Coupons"
          className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white">
              <Percent className="h-3 w-3" />
            </span>
            <div>
              {g.couponLayout === 'layout_2' ? (
                <>
                  <p className="font-bold text-[#2B1600] text-[0.6875rem]">
                    Save ₹120 with &lsquo;WELCOME5&rsquo;
                  </p>
                  <p className="text-[0.625rem] text-emerald-700">View all coupons ▸</p>
                </>
              ) : (
                <p className="font-bold text-emerald-800">Coupons</p>
              )}
            </div>
          </div>
          {g.couponLayout === 'layout_2' ? (
            <span className="rounded-md bg-white px-2 py-0.5 text-[0.625rem] font-bold text-emerald-700 border border-emerald-200">
              Apply
            </span>
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-emerald-700" />
          )}
        </div>
      );
    }

    if (name === 'Upselling' && stepCfg.showUpselling !== false) {
      return (
        <div
          key="Upselling"
          style={{ backgroundColor: g.upsellBgColor }}
          className="flex items-center justify-between rounded-xl border border-[#CFB37F]/45 px-3 py-2 text-xs"
        >
          <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[0.625rem] text-[#2B1600]">
            <Sparkles className="h-3 w-3 text-[#A76F2E]" />
            {g.upsellTitle || 'Products you may like'}
          </span>
          <div className="flex items-center gap-1 text-[#A76F2E]">
            <Plus className="h-3.5 w-3.5" />
            <ChevronDown className="h-3.5 w-3.5" />
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="sticky top-6 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-[#A76F2E]">
          Live 1-Click Preview
        </span>
        <button
          type="button"
          onClick={onToggleDevice}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#CFB37F]/55 bg-white px-3 py-1 text-xs font-bold text-[#2B1600] hover:bg-[#FAF8F4]"
        >
          {isDesktop ? (
            <>
              <Smartphone className="h-3.5 w-3.5 text-[#A76F2E]" />
              <span>Preview Mobile</span>
            </>
          ) : (
            <>
              <Monitor className="h-3.5 w-3.5 text-[#A76F2E]" />
              <span>Preview Desktop</span>
            </>
          )}
        </button>
      </div>

      {/* Simulated Checkout Drawer Frame */}
      <div
        className={`mx-auto rounded-[1.5rem] border border-[#CFB37F]/50 bg-[#FAF8F4] shadow-[0_1.25rem_3rem_-0.75rem_rgba(43,22,0,0.22)] overflow-hidden transition-all duration-300 ${
          isDesktop ? 'w-full' : 'max-w-[21rem]'
        }`}
      >
        {/* Top Store Logo & Progress Bar */}
        <div className="border-b border-[#2B1600]/10 bg-white px-4 py-3 space-y-2">
          <div className="flex items-center justify-between">
            {g.logoDataUrl ? (
              <img src={g.logoDataUrl} alt="Store Logo" className="h-7 max-w-[7.5rem] object-contain" />
            ) : (
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#2B1600] font-script text-sm text-[#CFB37F]">
                C
              </span>
            )}
            <span className="rounded-full bg-[#FAF8F4] border border-[#CFB37F]/50 px-2 py-0.5 text-[0.625rem] font-bold text-[#A76F2E]">
              {g.checkoutMode === 'one_click' ? '⚡ 1-Click Mode' : 'Standard'}
            </span>
          </div>

          <div className="flex items-center justify-between text-[0.6875rem] font-semibold text-[#2B1600]/65">
            <ChevronLeft className="h-3.5 w-3.5" />
            <div className="flex items-center gap-1.5">
              {[
                { id: 'login', label: 'Summary' },
                { id: 'address', label: 'Address' },
                { id: 'payments', label: 'Payments' },
              ].map((s, idx) => {
                const isCur =
                  (activeStepTab === 'general' && s.id === 'login') || activeStepTab === s.id;
                return (
                  <span key={s.id} className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSelectStepTab(s.id)}
                      className={`cursor-pointer ${
                        isCur ? 'font-black text-[#2B1600] underline' : 'hover:text-[#2B1600]'
                      }`}
                    >
                      {s.label}
                    </button>
                    {idx < 2 && <span className="text-[#2B1600]/35">»</span>}
                  </span>
                );
              })}
            </div>
            <span className="w-3" />
          </div>
        </div>

        {/* Dynamic Reordered Content */}
        <div className="p-3.5 space-y-2.5 max-h-[29rem] overflow-y-auto">
          {(g.layoutOrder || []).map((sectionName) => renderSectionByName(sectionName))}

          {/* Step-Specific Preview Card */}
          {(activeStepTab === 'general' || activeStepTab === 'login') && (
            <div className="rounded-xl border border-[#2B1600]/12 bg-white p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#2B1600]">
                <User className="h-3.5 w-3.5 text-[#A76F2E]" />
                <span>Contact Details</span>
              </div>
              <div className="flex items-center rounded-lg border border-[#2B1600]/15 bg-[#FAF8F4] px-2.5 py-2 text-xs">
                <span className="mr-2 font-mono font-bold text-[#2B1600]/70">+91</span>
                <span className="font-mono text-[#2B1600]">98110 10042</span>
              </div>
              <label className="flex items-center gap-2 text-[0.6875rem] text-[#2B1600]/70">
                <input type="checkbox" readOnly checked className="h-3.5 w-3.5 accent-[#2B1600]" />
                <span>Notify me about updates &amp; offers</span>
              </label>

              {config.login.trustBadgesEnabled && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {(config.login.trustBadges || []).map((b) => (
                    <span
                      key={b}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[0.5625rem] font-bold text-emerald-800"
                    >
                      <ShieldCheck className="h-2.5 w-2.5" />
                      {b}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeStepTab === 'address' && (
            <div className="rounded-xl border border-[#2B1600]/12 bg-white p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2B1600]">
                  <MapPin className="h-3.5 w-3.5 text-[#A76F2E]" />
                  Delivery Address
                </span>
                <span className="rounded-lg border border-[#CFB37F] px-2 py-0.5 text-[0.625rem] font-bold text-[#A76F2E]">
                  + Add Address
                </span>
              </div>
              <div className="rounded-lg border-2 border-[#2B1600] bg-[#FAF8F4] p-2.5 text-[0.6875rem] space-y-0.5">
                <p className="font-bold text-[#2B1600]">
                  Aadil Malik <span className="ml-1 rounded bg-white px-1.5 py-0.2 text-[0.5625rem]">Home</span>
                </p>
                <p className="text-[#2B1600]/70">3226 Sector 71, Mohali, Punjab - 160071</p>
                <p className="font-mono text-[#2B1600]/65">+91 8899707008</p>
              </div>
              {config.address.showAdditionalAddressLine && (
                <div className="rounded-lg border border-dashed border-[#CFB37F] px-2.5 py-1.5 text-[0.625rem] text-[#A76F2E]">
                  Landmark / Gate Instructions {config.address.requireAdditionalAddressLine ? '(Required)' : '(Optional)'}
                </div>
              )}
            </div>
          )}

          {activeStepTab === 'payments' && (
            <div className="space-y-2">
              {config.payments.showBillingAndGst && (
                <div className="rounded-xl border border-[#CFB37F]/50 bg-white px-3 py-2 flex items-center justify-between text-[0.6875rem]">
                  <span className="font-bold text-[#2B1600]">Billing &amp; GST Invoice</span>
                  <span className="font-mono font-bold text-[#A76F2E]">IGST 18% Included</span>
                </div>
              )}

              {(config.payments.paymentMethods || []).filter((m) => m.visible).map((m) => {
                const pmLayout = config.payments.paymentMethodLayout || 'layout_3';

                if (pmLayout === 'layout_1') {
                  return (
                    <div
                      key={m.id}
                      className="flex items-center gap-2.5 rounded-xl border border-[#2B1600]/12 bg-white px-3 py-2.5 text-xs"
                    >
                      <CreditCard className="h-4 w-4 shrink-0 text-[#A76F2E]" />
                      <div className="min-w-0">
                        <p className="font-bold text-[#2B1600] text-[0.6875rem]">{m.code}</p>
                        <p className="truncate text-[0.625rem] text-[#2B1600]/60">{m.label}</p>
                      </div>
                    </div>
                  );
                }

                if (pmLayout === 'layout_2') {
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#2B1600]/12 bg-white px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CreditCard className="h-4 w-4 shrink-0 text-[#A76F2E]" />
                        <div className="min-w-0">
                          <p className="font-bold text-[#2B1600] text-[0.6875rem]">{m.code}</p>
                          <p className="truncate text-[0.625rem] text-[#2B1600]/60">{m.label}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono font-black text-emerald-700 text-[0.6875rem]">{m.amt}</p>
                        {m.badge && (
                          <p className="text-[0.5625rem] font-bold text-[#2B1600]/55">{m.badge}</p>
                        )}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-xl border border-[#2B1600]/12 bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-black text-[#2B1600] text-[0.6875rem]">
                          {m.amt}
                        </span>
                        {m.badge && (
                          <span className="inline-block rounded-full bg-emerald-100 px-1.5 py-0.5 text-[0.5625rem] font-bold text-emerald-800">
                            {m.badge}
                          </span>
                        )}
                      </div>
                      <p className="truncate font-semibold text-[#2B1600]/75 text-[0.6875rem] mt-0.5">
                        {m.label}
                      </p>
                    </div>
                    <span className="ml-2 shrink-0 rounded-md border border-[#CFB37F]/50 bg-[#FAF8F4] px-1.5 py-0.5 font-mono text-[0.5625rem] font-bold text-[#A76F2E]">
                      {m.code}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Primary CTA + Branding */}
        <div className="border-t border-[#2B1600]/10 bg-white px-3.5 py-3 space-y-2">
          <button
            type="button"
            style={{ backgroundColor: g.primaryColor, color: g.textColor }}
            className="w-full rounded-xl py-2.5 text-xs font-bold shadow-xs"
          >
            {activeStepTab === 'payments'
              ? 'Complete Payment'
              : stepCfg.buttonText || 'Continue'}
          </button>
          <p className="text-center text-[0.625rem] text-[#2B1600]/55">
            Powered by <strong className="font-script text-[#2B1600]">CheetahCheckout</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
