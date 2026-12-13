import React, { useState } from 'react';
import { Check, Copy, Eye, Link2, Play, Settings2, UserPlus } from 'lucide-react';
import {
  LobbyPlayerSlot,
  LobbySpectator,
  multiplayerManager,
} from '../../features/multiplayer/peerManager';
import { translations } from '../../utils/i18n';
import { SeatCard } from './SeatCard';

type TranslationDict = typeof translations.tr;

interface LobbyViewProps {
  t: TranslationDict;
  roomCode: string;
  isHost: boolean;
  gameType: 'pisti' | 'uno';
  playerCount: 2 | 4;
  targetScore: number;
  fiveRuleEnabled: boolean;
  slots: LobbyPlayerSlot[];
  spectators: LobbySpectator[];
  inviteBanner: string | null;
  onChangeTargetScore: (score: number) => void;
  onToggleFiveRule: () => void;
  onAddBot: (seatIndex: number) => void;
  onRemoveBot: (seatIndex: number) => void;
  onRequestSeat: (seatIndex: number) => void;
  onSwapSeats?: (fromSeatIndex: number, toSeatIndex: number) => void;
  onOpenFriendsModal?: () => void;
  onLaunch: () => void;
  onLeave: () => void;
}

const SCORE_OPTIONS = [1, 51, 101, 151];

