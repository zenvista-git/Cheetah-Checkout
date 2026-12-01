import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import AuthShell from '../components/auth/AuthShell';
import GoogleAuthButton from '../components/auth/GoogleAuthButton';
import OtpPinInput from '../components/auth/OtpPinInput';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, login } = useAuth();

  // 'credentials' | '2fa'
  const [step, setStep] = useState('credentials');

  const [email, setEmail] = useState(() => searchParams.get('email') || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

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

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsLoading(true);

    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password, rememberMe },
      });

      if (data.require2FA) {
        setTempToken(data.tempToken);
        setMaskedEmail(data.maskedEmail || email);
        setCountdown((data.expiresInMinutes || 10) * 60);
        setResendCooldown(30);
        setOtpDigits(['', '', '', '', '', '']);
        setSuccess(data.message);
        setStep('2fa');
      } else if (data.user) {
        login(data.user, data.token);
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    const otp = otpDigits.join('');
    if (otp.length !== 6) {
      setError('Please enter all 6 digits of your verification OTP.');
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
      setSuccess(data.message || 'Fresh 6-digit OTP sent to your inbox.');
    } catch (err) {
      setError(err.message || 'Failed to resend OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      badge="Admin Cockpit • 2FA Protected"
      title="Welcome back to Cheetah Speed."
      subtitle="Sign in with your verified credentials and 2-step email OTP or Google verification to launch your merchant dashboard."
    >
      {/* Tabs: Sign In / Sign Up */}
      <div className="mb-6 grid grid-cols-2 rounded-full border border-[#2B1600]/10 bg-[#FAF8F4] p-1">
        <span className="rounded-full bg-[#2B1600] py-2 text-center text-xs sm:text-sm font-bold text-[#CFB37F] shadow-sm">
          Admin Sign In
        </span>
        <Link
          to="/signup"
          className="rounded-full py-2 text-center text-xs sm:text-sm font-bold text-[#2B1600]/70 transition-colors hover:text-[#2B1600]"
        >
          Create Account
        </Link>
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

      {step === 'credentials' ? (
        <>
          <div className="mb-6">
            <h2 className="font-arch text-2xl sm:text-3xl font-black text-[#2B1600]">
              Sign in to Dashboard
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#2B1600]/65">
              2-step email OTP verification is enabled for every login.
            </p>
          </div>

          <GoogleAuthButton
            mode="signin"
            onError={(msg) => setError(msg)}
            onSuccess={(msg) => setSuccess(msg)}
          />

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#2B1600]/10" />
            <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-[#2B1600]/45">
              or sign in with email
            </span>
            <div className="h-px flex-1 bg-[#2B1600]/10" />
          </div>

          <form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/75">
                Email Address
              </label>
              <div className="flex items-center gap-2.5 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3.5 py-2.5 focus-within:border-[#CFB37F] focus-within:bg-white">
                <Mail className="h-4 w-4 text-[#A76F2E]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="founder@yourbrand.com"
                  className="w-full bg-transparent text-sm text-[#2B1600] placeholder-[#2B1600]/35 outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-[#2B1600]/75">
                  Password
                </label>
                <Link
                  to={`/forgot-password${email ? `?email=${encodeURIComponent(email)}` : ''}`}
                  className="text-xs font-bold text-[#A76F2E] hover:text-[#2B1600] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3.5 py-2.5 focus-within:border-[#CFB37F] focus-within:bg-white">
                <Lock className="h-4 w-4 text-[#A76F2E]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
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

            <label className="flex items-center gap-2 text-xs text-[#2B1600]/75 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-[#2B1600]/25 accent-[#2B1600]"
              />
              <span>Keep me signed in for 30 days on this device</span>
            </label>

            <button
              type="submit"
              disabled={isLoading}
              className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#CFB37F] px-6 py-3.5 text-sm font-bold text-[#2B1600] shadow-[0_0.25rem_1rem_rgba(207,179,127,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] active:translate-y-0 active:scale-95 disabled:opacity-70"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Sending 2-Step OTP...</span>
                </>
              ) : (
                <>
                  <span>Continue with 2-Step Verification</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs sm:text-sm text-[#2B1600]/70">
            New to CheetahCheckout?{' '}
            <Link to="/signup" className="font-bold text-[#A76F2E] hover:text-[#2B1600] underline">
              Create your admin account
            </Link>
          </p>
        </>
      ) : (
        <form onSubmit={handleOtpSubmit} className="space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2B1600] text-[#CFB37F]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-arch text-2xl font-black text-[#2B1600]">
                Enter 2-Step Email OTP
              </h2>
              <p className="text-xs text-[#2B1600]/65">
                Sent via Nodemailer to <strong className="text-[#2B1600]">{maskedEmail}</strong>
              </p>
            </div>
          </div>

          <OtpPinInput digits={otpDigits} onChange={setOtpDigits} disabled={isLoading} />

          <div className="flex items-center justify-between text-xs text-[#2B1600]/70">
            <span className="inline-flex items-center gap-1.5 font-mono">
              <ShieldCheck className="h-3.5 w-3.5 text-[#A76F2E]" />
              Expires in {formatTimer(countdown)}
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
                <span>Verifying &amp; Launching...</span>
              </>
            ) : (
              <>
                <span>Verify &amp; Open Admin Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setStep('credentials');
              setError('');
              setSuccess('');
            }}
            className="w-full cursor-pointer text-center text-xs font-semibold text-[#2B1600]/65 hover:text-[#2B1600]"
          >
            ← Use a different email or password
          </button>
        </form>
      )}
    </AuthShell>
  );
}
