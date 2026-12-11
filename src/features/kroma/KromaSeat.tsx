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
  seatRef: (el: HTMLDivElement | null) => void;
}

export const KromaSeat: React.FC<KromaSeatProps> = ({
  player,
  position,
  isTurn,
  accentHex,
  bubble,
  seatRef
}) => {
  const cardCount = player.hand.length;
  const visibleCards = Math.min(cardCount, 7);
  const isSide = position === 'left' || position === 'right';
  const isKromaAlert = cardCount === 1;

  const containerPos =
    position === 'top'
      ? 'top-14 sm:top-16 left-1/2 -translate-x-1/2 flex-col items-center'
      : position === 'left'
        ? 'left-2 sm:left-5 top-[44%] -translate-y-1/2 flex-row items-center'
        : 'right-2 sm:right-5 top-[44%] -translate-y-1/2 flex-row-reverse items-center';

  return (
    <div className={`absolute z-20 flex gap-2.5 select-none ${containerPos}`}>
      {/* Player chip */}
      <div
        className={`relative flex items-center gap-2 rounded-2xl px-2.5 py-1.5 backdrop-blur-md border transition-all duration-300 ${
          isTurn
            ? 'bg-slate-900/90 scale-105 shadow-xl'
            : 'bg-slate-950/70 border-white/10 opacity-85'
        }`}
        style={
          isTurn
            ? { borderColor: accentHex, boxShadow: `0 0 22px ${accentHex}55` }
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
            <span className="text-[10px] font-mono font-bold text-white/60">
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

      {/* Fanned card stack (exact flight anchor) */}
      <div
        ref={seatRef}
        className={`relative flex items-center justify-center ${
          isSide ? 'w-12 h-24 sm:w-14 sm:h-28' : 'w-28 h-14 sm:w-36 sm:h-16'
        }`}
      >
        {Array.from({ length: visibleCards }).map((_, idx) => {
          const offset = idx - (visibleCards - 1) / 2;
          const style: React.CSSProperties = isSide
            ? {
                position: 'absolute',
                transform: `translateY(${offset * 8}px) rotate(${
                  position === 'left' ? 90 + offset * 4 : -90 + offset * 4
                }deg) scale(0.62)`
              }
            : {
                position: 'absolute',
                transform: `translateX(${offset * 13}px) rotate(${offset * 5}deg) scale(0.62)`
              };
          return (
            <div key={idx} style={style} className="pointer-events-none">
              <UnoCardBack size="sm" />
            </div>
          );
        })}
      </div>
    </div>
  );
};
