import React, { useId } from 'react';
import { CategoryId } from '../../types';

interface AnimatedCategoryIconProps {
  categoryId: CategoryId | 'all';
  className?: string;
  size?: number;
}

export const AnimatedCategoryIcon: React.FC<AnimatedCategoryIconProps> = ({
  categoryId,
  className = '',
  size = 56,
}) => {
  const uid = useId().replace(/:/g, '');
  const svgStyle = {
    width: `${size}px`,
    height: `${size}px`,
  };

  switch (categoryId) {
    case 'all': {
      const allBgId = `allBgGrad-${uid}`;
      const basketId = `basketGrad-${uid}`;
      return (
        <svg viewBox="0 0 100 100" style={svgStyle} className={`shrink-0 overflow-visible transition-transform duration-300 ${className}`}>
          <defs>
            <linearGradient id={allBgId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0C831F" />
              <stop offset="100%" stopColor="#086518" />
            </linearGradient>
            <linearGradient id={basketId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F8CB46" />
              <stop offset="100%" stopColor="#D99E1B" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r="44" fill="#E8F5E9" stroke="#0C831F" strokeWidth="2.5" className="cat-halo-pulse" />
          <circle cx="50" cy="50" r="39" fill={`url(#${allBgId})`} />
          <ellipse cx="50" cy="68" rx="26" ry="10" fill="#064210" opacity="0.35" />
          {/* Swaying wheat stalks */}
          <path d="M36 48 Q32 30 38 24 Q40 28 36 48 Z" fill="#FFF3C4" className="cat-sway-left" />
          <path d="M64 48 Q68 30 62 24 Q60 28 64 48 Z" fill="#FFF3C4" className="cat-sway-right" />
          {/* Floating golden basket & provision bottle */}
          <g className="cat-float-gentle">
            <rect x="44" y="32" width="12" height="24" rx="3" fill="#F8CB46" stroke="#FFFFFF" strokeWidth="1" />
            <rect x="47" y="27" width="6" height="5" rx="1.5" fill="#0C831F" />
            <path d="M50 42 C45 34, 38 38, 42 46 C46 45, 48 44, 50 42 Z" fill="#4CAF50" />
            <path d="M50 42 C55 34, 62 38, 58 46 C54 45, 52 44, 50 42 Z" fill="#81C784" />
            <path d="M26 50 C26 70, 74 70, 74 50 L68 70 C68 76, 32 76, 32 70 Z" fill={`url(#${basketId})`} stroke="#B87D09" strokeWidth="1.5" />
          </g>
          {/* Subtle harvest sparkles */}
          <circle cx="29" cy="30" r="2.2" fill="#F8CB46" className="cat-sparkle" />
          <circle cx="71" cy="32" r="2" fill="#FFF3C4" className="cat-sparkle-delay" />
        </svg>
      );
    }

    case 'dry-fruits':
      return (
        <svg viewBox="0 0 100 100" style={svgStyle} className={`shrink-0 overflow-visible transition-transform duration-300 ${className}`}>
          <circle cx="50" cy="50" r="44" fill="#FDF6EC" stroke="#D9A760" strokeWidth="2.5" className="cat-halo-pulse" />
          <ellipse cx="50" cy="80" rx="24" ry="5" fill="#8D5B18" opacity="0.25" />
          {/* Floating dry fruits in bowl */}
          <g className="cat-bob-1">
            <ellipse cx="38" cy="48" rx="6.5" ry="10" fill="#C68642" stroke="#784212" strokeWidth="1" transform="rotate(-22 38 48)" />
          </g>
          <g className="cat-bob-2">
            <path d="M54 38 C64 38, 67 48, 59 54 C54 57, 48 53, 52 49 C55 46, 54 43, 50 43 C47 43, 48 38, 54 38 Z" fill="#FDEBD0" stroke="#CA9E67" strokeWidth="1" />
          </g>
          <g className="cat-bob-3">
            <circle cx="48" cy="49" r="7" fill="#A06535" stroke="#5D3313" strokeWidth="1" />
            <path d="M48 42 L48 56 M42 48 Q48 50 54 48" stroke="#5D3313" strokeWidth="1" fill="none" />
          </g>
          <circle cx="64" cy="52" r="3" fill="#93A83F" className="cat-bob-1" />
          <circle cx="32" cy="53" r="3" fill="#8B6F2E" className="cat-bob-2" />
          {/* Wooden Dry-Fruit Bowl */}
          <g className="cat-float-gentle">
            <path d="M23 54 C23 76, 77 76, 77 54 Z" fill="#9C612E" stroke="#6E3F16" strokeWidth="1.6" />
            <ellipse cx="50" cy="54" rx="27" ry="8" fill="#B77942" stroke="#6E3F16" strokeWidth="1.2" opacity="0.88" />
          </g>
          <circle cx="66" cy="30" r="2.2" fill="#D9A760" className="cat-sparkle" />
        </svg>
      );

    case 'sweeteners': {
      const gudGradId = `gudGrad-${uid}`;
      return (
        <svg viewBox="0 0 100 100" style={svgStyle} className={`shrink-0 overflow-visible transition-transform duration-300 ${className}`}>
          <defs>
            <linearGradient id={gudGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#C97B2B" />
              <stop offset="100%" stopColor="#8A4B11" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r="44" fill="#FFF9EC" stroke="#E5B96B" strokeWidth="2.5" className="cat-halo-pulse" />
          <ellipse cx="50" cy="80" rx="25" ry="5" fill="#78350F" opacity="0.22" />
          {/* Swaying sugarcane stalk */}
          <g className="cat-sway-left">
            <path d="M26 70 L38 24" stroke="#4D8B31" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M29 58 L33 59 M33 44 L37 45" stroke="#2D5A1C" strokeWidth="1.5" />
          </g>
          {/* Floating Golden Jaggery Cubes */}
          <g className="cat-float-gentle">
            <rect x="42" y="48" width="22" height="20" rx="3.5" fill={`url(#${gudGradId})`} stroke="#5F2E07" strokeWidth="1.3" />
          </g>
          <g className="cat-bob-2">
            <rect x="52" y="34" width="18" height="17" rx="3" fill="#D98B38" stroke="#5F2E07" strokeWidth="1.3" transform="rotate(8 52 34)" />
          </g>
          {/* Bowl of white Boora/Khand */}
          <g className="cat-bob-1">
            <path d="M28 62 C28 74, 52 74, 52 62 Z" fill="#EFEBE0" stroke="#B8A98F" strokeWidth="1.2" />
            <path d="M30 62 Q40 53 50 62 Z" fill="#FFFFFF" />
          </g>
          {/* Sweet crystal glints */}
          <circle cx="67" cy="29" r="2.3" fill="#E5B96B" className="cat-sparkle" />
          <circle cx="38" cy="52" r="1.8" fill="#FFFFFF" className="cat-sparkle-delay" />
        </svg>
      );
    }

    case 'dal': {
      const clayBowlId = `dalClayBowl-${uid}`;
      const toorYellowId = `toorYellow-${uid}`;
      return (
        <svg viewBox="0 0 100 100" style={svgStyle} className={`shrink-0 overflow-visible transition-transform duration-300 ${className}`}>
          <defs>
            <linearGradient id={clayBowlId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#C86A3D" />
              <stop offset="100%" stopColor="#873E1B" />
            </linearGradient>
            <linearGradient id={toorYellowId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F8CB46" />
              <stop offset="100%" stopColor="#E2A50E" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r="44" fill="#FFF8F0" stroke="#E8C3A7" strokeWidth="2.5" className="cat-halo-pulse" />
          <ellipse cx="50" cy="82" rx="24" ry="5" fill="#873E1B" opacity="0.25" />
          {/* Warm rising aroma wisps */}
          <path d="M39 39 Q36 31 41 24" stroke="#E2A50E" strokeWidth="2" strokeLinecap="round" fill="none" className="cat-steam-1" />
          <path d="M51 37 Q54 29 49 22" stroke="#D97706" strokeWidth="2" strokeLinecap="round" fill="none" className="cat-steam-2" />
          <path d="M62 39 Q59 31 64 25" stroke="#E2A50E" strokeWidth="1.8" strokeLinecap="round" fill="none" className="cat-steam-3" />
          <g className="cat-float-gentle">
            <path d="M22 52 C22 76, 78 76, 78 52 C78 48, 22 48, 22 52 Z" fill={`url(#${clayBowlId})`} stroke="#682E12" strokeWidth="2" />
            <ellipse cx="50" cy="50" rx="28" ry="10" fill="#B3582D" stroke="#682E12" strokeWidth="1.5" />
            <ellipse cx="50" cy="48" rx="23" ry="8" fill={`url(#${toorYellowId})`} />
            <circle cx="42" cy="46" r="3" fill="#F8CB46" stroke="#D19807" strokeWidth="0.8" className="cat-bob-1" />
            <circle cx="49" cy="45" r="3.2" fill="#F4B400" stroke="#D19807" strokeWidth="0.8" className="cat-bob-2" />
            <circle cx="56" cy="47" r="2.8" fill="#F8CB46" stroke="#D19807" strokeWidth="0.8" className="cat-bob-3" />
            <circle cx="38" cy="49" r="2.7" fill="#4CAF50" stroke="#2E7D32" strokeWidth="0.8" className="cat-bob-2" />
            <circle cx="61" cy="48" r="2.9" fill="#FF7043" stroke="#D84315" strokeWidth="0.8" className="cat-bob-1" />
          </g>
        </svg>
      );
    }

    case 'rice': {
      const brassBowlId = `brassBowl-${uid}`;
      return (
        <svg viewBox="0 0 100 100" style={svgStyle} className={`shrink-0 overflow-visible transition-transform duration-300 ${className}`}>
          <defs>
            <linearGradient id={brassBowlId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F8CB46" />
              <stop offset="60%" stopColor="#C9940A" />
              <stop offset="100%" stopColor="#8A6300" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r="44" fill="#F4FAF5" stroke="#C2E5D0" strokeWidth="2.5" className="cat-halo-pulse" />
          <ellipse cx="50" cy="82" rx="24" ry="5" fill="#8A6300" opacity="0.25" />
          {/* Steaming fragrant basmati waves */}
          <path d="M38 33 Q34 25 39 18" stroke="#81C784" strokeWidth="2.2" strokeLinecap="round" fill="none" className="cat-steam-1" />
          <path d="M50 31 Q54 23 49 16" stroke="#4CAF50" strokeWidth="2.2" strokeLinecap="round" fill="none" className="cat-steam-2" />
          <path d="M62 33 Q58 25 63 18" stroke="#81C784" strokeWidth="2.2" strokeLinecap="round" fill="none" className="cat-steam-3" />
          <g className="cat-float-gentle">
            <path d="M24 50 C24 74, 76 74, 76 50 C76 46, 24 46, 24 50 Z" fill={`url(#${brassBowlId})`} stroke="#664600" strokeWidth="1.5" />
            <ellipse cx="50" cy="48" rx="26" ry="9" fill="#996E00" />
            <path d="M26 48 C26 34, 74 34, 74 48 Z" fill="#FFFFFF" stroke="#E0E0E0" strokeWidth="1" />
            <ellipse cx="44" cy="43" rx="4" ry="1.4" fill="#FFFDF5" stroke="#D1D5DB" strokeWidth="0.6" transform="rotate(-15 44 43)" className="cat-bob-1" />
            <ellipse cx="52" cy="41" rx="4.5" ry="1.5" fill="#FFFDF5" stroke="#D1D5DB" strokeWidth="0.6" transform="rotate(10 52 41)" className="cat-bob-2" />
            <ellipse cx="58" cy="44" rx="4" ry="1.4" fill="#FFFDF5" stroke="#D1D5DB" strokeWidth="0.6" transform="rotate(-25 58 44)" className="cat-bob-3" />
          </g>
        </svg>
      );
    }

    case 'oils': {
      const oilBottleId = `oilBottleGrad-${uid}`;
      return (
        <svg viewBox="0 0 100 100" style={svgStyle} className={`shrink-0 overflow-visible transition-transform duration-300 ${className}`}>
          <defs>
            <linearGradient id={oilBottleId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFF3C4" />
              <stop offset="30%" stopColor="#F8CB46" />
              <stop offset="80%" stopColor="#E5A611" />
              <stop offset="100%" stopColor="#C98802" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r="44" fill="#FFFBEA" stroke="#F8CB46" strokeWidth="2.5" className="cat-halo-pulse" />
          <ellipse cx="50" cy="85" rx="22" ry="5" fill="#D99E1B" opacity="0.35" />
          <g className="cat-float-gentle">
            <path d="M44 18 L56 18 L54 25 L46 25 Z" fill="#8D5B18" stroke="#5C3806" strokeWidth="1" />
            <rect x="46" y="25" width="8" height="9" fill="#FFF8E1" stroke="#E0C36D" strokeWidth="1" opacity="0.8" />
            <path d="M36 40 C36 34, 46 34, 46 34 L54 34 C54 34, 64 34, 64 40 L65 74 C65 78, 61 80, 50 80 C39 80, 35 78, 35 74 Z" fill={`url(#${oilBottleId})`} stroke="#B8860B" strokeWidth="1.5" />
            {/* Animated golden glass highlight sweep */}
            <rect x="40" y="38" width="4" height="36" rx="2" fill="#FFFFFF" opacity="0.45" className="cat-shimmer" />
            <rect x="42" y="48" width="16" height="18" rx="2" fill="#FFFFFF" opacity="0.95" />
            {/* Pulsing droplet inside emblem */}
            <path d="M50 51 C47 55, 45 61, 50 63 C55 61, 53 55, 50 51 Z" fill="#0C831F" className="cat-sparkle" />
          </g>
          {/* Floating golden oil sparkles */}
          <circle cx="69" cy="36" r="2.2" fill="#F8CB46" className="cat-sparkle-delay" />
        </svg>
      );
    }

    case 'atta': {
      const attaSackId = `attaSackGrad-${uid}`;
      return (
        <svg viewBox="0 0 100 100" style={svgStyle} className={`shrink-0 overflow-visible transition-transform duration-300 ${className}`}>
          <defs>
            <linearGradient id={attaSackId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#EED9B3" />
              <stop offset="60%" stopColor="#DEC294" />
              <stop offset="100%" stopColor="#C4A16C" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r="44" fill="#FBF8EE" stroke="#E2C997" strokeWidth="2.5" className="cat-halo-pulse" />
          <ellipse cx="50" cy="84" rx="26" ry="6" fill="#A88B57" opacity="0.3" />
          {/* Gentle swaying wheat stalks behind flour sack */}
          <g className="cat-sway-left">
            <path d="M27 56 Q22 36 28 24" stroke="#D4A037" strokeWidth="2" strokeLinecap="round" fill="none" />
            <ellipse cx="26" cy="30" rx="2.5" ry="4.5" fill="#E6B951" transform="rotate(-20 26 30)" />
          </g>
          <g className="cat-sway-right">
            <path d="M73 56 Q78 36 72 24" stroke="#D4A037" strokeWidth="2" strokeLinecap="round" fill="none" />
            <ellipse cx="74" cy="30" rx="2.5" ry="4.5" fill="#E6B951" transform="rotate(20 74 30)" />
          </g>
          {/* Rising soft flour dust motes */}
          <circle cx="43" cy="37" r="2" fill="#FFFFFF" stroke="#E2C997" strokeWidth="0.7" className="cat-steam-1" />
          <circle cx="55" cy="35" r="2.2" fill="#FFFFFF" stroke="#E2C997" strokeWidth="0.7" className="cat-steam-2" />
          <g className="cat-float-gentle">
            <path d="M30 54 C30 50, 70 50, 70 54 L67 78 C67 82, 33 82, 33 78 Z" fill={`url(#${attaSackId})`} stroke="#9E7843" strokeWidth="1.5" />
            <ellipse cx="50" cy="52" rx="18" ry="8" fill="#FFFDF5" stroke="#E0D2BC" strokeWidth="1" />
            <path d="M38 52 Q50 42 62 52 Z" fill="#FFFFFF" />
            <rect x="41" y="62" width="18" height="11" rx="2" fill="#0C831F" />
            <text x="50" y="70" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="bold">आटा</text>
          </g>
        </svg>
      );
    }

    case 'spices': {
      const spiceBowlId = `spiceBowl-${uid}`;
      return (
        <svg viewBox="0 0 100 100" style={svgStyle} aria-hidden="true" className={`shrink-0 overflow-visible transition-transform duration-300 ${className}`}>
          <defs>
            <linearGradient id={spiceBowlId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#DDA94D" />
              <stop offset="100%" stopColor="#96601E" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r="44" fill="#FFF7ED" stroke="#E4AD72" strokeWidth="2.5" className="cat-halo-pulse" />
          <ellipse cx="50" cy="81" rx="26" ry="5" fill="#8B4B20" opacity="0.2" />
          {/* A gently swaying red chilli, cinnamon and green cardamom. */}
          <g className="cat-sway-left">
            <path d="M34 33 C33 25 38 22 42 23" stroke="#3E7137" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M34 32 C44 35 41 49 25 56 C30 48 26 39 34 32 Z" fill="#C94B32" stroke="#923422" strokeWidth="1.2" />
            <path d="M34 36 Q37 42 30 49" stroke="#F29A72" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          </g>
          <g className="cat-bob-2">
            <path d="M58 28 L76 43 L71 49 L53 34 Z" fill="#B7763A" stroke="#79451F" strokeWidth="1.3" />
            <path d="M57 31 L74 45 M55 34 L71 47" stroke="#E1AF79" strokeWidth="1.1" />
            <ellipse cx="56" cy="31" rx="4" ry="3" fill="#87502A" transform="rotate(35 56 31)" />
          </g>
          <g className="cat-float-gentle">
            <path d="M24 57 C25 78 75 78 76 57 Z" fill={`url(#${spiceBowlId})`} stroke="#81551E" strokeWidth="1.5" />
            <ellipse cx="50" cy="56" rx="26" ry="8" fill="#BC8B39" stroke="#81551E" strokeWidth="1.3" />
            <path d="M28 56 Q39 34 53 54 Z" fill="#E9AD26" stroke="#C58A14" strokeWidth="0.8" />
            <path d="M48 55 Q62 39 73 56 Z" fill="#C65C31" stroke="#A34226" strokeWidth="0.8" />
            <path d="M34 51 Q39 44 44 49" stroke="#F7CD62" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          </g>
          <g className="cat-bob-1">
            <ellipse cx="73" cy="70" rx="4" ry="6" transform="rotate(35 73 70)" fill="#88A351" stroke="#526C2F" strokeWidth="1" />
            <path d="M70 74 L76 66" stroke="#526C2F" strokeWidth="0.8" />
          </g>
          <circle cx="29" cy="72" r="2" fill="#534032" className="cat-bob-3" />
          <circle cx="33" cy="76" r="1.7" fill="#6E4C2E" className="cat-bob-2" />
          <circle cx="50" cy="25" r="2" fill="#E4AD72" className="cat-sparkle" />
        </svg>
      );
    }

    case 'hing-digestives':
      return (
        <svg viewBox="0 0 100 100" style={svgStyle} className={`shrink-0 overflow-visible transition-transform duration-300 ${className}`}>
          <circle cx="50" cy="50" r="44" fill="#FFF7EE" stroke="#E0A96D" strokeWidth="2.5" className="cat-halo-pulse" />
          <ellipse cx="50" cy="82" rx="22" ry="5" fill="#78350F" opacity="0.25" />
          {/* Aromatic Hing essence wafting from lid */}
          <path d="M43 22 Q40 16 45 11" stroke="#D9943B" strokeWidth="1.8" strokeLinecap="round" fill="none" className="cat-steam-1" />
          <path d="M56 22 Q59 16 54 11" stroke="#2E5A27" strokeWidth="1.8" strokeLinecap="round" fill="none" className="cat-steam-2" />
          {/* Gently animated Apothecary Hing Jar */}
          <g className="cat-jar-wiggle">
            <rect x="33" y="34" width="34" height="40" rx="7" fill="#D9943B" stroke="#7C4D12" strokeWidth="1.8" />
            <rect x="37" y="25" width="26" height="9" rx="3" fill="#2E5A27" stroke="#1B3B16" strokeWidth="1.2" />
            <rect x="39" y="45" width="22" height="18" rx="3" fill="#FFFDF5" stroke="#2E5A27" strokeWidth="1.2" />
            <text x="50" y="57" textAnchor="middle" fill="#2E5A27" fontSize="8.5" fontWeight="bold">हींग</text>
          </g>
          {/* Natural resin crumbs */}
          <circle cx="68" cy="70" r="4" fill="#B97729" stroke="#784212" strokeWidth="0.8" className="cat-bob-1" />
          <circle cx="74" cy="74" r="3" fill="#C98A3A" stroke="#784212" strokeWidth="0.8" className="cat-bob-2" />
        </svg>
      );

    default:
      return null;
  }
};
