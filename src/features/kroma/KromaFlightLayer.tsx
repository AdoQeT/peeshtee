import React from 'react';
import { UnoCard } from '../uno/unoTypes';
import { FlyingCard3D } from '../../components/animation/FlyingCard3D';
import { UnoCardView, UnoCardBack } from '../../components/UnoCardView';

type KromaMotionType = 'deal' | 'play' | 'sweep' | 'jack' | 'pisti_slam' | 'center_reveal';

export interface KromaFlight {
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
  motionType: KromaMotionType;
  duration: number;
  arcHeight: number;
  onComplete: () => void;
}

export interface KromaShockwave {
  id: string;
  x: number;
  y: number;
  colorHex: string;
  large?: boolean;
}

interface KromaFlightLayerProps {
  flights: KromaFlight[];
  shockwaves: KromaShockwave[];
}

export const KromaFlightLayer: React.FC<KromaFlightLayerProps> = ({
  flights,
  shockwaves
}) => {
  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {shockwaves.map((sw) => (
        <div
          key={sw.id}
          style={{
            left: sw.x,
            top: sw.y,
            borderColor: sw.colorHex,
            boxShadow: `0 0 32px ${sw.colorHex}`,
            width: sw.large ? 220 : 140,
            height: sw.large ? 220 : 140,
            marginLeft: sw.large ? -110 : -70,
            marginTop: sw.large ? -110 : -70
          }}
          className="absolute rounded-full border-4 opacity-0 animate-[ping_0.55s_cubic-bezier(0.16,1,0.3,1)_1]"
        />
      ))}

      {flights.map((f) => (
        <FlyingCard3D
          key={f.id}
          id={f.id}
          flight={f}
          sizeClass="w-20 h-[116px] sm:w-24 sm:h-[140px] rounded-xl"
          zIndex={70}
          defaultDuration={f.duration}
          defaultArcHeight={f.arcHeight}
          front={<UnoCardView card={f.card} size="md" />}
          back={<UnoCardBack size="md" />}
          onComplete={f.onComplete}
        />
      ))}
    </div>
  );
};
