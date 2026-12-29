import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';

const SUGGESTIONS = [
  'chawal (rice)',
  'kaju (cashew)',
  'desi gud',
  'sarson tel',
  'mamra badaam',
  'Hathras hing',
  'बादाम',
  'दाल',
  'wheat aata',
];

/** One accessible input, reused at both header breakpoints. Never changes typed text. */
export function ProductSearchInput({ value, onChange, compact = false }: { value: string; onChange: (value: string) => void; compact?: boolean }) {
  const [index, setIndex] = useState(0);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (focused || value) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const breakpoint = window.matchMedia(compact ? '(max-width: 767px)' : '(min-width: 768px)');
    let timer: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      clearInterval(timer);
      if (!document.hidden && !motion.matches && breakpoint.matches) timer = setInterval(() => setIndex((i) => (i + 1) % SUGGESTIONS.length), 3200);
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    breakpoint.addEventListener('change', sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
      breakpoint.removeEventListener('change', sync);
    };
  }, [focused, value, compact]);

  return (
    <div className="relative w-full">
      <Search aria-hidden="true" className={`absolute ${compact ? 'left-3' : 'left-3.5'} top-1/2 -translate-y-1/2 w-4 h-4 text-brand-muted pointer-events-none`} />
      <input type="search" aria-label="Search products" value={value}
        onChange={(event) => onChange(event.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        placeholder={`Search “${SUGGESTIONS[index]}”`}
        className={`w-full ${compact ? 'pl-9 pr-9 py-2 text-xs sm:text-sm border-brand-border' : 'pl-10 pr-10 py-2.5 text-sm border-transparent'} bg-brand-bg hover:bg-white focus:bg-white border focus:border-brand-green rounded-xl font-medium text-brand-dark placeholder:text-brand-muted outline-none transition-colors [&::-webkit-search-cancel-button]:appearance-none`} />
      {value && <button type="button" onClick={() => onChange('')} aria-label="Clear product search"
        className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-brand-muted hover:text-brand-green rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-green">
        <X aria-hidden="true" className="w-4 h-4" />
      </button>}
    </div>
  );
}
