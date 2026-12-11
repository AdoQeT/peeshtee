import React from 'react';
import { Player } from '../../types/game';
import { AvatarBadge } from '../AvatarBadge';
import { getAvatarPreset } from '../../features/profile/profileManager';

interface PerimeterSeatBannersProps {
  players: Player[];
  currentTurn: number;
  isFourPlayers: boolean;
  isCountingActive: boolean;
  partnerLabel: string;
}

export const PerimeterSeatBanners: React.FC<PerimeterSeatBannersProps> = React.memo(
  ({ players, currentTurn, isFourPlayers, isCountingActive, partnerLabel }) => {
    const user = players[0];
    const topOpponentIdx = isFourPlayers ? 2 : 1;
    const topOpponent = players[topOpponentIdx] || players[1];

    return (
      <>
        {/* Top Player External Banner */}
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <span
            className={`text-xs font-bold px-3 py-1 rounded-full border transition-colors flex items-center gap-1.5 shadow-xl whitespace-nowrap ${
              currentTurn === topOpponentIdx && !isCountingActive
                ? isFourPlayers
                  ? 'bg-emerald-950/95 text-emerald-200 border-emerald-400/90 shadow-[0_0_16px_rgba(52,211,153,0.38)]'
                  : 'bg-rose-950/95 text-rose-200 border-rose-400/90 shadow-[0_0_16px_rgba(251,113,133,0.38)]'
                : 'bg-slate-950/95 text-slate-200 border-white/15'
            }`}
          >
            <AvatarBadge
              avatarId={topOpponent.avatarId}
              customAvatarUrl={topOpponent.customAvatarUrl}
              fallbackEmoji={topOpponent.avatar}
              size="xs"
              showBorder={false}
            />
            <span>{topOpponent.name}</span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 font-semibold border border-amber-400/25 truncate max-w-[115px]">
              {topOpponent.customTitle || getAvatarPreset(topOpponent.avatarId || 'wolf').title}
            </span>
            {isFourPlayers && (
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/35">
                {partnerLabel}
              </span>
            )}
          </span>
        </div>

        {/* Bottom User External Banner */}
        <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <span
            className={`text-xs font-bold px-3 py-1 rounded-full border transition-colors flex items-center gap-1.5 shadow-xl whitespace-nowrap ${
              currentTurn === 0 && !isCountingActive
                ? 'bg-emerald-950/95 text-emerald-200 border-emerald-400/90 shadow-[0_0_16px_rgba(52,211,153,0.38)]'
                : 'bg-slate-950/95 text-slate-200 border-white/15'
            }`}
          >
            <AvatarBadge
              avatarId={user.avatarId || 'wolf'}
              customAvatarUrl={user.customAvatarUrl}
              fallbackEmoji={user.avatar}
              size="xs"
              showBorder={false}
            />
            <span>{user.name}</span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 font-semibold border border-amber-400/25 truncate max-w-[115px]">
              {user.customTitle || getAvatarPreset(user.avatarId || 'wolf').title}
            </span>
          </span>
        </div>

        {/* Left Player External Horizontal Banner (4-Player Seat 3) */}
        {isFourPlayers && players[3] && (
          <div className="absolute left-2 sm:-left-3 top-1/2 -translate-y-[185px] sm:-translate-y-[205px] z-30 pointer-events-none">
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full border transition-colors flex items-center gap-1.5 shadow-xl whitespace-nowrap ${
                currentTurn === 3 && !isCountingActive
                  ? 'bg-rose-950/95 text-rose-200 border-rose-400/90 shadow-[0_0_16px_rgba(251,113,133,0.38)]'
                  : 'bg-slate-950/95 text-slate-200 border-white/15'
              }`}
            >
              <AvatarBadge
                avatarId={players[3].avatarId}
                customAvatarUrl={players[3].customAvatarUrl}
                fallbackEmoji={players[3].avatar}
                size="xs"
                showBorder={false}
              />
              <span>{players[3].name}</span>
            </span>
          </div>
        )}

        {/* Right Player External Horizontal Banner (4-Player Seat 1) */}
        {isFourPlayers && players[1] && (
          <div className="absolute right-2 sm:-right-3 top-1/2 -translate-y-[185px] sm:-translate-y-[205px] z-30 pointer-events-none">
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full border transition-colors flex items-center gap-1.5 shadow-xl whitespace-nowrap ${
                currentTurn === 1 && !isCountingActive
                  ? 'bg-rose-950/95 text-rose-200 border-rose-400/90 shadow-[0_0_16px_rgba(251,113,133,0.38)]'
                  : 'bg-slate-950/95 text-slate-200 border-white/15'
              }`}
            >
              <AvatarBadge
                avatarId={players[1].avatarId}
                customAvatarUrl={players[1].customAvatarUrl}
                fallbackEmoji={players[1].avatar}
                size="xs"
                showBorder={false}
              />
              <span>{players[1].name}</span>
            </span>
          </div>
        )}
      </>
    );
  }
);
