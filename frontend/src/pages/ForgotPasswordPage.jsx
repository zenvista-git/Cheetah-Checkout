import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
} from 'lucide-react';
import AuthShell from '../components/auth/AuthShell';
import OtpPinInput from '../components/auth/OtpPinInput';
import { apiRequest } from '../services/api';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // 'request' | 'otp' | 'reset' | 'done'
  const [step, setStep] = useState('request');

  const [email, setEmail] = useState(() => searchParams.get('email') || '');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsLoading(true);

    try {
      const data = await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });

      setMaskedEmail(data.maskedEmail || email);
      setOtpDigits(['', '', '', '', '', '']);
      setSuccess(data.message);
      setStep('otp');
    } catch (err) {
      setError(err.message || 'Could not send reset OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyResetOtp = async (e) => {
    e.preventDefault();
    const otp = otpDigits.join('');
    if (otp.length !== 6) {
      setError('Please enter the 6-digit password reset OTP.');
      return;
    }

    setError('');
    setSuccess('');
    setIsLoading(true);

    try {
      const data = await apiRequest('/api/auth/verify-reset-otp', {
        method: 'POST',
        body: { email, otp },
      });
      setResetToken(data.resetToken);
      setSuccess(data.message);
      setStep('reset');
    } catch (err) {
      setError(err.message || 'Invalid reset OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: { resetToken, newPassword },
      });
      setSuccess(data.message || 'Password updated successfully.');
      setStep('done');
    } catch (err) {
      setError(err.message || 'Could not reset password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      badge="Account Recovery • Nodemailer OTP"
      title="Reset your Admin Password securely."
      subtitle="Enter your registered email address to receive a 6-digit recovery OTP via Nodemailer, then create a fresh password."
    >
      <div className="mb-5 flex items-center justify-between">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A76F2E] hover:text-[#2B1600]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Sign In</span>
        </Link>
        <span className="rounded-full bg-[#FAF8F4] px-3 py-1 text-[0.6875rem] font-bold text-[#2B1600]/65 border border-[#2B1600]/10">
          {step === 'request' ? 'Step 1 of 3' : step === 'otp' ? 'Step 2 of 3' : step === 'reset' ? 'Step 3 of 3' : 'Complete'}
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

      {step === 'request' && (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <div>
            <h2 className="font-arch text-2xl sm:text-3xl font-black text-[#2B1600]">
              Forgot Password?
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#2B1600]/65">
              We will send a 6-digit OTP to your registered email address.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/75">
              Registered Email Address
            </label>
            <div className="flex items-center gap-2.5 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3.5 py-2.5 focus-within:border-[#CFB37F] focus-within:bg-white">
              <Mail className="h-4 w-4 text-[#A76F2E]" />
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

          <button
            type="submit"
            disabled={isLoading}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#CFB37F] px-6 py-3.5 text-sm font-bold text-[#2B1600] shadow-[0_0.25rem_1rem_rgba(207,179,127,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] active:translate-y-0 active:scale-95 disabled:opacity-70"
          >
            {isLoading ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Sending OTP...</span>
              </>
            ) : (
              <>
                <span>Send Reset OTP</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}

      {step === 'otp' && (
        <form onSubmit={handleVerifyResetOtp} className="space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2B1600] text-[#CFB37F]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-arch text-2xl font-black text-[#2B1600]">
                Verify Reset OTP
              </h2>
              <p className="text-xs text-[#2B1600]/65">
                Enter the 6-digit code sent to <strong className="text-[#2B1600]">{maskedEmail}</strong>
              </p>
            </div>
          </div>

          <OtpPinInput digits={otpDigits} onChange={setOtpDigits} disabled={isLoading} />

          <button
            type="submit"
            disabled={isLoading}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#CFB37F] px-6 py-3.5 text-sm font-bold text-[#2B1600] shadow-[0_0.25rem_1rem_rgba(207,179,127,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] active:translate-y-0 active:scale-95 disabled:opacity-70"
          >
            {isLoading ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Verifying OTP...</span>
              </>
            ) : (
              <>
                <span>Verify OTP &amp; Continue</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSendOtp}
            disabled={isLoading}
            className="w-full cursor-pointer text-center text-xs font-bold text-[#A76F2E] hover:text-[#2B1600]"
          >
            Resend Reset OTP
          </button>
        </form>
      )}

      {step === 'reset' && (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <h2 className="font-arch text-2xl sm:text-3xl font-black text-[#2B1600]">
              Set New Password
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#2B1600]/65">
              Choose a strong password for your CheetahCheckout Admin account.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/75">
              New Password
            </label>
            <div className="flex items-center gap-2.5 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3.5 py-2.5 focus-within:border-[#CFB37F] focus-within:bg-white">
              <Lock className="h-4 w-4 text-[#A76F2E]" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full bg-transparent text-sm text-[#2B1600] placeholder-[#2B1600]/35 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="cursor-pointer text-[#2B1600]/50 hover:text-[#2B1600]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#2B1600]/75">
              Confirm New Password
            </label>
            <div className="flex items-center gap-2.5 rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4] px-3.5 py-2.5 focus-within:border-[#CFB37F] focus-within:bg-white">
              <Lock className="h-4 w-4 text-[#A76F2E]" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full bg-transparent text-sm text-[#2B1600] placeholder-[#2B1600]/35 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#CFB37F] px-6 py-3.5 text-sm font-bold text-[#2B1600] shadow-[0_0.25rem_1rem_rgba(207,179,127,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] active:translate-y-0 active:scale-95 disabled:opacity-70"
          >
            {isLoading ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Updating Password...</span>
              </>
            ) : (
              <>
                <span>Reset Password</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}

      {step === 'done' && (
        <div className="space-y-5 text-center py-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div>
            <h2 className="font-arch text-2xl font-black text-[#2B1600]">Password Reset Complete</h2>
            <p className="mt-1.5 text-sm text-[#2B1600]/70">
              Your new password is saved. You can now sign in with 2-step verification.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/login?email=${encodeURIComponent(email)}`)}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#CFB37F] px-6 py-3.5 text-sm font-bold text-[#2B1600] shadow-[0_0.25rem_1rem_rgba(207,179,127,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2B1600] hover:text-[#CFB37F] hover:shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F]"
          >
            <span>Go to Admin Sign In</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </AuthShell>
  );
}
