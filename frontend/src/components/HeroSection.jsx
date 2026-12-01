import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ArchedExtrudedText from './ArchedExtrudedText';
import phoneHeroImg from '../assets/hero/phone-hero.png';
import orbitAnalytics from '../assets/hero/orbit-01-analytics.png';
import orbitPayments from '../assets/hero/orbit-02-payments.png';
import orbitConversions from '../assets/hero/orbit-03-conversions.png';
import orbitNetwork from '../assets/hero/orbit-04-network.png';
import orbitBrand from '../assets/hero/orbit-05-brand.png';
import orbitUpsells from '../assets/hero/orbit-06-upsells.png';
import orbitTrust from '../assets/hero/orbit-07-trust.png';
import orbitRto from '../assets/hero/orbit-08-rto.png';

const ORBIT_IMAGES = [
  { src: orbitAnalytics, alt: 'Analytics That Tracks Growth' },
  { src: orbitPayments, alt: 'Fewer Failed Payments' },
  { src: orbitConversions, alt: 'More Orders With Same Ad Spends' },
  { src: orbitNetwork, alt: '200M+ Shopper Network' },
  { src: orbitBrand, alt: 'Use Colours That Match Brand Vibe' },
  { src: orbitUpsells, alt: 'Upsells That Increase Cart Value' },
  { src: orbitTrust, alt: 'Secure and Seamless Buying' },
  { src: orbitRto, alt: 'Cut RTO Before You Ship' },
];

