import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, LayoutDashboard } from 'lucide-react';
import ArchedExtrudedText from './ArchedExtrudedText';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const [isFloating, setIsFloating] = useState(false);
  const { isAuthenticated } = useAuth();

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
        {/* Top-Left Bold 3D Cursive Brand Wordmark with Bubble Effect */}
        <a
          href="#overview"
          className={`group inline-flex items-center rounded-2xl px-3 pt-1.5 pb-2.5 transition-all duration-200 hover:-translate-y-0.5 ${
            isFloating
              ? 'border border-[#2B1600]/10 bg-white/85 backdrop-blur-xl shadow-[0_0.5rem_1.5rem_-0.5rem_rgba(43,22,0,0.1)]'
              : ''
          }`}
        >
          <ArchedExtrudedText
            text="CheetahCheckout"
            arch={false}
            small
            fontClass="font-script"
            introOnMount
            sweepOnView
            idleRepeatMs={8000}
            className="text-[1.375rem] sm:text-[1.8125rem] leading-none"
          />
        </a>

        {/* Right Floating Frosted Pill Bar (Optimizely Layout) */}
        <div
          className={`flex items-center gap-1 rounded-2xl border p-1.5 backdrop-blur-xl transition-all duration-300 ${
            isFloating
              ? 'border-[#2B1600]/12 bg-white/90 shadow-[0_0.625rem_1.875rem_-0.5rem_rgba(43,22,0,0.12)]'
              : 'border-[#2B1600]/8 bg-white/75 shadow-[0_0.375rem_1.5rem_-0.5rem_rgba(43,22,0,0.08)]'
          }`}
        >
          <nav className="hidden items-center gap-0.5 text-sm font-medium text-[#2B1600] md:flex">
            <a
              href="#overview"
              className="rounded-xl px-3 py-2 transition-colors hover:bg-white"
            >
              Checkout
            </a>
            <a
              href="#shopify-setup"
              className="rounded-xl px-3 py-2 transition-colors hover:bg-white"
            >
              Shopify 2-Min
            </a>
            <a
              href="#pillars"
              className="rounded-xl px-3 py-2 transition-colors hover:bg-white"
            >
              Platform
            </a>
            <a
              href="#pricing"
              className="rounded-xl px-3 py-2 transition-colors hover:bg-white"
            >
              Pricing
            </a>
            <a
              href="#stories"
              className="rounded-xl px-3 py-2 transition-colors hover:bg-white"
            >
              Customers
            </a>
            <a
              href="#ecosystem"
              className="rounded-xl px-3 py-2 transition-colors hover:bg-white"
            >
              Integrations
            </a>
          </nav>

          <div className="flex items-center gap-1.5 pl-1">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#CFB37F] px-4 py-2 text-xs sm:text-sm font-bold text-[#2B1600] shadow-[0_0.25rem_1rem_-0.25rem_rgba(207,179,127,0.5)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] active:translate-y-0 active:scale-95 whitespace-nowrap"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>Dashboard</span>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#2B1600]/12 bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-[#2B1600] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#2B1600] hover:bg-[#FAF8F4] hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F] active:translate-y-0 active:scale-95 whitespace-nowrap"
                >
                  <span>Admin Login</span>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#2B1600] text-[#CFB37F]">
                    <ArrowUpRight className="h-3 w-3" />
                  </span>
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#CFB37F] px-4 py-2 text-xs sm:text-sm font-bold text-[#2B1600] shadow-[0_0.25rem_1rem_-0.25rem_rgba(207,179,127,0.5)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F,0_0.5rem_1.5rem_-0.25rem_rgba(43,22,0,0.3)] active:translate-y-0 active:scale-95 whitespace-nowrap"
                >
                  <span>Get started</span>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#2B1600] text-[#CFB37F]">
                    <ArrowUpRight className="h-3 w-3" />
                  </span>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
    </div>
  );
}
