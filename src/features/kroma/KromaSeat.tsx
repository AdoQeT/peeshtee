import React from 'react';
import { UnoPlayer } from '../uno/unoTypes';
import { AvatarBadge } from '../../components/AvatarBadge';
import { UnoCardBack } from '../../components/UnoCardView';

interface KromaSeatProps {
  player: UnoPlayer;
  position: 'left' | 'top' | 'right';
  isTurn: boolean;
  accentHex: string;
  bubble?: string;
  lowQuality?: boolean;
  seatRef: (el: HTMLDivElement | null) => void;
}

const KromaSeatInner: React.FC<KromaSeatProps> = ({
  player,
  position,
  isTurn,
  accentHex,
  bubble,
  lowQuality = false,
  seatRef
}) => {
  const cardCount = player.hand.length;
  const visibleCards = Math.min(cardCount, 9);
  const isSide = position === 'left' || position === 'right';
  const isKromaAlert = cardCount === 1;

  const containerPos =
    position === 'top'
      ? 'top-14 sm:top-16 left-1/2 -translate-x-1/2 flex-col items-center'
      : position === 'left'
        ? 'left-2 sm:left-5 top-[44%] -translate-y-1/2 flex-row items-center'
        : 'right-2 sm:right-5 top-[44%] -translate-y-1/2 flex-row-reverse items-center';

  // Active player's hand steps 1 notch forward toward center of the table so turn ownership is unmistakable
  const handStepClass = isTurn
    ? position === 'top'
      ? 'translate-y-4 scale-110'
      : position === 'left'
        ? 'translate-x-5 scale-110'
        : '-translate-x-5 scale-110'
    : 'translate-x-0 translate-y-0 scale-95 opacity-70';

  return (
    <div className={`absolute z-20 flex gap-3 select-none ${containerPos}`}>
      {/* Player chip */}
      <div
        className={`relative flex items-center gap-2 rounded-2xl px-2.5 py-1.5 ${
          lowQuality ? '' : 'backdrop-blur-md'
        } border transition-all duration-300 ${
          isTurn
            ? 'bg-slate-900/95 scale-105 shadow-xl'
            : 'bg-slate-950/75 border-white/10 opacity-75'
        }`}
        style={
          isTurn
            ? { borderColor: accentHex, boxShadow: `0 0 24px ${accentHex}66` }
            : undefined
        }
      >
        <AvatarBadge
          avatarId={player.avatarId || 'wolf'}
          customAvatarUrl={player.customAvatarUrl}
          size="xs"
        />
        <div className="min-w-0 max-w-[84px] sm:max-w-[110px]">
          <p className="text-xs font-bold text-white truncate leading-tight">
            {player.name}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span
              className={`text-[10px] font-mono font-bold ${
                isTurn ? 'text-emerald-300' : 'text-white/55'
              }`}
            >
              {cardCount}
            </span>
            {isKromaAlert && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-neutral-950 text-[9px] font-black tracking-wider animate-pulse">
                KROMA!
              </span>
            )}
          </div>
        </div>

        {bubble && (
          <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-slate-900/95 border border-white/20 text-[10px] font-semibold text-white shadow-lg pointer-events-none z-30">
            {bubble}
          </div>
        )}
      </div>

      {/* Fanned card stack — generously sized & fixed anchor box */}
      <div
        ref={seatRef}
        className={`relative flex items-center justify-center transition-all duration-300 ease-out ${
          isSide ? 'w-20 h-36 sm:w-24 sm:h-44' : 'w-44 h-24 sm:w-56 sm:h-28'
        } ${handStepClass}`}
      >
        {Array.from({ length: visibleCards }).map((_, idx) => {
          const offset = idx - (visibleCards - 1) / 2;
          const style: React.CSSProperties = isSide
            ? {
                position: 'absolute',
                transform: `translateY(${offset * 12}px) rotate(${
                  position === 'left' ? 90 + offset * 4 : -90 + offset * 4
                }deg) scale(0.95)`
              }
            : {
                position: 'absolute',
                transform: `translateX(${offset * 18}px) rotate(${offset * 5}deg) scale(0.95)`
              };
          return (
            <div
              key={idx}
              style={style}
              className="pointer-events-none transition-transform duration-300 ease-out"
            >
              <UnoCardBack size="sm" />
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const KromaSeat = React.memo(KromaSeatInner);