export default function HeroSection() {
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const curtainDimRef = useRef(null);
  const copyRef = useRef(null);
  const phoneRef = useRef(null);
  const phoneAspectRef = useRef(1448 / 1086);
  const orbitRefs = useRef([]);
  const pausedRef = useRef(false);
  const orbitOpacityRef = useRef(0);
  const angleOffsetRef = useRef(Math.PI / 8);

  const [mobile, setMobile] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const updateScrollState = () => {
      const track = trackRef.current;
      const stage = stageRef.current;
      const curtainDim = curtainDimRef.current;
      const copy = copyRef.current;
      const phone = phoneRef.current;
      if (!track || !copy || !phone) return;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isMobile = vw < 640;

      const phoneBaseW = isMobile ? 280 : 400;
      const phoneBaseH = phoneBaseW * phoneAspectRef.current;

      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(1, track.offsetHeight - vh);
      const raw = Math.max(0, Math.min(1, -rect.top / scrollable));

      // Phase 1 (0 -> 0.28): Hero copy fades out & phone centers for 3D orbit
      const motion = Math.min(1, raw / 0.28);
      const copyOpacity = Math.max(0, 1 - motion * 1.85);

      copy.style.opacity = copyOpacity.toFixed(3);
      copy.style.transform = `translateY(${(-motion * 44).toFixed(1)}px)`;
      copy.style.pointerEvents = copyOpacity < 0.08 ? 'none' : 'auto';

      const copyBottom = copy.offsetTop + copy.offsetHeight;
      const startScale = isMobile ? 0.98 : 1.04;
      const maxOrbitPhoneH = isMobile ? vh * 0.48 : Math.min(520, vh * 0.62);
      const endScale = Math.min(0.96, maxOrbitPhoneH / phoneBaseH);
      const scale = startScale + (endScale - startScale) * motion;

      const minStartTop = Math.max(isMobile ? 336 : 388, copyBottom + 10);
      const startTop = Math.min(vh * 0.52, minStartTop);
      const endTop = Math.max(isMobile ? 88 : 92, (vh - 20 - phoneBaseH * endScale) / 2);
      const currentTop = startTop + (endTop - startTop) * motion;

      phone.style.top = `${currentTop.toFixed(1)}px`;
      phone.style.transform = `translate(-50%, 0) scale(${scale.toFixed(3)})`;

      const orbitOpacity = Math.max(0, Math.min(1, (raw - 0.18) / 0.12));
      orbitOpacityRef.current = orbitOpacity;

      orbitRefs.current.forEach((node) => {
        if (!node) return;
        node.style.opacity = orbitOpacity.toFixed(3);
        node.style.pointerEvents = orbitOpacity > 0.35 ? 'auto' : 'none';
      });

      // Phase 2 (0.46 -> 1.0): Curtain / book-page recession as next section glides over Hero
      const curtainProgress = Math.max(0, Math.min(1, (raw - 0.46) / 0.54));
      if (stage) {
        const stageScale = 1 - curtainProgress * 0.08;
        const stageShiftY = curtainProgress * 26;
        stage.style.transform = `scale(${stageScale.toFixed(4)}) translateY(${stageShiftY.toFixed(1)}px)`;
      }
      if (curtainDim) {
        curtainDim.style.opacity = (curtainProgress * 0.52).toFixed(3);
      }
    };

    let rafId = 0;
    let lastTs = performance.now();

    const tickOrbit = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (!pausedRef.current && orbitOpacityRef.current > 0.02) {
        angleOffsetRef.current += dt * 0.3;
      }

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isMobile = vw < 640;

      const rx = isMobile
        ? Math.max(92, vw * 0.5 - 58)
        : Math.min(490, Math.max(250, vw * 0.5 - 108));
      const ry = isMobile
        ? Math.min(132, vh * 0.16)
        : Math.min(168, Math.max(122, vh * 0.2));
      const baseScale = isMobile ? 0.92 : 0.94;

      orbitRefs.current.forEach((node, idx) => {
        if (!node) return;
        const angle = angleOffsetRef.current + (idx / ORBIT_IMAGES.length) * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const x = cos * rx;
        const y = sin * ry;
        const rotY = -cos * (isMobile ? 16 : 20);
        const depthScale = baseScale * (0.78 + ((sin + 1) / 2) * 0.22);
        const zIndex =
          sin >= 0
            ? Math.round(22 + sin * 16)
            : Math.round(4 + (sin + 1) * 14);

        node.style.zIndex = String(zIndex);
        node.style.transform = `translate(-50%, -50%) translate3d(${(x / 16).toFixed(3)}rem, ${(y / 16).toFixed(3)}rem, 0rem) rotateY(${rotY.toFixed(1)}deg) scale(${depthScale.toFixed(3)})`;
      });

      rafId = requestAnimationFrame(tickOrbit);
    };

    window.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);
    updateScrollState();
    rafId = requestAnimationFrame(tickOrbit);

    return () => {
      window.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
      cancelAnimationFrame(rafId);
    };
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mobile.length >= 10) {
      setNotice(`Demo ready for +91-${mobile}. Explore the 3D flow below.`);
    }
    const targetY = Math.round(window.innerHeight * 0.72);
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  return (
    <div ref={trackRef} id="hero-scroll-track" className="relative z-10 h-[285vh]">
      <section
        id="overview"
        className="sticky top-0 h-screen w-full overflow-hidden bg-gradient-to-b from-white via-[#FAF7F1] to-[#F5EFE4]"
      >
        {/* Warm book-page shadow overlay as next section slides up over Hero */}
        <div
          ref={curtainDimRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-40 bg-[#2B1600] opacity-0 will-change-[opacity]"
        />

        <div ref={stageRef} className="relative h-full w-full origin-center will-change-transform">
          {/* Soft studio radial bloom behind the centerpiece phone */}
          <div
            className="pointer-events-none absolute left-1/2 top-[55%] h-[35rem] w-[51.25rem] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70 blur-[6.875rem]"
            style={{
              background:
                'radial-gradient(circle, rgba(207,179,127,0.34) 0%, rgba(167,111,46,0.12) 48%, transparent 75%)',
            }}
          />

          {/* Clean subtle bottom edge blend */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-20 bg-gradient-to-t from-[#F5EFE4] via-[#F5EFE4]/70 to-transparent" />

          {/* TOP HERO COPY */}
          <div
            ref={copyRef}
            className="relative z-20 mx-auto max-w-5xl px-4 pt-20 text-center sm:pt-24 will-change-transform"
          >
            <h1 className="pb-10 sm:pb-11 text-[1.5rem] sm:text-[3rem] lg:text-[3.875rem] leading-[1.05]">
              <ArchedExtrudedText
                text="Sell at Cheetah Speed"
                introOnMount
                repeatCount={2}
                idleRepeatMs={4200}
              />
            </h1>

            <p
              className="hero-bubble-in mx-auto mt-2 max-w-[33.75rem] text-sm font-medium leading-[1.35] text-[#2B1600]/80 sm:text-lg"
              style={{ animationDelay: '580ms' }}
            >
              Increase prepaid orders by <strong className="font-bold text-[#2B1600]">40%</strong>, cut RTO by{' '}
              <strong className="font-bold text-[#2B1600]">70%</strong>, and lift conversions by{' '}
              <strong className="font-bold text-[#2B1600]">60%</strong>.
            </p>

            {/* Clean CSS Conic Border Input Pill */}
            <form
              onSubmit={handleSubmit}
              className="hero-bubble-in mx-auto mt-5 max-w-md"
              style={{ animationDelay: '700ms' }}
            >
              <div className="input-beam-wrap rounded-full p-[0.09375rem] shadow-[0_0.875rem_2.125rem_-0.625rem_rgba(43,22,0,0.14)]">
                <div className="flex items-center gap-2 rounded-full bg-white py-1.5 pl-4 pr-1.5">
                  <span className="font-mono text-sm font-semibold text-[#A76F2E]">+91</span>
                  <input
                    id="hero-mobile-input"
                    type="tel"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter your mobile number"
                    className="w-full bg-transparent py-1.5 text-sm font-medium text-[#2B1600] placeholder-[#2B1600]/40 outline-none"
                  />
                  <button
                    type="submit"
                    className="shrink-0 cursor-pointer rounded-full bg-[#CFB37F] px-5.5 py-2.5 text-xs font-bold text-[#2B1600] shadow-[0_0.25rem_0.875rem_rgba(207,179,127,0.4)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] active:translate-y-0 active:scale-95"
                  >
                    Continue
                  </button>
                </div>
              </div>

              {notice ? (
                <p className="mt-2 text-xs font-semibold text-[#A76F2E]">
                  {notice}{' '}
                  {mobile.length >= 10 && (
                    <Link
                      to={`/signup?phone=${encodeURIComponent(`+91${mobile}`)}`}
                      className="underline font-bold text-[#2B1600] hover:text-[#A76F2E]"
                    >
                      Get started →
                    </Link>
                  )}
                </p>
              ) : (
                <p
                  className="hero-bubble-in mt-2 text-[0.6875rem] sm:text-xs text-[#2B1600]/50"
                  style={{ animationDelay: '780ms' }}
                >
                  By continuing you agree to our Terms &amp; Conditions and Privacy Policy.
                </p>
              )}
            </form>
          </div>

          {/* 3D ORBIT STAGE + SCALING USER SMARTPHONE ASSET */}
          <div className="pointer-events-none absolute inset-0" style={{ perspective: '81.25rem' }}>
            <div
              ref={phoneRef}
              className="pointer-events-auto absolute left-1/2 w-[17.5rem] sm:w-[25rem] origin-top will-change-transform"
              style={{ zIndex: 20, top: '46vh', transform: 'translate(-50%, 0) scale(1.04)' }}
            >
              <div className="hero-bubble-in" style={{ animationDelay: '840ms' }}>
                <img
                  src={phoneHeroImg}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth && img.naturalHeight) {
                      phoneAspectRef.current = img.naturalHeight / img.naturalWidth;
                      window.dispatchEvent(new Event('resize'));
                    }
                  }}
                  alt="CheetahCheckout 1-Click Smartphone Experience"
                  className="block h-auto w-full select-none drop-shadow-[0_1.75rem_3.25rem_rgba(43,22,0,0.20)]"
                  draggable="false"
                />
              </div>
            </div>

            {ORBIT_IMAGES.map((card, idx) => (
              <div
                key={card.alt}
                ref={(el) => {
                  orbitRefs.current[idx] = el;
                }}
                onMouseEnter={() => {
                  pausedRef.current = true;
                }}
                onMouseLeave={() => {
                  pausedRef.current = false;
                }}
                className="group pointer-events-none absolute left-1/2 top-[55%] sm:top-[56%] w-[6.5rem] sm:w-[9.625rem] opacity-0 transition-opacity duration-300 will-change-transform"
              >
                <img
                  src={card.src}
                  alt={card.alt}
                  className="block h-auto w-full rounded-[0.75rem] sm:rounded-[0.9375rem] select-none shadow-[0_1.25rem_2.625rem_-0.75rem_rgba(43,22,0,0.22)] transition-transform duration-300 group-hover:scale-105"
                  draggable="false"
                />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
