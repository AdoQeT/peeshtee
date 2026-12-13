import React from 'react';
import { ArrowLeftRight, Bot, Crown, Plus, X } from 'lucide-react';
import { LobbyPlayerSlot } from '../../features/multiplayer/peerManager';
import { AvatarBadge } from '../AvatarBadge';

interface SeatCardProps {
  slot: LobbyPlayerSlot;
  isMe: boolean;
  canManageBots: boolean;
  canSwitchHere: boolean;
  canSwap?: boolean;
  isSwapSelected?: boolean;
  onAddBot: (seatIndex: number) => void;
  onRemoveBot: (seatIndex: number) => void;
  onRequestSeat: (seatIndex: number) => void;
  onSwapClick?: (seatIndex: number) => void;
  labels: {
    host: string;
    you: string;
    bot: string;
    empty: string;
    addBot: string;
    moveHere: string;
  };
}

export const SeatCard: React.FC<SeatCardProps> = ({
  slot,
  isMe,
  canManageBots,
  canSwitchHere,
  canSwap = false,
  isSwapSelected = false,
  onAddBot,
  onRemoveBot,
  onRequestSeat,
  onSwapClick,
  labels,
}) => {
  const isOccupied = Boolean(slot.peerId) || Boolean(slot.isAI);

  if (!isOccupied) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-3.5 min-h-[68px]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-white/35 text-sm font-semibold">
            {slot.seatIndex + 1}
          </div>
          <span className="text-sm text-white/45 truncate">{labels.empty}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canSwitchHere && (
            <button
              type="button"
              onClick={() => onRequestSeat(slot.seatIndex)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 px-3 py-2 text-xs font-medium text-emerald-300 transition-colors min-h-[40px]"
            >
              <span>{labels.moveHere}</span>
            </button>
          )}
          {canManageBots && (
            <button
              type="button"
              onClick={() => onAddBot(slot.seatIndex)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 px-3 py-2 text-xs font-medium text-white/80 transition-colors min-h-[40px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{labels.addBot}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 min-h-[68px] transition-colors ${
        isSwapSelected
          ? 'border-amber-400/70 bg-amber-500/[0.12]'
          : isMe
          ? 'border-emerald-500/40 bg-emerald-500/[0.07]'
          : 'border-white/10 bg-white/[0.04]'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {slot.isAI ? (
          <div className="w-10 h-10 rounded-xl bg-white/[0.08] border border-white/10 flex items-center justify-center text-white/75 shrink-0">
            <Bot className="w-5 h-5" />
          </div>
        ) : (
          <AvatarBadge
            avatarId={slot.avatarId || 'wolf'}
            customAvatarUrl={slot.customAvatarUrl}
            size="sm"
          />
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-white truncate">
              {slot.name}
            </span>
            {slot.isHost && (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                <Crown className="w-3 h-3" />
                {labels.host}
              </span>
            )}
            {isMe && !slot.isHost && (
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/80">
                {labels.you}
              </span>
            )}
            {slot.isAI && (
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/65">
                {labels.bot}
              </span>
            )}
          </div>
          {slot.level && !slot.isAI && (
            <p className="text-xs text-white/45 mt-0.5">Lv. {slot.level}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {canSwap && onSwapClick && (
          <button
            type="button"
            onClick={() => onSwapClick(slot.seatIndex)}
            title="Yer Değiştir"
            aria-label="Swap seat"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
              isSwapSelected
                ? 'bg-amber-400 text-neutral-950'
                : 'bg-white/[0.06] hover:bg-white/[0.14] text-white/70 hover:text-white'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
        )}
        {canManageBots && slot.isAI && (
          <button
            type="button"
            onClick={() => onRemoveBot(slot.seatIndex)}
            aria-label="Remove bot"
            className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-red-500/20 text-white/60 hover:text-red-300 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
