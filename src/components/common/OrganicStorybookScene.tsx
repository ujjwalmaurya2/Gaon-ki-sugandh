import React from 'react';
import './SignInStorybook.css';

interface OrganicStorybookSceneProps {
  variant?: 'hero' | 'compact';
}

/**
 * Handcrafted SVG storybook scene inspired by Gaon Ki Sugandh's organic Indian
 * village harvest: golden sun, terraced botanical fields, swaying wheat stalks,
 * floating leaves, and a friendly farmer carrying a woven produce basket.
 */
export const OrganicStorybookScene: React.FC<OrganicStorybookSceneProps> = ({
  variant = 'hero',
}) => {
  if (variant === 'compact') {
    return (
      <div
        aria-hidden="true"
        className="relative w-full h-24 overflow-hidden rounded-t-3xl bg-gradient-to-b from-[#FFF9EF] via-[#F7EEDB] to-[#EDE1CD] border-b border-[#EDE1CD]"
      >
        <svg
          viewBox="0 0 400 110"
          className="w-full h-full"
          preserveAspectRatio="xMidYMax slice"
        >
          {/* Warm smiling sun */}
          <g className="gks-animate-sun">
            <circle cx="322" cy="34" r="22" fill="#D9AE55" opacity="0.22" />
            <circle cx="322" cy="34" r="15" fill="#D9AE55" />
            <circle cx="317" cy="32" r="1.4" fill="#79563C" />
            <circle cx="327" cy="32" r="1.4" fill="#79563C" />
            <path
              d="M318 37 Q322 41 326 37"
              stroke="#79563C"
              strokeWidth="1.5"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Floating botanical leaves */}
          <g className="gks-animate-leaf">
            <path
              d="M72 28 C78 20, 88 22, 86 30 C80 34, 73 32, 72 28 Z"
              fill="#64864A"
              opacity="0.75"
            />
            <path
              d="M250 22 C256 16, 264 19, 261 26 C256 29, 251 26, 250 22 Z"
              fill="#234B32"
              opacity="0.55"
            />
          </g>

          {/* Layered rolling organic hills */}
          <path
            d="M0 78 Q95 48 195 72 T400 66 L400 110 L0 110 Z"
            fill="#64864A"
            opacity="0.35"
          />
          <path
            d="M0 88 Q130 62 250 84 T400 78 L400 110 L0 110 Z"
            fill="#234B32"
            opacity="0.88"
          />

          {/* Swaying wheat stalks */}
          <g className="gks-animate-sway">
            <path d="M36 96 Q38 72 42 54" stroke="#D9AE55" strokeWidth="2" fill="none" strokeLinecap="round" />
            <ellipse cx="40" cy="58" rx="3.2" ry="5.5" transform="rotate(-18 40 58)" fill="#D9AE55" />
            <ellipse cx="44" cy="64" rx="3" ry="5" transform="rotate(20 44 64)" fill="#D9AE55" />
            <ellipse cx="38" cy="68" rx="2.8" ry="4.5" transform="rotate(-15 38 68)" fill="#E7C677" />
          </g>
          <g className="gks-animate-sway-reverse">
            <path d="M364 98 Q361 74 358 58" stroke="#D9AE55" strokeWidth="2" fill="none" strokeLinecap="round" />
            <ellipse cx="359" cy="62" rx="3" ry="5" transform="rotate(15 359 62)" fill="#D9AE55" />
            <ellipse cx="355" cy="68" rx="2.8" ry="4.5" transform="rotate(-18 355 68)" fill="#E7C677" />
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="relative w-full h-44 overflow-hidden rounded-2xl bg-gradient-to-b from-[#FFF9EF] via-[#F6EBDA] to-[#EDE1CD] border border-[#E3D3B8]"
    >
      <svg
        viewBox="0 0 360 185"
        className="w-full h-full"
        preserveAspectRatio="xMidYMax slice"
      >
        {/* Warm smiling sun */}
        <g className="gks-animate-sun">
          <circle cx="288" cy="46" r="32" fill="#D9AE55" opacity="0.18" />
          <circle cx="288" cy="46" r="21" fill="#D9AE55" />
          <circle cx="281" cy="43" r="1.7" fill="#79563C" />
          <circle cx="295" cy="43" r="1.7" fill="#79563C" />
          <path
            d="M282 50 Q288 55 294 50"
            stroke="#79563C"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
        </g>

        {/* Soft drifting botanical leaves & seeds */}
        <g className="gks-animate-leaf">
          <path
            d="M46 42 C54 32, 68 34, 65 45 C58 50, 48 48, 46 42 Z"
            fill="#64864A"
            opacity="0.72"
          />
          <path
            d="M196 30 C203 22, 214 25, 211 33 C205 37, 198 35, 196 30 Z"
            fill="#234B32"
            opacity="0.52"
          />
          <circle cx="132" cy="48" r="2.2" fill="#D9AE55" opacity="0.8" />
          <circle cx="236" cy="58" r="1.8" fill="#64864A" opacity="0.7" />
        </g>

        {/* Distant & foreground terraced organic hills */}
        <path
          d="M0 124 Q85 88 180 112 T360 104 L360 185 L0 185 Z"
          fill="#64864A"
          opacity="0.34"
        />
        <path
          d="M0 140 Q105 108 215 132 T360 124 L360 185 L0 185 Z"
          fill="#64864A"
          opacity="0.65"
        />
        <path
          d="M0 156 Q140 132 260 150 T360 144 L360 185 L0 185 Z"
          fill="#234B32"
        />

        {/* Swaying golden wheat & mustard stalks on left */}
        <g className="gks-animate-sway">
          <path d="M44 166 Q47 125 53 96" stroke="#D9AE55" strokeWidth="2.3" fill="none" strokeLinecap="round" />
          <ellipse cx="50" cy="102" rx="4" ry="7" transform="rotate(-18 50 102)" fill="#D9AE55" />
          <ellipse cx="56" cy="110" rx="3.8" ry="6.5" transform="rotate(20 56 110)" fill="#D9AE55" />
          <ellipse cx="47" cy="118" rx="3.5" ry="6" transform="rotate(-16 47 118)" fill="#E7C677" />
          <ellipse cx="54" cy="126" rx="3.2" ry="5.5" transform="rotate(18 54 126)" fill="#E7C677" />
        </g>
        <g className="gks-animate-sway-reverse">
          <path d="M72 170 Q70 136 67 112" stroke="#E7C677" strokeWidth="2" fill="none" strokeLinecap="round" />
          <ellipse cx="68" cy="117" rx="3.4" ry="6" transform="rotate(16 68 117)" fill="#D9AE55" />
          <ellipse cx="63" cy="126" rx="3.2" ry="5.5" transform="rotate(-18 63 126)" fill="#E7C677" />
        </g>

        {/* Friendly illustrated farmer with woven harvest basket */}
        <g className="gks-animate-farmer">
          {/* Body / kurta */}
          <path
            d="M160 158 C160 132, 198 132, 198 158 Z"
            fill="#FFF9EF"
            stroke="#79563C"
            strokeWidth="1.5"
          />
          {/* Earth-brown gamcha / sash */}
          <path
            d="M167 138 Q179 148 191 138"
            stroke="#64864A"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          {/* Head */}
          <circle cx="179" cy="118" r="12" fill="#E8B88A" />
          {/* Friendly eyes & smile */}
          <circle cx="175" cy="117" r="1.3" fill="#292D25" />
          <circle cx="183" cy="117" r="1.3" fill="#292D25" />
          <path
            d="M175 122 Q179 125.5 183 122"
            stroke="#79563C"
            strokeWidth="1.4"
            strokeLinecap="round"
            fill="none"
          />
          {/* Traditional turban (pagdi) */}
          <path
            d="M165 113 C166 99, 192 99, 193 113 C186 110, 172 110, 165 113 Z"
            fill="#D9AE55"
          />
          <path
            d="M167 110 Q179 104 191 110"
            stroke="#79563C"
            strokeWidth="1.2"
            fill="none"
          />
          {/* Woven harvest basket */}
          <path
            d="M193 136 L225 136 L219 156 L199 156 Z"
            fill="#C9965B"
            stroke="#79563C"
            strokeWidth="1.4"
          />
          <line x1="196" y1="143" x2="222" y2="143" stroke="#79563C" strokeWidth="1" opacity="0.7" />
          <line x1="198" y1="150" x2="220" y2="150" stroke="#79563C" strokeWidth="1" opacity="0.7" />
          {/* Fresh produce in basket */}
          <circle cx="204" cy="133" r="5" fill="#64864A" />
          <circle cx="212" cy="132" r="5.5" fill="#D9AE55" />
          <circle cx="218" cy="134" r="4" fill="#234B32" />
        </g>

        {/* Swaying right-side botanical leaves */}
        <g className="gks-animate-sway-reverse">
          <path d="M318 164 Q314 132 308 108" stroke="#64864A" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <ellipse cx="309" cy="112" rx="4" ry="7" transform="rotate(-18 309 112)" fill="#64864A" />
          <ellipse cx="316" cy="122" rx="3.8" ry="6.5" transform="rotate(22 316 122)" fill="#D9AE55" />
        </g>
      </svg>
    </div>
  );
};
