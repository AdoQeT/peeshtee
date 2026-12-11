import React from 'react';
import { UnoCard, UnoColor } from '../features/uno/unoTypes';
import { formatCardName } from '../features/uno/unoFormatters';
import { getLanguage } from '../utils/i18n';

interface UnoCardViewProps {
  card?: UnoCard;
  isBack?: boolean;
  isPlayable?: boolean;
  onClick?: (e?: React.MouseEvent) => void;
  size?: 'sm' | 'md' | 'lg';
  shortcutKey?: string;
  className?: string;
  style?: React.CSSProperties;
  elevation?: number;
}

const COLOR_CLASSES: Record<
  UnoColor,
  {
    cardBg: string;
    textClass: string;
    borderColor: string;
    glowShadow: string;
    badgeBg: string;
  }
> = {
  red: {
    cardBg: 'bg-gradient-to-br from-[#ef4444] via-[#dc2626] to-[#991b1b]',
    textClass: 'text-[#dc2626]',
    borderColor: 'border-red-200/85',
    glowShadow: 'shadow-[0_0_18px_rgba(239,68,68,0.55)] ring-red-300',
    badgeBg: 'bg-white'
  },
  blue: {
    cardBg: 'bg-gradient-to-br from-[#0ea5e9] via-[#2563eb] to-[#1e3a8a]',
    textClass: 'text-[#1d4ed8]',
    borderColor: 'border-sky-200/85',
    glowShadow: 'shadow-[0_0_18px_rgba(59,130,246,0.55)] ring-sky-300',
    badgeBg: 'bg-white'
  },
  green: {
    cardBg: 'bg-gradient-to-br from-[#10b981] via-[#059669] to-[#064e3b]',
    textClass: 'text-[#047857]',
    borderColor: 'border-emerald-200/85',
    glowShadow: 'shadow-[0_0_18px_rgba(16,185,129,0.55)] ring-emerald-300',
    badgeBg: 'bg-white'
  },
  yellow: {
    cardBg: 'bg-gradient-to-br from-[#fde047] via-[#f59e0b] to-[#d97706]',
    textClass: 'text-[#b45309]',
    borderColor: 'border-amber-100/90',
    glowShadow: 'shadow-[0_0_18px_rgba(245,158,11,0.6)] ring-amber-200',
    badgeBg: 'bg-white'
  },
  wild: {
    cardBg: 'bg-gradient-to-br from-[#18181b] via-[#0f172a] to-[#020617]',
    textClass: 'text-white',
    borderColor: 'border-amber-300/75',
    glowShadow: 'shadow-[0_0_22px_rgba(245,158,11,0.55)] ring-amber-300',
    badgeBg: 'bg-slate-900'
  }
};

const SIZE_CLASSES = {
  sm: 'w-12 h-[72px] sm:w-14 sm:h-[84px] text-xs rounded-lg',
  md: 'w-20 h-[116px] sm:w-24 sm:h-[140px] text-sm rounded-xl',
  lg: 'w-28 h-[162px] sm:w-32 sm:h-[186px] text-base rounded-2xl'
};

/** Precision vector Skip (prohibition) icon */
const SkipGlyph: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="4" aria-hidden="true">
    <circle cx="18" cy="18" r="13" />
    <line x1="8.8" y1="27.2" x2="27.2" y2="8.8" strokeLinecap="round" />
  </svg>
);

/** Precision vector Twin-Arrow Reverse icon */
const ReverseGlyph: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 36 36" className={className} fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 15 L23 15 L19 10" />
    <path d="M27 21 L13 21 L17 26" />
  </svg>
);

/** Precision vector 4-color chromatic diamond/wheel for Wild corner & center */
const WildWheelGlyph: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <g transform="rotate(-15 18 18)">
      <path d="M18 3 A15 15 0 0 1 33 18 L18 18 Z" fill="#3b82f6" />
      <path d="M33 18 A15 15 0 0 1 18 33 L18 18 Z" fill="#10b981" />
      <path d="M18 33 A15 15 0 0 1 3 18 L18 18 Z" fill="#f59e0b" />
      <path d="M3 18 A15 15 0 0 1 18 3 L18 18 Z" fill="#ef4444" />
      <circle cx="18" cy="18" r="14.2" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.6" />
      <circle cx="18" cy="18" r="3.5" fill="#0f172a" stroke="rgba(255,255,255,0.85)" strokeWidth="1.2" />
    </g>
  </svg>
);