export const LobbyView: React.FC<LobbyViewProps> = ({
  t,
  roomCode,
  isHost,
  gameType,
  playerCount,
  targetScore,
  fiveRuleEnabled,
  slots,
  spectators,
  inviteBanner,
  onChangeTargetScore,
  onToggleFiveRule,
  onAddBot,
  onRemoveBot,
  onRequestSeat,
  onSwapSeats,
  onOpenFriendsModal,
  onLaunch,
  onLeave,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [swapSourceSeat, setSwapSourceSeat] = useState<number | null>(null);

  const handleSwapClick = (seatIndex: number) => {
    if (!isHost) {
      // Guest clicking swap on an AI bot seat swaps directly with that bot
      onRequestSeat(seatIndex);
      return;
    }
    if (swapSourceSeat === null) {
      setSwapSourceSeat(seatIndex);
    } else if (swapSourceSeat === seatIndex) {
      setSwapSourceSeat(null);
    } else {
      onSwapSeats?.(swapSourceSeat, seatIndex);
      setSwapSourceSeat(null);
    }
  };

  const renderSeat = (slot: LobbyPlayerSlot) => (
    <SeatCard
      key={slot.seatIndex}
      slot={slot}
      isMe={slot.peerId === multiplayerManager.instanceId}
      canManageBots={isHost}
      canSwitchHere={true}
      canSwap={
        playerCount === 4 &&
        (isHost || Boolean(slot.isAI))
      }
      isSwapSelected={swapSourceSeat === slot.seatIndex}
      onAddBot={onAddBot}
      onRemoveBot={onRemoveBot}
      onRequestSeat={(targetSeat) => {
        if (isHost && swapSourceSeat !== null) {
          onSwapSeats?.(swapSourceSeat, targetSeat);
          setSwapSourceSeat(null);
        } else {
          onRequestSeat(targetSeat);
        }
      }}
      onSwapClick={handleSwapClick}
      labels={{
        host: t.mpHostRole,
        you: t.mpYou,
        bot: 'BOT',
        empty: slot.seatIndex === 2 ? t.mpWaitPartner : t.mpWaitOpponent,
        addBot: t.mmAddBot,
        moveHere: t.mpSitHere,
      }}
    />
  );

  const is4PTeams = playerCount === 4 && gameType === 'pisti';
  const teamASlots = slots.filter((s) => s.seatIndex === 0 || s.seatIndex === 2);
  const teamBSlots = slots.filter((s) => s.seatIndex === 1 || s.seatIndex === 3);

  const filledCount = slots.filter((s) => Boolean(s.peerId) || Boolean(s.isAI)).length;
  const isReady = filledCount === playerCount;

  const copyCode = () => {
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const copyLink = () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Room code header */}
      <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-white/45">
            {gameType === 'uno' ? 'KROMA' : 'Pişti'} · {playerCount}P
          </p>
          <p className="text-2xl font-mono font-bold tracking-[0.2em] text-white mt-0.5">
            {roomCode}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copyCode}
            title={t.mpCopyCode}
            aria-label={t.mpCopyCode}
            className="w-11 h-11 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-white/80 transition-colors"
          >
            {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={copyLink}
            title={t.mpCopyLink}
            aria-label={t.mpCopyLink}
            className="w-11 h-11 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-white/80 transition-colors"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Link2 className="w-4 h-4" />}
          </button>
          {isHost && onOpenFriendsModal && (
            <button
              type="button"
              onClick={onOpenFriendsModal}
              title={t.mmInviteFriend}
              aria-label={t.mmInviteFriend}
              className="w-11 h-11 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-white/80 transition-colors"
            >
              <UserPlus className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {inviteBanner && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {inviteBanner}
        </div>
      )}

      {/* Seats */}
      {swapSourceSeat !== null && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200 flex items-center justify-between">
          <span>Yer değiştirmek için başka bir koltuk seçin</span>
          <button
            type="button"
            onClick={() => setSwapSourceSeat(null)}
            className="text-amber-300 underline font-semibold ml-2"
          >
            İptal
          </button>
        </div>
      )}

      {is4PTeams ? (
        <div className="space-y-3">
          {/* Takım A (Seats 0 & 2) */}
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.03] p-3 space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Takım A
              </span>
              <span className="text-[10px] text-white/40">1 & 3. Koltuk</span>
            </div>
            {teamASlots.map(renderSeat)}
          </div>

          <div className="flex items-center gap-3 px-2">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-[11px] font-black tracking-widest text-white/35">VS</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          {/* Takım B (Seats 1 & 3) */}
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.03] p-3 space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                Takım B
              </span>
              <span className="text-[10px] text-white/40">2 & 4. Koltuk</span>
            </div>
            {teamBSlots.map(renderSeat)}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {slots.map(renderSeat)}
        </div>
      )}

      {/* Spectators */}
      {spectators.length > 0 && (
        <div className="flex items-center gap-2 text-xs text-white/50 px-1">
          <Eye className="w-3.5 h-3.5" />
          <span>
            {t.mmSpectate}: {spectators.map((s) => s.name).join(', ')}
          </span>
        </div>
      )}

      {/* Collapsible Pişti rules (host only) */}
      {isHost && gameType === 'pisti' && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-sm font-medium text-white/75 hover:text-white min-h-[44px]"
          >
            <span className="inline-flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-white/50" />
              {t.mpRoomSettings}
            </span>
            <span className="text-xs text-white/45">
              {targetScore === 1 ? t.mpSingleHand : `${targetScore}`}
            </span>
          </button>

          {showRules && (
            <div className="px-4 pb-4 pt-1 space-y-3 border-t border-white/10">
              <div className="flex flex-wrap gap-2">
                {SCORE_OPTIONS.map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => onChangeTargetScore(sc)}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold transition-colors min-h-[38px] ${
                      targetScore === sc
                        ? 'bg-white text-neutral-950'
                        : 'bg-white/[0.06] text-white/70 hover:text-white'
                    }`}
                  >
                    {sc === 1 ? t.mpSingleHand : `${sc}`}
                  </button>
                ))}
              </div>

              <label className="flex items-center justify-between gap-3 cursor-pointer py-1">
                <span className="text-xs text-white/70">{t.fiveRule}</span>
                <input
                  type="checkbox"
                  checked={fiveRuleEnabled}
                  onChange={onToggleFiveRule}
                  className="w-4 h-4 accent-emerald-500 rounded"
                />
              </label>
            </div>
          )}
        </div>
      )}

      {/* Footer actions */}
      <div className="flex gap-2.5 pt-1">
        <button
          type="button"
          onClick={onLeave}
          className="rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-white/80 font-semibold text-sm px-5 py-3.5 min-h-[52px] transition-colors"
        >
          {t.mpLeave}
        </button>

        {isHost ? (
          <button
            type="button"
            disabled={!isReady}
            onClick={onLaunch}
            className="flex-1 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 text-neutral-950 font-bold text-sm py-3.5 px-5 min-h-[52px] flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{t.mmStartMatch}</span>
          </button>
        ) : (
          <div className="flex-1 rounded-2xl bg-white/[0.04] border border-white/10 text-white/60 text-sm font-medium flex items-center justify-center min-h-[52px]">
            {t.mpWaitingHost}
          </div>
        )}
      </div>
    </div>
  );
};
