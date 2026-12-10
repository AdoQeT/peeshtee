import React, { useState } from 'react';
import { BRAND_NAME, BRAND_GAMES } from '../config/brand';
import {
  Play,
  Users,
  BookOpen,
  Settings as SettingsIcon,
  Sparkles,
  Swords,
  Flame,
  Trophy,
  UserPlus,
  Globe,
  Shield,
  Zap,
  Mic,
  CalendarCheck,
  X
} from 'lucide-react';
import { sound } from '../core/audio/soundEngine';
import { Card, GameSetupConfig, TableTheme } from '../types/game';
import { CardView } from './CardView';
import { AvatarBadge } from './AvatarBadge';
import { UserProfile, calculateLevel } from '../features/profile/profileManager';
import { getLanguage, onLanguageChange, translations, Language } from '../utils/i18n';
import { DailyQuestsWidget } from './DailyQuestsWidget';
import { LeaderboardModal } from './LeaderboardModal';
import { useVersionChecker } from '../hooks/useVersionChecker';

import { AmbientParticles } from './AmbientParticles';

interface MainMenuProps {
  theme: TableTheme;
  cardBack: string;
  graphicsQuality?: 'auto' | 'low' | 'medium' | 'high';
  soundEnabled: boolean;
  defaultSetup: GameSetupConfig;
  userProfile: UserProfile;
  onUpdateProfile?: (profile: UserProfile) => void;
  onSelectTheme: (theme: TableTheme, matchingCardBack?: string) => void;
  onToggleSound: () => void;
  onQuickStartGame: (config: GameSetupConfig) => void;
  onStartSinglePlayer: () => void;
  onOpenMultiplayer: () => void;
  onOpenFriends: () => void;
  isFriendsOpen?: boolean;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  onOpenGuild?: () => void;
  onStartUnoGame: () => void;
}

const SHOWCASE_LEFT_CARDS: Card[] = [
  { id: 'demo-d10', suit: 'diamonds', value: 10, symbol: '10', basePoints: 3, isSpecial: true, faceUp: true },
  { id: 'demo-hj', suit: 'hearts', value: 11, symbol: 'J', basePoints: 1, isSpecial: true, faceUp: true }
];

const SHOWCASE_RIGHT_CARDS: Card[] = [
  { id: 'demo-c2', suit: 'clubs', value: 2, symbol: '2', basePoints: 2, isSpecial: true, faceUp: true },
  { id: 'demo-sa', suit: 'spades', value: 1, symbol: 'A', basePoints: 1, isSpecial: true, faceUp: true }
];

const TARGET_SCORES = [51, 101, 151];

