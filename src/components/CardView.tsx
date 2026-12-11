import React from 'react';
import { Card, Suit, TableTheme } from '../types/game';
import {
  AceMedallion,
  CardBackMedallion,
  CourtHeraldry,
  NumberPipField,
  SuitGlyph,
  formatPlayingCardAriaLabel
} from './cards/CardArt';

interface CardViewProps {
  card: Card;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  isPlayable?: boolean;
  isOpponent?: boolean;
  isHiddenInFlight?: boolean;
  tiltAngle?: number;
  cardBack?: string;
  theme?: TableTheme;
  size?: 'sm' | 'md' | 'lg';
  actionHint?: string;
  shortcutKey?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const CARD_DIMENSIONS = {
  sm: { width: 56, height: 80, classes: 'w-14 h-20 short:w-10 short:h-14 text-xs rounded-lg' },
  md: {
    width: 88,
    height: 128,
    classes: 'w-[88px] h-[128px] sm:w-24 sm:h-36 short:w-[58px] short:h-[84px] text-sm rounded-xl'
  },
  lg: {
    width: 112,
    height: 160,
    classes: 'w-28 h-40 sm:w-32 sm:h-48 short:w-[72px] short:h-[104px] text-base rounded-2xl'
  }
};

function getCardThemeConfig(theme: TableTheme = 'traditional') {
  switch (theme) {
    case 'estoril_blue':
      return {
        bg: 'bg-gradient-to-b from-[#f4f8ff] via-[#e6f0fc] to-[#d0e3f7] border-[1.5px] border-sky-500/75 shadow-[0_4px_14px_rgba(2,132,199,0.22)]',
        innerFrame: 'border-sky-500/25 bg-sky-50/15',
        fontClass: 'font-sans font-black tracking-tight',
        getSuitColor: (suit: Suit) =>
          suit === 'hearts' || suit === 'diamonds' ? 'text-[#c81e1e]' : 'text-[#0a2e52]',
        courtBg:
          'border-sky-500/50 bg-gradient-to-b from-[#e4f1fe] via-[#d3e7fc] to-[#bfe0fb] text-[#0a2e52]'
      };
    case 'alpine_white':
      return {
        bg: 'bg-gradient-to-b from-[#ffffff] via-[#f8fafc] to-[#e6ecf2] border-[1.5px] border-slate-300 shadow-[0_4px_14px_rgba(0,0,0,0.18)]',
        innerFrame: 'border-slate-400/30 bg-slate-50/25',
        fontClass: 'font-sans font-black tracking-normal',
        getSuitColor: (suit: Suit) =>
          suit === 'hearts' || suit === 'diamonds' ? 'text-[#be123c]' : 'text-slate-900',
        courtBg:
          'border-slate-400/55 bg-gradient-to-b from-white via-slate-100 to-slate-200 text-slate-800'
      };
    case 'melbourne_red':
      return {
        bg: 'bg-gradient-to-b from-[#fffafa] via-[#fff0f0] to-[#fde2e2] border-[1.5px] border-red-400/80 shadow-[0_4px_14px_rgba(220,38,38,0.22)]',
        innerFrame: 'border-red-500/30 bg-red-50/20',
        fontClass: 'font-sans font-black tracking-tight',
        getSuitColor: (suit: Suit) =>
          suit === 'hearts' || suit === 'diamonds' ? 'text-[#dc2626]' : 'text-[#18181b]',
        courtBg:
          'border-red-500/60 bg-gradient-to-b from-red-50 via-red-100 to-red-200/90 text-[#742a2a]'
      };
    case 'monaco_velvet':
      return {
        bg: 'bg-gradient-to-b from-[#fffdf9] via-[#fbf4e9] to-[#f4e5cf] border-[1.5px] border-amber-500/85 shadow-[0_4px_16px_rgba(245,158,11,0.26)]',
        innerFrame: 'border-amber-600/30 bg-amber-50/15',
        fontClass: 'font-serif font-black',
        getSuitColor: (suit: Suit) =>
          suit === 'hearts' || suit === 'diamonds' ? 'text-[#b91c1c]' : 'text-[#310a18]',
        courtBg:
          'border-amber-500/65 bg-gradient-to-b from-[#fef3c7] via-[#fde68a]/80 to-[#fed7aa]/80 text-[#78350f]'
      };
    case 'sakura':
      return {
        bg: 'bg-gradient-to-b from-[#fff9fb] via-[#fdf0f6] to-[#f9dfec] border-[1.5px] border-pink-400/80 shadow-[0_4px_14px_rgba(244,114,182,0.22)]',
        innerFrame: 'border-pink-400/30 bg-pink-50/20',
        fontClass: 'font-serif font-bold',
        getSuitColor: (suit: Suit) =>
          suit === 'hearts' || suit === 'diamonds' ? 'text-[#db2777]' : 'text-[#3f091d]',
        courtBg:
          'border-pink-400/55 bg-gradient-to-b from-pink-50 via-pink-100 to-pink-200/85 text-[#831843]'
      };
    case 'luxury_gold':
      return {
        bg: 'bg-gradient-to-b from-[#fffdf5] via-[#fcf3d9] to-[#f7e5b7] border-[1.5px] border-amber-500/85 shadow-[0_4px_14px_rgba(245,158,11,0.28)]',
        innerFrame: 'border-amber-600/30 bg-amber-50/15',
        fontClass: 'font-serif font-bold',
        getSuitColor: (suit: Suit) =>
          suit === 'hearts' || suit === 'diamonds' ? 'text-[#b91c1c]' : 'text-[#291205]',
        courtBg:
          'border-amber-500/65 bg-gradient-to-b from-amber-100 via-amber-200/85 to-amber-300/80 text-[#78350f]'
      };
    case 'neon_cyber':
      return {
        bg: 'bg-gradient-to-b from-[#f3feff] via-[#e8f6fe] to-[#efeafe] border-[1.5px] border-cyan-400/85 shadow-[0_4px_14px_rgba(34,211,238,0.26)]',
        innerFrame: 'border-cyan-500/25 bg-cyan-50/20',
        fontClass: 'font-cyber font-black',
        getSuitColor: (suit: Suit) =>
          suit === 'hearts' || suit === 'diamonds' ? 'text-[#db2777]' : 'text-[#0f172a]',
        courtBg:
          'border-cyan-400/65 bg-gradient-to-b from-cyan-50 via-sky-100 to-indigo-100 text-[#0f172a]'
      };
    case 'ottoman_palace':
      return {
        bg: 'bg-gradient-to-b from-[#fffcf5] via-[#fcf3e6] to-[#f6e4cd] border-[1.5px] border-amber-600/85 shadow-[0_4px_16px_rgba(217,119,6,0.26)]',
        innerFrame: 'border-rose-700/25 bg-amber-50/15',
        fontClass: 'font-serif font-black',
        getSuitColor: (suit: Suit) =>
          suit === 'hearts' || suit === 'diamonds' ? 'text-[#b91c1c]' : 'text-[#2e0911]',
        courtBg:
          'border-amber-600/65 bg-gradient-to-b from-amber-100 via-rose-100/80 to-amber-200/85 text-[#78350f]'
      };
    case 'arctic_aurora':
      return {
        bg: 'bg-gradient-to-b from-[#f4fefa] via-[#e6f6fe] to-[#d4faf0] border-[1.5px] border-teal-400/80 shadow-[0_4px_14px_rgba(45,212,191,0.24)]',
        innerFrame: 'border-teal-500/25 bg-teal-50/15',
        fontClass: 'font-sans font-black',
        getSuitColor: (suit: Suit) =>
          suit === 'hearts' || suit === 'diamonds' ? 'text-[#e11d48]' : 'text-[#0c2d38]',
        courtBg:
          'border-teal-400/65 bg-gradient-to-b from-teal-50 via-cyan-100 to-emerald-100 text-[#0c2d38]'
      };
    case 'traditional':
    default:
      return {
        bg: 'bg-gradient-to-b from-[#fffefa] via-[#faf6ee] to-[#efe7d8] border-[1.5px] border-stone-300/95 shadow-md',
        innerFrame: 'border-amber-800/20 bg-amber-50/10',
        fontClass: 'font-sans font-extrabold',
        getSuitColor: (suit: Suit) =>
          suit === 'hearts' || suit === 'diamonds' ? 'text-[#c81e1e]' : 'text-[#141821]',
        courtBg:
          'border-amber-600/45 bg-gradient-to-b from-amber-100/80 via-stone-100/90 to-amber-50/90 text-amber-950'
      };
  }
}

export const CardBackSurface: React.FC<{ cardBack?: string; className?: string }> = React.memo(
  ({ cardBack = 'classic_blue', className = '' }) => {
    const isEstoril = cardBack === 'estoril_sport';
    const isAlpine = cardBack === 'alpine_platinum';
    const isMelbourne = cardBack === 'melbourne_speed';
    const isMonaco = cardBack === 'monaco_royal';
    const isSakura = cardBack === 'sakura_blossom';
    const isGold = cardBack === 'gold_dragon';
    const isCyber = cardBack === 'cyber_neon';
    const isOttoman = cardBack === 'ottoman_tughra';
    const isAurora = cardBack === 'aurora_crystal';
    const isObsidian = cardBack === 'obsidian_flame';

    const themeStyles = isCyber
      ? 'bg-gradient-to-br from-[#031525] via-[#05213b] to-[#010810] border-[1.5px] border-cyan-400/90 shadow-[0_0_16px_rgba(34,211,238,0.4)]'
      : isOttoman
      ? 'bg-gradient-to-br from-[#5c1127] via-[#360714] to-[#120206] border-[1.5px] border-amber-400/90 shadow-[0_4px_16px_rgba(245,158,11,0.35)]'
      : isAurora
      ? 'bg-gradient-to-br from-[#064e3b] via-[#0c4a6e] to-[#02121f] border-[1.5px] border-emerald-300/90 shadow-[0_4px_16px_rgba(52,211,153,0.35)]'
      : isObsidian
      ? 'bg-gradient-to-br from-[#1c1917] via-[#09090b] to-black border-[1.5px] border-orange-500/90 shadow-[0_0_16px_rgba(249,115,22,0.45)]'
      : isEstoril
      ? 'bg-gradient-to-br from-[#0284c7] via-[#034d82] to-[#011428] border-[1.5px] border-sky-300/90 shadow-[0_4px_18px_rgba(56,189,248,0.35)]'
      : isAlpine
      ? 'bg-gradient-to-br from-[#f8fafc] via-[#e2e8f0] to-[#cbd5e1] border-[1.5px] border-white shadow-[0_4px_14px_rgba(255,255,255,0.3)]'
      : isMelbourne
      ? 'bg-gradient-to-br from-[#8a0e1b] via-[#57050e] to-[#2b0206] border-[1.5px] border-red-400/80 shadow-[0_4px_16px_rgba(239,68,68,0.25)]'
      : isMonaco
      ? 'bg-gradient-to-br from-[#3b0764] via-[#240440] to-[#0f011a] border-[1.5px] border-amber-400/90 shadow-[0_4px_16px_rgba(245,158,11,0.38)]'
      : isSakura
      ? 'bg-gradient-to-br from-[#3b0a28] via-[#1f0726] to-[#0f0318] border-[1.5px] border-pink-300/90 shadow-[0_4px_16px_rgba(244,114,182,0.25)]'
      : isGold
      ? 'bg-gradient-to-br from-[#2f1c07] via-[#170e03] to-black border-[1.5px] border-amber-400/90 shadow-[0_4px_18px_rgba(245,158,11,0.42)]'
      : 'bg-gradient-to-br from-[#172554] via-[#0f172a] to-[#060913] border-[1.5px] border-blue-300/75 shadow-md';

    const innerBorderClass = isCyber
      ? 'border-cyan-400/55 text-cyan-300'
      : isOttoman
      ? 'border-amber-400/55 text-amber-300'
      : isAurora
      ? 'border-emerald-300/55 text-emerald-200'
      : isObsidian
      ? 'border-orange-500/55 text-orange-400'
      : isEstoril
      ? 'border-sky-300/45 text-sky-200'
      : isAlpine
      ? 'border-slate-400/50 text-slate-700'
      : isMelbourne
      ? 'border-red-300/45 text-amber-300'
      : isMonaco
      ? 'border-amber-400/50 text-amber-300'
      : isSakura
      ? 'border-pink-300/45 text-pink-300'
      : isGold
      ? 'border-amber-400/55 text-amber-300'
      : 'border-blue-300/40 text-blue-200';

    return (
      <div
        className={`w-full h-full relative select-none overflow-hidden rounded-[inherit] shadow-md ${themeStyles} ${className}`}
      >
        {/* Crisp white linen card-stock outer rim (authentic casino border margin) */}
        <div className="absolute inset-[2px] rounded-[calc(inherit-2px)] border border-white/15 pointer-events-none" />

        {/* Moving Cyber Scanline / Grid Effect */}
        {isCyber && (
          <>
            <div className="absolute inset-0 bg-[linear-gradient(rgba(34,211,238,0.22)_1px,transparent_1px),linear-gradient(90deg,rgba(34,211,238,0.14)_1px,transparent_1px)] bg-[size:8px_8px] pointer-events-none opacity-40" />
            <div
              className="absolute inset-x-0 h-4 bg-gradient-to-b from-transparent via-cyan-400/35 to-transparent pointer-events-none"
              style={{ animation: 'cardSpecularGlint 2.8s ease-in-out infinite' }}
            />
          </>
        )}

        {/* Shimmering Gold Dragon Sheen */}
        {isGold && (
          <div
            className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-300/30 to-transparent -skew-x-12 pointer-events-none"
            style={{ animation: 'cardSpecularGlint 3.2s ease-in-out infinite' }}
          />
        )}

        {/* Inner ornate border */}
        <div
          className={`absolute inset-1.5 rounded-lg flex items-center justify-center overflow-hidden border ${innerBorderClass}`}
        >
          {/* Geometric guilloché lattice pattern */}
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage: isSakura
                ? 'radial-gradient(circle at 50% 50%, rgba(244,114,182,0.35) 1px, transparent 1px), repeating-linear-gradient(45deg, rgba(251,207,232,0.12) 0px, rgba(251,207,232,0.12) 1px, transparent 1px, transparent 7px)'
                : isEstoril
                ? 'repeating-linear-gradient(45deg, rgba(56,189,248,0.35) 0px, rgba(56,189,248,0.35) 1px, transparent 1px, transparent 8px)'
                : isAlpine
                ? 'repeating-linear-gradient(45deg, rgba(71,85,105,0.2) 0px, rgba(71,85,105,0.2) 1px, transparent 1px, transparent 6px), repeating-linear-gradient(-45deg, rgba(71,85,105,0.2) 0px, rgba(71,85,105,0.2) 1px, transparent 1px, transparent 6px)'
                : isMelbourne
                ? 'repeating-linear-gradient(45deg, rgba(239,68,68,0.22) 0px, rgba(239,68,68,0.22) 1px, transparent 1px, transparent 7px)'
                : isMonaco || isOttoman || isGold
                ? 'repeating-linear-gradient(45deg, rgba(245,158,11,0.22) 0px, rgba(245,158,11,0.22) 1px, transparent 1px, transparent 7px), repeating-linear-gradient(-45deg, rgba(245,158,11,0.16) 0px, rgba(245,158,11,0.16) 1px, transparent 1px, transparent 7px)'
                : isCyber
                ? 'repeating-linear-gradient(90deg, rgba(34,211,238,0.3) 0px, rgba(34,211,238,0.3) 1px, transparent 1px, transparent 6px)'
                : 'repeating-linear-gradient(45deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1.5px, transparent 1.5px, transparent 6px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1.5px, transparent 1.5px, transparent 6px)',
              backgroundSize: isSakura ? '10px 10px, auto' : 'auto'
            }}
          />

          {/* Corner filigree brackets */}
          <div className="absolute top-1 left-1 w-2.5 h-2.5 border-t border-l border-current opacity-65" />
          <div className="absolute top-1 right-1 w-2.5 h-2.5 border-t border-r border-current opacity-65" />
          <div className="absolute bottom-1 left-1 w-2.5 h-2.5 border-b border-l border-current opacity-65" />
          <div className="absolute bottom-1 right-1 w-2.5 h-2.5 border-b border-r border-current opacity-65" />

          {/* Central Vector Heraldic Medallion */}
          <div
            className={`w-9 h-9 sm:w-11 sm:h-11 short:w-7 short:h-7 rounded-full border flex items-center justify-center shadow-inner ${
              isCyber
                ? 'border-cyan-300/90 bg-cyan-950/85 text-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.5)]'
                : isSakura
                ? 'border-pink-300/65 bg-pink-950/65 text-pink-300 shadow-[0_0_12px_rgba(244,114,182,0.35)]'
                : isEstoril
                ? 'border-sky-300/90 bg-sky-950/85 text-sky-200 shadow-[0_0_14px_rgba(56,189,248,0.45)]'
                : isAlpine
                ? 'border-slate-400 bg-white/90 text-slate-800 shadow-xs'
                : isMelbourne
                ? 'border-red-400/80 bg-red-950/75 text-amber-300'
                : isMonaco
                ? 'border-amber-400/85 bg-purple-950/90 text-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.4)]'
                : isGold
                ? 'border-amber-400/85 bg-amber-950/80 text-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.4)]'
                : isOttoman
                ? 'border-amber-400/85 bg-rose-950/90 text-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.4)]'
                : isAurora
                ? 'border-emerald-300/80 bg-teal-950/85 text-emerald-200 shadow-[0_0_14px_rgba(52,211,153,0.4)]'
                : isObsidian
                ? 'border-orange-400/85 bg-zinc-950/90 text-orange-400 shadow-[0_0_14px_rgba(249,115,22,0.5)]'
                : 'border-blue-300/60 bg-blue-950/80 text-blue-200'
            }`}
          >
            <CardBackMedallion cardBack={cardBack} />
          </div>
        </div>

        {/* Subtle Satin Linen Glint */}
        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.07] to-transparent pointer-events-none" />
      </div>
    );
  }
);

