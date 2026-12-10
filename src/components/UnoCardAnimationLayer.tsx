import React from 'react';
import { createPortal } from 'react-dom';
import { UnoCard } from '../features/uno/unoTypes';
import { UnoCardView, UnoCardBack } from './UnoCardView';
import { FlyingCard3D } from './animation/FlyingCard3D';

export interface FlyingUnoCardData {
  id: string;
  card: UnoCard;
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
  size?: 'sm' | 'md' | 'lg';
  zIndex?: number;
  motionType?: 'deal' | 'play' | 'sweep' | 'jack' | 'pisti_slam' | 'center_reveal';
  onComplete?: () => void;
}

const UNO_SIZE_CLASS = {
  sm: 'w-12 h-[72px] sm:w-14 sm:h-[84px] rounded-lg',
  md: 'w-20 h-[116px] sm:w-24 sm:h-[140px] rounded-xl',
  lg: 'w-28 h-[162px] sm:w-32 sm:h-[186px] rounded-2xl'
} as const;

const FlyingUnoCardItemInner: React.FC<{ fc: FlyingUnoCardData }> = ({ fc }) => {
  const size = fc.size || 'md';
  return (
    <FlyingCard3D
      id={fc.id}
      flight={{ ...fc, motionType: fc.motionType ?? 'deal' }}
      sizeClass={UNO_SIZE_CLASS[size]}
      zIndex={fc.zIndex ?? 70}
      defaultDuration={fc.motionType === 'play' ? 480 : 440}
      defaultArcHeight={fc.motionType === 'play' ? 120 : 85}
      front={<UnoCardView card={fc.card} size={size} />}
      back={<UnoCardBack size={size} />}
      onComplete={fc.onComplete}
    />
  );
};

const FlyingUnoCardItem = React.memo(FlyingUnoCardItemInner, (prev, next) => prev.fc.id === next.fc.id);

export const UnoCardAnimationLayer: React.FC<{
  flyingCards: FlyingUnoCardData[];
}> = React.memo(({ flyingCards }) => {
  if (flyingCards.length === 0 || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-[9999]">
      {flyingCards.map(fc => (
        <FlyingUnoCardItem key={fc.id} fc={fc} />
      ))}
    </div>,
    document.body
  );
});
