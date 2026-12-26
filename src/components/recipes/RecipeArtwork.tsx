import type { ReactNode } from 'react';
import type { Recipe } from '../../types';
import { normalizeText } from './recipeMeta';

export type CulinaryAtmosphere =
  | 'latte-caramel'
  | 'berry-cream'
  | 'grill-ember'
  | 'herb-golden'
  | 'coastal-fresh'
  | 'cocoa-velvet';

export type ArtworkVariant = 'carousel' | 'catalog' | 'hero' | 'thumbnail';

interface RecipeArtworkProps {
  recipe: Recipe;
  variant: ArtworkVariant;
  className?: string;
  topLeftOverlay?: ReactNode;
  topRightOverlay?: ReactNode;
  bottomOverlay?: ReactNode;
}

interface AtmospherePalette {
  baseGradient: string;
  spotlight: string;
  secondaryGlow: string;
  ringFill: string;
  ringStroke: string;
}

const ATMOSPHERE_PALETTES: Record<CulinaryAtmosphere, AtmospherePalette> = {
  'latte-caramel': {
    baseGradient:
      'linear-gradient(135deg, #92400E 0%, #D97706 48%, #F59E0B 100%)',
    spotlight:
      'radial-gradient(circle at 78% 26%, rgba(254, 243, 199, 0.40) 0%, rgba(254, 243, 199, 0) 58%)',
    secondaryGlow:
      'radial-gradient(circle at 16% 84%, rgba(120, 53, 15, 0.45) 0%, transparent 55%)',
    ringFill: 'rgba(69, 26, 3, 0.34)',
    ringStroke: 'rgba(254, 243, 199, 0.38)',
  },
  'berry-cream': {
    baseGradient:
      'linear-gradient(135deg, #9D174D 0%, #E11D48 50%, #FB7185 100%)',
    spotlight:
      'radial-gradient(circle at 76% 24%, rgba(255, 228, 230, 0.38) 0%, rgba(255, 228, 230, 0) 58%)',
    secondaryGlow:
      'radial-gradient(circle at 18% 82%, rgba(131, 24, 67, 0.42) 0%, transparent 55%)',
    ringFill: 'rgba(80, 7, 36, 0.34)',
    ringStroke: 'rgba(255, 228, 230, 0.38)',
  },
  'grill-ember': {
    baseGradient:
      'linear-gradient(135deg, #9A3412 0%, #EA580C 50%, #F59E0B 100%)',
    spotlight:
      'radial-gradient(circle at 76% 26%, rgba(255, 237, 213, 0.36) 0%, rgba(255, 237, 213, 0) 58%)',
    secondaryGlow:
      'radial-gradient(circle at 15% 86%, rgba(124, 45, 18, 0.48) 0%, transparent 55%)',
    ringFill: 'rgba(67, 20, 7, 0.34)',
    ringStroke: 'rgba(255, 237, 213, 0.36)',
  },
  'herb-golden': {
    baseGradient:
      'linear-gradient(135deg, #065F46 0%, #059669 50%, #34D399 100%)',
    spotlight:
      'radial-gradient(circle at 78% 26%, rgba(236, 253, 245, 0.34) 0%, rgba(236, 253, 245, 0) 58%)',
    secondaryGlow:
      'radial-gradient(circle at 14% 85%, rgba(6, 78, 59, 0.45) 0%, transparent 55%)',
    ringFill: 'rgba(2, 44, 34, 0.34)',
    ringStroke: 'rgba(209, 250, 229, 0.38)',
  },
  'coastal-fresh': {
    baseGradient:
      'linear-gradient(135deg, #075985 0%, #0284C7 52%, #22D3EE 100%)',
    spotlight:
      'radial-gradient(circle at 76% 24%, rgba(224, 242, 254, 0.38) 0%, rgba(224, 242, 254, 0) 58%)',
    secondaryGlow:
      'radial-gradient(circle at 16% 85%, rgba(12, 74, 110, 0.44) 0%, transparent 55%)',
    ringFill: 'rgba(8, 47, 73, 0.34)',
    ringStroke: 'rgba(224, 242, 254, 0.38)',
  },
  'cocoa-velvet': {
    baseGradient:
      'linear-gradient(135deg, #451A03 0%, #7C2D12 48%, #C2410C 100%)',
    spotlight:
      'radial-gradient(circle at 76% 26%, rgba(254, 215, 170, 0.32) 0%, rgba(254, 215, 170, 0) 58%)',
    secondaryGlow:
      'radial-gradient(circle at 14% 84%, rgba(59, 29, 20, 0.55) 0%, transparent 58%)',
    ringFill: 'rgba(38, 15, 4, 0.38)',
    ringStroke: 'rgba(254, 215, 170, 0.34)',
  },
};

