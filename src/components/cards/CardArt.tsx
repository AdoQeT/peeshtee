import React from 'react';
import { Card, Suit } from '../../types/game';
import { Language, getLanguage } from '../../utils/i18n';

/**
 * Precision vector suit glyph — renders identically across Windows, macOS, iOS, and Android
 * without relying on inconsistent OS emoji/symbol fonts.
 */
export const SuitGlyph: React.FC<{ suit: Suit; className?: string }> = React.memo(
  ({ suit, className = 'w-4 h-4' }) => {
    switch (suit) {
      case 'hearts':
        return (
          <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
            <path d="M12 21.15l-1.45-1.32C5.4 15.16 2 12.08 2 8.3 2 5.22 4.42 2.8 7.5 2.8c1.74 0 3.41.81 4.5 2.09C13.09 3.61 14.76 2.8 16.5 2.8 19.58 2.8 22 5.22 22 8.3c0 3.78-3.4 6.86-8.55 11.54L12 21.15z" />
          </svg>
        );
      case 'diamonds':
        return (
          <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
            <path d="M12 1.8C14.8 6.4 17.6 9.2 21.5 12c-3.9 2.8-6.7 5.6-9.5 10.2C9.2 17.6 6.4 14.8 2.5 12 6.4 9.2 9.2 6.4 12 1.8z" />
          </svg>
        );
      case 'spades':
        return (
          <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
            <path d="M12 2C7.4 7.1 3 10.7 3 14.6c0 2.7 2.1 4.6 4.6 4.6 1.6 0 2.9-.7 3.7-1.8-.2 1.8-.9 3.2-2.3 4.3h6c-1.4-1.1-2.1-2.5-2.3-4.3.8 1.1 2.1 1.8 3.7 1.8 2.5 0 4.6-1.9 4.6-4.6C21 10.7 16.6 7.1 12 2z" />
          </svg>
        );
      case 'clubs':
        return (
          <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
            <path d="M12 2.4a4.3 4.3 0 0 0-4.3 4.3c0 1.4.65 2.62 1.68 3.4a4.4 4.4 0 0 0-6.18 4.05A4.35 4.35 0 0 0 7.55 18.5c1.58 0 2.95-.84 3.72-2.1-.22 1.9-.95 3.5-2.37 4.8h6.2c-1.42-1.3-2.15-2.9-2.37-4.8.77 1.26 2.14 2.1 3.72 2.1a4.35 4.35 0 0 0 4.35-4.35 4.4 4.4 0 0 0-6.18-4.05A4.28 4.28 0 0 0 16.3 6.7 4.3 4.3 0 0 0 12 2.4z" />
          </svg>
        );
    }
  }
);

type PipCoord = readonly [xPercent: number, yPercent: number, inverted?: boolean];

/**
 * Traditional Anglo-French symmetrical casino pip coordinates for ranks 2..10.
 */
const PIP_LAYOUTS: Record<number, readonly PipCoord[]> = {
  2: [
    [50, 18],
    [50, 82, true]
  ],
  3: [
    [50, 16],
    [50, 50],
    [50, 84, true]
  ],
  4: [
    [29, 18],
    [71, 18],
    [29, 82, true],
    [71, 82, true]
  ],
  5: [
    [29, 18],
    [71, 18],
    [50, 50],
    [29, 82, true],
    [71, 82, true]
  ],
  6: [
    [29, 17],
    [71, 17],
    [29, 50],
    [71, 50],
    [29, 83, true],
    [71, 83, true]
  ],
  7: [
    [29, 17],
    [71, 17],
    [50, 33],
    [29, 50],
    [71, 50],
    [29, 83, true],
    [71, 83, true]
  ],
  8: [
    [29, 17],
    [71, 17],
    [50, 33],
    [29, 50],
    [71, 50],
    [50, 67, true],
    [29, 83, true],
    [71, 83, true]
  ],
  9: [
    [29, 15],
    [71, 15],
    [29, 38],
    [71, 38],
    [50, 50],
    [29, 62, true],
    [71, 62, true],
    [29, 85, true],
    [71, 85, true]
  ],
  10: [
    [29, 15],
    [71, 15],
    [50, 27],
    [29, 38],
    [71, 38],
    [29, 62, true],
    [71, 62, true],
    [50, 73, true],
    [29, 85, true],
    [71, 85, true]
  ]
};

