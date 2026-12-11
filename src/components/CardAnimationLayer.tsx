import React, { useLayoutEffect, useRef } from 'react';
import { Card, ShuffleStyle, TableTheme } from '../types/game';
import { CARD_DIMENSIONS, CardBackSurface, CardFrontSurface } from './CardView';
import { FlyingCard3D } from './animation/FlyingCard3D';
import { sound } from '../core/audio/soundEngine';
import { motion } from '../motion/config';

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
  triple_cut: 'Kahvehane 3\'lü Masa Kesimi (Triple Cut)',
  table_wash: 'Casino Çorba Karıştırma (Table Wash)',
  farot_wave: 'Kavisli Yelpaze & Dalga Şelalesi (Faro Cascade)'
};

const FlyingCardItemInner: React.FC<{ fc: FlyingCardData; cardBack: string; theme?: TableTheme }> = ({
  fc,
  cardBack,
  theme = 'traditional'
}) => (
  <FlyingCard3D
    id={fc.id}
    flight={fc}
    sizeClass={CARD_DIMENSIONS[fc.size || 'md'].classes}
    zIndex={fc.zIndex ?? 60}
    defaultDuration={400}
    defaultArcHeight={38}
    front={<CardFrontSurface card={fc.card} theme={theme} />}
    back={<CardBackSurface cardBack={cardBack} />}
    onComplete={fc.onComplete}
  />
);

const FlyingCardItem = React.memo(FlyingCardItemInner, (prev, next) =>
  prev.fc.id === next.fc.id &&
  prev.cardBack === next.cardBack &&
  prev.theme === next.theme
);

/**
 * A riffle shuffle, as it is done at a table: the deck is cut in two, the halves are tilted
 * inward, the cards fall into each other one by one, the stack is bowed into a bridge and
 * released, then squared up with two taps on the felt.
 */
const DynamicDeckShuffle: React.FC<{
  style: ShuffleStyle;
  cardBack: string;
  getDeckTargetPos: () => { x: number; y: number };
  graphicsQuality?: 'auto' | 'low' | 'medium' | 'high';
}> = ({ cardBack, graphicsQuality = 'auto' }) => {
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const totalCards = graphicsQuality === 'low' ? 16 : 26;

  useLayoutEffect(() => {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const half = window.innerWidth < 640 ? 62 : 86;
    const reduced = motion.prefersReducedMotion();
    const scale = motion.timeScale();
    const duration = Math.max(1, Math.round(1900 * scale));
    const N = totalCards;
    const animations: Animation[] = [];
    const audioTimers: number[] = [];

    if (!reduced) {
      audioTimers.push(
        window.setTimeout(() => sound.playCardFan(), duration * 0.3),
        window.setTimeout(() => sound.playTripleCut(), duration * 0.86)
      );
    }

    const tf = (x: number, y: number, rot: number, tilt = 0, sc = 1) =>
      `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${rot.toFixed(1)}deg) rotateX(${tilt.toFixed(1)}deg) scale(${sc})`;

    cardRefs.current.forEach((el, k) => {
      if (!el) return;
      const isLeft = k % 2 === 0;
      const layerInHalf = Math.floor(k / 2);
      const side = isLeft ? -1 : 1;
      const jitter = ((k * 37) % 7) - 3; // stable, looks hand-made
      const stackY = cy - k * 0.55;
      const halfY = cy - layerInHalf * 0.7;

      // Time this card falls into the stack (the two halves alternate).
      const drop = 0.34 + (k / N) * 0.27;
      const land = Math.min(0.64, drop + 0.07);
      const arch = Math.sin((Math.PI * k) / (N - 1));
      const bowIn = 0.68;
      const bowPeak = 0.74;
      const release = 0.78 + (k / N) * 0.06;

      const frames: Keyframe[] = [
        { offset: 0, transform: tf(cx, stackY, 0), easing: 'cubic-bezier(0.4,0,0.2,1)' },
        { offset: 0.08, transform: tf(cx, stackY, 0), easing: 'cubic-bezier(0.22,1,0.36,1)' },
        // cut: the halves slide apart
        { offset: 0.22, transform: tf(cx + side * half, halfY - 4, side * -3, 0), easing: 'ease-in-out' },
        // tilted inward, thumbs ready
        { offset: drop - 0.06, transform: tf(cx + side * (half - 14), halfY - 6, side * -9, 16), easing: 'ease-in' },
        { offset: drop - 0.005, transform: tf(cx + side * (half - 14), halfY - 6, side * -9, 16), easing: 'cubic-bezier(0.3,0,0.7,1)' },
        // falls into the middle of the other half
        { offset: (drop + land) / 2, transform: tf(cx + side * 22, halfY - 22, side * -4 + jitter * 0.4, 10), easing: 'cubic-bezier(0.3,0,0.5,1)' },
        { offset: land, transform: tf(cx + jitter * 0.6, stackY, jitter * 0.5, 0), easing: 'linear' },
        { offset: bowIn, transform: tf(cx + jitter * 0.6, stackY, jitter * 0.5, 0), easing: 'cubic-bezier(0.3,0,0.2,1)' },
        // bridge: the stack bows into an arch
        { offset: bowPeak, transform: tf(cx + (k - N / 2) * 2.4, stackY - arch * 26, (k - N / 2) * 0.9, 0, 1.01), easing: 'ease-in' },
        { offset: Math.min(release, 0.9), transform: tf(cx + (k - N / 2) * 2.4, stackY - arch * 26, (k - N / 2) * 0.9, 0, 1.01), easing: 'cubic-bezier(0.5,0,0.8,0.6)' },
        // cascade back down
        { offset: Math.min(release + 0.07, 0.94), transform: tf(cx, stackY, 0), easing: 'ease-out' },
        // squared up with two taps
        { offset: 0.96, transform: tf(cx, stackY + 4, 0, 0, 0.995), easing: 'ease-out' },
        { offset: 0.98, transform: tf(cx, stackY - 1, 0), easing: 'ease-out' },
        { offset: 1, transform: tf(cx, stackY, 0) }
      ];
      // WAAPI needs non-decreasing offsets.
      for (let i = 1; i < frames.length; i++) {
        if ((frames[i].offset as number) < (frames[i - 1].offset as number)) {
          frames[i].offset = frames[i - 1].offset;
        }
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
      audioTimers.forEach(t => window.clearTimeout(t));
      animations.forEach(a => a.cancel());
    };
  }, [totalCards]);

  const sizeClasses = CARD_DIMENSIONS.md.classes;

  return (
    <div className="fixed inset-0 pointer-events-none z-50" style={{ perspective: '1100px' }}>
      <div className="absolute left-1/2 top-[24%] -translate-x-1/2 -translate-y-1/2 z-[95] animate-in fade-in duration-200">
        <div className="px-4 py-1.5 rounded-full bg-slate-950/90 border border-white/20 text-slate-200 font-cyber text-xs font-bold tracking-wider">
          Deste karılıyor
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
