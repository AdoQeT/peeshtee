import React from 'react';
import { ArrowRight, Eye, Plus, Search, Users } from 'lucide-react';
import { translations } from '../../utils/i18n';

type TranslationDict = typeof translations.tr;

interface OnlineHomeProps {
  t: TranslationDict;
  gameType: 'pisti' | 'uno';
  playerCount: 2 | 4;
  joinCode: string;
  isConnecting: boolean;
  errorMsg: string | null;
  onChangeGameType: (g: 'pisti' | 'uno') => void;
  onChangePlayerCount: (c: 2 | 4) => void;
  onChangeJoinCode: (code: string) => void;
  onFindMatch: () => void;
  onCreatePrivateRoom: () => void;
  onJoinByCode: (spectate: boolean) => void;
}

export const OnlineHome: React.FC<OnlineHomeProps> = ({
  t,
  gameType,
  playerCount,
  joinCode,
  isConnecting,
  errorMsg,
  onChangeGameType,
  onChangePlayerCount,
  onChangeJoinCode,
  onFindMatch,
  onCreatePrivateRoom,
  onJoinByCode,
}) => {
  const cleanCode = joinCode.replace(/\D/g, '').slice(0, 6);
  const canJoin = cleanCode.length === 6 && !isConnecting;

  return (
    <div className="space-y-6">
      {/* Segmented selectors: Game & Size */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white/[0.04] p-1 border border-white/10 flex">
          <button
            type="button"
            onClick={() => onChangeGameType('pisti')}
            className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors min-h-[44px] ${
              gameType === 'pisti'
                ? 'bg-white text-neutral-950'
                : 'text-white/65 hover:text-white'
            }`}
          >
            Pişti
          </button>
          <button
            type="button"
            onClick={() => onChangeGameType('uno')}
            className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors min-h-[44px] ${
              gameType === 'uno'
                ? 'bg-white text-neutral-950'
                : 'text-white/65 hover:text-white'
            }`}
          >
            KROMA
          </button>
        </div>

        <div className="rounded-2xl bg-white/[0.04] p-1 border border-white/10 flex">
          {gameType === 'pisti' && (
            <button
              type="button"
              onClick={() => onChangePlayerCount(2)}
              className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors min-h-[44px] flex items-center justify-center gap-1.5 ${
                playerCount === 2
                  ? 'bg-white text-neutral-950'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>2P</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onChangePlayerCount(4)}
            className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors min-h-[44px] flex items-center justify-center gap-1.5 ${
              playerCount === 4 || gameType === 'uno'
                ? 'bg-white text-neutral-950'
                : 'text-white/65 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>4P</span>
          </button>
        </div>
      </div>

      {/* Primary CTA: Find Match */}
      <button
        type="button"
        disabled={isConnecting}
        onClick={onFindMatch}
        className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] disabled:opacity-50 text-neutral-950 font-bold text-base py-4 px-5 min-h-[56px] flex items-center justify-center gap-2.5 transition-all"
      >
        <Search className="w-5 h-5" />
        <span>{t.mmFindMatch}</span>
      </button>

      {/* Error banner */}
      {errorMsg && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      {/* Divider */}
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-white/10" />
        <span className="text-xs font-medium uppercase tracking-wider text-white/40">
          {t.mmPrivateRoom}
        </span>
        <div className="h-px flex-1 bg-white/10" />
      </div>

      {/* Private room actions */}
      <div className="space-y-3">
        <button
          type="button"
          disabled={isConnecting}
          onClick={onCreatePrivateRoom}
          className="w-full rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-white font-semibold text-sm py-3.5 px-4 min-h-[48px] flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>{t.mpCreateRoomBtn}</span>
        </button>

        <div className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={cleanCode}
            onChange={(e) => onChangeJoinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && canJoin) onJoinByCode(false);
            }}
            placeholder={t.mmEnterCode}
            className="flex-1 rounded-2xl bg-white/[0.04] border border-white/10 focus:border-emerald-500/60 focus:outline-none px-4 py-3 text-center text-base font-mono tracking-[0.25em] text-white placeholder:text-white/30 placeholder:tracking-normal placeholder:font-sans min-h-[48px]"
          />
          <button
            type="button"
            disabled={!canJoin}
            onClick={() => onJoinByCode(false)}
            aria-label={t.mpJoinBtn}
            className="rounded-2xl bg-white text-neutral-950 hover:bg-white/90 disabled:opacity-30 font-semibold px-4 min-h-[48px] inline-flex items-center gap-1.5 transition-colors"
          >
            <span className="hidden sm:inline text-sm">{t.mpJoinBtn}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canJoin}
            onClick={() => onJoinByCode(true)}
            title={t.mmSpectate}
            aria-label={t.mmSpectate}
            className="rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 disabled:opacity-30 text-white/75 px-3.5 min-h-[48px] inline-flex items-center justify-center transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