export const NumberPipField: React.FC<{
  suit: Suit;
  value: number;
  compact?: boolean;
}> = React.memo(({ suit, value, compact = false }) => {
  const layout = PIP_LAYOUTS[value];
  if (compact || !layout) {
    return (
      <div className="relative flex items-center justify-center">
        <SuitGlyph suit={suit} className={compact ? 'w-6 h-6' : 'w-9 h-9 sm:w-11 sm:h-11'} />
      </div>
    );
  }

  const pipSize =
    value >= 9
      ? 'w-[12px] h-[12px] sm:w-[14px] sm:h-[14px] short:w-[9px] short:h-[9px]'
      : value >= 6
      ? 'w-[13px] h-[13px] sm:w-[15px] sm:h-[15px] short:w-[10px] short:h-[10px]'
      : 'w-[15px] h-[15px] sm:w-[17px] sm:h-[17px] short:w-[11px] short:h-[11px]';

  return (
    <div className="absolute inset-x-[23%] inset-y-[14%] pointer-events-none">
      {layout.map(([x, y, inv], idx) => (
        <div
          key={idx}
          style={{
            position: 'absolute',
            left: `${x}%`,
            top: `${y}%`,
            transform: `translate(-50%, -50%)${inv ? ' rotate(180deg)' : ''}`
          }}
        >
          <SuitGlyph suit={suit} className={pipSize} />
        </div>
      ))}
    </div>
  );
});

/**
 * Ornate Ace centerpiece medallion with guilloché rings.
 */
export const AceMedallion: React.FC<{ suit: Suit; compact?: boolean }> = React.memo(
  ({ suit, compact = false }) => {
    if (compact) {
      return <SuitGlyph suit={suit} className="w-7 h-7" />;
    }
    const isSpade = suit === 'spades';
    return (
      <div className="relative flex items-center justify-center">
        <svg
          viewBox="0 0 100 100"
          className="w-14 h-14 sm:w-16 sm:h-16 opacity-30"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <circle cx="50" cy="50" r="42" strokeWidth="1.4" strokeDasharray="3 3" />
          <circle cx="50" cy="50" r="34" strokeWidth="1" />
          {isSpade && (
            <polygon
              points="50,6 61,39 94,50 61,61 50,94 39,61 6,50 39,39"
              strokeWidth="1.2"
              opacity="0.7"
            />
          )}
        </svg>
        <SuitGlyph
          suit={suit}
          className={`absolute ${isSpade ? 'w-9 h-9 sm:w-11 sm:h-11' : 'w-8 h-8 sm:w-10 sm:h-10'} drop-shadow-sm`}
        />
      </div>
    );
  }
);

/**
 * Double-headed heraldic court card crest (J = Halberd & Shield, Q = Royal Diadem Rosette, K = Sovereign Crown & Scepters).
 * Universal visual language — zero hardcoded single-language labels.
 */