export function getCulinaryAtmosphere(recipe: Recipe): CulinaryAtmosphere {
  const title = normalizeText(recipe.title);

  // 1. Coastal Fresh — atum / wraps frios leves
  if (recipe.proteinSource === 'atum' || title.includes('atum')) {
    return 'coastal-fresh';
  }

  // 2. Berry Cream — frutas vermelhas, morango, danoninho, smoothie tropical
  if (
    title.includes('morango') ||
    title.includes('danoninho') ||
    title.includes('smoothie') ||
    title.includes('frutas vermelhas')
  ) {
    return 'berry-cream';
  }

  // 3. Cocoa Velvet — mocha, chocolate, bolinho de caneca, paçoca cremosa
  if (
    title.includes('mocha') ||
    title.includes('bolinho') ||
    title.includes('caneca') ||
    title.includes('pacoca') ||
    title.includes('cacau') ||
    title.includes('chocolate')
  ) {
    return 'cocoa-velvet';
  }

  // 4. Latte Caramel — vitaminas, café gelado, panqueca doce de banana
  if (
    recipe.vibes.includes('bebivel') ||
    title.includes('coffee') ||
    title.includes('cafe') ||
    title.includes('vitamina') ||
    (recipe.vibes.includes('doce') && recipe.slot === 'breakfast')
  ) {
    return 'latte-caramel';
  }

  // 5. Herb Golden — crepioca, macarrão cremoso, panqueca salgada, omelete, strogonoff
  if (
    title.includes('crepioca') ||
    title.includes('macarrao') ||
    title.includes('strogonoff') ||
    title.includes('panqueca salgada') ||
    title.includes('omelete')
  ) {
    return 'herb-golden';
  }

  // 6. Grill Ember — lanches prensados, burgers, pizza, quesadilla, burrito, carne
  if (
    recipe.fastFoodCravingKiller ||
    recipe.proteinSource === 'carne' ||
    recipe.equipment.includes('sanduicheira') ||
    recipe.vibes.includes('lanche')
  ) {
    return 'grill-ember';
  }

  return recipe.vibes.includes('doce') ? 'berry-cream' : 'herb-golden';
}

