import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import AuthShell from '../components/auth/AuthShell';
import GoogleAuthButton from '../components/auth/GoogleAuthButton';
import OtpPinInput from '../components/auth/OtpPinInput';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

const PLANS = [
  { id: 'STARTER', label: 'Starter / Free', price: '₹0/mo' },
  { id: 'BUSINESS', label: 'Business Pro', price: '₹1,599/mo' },
  { id: 'ENTERPRISE', label: 'Enterprise', price: 'Custom' },
];

export default function SignupPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, login } = useAuth();

  // 'form' | '2fa'
  const [step, setStep] = useState('form');

  const [name, setName] = useState('');
  const [email, setEmail] = useState(() => searchParams.get('email') || '');
  const [phone, setPhone] = useState(() => searchParams.get('phone') || '');
  const [storeDomain, setStoreDomain] = useState(() => searchParams.get('store') || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(() => {
    const p = (searchParams.get('plan') || 'BUSINESS').toUpperCase();
    return ['STARTER', 'BUSINESS', 'ENTERPRISE'].includes(p) ? p : 'BUSINESS';
  });

  const [tempToken, setTempToken] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [countdown, setCountdown] = useState(600);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (step !== '2fa' || countdown <= 0) return;
    const t = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [step, countdown]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await apiRequest('/api/auth/signup', {
        method: 'POST',
        body: {
          name,
          email,
          phone,
          password,
          storeDomain,
          plan: selectedPlan,
          billingCycle: 'ANNUAL',
        },
      });

      if (data.require2FA) {
        setTempToken(data.tempToken);
        setMaskedEmail(data.maskedEmail || email);
        setCountdown((data.expiresInMinutes || 10) * 60);
        setResendCooldown(30);
        setOtpDigits(['', '', '', '', '', '']);
        setSuccess(data.message);
        setStep('2fa');
      }
    } catch (err) {
      setError(err.message || 'Could not create account.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const otp = otpDigits.join('');
    if (otp.length !== 6) {
      setError('Please enter the full 6-digit verification code.');
      return;
    }

    setError('');
    setSuccess('');
    setIsLoading(true);

    try {
      const data = await apiRequest('/api/auth/verify-otp', {
        method: 'POST',
        body: { tempToken, otp },
      });

      if (data.success && data.user) {
        login(data.user, data.token);
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Invalid OTP code.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || !tempToken) return;
    setError('');
    setSuccess('');
    setIsLoading(true);

    try {
      const data = await apiRequest('/api/auth/resend-otp', {
        method: 'POST',
        body: { tempToken },
      });
      setResendCooldown(30);
      setCountdown(600);
      setSuccess(data.message || 'Fresh verification code sent.');
    } catch (err) {
      setError(err.message || 'Failed to resend OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      badge="Launch in 2 Minutes"
      title="Create your CheetahCheckout Admin Account."
      subtitle="Set up 1-click UPI checkout, AI RTO defense, and live storefront analytics. Protected by 2-step Nodemailer OTP and Google verification."
    >
      {/* Tabs */}
      <div className="mb-4 grid grid-cols-2 rounded-full border border-[#2B1600]/10 bg-[#FAF8F4] p-1">
        <Link
          to="/login"
          className="rounded-full py-2 text-center text-xs sm:text-sm font-bold text-[#2B1600]/70 transition-colors hover:text-[#2B1600]"
        >
          Admin Sign In
        </Link>
        <span className="rounded-full bg-[#2B1600] py-2 text-center text-xs sm:text-sm font-bold text-[#CFB37F] shadow-sm">
          Create Account
        </span>
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      {step === 'form' ? (
        <>
          <div className="mb-3.5">
            <h2 className="font-arch text-2xl font-black text-[#2B1600]">
              Get Started Free
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#2B1600]/65">
              Sign up with your details + 2-step email OTP or Google verification.
            </p>
          </div>

          <GoogleAuthButton
            mode="signup"
            plan={selectedPlan}
            phone={phone}
            storeDomain={storeDomain}
            onError={(msg) => setError(msg)}
            onSuccess={(msg) => setSuccess(msg)}
          />

          <div className="my-3.5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#2B1600]/10" />
            <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-[#2B1600]/45">
              or register with email &amp; 2FA
            </span>
            <div className="h-px flex-1 bg-[#2B1600]/10" />
          </div>

          <form onSubmit={handleSignupSubmit} className="space-y-3">
            {/* Plan Pill Selector */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/75">
                Selected Plan
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PLANS.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlan(plan.id)}
                    className={`cursor-pointer rounded-xl border p-2 text-left transition-all ${
                      selectedPlan === plan.id
                        ? 'border-[#2B1600] bg-[#FAF8F4] ring-1 ring-[#CFB37F]'
                        : 'border-[#2B1600]/12 bg-white hover:border-[#CFB37F]'
                    }`}
                  >
                    <p className="text-[0.6875rem] font-extrabold text-[#2B1600] truncate">
                      {plan.label}
                    </p>
                    <p className="font-mono text-[0.6875rem] font-semibold text-[#A76F2E]">
                      {plan.price}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/75">
                  Full Name
                </label>
                <div className="flex items-center gap-2 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2.5 focus-within:border-[#CFB37F] focus-within:bg-white">
                  <User className="h-4 w-4 shrink-0 text-[#A76F2E]" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Mehta"
                    className="w-full bg-transparent text-sm text-[#2B1600] placeholder-[#2B1600]/35 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/75">
                  Phone Number
                </label>
                <div className="flex items-center gap-2 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3 py-2.5 focus-within:border-[#CFB37F] focus-within:bg-white">
                  <Phone className="h-4 w-4 shrink-0 text-[#A76F2E]" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98110 12345"
                    className="w-full bg-transparent text-sm text-[#2B1600] placeholder-[#2B1600]/35 outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/75">
                Work Email Address
              </label>
              <div className="flex items-center gap-2.5 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3.5 py-2.5 focus-within:border-[#CFB37F] focus-within:bg-white">
                <Mail className="h-4 w-4 shrink-0 text-[#A76F2E]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="founder@yourstore.com"
                  className="w-full bg-transparent text-sm text-[#2B1600] placeholder-[#2B1600]/35 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/75">
                Shopify / Store Domain <span className="font-normal text-[#2B1600]/45">(Optional)</span>
              </label>
              <div className="flex items-center gap-2.5 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3.5 py-2.5 focus-within:border-[#CFB37F] focus-within:bg-white">
                <Globe className="h-4 w-4 shrink-0 text-[#A76F2E]" />
                <input
                  type="text"
                  value={storeDomain}
                  onChange={(e) => setStoreDomain(e.target.value)}
                  placeholder="your-store.myshopify.com"
                  className="w-full bg-transparent text-sm text-[#2B1600] placeholder-[#2B1600]/35 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/75">
                Password
              </label>
              <div className="flex items-center gap-2.5 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3.5 py-2.5 focus-within:border-[#CFB37F] focus-within:bg-white">
                <Lock className="h-4 w-4 shrink-0 text-[#A76F2E]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full bg-transparent text-sm text-[#2B1600] placeholder-[#2B1600]/35 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="cursor-pointer text-[#2B1600]/50 hover:text-[#2B1600]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#CFB37F] px-6 py-3.5 text-sm font-bold text-[#2B1600] shadow-[0_0.25rem_1rem_rgba(207,179,127,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] active:translate-y-0 active:scale-95 disabled:opacity-70"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Sending 2-Step Verification OTP...</span>
                </>
              ) : (
                <>
                  <span>Create Account &amp; Verify Email</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-xs sm:text-sm text-[#2B1600]/70">
            Already have an admin account?{' '}
            <Link to="/login" className="font-bold text-[#A76F2E] hover:text-[#2B1600] underline">
              Sign in here
            </Link>
          </p>
        </>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2B1600] text-[#CFB37F]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-arch text-2xl font-black text-[#2B1600]">
                Verify Your Email Address
              </h2>
              <p className="text-xs text-[#2B1600]/65">
                Enter the 6-digit OTP sent to <strong className="text-[#2B1600]">{maskedEmail}</strong>
              </p>
            </div>
          </div>

          <OtpPinInput digits={otpDigits} onChange={setOtpDigits} disabled={isLoading} />

          <div className="flex items-center justify-between text-xs text-[#2B1600]/70">
            <span className="inline-flex items-center gap-1.5 font-mono">
              <ShieldCheck className="h-3.5 w-3.5 text-[#A76F2E]" />
              Valid for {formatTimer(countdown)}
            </span>
            <button
              type="button"
              disabled={resendCooldown > 0 || isLoading}
              onClick={handleResendOtp}
              className="cursor-pointer font-bold text-[#A76F2E] hover:text-[#2B1600] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
            </button>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#CFB37F] px-6 py-3.5 text-sm font-bold text-[#2B1600] shadow-[0_0.25rem_1rem_rgba(207,179,127,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] active:translate-y-0 active:scale-95 disabled:opacity-70"
          >
            {isLoading ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Activating Dashboard...</span>
              </>
            ) : (
              <>
                <span>Verify &amp; Enter Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setStep('form');
              setError('');
              setSuccess('');
            }}
            className="w-full cursor-pointer text-center text-xs font-semibold text-[#2B1600]/65 hover:text-[#2B1600]"
          >
            ← Edit registration details
          </button>
        </form>
      )}
    </AuthShell>
  );
}
