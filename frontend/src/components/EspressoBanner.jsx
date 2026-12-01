import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, Zap } from 'lucide-react';
import ArchedExtrudedText from './ArchedExtrudedText';
import { useAuth } from '../context/AuthContext';

export default function EspressoBanner() {
  const [mode, setMode] = useState('cheetah');
  const { isAuthenticated } = useAuth();

  return (
    <section className="relative bg-[#2B1600] px-6 py-24 sm:py-28 text-[#FCF9F2]">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-12">
        <div className="rv-up lg:col-span-7">
          <h2 className="font-arch text-4xl font-black leading-[1.04] tracking-[-0.02em] sm:text-6xl lg:text-[3.875rem]">
            Checkout speed that makes you{' '}
            <span className="mt-2 block">
              <ArchedExtrudedText
                text="unstoppable."
                arch={false}
                sweepOnView
                idleRepeatMs={5200}
                className="!justify-start"
              />
            </span>
          </h2>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#FCF9F2]/75">
            Automatically route payments across Razorpay, Cashfree, PhonePe, and Paytm so high-intent orders settle on the first attempt.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to={isAuthenticated ? '/dashboard' : '/signup'}
              className="inline-flex items-center gap-2 rounded-full bg-[#CFB37F] px-6 py-3 text-sm font-bold text-[#2B1600] shadow-[0_0.25rem_1.25rem_rgba(207,179,127,0.4)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-white hover:text-[#2B1600] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] active:translate-y-0 active:scale-95"
            >
              <Zap className="h-4 w-4 fill-current" />
              <span>Book a walkthrough</span>
            </Link>
            <a
              href="#stories"
              className="rounded-full border-2 border-[#CFB37F]/60 px-6 py-3 text-sm font-bold text-[#FCF9F2] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#CFB37F] hover:text-[#2B1600] hover:border-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#FCF9F2] active:translate-y-0 active:scale-95"
            >
              Read customer stories
            </a>
          </div>
        </div>

        {/* Interactive Flow Comparison Card (Before vs With Cheetah) */}
        <div className="rv-up lg:col-span-5" style={{ transitionDelay: '100ms' }}>
          <div className="rounded-[1.75rem] border border-[#CFB37F]/30 bg-[#1D0F00] p-6">
            <div className="grid grid-cols-2 rounded-xl bg-white/8 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMode('cheetah')}
                className={`cursor-pointer rounded-lg py-2 transition ${
                  mode === 'cheetah' ? 'bg-[#CFB37F] text-[#2B1600]' : 'text-[#FCF9F2]/70 hover:text-white'
                }`}
              >
                With Cheetah
              </button>
              <button
                type="button"
                onClick={() => setMode('legacy')}
                className={`cursor-pointer rounded-lg py-2 transition ${
                  mode === 'legacy' ? 'bg-white/20 text-white' : 'text-[#FCF9F2]/70 hover:text-white'
                }`}
              >
                Standard Form
              </button>
            </div>

            {mode === 'cheetah' ? (
              <div className="mt-6 space-y-3">
                <div className="flex items-center justify-between text-xs text-[#CFB37F]">
                  <span className="font-mono">1-Click Flow</span>
                  <span className="inline-flex items-center gap-1 font-mono font-bold">
                    <Zap className="h-3.5 w-3.5" /> ~0.18s auth
                  </span>
                </div>
                {['Instant mobile & address match', 'Auto-best coupon + UPI intent', 'Confirmed in one tap'].map((step) => (
                  <div
                    key={step}
                    className="flex items-center gap-3 rounded-xl border border-[#CFB37F]/25 bg-white/5 px-4 py-3 text-sm"
                  >
                    <Check className="h-4 w-4 shrink-0 text-[#CFB37F]" />
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                <div className="flex items-center justify-between text-xs text-[#FCF9F2]/60">
                  <span className="font-mono">4-Step Legacy Checkout</span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Clock className="h-3.5 w-3.5" /> ~52s avg
                  </span>
                </div>
                {['Create account or guest email', 'Re-type full street & PIN code', 'Manual card / OTP drop-off'].map((step) => (
                  <div
                    key={step}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-[#FCF9F2]/65"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-white/40" />
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
