import React from 'react';
import type { CatalogProduct } from '../utils/commerceRules';

interface CoverArtworkProps {
  product: CatalogProduct;
  className?: string;
  compact?: boolean;
}

export function formatCleanTitle(rawTitle: string): string {
  return rawTitle.replace(/^\[Sample (Course|Book|Storybook)\]\s*/i, '').trim();
}

interface SubjectPalette {
  surface: string;
  accent: string;
  inkLight: string;
  motifStroke: string;
  band: string;
}

function getSubjectPalette(category: string): SubjectPalette {
  const key = category.toLowerCase();
  if (key.includes('python')) {
    return {
      surface: '#193556',
      accent: '#D9A441',
      inkLight: '#F6F1E6',
      motifStroke: '#E6C273',
      band: '#122740',
    };
  }
  if (key.includes('django')) {
    return {
      surface: '#1C4438',
      accent: '#D5A753',
      inkLight: '#F4F3EC',
      motifStroke: '#8FC3AE',
      band: '#133128',
    };
  }
  if (key.includes('react') || key.includes('javascript') || key.includes('html') || key.includes('css')) {
    return {
      surface: '#1F3A5F',
      accent: '#59B4B8',
      inkLight: '#F5F7FA',
      motifStroke: '#92D3D6',
      band: '#152A47',
    };
  }
  if (key.includes('aws') || key.includes('devops')) {
    return {
      surface: '#6B3220',
      accent: '#E3B469',
      inkLight: '#FAF3EA',
      motifStroke: '#E8B88A',
      band: '#4E2215',
    };
  }
  if (key.includes('agentic')) {
    return {
      surface: '#3A234E',
      accent: '#DEAC5A',
      inkLight: '#F8F4FA',
      motifStroke: '#C8A5E0',
      band: '#281638',
    };
  }
  if (key.includes('genai') || key.includes('ai')) {
    return {
      surface: '#124952',
      accent: '#E2B45A',
      inkLight: '#F3F8F8',
      motifStroke: '#82C8CF',
      band: '#0B353C',
    };
  }
  return {
    surface: '#1E344D',
    accent: '#C99A45',
    inkLight: '#F7F4EE',
    motifStroke: '#9CB8D4',
    band: '#142437',
  };
}

/**
 * Renders editorial educational-publisher artwork for all catalogue items:
 * 1. Recorded Courses -> Landscape editorial thumbnail plate with subject colour & geometric illustration
 * 2. Engineering Books -> Original portrait (3:4) publisher hardcover jacket on warm ivory paper matting
 * 3. Children's Storybooks -> Original portrait (3:4) illustrated storybook cover on warm cream paper
 */
