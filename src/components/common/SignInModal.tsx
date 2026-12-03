import React, { useState } from 'react';
import { X, Mail, KeyRound, AlertCircle } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { sendEmailCode, verifyEmailCode, signInWithGoogle } from '../../services/account';
import { supabase } from '../../lib/supabase';
import { ProductLoadingAnimation } from './ProductLoadingAnimation';

// Multi-provider sign-in for customers, staff and the owner (Google OAuth + Email OTP).
export const SignInPanel: React.FC<{ onDone?: () => void; heading?: string }> = ({ onDone, heading }) => {
  const { showToast } = useStore();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    if (!supabase) {
      showToast('Preview Mode: Google Login requires Supabase configured in .env.local', 'warning');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in with Google');
      setBusy(false);
    }
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      showToast('Preview Mode: Email Login requires Supabase configured in .env.local', 'warning');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Enter a valid email address');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendEmailCode(email);
      setSent(true);
      showToast(`Code sent to ${email.trim()}`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the code');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await verifyEmailCode(email, code);
      showToast('Signed in successfully', 'success');
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That code did not work');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {heading && <p className="text-xs font-bold text-brand-dark">{heading}</p>}

      {!supabase && (
        <div className="p-3 bg-amber-50 rounded-xl border border-amber-300 text-amber-900 text-xs font-semibold flex gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
          <span>
            <strong>Preview Mode:</strong> Connect Supabase in <code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-[11px]">.env.local</code> to enable real Google and Email authentication.
          </span>
        </div>
      )}

      {!sent ? (
        <div className="space-y-3">
          {/* Google Sign-In */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={busy}
            className="w-full py-2.5 px-4 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold rounded-xl border border-gray-300 shadow-xs flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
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
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Divider */}
          <div className="relative flex items-center justify-center py-1">
            <div className="border-t border-brand-border w-full" />
            <span className="bg-white px-3 text-[10px] font-bold text-brand-muted uppercase tracking-wider absolute">
              Or with Email
            </span>
          </div>

          {/* Email OTP Sign-in */}
          <form onSubmit={send} className="space-y-3">
            <label className="block text-xs font-bold text-brand-dark uppercase tracking-wider">
              Email address
              <div className="mt-1 flex items-center border border-brand-border rounded-xl focus-within:border-brand-green">
                <Mail className="w-4 h-4 text-brand-muted ml-3" aria-hidden />
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="flex-1 px-3 py-2.5 text-sm font-medium outline-none rounded-xl normal-case tracking-normal"
                />
              </div>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-brand-green hover:bg-brand-greenDark text-white text-xs font-black rounded-xl disabled:opacity-50 transition-colors shadow-blinkit"
            >
              {busy ? 'Please wait…' : 'Send sign-in code'}
            </button>
          </form>
        </div>
      ) : (
        <form onSubmit={verify} className="space-y-3">
          <p className="text-xs text-brand-muted">
            We emailed a 6-digit code to <strong className="text-brand-dark">{email.trim()}</strong>. You can also tap the link in that email.
          </p>
          <label className="block text-xs font-bold text-brand-dark uppercase tracking-wider">
            Sign-in code
            <div className="mt-1 flex items-center border border-brand-border rounded-xl focus-within:border-brand-green">
              <KeyRound className="w-4 h-4 text-brand-muted ml-3" aria-hidden />
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={10}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className="flex-1 px-3 py-2.5 text-base font-black tracking-[0.4em] outline-none rounded-xl"
              />
            </div>
          </label>
          <button
            type="submit"
            disabled={busy || code.length < 6}
            className="w-full py-2.5 bg-brand-green hover:bg-brand-greenDark text-white text-xs font-black rounded-xl disabled:opacity-50 transition-colors shadow-blinkit"
          >
            {busy ? 'Please wait…' : 'Verify & sign in'}
          </button>
          <button
            type="button"
            onClick={() => { setSent(false); setCode(''); }}
            className="w-full text-[11px] font-bold text-brand-green hover:underline"
          >
            Use a different email
          </button>
        </form>
      )}
      {busy && <div className="text-xs text-brand-muted"><ProductLoadingAnimation variant="inline" label="Connecting securely…" /></div>}
      {error && <p role="alert" className="text-xs font-semibold text-red-600">{error}</p>}
    </div>
  );
};

export const SignInModal: React.FC = () => {
  const { isSignInOpen, setIsSignInOpen } = useStore();
  if (!isSignInOpen) return null;
  return (
    <div onClick={() => setIsSignInOpen(false)} className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="signin-title"
        className="bg-white rounded-3xl max-w-sm w-full p-6 border border-brand-border shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 id="signin-title" className="text-base font-black text-brand-dark">Sign in</h3>
          <button
            onClick={() => setIsSignInOpen(false)}
            aria-label="Close"
            className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-brand-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <SignInPanel onDone={() => setIsSignInOpen(false)} />
      </div>
    </div>
  );
};
