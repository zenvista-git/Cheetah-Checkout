import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Edit3, Percent, ShoppingBag, TrendingUp, X } from 'lucide-react';
import { describeCouponSummary, formatCouponDate, formatCouponMoney } from '../../services/couponsApi';

export default function CouponDetailsDrawer({ coupon, onClose, onEdit }) {
  const [copied, setCopied] = useState(false);
  if (!coupon) return null;

  const summary = describeCouponSummary(coupon);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(coupon.code);
    } catch {
      // ignore clipboard restrictions
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex justify-end bg-[#2B1600]/55 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[27.5rem] flex-col bg-white shadow-[-1rem_0_3rem_rgba(43,22,0,0.28)] border-l border-[#CFB37F]/45"
      >
        {/* Espresso Header */}
        <div className="flex items-center justify-between border-b border-[#CFB37F]/25 bg-[#2B1600] px-6 py-4 text-[#FAF8F4]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#CFB37F]/45 bg-[#CFB37F]/15 text-[#CFB37F]">
              <Percent className="h-4 w-4" />
            </span>
            <h3 className="font-arch text-lg font-black text-[#CFB37F]">Coupon Details</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close coupon details"
            className="cursor-pointer rounded-xl p-1.5 text-[#CFB37F]/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto bg-[#FAF8F4]/50 p-5 space-y-4">
          {/* Card 1: Rule Summary */}
          <div className="rounded-2xl border border-[#CFB37F]/45 bg-white p-5 shadow-xs space-y-5">
            <div className="flex items-start justify-between gap-2 border-b border-[#2B1600]/10 pb-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-mono text-base font-black tracking-wide text-[#2B1600]">
                    {coupon.code}
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    title="Copy code"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#2B1600]/12 bg-[#FAF8F4] px-2 py-0.5 text-[0.625rem] font-bold text-[#A76F2E] hover:border-[#CFB37F]"
                  >
                    {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#CFB37F]/50 bg-[#FAF8F4] px-2.5 py-0.5 text-[0.6875rem] font-bold text-[#A76F2E]">
                    <ShoppingBag className="h-3 w-3" />
                    {coupon.source || 'Shopify'}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold ${
                      coupon.active
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-stone-100 text-stone-700 border border-stone-200'
                    }`}
                  >
                    {coupon.active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onEdit(coupon)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-3.5 py-2 text-xs font-bold text-[#CFB37F] transition-all hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
            </div>

            {[
              { title: 'SETUP', items: summary.setup },
              { title: 'CONDITION', items: summary.condition },
              { title: 'ELIGIBILITY', items: summary.eligibility },
              { title: 'LIMITS', items: summary.limits },
            ].map((block) => (
              <div key={block.title} className="space-y-1.5">
                <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-[#A76F2E]">
                  {block.title}
                </p>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#2B1600]/80">
                  {block.items.map((line, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#CFB37F]" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Card 2: Revenue & Attribution Performance */}
          <div className="rounded-2xl border border-[#CFB37F]/45 bg-white p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#A76F2E]" />
                <h4 className="font-arch text-sm font-black text-[#2B1600]">Performance Snapshot</h4>
              </div>
              <span className="font-mono text-[0.625rem] font-semibold text-[#2B1600]/50">
                Created {formatCouponDate(coupon.createdAtIso)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-3">
                <p className="text-[0.625rem] font-bold uppercase tracking-wider text-[#2B1600]/55">Orders</p>
                <p className="mt-1 font-mono text-lg font-black text-[#2B1600]">{coupon.orders}</p>
              </div>
              <div className="rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-3">
                <p className="text-[0.625rem] font-bold uppercase tracking-wider text-[#2B1600]/55">Gross Sales</p>
                <p className="mt-1 font-mono text-lg font-black text-[#2B1600]">
                  {formatCouponMoney(coupon.grossSales)}
                </p>
              </div>
              <div className="rounded-xl border border-[#2B1600]/10 bg-[#FAF8F4] p-3">
                <p className="text-[0.625rem] font-bold uppercase tracking-wider text-[#2B1600]/55">Discount Given</p>
                <p className="mt-1 font-mono text-lg font-black text-[#A76F2E]">
                  {formatCouponMoney(coupon.discountAmount)}
                </p>
              </div>
              <div className="rounded-xl border border-[#CFB37F]/55 bg-[#2B1600] p-3">
                <p className="text-[0.625rem] font-bold uppercase tracking-wider text-[#CFB37F]/75">Net Sales</p>
                <p className="mt-1 font-mono text-lg font-black text-[#CFB37F]">
                  {formatCouponMoney(coupon.netSales)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
