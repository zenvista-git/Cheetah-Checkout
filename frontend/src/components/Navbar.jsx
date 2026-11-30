import { useEffect, useState } from 'react';
import ArchedExtrudedText from './ArchedExtrudedText';

export default function Navbar() {
  const [isFloating, setIsFloating] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsFloating(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      className={`fixed top-0 left-0 right-0 z-50 px-4 transition-all duration-300 ${
        isFloating
          ? 'bg-gradient-to-b from-white/95 via-white/80 to-transparent pb-3'
          : ''
      }`}
    >
      <header
        className={`mx-auto flex max-w-6xl items-center justify-between transition-all duration-300 ${
          isFloating ? 'pt-2.5' : 'pt-4'
        }`}
      >
        {/* Top-Left Optimizely-style 3D Extruded Wordmark */}
        <a
          href="#overview"
          className={`group inline-flex items-baseline gap-2 rounded-2xl px-3.5 pt-1.5 pb-2.5 transition-all duration-200 hover:-translate-y-0.5 ${
            isFloating
              ? 'border border-[#2B1600]/10 bg-white/85 backdrop-blur-xl shadow-[0_8px_24px_-8px_rgba(43,22,0,0.1)]'
              : ''
          }`}
        >
          <ArchedExtrudedText
            text="Cheetah"
            arch={false}
            small
            className="text-[26px] sm:text-[30px] leading-none"
          />
          <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[#A76F2E]">
            Checkout
          </span>
        </a>

        {/* Right Floating Frosted Pill Bar (Optimizely Layout) */}
        <div
          className={`flex items-center gap-1 rounded-2xl border p-1.5 backdrop-blur-xl transition-all duration-300 ${
            isFloating
              ? 'border-[#2B1600]/12 bg-white/90 shadow-[0_10px_30px_-8px_rgba(43,22,0,0.12)]'
              : 'border-[#2B1600]/8 bg-white/75 shadow-[0_6px_24px_-8px_rgba(43,22,0,0.08)]'
          }`}
        >
          <nav className="hidden items-center gap-0.5 text-sm font-medium text-[#2B1600] md:flex">
            <a
              href="#overview"
              className="rounded-xl px-3.5 py-2 transition-colors hover:bg-white"
            >
              Checkout
            </a>
            <a
              href="#pillars"
              className="rounded-xl px-3.5 py-2 transition-colors hover:bg-white"
            >
              Platform
            </a>
            <a
              href="#stories"
              className="rounded-xl px-3.5 py-2 transition-colors hover:bg-white"
            >
              Customers
            </a>
            <a
              href="#ecosystem"
              className="rounded-xl px-3.5 py-2 transition-colors hover:bg-white"
            >
              Integrations
            </a>
          </nav>

          <a
            href="#demo-cta"
            className="rounded-xl bg-[#CFB37F] px-4 py-2 text-sm font-bold text-[#2B1600] transition-all duration-200 hover:translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#DFC491] hover:shadow-[-2px_2px_0_0_#2B1600] active:translate-x-0 active:translate-y-0"
          >
            Get started
          </a>
        </div>
      </header>
    </div>
  );
}
