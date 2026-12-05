import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck, Store } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthShell from '../components/auth/AuthShell';
import { acceptTeamInvite, fetchTeamInviteInfo } from '../services/settingsApi';

export default function AcceptInvitePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const token = searchParams.get('token') || '';

  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState(null);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setError('Invitation token missing from link.');
      return;
    }
    let active = true;
    fetchTeamInviteInfo(token)
      .then((res) => {
        if (!active) return;
        setInvite(res.invite);
        setName(res.invite?.name || '');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Invalid or expired invitation.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await acceptTeamInvite({ token, name: name.trim(), password });
      if (res?.token && res?.user) {
        login(res.user, res.token);
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Failed to accept invitation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Team Invitation"
      subtitle="Join your merchant team cockpit with role-scoped access."
    >
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 gap-3 text-xs font-bold text-[#2B1600]/65">
          <Loader2 className="h-6 w-6 animate-spin text-[#A76F2E]" />
          <span>Verifying invitation link...</span>
        </div>
      ) : error && !invite ? (
        <div className="space-y-4 text-center">
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
            {error}
          </div>
          <Link
            to="/login"
            className="inline-block rounded-xl bg-[#2B1600] px-5 py-2.5 text-xs font-bold text-[#CFB37F]"
          >
            Go to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-2xl border border-[#CFB37F]/45 bg-[#FAF8F4] p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#2B1600]">
                <Store className="h-4 w-4 text-[#A76F2E]" />
                {invite?.storeName}
              </span>
              <span className="rounded-full bg-[#2B1600] px-2.5 py-0.5 font-mono text-[0.625rem] font-bold text-[#CFB37F]">
                {invite?.role}
              </span>
            </div>
            <p className="text-[#2B1600]/70">
              Invited email: <strong className="text-[#2B1600]">{invite?.email}</strong>
            </p>
            <p className="inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" /> Verified store workspace invite
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}

          <label className="block text-xs font-bold text-[#2B1600]">
            Your Full Name
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/60 px-3.5 py-2.5 text-sm outline-none focus:border-[#CFB37F] focus:bg-white"
            />
          </label>

          <label className="block text-xs font-bold text-[#2B1600]">
            {invite?.hasAccount ? 'Confirm Existing Account Password' : 'Create Password (8+ characters)'}
            <div className="mt-1.5 flex items-center rounded-xl border border-[#2B1600]/15 bg-[#FAF8F4]/60 px-3.5 py-2.5 focus-within:border-[#CFB37F] focus-within:bg-white">
              <input
                type={showPw ? 'text' : 'password'}
                required
                minLength={invite?.hasAccount ? 1 : 8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={invite?.hasAccount ? 'Enter your password' : 'Set a strong password'}
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="cursor-pointer text-[#2B1600]/50 hover:text-[#2B1600]"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2B1600] py-3 text-xs sm:text-sm font-black text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F] disabled:opacity-55"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Activating Access...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                <span>Accept Invitation &amp; Enter Dashboard</span>
              </>
            )}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