export const CoverArtwork: React.FC<CoverArtworkProps> = ({
  product,
  className = '',
  compact = false,
}) => {
  const isCourse = product.type === 'course';
  const isStorybook = product.type === 'storybook';
  const cleanTitle = formatCleanTitle(product.title);
  const palette = getSubjectPalette(product.category);

  if (compact) {
    return (
      <div
        role="img"
        aria-label={`Artwork for ${cleanTitle}`}
        className={`relative overflow-hidden select-none flex flex-col justify-between p-2.5 ${className}`}
        style={{ backgroundColor: palette.surface, color: palette.inkLight }}
      >
        <div
          className="absolute top-0 inset-x-0 h-[3px]"
          style={{ backgroundColor: palette.accent }}
        />
        <span
          className="text-[10px] font-mono-tabular uppercase tracking-wider font-semibold truncate pt-0.5"
          style={{ color: palette.accent }}
        >
          {product.category}
        </span>
        <div className="flex items-center justify-between gap-1">
          <span className="font-mono-tabular text-[10px] opacity-90 truncate">
            {isCourse ? product.duration : product.language}
          </span>
          {isCourse && (
            <span
              className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: palette.accent, color: palette.band }}
            >
              <svg viewBox="0 0 12 12" className="w-2 h-2 fill-current ml-0.5" aria-hidden="true">
                <polygon points="2,1 11,6 2,11" />
              </svg>
            </span>
          )}
        </div>
      </div>
    );
  }

  // 1. RECORDED COURSE THUMBNAIL (Landscape framing)
  if (isCourse) {
    return (
      <div
        className={`relative overflow-hidden select-none flex flex-col justify-between p-4 sm:p-5 ${className}`}
        style={{ backgroundColor: palette.surface, color: palette.inkLight }}
        role="img"
        aria-label={`Course artwork for ${cleanTitle}`}
      >
        {/* Subtle geometric editorial linework */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none opacity-25"
          viewBox="0 0 480 300"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <circle cx="408" cy="78" r="96" stroke={palette.motifStroke} strokeWidth="1.2" />
          <circle
            cx="408"
            cy="78"
            r="64"
            stroke={palette.accent}
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <line x1="28" y1="242" x2="452" y2="242" stroke={palette.motifStroke} strokeWidth="0.8" />
          <rect
            x="332"
            y="148"
            width="110"
            height="72"
            rx="4"
            stroke={palette.motifStroke}
            strokeWidth="1"
          />
          <line x1="348" y1="168" x2="424" y2="168" stroke={palette.accent} strokeWidth="1.2" />
          <line x1="348" y1="184" x2="404" y2="184" stroke={palette.motifStroke} strokeWidth="1" />
          <line x1="348" y1="200" x2="416" y2="200" stroke={palette.motifStroke} strokeWidth="1" />
        </svg>

        {/* Top hairline accent rule */}
        <div
          className="absolute top-0 inset-x-0 h-1"
          style={{ backgroundColor: palette.accent }}
        />

        {/* Top Subject & Duration Line */}
        <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] font-medium tracking-wide">
          <span style={{ color: palette.accent }} className="truncate">
            {product.category}
          </span>
          <span className="font-mono-tabular opacity-90 shrink-0">{product.duration}</span>
        </div>

        {/* Center Editorial Title */}
        <div className="relative z-10 my-auto py-3 pr-10">
          <p className="font-display text-base sm:text-lg font-semibold leading-snug line-clamp-3">
            {cleanTitle}
          </p>
        </div>

        {/* Bottom Attribution & Subtle Play Indicator */}
        <div className="relative z-10 flex items-center justify-between gap-3 pt-2.5 border-t border-white/15 text-[11px]">
          <span className="opacity-90 truncate">{product.authorOrInstructor}</span>
          <span className="inline-flex items-center gap-1.5 font-medium shrink-0">
            <span
              className="w-6 h-6 rounded-full flex items-center justify-center"
              style={{ backgroundColor: palette.accent, color: '#10243E' }}
              aria-hidden="true"
            >
              <svg className="w-2.5 h-2.5 fill-current ml-0.5" viewBox="0 0 24 24">
                <polygon points="6,4 20,12 6,20" />
              </svg>
            </span>
            <span>Recorded course</span>
          </span>
        </div>
      </div>
    );
  }

  // 2. CHILDREN'S STORYBOOK COVER (Original portrait 3:4 proportions on warm ivory matting)
  if (isStorybook) {
    return (
      <div
        className={`relative overflow-hidden select-none bg-[#F3EDE2] flex items-center justify-center p-5 ${className}`}
        role="img"
        aria-label={`Storybook cover for ${cleanTitle}`}
      >
        <div className="relative w-full max-w-[190px] aspect-[3/4] rounded-r-md rounded-l-xs bg-[#1E3A5F] text-[#FAF7F2] shadow-[0_14px_26px_-10px_rgba(16,36,62,0.42)] flex overflow-hidden border border-[#10243E]/20">
          {/* Spine */}
          <div className="w-3 bg-[#122640] border-r border-white/15 shrink-0" />
          {/* Front Cover */}
          <div className="flex-1 p-3.5 flex flex-col justify-between relative overflow-hidden">
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none opacity-40"
              viewBox="0 0 180 240"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="136" cy="54" r="20" stroke="#E5B95C" strokeWidth="1.4" />
              <circle cx="42" cy="40" r="2" fill="#E5B95C" />
              <circle cx="88" cy="28" r="1.5" fill="#E5B95C" />
              <path
                d="M16 218 V126 A74 74 0 0 1 164 126 V218"
                stroke="#E5B95C"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            </svg>
            <div className="relative z-10 text-[10px] tracking-wide text-[#E5B95C] font-medium">
              Satya’s Education
            </div>
            <div className="relative z-10 my-auto">
              <p className="font-display text-sm font-semibold leading-snug line-clamp-4">
                {cleanTitle}
              </p>
              <p className="text-[11px] opacity-85 mt-2">{product.authorOrInstructor}</p>
            </div>
            <div className="relative z-10 pt-2 border-t border-white/15 flex items-center justify-between text-[10px] opacity-90">
              <span>{product.language}</span>
              <span>{product.level}</span>
            </div>
          </div>
          {/* Fore-edge */}
          <div className="w-1.5 bg-[#E7DEC9] shrink-0" />
        </div>
      </div>
    );
  }

  // 3. ENGINEERING BOOK COVER (Original portrait 3:4 proportions on warm ivory matting)
  return (
    <div
      className={`relative overflow-hidden select-none bg-[#F3EDE2] flex items-center justify-center p-5 ${className}`}
      role="img"
      aria-label={`Book cover for ${cleanTitle}`}
    >
      <div
        className="relative w-full max-w-[190px] aspect-[3/4] rounded-r-md rounded-l-xs shadow-[0_14px_26px_-10px_rgba(16,36,62,0.42)] flex overflow-hidden border border-[#10243E]/15"
        style={{ backgroundColor: palette.surface, color: palette.inkLight }}
      >
        {/* Spine */}
        <div
          className="w-3.5 border-r border-white/15 shrink-0"
          style={{ backgroundColor: palette.band }}
        />
        {/* Jacket Front */}
        <div className="flex-1 p-3.5 flex flex-col justify-between relative">
          <div
            className="absolute top-0 inset-x-0 h-1"
            style={{ backgroundColor: palette.accent }}
          />
          <div className="flex items-center justify-between text-[10px] tracking-wide">
            <span style={{ color: palette.accent }} className="font-medium">
              {product.category}
            </span>
            <span className="opacity-75">Satya Press</span>
          </div>

          <div className="my-auto">
            <p className="font-display text-sm font-semibold leading-snug line-clamp-4">
              {cleanTitle}
            </p>
            <p className="text-[11px] opacity-85 mt-2">{product.authorOrInstructor}</p>
          </div>

          <div className="pt-2 border-t border-white/15 flex items-center justify-between text-[10px] opacity-85">
            <span>
              {product.format === 'digital_book'
                ? 'Digital PDF'
                : product.format === 'hybrid_book'
                ? 'Print + PDF'
                : 'Hardcover'}
            </span>
            <span className="font-mono-tabular">{product.duration}</span>
          </div>
        </div>
        {/* Page fore-edge */}
        <div className="w-1.5 bg-[#E7DEC9] shrink-0" />
      </div>
    </div>
  );
};
