import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function GoogleAuthButton({
  mode = 'signin',
  plan = 'STARTER',
  billingCycle = 'ANNUAL',
  phone = '',
  storeDomain = '',
  onError,
  onSuccess,
}) {
  const navigate = useNavigate();
  const { login } = useAuth();
  const containerRef = useRef(null);
  const renderedRef = useRef(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [scriptReady, setScriptReady] = useState(false);

  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

  const latestPropsRef = useRef({ mode, plan, billingCycle, phone, storeDomain, onError, onSuccess });
  useEffect(() => {
    latestPropsRef.current = { mode, plan, billingCycle, phone, storeDomain, onError, onSuccess };
  });

  const handleCredentialResponse = useCallback(
    async (response) => {
      if (!response?.credential) {
        latestPropsRef.current.onError?.('No credential token returned from Google.');
        return;
      }

      setIsVerifying(true);
      try {
        const props = latestPropsRef.current;
        const data = await apiRequest('/api/auth/google/verify', {
          method: 'POST',
          body: {
            credential: response.credential,
            mode: props.mode,
            plan: props.plan,
            billingCycle: props.billingCycle,
            phone: props.phone,
            storeDomain: props.storeDomain,
          },
        });

        if (data?.success && data?.user) {
          login(data.user, data.token);
          props.onSuccess?.(data.message || 'Google verified!');
          navigate('/dashboard', { replace: true });
        } else {
          props.onError?.(data?.message || 'Google verification failed.');
        }
      } catch (err) {
        latestPropsRef.current.onError?.(err.message || 'Google authentication failed.');
      } finally {
        setIsVerifying(false);
      }
    },
    [login, navigate]
  );

  useEffect(() => {
    if (!clientId) return;

    const renderButton = () => {
      const container = containerRef.current;
      if (!window.google?.accounts?.id || !container) return;
      if (renderedRef.current && container.hasChildNodes()) {
        setScriptReady(true);
        return;
      }

      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: handleCredentialResponse,
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      while (container.firstChild) {
        container.removeChild(container.firstChild);
      }

      const parentW = container.parentElement?.offsetWidth || 360;
      const targetW = Math.min(Math.max(parentW, 240), 420);

      window.google.accounts.id.renderButton(container, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: mode === 'signup' ? 'signup_with' : 'continue_with',
        shape: 'pill',
        logo_alignment: 'left',
        width: targetW,
      });

      renderedRef.current = true;
      setScriptReady(true);
    };

    if (window.google?.accounts?.id) {
      renderButton();
      return;
    }

    const scriptId = 'google-gsi-client-script';
    let script = document.getElementById(scriptId);
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    script.addEventListener('load', renderButton);
    return () => {
      script?.removeEventListener('load', renderButton);
    };
  }, [clientId, handleCredentialResponse, mode]);

  if (!clientId) {
    return (
      <button
        type="button"
        onClick={() =>
          onError?.(
            'Set VITE_GOOGLE_CLIENT_ID in frontend/.env (and restart Vite) to enable Google Sign-In.'
          )
        }
        className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-[#2B1600]/15 bg-[#FAF8F4] px-5 py-3 text-sm font-semibold text-[#2B1600] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#CFB37F] hover:bg-white hover:shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
        <span>{mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'}</span>
      </button>
    );
  }

  return (
    <div className="relative w-full">
      {isVerifying && (
        <div className="mb-2 flex items-center justify-center gap-2 rounded-full border border-[#CFB37F] bg-[#FAF8F4] py-2.5 text-xs font-bold text-[#2B1600]">
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#A76F2E]" />
          <span>Verifying with Google...</span>
        </div>
      )}
      <div
        ref={containerRef}
        className={`flex min-h-[2.75rem] w-full items-center justify-center ${
          isVerifying ? 'pointer-events-none opacity-60' : ''
        }`}
      />
      {!scriptReady && !isVerifying && (
        <div className="flex items-center justify-center gap-2 rounded-full border border-[#2B1600]/10 bg-[#FAF8F4] py-2.5 text-xs text-[#2B1600]/65">
          <ShieldCheck className="h-3.5 w-3.5 text-[#A76F2E]" />
          <span>Loading Google Verification...</span>
        </div>
      )}
    </div>
  );
}
