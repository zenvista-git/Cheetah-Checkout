import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Lock, ShieldCheck, Zap } from 'lucide-react';
import ArchedExtrudedText from '../ArchedExtrudedText';

export default function AuthShell({ badge, title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#2B1600] flex flex-col">
      {/* Top Minimal Header */}
      <header className="w-full border-b border-[#2B1600]/8 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-3.5">
          <Link to="/" className="inline-flex items-center gap-2 transition-transform duration-200 hover:-translate-y-0.5">
            <ArchedExtrudedText
              text="CheetahCheckout"
              arch={false}
              small
              fontClass="font-script"
              className="text-[1.375rem] sm:text-[1.75rem] leading-none"
            />
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#2B1600]/12 bg-[#FAF8F4] px-4 py-2 text-xs sm:text-sm font-semibold text-[#2B1600] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#CFB37F] hover:bg-white hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 mx-auto grid w-full max-w-6xl grid-cols-1 lg:grid-cols-12 gap-8 px-4 sm:px-6 py-5 sm:py-7 items-center">
        {/* Left Luxury Editorial Panel */}
        <section className="hidden lg:flex lg:col-span-5 flex-col justify-between rounded-[2rem] bg-[#2B1600] p-7 xl:p-9 text-[#FCF9F2] shadow-[0_1.5rem_3.5rem_-1rem_rgba(43,22,0,0.28)] border border-[#CFB37F]/25 min-h-[33rem]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#CFB37F]/35 bg-[#CFB37F]/15 px-3.5 py-1 text-[0.6875rem] font-bold uppercase tracking-wider text-[#CFB37F]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {badge || 'Zero-Trust Admin Access'}
            </span>

            <h1 className="mt-6 font-arch text-4xl font-black leading-[1.06] tracking-[-0.02em] text-white">
              {title}
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#FCF9F2]/75">
              {subtitle}
            </p>
          </div>

          <div className="my-8 space-y-3.5">
            {[
              {
                icon: Zap,
                heading: '0.18s Checkout Telemetry',
                desc: 'Monitor live UPI conversions, gateway routing, and cart recoveries.',
              },
              {
                icon: Lock,
                heading: '2-Step Nodemailer OTP + Google Auth',
                desc: 'Every session is protected with 6-digit email verification.',
              },
              {
                icon: CheckCircle2,
                heading: 'Instant Shopify & Multi-PG Sync',
                desc: 'Manage RTO rules, coupons, and settlement payouts in one cockpit.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.heading}
                  className="flex items-start gap-3 rounded-2xl border border-[#CFB37F]/20 bg-white/5 p-3.5"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#CFB37F] text-[#2B1600]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#FCF9F2]">{item.heading}</p>
                    <p className="mt-0.5 text-xs text-[#FCF9F2]/65 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-white/10 pt-5 flex items-center justify-between text-xs text-[#FCF9F2]/60">
            <span>20,000+ D2C Storefronts</span>
            <span className="font-mono text-[#CFB37F] font-semibold">99.99% Uptime SLA</span>
          </div>
        </section>

        {/* Right Interactive Auth Card */}
        <section className="lg:col-span-7 flex justify-center">
          <div className="w-full max-w-lg rounded-[2rem] border border-[#2B1600]/10 bg-white p-5 sm:p-7 shadow-[0_1.25rem_3.25rem_-1rem_rgba(43,22,0,0.12)]">
            {children}
          </div>
        </section>
      </main>
    </div>
  );
}