/** Overlapping offset mini-cards emblem for +2 and +4 */
const DrawCardsGlyph: React.FC<{ count: 2 | 4 }> = ({ count }) => {
  if (count === 4) {
    return (
      <div className="flex flex-col items-center justify-center leading-none">
        <div className="relative w-10 h-8 sm:w-12 sm:h-9 flex items-center justify-center">
          <span className="absolute -left-0.5 top-1.5 w-3.5 h-5 rounded-[3px] bg-red-500 border border-white shadow-xs -rotate-12" />
          <span className="absolute left-2 top-0.5 w-3.5 h-5 rounded-[3px] bg-blue-500 border border-white shadow-xs -rotate-4" />
          <span className="absolute left-4.5 top-1 w-3.5 h-5 rounded-[3px] bg-amber-400 border border-white shadow-xs rotate-6" />
          <span className="absolute left-6.5 top-2 w-3.5 h-5 rounded-[3px] bg-emerald-500 border border-white shadow-xs rotate-14" />
        </div>
        <span className="text-base sm:text-xl font-black font-sans text-white tracking-tighter drop-shadow mt-0.5">
          +4
        </span>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center justify-center leading-none">
      <div className="relative w-8 h-6 sm:w-9 sm:h-7 mb-0.5">
        <span className="absolute left-1 top-1 w-4 h-5.5 rounded-[3px] bg-current opacity-35 border border-current -rotate-10" />
        <span className="absolute left-3 top-0 w-4 h-5.5 rounded-[3px] bg-current border border-white shadow-xs rotate-8" />
      </div>
      <span className="text-lg sm:text-2xl font-black font-sans tracking-tighter leading-none">
        +2
      </span>
    </div>
  );
};

export const UnoCardBack: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  style?: React.CSSProperties;
}> = React.memo(({ size = 'md', className = '', style }) => {
  const sizeClass = SIZE_CLASSES[size];

  return (
    <div
      style={style}
      className={`relative select-none shrink-0 overflow-hidden rounded-[inherit] bg-gradient-to-br from-neutral-900 via-zinc-950 to-black border-[1.5px] border-white/90 shadow-[0_8px_20px_rgba(0,0,0,0.5)] flex items-center justify-center ${sizeClass} ${className}`}
    >
      {/* Subtle geometric weave */}
      <div
        className="absolute inset-1.5 rounded-lg border border-rose-500/55 flex items-center justify-center overflow-hidden"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 6px)'
        }}
      >
        {/* Angled Crimson & Brass Oval Crest */}
        <div className="w-[84%] h-[56%] rounded-full bg-gradient-to-r from-red-700 via-rose-600 to-red-700 border-[1.5px] border-amber-300/90 shadow-md transform -rotate-25 flex items-center justify-center">
          <span className="font-black italic tracking-tight text-amber-200 text-xs sm:text-base font-sans drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            KROMA
          </span>
        </div>
      </div>
      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/12 to-transparent pointer-events-none" />
    </div>
  );
});

