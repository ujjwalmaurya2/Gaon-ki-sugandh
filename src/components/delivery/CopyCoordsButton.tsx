import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CopyCoordsButtonProps {
  lat: number;
  lng: number;
  onCopied?: (coords: string) => void;
  compact?: boolean;
  className?: string;
}

/**
 * Fallback copy helper for browsers or contexts where navigator.clipboard is unavailable.
 */
function fallbackCopyText(text: string): boolean {
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

export const CopyCoordsButton: React.FC<CopyCoordsButtonProps> = ({
  lat,
  lng,
  onCopied,
  compact = false,
  className = '',
}) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const coords = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

  useEffect(() => {
    return () => {
      if (timerRef.current != null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    let ok = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(coords);
        ok = true;
      } else {
        ok = fallbackCopyText(coords);
      }
    } catch {
      ok = fallbackCopyText(coords);
    }

    if (!ok) return;

    setCopied(true);
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 1800);

    onCopied?.(coords);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? `Copied ${coords}` : `Copy coordinates (${coords})`}
      aria-label={copied ? `Copied ${coords}` : `Copy coordinates ${coords}`}
      className={`inline-flex items-center gap-1 rounded-md border font-sans font-bold transition-colors ${
        copied
          ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
          : 'bg-white border-brand-border text-brand-green hover:bg-brand-green/5 hover:border-brand-green/40'
      } ${compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[10px]'} ${className}`}
    >
      {copied ? <Check className="w-3 h-3 shrink-0" /> : <Copy className="w-3 h-3 shrink-0" />}
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
};