export const CardFrontSurface: React.FC<{
  card: Card;
  theme?: TableTheme;
  compact?: boolean;
  className?: string;
}> = React.memo(({ card, theme = 'traditional', compact = false, className = '' }) => {
  const themeConfig = getCardThemeConfig(theme);
  const suitColor = themeConfig.getSuitColor(card.suit);
  const isCourt = ['J', 'Q', 'K'].includes(card.symbol);
  const isAce = card.value === 1;
  const isJack = card.value === 11;
  const isDiamond10 = card.suit === 'diamonds' && card.value === 10;
  const isClub2 = card.suit === 'clubs' && card.value === 2;
  const isHighValueSpecial = isDiamond10 || isClub2;

  return (
    <div
      className={`w-full h-full relative select-none overflow-hidden rounded-[inherit] ${themeConfig.bg} ${className}`}
    >
      {/* Subtle Inner Ornamental Frame */}
      <div
        className={`absolute inset-1.5 rounded-lg border pointer-events-none ${
          isDiamond10
            ? 'border-amber-500/80 bg-amber-500/[0.08] shadow-[inset_0_0_12px_rgba(245,158,11,0.18)]'
            : isClub2
            ? 'border-emerald-500/75 bg-emerald-500/[0.07] shadow-[inset_0_0_10px_rgba(16,185,129,0.15)]'
            : isJack
            ? 'border-indigo-400/60 bg-indigo-500/[0.06]'
            : themeConfig.innerFrame
        }`}
      />

      {/* Top Left Corner Index */}
      <div
        className={`absolute top-1.5 left-1.5 sm:left-2 flex flex-col items-center leading-none z-10 ${suitColor}`}
      >
        <span
          className={`font-black text-xs sm:text-[15px] short:text-[10px] tracking-tighter ${themeConfig.fontClass}`}
        >
          {card.symbol}
        </span>
        <SuitGlyph suit={card.suit} className="w-2.5 h-2.5 sm:w-3 sm:h-3 short:w-2 short:h-2 mt-0.5" />
      </div>

      {/* Special Pişti Point Micro-Seal (Büyük Onlu ♦10 = +3, Küçük İkili ♣2 = +2) */}
      {!compact && (isDiamond10 || isClub2) && (
        <div
          className={`absolute top-1.5 right-1.5 px-1 py-[1px] rounded text-[8px] font-mono font-black tracking-tighter leading-none border pointer-events-none z-10 ${
            isDiamond10
              ? 'bg-amber-500/15 text-amber-800 border-amber-500/45'
              : 'bg-emerald-500/15 text-emerald-800 border-emerald-500/45'
          }`}
        >
          {isDiamond10 ? '+3' : '+2'}
        </div>
      )}

      {/* Center Art: Authentic Symmetrical Pips (2..10), Ornate Ace, or Double-Headed Court Heraldry */}
      <div
        className={`absolute inset-0 flex items-center justify-center ${suitColor} pointer-events-none`}
      >
        {isCourt ? (
          <CourtHeraldry
            symbol={card.symbol}
            suit={card.suit}
            courtBgClass={themeConfig.courtBg}
            compact={compact}
          />
        ) : isAce ? (
          <AceMedallion suit={card.suit} compact={compact} />
        ) : (
          <NumberPipField suit={card.suit} value={card.value} compact={compact} />
        )}
      </div>

      {/* Bottom Right Corner Index (Inverted) */}
      <div
        className={`absolute bottom-1.5 right-1.5 sm:right-2 flex flex-col items-center leading-none rotate-180 z-10 ${suitColor}`}
      >
        <span
          className={`font-black text-xs sm:text-[15px] short:text-[10px] tracking-tighter ${themeConfig.fontClass}`}
        >
          {card.symbol}
        </span>
        <SuitGlyph suit={card.suit} className="w-2.5 h-2.5 sm:w-3 sm:h-3 short:w-2 short:h-2 mt-0.5" />
      </div>

      {/* Satin Card-Stock Finish & Subtle Specular Sweep on Point Cards */}
      <div
        className={`absolute inset-0 pointer-events-none rounded-[inherit] overflow-hidden ${
          isHighValueSpecial || isJack
            ? 'bg-gradient-to-tr from-amber-400/10 via-white/25 to-cyan-300/10'
            : 'bg-gradient-to-tr from-black/[0.03] via-transparent to-white/30'
        }`}
      >
        {(isHighValueSpecial || isJack || isAce) && (
          <div
            className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/35 to-transparent -skew-x-12 pointer-events-none opacity-55"
            style={{
              animation: 'cardSpecularGlint 4.2s ease-in-out infinite'
            }}
          />
        )}
      </div>
    </div>
  );
});

