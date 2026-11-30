import ArchedExtrudedText from './ArchedExtrudedText';

const BRANDS = [
  'DENVER',
  'ANVESHAN',
  'BLACKBERRYS',
  'HIDESIGN',
  'FRIDO',
  'PALMONAS',
  'JOVEES HERBAL',
  'DERMA CO',
];

const KPIS = [
  { metric: '+60%', label: 'Conversion uplift', note: 'One-tap OTP login and pre-filled addresses.' },
  { metric: '70%', label: 'RTO reduction', note: 'Real-time risk scoring before COD dispatch.' },
  { metric: '+40%', label: 'Prepaid share', note: 'Smart UPI incentives and partial COD flows.' },
  { metric: '0.18s', label: 'Checkout response', note: 'Built for sub-second mobile sessions.' },
];

export default function MetricsAndBrands() {
  return (
    <section className="rounded-t-[1.75rem] sm:rounded-t-[2.25rem] lg:rounded-t-[2.5rem] bg-white pt-10 sm:pt-12 pb-10 sm:pb-12">
      <p className="px-6 text-center text-sm font-medium text-[#2B1600]/65">
        Powering high-velocity D2C checkouts across 20,000+ storefronts
      </p>

      <div className="relative mt-5 sm:mt-6 overflow-hidden">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-white to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-white to-transparent" />

        <div className="marquee-track flex w-max items-center gap-14 px-6 font-arch text-lg font-black tracking-tight text-[#2B1600]/40 sm:text-xl">
          {[...BRANDS, ...BRANDS].map((name, i) => (
            <span key={`${name}-${i}`} className="transition-colors hover:text-[#2B1600]">
              {name}
            </span>
          ))}
        </div>
      </div>

      <div className="mx-auto mt-8 sm:mt-10 grid max-w-6xl grid-cols-2 gap-4 px-6 lg:grid-cols-4">
        {KPIS.map((item) => (
          <div
            key={item.label}
            className="rounded-[1.5rem] bg-[#F3ECE0]/70 p-6 transition-all duration-200 hover:bg-[#F3ECE0] hover:-translate-y-0.5"
          >
            <div className="pb-1 text-3xl sm:text-4xl leading-none">
              <ArchedExtrudedText text={item.metric} arch={false} small />
            </div>
            <p className="mt-3 font-arch text-base font-black text-[#2B1600]">{item.label}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#2B1600]/70">{item.note}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
