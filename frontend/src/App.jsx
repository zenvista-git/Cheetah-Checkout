import { useEffect } from 'react';
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import MetricsAndBrands from './components/MetricsAndBrands';
import VelocityPillars from './components/VelocityPillars';
import EspressoBanner from './components/EspressoBanner';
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
        <div className="relative z-30 -mt-[100vh] rounded-t-[36px] sm:rounded-t-[44px] bg-white shadow-[0_-28px_72px_-14px_rgba(43,22,0,0.22)]">
          <MetricsAndBrands />
          <VelocityPillars />
          <EspressoBanner />
          <StoriesAndEcosystem />
          <Footer />
        </div>
      </main>
    </div>
  );
}
