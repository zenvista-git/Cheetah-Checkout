import { Edit3, Percent, X } from 'lucide-react';
import { describeCouponSummary } from '../../services/couponsApi';

export default function CouponDetailsDrawer({ coupon, onClose, onEdit }) {
  if (!coupon) return null;
  const summary = describeCouponSummary(coupon);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#2B1600]/55 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-[27rem] flex-col bg-white shadow-[-1rem_0_3rem_rgba(43,22,0,0.25)] border-l border-[#CFB37F]/45">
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
        <div className="flex-1 overflow-y-auto bg-[#FAF8F4]/40 p-5 space-y-4">
          <div className="rounded-2xl border border-[#CFB37F]/45 bg-white p-5 shadow-xs space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#2B1600]/10 pb-3.5">
              <div>
                <p className="font-mono text-base font-black tracking-wide text-[#2B1600]">
                  {coupon.code}
                </p>
                <span className="mt-1 inline-block rounded-full border border-[#CFB37F]/50 bg-[#FAF8F4] px-2.5 py-0.5 text-[0.6875rem] font-bold text-[#A76F2E]">
                  {coupon.source || 'Shopify'} • {coupon.active ? 'Active' : 'Inactive'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onEdit(coupon)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2B1600] px-3 py-1.5 text-xs font-bold text-[#CFB37F] transition-all hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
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
        </div>
      </div>
    </div>
  );
}
