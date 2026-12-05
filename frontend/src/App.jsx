import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import MetricsAndBrands from './components/MetricsAndBrands';
import VelocityPillars from './components/VelocityPillars';
import ShopifySetupBanner from './components/ShopifySetupBanner';
import EspressoBanner from './components/EspressoBanner';
import PricingSection from './components/PricingSection';
import StoriesAndEcosystem from './components/StoriesAndEcosystem';
import Footer from './components/Footer';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import AcceptInvitePage from './pages/AcceptInvitePage';
import DashboardPage from './pages/DashboardPage';
import StorefrontCheckoutPage from './pages/StorefrontCheckoutPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function LandingPage() {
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

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ForgotPasswordPage />} />
          <Route path="/accept-invite" element={<AcceptInvitePage />} />
          <Route path="/checkout" element={<StorefrontCheckoutPage />} />
          <Route path="/checkout/:shop" element={<StorefrontCheckoutPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/dashboard/orders" element={<DashboardPage />} />
          <Route path="/dashboard/orders/:orderId" element={<DashboardPage />} />
          <Route path="/dashboard/abandoned" element={<DashboardPage />} />
          <Route path="/dashboard/abandoned/:checkoutId" element={<DashboardPage />} />
          <Route path="/dashboard/shipping" element={<DashboardPage />} />
          <Route path="/dashboard/shipping/profile/:profileId" element={<DashboardPage />} />
          <Route path="/dashboard/coupons" element={<DashboardPage />} />
          <Route path="/dashboard/payment-offers" element={<DashboardPage />} />
          <Route path="/dashboard/upsell" element={<DashboardPage />} />
          <Route path="/dashboard/upsell/products" element={<DashboardPage />} />
          <Route path="/dashboard/upsell/collection" element={<DashboardPage />} />
          <Route path="/dashboard/customization" element={<DashboardPage />} />
          <Route path="/dashboard/customization/:customTab" element={<DashboardPage />} />
          <Route path="/dashboard/rto-suite" element={<DashboardPage />} />
          <Route path="/dashboard/settings" element={<DashboardPage />} />
          <Route path="/dashboard/settings/:settingsTab" element={<DashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
