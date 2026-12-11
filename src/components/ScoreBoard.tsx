import React, { useState, useEffect, useRef } from 'react';
import { Card, Player, TableTheme } from '../types/game';
import { Volume2, VolumeX, Home, Settings, Flame, Shield, Layers, Eye } from 'lucide-react';
import { AvatarBadge } from './AvatarBadge';
import { getUserProfile, getAvatarPreset } from '../features/profile/profileManager';
import { getLanguage, onLanguageChange, translations, Language } from '../utils/i18n';

interface ScoreBoardProps {
  players: Player[];
  currentTurn: number;
  remainingDeckCount: number;
  targetScore: number;
  round: number;
  soundEnabled: boolean;
  theme: TableTheme;
  fiveRuleEnabled: boolean;
  isMultiplayer?: boolean;
  seenCards?: Card[];
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onExitToMenu: () => void;
}

const TRACKER_LABELS: Record<
  Language,
  { btn: string; title: string; fullTitle: string; safeLegend: string; matchPoint: string }
> = {
  tr: {
    btn: 'Sayaç',
    title: 'Kart Sayacı (Geçen Kartlar)',
    fullTitle: 'GEÇEN KARTLAR & GÜVENLİ ATIM',
    safeLegend: 'Yeşil = Pişti Riski Yok (4/4 biliniyor)',
    matchPoint: 'MAÇ SAYISI'
  },
  en: {
    btn: 'Tracker',
    title: 'Card Counter (Seen Cards)',
    fullTitle: 'SEEN CARDS & SAFE DISCARDS',
    safeLegend: 'Green = Pişti-Immune (4/4 accounted)',
    matchPoint: 'MATCH POINT'
  },
  de: {
    btn: 'Zähler',
    title: 'Kartenzähler (Gesehene Karten)',
    fullTitle: 'GESEHENE KARTEN & SICHERER ABWURF',
    safeLegend: 'Grün = Pişti-Sicher (4/4 bekannt)',
    matchPoint: 'MATCHBALL'
  },
  es: {
    btn: 'Contador',
    title: 'Contador de Cartas Vistas',
    fullTitle: 'CARTAS VISTAS Y DESCARTE SEGURO',
    safeLegend: 'Verde = Sin Riesgo de Pişti (4/4 vistas)',
    matchPoint: 'PUNTO DE PARTIDO'
  }
};

const TRACKER_RANKS = [
  { v: 1, l: 'A' },
  { v: 11, l: 'J' },
  { v: 10, l: '10' },
  { v: 2, l: '2' },
  { v: 13, l: 'K' },
  { v: 12, l: 'Q' },
  { v: 9, l: '9' },
  { v: 8, l: '8' },
  { v: 7, l: '7' },
  { v: 6, l: '6' },
  { v: 5, l: '5' },
  { v: 4, l: '4' },
  { v: 3, l: '3' }
];

