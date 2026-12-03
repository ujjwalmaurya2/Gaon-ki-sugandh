import { useId } from 'react';
import './ProductLoadingAnimation.css';

interface ProductLoadingAnimationProps {
  active?: boolean;
  variant?: 'page' | 'section' | 'inline';
  label?: string;
  className?: string;
}

/** Original, network-independent illustrations of rice, jaggery and arhar dal. */
function PantryScene({ compact = false }: { compact?: boolean }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="gks-pantry-scene" viewBox={compact ? '0 0 90 110' : '0 0 340 200'} fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#D7B88A" /><stop offset="1" stopColor="#B78D59" /></linearGradient>
        <linearGradient id={`${id}-sage`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#A6B88A" /><stop offset="1" stopColor="#71885B" /></linearGradient>
        <linearGradient id={`${id}-gur`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#E4B35D" /><stop offset="1" stopColor="#A26729" /></linearGradient>
      </defs>
      {!compact && <>
        <ellipse cx="170" cy="174" rx="139" ry="13" fill="#E6DDC8" opacity=".55" />
        <path d="M48 155Q29 109 40 66M40 101Q23 94 24 81Q39 84 40 101M39 85Q52 74 48 63Q35 69 39 85" stroke="#A0AB7A" strokeWidth="3" strokeLinecap="round" />
        <path d="M297 154Q315 114 302 88M306 110Q320 102 319 92Q305 95 306 110" stroke="#A0AB7A" strokeWidth="3" strokeLinecap="round" />
      </>}
      <g className="gks-pantry-rice" transform={compact ? undefined : 'translate(52 34) rotate(-8 45 70)'}>
        <g className="gks-pantry-float">
          <path d="M10 12Q9 5 17 5H73Q81 5 80 13L76 96Q76 104 67 104H22Q13 104 13 96Z" fill={`url(#${id}-paper)`} stroke="#AA8455" strokeWidth="1.5" />
          <path d="M11 15H79V27H12Z" fill={`url(#${id}-sage)`} />
          <path d="M14 83H77L76 96Q76 104 67 104H22Q14 104 14 96Z" fill="#7D9265" />
          <path d="M18 10H72" stroke="#E8D3AF" strokeWidth="2" strokeLinecap="round" />
          <rect x="23" y="37" width="44" height="40" rx="4" fill="#FFF7E5" />
          <path d="M45 66V47M45 54Q35 52 36 46Q43 47 45 54M45 60Q55 57 54 51Q47 52 45 60" stroke="#527346" strokeWidth="2" strokeLinecap="round" />
          <path d="m32 68 5-2m16 1 5 2m-18 2 5 1" stroke="#D4B978" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </g>
      {!compact && <>
        <g className="gks-pantry-dal" transform="translate(219 42) rotate(7 39 65)">
          <g className="gks-pantry-float">
            <rect x="7" y="18" width="68" height="105" rx="13" fill="#F3E9CF" stroke="#CBBF9D" strokeWidth="2" />
            <rect x="10" y="51" width="62" height="64" rx="9" fill="#DBB35F" />
            {[0, 1, 2, 3].map((row) => <g key={row}>{[0, 1, 2, 3, 4].map((col) => <ellipse key={col} cx={18 + col * 11} cy={60 + row * 15} rx="4" ry="3" fill={(row + col) % 2 ? '#F4D58A' : '#C58F3D'} transform={`rotate(-20 ${18 + col * 11} ${60 + row * 15})`} />)}</g>)}
            <rect x="4" y="8" width="74" height="20" rx="6" fill={`url(#${id}-sage)`} stroke="#6A8054" />
            <path d="M12 13H70" stroke="#CDD6B5" strokeWidth="2" strokeLinecap="round" />
            <rect x="17" y="56" width="48" height="41" rx="4" fill="#FFF7E5" />
            <path d="M30 76Q39 61 50 70Q47 85 30 76Z" fill="#66874C" /><path d="m31 77 17-7" stroke="#FFF7E5" strokeWidth="1.5" />
          </g>
        </g>
        <g className="gks-pantry-jaggery" transform="translate(115 84)">
          <g className="gks-pantry-float">
            <path d="m12 40 5-26 29-5 17 16-5 29-29 3Z" fill={`url(#${id}-gur)`} stroke="#A56C30" strokeWidth="1.5" />
            <path d="m17 14 17 15 29-4M34 29l-5 28" stroke="#F1CA83" strokeWidth="2" />
            <path d="m45 48 3-28 25-7 20 15-3 28-26 7Z" fill={`url(#${id}-gur)`} stroke="#A56C30" strokeWidth="1.5" />
            <path d="m48 20 18 15 27-7M66 35l-2 28" stroke="#F1CA83" strokeWidth="2" />
            <path d="M2 57Q7 91 52 93Q96 92 104 57Z" fill="#966B47" stroke="#795339" strokeWidth="2" />
            <ellipse cx="53" cy="57" rx="51" ry="9" fill="#B2875A" /><path d="M12 59Q54 71 94 59" stroke="#D4B184" strokeWidth="2" strokeLinecap="round" />
            <path d="m27 52 4-20 22-4 14 12-3 21-24 2Z" fill={`url(#${id}-gur)`} stroke="#A56C30" strokeWidth="1.5" />
            <path d="m31 32 13 13 23-5M44 45l-4 18" stroke="#F5D18B" strokeWidth="2" />
          </g>
        </g>
        <g className="gks-pantry-seeds" fill="#D4A849"><ellipse cx="151" cy="24" rx="3" ry="6" transform="rotate(-30 151 24)" /><ellipse cx="190" cy="41" rx="2.5" ry="5" transform="rotate(28 190 41)" /><ellipse cx="202" cy="17" rx="2" ry="4" transform="rotate(35 202 17)" /></g>
      </>}
    </svg>
  );
}

/** Mount only during a real operation. No minimum duration or simulated progress. */
export function ProductLoadingAnimation({ active = true, variant = 'section', label = 'Loading your pantry favourites…', className = '' }: ProductLoadingAnimationProps) {
  if (!active) return null;
  if (variant === 'inline') return (
    <span className={`gks-product-loader gks-product-loader--inline ${className}`} role="status" aria-live="polite" aria-atomic="true">
      <span className="gks-product-loader__inline-art"><PantryScene compact /></span>
      <span>{label}</span>
    </span>
  );
  return (
    <div className={`gks-product-loader gks-product-loader--${variant} ${className}`} role="status" aria-live="polite" aria-atomic="true">
      <div className="gks-product-loader__visual"><PantryScene /></div>
      <div className="gks-product-loader__copy">
        <span className="gks-product-loader__eyebrow">GAON KI SUGANDH</span>
        <p className="gks-product-loader__label">{label}</p>
        <span className="gks-product-loader__track" aria-hidden="true"><span /></span>
        <span className="gks-product-loader__note" aria-hidden="true">A little closer to your kitchen.</span>
      </div>
    </div>
  );
}
