import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Sparkles, ShieldCheck, Zap, Building2, Layers } from 'lucide-react';
import ArchedExtrudedText from './ArchedExtrudedText';
import { useAuth } from '../context/AuthContext';

export default function PricingSection() {
  const [billingCycle, setBillingCycle] = useState('annual'); // 'monthly' | 'annual'
  const { isAuthenticated } = useAuth();

  const plans = [
    {
      id: 'starter',
      name: 'Starter / Free',
      eyebrow: 'Zero upfront risk',
      tagline: 'For emerging DTC stores testing 1-click speed and measuring checkout conversion lift.',
      monthlyPrice: '₹0',
      annualPrice: '₹0',
      period: '/ month',
      txFee: '1.5% per successful transaction',
      highlighted: false,
      ctaText: 'Start Free Forever',
      ctaHref: '#demo-cta',
      visual: (
        <div className="rounded-2xl bg-gradient-to-br from-[#FAF8F4] to-[#E9DFC9] p-4 sm:p-5">
          <div className="rounded-xl border border-[#2B1600]/8 bg-white p-3.5 shadow-sm transition-transform duration-300 group-hover:scale-105 group-active:scale-100">
            <div className="flex items-center justify-between text-xs font-semibold text-[#2B1600]">
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-[#A76F2E]" />
                1-Click Core
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[0.6875rem] font-semibold text-emerald-700">
                <Check className="h-3 w-3" /> Free Tier
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between rounded-lg bg-[#FAF8F4] px-3 py-1.5 text-xs text-[#2B1600]/80">
              <span className="font-semibold text-[#2B1600]">Up to 1k orders/mo</span>
              <span className="font-mono text-[#A76F2E]">₹0 / mo</span>
            </div>
          </div>
        </div>
      ),
      features: [
        'Instant 1-Click Checkout modal & drawer',
        'Standard Indian UPI intent & Cards routing',
        'Basic address & phone number auto-fill',
        'Standard Shopify 2.0 app embed',
        'Up to 1,000 orders / month',
        'Email support with 24-hour SLA',
      ],
    },
    {
      id: 'business',
      name: 'Business',
      eyebrow: 'Most popular • 3.2X ROI',
      tagline: 'For fast-growing brands scaling Meta & Google ads, looking to eliminate cart drops & reduce RTO.',
      monthlyPrice: '₹1,999',
      annualPrice: '₹1,599',
      period: '/ month',
      savings: 'Billed annually (Save ₹4,800/yr)',
      txFee: '0.9% per successful transaction',
      highlighted: true,
      ctaText: 'Start 14-Day Free Trial',
      ctaHref: '#demo-cta',
      visual: (
        <div className="rounded-2xl bg-[#2B1600] p-4 sm:p-5 text-[#FCF9F2] shadow-inner">
          <div className="rounded-xl border border-[#CFB37F]/30 bg-white/10 p-3.5 backdrop-blur-sm transition-transform duration-300 group-hover:scale-105 group-active:scale-100">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#CFB37F]">
                <ShieldCheck className="h-4 w-4" />
                AI RTO Shield
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#CFB37F] px-2.5 py-0.5 text-[0.6875rem] font-bold text-[#2B1600]">
                <Sparkles className="h-3 w-3" /> Recommended
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-xs text-[#FCF9F2]/80">
              <span>Biometric Passkeys</span>
              <span className="font-mono font-bold text-[#CFB37F]">0.18s Checkout</span>
            </div>
          </div>
        </div>
      ),
      features: [
        'Everything in Starter, plus:',
        'AI RTO Shield: Real-time COD risk score & auto-OTP',
        'Sub-second Biometric Passkeys (FaceID & Fingerprint)',
        'Dynamic 1-Tap in-cart upsells (+18% higher AOV)',
        'Custom brand styling, fonts & checkout domain',
        'Priority smart UPI routing (99.8% success rate)',
        'Unlimited orders per month',
        'Dedicated WhatsApp & Slack priority channel',
      ],
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      eyebrow: 'Custom scale & volume',
      tagline: 'For omnichannel giants and high-volume retail leaders requiring multi-PG orchestration & SLA.',
      monthlyPrice: 'Custom',
      annualPrice: 'Custom',
      period: 'volume pricing',
      savings: 'Tiered transaction discounts',
      txFee: 'Negotiated volume rate (< 0.6%)',
      highlighted: false,
      ctaText: 'Talk to Founders / Sales',
      ctaHref: '#demo-cta',
      visual: (
        <div className="rounded-2xl bg-gradient-to-br from-[#F3ECE0] to-[#DFCFAF] p-4 sm:p-5">
          <div className="rounded-xl border border-[#2B1600]/8 bg-white p-3.5 shadow-sm transition-transform duration-300 group-hover:scale-105 group-active:scale-100">
            <div className="flex items-center justify-between text-xs font-semibold text-[#2B1600]">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[#A76F2E]" />
                Multi-PG Rails
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#2B1600] px-2 py-0.5 text-[0.6875rem] font-semibold text-[#FCF9F2]">
                <Layers className="h-3 w-3 text-[#CFB37F]" /> 99.99% SLA
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between rounded-lg bg-[#FAF8F4] px-3 py-1.5 text-xs text-[#2B1600]/80">
              <span className="font-semibold text-[#2B1600]">Custom ERP Sync</span>
              <span className="font-mono text-[#A76F2E]">Headless SDK</span>
            </div>
          </div>
        </div>
      ),
      features: [
        'Everything in Business, plus:',
        'Dedicated Key Account Manager & Solutions Architect',
        'Custom Multi-PG routing (Razorpay, Cashfree, PayU, Stripe)',
        'Headless Checkout SDK & GraphQL API endpoints',
        'Direct ERP & WMS auto-sync (SAP, Unicommerce, Increff)',
        '99.99% Guaranteed uptime with financial SLA',
        'Custom webhook pipelines & automated reconciliations',
        'On-site checkout customization and engineer support',
      ],
    },
  ];

  return (
    <section id="pricing" className="relative py-14 sm:py-18 px-4 sm:px-6 bg-white overflow-hidden">
      {/* Decorative Warm Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 w-[53.125rem] h-[28.125rem] rounded-full blur-3xl opacity-20"
        style={{
          background: 'radial-gradient(circle, #CFB37F 0%, #FAF8F4 60%, transparent 80%)',
        }}
      />

      <div className="relative mx-auto max-w-6xl">
        {/* Section Header */}
        <div className="text-center mb-8 sm:mb-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#2B1600]/10 bg-[#FAF8F4] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#A76F2E] shadow-sm mb-4">
            Transparent Pricing • Zero Hidden Gotchas
          </div>

          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#2B1600] flex flex-col items-center gap-2">
            <span>Simple Plans for</span>
            <div className="py-2">
              <ArchedExtrudedText
                text="Massive Velocity"
                arch={false}
                medium
                sweepOnView
                className="text-3xl sm:text-5xl lg:text-6xl"
              />
            </div>
          </h2>

          <p className="mt-4 text-base sm:text-lg text-[#2B1600]/70 max-w-2xl mx-auto font-sans">
            Start free, scale with lower fees as your store grows. Hover over any card to expand details.
          </p>

          {/* Billing Cycle Toggle */}
          <div className="mt-8 inline-flex items-center rounded-full border border-[#2B1600]/12 bg-[#FAF8F4] p-1 shadow-inner">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`rounded-full px-5 py-2 text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
                billingCycle === 'monthly'
                  ? 'bg-[#2B1600] text-[#CFB37F] shadow-sm'
                  : 'text-[#2B1600]/70 hover:text-[#2B1600]'
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`flex items-center gap-2 rounded-full px-5 py-2 text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
                billingCycle === 'annual'
                  ? 'bg-[#2B1600] text-[#CFB37F] shadow-sm'
                  : 'text-[#2B1600]/70 hover:text-[#2B1600]'
              }`}
            >
              <span>Annual Billing</span>
              <span className="rounded-full bg-[#CFB37F] px-2 py-0.5 text-[0.625rem] font-extrabold text-[#2B1600] uppercase tracking-wide">
                Save 20%
              </span>
            </button>
          </div>
        </div>

        {/* Flex-Accordion Expanding Cards Grid (Matching VelocityPillars effect) */}
        <div className="mt-8 sm:mt-10 flex flex-col gap-5 md:flex-row items-stretch">
          {plans.map((plan) => {
            const isBusiness = plan.highlighted;
            const price = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;

            return (
              <article
                key={plan.id}
                className={`group flex-accordion-card relative flex flex-col justify-between rounded-[1.75rem] p-6 sm:p-7 transition-all duration-300 hover:ring-2 hover:ring-[#CFB37F] ${
                  isBusiness
                    ? 'bg-[#FAF8F4] ring-2 ring-[#CFB37F] shadow-[0_1.25rem_3.125rem_-0.9375rem_rgba(43,22,0,0.12)] hover:bg-[#FFFDF9]'
                    : 'bg-[#F3ECE0] hover:bg-[#FAF8F4] hover:shadow-[0_1.25rem_3.125rem_-0.9375rem_rgba(43,22,0,0.08)]'
                }`}
              >
                <div>
                  {/* Top Interactive Visual Micro-Preview */}
                  <div className="overflow-hidden rounded-2xl">
                    {plan.visual}
                  </div>

                  {/* Eyebrow */}
                  <p className="mt-5 text-xs sm:text-sm font-semibold uppercase tracking-wider text-[#A76F2E]">
                    {plan.eyebrow}
                  </p>

                  {/* Plan Name with Signature font-arch styling */}
                  <h3 className="mt-1 font-arch text-3xl sm:text-4xl font-black leading-[1.06] tracking-[-0.02em] text-[#2B1600]">
                    {plan.name}
                  </h3>

                  {/* Tagline */}
                  <p className="mt-2.5 text-xs sm:text-sm leading-[1.35] text-[#2B1600]/80">
                    {plan.tagline}
                  </p>

                  {/* Price Banner */}
                  <div className="mt-5 border-t border-b border-[#2B1600]/10 py-4">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl sm:text-4xl font-extrabold text-[#2B1600] tracking-tight">
                        {price}
                      </span>
                      <span className="text-xs sm:text-sm font-semibold text-[#2B1600]/60">
                        {plan.period}
                      </span>
                    </div>

                    {billingCycle === 'annual' && plan.savings && (
                      <p className="mt-1 text-xs font-bold text-emerald-800">
                        {plan.savings}
                      </p>
                    )}

                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-xs text-[#2B1600] border border-[#2B1600]/8">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#A76F2E]" />
                      <span className="font-medium">{plan.txFee}</span>
                    </div>
                  </div>

                  {/* Features List */}
                  <div className="mt-5">
                    <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-[#2B1600]/50 mb-2.5">
                      What's included:
                    </p>
                    <ul className="space-y-2 text-xs sm:text-sm text-[#2B1600]/85">
                      {plan.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 text-[0.625rem] font-bold">
                            ✓
                          </span>
                          <span className={feat.startsWith('Everything') ? 'font-bold text-[#2B1600]' : ''}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Bottom Neo-Brutalist CTA Button with Offset Shadow */}
                <div className="mt-8 pt-2">
                  <Link
                    to={isAuthenticated ? '/dashboard' : `/signup?plan=${plan.id.toUpperCase()}`}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-full py-3.5 px-5 text-sm font-bold transition-all duration-300 group-hover:-translate-y-0.5 group-active:translate-y-0 group-active:scale-95 cursor-pointer ${
                      isBusiness
                        ? 'bg-[#CFB37F] text-[#2B1600] shadow-[0_0.25rem_1rem_rgba(207,179,127,0.45)] group-hover:bg-[#2B1600] group-hover:text-[#CFB37F] group-hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F]'
                        : 'bg-[#2B1600] text-[#FCF9F2] shadow-[0_0.25rem_0.75rem_rgba(43,22,0,0.15)] group-hover:bg-[#CFB37F] group-hover:text-[#2B1600] group-hover:shadow-[-0.1875rem_0.1875rem_0_0_#2B1600]'
                    }`}
                  >
                    <span>{plan.ctaText}</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        {/* Bottom Trust Guarantee Strip */}
        <div className="mt-12 rounded-2xl border border-[#2B1600]/10 bg-[#FAF8F4] p-5 text-center text-xs sm:text-sm text-[#2B1600]/70 flex flex-wrap items-center justify-around gap-4">
          <div className="flex items-center gap-2">
            <span className="text-emerald-700 font-bold">✓</span>
            <span>14-day free trial on Business</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-emerald-700 font-bold">✓</span>
            <span>No credit card required to start</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-emerald-700 font-bold">✓</span>
            <span>Zero long-term contracts • Cancel anytime</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-emerald-700 font-bold">✓</span>
            <span>Instant payouts with standard UPI settlement</span>
          </div>
        </div>
      </div>
    </section>
  );
}
