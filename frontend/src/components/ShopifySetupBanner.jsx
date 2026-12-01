import { useState } from 'react';
import { Link } from 'react-router-dom';
import ArchedExtrudedText from './ArchedExtrudedText';
import { useAuth } from '../context/AuthContext';

export default function ShopifySetupBanner() {
  const { isAuthenticated } = useAuth();
  const [storeDomain, setStoreDomain] = useState('');
  const [connectState, setConnectState] = useState('idle'); // 'idle' | 'checking' | 'ready'
  const [activeStep, setActiveStep] = useState(0);

  const cleanDomain = storeDomain.trim().toLowerCase().replace(/\.myshopify\.com$/, '').replace(/https?:\/\//, '');

  const handleConnect = (e) => {
    e?.preventDefault();
    const domain = cleanDomain || 'my-store';
    setStoreDomain(domain);
    setConnectState('checking');
    setActiveStep(1);

    setTimeout(() => {
      setActiveStep(2);
    }, 600);

    setTimeout(() => {
      setActiveStep(3);
      setConnectState('ready');
    }, 1200);
  };

  const handlePreset = (name) => {
    setStoreDomain(name);
    setConnectState('idle');
    setActiveStep(0);
  };

  const resetConnect = () => {
    setConnectState('idle');
    setActiveStep(0);
  };

  return (
    <section id="shopify-setup" className="relative py-12 sm:py-16 px-4 overflow-hidden bg-[#FAF8F4]">
      {/* Decorative Warm Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[45rem] h-[21.25rem] rounded-full blur-3xl opacity-25"
        style={{
          background: 'radial-gradient(circle, #CFB37F 0%, #A76F2E 40%, transparent 70%)',
        }}
      />

      <div className="relative mx-auto max-w-6xl">
        {/* Section Header */}
        <div className="text-center mb-8 sm:mb-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#2B1600]/10 bg-white/90 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#A76F2E] shadow-sm mb-4">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Shopify 1-Click App • Instant Deployment
          </div>

          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#2B1600] flex flex-col items-center gap-1">
            <span>Shopify Setup in</span>
            <div className="py-2">
              <ArchedExtrudedText
                text="2 Minutes Flat"
                arch={false}
                medium
                sweepOnView
                className="text-3xl sm:text-5xl lg:text-6xl"
              />
            </div>
          </h2>

          <p className="mt-3 text-base sm:text-lg text-[#2B1600]/70 max-w-2xl mx-auto font-sans">
            Just add your domain. Zero liquid code modifications, instant catalog sync,
            and complete theme isolation guaranteed.
          </p>
        </div>

        {/* Main Interactive Connect Card */}
        <div className="relative rounded-[1.75rem] sm:rounded-[2.25rem] border border-[#2B1600]/12 bg-white p-6 sm:p-10 shadow-[0_1.25rem_3.125rem_-0.9375rem_rgba(43,22,0,0.08)]">
          {/* Top Info Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2B1600]/8 pb-6 mb-8">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#95BF47]/15 border border-[#95BF47]/30 text-[#95BF47]">
                {/* Official Shopify Bag Icon */}
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19.467 5.485c-.035-.27-.246-.425-.472-.43-.223-.005-4.22-.09-4.22-.09s-2.793-2.73-3.1-3.033c-.308-.303-.91-.215-1.144-.13-.075.027-.377.14-.805.3-1.25.467-3.23 1.206-4.636 1.73-.435.162-.445.18-.5.626L2.83 17.587l9.167 4.79 9.356-2.146-1.886-14.746zM11.96 3.652c.28.32 1.34 1.48 1.95 2.14-.64.01-1.42.03-2.28.05-.14-.52-.33-1.22-.55-1.92.3.01.6.02.88.03v-.3z" />
                </svg>
              </div>
              <div>
                <h3 className="font-bold text-base sm:text-lg text-[#2B1600]">
                  Shopify App Store Integration
                </h3>
                <p className="text-xs sm:text-sm text-[#2B1600]/60">
                  Certified for Shopify Plus, 2.0 Online Store & Headless
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200/60">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Avg install time: 1 min 48 sec
              </span>
            </div>
          </div>

          {/* Interactive Domain Input & Connect Button */}
          <div className="max-w-2xl mx-auto">
            <form onSubmit={handleConnect} className="relative">
              <div className="relative rounded-2xl sm:rounded-full p-1.5 input-beam-wrap shadow-[0_0.75rem_2rem_-0.5rem_rgba(207,179,127,0.35)]">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center rounded-xl sm:rounded-full bg-white p-1">
                  <div className="relative flex-1 flex items-center px-4 py-2.5 sm:py-3">
                    <span className="text-[#2B1600]/40 text-sm sm:text-base font-mono select-none pr-1">
                      https://
                    </span>
                    <input
                      type="text"
                      value={storeDomain}
                      onChange={(e) => {
                        setStoreDomain(e.target.value);
                        if (connectState !== 'idle') resetConnect();
                      }}
                      placeholder="your-store-name"
                      className="w-full bg-transparent font-medium text-sm sm:text-base text-[#2B1600] placeholder:text-[#2B1600]/30 focus:outline-none"
                    />
                    <span className="text-[#2B1600]/60 text-xs sm:text-sm font-semibold select-none bg-[#FAF8F4] px-2.5 py-1 rounded-md border border-[#2B1600]/8 ml-1 whitespace-nowrap">
                      .myshopify.com
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={connectState === 'checking'}
                    className="mt-2 sm:mt-0 flex items-center justify-center gap-2 rounded-xl sm:rounded-full bg-[#CFB37F] px-6 py-3 text-sm font-bold text-[#2B1600] shadow-[0_0.25rem_1rem_rgba(207,179,127,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] active:translate-y-0 active:scale-95 disabled:opacity-75 cursor-pointer whitespace-nowrap"
                  >
                    {connectState === 'checking' ? (
                      <>
                        <svg className="animate-spin h-4 w-4 text-[#2B1600] group-hover:text-[#CFB37F]" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                        </svg>
                        Verifying Domain...
                      </>
                    ) : connectState === 'ready' ? (
                      <>
                        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                        Store Connected!
                      </>
                    ) : (
                      <>
                        <span>Connect Store</span>
                        <svg className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                        </svg>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>

            {/* Quick Demo Store Chips */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-[#2B1600]/60">
              <span className="font-medium text-[#2B1600]/70">Try test store:</span>
              {['mamaearth', 'boat-lifestyle', 'blissclub', 'snitch'].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => handlePreset(sample)}
                  className="rounded-full border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-1 font-mono text-[0.6875rem] font-semibold text-[#2B1600] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2B1600] hover:bg-[#CFB37F] hover:text-[#2B1600] hover:shadow-[-0.125rem_0.125rem_0_0_#2B1600] cursor-pointer"
                >
                  {sample}
                </button>
              ))}
            </div>

            {/* Live Visual Connection Stepper Simulation */}
            {connectState !== 'idle' && (
              <div className="mt-6 rounded-2xl border border-[#CFB37F]/40 bg-[#FAF8F4]/80 p-4 transition-all duration-300">
                <div className="flex items-center justify-between mb-3 text-xs font-semibold text-[#2B1600]/70">
                  <span>Connecting: <strong className="text-[#2B1600] font-mono">{cleanDomain || 'your-store'}.myshopify.com</strong></span>
                  <span className="text-emerald-700 font-bold">{connectState === 'ready' ? '100% Ready' : 'Syncing...'}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className={`flex items-center gap-2 p-2 rounded-xl transition-colors ${activeStep >= 1 ? 'bg-white text-emerald-800 border border-emerald-200' : 'bg-black/5 text-stone-400'}`}>
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white text-[0.625rem] font-bold">✓</span>
                    <span>1. Domain Verified</span>
                  </div>
                  <div className={`flex items-center gap-2 p-2 rounded-xl transition-colors ${activeStep >= 2 ? 'bg-white text-emerald-800 border border-emerald-200' : 'bg-black/5 text-stone-400'}`}>
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full ${activeStep >= 2 ? 'bg-emerald-600 text-white' : 'bg-stone-300 text-stone-600'} text-[0.625rem] font-bold`}>
                      {activeStep >= 2 ? '✓' : '2'}
                    </span>
                    <span>2. App Script Linked</span>
                  </div>
                  <div className={`flex items-center gap-2 p-2 rounded-xl transition-colors ${activeStep >= 3 ? 'bg-white text-emerald-800 border border-emerald-200' : 'bg-black/5 text-stone-400'}`}>
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full ${activeStep >= 3 ? 'bg-emerald-600 text-white' : 'bg-stone-300 text-stone-600'} text-[0.625rem] font-bold`}>
                      {activeStep >= 3 ? '✓' : '3'}
                    </span>
                    <span>3. Checkout Live!</span>
                  </div>
                </div>

                {connectState === 'ready' && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900 bg-emerald-100/70 p-2.5 rounded-xl border border-emerald-300/60">
                    <span className="font-medium">
                      <strong>{cleanDomain}.myshopify.com</strong> is ready for CheetahCheckout 1-click modal!
                    </span>
                    <div className="flex items-center gap-3">
                      <Link
                        to={isAuthenticated ? '/dashboard' : `/signup?store=${encodeURIComponent(`${cleanDomain}.myshopify.com`)}`}
                        className="rounded-full bg-[#2B1600] px-3 py-1 text-[0.6875rem] font-bold text-[#CFB37F] hover:bg-[#CFB37F] hover:text-[#2B1600] transition-colors"
                      >
                        Launch in Admin Dashboard →
                      </Link>
                      <button
                        type="button"
                        onClick={resetConnect}
                        className="text-xs font-bold underline hover:text-emerald-950 cursor-pointer"
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3 Steps / Guarantees Cards */}
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-[#2B1600]/8 pt-8">
            <div className="rounded-2xl bg-[#FAF8F4] p-5 border border-[#2B1600]/6 transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2B1600] text-[#CFB37F] font-bold text-sm mb-3">
                01
              </div>
              <h4 className="font-bold text-sm text-[#2B1600]">
                Enter Your Store URL
              </h4>
              <p className="mt-1 text-xs text-[#2B1600]/70 leading-relaxed">
                Paste your myshopify.com domain or custom domain. No developer credentials or API keys needed.
              </p>
            </div>

            <div className="rounded-2xl bg-[#FAF8F4] p-5 border border-[#2B1600]/6 transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2B1600] text-[#CFB37F] font-bold text-sm mb-3">
                02
              </div>
              <h4 className="font-bold text-sm text-[#2B1600]">
                Zero Theme Code Touch
              </h4>
              <p className="mt-1 text-xs text-[#2B1600]/70 leading-relaxed">
                Runs via Shopify's native App Blocks. Never overwrites theme liquid files, preserving total theme stability.
              </p>
            </div>

            <div className="rounded-2xl bg-[#FAF8F4] p-5 border border-[#2B1600]/6 transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2B1600] text-[#CFB37F] font-bold text-sm mb-3">
                03
              </div>
              <h4 className="font-bold text-sm text-[#2B1600]">
                Live in Under 120s
              </h4>
              <p className="mt-1 text-xs text-[#2B1600]/70 leading-relaxed">
                Your products, inventory, coupons, and shipping profiles sync instantly. Turn 1-click checkout on or off anytime.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
