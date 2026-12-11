import React, { useState } from 'react';
import { Check, Home, RotateCcw, Trophy, UserPlus } from 'lucide-react';
import { UnoPlayer } from '../uno/unoTypes';
import { AvatarBadge } from '../../components/AvatarBadge';
import { Language } from '../../utils/i18n';
import { getUserProfile } from '../profile/profileManager';
import { friendNetwork } from '../friends/friendNetwork';
import { sound } from '../../core/audio/soundEngine';

interface KromaRoundOverProps {
  isOpen: boolean;
  winner: UnoPlayer | null;
  players: UnoPlayer[];
  dpDelta: number | null;
  lang: Language;
  canRestart: boolean;
  onPlayAgain: () => void;
  onExitToMenu: () => void;
}

export const KromaRoundOver: React.FC<KromaRoundOverProps> = ({
  isOpen,
  winner,
  players,
  dpDelta,
  lang,
  canRestart,
  onPlayAgain,
  onExitToMenu
}) => {
  const [sentNames, setSentNames] = useState<Set<string>>(new Set());
  if (!isOpen || !winner) return null;

  const myProf = getUserProfile();
  const lastMatch = myProf.matchHistory?.[0];
  const hasFirstWinBonus = Boolean(
    lastMatch?.firstWinBonus && Date.now() - lastMatch.date < 60_000
  );
  const onlinePlayers = friendNetwork.getOnlinePlayers();

  const isUserWinner = winner.id === players[0]?.id;
  const sorted = [...players].sort((a, b) => b.score - a.score);

  const heading = isUserWinner
    ? lang === 'en'
      ? 'Victory!'
      : lang === 'de'
        ? 'Sieg!'
        : lang === 'es'
          ? '¡Victoria!'
          : 'Kazandın!'
    : `${winner.name} ${
        lang === 'en' ? 'Won' : lang === 'de' ? 'Gewinnt' : lang === 'es' ? 'Ganó' : 'Kazandı'
      }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="w-full max-w-sm rounded-3xl bg-[#0c0f14] border border-white/15 p-6 shadow-2xl space-y-5 text-center">
        <div className="flex flex-col items-center gap-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
            <Trophy className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight">{heading}</h2>
          {typeof dpDelta === 'number' && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-black font-mono border ${
                  dpDelta >= 0
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                    : 'bg-rose-500/20 text-rose-300 border-rose-400/40'
                }`}
              >
                {dpDelta >= 0 ? `+${dpDelta}` : dpDelta} DP
              </span>
              {hasFirstWinBonus && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-400/20 text-amber-200 border border-amber-400/40">
                  ★ {lang === 'en' ? 'First Win +15' : 'İlk Galibiyet +15'}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2 text-left">
          {sorted.map((p, idx) => (
            <div
              key={p.id}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border ${
                p.id === winner.id
                  ? 'bg-emerald-500/10 border-emerald-400/35'
                  : 'bg-white/[0.03] border-white/10'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xs font-mono text-white/45 w-4">#{idx + 1}</span>
                <AvatarBadge
                  avatarId={p.avatarId || 'wolf'}
                  customAvatarUrl={p.customAvatarUrl}
                  size="xs"
                />
                <span className="text-sm font-bold text-white truncate">{p.name}</span>
              </div>
              <div className="flex items-center gap-2">
                {!p.isAI && p.id !== players[0]?.id && (() => {
                  const alreadyFriend = myProf.friends?.some(
                    (f) => f.name.toLowerCase() === p.name.toLowerCase()
                  );
                  const onlineMatch = onlinePlayers.find(
                    (op) => op.name.toLowerCase() === p.name.toLowerCase()
                  );
                  if (alreadyFriend || !onlineMatch?.friendCode) return null;
                  const sent = sentNames.has(p.name);
                  return (
                    <button
                      type="button"
                      disabled={sent}
                      onClick={() => {
                        sound.playClick();
                        friendNetwork.sendFriendRequest({
                          friendCode: onlineMatch.friendCode,
                          name: onlineMatch.name
                        });
                        setSentNames((prev) => new Set(prev).add(p.name));
                      }}
                      title={lang === 'en' ? 'Add friend' : 'Arkadaş ekle'}
                      className="w-7 h-7 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {sent ? <Check className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                    </button>
                  );
                })()}
                <span className="text-sm font-mono font-black text-amber-300">
                  {p.score}P
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          {canRestart && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer min-h-[48px]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>
                {lang === 'en' ? 'Play Again' : lang === 'de' ? 'Nochmal' : lang === 'es' ? 'Jugar de nuevo' : 'Yeni Maç'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onExitToMenu}
            className="w-full py-3 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-white/85 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer min-h-[46px]"
          >
            <Home className="w-4 h-4" />
            <span>
              {lang === 'en' ? 'Main Menu' : lang === 'de' ? 'Hauptmenü' : lang === 'es' ? 'Menú Principal' : 'Ana Menü'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