function AtmosphereSvgMotif({
  atmosphere,
}: {
  atmosphere: CulinaryAtmosphere;
}) {
  switch (atmosphere) {
    case 'latte-caramel':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 320 180"
          fill="none"
          className="absolute inset-0 w-full h-full opacity-[0.22] pointer-events-none"
          preserveAspectRatio="xMidYMid slice"
        >
          <path
            d="M-20 130 C 45 70, 115 160, 195 95 C 245 55, 290 80, 340 42"
            stroke="#FFFBEB"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M-10 155 C 60 102, 130 175, 215 115 C 265 80, 300 105, 345 72"
            stroke="#FFFBEB"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.7"
          />
          <circle cx="52" cy="44" r="14" stroke="#FFFBEB" strokeWidth="1.5" />
          <circle cx="78" cy="26" r="5" fill="#FFFBEB" opacity="0.6" />
          <circle cx="155" cy="36" r="3.5" fill="#FFFBEB" opacity="0.55" />
        </svg>
      );

    case 'berry-cream':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 320 180"
          fill="none"
          className="absolute inset-0 w-full h-full opacity-[0.22] pointer-events-none"
          preserveAspectRatio="xMidYMid slice"
        >
          <circle cx="48" cy="48" r="28" stroke="#FFF1F2" strokeWidth="1.5" />
          <circle cx="48" cy="48" r="16" stroke="#FFF1F2" strokeWidth="1" opacity="0.6" />
          <path
            d="M115 24 C 138 22, 152 38, 146 58 C 126 60, 112 44, 115 24 Z"
            stroke="#FFF1F2"
            strokeWidth="1.6"
          />
          <path
            d="M115 24 L 146 58"
            stroke="#FFF1F2"
            strokeWidth="1"
            opacity="0.7"
          />
          <circle cx="176" cy="132" r="9" fill="#FFF1F2" opacity="0.35" />
          <circle cx="198" cy="144" r="4.5" fill="#FFF1F2" opacity="0.55" />
          <circle cx="88" cy="126" r="5" fill="#FFF1F2" opacity="0.45" />
        </svg>
      );

    case 'grill-ember':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 320 180"
          fill="none"
          className="absolute inset-0 w-full h-full opacity-[0.2] pointer-events-none"
          preserveAspectRatio="xMidYMid slice"
        >
          <g stroke="#FFF7ED" strokeWidth="3.5" strokeLinecap="round">
            <line x1="-10" y1="62" x2="88" y2="-16" />
            <line x1="-10" y1="96" x2="128" y2="-16" />
            <line x1="-10" y1="130" x2="168" y2="-16" />
            <line x1="20" y1="142" x2="196" y2="-4" opacity="0.65" />
          </g>
          <circle cx="164" cy="134" r="3" fill="#FFEDD5" opacity="0.7" />
          <circle cx="182" cy="116" r="2" fill="#FFEDD5" opacity="0.6" />
          <circle cx="290" cy="40" r="3.5" fill="#FFEDD5" opacity="0.65" />
        </svg>
      );

    case 'herb-golden':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 320 180"
          fill="none"
          className="absolute inset-0 w-full h-full opacity-[0.22] pointer-events-none"
          preserveAspectRatio="xMidYMid slice"
        >
          <path
            d="M28 148 C 44 102, 76 64, 128 32"
            stroke="#ECFDF5"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M58 106 C 36 92, 34 66, 56 54 C 76 68, 76 92, 58 106 Z"
            stroke="#ECFDF5"
            strokeWidth="1.5"
          />
          <path
            d="M88 70 C 92 44, 114 34, 134 44 C 128 66, 108 76, 88 70 Z"
            stroke="#ECFDF5"
            strokeWidth="1.5"
          />
          <path
            d="M72 114 C 98 108, 116 122, 112 144 C 88 146, 72 132, 72 114 Z"
            stroke="#ECFDF5"
            strokeWidth="1.4"
            opacity="0.75"
          />
        </svg>
      );

    case 'coastal-fresh':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 320 180"
          fill="none"
          className="absolute inset-0 w-full h-full opacity-[0.22] pointer-events-none"
          preserveAspectRatio="xMidYMid slice"
        >
          <circle cx="62" cy="56" r="30" stroke="#F0F9FF" strokeWidth="1.6" />
          <circle cx="62" cy="56" r="22" stroke="#F0F9FF" strokeWidth="1" strokeDasharray="3 4" />
          <line x1="62" y1="30" x2="62" y2="82" stroke="#F0F9FF" strokeWidth="1" opacity="0.65" />
          <line x1="36" y1="56" x2="88" y2="56" stroke="#F0F9FF" strokeWidth="1" opacity="0.65" />
          <path
            d="M-10 132 Q 35 112, 80 132 T 170 132 T 260 132 T 340 132"
            stroke="#F0F9FF"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M-10 148 Q 35 128, 80 148 T 170 148 T 260 148"
            stroke="#F0F9FF"
            strokeWidth="1.2"
            opacity="0.6"
          />
        </svg>
      );

    case 'cocoa-velvet':
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 320 180"
          fill="none"
          className="absolute inset-0 w-full h-full opacity-[0.22] pointer-events-none"
          preserveAspectRatio="xMidYMid slice"
        >
          <path
            d="M-20 40 C 50 110, 120 10, 195 85 C 245 135, 290 75, 340 108"
            stroke="#FFEDD5"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M-20 68 C 50 138, 120 38, 195 113 C 245 163, 290 103, 340 136"
            stroke="#FFEDD5"
            strokeWidth="1.2"
            opacity="0.65"
          />
          <ellipse
            cx="64"
            cy="128"
            rx="16"
            ry="11"
            transform="rotate(-24 64 128)"
            stroke="#FFEDD5"
            strokeWidth="1.5"
          />
          <path
            d="M52 134 C 60 128, 68 128, 76 122"
            stroke="#FFEDD5"
            strokeWidth="1.2"
          />
        </svg>
      );
  }
}