export const UnoCardView: React.FC<UnoCardViewProps> = React.memo(
  ({
    card,
    isBack = false,
    isPlayable = false,
    onClick,
    size = 'md',
    shortcutKey,
    className = '',
    style
  }) => {
    const outerRef = React.useRef<HTMLDivElement | null>(null);
    const glareRef = React.useRef<HTMLDivElement | null>(null);
    const rectRef = React.useRef<DOMRect | null>(null);
    const rafRef = React.useRef<number | null>(null);

    React.useEffect(() => {
      return () => {
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      };
    }, []);

    if (isBack || !card) {
      return <UnoCardBack size={size} className={className} style={style} />;
    }

    const theme = COLOR_CLASSES[card.color];
    const sizeClass = SIZE_CLASSES[size];

    const renderCenterSymbol = () => {
      switch (card.value) {
        case 'skip':
          return <SkipGlyph className={size === 'sm' ? 'w-5 h-5' : 'w-8 h-8 sm:w-10 sm:h-10'} />;
        case 'reverse':
          return <ReverseGlyph className={size === 'sm' ? 'w-5 h-5' : 'w-8 h-8 sm:w-10 sm:h-10'} />;
        case 'draw2':
          return size === 'sm' ? (
            <span className="text-base font-black tracking-tighter">+2</span>
          ) : (
            <DrawCardsGlyph count={2} />
          );
        case 'wild':
          return <WildWheelGlyph className={size === 'sm' ? 'w-6 h-6' : 'w-10 h-10 sm:w-12 sm:h-12'} />;
        case 'wild_draw4':
          return size === 'sm' ? (
            <span className="text-base font-black text-white tracking-tighter">+4</span>
          ) : (
            <DrawCardsGlyph count={4} />
          );
        default:
          return (
            <span className="text-3xl sm:text-5xl font-black font-sans tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)]">
              {card.value}
            </span>
          );
      }
    };

    const renderCornerIndex = () => {
      switch (card.value) {
        case 'skip':
          return <SkipGlyph className="w-3 h-3 sm:w-3.5 sm:h-3.5" />;
        case 'reverse':
          return <ReverseGlyph className="w-3 h-3 sm:w-3.5 sm:h-3.5" />;
        case 'draw2':
          return <span>+2</span>;
        case 'wild':
          return <WildWheelGlyph className="w-3 h-3 sm:w-3.5 sm:h-3.5" />;
        case 'wild_draw4':
          return <span>+4</span>;
        default:
          return <span>{card.value}</span>;
      }
    };

    const label = formatCardName(card, getLanguage());

    const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isPlayable) return;
      rectRef.current = e.currentTarget.getBoundingClientRect();
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isPlayable) return;
      const clientX = e.clientX;
      const clientY = e.clientY;
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const el = outerRef.current;
        if (!el) return;
        const rect = rectRef.current || el.getBoundingClientRect();
        rectRef.current = rect;
        if (rect.width <= 0 || rect.height <= 0) return;
        const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
        const rotX = ((y - 0.5) * -18).toFixed(1);
        const rotY = ((x - 0.5) * 18).toFixed(1);
        el.style.transform = `perspective(800px) rotateX(${rotX}deg) rotateY(${rotY}deg) translate3d(0, -8px, 0) scale(1.07)`;
        if (glareRef.current) {
          glareRef.current.style.opacity = '1';
          glareRef.current.style.background = `radial-gradient(circle at ${(x * 100).toFixed(0)}% ${(y * 100).toFixed(0)}%, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.16) 36%, transparent 70%)`;
        }
      });
    };

    const handleMouseLeave = () => {
      rectRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (outerRef.current) {
        outerRef.current.style.transform = style?.transform || '';
      }
      if (glareRef.current) {
        glareRef.current.style.opacity = '0';
      }
    };

    return (
      <div
        ref={outerRef}
        role={isPlayable ? 'button' : undefined}
        tabIndex={isPlayable ? 0 : undefined}
        aria-label={label}
        onClick={isPlayable ? e => onClick?.(e) : undefined}
        onMouseEnter={isPlayable ? handleMouseEnter : undefined}
        onMouseMove={isPlayable ? handleMouseMove : undefined}
        onMouseLeave={isPlayable ? handleMouseLeave : undefined}
        onKeyDown={
          isPlayable && onClick
            ? (e: React.KeyboardEvent<HTMLDivElement>) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        style={style}
        className={`group/unocard relative select-none shrink-0 overflow-hidden rounded-[inherit] border-[1.5px] shadow-lg transition-transform duration-150 ease-out will-change-transform ${
          theme.cardBg
        } ${theme.borderColor} ${sizeClass} ${
          isPlayable
            ? `cursor-pointer ring-2 ${theme.glowShadow} hover:brightness-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300`
            : 'cursor-default opacity-85 brightness-95'
        } ${className}`}
      >
        {/* Outer Linen Contour Line */}
        <div className="absolute inset-1 rounded-lg border border-white/45 pointer-events-none" />

        {/* Top Left Corner Index */}
        <div className="absolute top-1.5 left-1.5 leading-none font-black text-white text-[11px] sm:text-sm drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] z-10 flex items-center justify-center">
          {renderCornerIndex()}
        </div>

        {/* Center Angled Oval Badge */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div
            className={`w-[82%] h-[68%] rounded-[50%] ${
              card.color === 'wild'
                ? 'bg-gradient-to-br from-slate-900 to-black border-[1.5px] border-amber-300/45 shadow-inner'
                : 'bg-white shadow-[0_3px_10px_rgba(0,0,0,0.18)]'
            } flex items-center justify-center transform -rotate-25`}
          >
            <div className={`${theme.textClass} transform rotate-25 flex items-center justify-center`}>
              {renderCenterSymbol()}
            </div>
          </div>
        </div>

        {/* Bottom Right Inverted Corner Index */}
        <div className="absolute bottom-1.5 right-1.5 leading-none font-black text-white text-[11px] sm:text-sm drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] rotate-180 z-10 flex items-center justify-center">
          {renderCornerIndex()}
        </div>

        {/* Optional Keyboard Shortcut Hint */}
        {isPlayable && shortcutKey && (
          <span
            aria-hidden="true"
            className="hidden sm:flex items-center justify-center absolute bottom-1 left-1.5 w-4 h-4 rounded bg-slate-950/90 border border-white/30 text-[9px] font-mono font-bold text-amber-200 opacity-0 group-hover/unocard:opacity-100 group-focus-visible/unocard:opacity-100 transition-opacity pointer-events-none z-30"
          >
            {shortcutKey}
          </span>
        )}

        {/* Base sheen + direct-DOM interactive glare */}
        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/14 to-transparent pointer-events-none" />
        {isPlayable && (
          <div
            ref={glareRef}
            className="absolute inset-0 pointer-events-none rounded-[inherit] z-20 mix-blend-overlay transition-opacity duration-150"
            style={{ opacity: 0 }}
          />
        )}
      </div>
    );
  }
);
