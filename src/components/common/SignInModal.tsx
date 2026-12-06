import React, { useEffect, useState } from 'react';
import { X, AlertCircle, ShieldCheck, ArrowRight, Leaf } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { signInWithGoogle } from '../../services/account';
import { fetchBusinessSettings } from '../../services/business';
import { supabase } from '../../lib/supabase';
import { ProductLoadingAnimation } from './ProductLoadingAnimation';
import { OrganicStorybookScene } from './OrganicStorybookScene';
import './SignInStorybook.css';

interface SignInPanelProps {
  heading?: string;
  showTrust?: boolean;
}

// Shared Google sign-in for customers, staff and the owner.
export const SignInPanel: React.FC<SignInPanelProps> = ({ heading, showTrust = true }) => {
  const { showToast } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [privacyText, setPrivacyText] = useState<string | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  useEffect(() => {
    if (!showTrust) return;
    let active = true;
    fetchBusinessSettings()
      .then((s) => {
        if (active && s.privacy?.trim()) {
          setPrivacyText(s.privacy.trim());
        }
      })
      .catch(() => {
        /* optional policy link */
      });
    return () => {
      active = false;
    };
  }, [showTrust]);

  const handleGoogleSignIn = async () => {
    if (busy) return;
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

  return (
    <div className="space-y-4">
      {heading && (
        <p className="text-xs sm:text-sm font-semibold text-[#292D25] leading-relaxed">
          {heading}
        </p>
      )}

      {!supabase && (
        <div className="p-3 bg-[#FFF9EF] rounded-xl border border-[#D9AE55]/60 text-[#79563C] text-xs font-semibold flex gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#79563C] mt-0.5" />
          <span>
            <strong>Preview Mode:</strong> Connect Supabase in{' '}
            <code className="bg-[#EDE1CD] px-1 py-0.5 rounded font-mono text-[11px]">.env.local</code>{' '}
            to enable Google authentication.
          </span>
        </div>
      )}

      {/* Signature Google Sign-In Button */}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={busy}
        aria-busy={busy}
        aria-label="Continue with Google"
        className="group w-full min-h-[48px] py-3 px-4 bg-white hover:bg-[#FFF9EF] active:scale-[0.99] text-[#292D25] text-sm font-bold rounded-xl border border-[#D9CBB5] hover:border-[#64864A] shadow-sm hover:shadow-md flex items-center justify-between gap-3 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B32] focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        <span className="flex items-center gap-3">
          {/* Official multicolor Google G logo */}
          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
          <span>{busy ? 'Redirecting to Google…' : 'Continue with Google'}</span>
        </span>
        <ArrowRight className="w-4 h-4 text-[#64864A] transition-transform duration-150 group-hover:translate-x-0.5 shrink-0" />
      </button>

      {busy && (
        <div className="text-xs text-[#64864A] font-medium">
          <ProductLoadingAnimation variant="inline" label="Connecting securely…" />
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {showTrust && (
        <div className="pt-2 border-t border-[#EDE1CD] space-y-2">
          <div className="flex flex-col gap-1.5 text-[11px] text-[#5C6056]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#234B32] shrink-0" />
              <span>Simple and secure Google sign-in</span>
            </div>
            <div className="flex items-center gap-2">
              <Leaf className="w-3.5 h-3.5 text-[#64864A] shrink-0" />
              <span>Aapki shopping, ab aur aasaan</span>
            </div>
          </div>
          <p className="text-[11px] text-[#79563C]/90 leading-relaxed">
            Your account details are handled according to our{' '}
            {privacyText ? (
              <button
                type="button"
                onClick={() => setShowPrivacyModal(true)}
                className="font-bold text-[#234B32] underline underline-offset-2 hover:text-[#64864A]"
              >
                Privacy Policy
              </button>
            ) : (
              'Privacy Policy'
            )}
            .
          </p>
        </div>
      )}

      {showPrivacyModal && privacyText && (
        <div
          onClick={() => setShowPrivacyModal(false)}
          className="fixed inset-0 z-[110] bg-black/50 p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="signin-privacy-title"
            className="w-full max-w-lg max-h-[80dvh] overflow-y-auto rounded-2xl bg-[#FFF9EF] border border-[#EDE1CD] p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <h4 id="signin-privacy-title" className="text-base font-black text-[#234B32]">
                Privacy Policy
              </h4>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="px-3 py-1.5 rounded-xl bg-white border border-[#EDE1CD] text-xs font-bold text-[#292D25] hover:bg-[#EDE1CD]/40"
              >
                Close
              </button>
            </div>
            <p className="whitespace-pre-wrap break-words text-xs sm:text-sm text-[#292D25] leading-relaxed">
              {privacyText}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export const SignInModal: React.FC = () => {
  const { isSignInOpen, setIsSignInOpen } = useStore();

  useEffect(() => {
    if (!isSignInOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSignInOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSignInOpen, setIsSignInOpen]);

  if (!isSignInOpen) return null;

  return (
    <div
      onClick={() => setIsSignInOpen(false)}
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-xs overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="signin-title"
        className="gks-modal-enter relative w-full max-w-md md:max-w-3xl rounded-3xl bg-[#FFF9EF] border border-[#EDE1CD] shadow-2xl overflow-hidden my-auto"
      >
        {/* Close button (always accessible top-right) */}
        <button
          type="button"
          onClick={() => setIsSignInOpen(false)}
          aria-label="Close sign in dialog"
          className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#EDE1CD] flex items-center justify-center text-[#292D25] shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B32]"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Mobile compact illustrated header (keeps Google button above the fold) */}
        <div className="md:hidden relative">
          <OrganicStorybookScene variant="compact" />
          <div className="px-5 pt-3 pb-1 flex items-center gap-2.5">
            <img
              src="/brand/logo.png"
              alt="Gaon Ki Sugandh"
              className="w-9 h-9 rounded-xl object-contain bg-white border border-[#EDE1CD] p-0.5 shrink-0"
            />
            <div>
              <div className="text-xs font-black text-[#234B32] leading-tight">
                गाँव की सुगंध · Gaon Ki Sugandh
              </div>
              <div className="text-[10px] font-bold text-[#79563C]">
                Milawat Ke Khilaf Jang
              </div>
            </div>
          </div>
        </div>

        {/* Desktop split editorial layout / Mobile single column */}
        <div className="md:grid md:grid-cols-[1.08fr_1fr]">
          {/* Left Side: Desktop Illustrated Brand Experience */}
          <div className="hidden md:flex flex-col justify-between p-7 bg-gradient-to-br from-[#FFF9EF] via-[#FBF2E1] to-[#F3E7D2] border-r border-[#EDE1CD]">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src="/brand/logo.png"
                  alt="Gaon Ki Sugandh logo"
                  className="w-12 h-12 rounded-2xl object-contain bg-white border border-[#EDE1CD] p-1 shadow-xs"
                />
                <div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#234B32]/10 text-[#234B32] text-[10px] font-extrabold tracking-wide uppercase">
                    Jaivik Apnao, Jeevan Bachao
                  </span>
                  <div className="text-xs font-bold text-[#79563C] mt-0.5">
                    Milawat Ke Khilaf Jang
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <h2 className="text-2xl font-black text-[#234B32] leading-snug tracking-tight">
                  Apnepan Ka Swaad, Ab Aapke Naam.
                </h2>
                <p className="text-xs text-[#5C6056] leading-relaxed">
                  Apne pasandida jaivik products ko explore karein aur apni shopping journey ko aur
                  aasaan banayein.
                </p>
              </div>
            </div>

            <div className="pt-5">
              <OrganicStorybookScene variant="hero" />
            </div>
          </div>

          {/* Right Side: Warm Authentication Card */}
          <div className="p-5 sm:p-7 bg-white flex flex-col justify-center space-y-5">
            <div className="space-y-1.5 pr-8">
              <h3 id="signin-title" className="text-xl sm:text-2xl font-black text-[#234B32]">
                स्वागत है!
              </h3>
              <p className="text-xs sm:text-sm text-[#5C6056] leading-relaxed">
                Gaon Ki Sugandh ke saath apni shopping journey shuru karein.
              </p>
            </div>

            <SignInPanel showTrust />
          </div>
        </div>
      </div>
    </div>
  );
};