export function RecipeArtwork({
  recipe,
  variant,
  className = '',
  topLeftOverlay,
  topRightOverlay,
  bottomOverlay,
}: RecipeArtworkProps) {
  const atmosphere = getCulinaryAtmosphere(recipe);
  const palette = ATMOSPHERE_PALETTES[atmosphere];

  // Crisp compact 72x72 / 76x76 rounded-square thumbnail for catalog rows
  // Zero backdrop-filter, zero overflowing overlays
  if (variant === 'thumbnail') {
    return (
      <div
        aria-hidden="true"
        className={`relative overflow-hidden select-none flex items-center justify-center rounded-[18px] ${
          className || 'w-[72px] h-[72px]'
        }`}
        style={{
          background: palette.baseGradient,
          boxShadow: 'inset 0 0 0 0.5px rgba(255, 255, 255, 0.22)',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: palette.spotlight }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: palette.secondaryGlow }}
        />
        <div
          className="relative flex items-center justify-center w-[50px] h-[50px] rounded-full"
          style={{
            backgroundColor: palette.ringFill,
            border: `1px solid ${palette.ringStroke}`,
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,0.32), 0 6px 14px -4px rgba(0,0,0,0.35)',
          }}
        >
          <span className="text-[28px] leading-none">{recipe.emoji}</span>
        </div>
      </div>
    );
  }

  const isHero = variant === 'hero';
  const isCarousel = variant === 'carousel';

  // Anchored cleanly in lower-right so top-corner favorite/plan/close buttons NEVER collide
  const dishPositionClass = isHero
    ? 'right-4 bottom-4 w-[100px] h-[100px]'
    : isCarousel
      ? 'right-3.5 bottom-3 w-[74px] h-[74px]'
      : 'right-3.5 bottom-3 w-[72px] h-[72px]';

  const emojiSizeClass = isHero
    ? 'text-[48px]'
    : isCarousel
      ? 'text-[36px]'
      : 'text-[34px]';

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{ background: palette.baseGradient }}
    >
      {/* Studio Spotlight & Ambient Depth */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: palette.spotlight }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: palette.secondaryGlow }}
      />

      {/* Bespoke Culinary Studio SVG Motif */}
      <AtmosphereSvgMotif atmosphere={atmosphere} />

      {/* Elevated Studio Dish Medallion — crisp tinted surface, ZERO backdrop-filter */}
      <div
        aria-hidden="true"
        className={`absolute pointer-events-none flex items-center justify-center rounded-full ${dishPositionClass}`}
        style={{
          backgroundColor: palette.ringFill,
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.34), 0 12px 24px -6px rgba(0,0,0,0.38)',
          border: `1px solid ${palette.ringStroke}`,
        }}
      >
        {/* Inner Ceramic Rim */}
        <div
          className="absolute inset-[8px] rounded-full"
          style={{
            border: '1px solid rgba(255,255,255,0.20)',
            background:
              'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.02) 72%)',
          }}
        />
        <span className={`relative leading-none ${emojiSizeClass}`}>
          {recipe.emoji}
        </span>
      </div>

      {/* Bottom Readability Scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: isHero
            ? 'linear-gradient(to top, rgba(9, 11, 14, 0.86) 0%, rgba(9, 11, 14, 0.30) 54%, rgba(9, 11, 14, 0.14) 100%)'
            : 'linear-gradient(to top, rgba(9, 11, 14, 0.72) 0%, rgba(9, 11, 14, 0.12) 55%, transparent 100%)',
        }}
      />

      {/* Top Overlays */}
      {(topLeftOverlay || topRightOverlay) && (
        <div
          className={`absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 ${
            isHero ? 'px-4 pt-5' : 'px-2.5 pt-2.5'
          }`}
        >
          <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
            {topLeftOverlay}
          </div>
          <div className="shrink-0 flex items-center gap-1.5">
            {topRightOverlay}
          </div>
        </div>
      )}

      {/* Bottom Overlay */}
      {bottomOverlay && (
        <div
          className={`absolute inset-x-0 bottom-0 z-10 ${
            isHero ? 'px-5 pb-4' : 'px-3 pb-2.5'
          }`}
        >
          {bottomOverlay}
        </div>
      )}
    </div>
  );
}
