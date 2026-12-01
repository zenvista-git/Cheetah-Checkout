import { ArrowRight, Check, Palette, ShieldCheck, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import ArchedExtrudedText from './ArchedExtrudedText';
import { useAuth } from '../context/AuthContext';

const PILLARS = [
  {
    eyebrow: 'Let shoppers buy in one tap',
    title: 'Instant 1-Click Core',
    description:
      'Recognize returning buyers across devices with saved delivery addresses, verified mobile login, and one-tap UPI.',
    cta: 'Explore 1-Click',
    visual: (
      <div className="rounded-2xl bg-gradient-to-br from-[#FAF8F4] to-[#E9DFC9] p-5">
        <div className="rounded-xl border border-[#2B1600]/8 bg-white p-4 shadow-sm transition-transform duration-300 group-hover:scale-105 group-active:scale-100">
          <div className="flex items-center justify-between text-xs font-semibold text-[#2B1600]">
            <span className="inline-flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-[#A76F2E]" />
              +91 98110 •••••
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[0.6875rem] font-semibold text-emerald-700">
              <Check className="h-3 w-3" /> Verified
            </span>
          </div>
          <div className="mt-3 rounded-lg bg-[#FAF8F4] px-3 py-2 text-xs text-[#2B1600]/80">
            <span className="font-semibold text-[#2B1600]">Home:</span> A-27, Janakpuri, New Delhi
          </div>
        </div>
      </div>
    ),
  },
  {
    eyebrow: 'Protect revenue before dispatch',
    title: 'Smart RTO Shield',
    description:
      'Score COD risk in real time using pin-code history and buyer intent—automatically nudging high-risk orders to prepaid.',
    cta: 'Cut fake COD',
    visual: (
      <div className="rounded-2xl bg-[#2B1600] p-5 text-[#FCF9F2]">
        <div className="rounded-xl border border-[#CFB37F]/25 bg-white/8 p-4 transition-transform duration-300 group-hover:scale-105 group-active:scale-100">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#CFB37F]">
              <ShieldCheck className="h-4 w-4" />
              Order #8492
            </span>
            <span className="rounded-full bg-[#CFB37F] px-2.5 py-0.5 text-[0.6875rem] font-bold text-[#2B1600]">
              COD Guard
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-[#FCF9F2]/80">
            <span>High RTO risk flagged</span>
            <span className="font-mono text-[#CFB37F]">Partial UPI active</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    eyebrow: 'Increase every basket size',
    title: 'Checkout Studio',
    description:
      'Style the checkout drawer to match your brand palette, stack instant coupons, and surface relevant in-cart add-ons.',
    cta: 'Customize UI',
    visual: (
      <div className="rounded-2xl bg-gradient-to-br from-[#F3ECE0] to-[#DFCFAF] p-5">
        <div className="rounded-xl border border-[#2B1600]/8 bg-white p-4 shadow-sm transition-transform duration-300 group-hover:scale-105 group-active:scale-100">
          <div className="flex items-center justify-between text-xs font-semibold text-[#2B1600]">
            <span className="inline-flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5 text-[#A76F2E]" />
              Theme Swatches
            </span>
            <span className="font-mono text-[0.6875rem] text-[#A76F2E]">+30% AOV</span>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-5 w-5 rounded-full bg-[#2B1600] ring-2 ring-[#CFB37F]" />
              <span className="h-5 w-5 rounded-full bg-[#A76F2E]" />
              <span className="h-5 w-5 rounded-full bg-[#CFB37F]" />
            </div>
            <span className="rounded-full bg-[#2B1600] px-2.5 py-1 text-[0.6875rem] font-semibold text-[#FCF9F2]">
              Apply
            </span>
          </div>
        </div>
      </div>
    ),
  },
];

export default function VelocityPillars() {
  const { isAuthenticated } = useAuth();
  const targetRoute = isAuthenticated ? '/dashboard' : '/signup';

  return (
    <section id="pillars" className="bg-white px-6 pt-6 sm:pt-8 pb-14 sm:pb-18">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-3xl">
          <h2 className="pb-2 text-4xl leading-[1.06] sm:text-6xl">
            <ArchedExtrudedText
              text="Tools built to keep checkout moving."
              arch={false}
              wrap
              align="left"
              medium
              sweepOnView
            />
          </h2>
        </div>

        <div className="mt-8 sm:mt-10 flex flex-col gap-5 md:flex-row">
          {PILLARS.map((card) => (
            <article
              key={card.title}
              className="group flex-accordion-card flex flex-col justify-between rounded-[1.75rem] bg-[#F3ECE0] p-6 hover:bg-[#FAF8F4] hover:ring-1 hover:ring-[#CFB37F]/70"
            >
              <div>
                <div className="overflow-hidden rounded-2xl">{card.visual}</div>
                <p className="mt-6 text-base font-medium leading-tight text-[#A76F2E]">{card.eyebrow}</p>
                <h3 className="mt-1 font-arch text-3xl font-black leading-[1.06] tracking-[-0.02em] text-[#2B1600] lg:text-[2.25rem]">
                  {card.title}
                </h3>
                <p className="mt-3 text-base leading-[1.32] text-[#2B1600]/80">{card.description}</p>
              </div>

              <div className="mt-8">
                <Link
                  to={targetRoute}
                  className="inline-flex items-center gap-2 rounded-full bg-[#2B1600] px-5.5 py-2.5 text-sm font-bold text-[#FCF9F2] shadow-[0_0.25rem_0.75rem_rgba(43,22,0,0.15)] transition-all duration-300 group-hover:-translate-y-0.5 group-hover:bg-[#CFB37F] group-hover:text-[#2B1600] group-hover:shadow-[-0.1875rem_0.1875rem_0_0_#2B1600,0_0.5rem_1.25rem_-0.25rem_rgba(207,179,127,0.5)] group-active:translate-y-0 group-active:scale-95"
                >
                  <span>{card.cta}</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
