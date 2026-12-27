import confetti from 'canvas-confetti';

let lastCelebration: string | null = null;

// Share this gate across cart and checkout so moving between them does not repeat the burst.
// Manual applies pass force=true so clicking Apply/pill always gives celebratory feedback.
export function celebrateCoupon(userId: string, code: string, force = false) {
  const key = JSON.stringify([userId, code]);
  if (!force && lastCelebration === key) return;
  lastCelebration = key;
  try {
    confetti({ particleCount: 65, spread: 75, origin: { y: 0.65 }, zIndex: 200,
      colors: ['#0C831F', '#F8CB46', '#FFD700'], disableForReducedMotion: true });
  } catch { /* Savings remain visible even when canvas is unavailable. */ }
}

export function resetCouponCelebration() { lastCelebration = null; }
