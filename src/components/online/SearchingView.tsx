import React from 'react';
import { Bot, Loader2, RefreshCw } from 'lucide-react';
import { MatchState } from '../../features/multiplayer/matchmaker';
import { translations } from '../../utils/i18n';

type TranslationDict = typeof translations.tr;

interface SearchingViewProps {
  t: TranslationDict;
  state: MatchState;
  gameType: 'pisti' | 'uno';
  playerCount: 2 | 4;
  onCancel: () => void;
  onPlayWithBots: () => void;
  onKeepSearching: () => void;
  onFillWithBots: () => void;
}

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const SearchingView: React.FC<SearchingViewProps> = ({
  t,
  state,
  gameType,
  playerCount,
  onCancel,
  onPlayWithBots,
  onKeepSearching,
  onFillWithBots,
}) => {
  const modeLabel = `${gameType === 'uno' ? 'KROMA' : 'Pişti'} · ${playerCount}P`;

  if (state.phase === 'countdown') {
    return (
      <div className="py-8 flex flex-col items-center text-center space-y-5">
        <div className="w-20 h-20 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
          <span className="text-4xl font-bold text-emerald-400 tabular-nums">
            {state.secondsLeft}
          </span>
        </div>
        <div className="space-y-1">
          <h3 className="text-xl font-bold text-white">{t.mmFound}</h3>
          <p className="text-sm text-white/60">
            {t.mmStartIn.replace('{s}', String(state.secondsLeft))}
          </p>
        </div>
        <p className="text-xs font-medium uppercase tracking-wider text-white/40">
          {modeLabel} · {state.filled}/{state.size}
        </p>
      </div>
    );
  }

  if (state.phase === 'nobody_here') {
    return (
      <div className="py-6 flex flex-col items-center text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-white/70">
          <Bot className="w-8 h-8" />
        </div>
        <div className="space-y-1.5 max-w-xs">
          <h3 className="text-lg font-bold text-white">{t.mmNobodyHere}</h3>
          <p className="text-xs font-medium text-white/45">
            {modeLabel} · {formatElapsed(state.elapsed)}
          </p>
        </div>
        <div className="w-full space-y-2.5">
          <button
            type="button"
            onClick={onPlayWithBots}
            className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-sm py-3.5 px-4 min-h-[48px] flex items-center justify-center gap-2 transition-colors"
          >
            <Bot className="w-4 h-4" />
            <span>{t.mmPlayWithBots}</span>
          </button>
          <button
            type="button"
            onClick={onKeepSearching}
            className="w-full rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-white font-semibold text-sm py-3.5 px-4 min-h-[48px] flex items-center justify-center gap-2 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t.mmKeepSearching}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full rounded-2xl text-white/55 hover:text-white text-sm font-medium py-3 min-h-[44px] transition-colors"
          >
            {t.mmCancel}
          </button>
        </div>
      </div>
    );
  }

  const elapsed = state.phase === 'searching' ? state.elapsed : 0;
  const filled = state.phase === 'searching' ? state.filled : 1;
  const size = state.phase === 'searching' ? state.size : playerCount;
  const showFillWithBots =
    state.phase === 'searching' &&
    state.isHost &&
    size === 4 &&
    elapsed >= 20 &&
    filled < size;

  return (
    <div className="py-8 flex flex-col items-center text-center space-y-6">
      <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center">
        <Loader2 className="w-7 h-7 text-emerald-400 animate-spin motion-reduce:animate-none" />
      </div>

      <div className="space-y-1.5">
        <h3 className="text-lg font-bold text-white">{t.mmSearching}</h3>
        <p className="text-sm text-white/55 tabular-nums">
          {modeLabel} · {filled}/{size} · {formatElapsed(elapsed)}
        </p>
      </div>

      <div className="w-full space-y-2.5 pt-2">
        {showFillWithBots && (
          <button
            type="button"
            onClick={onFillWithBots}
            className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-sm py-3.5 px-4 min-h-[48px] flex items-center justify-center gap-2 transition-colors"
          >
            <Bot className="w-4 h-4" />
            <span>{t.mmFillWithBots}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onCancel}
          className="w-full rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-white font-semibold text-sm py-3.5 px-4 min-h-[48px] transition-colors"
        >
          {t.mmCancel}
        </button>
      </div>
    </div>
  );
};
