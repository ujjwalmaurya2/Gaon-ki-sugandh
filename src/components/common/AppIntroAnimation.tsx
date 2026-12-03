import React, { useState, useEffect, useRef, useCallback } from 'react';

type IntroPhase = 'enter' | 'reveal' | 'accent' | 'exit' | 'done';

const STORAGE_KEY = 'gks_has_seen_intro';

export const AppIntroAnimation: React.FC = () => {
  const [phase, setPhase] = useState<IntroPhase>(() => {
    if (typeof window === 'undefined') return 'done';

    // Respect reduced motion preference
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return 'done';
    }

    // Check if page was reloaded (allow seeing it on explicit reload)
    const navEntries = window.performance?.getEntriesByType?.('navigation');
    const isReload = navEntries && navEntries.length > 0 && (navEntries[0] as PerformanceNavigationTiming).type === 'reload';

    // If already seen in this session and NOT a reload, skip immediately
    const hasSeen = sessionStorage.getItem(STORAGE_KEY) === 'true';
    if (hasSeen && !isReload) {
      return 'done';
    }

    return 'enter';
  });

  const timerRefs = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const handleSkip = useCallback(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    setPhase('exit');
    const t = setTimeout(() => {
      setPhase('done');
    }, 150);
    timerRefs.current.push(t);
  }, []);

  useEffect(() => {
    if (phase === 'done') return;

    // Stage timeline
    // 0ms: enter (background fade in)
    // 80ms: reveal (logo icon & brand name scale + fade in)
    // 380ms: accent (expanding purity line & farm-fresh pill)
    // 1050ms: exit (smooth fade out and transition into homepage)
    // 1400ms: done (unmount overlay)

    const t1 = setTimeout(() => {
      setPhase('reveal');
    }, 80);

    const t2 = setTimeout(() => {
      setPhase('accent');
    }, 380);

    const t3 = setTimeout(() => {
      setPhase('exit');
    }, 1050);

    const t4 = setTimeout(() => {
      try {
        sessionStorage.setItem(STORAGE_KEY, 'true');
      } catch {
        // ignore
      }
      setPhase('done');
    }, 1400);

    timerRefs.current = [t1, t2, t3, t4];

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleSkip();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      timerRefs.current.forEach(clearTimeout);
      timerRefs.current = [];
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleSkip]);

  if (phase === 'done') return null;

  const isExiting = phase === 'exit';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Welcome to Gaon Ki Sugandh"
      onClick={handleSkip}
      className={`fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer transition-all duration-350 ease-out ${
        isExiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      } bg-gradient-to-b from-[#F8CB46] via-[#FAD45B] to-[#FFF2BD]`}
    >
      {/* Top Blinkit-Style Progress Bar */}
      <div className="absolute top-0 left-0 right-0 h-1.5 bg-black/10 overflow-hidden">
        <div className="h-full w-full bg-brand-green blinkit-progress-sweep" />
      </div>

      {/* Subtle Radial Warm Glow */}
      <div
        className={`absolute w-[340px] h-[340px] sm:w-[480px] sm:h-[480px] rounded-full bg-white/45 blur-3xl pointer-events-none transition-transform duration-1000 ease-out ${
          phase === 'enter' ? 'scale-75 opacity-40' : 'scale-105 opacity-90'
        }`}
      />

      {/* Top Skip Button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleSkip();
        }}
        className="absolute top-4 right-4 z-10 px-3 py-1 text-xs font-bold text-brand-dark bg-white/85 hover:bg-white rounded-full border border-black/10 transition-all shadow-xs"
        aria-label="Skip intro animation"
      >
        Skip ✕
      </button>

      {/* Main Centered Blinkit-Style Content */}
      <div className="relative z-10 flex flex-col items-center justify-center p-6 text-center max-w-sm mx-auto">
        {/* Bouncing Brand Emblem */}
        <div
          className={`relative transition-all duration-500 ease-out ${
            phase === 'enter' ? 'opacity-0 scale-75 translate-y-4' : 'opacity-100 scale-100 translate-y-0'
          }`}
        >
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-white flex items-center justify-center shadow-2xl border-2 border-brand-green/35 p-2 overflow-hidden blinkit-bounce-bag">
            <img
              src="/brand/logo.png"
              alt="Gaon Ki Sugandh"
              className="w-full h-full object-contain"
            />
          </div>
        </div>

        {/* Bold Brand Wordmark */}
        <div
          className={`text-center mt-5 transition-all duration-400 delay-75 ease-out ${
            phase === 'enter' ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'
          }`}
        >
          <div className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-4 py-1.5 rounded-2xl bg-brand-green text-white shadow-md">
            <span className="text-xl sm:text-2xl font-black tracking-tight leading-none">
              Gaon Ki Sugandh
            </span>
          </div>
          <p className="text-xs sm:text-sm font-black text-brand-dark tracking-tight mt-2.5">
            Milawat Ke Khilaf Jang
          </p>
          <p className="text-[11px] font-bold text-brand-dark/80 mt-0.5">
            Jaivik Apnao, Jeevan Bachao
          </p>
        </div>

        {/* Blinkit Bouncing Dots Loader Pill */}
        <div
          className={`mt-5 transition-all duration-400 delay-150 ease-out flex items-center justify-center ${
            phase === 'enter' ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'
          }`}
        >
          <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/95 text-brand-dark text-[11px] font-extrabold rounded-full shadow-sm border border-brand-green/20">
            <span>Loading fresh pantry staples</span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-green blinkit-dot-1" />
              <span className="w-1.5 h-1.5 rounded-full bg-brand-green blinkit-dot-2" />
              <span className="w-1.5 h-1.5 rounded-full bg-brand-green blinkit-dot-3" />
            </span>
          </span>
        </div>
      </div>
    </div>
  );
};
