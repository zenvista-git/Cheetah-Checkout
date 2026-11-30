import { useEffect } from 'react';
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import MetricsAndBrands from './components/MetricsAndBrands';
import VelocityPillars from './components/VelocityPillars';
import ShopifySetupBanner from './components/ShopifySetupBanner';
import EspressoBanner from './components/EspressoBanner';
import PricingSection from './components/PricingSection';
import StoriesAndEcosystem from './components/StoriesAndEcosystem';
import Footer from './components/Footer';

export default function App() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    document.querySelectorAll('.rv-up').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#2B1600]">
      <Navbar />
      <main>
        <HeroSection />
        {/* Curtain-book stacking sheet: rises smoothly over the pinned Hero section */}
        <div className="relative z-30 -mt-[100vh] rounded-t-[1.75rem] sm:rounded-t-[2.25rem] lg:rounded-t-[2.5rem] overflow-hidden bg-white shadow-[0_-1.25rem_3.5rem_-0.75rem_rgba(43,22,0,0.16)] border-t border-[#2B1600]/6">
          <MetricsAndBrands />
          <VelocityPillars />
          <ShopifySetupBanner />
          <EspressoBanner />
          <PricingSection />
          <StoriesAndEcosystem />
          <Footer />
        </div>
      </main>
    </div>
  );
}
