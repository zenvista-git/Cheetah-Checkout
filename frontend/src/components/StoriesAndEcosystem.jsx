import { Link } from 'react-router-dom';
import ArchedExtrudedText from './ArchedExtrudedText';
import { useAuth } from '../context/AuthContext';

const STORIES = [
  {
    sector: 'Beauty & D2C',
    stat: '+120%',
    title: 'Conversion Growth',
    desc: 'Replaced 4-step legacy checkout with 1-tap UPI & saved shopper addresses.',
  },
  {
    sector: 'Apparel & Luxury',
    stat: '-41%',
    title: 'Lower RTO Rates',
    desc: 'Identified high-risk COD pin codes and routed risky orders to Partial COD.',
  },
  {
    sector: 'Daily Wellness',
    stat: '+65%',
    title: 'Prepaid Order Share',
    desc: 'Instant UPI discount nudges moved repeat buyers away from Cash on Delivery.',
  },
  {
    sector: 'Consumer Tech',
    stat: '+28%',
    title: 'Higher Cart AOV',
    desc: 'In-checkout AI product bundles lifted average basket value cleanly.',
  },
];

const INTEGRATIONS = [
  'Shopify',
  'WooCommerce',
  'Razorpay',
  'Cashfree',
  'PhonePe',
  'Paytm',
  'Meta Pixel',
  'Google Analytics',
];

const FAQS = [
  {
    q: 'Is CheetahCheckout a payment gateway?',
    a: 'No—CheetahCheckout is a high-speed 1-click checkout experience layer that connects directly to your existing gateways (Razorpay, Cashfree, PhonePe, Paytm, Stripe) with zero lock-in.',
  },
  {
    q: 'How does CheetahCheckout reduce COD RTO?',
    a: 'Our risk engine evaluates historical shopper behavior, pin-code return patterns, and phone trust signals in real time—automatically disabling COD or triggering a partial prepaid token for high-risk carts.',
  },
  {
    q: 'How fast can our organization integrate?',
    a: 'Shopify brands go live in under 10 minutes with zero code. Custom React and mobile storefronts plug in via our lightweight JS and WebView SDK.',
  },
];

export default function StoriesAndEcosystem() {
  const { isAuthenticated } = useAuth();
  const ctaRoute = isAuthenticated ? '/dashboard' : '/signup';

  return (
    <>
      {/* Customer Case Studies */}
      <section
        id="stories"
        className="relative bg-white px-6 py-24 sm:py-28"
      >
        <div className="mx-auto max-w-6xl">
          <div className="rv-up flex flex-wrap items-end justify-between gap-4">
            <h2 className="pb-2 text-4xl leading-[1.05] sm:text-6xl">
              <ArchedExtrudedText
                text="Stories of success."
                arch={false}
                wrap
                align="left"
                medium
                sweepOnView
              />
            </h2>
            <span className="text-sm font-medium text-[#2B1600]/65">
              Measured results across live D2C checkouts
            </span>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STORIES.map((story, i) => (
              <Link
                key={story.title}
                to={ctaRoute}
                className="rv-up group block rounded-[1.625rem] bg-[#CFB37F] p-[0.09375rem]"
                style={{ transitionDelay: `${i * 70}ms` }}
              >
                <div className="h-full rounded-[1.53125rem] bg-[#F3ECE0] p-6 transition-all duration-200 ease-out group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:bg-[#FAF8F4] group-active:translate-x-0 group-active:translate-y-0 group-active:bg-[#CFB37F]/45">
                  <span className="text-xs font-semibold text-[#A76F2E]">{story.sector}</span>
                  <div className="mt-4 text-3xl sm:text-4xl leading-none">
                    <ArchedExtrudedText text={story.stat} arch={false} small />
                  </div>
                  <h3 className="mt-3 font-arch text-xl font-black text-[#2B1600]">
                    {story.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#2B1600]/70">{story.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Integrations & FAQ */}
      <section
        id="ecosystem"
        className="relative bg-[#F3ECE0] px-6 py-20 sm:py-24"
      >
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <h2 className="pb-2 text-3xl leading-[1.12] sm:text-4xl">
              <ArchedExtrudedText
                text="Connects natively with your store & payment stack."
                arch={false}
                wrap
                medium
                sweepOnView
              />
            </h2>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            {INTEGRATIONS.map((name) => (
              <span
                key={name}
                className="rounded-xl border border-[#2B1600]/10 bg-white px-5 py-3 text-sm font-semibold text-[#2B1600] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
              >
                {name}
              </span>
            ))}
          </div>

          <div id="faq" className="mx-auto mt-16 max-w-3xl space-y-3">
            {FAQS.map((item) => (
              <details
                key={item.q}
                className="group rounded-2xl border border-[#2B1600]/10 bg-white p-5"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between font-arch text-lg font-bold text-[#2B1600]">
                  <span>{item.q}</span>
                  <span className="font-mono text-xl text-[#A76F2E] transition-transform duration-200 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[#2B1600]/75">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
