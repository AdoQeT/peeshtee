import React, { useLayoutEffect, useRef } from 'react';
import { Card, ShuffleStyle, TableTheme } from '../types/game';
import { CARD_DIMENSIONS, CardBackSurface, CardFrontSurface } from './CardView';
import { FlyingCard3D } from './animation/FlyingCard3D';
import { sound } from '../core/audio/soundEngine';
import { motion } from '../motion/config';
import { getLanguage, Language, translations } from '../utils/i18n';

export interface FlyingCardData {
  id: string;
  card: Card;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  startRotation: number;
  targetRotation: number;
  startFaceUp: boolean;
  endFaceUp: boolean;
  startScale?: number;
  targetScale?: number;
  duration?: number;
  arcHeight?: number;
  waypointX?: number;
  waypointY?: number;
  waypointRotation?: number;
  waypointScale?: number;
  waypointOffset?: number;
  size?: 'sm' | 'md' | 'lg';
  zIndex?: number;
  /** Motion type for physics engine tuning */
  motionType?: 'deal' | 'play' | 'sweep' | 'jack' | 'pisti_slam' | 'center_reveal';
  onComplete?: () => void;
}

interface CardAnimationLayerProps {
  isShuffling: boolean;
  shuffleStyle: ShuffleStyle;
  getDeckTargetPos: () => { x: number; y: number };
  flyingCards: FlyingCardData[];
  cardBack: string;
  theme?: TableTheme;
  graphicsQuality?: 'auto' | 'low' | 'medium' | 'high';
}

export const SHUFFLE_STYLE_NAMES: Record<ShuffleStyle, string> = {
  riffle_bridge: 'Klasik Harman & Şelale Köprüsü (Riffle & Bridge)',
  hindu_slide: 'Hindu / Üstten Paket Çekme (Hindu Shuffle)',
  triple_cut: "Kahvehane 3'lü Masa Kesimi (Triple Cut)",
  table_wash: 'Casino Çuha Harmanı (Table Wash)',
  farot_wave: 'Kavisli Yelpaze & Dalga Şelalesi (Faro Cascade)'
};

const SHUFFLE_SHORT_TITLES: Record<Language, Record<ShuffleStyle, string>> = {
  tr: {
    riffle_bridge: 'Şelale Harman',
    hindu_slide: 'Üstten Çekme',
    triple_cut: 'Üçlü Kesim',
    table_wash: 'Çuha Harmanı',
    farot_wave: 'Faro Dalgası'
  },
  en: {
    riffle_bridge: 'Riffle & Bridge',
    hindu_slide: 'Hindu Peel',
    triple_cut: 'Triple Cut',
    table_wash: 'Table Wash',
    farot_wave: 'Faro Cascade'
  },
  de: {
    riffle_bridge: 'Riffle & Brücke',
    hindu_slide: 'Hindu-Abzug',
    triple_cut: 'Dreifach-Abheben',
    table_wash: 'Tisch-Mischen',
    farot_wave: 'Faro-Welle'
  },
  es: {
    riffle_bridge: 'Riffle y Puente',
    hindu_slide: 'Mezcla Hindú',
    triple_cut: 'Corte Triple',
    table_wash: 'Lavado de Paño',
    farot_wave: 'Cascada Faro'
  }
};

const FlyingCardItemInner: React.FC<{
  fc: FlyingCardData;
  cardBack: string;
  theme?: TableTheme;
}> = ({ fc, cardBack, theme = 'traditional' }) => (
  <FlyingCard3D
    id={fc.id}
    flight={fc}
    sizeClass={CARD_DIMENSIONS[fc.size || 'md'].classes}
    zIndex={fc.zIndex ?? 60}
    defaultDuration={400}
    defaultArcHeight={38}
    front={<CardFrontSurface card={fc.card} theme={theme} compact={fc.size === 'sm'} />}
    back={<CardBackSurface cardBack={cardBack} />}
    onComplete={fc.onComplete}
  />
);

const FlyingCardItem = React.memo(
  FlyingCardItemInner,
  (prev, next) =>
    prev.fc.id === next.fc.id &&
    prev.cardBack === next.cardBack &&
    prev.theme === next.theme
);

function clampOffsets(frames: Keyframe[]): Keyframe[] {
  for (let i = 1; i < frames.length; i++) {
    if ((frames[i].offset as number) < (frames[i - 1].offset as number)) {
      frames[i].offset = frames[i - 1].offset;
    }
  }
  return frames;
}

/**
 * Multi-choreography compositor deck shuffle:
 * Honors all 5 physical ShuffleStyle techniques (`riffle_bridge`, `hindu_slide`,
 * `triple_cut`, `table_wash`, `farot_wave`) purely via WAAPI transform keyframes.
 */