export const CardView: React.FC<CardViewProps> = React.memo(
  ({
    card,
    onClick,
    isPlayable = false,
    isOpponent = false,
    isHiddenInFlight = false,
    tiltAngle = 0,
    cardBack = 'classic_blue',
    theme = 'traditional',
    size = 'md',
    actionHint,
    shortcutKey,
    className = '',
    style
  }) => {
    const outerRef = React.useRef<HTMLDivElement | null>(null);
    const glareRef = React.useRef<HTMLDivElement | null>(null);
    const rectRef = React.useRef<DOMRect | null>(null);
    const rafRef = React.useRef<number | null>(null);

    const baseTransform = `perspective(800px) rotate(${tiltAngle}deg) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0) scale(1)`;

    React.useEffect(() => {
      return () => {
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      };
    }, []);

    const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isPlayable || isHiddenInFlight) return;
      rectRef.current = e.currentTarget.getBoundingClientRect();
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isPlayable || isHiddenInFlight) return;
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
        el.style.transform = `perspective(800px) rotate(${tiltAngle}deg) rotateX(${rotX}deg) rotateY(${rotY}deg) translate3d(0, -14px, 0) scale(1.07)`;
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
        outerRef.current.style.transform = baseTransform;
      }
      if (glareRef.current) {
        glareRef.current.style.opacity = '0';
      }
    };

    const sizeClasses = CARD_DIMENSIONS[size].classes;
    const showBack = card.devForceFaceUp ? false : !card.faceUp || isOpponent;
    const origin = Math.abs(tiltAngle) >= 45 ? 'center center' : 'bottom center';
    const label = formatPlayingCardAriaLabel(card, showBack, actionHint);

    return (
      <div
        ref={outerRef}
        role={isPlayable ? 'button' : undefined}
        tabIndex={isPlayable && !isHiddenInFlight ? 0 : undefined}
        aria-label={label}
        onClick={isPlayable && !isHiddenInFlight ? onClick : undefined}
        onMouseEnter={isPlayable && !isHiddenInFlight ? handleMouseEnter : undefined}
        onMouseMove={isPlayable && !isHiddenInFlight ? handleMouseMove : undefined}
        onMouseLeave={isPlayable && !isHiddenInFlight ? handleMouseLeave : undefined}
        onKeyDown={
          isPlayable && !isHiddenInFlight && onClick
            ? (e: React.KeyboardEvent<HTMLDivElement>) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
                }
              }
            : undefined
        }
        style={{
          transform: baseTransform,
          transformOrigin: origin,
          ...style
        }}
        className={`group/card relative select-none shrink-0 ${sizeClasses} ${
          card.devForceFaceUp ? 'ring-2 ring-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.5)]' : ''
        } ${
          isHiddenInFlight
            ? 'opacity-0 pointer-events-none'
            : isPlayable
            ? 'cursor-pointer transition-transform duration-150 ease-out will-change-transform hover:z-30 hover:shadow-[0_22px_38px_rgba(0,0,0,0.72)] active:scale-95 shadow-[0_8px_20px_rgba(0,0,0,0.48)] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
            : 'cursor-default shadow-[0_6px_16px_rgba(0,0,0,0.45)]'
        } ${className}`}
      >
        {showBack ? (
          <CardBackSurface cardBack={cardBack} />
        ) : (
          <CardFrontSurface card={card} theme={theme} compact={size === 'sm'} />
        )}

        {/* Subtle Keyboard Shortcut Badge on Focus / Hover (Desktop Ergonomics) */}
        {isPlayable && !isHiddenInFlight && shortcutKey && (
          <span
            aria-hidden="true"
            className="hidden sm:flex items-center justify-center absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded bg-slate-950/90 border border-white/25 text-[9px] font-mono font-bold text-amber-200 opacity-0 group-hover/card:opacity-100 group-focus-visible/card:opacity-100 transition-opacity pointer-events-none z-30 shadow"
          >
            {shortcutKey}
          </span>
        )}

        {/* Interactive Specular Glare Layer (Direct DOM ref update — zero React re-renders) */}
        {isPlayable && !isHiddenInFlight && (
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