export const CourtHeraldry: React.FC<{
  symbol: string;
  suit: Suit;
  courtBgClass: string;
  compact?: boolean;
}> = React.memo(({ symbol, suit, courtBgClass, compact = false }) => {
  if (compact) {
    return (
      <div
        className={`w-8 h-11 rounded border flex flex-col items-center justify-center gap-0.5 ${courtBgClass}`}
      >
        <span className="text-sm font-black leading-none">{symbol}</span>
        <SuitGlyph suit={suit} className="w-3 h-3" />
      </div>
    );
  }

  const renderHalfCrest = () => {
    if (symbol === 'J') {
      // Jack: Crossed Halberd Blades & Knight Shield
      return (
        <svg viewBox="0 0 64 42" className="w-9 h-6 sm:w-10 sm:h-7" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M16 36 L48 8 M48 36 L16 8" strokeLinecap="round" opacity="0.55" />
          <path
            d="M22 10 H42 V22 C42 29 32 35 32 35 C32 35 22 29 22 22 Z"
            fill="currentColor"
            fillOpacity="0.16"
            strokeWidth="2.2"
          />
          <circle cx="32" cy="16" r="2.2" fill="currentColor" />
        </svg>
      );
    }
    if (symbol === 'Q') {
      // Queen: Pearl Diadem & Tudor Rosette
      return (
        <svg viewBox="0 0 64 42" className="w-9 h-6 sm:w-10 sm:h-7" fill="none" stroke="currentColor" strokeWidth="2">
          <path
            d="M14 30 L19 15 L27 23 L32 10 L37 23 L45 15 L50 30 Z"
            fill="currentColor"
            fillOpacity="0.18"
            strokeLinejoin="round"
          />
          <circle cx="19" cy="12" r="2" fill="currentColor" />
          <circle cx="32" cy="7" r="2.4" fill="currentColor" />
          <circle cx="45" cy="12" r="2" fill="currentColor" />
          <line x1="15" y1="34" x2="49" y2="34" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    // King: Sovereign 5-Spire Crown & Twin Scepter Band
    return (
      <svg viewBox="0 0 64 42" className="w-9 h-6 sm:w-10 sm:h-7" fill="none" stroke="currentColor" strokeWidth="2.1">
        <path
          d="M12 31 L14 13 L23 22 L32 8 L41 22 L50 13 L52 31 Z"
          fill="currentColor"
          fillOpacity="0.22"
          strokeLinejoin="round"
        />
        <path d="M32 3 V8 M29.5 5.5 H34.5" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="13" y="31" width="38" height="4.5" rx="1.5" fill="currentColor" fillOpacity="0.35" />
      </svg>
    );
  };

  return (
    <div
      className={`w-[58%] h-[72%] rounded-lg border flex flex-col items-center justify-between py-1 px-1 relative overflow-hidden ${courtBgClass}`}
    >
      {/* Diagonal sash line */}
      <div className="absolute inset-0 bg-[linear-gradient(135deg,transparent_47%,currentColor_49%,currentColor_51%,transparent_53%)] opacity-[0.12] pointer-events-none" />

      {/* Top upright royal crest */}
      <div className="flex items-center justify-center">{renderHalfCrest()}</div>

      {/* Center waist medallion with suit emblem */}
      <div className="relative z-10 w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-current/40 bg-white/75 flex items-center justify-center shadow-xs">
        <SuitGlyph suit={suit} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      </div>

      {/* Bottom mirrored royal crest (double-headed card authenticity) */}
      <div className="flex items-center justify-center rotate-180">{renderHalfCrest()}</div>
    </div>
  );
});

/**
 * Vector heraldic medallions for all 11 card backs — zero raw OS emojis.
 */
export const CardBackMedallion: React.FC<{ cardBack: string }> = React.memo(({ cardBack }) => {
  switch (cardBack) {
    case 'sakura_blossom':
      return (
        <svg viewBox="0 0 100 100" className="w-6 h-6 sm:w-7 sm:h-7 text-pink-300" fill="currentColor" aria-hidden="true">
          {[0, 72, 144, 216, 288].map(deg => (
            <g key={deg} transform={`rotate(${deg} 50 50)`}>
              <path d="M50 46 C38 34, 36 16, 45 9 L50 15 L55 9 C64 16, 62 34, 50 46 Z" />
            </g>
          ))}
          <circle cx="50" cy="50" r="7" className="text-amber-300" fill="currentColor" />
        </svg>
      );

    case 'cyber_neon':
      return (
        <svg viewBox="0 0 48 48" className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-300" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <polygon points="24,4 41,14 41,34 24,44 7,34 7,14" strokeOpacity="0.7" />
          <path d="M26 11 L16 25 H24 L22 37 L32 23 H24 Z" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'ottoman_tughra':
      return (
        <svg viewBox="0 0 48 48" className="w-6 h-6 sm:w-7 sm:h-7 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          {/* 8-point Seljuk star + sovereign crescent */}
          <rect x="11" y="11" width="26" height="26" opacity="0.5" />
          <rect x="11" y="11" width="26" height="26" transform="rotate(45 24 24)" opacity="0.5" />
          <path
            d="M27.5 16.5 A8 8 0 1 0 27.5 31.5 A6.2 6.2 0 1 1 27.5 16.5 Z"
            fill="currentColor"
            stroke="none"
          />
          <polygon points="31,21 32.2,23.5 35,24 32.8,25.8 33.4,28.5 31,27 28.6,28.5 29.2,25.8 27,24 29.8,23.5" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'aurora_crystal':
      return (
        <svg viewBox="0 0 48 48" className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-200" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
          {[0, 60, 120].map(deg => (
            <g key={deg} transform={`rotate(${deg} 24 24)`}>
              <line x1="24" y1="6" x2="24" y2="42" />
              <polyline points="19,11 24,15 29,11" />
              <polyline points="19,37 24,33 29,37" />
            </g>
          ))}
          <circle cx="24" cy="24" r="4" fill="currentColor" />
        </svg>
      );

    case 'obsidian_flame':
      return (
        <svg viewBox="0 0 48 48" className="w-6 h-6 sm:w-7 sm:h-7 text-orange-400" fill="currentColor" aria-hidden="true">
          <path d="M25 5 C28 14, 38 18, 36 30 C35 37, 29 42, 24 42 C17 42, 12 36, 12 29 C12 22, 17 18, 19 14 C19 19, 22 21, 22 21 C20 15, 21 9, 25 5 Z" />
          <path d="M24 24 C27 27, 29 30, 28 35 C27 38, 25 39, 23 39 C20 39, 19 36, 19 33 C19 30, 22 27, 24 24 Z" className="text-amber-200" />
        </svg>
      );

    case 'monaco_royal':
      return (
        <svg viewBox="0 0 48 48" className="w-6 h-6 sm:w-7 sm:h-7 text-amber-300" fill="currentColor" aria-hidden="true">
          <path d="M9 34 L12 16 L20 24 L24 11 L28 24 L36 16 L39 34 Z" />
          <rect x="10" y="36" width="28" height="3.5" rx="1.5" />
          <circle cx="12" cy="13" r="2" />
          <circle cx="24" cy="8" r="2.3" />
          <circle cx="36" cy="13" r="2" />
        </svg>
      );

    case 'gold_dragon':
      return (
        <svg viewBox="0 0 48 48" className="w-6 h-6 sm:w-7 sm:h-7 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <circle cx="24" cy="24" r="16" strokeDasharray="5 3" opacity="0.75" />
          <path
            d="M17 31 C13 26, 15 17, 23 15 C29 13.5, 34 18, 32 24 C30.5 28.5, 24 29, 22 25 C20.5 22, 23 19.5, 26 20.5"
            strokeLinecap="round"
          />
          <polygon points="24,10 27,15 21,15" fill="currentColor" stroke="none" />
          <circle cx="24" cy="24" r="2.2" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'estoril_sport':
      return (
        <svg viewBox="0 0 48 48" className="w-6 h-6 sm:w-7 sm:h-7 text-sky-200" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="12,29 24,17 36,29" />
          <polyline points="15,36 24,27 33,36" opacity="0.65" />
          <circle cx="24" cy="11" r="2" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'alpine_platinum':
      return (
        <svg viewBox="0 0 48 48" className="w-6 h-6 sm:w-7 sm:h-7 text-slate-800" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <polygon points="24,6 40,24 24,42 8,24" />
          <polygon points="24,14 33,24 24,34 15,24" fill="currentColor" fillOpacity="0.22" />
        </svg>
      );

    case 'melbourne_speed':
      return (
        <svg viewBox="0 0 48 48" className="w-6 h-6 sm:w-7 sm:h-7 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <polygon points="24,8 40,36 8,36" />
          <polygon points="24,17 33,33 15,33" fill="currentColor" fillOpacity="0.35" stroke="none" />
        </svg>
      );

    case 'classic_blue':
    default:
      return (
        <svg viewBox="0 0 48 48" className="w-5 h-5 sm:w-6 sm:h-6 text-blue-200" fill="currentColor" aria-hidden="true">
          <path d="M24 8C17.4 15.2 11 20.4 11 26c0 3.9 3 6.6 6.6 6.6 2.3 0 4.2-1 5.3-2.6-.3 2.6-1.3 4.6-3.3 6.2h8.8c-2-1.6-3-3.6-3.3-6.2 1.1 1.6 3 2.6 5.3 2.6 3.6 0 6.6-2.7 6.6-6.6 0-5.6-6.4-10.8-13-18z" />
        </svg>
      );
  }
});

const SUIT_LABELS: Record<Language, Record<Suit, string>> = {
  tr: { hearts: 'Kupa', diamonds: 'Karo', spades: 'Maça', clubs: 'Sinek' },
  en: { hearts: 'Hearts', diamonds: 'Diamonds', spades: 'Spades', clubs: 'Clubs' },
  de: { hearts: 'Herz', diamonds: 'Karo', spades: 'Pik', clubs: 'Kreuz' },
  es: { hearts: 'Corazones', diamonds: 'Diamantes', spades: 'Picas', clubs: 'Tréboles' }
};

const RANK_LABELS: Record<Language, Record<string, string>> = {
  tr: { A: 'As', J: 'Vale', Q: 'Kız', K: 'Papaz' },
  en: { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' },
  de: { A: 'Ass', J: 'Bube', Q: 'Dame', K: 'König' },
  es: { A: 'As', J: 'Sota', Q: 'Reina', K: 'Rey' }
};

const HIDDEN_LABELS: Record<Language, string> = {
  tr: 'Kapalı Kart',
  en: 'Face-down Card',
  de: 'Verdeckte Karte',
  es: 'Carta Oculta'
};

export function formatPlayingCardAriaLabel(
  card: Card,
  showBack: boolean,
  actionHint?: string,
  lang: Language = getLanguage()
): string {
  if (showBack) return HIDDEN_LABELS[lang] || HIDDEN_LABELS.tr;
  const suitDict = SUIT_LABELS[lang] || SUIT_LABELS.tr;
  const rankDict = RANK_LABELS[lang] || RANK_LABELS.tr;
  const rankName = rankDict[card.symbol] || card.symbol;
  const base =
    lang === 'en'
      ? `${rankName} of ${suitDict[card.suit]}`
      : lang === 'es'
      ? `${rankName} de ${suitDict[card.suit]}`
      : `${suitDict[card.suit]} ${rankName}`;
  return actionHint ? `${base} — ${actionHint}` : base;
}