export const MainMenu: React.FC<MainMenuProps> = ({
  theme,
  cardBack,
  graphicsQuality = 'auto',
  soundEnabled: _soundEnabled,
  defaultSetup,
  userProfile,
  onUpdateProfile,
  onToggleSound: _onToggleSound,
  onQuickStartGame,
  onStartSinglePlayer: _onStartSinglePlayer,
  onOpenMultiplayer,
  onOpenFriends,
  isFriendsOpen = false,
  onOpenRules,
  onOpenSettings,
  onOpenProfile,
  onOpenGuild,
  onStartUnoGame
}) => {
  const [targetScore, setTargetScore] = useState<number>(defaultSetup.targetScore || 101);
  const [fiveRuleEnabled] = useState<boolean>(defaultSetup.fiveRuleEnabled ?? false);
  const [botDifficulty] = useState<'easy' | 'medium' | 'hard'>(
    defaultSetup.botDifficulty || 'medium'
  );
  const [isComingSoonOpen, setIsComingSoonOpen] = useState<boolean>(false);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(false);
  const [isQuestsOpen, setIsQuestsOpen] = useState<boolean>(
    () => window.innerWidth >= 1500 && window.innerHeight >= 700
  );
  const [lang, setLang] = useState<Language>(getLanguage());
  const [isTransitioningLang, setIsTransitioningLang] = useState(false);
  const t = translations[lang];

  const { hasUpdate, latestVersion, reloadToUpdate } = useVersionChecker();

  const lvlInfo = calculateLevel(userProfile.xp || 0);

  React.useEffect(() => {
    return onLanguageChange((newLang) => {
      setIsTransitioningLang(true);
      window.setTimeout(() => {
        setLang(newLang);
        window.setTimeout(() => {
          setIsTransitioningLang(false);
        }, 150);
      }, 150);
    });
  }, []);

  const handleClick = (action: () => void) => {
    sound.playClick();
    if (isFriendsOpen) {
      onOpenFriends();
    }
    action();
  };

  const isSakura = theme === 'sakura';
  const isMonaco = theme === 'monaco_velvet';

  const bgGradient =
    theme === 'sakura'
      ? 'bg-[radial-gradient(circle_at_50%_20%,_#4a0e36_0%,_#190520_52%,_#07020a_100%)]'
      : theme === 'estoril_blue'
      ? 'bg-[radial-gradient(circle_at_50%_20%,_#163758_0%,_#0c2136_55%,_#06111c_100%)]'
      : theme === 'alpine_white'
      ? 'bg-[radial-gradient(circle_at_50%_20%,_#2c323b_0%,_#171b21_55%,_#0c0e12_100%)]'
      : theme === 'melbourne_red'
      ? 'bg-[radial-gradient(circle_at_50%_20%,_#4d0b13_0%,_#240509_55%,_#0f0204_100%)]'
      : theme === 'monaco_velvet'
      ? 'bg-[radial-gradient(circle_at_50%_20%,_#3b0764_0%,_#240440_52%,_#0a0114_100%)]'
      : theme === 'neon_cyber'
      ? 'bg-[radial-gradient(circle_at_50%_20%,_#0e3a5c_0%,_#1e0b36_52%,_#03040c_100%)]'
      : theme === 'ottoman_palace'
      ? 'bg-[radial-gradient(circle_at_50%_20%,_#5c1127_0%,_#2e0714_52%,_#0a0205_100%)]'
      : theme === 'arctic_aurora'
      ? 'bg-[radial-gradient(circle_at_50%_20%,_#0d4f4f_0%,_#07283b_52%,_#010912_100%)]'
      : theme === 'traditional'
      ? 'bg-[radial-gradient(circle_at_50%_20%,_#064e3b_0%,_#041f17_55%,_#020c09_100%)]'
      : 'bg-[radial-gradient(circle_at_50%_20%,_#451a03_0%,_#1c1917_55%,_#090807_100%)]';

  return (
    <div
      onClick={() => {
        if (isFriendsOpen) {
          onOpenFriends();
        }
      }}
      className={`relative h-[100dvh] w-full flex flex-col items-center justify-between p-4 sm:p-6 overflow-x-hidden overflow-y-auto select-none transition-opacity duration-200 ${
        isTransitioningLang ? 'opacity-30 scale-[0.995]' : 'opacity-100 scale-100'
      } ${bgGradient}`}
    >
      {/* High-Performance Theme Particle Engine */}
      <AmbientParticles theme={theme} intensity="normal" quality={graphicsQuality} />
      {/* Pure CSS GPU Ambient Glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: isSakura
            ? 'radial-gradient(circle at 50% 45%, rgba(244, 114, 182, 0.12) 0%, rgba(225, 29, 72, 0.04) 38%, transparent 68%)'
            : isMonaco
            ? 'radial-gradient(circle at 50% 45%, rgba(245, 158, 11, 0.14) 0%, rgba(168, 85, 247, 0.08) 42%, transparent 70%)'
            : 'radial-gradient(circle at 50% 45%, rgba(245, 158, 11, 0.10) 0%, rgba(56, 189, 248, 0.04) 38%, transparent 68%)'
        }}
      />

      {/* Decorative Geometric Rings */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-[0.05]">
        <div className="w-[680px] h-[680px] rounded-full border-2 border-white" />
        <div className="absolute w-[500px] h-[500px] rounded-full border border-dashed border-white" />
      </div>

      {/* Live Client Update Notification Pill */}
      {hasUpdate && (
        <div className="relative z-30 w-full max-w-xl mx-auto mb-2 animate-bounce">
          <div className="flex items-center justify-between gap-3 px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-500/25 via-emerald-500/20 to-cyan-500/25 border-2 border-emerald-400/80 shadow-[0_0_30px_rgba(16,185,129,0.35)] backdrop-blur-xl">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-200">
              <span className="text-base animate-pulse">🚀</span>
              <span>Yeni Güncelleme Yayında {latestVersion ? `(v${latestVersion})` : ''}!</span>
            </div>
            <button
              onClick={reloadToUpdate}
              className="px-3 py-1 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 font-black text-xs font-cyber tracking-wider hover:scale-105 active:scale-95 transition-all shadow-md cursor-pointer shrink-0"
            >
              ŞİMDİ YENİLE
            </button>
          </div>
        </div>
      )}

      {/* Clean Top Navigation Bar */}
      <header className="relative z-20 shrink-0 w-full max-w-6xl flex flex-wrap items-center justify-center sm:justify-between gap-3 px-2 py-1">
        {/* Brand Pill */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/90 border border-white/15 shadow-lg">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-amber-400 to-rose-500 flex items-center justify-center text-slate-950 font-black text-xs shadow-sm">
            🂡
          </div>
          <span className="font-cyber font-black text-xs sm:text-sm tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-rose-300 to-cyan-300">
            {BRAND_NAME}
          </span>
          <span className="hidden sm:inline text-xs font-mono text-slate-400 border-l border-white/10 pl-2">
            {BRAND_GAMES}
          </span>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {/* Profile & Avatar Selector with Micro Level & XP Bar directly underneath */}
          <div className="flex flex-col items-end">
            <button
              onClick={() => handleClick(onOpenProfile)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/90 hover:bg-slate-900 border border-amber-400/40 hover:border-amber-400 text-xs font-bold text-slate-200 transition-all shadow-md group cursor-pointer"
              title={t.profile}
            >
              <AvatarBadge
                avatarId={userProfile.avatarId}
                customAvatarUrl={userProfile.customAvatarDataUrl}
                size="xs"
                isOwner={userProfile.isOwner}
              />
              <span className="text-amber-300 font-cyber font-black max-w-[70px] sm:max-w-[110px] truncate">
                {userProfile.name}
              </span>
              {userProfile.isOwner && (
                <span
                  title={t.founder}
                  className="text-amber-400 select-none text-sm drop-shadow-[0_0_6px_rgba(251,191,36,0.9)]"
                >
                  👑
                </span>
              )}
              <span className="hidden sm:inline text-[10px] font-mono text-cyan-400">
                #{userProfile.friendCode}
              </span>
            </button>

            {/* Micro Level & XP progress bar under profile box */}
            <div
              onClick={() => handleClick(onOpenProfile)}
              className="w-full px-2 mt-1 flex items-center justify-between gap-1.5 cursor-pointer group/lvl"
              title={`${t.levelLabel} ${lvlInfo.level}: ${lvlInfo.currentLevelXp}/${lvlInfo.xpForNextLevel} XP`}
            >
              <span className="text-[10px] font-mono font-black text-amber-400 tracking-wider">
                {t.levelLabel ? t.levelLabel.slice(0, 3).toUpperCase() : 'LVL'} {lvlInfo.level}
              </span>
              <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 rounded-full transition-all duration-500"
                  style={{ width: `${lvlInfo.progressPercent}%` }}
                />
              </div>
              <span className="text-[9px] font-mono text-slate-400">
                {lvlInfo.currentLevelXp}/{lvlInfo.xpForNextLevel}
              </span>
            </div>
          </div>

          {/* Discord Community Button */}
          <a
            href="https://discord.gg/WSrKGWyGWd"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => sound.playClick()}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#5865F2]/20 hover:bg-[#5865F2]/40 border border-[#5865F2]/50 text-xs font-bold text-[#8ea1e1] hover:text-white transition-all shadow-md cursor-pointer"
            title={t.discord}
          >
            <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
              <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
            </svg>
            <span className="hidden xl:inline">Discord</span>
          </a>

          {/* Global Leaderboard Button */}
          <button
            onClick={() => handleClick(() => setIsLeaderboardOpen(true))}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-amber-950/85 hover:bg-amber-900 border border-amber-400/50 text-xs font-bold text-amber-200 transition-colors shadow-md cursor-pointer"
            title={t.leaderboard || 'Liderlik Tablosu'}
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">{t.leaderboard || 'Sıralama'}</span>
          </button>

          {/* Guild / Lonca Button */}
          {onOpenGuild && (
            <button
              onClick={() => handleClick(onOpenGuild)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-emerald-950/85 hover:bg-emerald-900 border border-emerald-400/50 text-xs font-bold text-emerald-200 transition-colors shadow-md cursor-pointer"
              title="Lonca / Guild"
            >
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden md:inline">Lonca</span>
            </button>
          )}

          {/* Coming Soon Modal Button */}
          <button
            onClick={() => handleClick(() => setIsComingSoonOpen(true))}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-indigo-950/85 hover:bg-indigo-900 border border-indigo-400/40 text-xs font-bold text-indigo-200 transition-colors shadow-md cursor-pointer"
            title={t.comingSoon}
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden md:inline">{t.comingSoon}</span>
          </button>

          {/* Nasıl Oynanır (Rules) Modal Button */}
          <button
            onClick={() => handleClick(onOpenRules)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-xs font-bold text-slate-200 transition-colors shadow-md cursor-pointer"
            title="Nasıl Oynanır & Oyun Kuralları"
          >
            <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden lg:inline">{t.howToPlay}</span>
          </button>

          {/* Settings Modal Button */}
          <button
            onClick={() => handleClick(onOpenSettings)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-xs font-bold text-slate-200 transition-colors shadow-md cursor-pointer"
            title="Ayarlar & Sesler"
          >
            <SettingsIcon className="w-3.5 h-3.5 text-pink-400" />
            <span className="hidden lg:inline">{t.settings}</span>
          </button>

          {/* Social (Friends, Requests & Invites) Button — Top Right */}
          <button
            onClick={() => handleClick(onOpenFriends)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-400/50 hover:border-emerald-300 text-xs font-black text-emerald-200 transition-all shadow-[0_0_15px_rgba(16,185,129,0.25)] cursor-pointer"
            title="Sosyal — Arkadaşlar, İstekler & Canlı Maç Davetleri"
          >
            <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">{t.social}</span>
            {userProfile.incomingFriendRequests && userProfile.incomingFriendRequests.length > 0 ? (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black animate-pulse">
                {userProfile.incomingFriendRequests.length}
              </span>
            ) : userProfile.friends && userProfile.friends.length > 0 ? (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black">
                {userProfile.friends.length}
              </span>
            ) : null}
          </button>
        </div>
      </header>

      {/* Sleek Floating / Docked Side Quests Panel (Left Edge) */}
      <div className="fixed left-3 sm:left-5 bottom-3 lg:bottom-auto lg:top-24 z-30 transition-all duration-300">
        {isQuestsOpen ? (
          <div className="w-60 max-w-[85vw] shadow-[0_15px_40px_rgba(0,0,0,0.8)] animate-in fade-in slide-in-from-left-4 duration-200">
            <DailyQuestsWidget
              userProfile={userProfile}
              onProfileUpdated={onUpdateProfile}
              onClose={() => setIsQuestsOpen(false)}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setIsQuestsOpen(true);
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-950/90 hover:bg-slate-900 border border-amber-400/40 text-xs font-cyber font-black text-amber-300 shadow-[0_4px_20px_rgba(0,0,0,0.6)] backdrop-blur-md cursor-pointer transition-all hover:scale-105 active:scale-95"
            title={t.tabTasks || 'Görevler'}
          >
            <CalendarCheck className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline uppercase tracking-wider">{t.tabTasks || 'GÖREVLER'}</span>
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          </button>
        )}
      </div>

      {/* Main Hero & Clean 2-Card Arcade Mode Selector */}
      <main className="relative z-10 w-full max-w-5xl flex flex-col items-center my-auto py-4">
        {/* Title & Emblem Header */}
        <div className="flex items-center justify-center gap-8 lg:gap-12 w-full mb-6">
          {/* Left Showcase Cards */}
          <div className="hidden xl:flex items-center relative w-32 h-40 pointer-events-none">
            <div className="absolute top-2 left-0 -rotate-12 transition-transform duration-500">
              <CardView card={SHOWCASE_LEFT_CARDS[0]} cardBack={cardBack} size="md" />
            </div>
            <div className="absolute top-6 left-10 rotate-12 transition-transform duration-500">
              <CardView card={SHOWCASE_LEFT_CARDS[1]} cardBack={cardBack} size="md" />
            </div>
          </div>

          {/* Center Title Block */}
          <div className="flex flex-col items-center text-center">
            <div
              className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-widest mb-2 shadow-sm ${
                isSakura
                  ? 'bg-pink-950/80 border-pink-400/40 text-pink-200'
                  : 'bg-amber-950/80 border-amber-500/40 text-amber-300'
              }`}
            >
              <Sparkles className="w-3 h-3 text-pink-300" />
              <span>{t.arcadeHubBadge}</span>
            </div>

            <h1
              className={`text-5xl sm:text-7xl font-arcade tracking-wider text-transparent bg-clip-text drop-shadow-[0_4px_25px_rgba(0,0,0,0.8)] ${
                isSakura
                  ? 'bg-gradient-to-b from-white via-pink-200 to-rose-400'
                  : 'bg-gradient-to-b from-white via-amber-200 to-amber-500'
              }`}
            >
              {BRAND_NAME}
            </h1>
            <p
              className={`text-xs sm:text-sm font-cyber tracking-[0.28em] font-black -mt-1 ${
                isSakura ? 'text-pink-300' : 'text-cyan-400'
              }`}
            >
              {t.arcadeSubtitle}
            </p>
          </div>

          {/* Right Showcase Cards */}
          <div className="hidden xl:flex items-center relative w-32 h-40 pointer-events-none">
            <div className="absolute top-2 right-10 -rotate-12 transition-transform duration-500">
              <CardView card={SHOWCASE_RIGHT_CARDS[0]} cardBack={cardBack} size="md" />
            </div>
            <div className="absolute top-6 right-0 rotate-12 transition-transform duration-500">
              <CardView
                card={{ ...SHOWCASE_RIGHT_CARDS[1], faceUp: false }}
                cardBack={cardBack}
                size="md"
              />
            </div>
          </div>
        </div>

        {/* 2-Column Arcade Game Hub: [1] Singleplayer (Pişti & RENQ) | [2] Multiplayer Lobby */}
        <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* SECTION 1: SINGLEPLAYER (PİŞTİ & RENQ) */}
          <div className="flex flex-col justify-between rounded-3xl bg-slate-950/85 backdrop-blur-xl border border-white/15 hover:border-amber-400/50 p-5 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.75)] transition-all duration-300 relative overflow-hidden">
            <div className="absolute -top-12 -left-12 w-40 h-40 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-12 -right-12 w-40 h-40 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Section Header */}
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-white/10">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
                  <h2 className="text-base sm:text-lg font-black text-white font-cyber tracking-wide uppercase">
                    {t.offlineSectionTitle}
                  </h2>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {t.offlineSectionSub}
                </p>
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/30 shrink-0">
                {t.againstBots}
              </span>
            </div>

            <div className="space-y-4">
              {/* Sub-card A: PİŞTİ */}
              <div className="p-4 rounded-2xl bg-slate-900/85 border border-white/10 hover:border-amber-400/40 transition-all">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 shadow-md shrink-0">
                      <Swords className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-black text-white font-cyber tracking-wide">
                        {t.spTitle}
                      </h3>
                      <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                        {t.spDesc}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Target Score Selector */}
                <div className="mb-3 flex items-center justify-between bg-slate-950/85 px-3 py-1.5 rounded-xl border border-white/10">
                  <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-400" />
                    {t.target}
                  </span>
                  <div className="flex items-center gap-1">
                    {TARGET_SCORES.map(score => (
                      <button
                        key={score}
                        onClick={() => {
                          sound.playClick();
                          setTargetScore(score);
                        }}
                        className={`px-2.5 py-0.5 rounded-lg text-xs font-black font-cyber transition-all cursor-pointer ${
                          targetScore === score
                            ? 'bg-amber-400 text-slate-950 shadow-md'
                            : 'text-slate-400 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {score}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 1v1 & 4P Launch Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() =>
                      handleClick(() =>
                        onQuickStartGame({
                          playerCount: 2,
                          targetScore,
                          fiveRuleEnabled,
                          botDifficulty
                        })
                      )
                    }
                    className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs font-cyber uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[0_0_15px_rgba(245,158,11,0.35)] transition-all active:scale-95 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-slate-950" />
                    <span>{t.duel1v1}</span>
                  </button>

                  <button
                    onClick={() =>
                      handleClick(() =>
                        onQuickStartGame({
                          playerCount: 4,
                          targetScore,
                          fiveRuleEnabled,
                          botDifficulty
                        })
                      )
                    }
                    className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-300 border border-amber-400/40 hover:border-amber-400 font-black text-xs font-cyber uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{t.players4}</span>
                  </button>
                </div>
              </div>

              {/* Sub-card B: RENQ */}
              <div className="p-4 rounded-2xl bg-slate-900/85 border border-white/10 hover:border-rose-400/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 via-amber-500 to-emerald-500 flex items-center justify-center text-slate-950 shadow-md font-black italic text-xs shrink-0">
                    RENQ
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm sm:text-base font-black text-white font-cyber tracking-wide">
                        {t.renqTitle}
                      </h3>
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-400/30">
                        {t.specialMode}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                      {t.renqDesc}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => handleClick(onStartUnoGame)}
                  className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 hover:from-rose-400 hover:to-emerald-300 text-slate-950 font-black text-xs font-cyber uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(244,63,94,0.3)] transition-all active:scale-95 cursor-pointer shrink-0"
                >
                  <Flame className="w-4 h-4 text-slate-950" />
                  <span>{t.renqBtn}</span>
                </button>
              </div>
            </div>
          </div>

          {/* SECTION 2: ONLINE MULTIPLAYER LOBBY */}
          <div className="flex flex-col justify-between rounded-3xl bg-slate-950/85 backdrop-blur-xl border border-white/15 hover:border-cyan-400/60 p-5 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.75)] transition-all duration-300 relative overflow-hidden group">
            <div className="absolute -top-12 -right-12 w-48 h-48 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-12 -left-12 w-40 h-40 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

            <div>
              {/* Section Header */}
              <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                    <h2 className="text-base sm:text-lg font-black text-white font-cyber tracking-wide uppercase">
                      {t.onlineSectionTitle}
                    </h2>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {t.onlineSectionSub}
                  </p>
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/30 shrink-0">
                  {t.onlineLobbyTag}
                </span>
              </div>

              {/* Online Showcase Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-cyan-950/40 via-slate-900/90 to-blue-950/40 border border-cyan-400/25 mb-4">
                <div className="flex items-center gap-3.5 mb-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.4)] shrink-0">
                    <Globe className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-white font-cyber tracking-wide">
                      {t.mpTitle}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                      {t.mpDesc}
                    </p>
                  </div>
                </div>

                {/* Feature Highlights */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex items-center gap-2 text-xs text-slate-200">
                    <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{t.mpFeatureQuick}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-200">
                    <Swords className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>{t.mpFeatureModes}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-200">
                    <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{t.mpFeatureSocial}</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => handleClick(onOpenMultiplayer)}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-black text-xs sm:text-sm font-cyber uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(6,182,212,0.4)] transition-all active:scale-95 cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              <span>{t.mpBtn}</span>
            </button>
          </div>
        </div>
      </main>

      {/* True Bottom-Right Corner Version Tag */}
      <div className="fixed bottom-3 right-4 sm:bottom-4 sm:right-6 z-30 pointer-events-none select-none">
        <span className="text-xs sm:text-sm font-mono font-bold tracking-widest text-emerald-400 bg-slate-950/80 px-2.5 py-1 rounded-lg border border-emerald-500/30 shadow-md backdrop-blur-sm">
          v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.33.0'}
        </span>
      </div>

      {/* Coming Soon Showcase Modal */}
      {isComingSoonOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setIsComingSoonOpen(false)}
        >
          <div
            className="relative w-full max-w-2xl rounded-3xl bg-slate-950 border border-indigo-400/40 p-6 sm:p-8 shadow-[0_0_50px_rgba(99,102,241,0.25)] flex flex-col max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div>
                <h3 className="text-lg sm:text-xl font-cyber font-black text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-400" />
                  <span>{t.comingSoonTitle}</span>
                </h3>
                <p className="text-xs text-indigo-300/80 mt-1">
                  {t.comingSoonSubtitle}
                </p>
              </div>
              <button
                onClick={() => setIsComingSoonOpen(false)}
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Future Features List */}
            <div className="space-y-3.5 my-5">
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-amber-400/30 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-amber-200 font-cyber">
                    {t.rankedTitle}
                  </h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {t.rankedDesc}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/90 border border-emerald-400/30 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-emerald-200 font-cyber">
                    {t.guildsTitle}
                  </h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {t.guildsDesc}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/90 border border-amber-400/30 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-amber-200 font-cyber">
                    {t.skinsTitle}
                  </h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {t.skinsDesc}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/90 border border-cyan-400/30 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shrink-0">
                  <Mic className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-cyan-200 font-cyber">
                    {t.voiceTitle}
                  </h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {t.voiceDesc}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/90 border border-violet-400/30 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center text-violet-300 shrink-0">
                  <Swords className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-violet-200 font-cyber">
                    {t.moreGamesTitle}
                  </h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {t.moreGamesDesc}
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-white/10 flex items-center justify-between">
              <a
                href="https://discord.gg/WSrKGWyGWd"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => sound.playClick()}
                className="text-xs text-[#8ea1e1] hover:text-white flex items-center gap-1.5 transition-colors font-semibold"
              >
                <span>{t.discordCommunity}</span>
              </a>
              <button
                onClick={() => setIsComingSoonOpen(false)}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-cyber font-bold text-xs transition-colors cursor-pointer"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Leaderboard Modal */}
      <LeaderboardModal
        isOpen={isLeaderboardOpen}
        onClose={() => setIsLeaderboardOpen(false)}
        currentUserProfile={userProfile}
      />
    </div>
  );
};