const DynamicDeckShuffle: React.FC<{
  style: ShuffleStyle;
  cardBack: string;
  getDeckTargetPos: () => { x: number; y: number };
  graphicsQuality?: 'auto' | 'low' | 'medium' | 'high';
}> = ({ style, cardBack, graphicsQuality = 'auto' }) => {
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const totalCards = graphicsQuality === 'low' ? 16 : 26;
  const lang = getLanguage();
  const t = translations[lang] || translations.tr;
  const styleLabel = (SHUFFLE_SHORT_TITLES[lang] || SHUFFLE_SHORT_TITLES.tr)[style];

  useLayoutEffect(() => {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const isSmall = window.innerWidth < 640;
    const half = isSmall ? 62 : 88;
    const reduced = motion.prefersReducedMotion();
    const scale = motion.timeScale();
    const duration = Math.max(1, Math.round(1850 * scale));
    const N = totalCards;
    const animations: Animation[] = [];
    const audioTimers: number[] = [];

    if (!reduced) {
      if (style === 'riffle_bridge' || style === 'farot_wave') {
        audioTimers.push(
          window.setTimeout(() => sound.playRiffleShuffle(), duration * 0.24),
          window.setTimeout(() => sound.playTripleCut(), duration * 0.84)
        );
      } else if (style === 'table_wash') {
        audioTimers.push(
          window.setTimeout(() => sound.playWashScramble(), duration * 0.08),
          window.setTimeout(() => sound.playTripleCut(), duration * 0.85)
        );
      } else if (style === 'triple_cut') {
        audioTimers.push(
          window.setTimeout(() => sound.playTripleCut(), duration * 0.14),
          window.setTimeout(() => sound.playCardPlay(), duration * 0.86)
        );
      } else {
        // hindu_slide
        audioTimers.push(
          window.setTimeout(() => sound.playRiffleShuffle(), duration * 0.16),
          window.setTimeout(() => sound.playCardPlay(), duration * 0.88)
        );
      }
    }

    const tf = (x: number, y: number, rot: number, tilt = 0, sc = 1) =>
      `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${rot.toFixed(1)}deg) rotateX(${tilt.toFixed(1)}deg) scale(${sc})`;

    cardRefs.current.forEach((el, k) => {
      if (!el) return;
      const stackY = cy - k * 0.55;
      const jitter = ((k * 37) % 7) - 3;
      let frames: Keyframe[];

      if (style === 'hindu_slide') {
        // Packets of 4 cards peel rapidly from an upper supply stack into a lower catch palm
        const packetIdx = Math.floor(k / 4);
        const totalPackets = Math.ceil(N / 4);
        const startT = 0.16 + (packetIdx / totalPackets) * 0.54;
        const endT = Math.min(0.82, startT + 0.14);
        const supplyX = cx + (isSmall ? 46 : 70);
        const supplyY = cy - (isSmall ? 26 : 38) - (k % 4) * 0.7;
        const catchX = cx - (isSmall ? 24 : 36);

        frames = clampOffsets([
          { offset: 0, transform: tf(cx, stackY, 0), easing: 'cubic-bezier(0.22,1,0.36,1)' },
          { offset: 0.12, transform: tf(supplyX, supplyY, 8, 12), easing: 'ease-in-out' },
          { offset: startT, transform: tf(supplyX, supplyY, 8, 12), easing: 'cubic-bezier(0.3,0,0.2,1)' },
          {
            offset: (startT + endT) / 2,
            transform: tf((supplyX + catchX) / 2, supplyY - 18, -4 + jitter * 0.5, 16, 1.03),
            easing: 'ease-out'
          },
          { offset: endT, transform: tf(catchX + jitter * 0.4, stackY + 10, jitter * 0.5, 0), easing: 'linear' },
          { offset: 0.88, transform: tf(cx, stackY + 3, 0, 0, 0.995), easing: 'ease-out' },
          { offset: 0.95, transform: tf(cx, stackY - 1, 0), easing: 'ease-out' },
          { offset: 1, transform: tf(cx, stackY, 0) }
        ]);
      } else if (style === 'triple_cut') {
        // Kıraathane 3-packet table cut & brisk reverse restack
        const packet = k < N / 3 ? 0 : k < (2 * N) / 3 ? 1 : 2;
        const spreadX = packet === 0 ? -half * 1.25 : packet === 1 ? 0 : half * 1.25;
        const spreadY = packet === 1 ? cy - 26 : cy + 10;
        const restackStart = packet === 2 ? 0.44 : packet === 0 ? 0.58 : 0.72;

        frames = clampOffsets([
          { offset: 0, transform: tf(cx, stackY, 0), easing: 'cubic-bezier(0.22,1,0.36,1)' },
          {
            offset: 0.24,
            transform: tf(cx + spreadX, spreadY - (k % 9) * 0.7, (packet - 1) * 5),
            easing: 'ease-in-out'
          },
          {
            offset: restackStart,
            transform: tf(cx + spreadX, spreadY - (k % 9) * 0.7, (packet - 1) * 5),
            easing: 'cubic-bezier(0.34,1.15,0.5,1)'
          },
          {
            offset: Math.min(0.88, restackStart + 0.14),
            transform: tf(cx + jitter * 0.4, stackY - (2 - packet) * 3, jitter * 0.3),
            easing: 'ease-out'
          },
          { offset: 0.95, transform: tf(cx, stackY + 3, 0, 0, 0.995), easing: 'ease-out' },
          { offset: 1, transform: tf(cx, stackY, 0) }
        ]);
      } else if (style === 'table_wash') {
        // Casino circular baize wash: counter-rotating elliptical orbits, then neat gather
        const dir = k % 2 === 0 ? 1 : -1;
        const radiusX = (isSmall ? 58 : 96) * (0.45 + ((k * 19) % 11) / 16);
        const radiusY = (isSmall ? 34 : 54) * (0.45 + ((k * 13) % 9) / 14);
        const phase = (k / N) * Math.PI * 2;
        const p1x = cx + Math.cos(phase) * radiusX;
        const p1y = cy + Math.sin(phase) * radiusY;
        const p2x = cx + Math.cos(phase + dir * 2.1) * radiusX;
        const p2y = cy + Math.sin(phase + dir * 2.1) * radiusY;
        const p3x = cx + Math.cos(phase + dir * 4.2) * (radiusX * 0.7);
        const p3y = cy + Math.sin(phase + dir * 4.2) * (radiusY * 0.7);

        frames = clampOffsets([
          { offset: 0, transform: tf(cx, stackY, 0), easing: 'cubic-bezier(0.22,1,0.36,1)' },
          { offset: 0.22, transform: tf(p1x, p1y, dir * 28 + jitter * 4), easing: 'linear' },
          { offset: 0.48, transform: tf(p2x, p2y, dir * 82 + jitter * 6), easing: 'linear' },
          { offset: 0.72, transform: tf(p3x, p3y, dir * 135 + jitter * 4), easing: 'cubic-bezier(0.3,0,0.2,1)' },
          { offset: 0.9, transform: tf(cx + jitter * 0.5, stackY, jitter * 0.6), easing: 'ease-out' },
          { offset: 0.96, transform: tf(cx, stackY + 3, 0, 0, 0.995), easing: 'ease-out' },
          { offset: 1, transform: tf(cx, stackY, 0) }
        ]);
      } else if (style === 'farot_wave') {
        // Precision Faro interlace followed by a sinuous S-ribbon cascade wave
        const isLeft = k % 2 === 0;
        const side = isLeft ? -1 : 1;
        const norm = (k - (N - 1) / 2) / (N / 2);
        const ribbonX = cx + norm * (isSmall ? 95 : 155);
        const waveY = cy + Math.sin(norm * Math.PI) * -26;
        const snapT = Math.min(0.92, 0.68 + (k / N) * 0.2);

        frames = clampOffsets([
          { offset: 0, transform: tf(cx, stackY, 0), easing: 'cubic-bezier(0.22,1,0.36,1)' },
          { offset: 0.2, transform: tf(cx + side * (half * 0.95), stackY, side * -4), easing: 'ease-in-out' },
          { offset: 0.38, transform: tf(cx + side * 6, stackY, 0, 10), easing: 'cubic-bezier(0.22,1,0.36,1)' },
          { offset: 0.58, transform: tf(ribbonX, waveY, norm * 16, 14, 1.02), easing: 'ease-in-out' },
          { offset: snapT, transform: tf(cx, stackY, 0), easing: 'ease-out' },
          { offset: 0.96, transform: tf(cx, stackY + 3, 0, 0, 0.995), easing: 'ease-out' },
          { offset: 1, transform: tf(cx, stackY, 0) }
        ]);
      } else {
        // Classic Riffle & Waterfall Bridge
        const isLeft = k % 2 === 0;
        const layerInHalf = Math.floor(k / 2);
        const side = isLeft ? -1 : 1;
        const halfY = cy - layerInHalf * 0.7;
        const drop = 0.34 + (k / N) * 0.27;
        const land = Math.min(0.64, drop + 0.07);
        const arch = Math.sin((Math.PI * k) / (N - 1));
        const bowIn = 0.68;
        const bowPeak = 0.74;
        const release = 0.78 + (k / N) * 0.06;

        frames = clampOffsets([
          { offset: 0, transform: tf(cx, stackY, 0), easing: 'cubic-bezier(0.4,0,0.2,1)' },
          { offset: 0.08, transform: tf(cx, stackY, 0), easing: 'cubic-bezier(0.22,1,0.36,1)' },
          { offset: 0.22, transform: tf(cx + side * half, halfY - 4, side * -3, 0), easing: 'ease-in-out' },
          { offset: drop - 0.06, transform: tf(cx + side * (half - 14), halfY - 6, side * -9, 16), easing: 'ease-in' },
          {
            offset: drop - 0.005,
            transform: tf(cx + side * (half - 14), halfY - 6, side * -9, 16),
            easing: 'cubic-bezier(0.3,0,0.7,1)'
          },
          {
            offset: (drop + land) / 2,
            transform: tf(cx + side * 22, halfY - 22, side * -4 + jitter * 0.4, 10),
            easing: 'cubic-bezier(0.3,0,0.5,1)'
          },
          { offset: land, transform: tf(cx + jitter * 0.6, stackY, jitter * 0.5, 0), easing: 'linear' },
          { offset: bowIn, transform: tf(cx + jitter * 0.6, stackY, jitter * 0.5, 0), easing: 'cubic-bezier(0.3,0,0.2,1)' },
          {
            offset: bowPeak,
            transform: tf(cx + (k - N / 2) * 2.4, stackY - arch * 26, (k - N / 2) * 0.9, 0, 1.01),
            easing: 'ease-in'
          },
          {
            offset: Math.min(release, 0.9),
            transform: tf(cx + (k - N / 2) * 2.4, stackY - arch * 26, (k - N / 2) * 0.9, 0, 1.01),
            easing: 'cubic-bezier(0.5,0,0.8,0.6)'
          },
          { offset: Math.min(release + 0.07, 0.94), transform: tf(cx, stackY, 0), easing: 'ease-out' },
          { offset: 0.96, transform: tf(cx, stackY + 4, 0, 0, 0.995), easing: 'ease-out' },
          { offset: 0.98, transform: tf(cx, stackY - 1, 0), easing: 'ease-out' },
          { offset: 1, transform: tf(cx, stackY, 0) }
        ]);
      }

      animations.push(
        el.animate(frames, {
          duration,
          fill: 'forwards',
          easing: 'linear'
        })
      );
    });

    return () => {
      audioTimers.forEach(timer => window.clearTimeout(timer));
      animations.forEach(a => a.cancel());
    };
  }, [style, totalCards]);

  const sizeClasses = CARD_DIMENSIONS.md.classes;

  return (
    <div className="fixed inset-0 pointer-events-none z-50" style={{ perspective: '1100px' }}>
      <div className="absolute left-1/2 top-[24%] -translate-x-1/2 -translate-y-1/2 z-[95] animate-in fade-in duration-200">
        <div className="px-4 py-1.5 rounded-full bg-slate-950/90 border border-amber-400/35 text-slate-100 text-xs font-semibold tracking-wide shadow-xl flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
          <span>{t.shuffling}</span>
          <span className="text-amber-300/80 text-[10px] font-mono uppercase border-l border-white/15 pl-2">
            {styleLabel}
          </span>
        </div>
      </div>

      {Array.from({ length: totalCards }).map((_, idx) => (
        <div
          key={idx}
          ref={el => {
            cardRefs.current[idx] = el;
          }}
          style={{
            position: 'fixed',
            left: 0,
            top: 0,
            zIndex: 50 + idx,
            willChange: 'transform',
            boxShadow: '0 2px 5px rgba(0, 0, 0, 0.45)',
            transformStyle: 'preserve-3d'
          }}
          className={sizeClasses}
        >
          <CardBackSurface cardBack={cardBack} />
        </div>
      ))}
    </div>
  );
};

const CardAnimationLayerInner: React.FC<CardAnimationLayerProps> = ({
  isShuffling,
  shuffleStyle,
  getDeckTargetPos,
  flyingCards,
  cardBack,
  theme = 'traditional',
  graphicsQuality = 'auto'
}) => {
  if (!isShuffling && flyingCards.length === 0) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden">
      {isShuffling && (
        <DynamicDeckShuffle
          style={shuffleStyle}
          cardBack={cardBack}
          getDeckTargetPos={getDeckTargetPos}
          graphicsQuality={graphicsQuality}
        />
      )}

      {flyingCards.map(fc => (
        <FlyingCardItem key={fc.id} fc={fc} cardBack={cardBack} theme={theme} />
      ))}
    </div>
  );
};

export const CardAnimationLayer = React.memo(CardAnimationLayerInner);