export const ScoreBoard: React.FC<ScoreBoardProps> = React.memo(
  ({
    players,
    currentTurn,
    remainingDeckCount,
    targetScore,
    round,
    soundEnabled,
    fiveRuleEnabled,
    isMultiplayer = false,
    seenCards = [],
    onToggleSound,
    onOpenSettings,
    onExitToMenu
  }) => {
    const [lang, setLang] = useState<Language>(getLanguage());
    const [showCardTracker, setShowCardTracker] = useState(false);
    const trackerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => onLanguageChange(setLang), []);

    useEffect(() => {
      if (!showCardTracker) return;
      const handleKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setShowCardTracker(false);
      };
      const handleOutside = (e: MouseEvent) => {
        if (trackerRef.current && !trackerRef.current.contains(e.target as Node)) {
          setShowCardTracker(false);
        }
      };
      window.addEventListener('keydown', handleKey);
      window.addEventListener('mousedown', handleOutside);
      return () => {
        window.removeEventListener('keydown', handleKey);
        window.removeEventListener('mousedown', handleOutside);
      };
    }, [showCardTracker]);

    const t = translations[lang];
    const trk = TRACKER_LABELS[lang] || TRACKER_LABELS.tr;

    const user = players[0];
    const isFourPlayers = players.length === 4;

    const userTeamScore = user.score;
    const userTeamCards = isFourPlayers
      ? players[0].collectedCards.length + (players[2]?.collectedCards.length || 0)
      : user.collectedCards.length;
    const userTeamPistis = isFourPlayers
      ? players[0].pistiCount + (players[2]?.pistiCount || 0)
      : user.pistiCount;

    const rivalTeamScore = players[1]?.score || 0;
    const rivalTeamCards = isFourPlayers
      ? (players[1]?.collectedCards.length || 0) + (players[3]?.collectedCards.length || 0)
      : players[1]?.collectedCards.length || 0;
    const rivalTeamPistis = isFourPlayers
      ? (players[1]?.pistiCount || 0) + (players[3]?.pistiCount || 0)
      : players[1]?.pistiCount || 0;

    const isUserTeamTurn = currentTurn === 0 || (isFourPlayers && currentTurn === 2);
    const isRivalTeamTurn = currentTurn === 1 || (isFourPlayers && currentTurn === 3);

    const isMatchPoint =
      targetScore > 10 &&
      (userTeamScore >= targetScore - 5 || rivalTeamScore >= targetScore - 5);

    const userProgress = Math.min(100, Math.max(0, (userTeamScore / Math.max(1, targetScore)) * 100));
    const rivalProgress = Math.min(100, Math.max(0, (rivalTeamScore / Math.max(1, targetScore)) * 100));

    return (
      <header
        role="region"
        aria-label="Scoreboard"
        className="hud-compact relative w-full max-w-6xl mx-auto px-2 sm:px-4 py-1.5 min-h-[64px] flex items-center justify-between z-40 gap-2 shrink-0"
      >
        {/* Left Side: User / User Team Status Card */}
        <div
          className={`flex items-center gap-3 px-3.5 py-2 rounded-2xl border backdrop-blur-md transition-colors duration-300 ${
            isUserTeamTurn
              ? 'border-emerald-400/85 shadow-[0_0_20px_rgba(52,211,153,0.25)] bg-emerald-950/75'
              : 'border-white/15 bg-slate-950/80 opacity-90'
          }`}
        >
          <div className="relative flex items-center -space-x-2">
            <AvatarBadge
              avatarId={user.avatarId}
              customAvatarUrl={user.customAvatarUrl}
              fallbackEmoji={user.avatar}
              size="md"
              className="z-10 shadow-md"
            />
            {isFourPlayers && players[2] && (
              <AvatarBadge
                avatarId={players[2].avatarId}
                customAvatarUrl={players[2].customAvatarUrl}
                fallbackEmoji={players[2].avatar}
                size="sm"
                className="border-emerald-300/40"
              />
            )}
            {isUserTeamTurn && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 rounded-full border border-slate-950 shadow-[0_0_8px_rgba(52,211,153,0.9)] z-20" />
            )}
          </div>

          <div className="flex flex-col min-w-[108px]">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-xs text-slate-100">
                {isFourPlayers
                  ? `${t.ourTeam} (${user.name} & ${players[2]?.name || t.partner})`
                  : user.name}
              </span>
              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-semibold border border-amber-400/25">
                {user.customTitle ||
                  getUserProfile().customTitle ||
                  getAvatarPreset(user.avatarId || 'wolf').title}
              </span>
              {userTeamPistis > 0 && (
                <span className="flex items-center text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-black border border-amber-500/35 tabular-nums">
                  <Flame className="w-2.5 h-2.5 text-amber-400 mr-0.5 fill-amber-400" />
                  {userTeamPistis}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5 mt-0.5">
              <div className="flex items-baseline gap-1 tabular-nums">
                <span className="text-xl sm:text-2xl font-black text-amber-300 tracking-tight leading-none">
                  {userTeamScore}
                </span>
                <span className="text-[11px] font-semibold text-slate-400">/{targetScore}</span>
              </div>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-300 bg-white/[0.06] px-2 py-0.5 rounded-lg border border-white/10 tabular-nums">
                <Layers className="w-3 h-3 text-slate-400" />
                {userTeamCards}
              </span>
            </div>
            <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden mt-1">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-500"
                style={{ width: `${userProgress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Center Match Stats & Quick Actions */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-2 bg-slate-950/85 backdrop-blur-md border border-white/15 px-3.5 py-1 rounded-full text-xs font-semibold shadow-lg tabular-nums">
            <span className="text-amber-300 font-extrabold tracking-wide">
              {t.roundLabel} {round}
            </span>
            <span className="text-white/20">•</span>
            <span className="text-slate-200 flex items-center gap-1 font-medium">
              <span className="text-slate-400">{t.deck}:</span> {remainingDeckCount}
            </span>
            {isFourPlayers && (
              <>
                <span className="text-white/20">•</span>
                <span className="text-emerald-300 font-bold flex items-center gap-1 text-[11px]">
                  <Shield className="w-3 h-3 text-emerald-400" /> {t.fourPlayerTeam}
                </span>
              </>
            )}
            {fiveRuleEnabled && (
              <>
                <span className="text-white/20 hidden sm:inline">•</span>
                <span className="hidden sm:flex text-amber-300 font-bold items-center gap-1 text-[11px]">
                  <Flame className="w-3 h-3 fill-amber-400 text-amber-400" /> {t.instantFives}
                </span>
              </>
            )}
          </div>

          {isMatchPoint && (
            <div className="px-2.5 py-0.5 rounded-full bg-rose-600/90 text-white text-[10px] font-black border border-rose-300/70 shadow-[0_0_16px_rgba(225,29,72,0.65)] flex items-center gap-1 uppercase tracking-wider">
              <Flame className="w-3 h-3 fill-amber-200 text-amber-200" />
              <span>{trk.matchPoint}</span>
            </div>
          )}

          <div ref={trackerRef} className="relative flex items-center gap-1.5">
            {!isMultiplayer && (
              <button
                type="button"
                onClick={() => setShowCardTracker(prev => !prev)}
                title={trk.title}
                aria-label={trk.title}
                aria-expanded={showCardTracker}
                className={`p-1.5 px-2 rounded-xl transition-all border cursor-pointer shadow-sm active:scale-95 flex items-center gap-1 ${
                  showCardTracker
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-slate-950/80 hover:bg-slate-800 text-slate-300 hover:text-white border-white/10'
                }`}
              >
                <Eye className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline text-[10px] font-bold">{trk.btn}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? t.soundOff : t.soundOn}
              aria-label={soundEnabled ? t.soundOff : t.soundOn}
              className="p-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 text-slate-300 hover:text-white transition-all border border-white/10 hover:border-white/30 cursor-pointer shadow-sm active:scale-95"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              title={t.settings}
              aria-label={t.settings}
              className="p-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 text-slate-300 hover:text-white transition-all border border-white/10 hover:border-white/30 cursor-pointer shadow-sm active:scale-95"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onExitToMenu}
              title={t.exitToMenu}
              aria-label={t.exitToMenu}
              className="p-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 text-slate-300 hover:text-white transition-all border border-white/10 hover:border-white/30 cursor-pointer shadow-sm active:scale-95"
            >
              <Home className="w-3.5 h-3.5" />
            </button>

            {/* Singleplayer Tactical Card Counter Popover */}
            {!isMultiplayer && showCardTracker && (
              <div className="absolute top-10 left-1/2 -translate-x-1/2 z-50 w-72 sm:w-84 p-3 rounded-2xl bg-slate-950/95 border border-amber-400/50 shadow-[0_18px_45px_rgba(0,0,0,0.92)] backdrop-blur-xl text-left">
                <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-white/10">
                  <span className="text-[10px] font-black text-amber-300 tracking-wider">
                    {trk.fullTitle}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                    {seenCards.length}/52
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center tabular-nums">
                  {TRACKER_RANKS.map(item => {
                    const seenCount = seenCards.filter(c => c.value === item.v).length;
                    const heldInHand = user.hand.filter(c => c.value === item.v).length;
                    const isSafeHold = heldInHand > 0 && seenCount + heldInHand >= 4;
                    return (
                      <div
                        key={item.v}
                        className={`p-1 rounded-lg border text-[10px] font-mono transition-colors ${
                          isSafeHold
                            ? 'bg-emerald-950/85 border-emerald-400/80 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.25)]'
                            : seenCount >= 4
                            ? 'bg-slate-900/60 border-white/5 text-slate-500 opacity-60'
                            : seenCount > 0
                            ? 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                            : 'bg-slate-900 border-white/10 text-slate-400'
                        }`}
                      >
                        <div className="font-black text-white">{item.l}</div>
                        <div className="text-[9px]">{seenCount}/4</div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 pt-1.5 border-t border-white/10 text-[10px] text-emerald-300/85 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  <span>{trk.safeLegend}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Opponent / Rival Team Status Card */}
        <div
          className={`flex items-center gap-3 px-3.5 py-2 rounded-2xl border backdrop-blur-md transition-colors duration-300 ${
            isRivalTeamTurn
              ? 'border-rose-400/85 shadow-[0_0_20px_rgba(251,113,133,0.25)] bg-rose-950/75'
              : 'border-white/15 bg-slate-950/80 opacity-90'
          }`}
        >
          <div className="flex flex-col text-right min-w-[108px]">
            <div className="flex items-center justify-end gap-1.5 flex-wrap">
              {rivalTeamPistis > 0 && (
                <span className="flex items-center text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-black border border-amber-500/35 tabular-nums">
                  <Flame className="w-2.5 h-2.5 text-amber-400 mr-0.5 fill-amber-400" />
                  {rivalTeamPistis}
                </span>
              )}
              <span className="font-bold text-xs text-slate-100">
                {isFourPlayers
                  ? `${t.rivalTeam} (${players[1]?.name || t.opponent} & ${players[3]?.name || t.opponent2})`
                  : players[1]?.name || t.opponent}
              </span>
              {players[1] && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-semibold border border-amber-400/25">
                  {players[1].customTitle || getAvatarPreset(players[1].avatarId || 'lion').title}
                </span>
              )}
            </div>
            <div className="flex items-center justify-end gap-2.5 mt-0.5">
              <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-300 bg-white/[0.06] px-2 py-0.5 rounded-lg border border-white/10 tabular-nums">
                {rivalTeamCards}
                <Layers className="w-3 h-3 text-slate-400" />
              </span>
              <div className="flex items-baseline gap-1 tabular-nums">
                <span className="text-xl sm:text-2xl font-black text-rose-300 tracking-tight leading-none">
                  {rivalTeamScore}
                </span>
                <span className="text-[11px] font-semibold text-slate-400">/{targetScore}</span>
              </div>
            </div>
            <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden mt-1">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-500 ml-auto"
                style={{ width: `${rivalProgress}%` }}
              />
            </div>
          </div>

          <div className="relative flex items-center -space-x-2">
            {players[1] && (
              <AvatarBadge
                avatarId={players[1].avatarId}
                customAvatarUrl={players[1].customAvatarUrl}
                fallbackEmoji={players[1].avatar}
                size="md"
                className="z-10 shadow-md"
              />
            )}
            {isFourPlayers && players[3] && (
              <AvatarBadge
                avatarId={players[3].avatarId}
                customAvatarUrl={players[3].customAvatarUrl}
                fallbackEmoji={players[3].avatar}
                size="sm"
                className="border-rose-300/40"
              />
            )}
            {isRivalTeamTurn && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-rose-400 rounded-full border border-slate-950 shadow-[0_0_8px_rgba(251,113,133,0.9)] z-20" />
            )}
          </div>
        </div>
      </header>
    );
  }
);
