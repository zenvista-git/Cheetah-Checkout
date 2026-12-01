import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ArchedExtrudedText from './ArchedExtrudedText';
import { useAuth } from '../context/AuthContext';

const PLATFORM_LINKS = ['1-Click Checkout', 'RTO Shield', 'AI Upsells'];
const RESOURCE_LINKS = ['Case Studies', 'Integrations', 'FAQs'];

export default function Footer() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [email, setEmail] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isAuthenticated) {
      navigate('/dashboard');
      return;
    }
    const clean = email.trim();
    navigate(clean ? `/signup?email=${encodeURIComponent(clean)}` : '/signup');
  };

  return (
    <>
      <section id="demo-cta" className="bg-[#F3ECE0] px-6 pb-16">
        <div className="mx-auto max-w-6xl rounded-[2rem] bg-[#2B1600] px-6 py-14 text-center text-[#FCF9F2] sm:px-12">
          <h2 className="font-arch text-3xl font-black leading-[1.12] tracking-[-0.02em] sm:text-5xl">
            Ready to convert at{' '}
            <span className="mt-2 block sm:mt-0 sm:inline-block">
              <ArchedExtrudedText
                text="Cheetah Speed?"
                arch={false}
                wrap
                medium
                sweepOnView
              />
            </span>
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-sm text-[#FCF9F2]/75 sm:text-base">
            Schedule a personalized walkthrough or get sandbox API keys for your store.
          </p>

          <form onSubmit={handleSubmit} className="mx-auto mt-7 flex max-w-md flex-col gap-3 sm:flex-row">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="flex-1 rounded-full border border-[#CFB37F]/40 bg-white/10 px-5 py-3 text-sm text-white placeholder-white/50 outline-none focus:border-[#CFB37F]"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-full bg-[#CFB37F] px-7 py-3 text-sm font-bold text-[#2B1600] shadow-[0_0.25rem_1rem_rgba(207,179,127,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-white hover:text-[#2B1600] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] active:translate-y-0 active:scale-95 whitespace-nowrap"
            >
              Get started
            </button>
          </form>

          <p className="mt-4 text-xs text-[#FCF9F2]/65">
            Already have an admin account?{' '}
            <Link to="/login" className="font-bold text-[#CFB37F] hover:underline">
              Sign in to Dashboard →
            </Link>
          </p>
        </div>
      </section>

      <footer className="bg-[#CFB37F] px-6 pt-16 pb-12 text-[#2B1600]">
        <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <div className="pb-1 text-2xl sm:text-[1.625rem] leading-none">
              <ArchedExtrudedText
                text="CheetahCheckout"
                arch={false}
                small
                fontClass="font-script"
                className="!justify-start"
              />
            </div>
            <p className="mt-2 text-sm text-[#2B1600]/80">
              Sub-second 1-click checkout engineered for D2C brands and enterprise commerce.
            </p>
          </div>

          <div>
            <p className="font-arch text-base font-black">Platform</p>
            <ul className="mt-3 space-y-2 text-sm">
              {PLATFORM_LINKS.map((label) => (
                <li key={label}>
                  <a
                    href="#pillars"
                    data-text={label}
                    className="no-jitter-link font-medium hover:font-bold hover:underline"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-arch text-base font-black">Resources</p>
            <ul className="mt-3 space-y-2 text-sm">
              {RESOURCE_LINKS.map((label) => (
                <li key={label}>
                  <a
                    href="#stories"
                    data-text={label}
                    className="no-jitter-link font-medium hover:font-bold hover:underline"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-arch text-base font-black">Contact</p>
            <p className="mt-3 text-sm font-medium">hello@cheetahcheckout.com</p>
          </div>
        </div>

        <div className="mx-auto mt-14 max-w-6xl overflow-hidden border-t border-[#2B1600]/15 pt-8 text-center">
          <div className="pb-4 text-4xl sm:text-6xl lg:text-7xl leading-none">
            <ArchedExtrudedText
              text="CheetahCheckout"
              arch={false}
              wrap
              fontClass="font-script"
              sweepOnView
            />
          </div>
          <p className="mt-4 text-xs font-medium text-[#2B1600]/75">
            &copy; 2026 CheetahCheckout. All rights reserved.
          </p>
        </div>
      </footer>
    </>
  );
}
