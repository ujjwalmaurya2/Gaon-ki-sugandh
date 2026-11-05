import React, { useState } from 'react';
import { X, Mail, KeyRound } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { sendEmailCode, verifyEmailCode } from '../../services/account';

// Passwordless sign-in for customers, staff and the owner (same flow; role comes from the database).
export const SignInPanel: React.FC<{ onDone?: () => void; heading?: string }> = ({ onDone, heading }) => {
  const { showToast } = useStore();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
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
      showToast('Signed in', 'success');
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That code did not work');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {heading && <p className="text-xs font-bold text-brand-dark">{heading}</p>}
      {!sent ? (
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
          <button type="submit" disabled={busy} className="w-full py-2.5 bg-brand-green hover:bg-brand-greenDark text-white text-xs font-black rounded-xl disabled:opacity-50">
            {busy ? 'Sending…' : 'Send sign-in code'}
          </button>
        </form>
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
          <button type="submit" disabled={busy || code.length < 6} className="w-full py-2.5 bg-brand-green hover:bg-brand-greenDark text-white text-xs font-black rounded-xl disabled:opacity-50">
            {busy ? 'Checking…' : 'Verify & sign in'}
          </button>
          <button type="button" onClick={() => { setSent(false); setCode(''); }} className="w-full text-[11px] font-bold text-brand-green">
            Use a different email
          </button>
        </form>
      )}
      {error && <p role="alert" className="text-xs font-semibold text-red-600">{error}</p>}
    </div>
  );
};

export const SignInModal: React.FC = () => {
  const { isSignInOpen, setIsSignInOpen } = useStore();
  if (!isSignInOpen) return null;
  return (
    <div onClick={() => setIsSignInOpen(false)} className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="signin-title"
        className="bg-white rounded-3xl max-w-sm w-full p-6 border border-brand-border shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 id="signin-title" className="text-base font-black text-brand-dark">Sign in</h3>
          <button onClick={() => setIsSignInOpen(false)} aria-label="Close" className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>
        <SignInPanel onDone={() => setIsSignInOpen(false)} />
      </div>
    </div>
  );
};
