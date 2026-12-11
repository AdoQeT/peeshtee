import React, { useState } from 'react';
import { BRAND_NAME, BRAND_GAMES } from '../config/brand';
import {
  Play,
  Users,
  BookOpen,
  Settings as SettingsIcon,
  Swords,
  Flame,
  Trophy,
  UserPlus,
  Globe,
  Shield,
  Zap,
  CalendarCheck,
  Spade,
  Crown,
  Palette,
  Bot
} from 'lucide-react';
import { sound } from '../core/audio/soundEngine';
import { AIDifficulty, Card, GameSetupConfig, TableTheme } from '../types/game';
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
  onOpenAtelier?: () => void;
  onStartUnoGame: () => void;
}

const SHOWCASE_LEFT_CARDS: Card[] = [
  { id: 'demo-d10', suit: 'diamonds', value: 10, symbol: '10', basePoints: 3, isSpecial: true, faceUp: true },
  { id: 'demo-hj', suit: 'hearts', value: 11, symbol: 'J', basePoints: 1, isSpecial: true, faceUp: true }
];

const SHOWCASE_RIGHT_CARDS: Card[] = [
  { id: 'demo-c2', suit: 'clubs', value: 2, symbol: '2', basePoints: 2, isSpecial: true, faceUp: true },
  { id: 'demo-sa', suit: 'spades', value: 1, symbol: 'A', basePoints: 1, isSpecial: true, faceUp: false }
];

const TARGET_SCORES = [51, 101, 151];

const MENU_EXTRAS: Record<
  Language,
  {
    atelier: string;
    guild: string;
    aiLabel: string;
    easy: string;
    medium: string;
    hard: string;
    fiveRule: string;
    updateAvailable: string;
    reloadNow: string;
  }
> = {
  tr: {
    atelier: 'Atölye',
    guild: 'Lonca',
    aiLabel: 'Bot Ustası',
    easy: 'Kolay',
    medium: 'Orta',
    hard: 'Usta',
    fiveRule: "5'li Kural",
    updateAvailable: 'Yeni Güncelleme Yayında',
    reloadNow: 'ŞİMDİ YENİLE'
  },
  en: {
    atelier: 'Atelier',
    guild: 'Guild',
    aiLabel: 'Bot Skill',
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Master',
    fiveRule: '5-Slam Rule',
    updateAvailable: 'New Update Available',
    reloadNow: 'RELOAD NOW'
  },
  de: {
    atelier: 'Atelier',
    guild: 'Gilde',
    aiLabel: 'Bot-Stärke',
    easy: 'Leicht',
    medium: 'Mittel',
    hard: 'Meister',
    fiveRule: '5er-Regel',
    updateAvailable: 'Neues Update verfügbar',
    reloadNow: 'JETZT LADEN'
  },
  es: {
    atelier: 'Atelier',
    guild: 'Clan',
    aiLabel: 'Nivel Bot',
    easy: 'Fácil',
    medium: 'Medio',
    hard: 'Maestro',
    fiveRule: 'Regla del 5',
    updateAvailable: 'Nueva Actualización Disponible',
    reloadNow: 'ACTUALIZAR'
  }
};

function getMenuBackdrop(theme: TableTheme): string {
  switch (theme) {
    case 'sakura':
      return 'bg-[radial-gradient(circle_at_50%_18%,_#4a0e36_0%,_#190520_52%,_#07020a_100%)]';
    case 'estoril_blue':
      return 'bg-[radial-gradient(circle_at_50%_18%,_#163758_0%,_#0c2136_55%,_#06111c_100%)]';
    case 'alpine_white':
      return 'bg-[radial-gradient(circle_at_50%_18%,_#2c323b_0%,_#171b21_55%,_#0c0e12_100%)]';
    case 'melbourne_red':
      return 'bg-[radial-gradient(circle_at_50%_18%,_#4d0b13_0%,_#240509_55%,_#0f0204_100%)]';
    case 'monaco_velvet':
      return 'bg-[radial-gradient(circle_at_50%_18%,_#3b0764_0%,_#240440_52%,_#0a0114_100%)]';
    case 'neon_cyber':
      return 'bg-[radial-gradient(circle_at_50%_18%,_#0e3a5c_0%,_#1e0b36_52%,_#03040c_100%)]';
    case 'ottoman_palace':
      return 'bg-[radial-gradient(circle_at_50%_18%,_#5c1127_0%,_#2e0714_52%,_#0a0205_100%)]';
    case 'arctic_aurora':
      return 'bg-[radial-gradient(circle_at_50%_18%,_#0d4f4f_0%,_#07283b_52%,_#010912_100%)]';
    case 'traditional':
      return 'bg-[radial-gradient(circle_at_50%_18%,_#084c3a_0%,_#041f17_55%,_#020c09_100%)]';
    case 'luxury_gold':
    default:
      return 'bg-[radial-gradient(circle_at_50%_18%,_#451a03_0%,_#1c1917_55%,_#090807_100%)]';
  }
}

export const MainMenu: React.FC<MainMenuProps> = ({
  theme,
  cardBack,
  graphicsQuality = 'auto',
  defaultSetup,
  userProfile,
  onUpdateProfile,
  onSelectTheme: _onSelectTheme,
  onQuickStartGame,
  onOpenMultiplayer,
  onOpenFriends,
  isFriendsOpen = false,
  onOpenRules,
  onOpenSettings,
  onOpenProfile,
  onOpenGuild,
  onOpenAtelier,
  onStartUnoGame
}) => {
  const [targetScore, setTargetScore] = useState<number>(defaultSetup.targetScore || 101);
  const [fiveRuleEnabled, setFiveRuleEnabled] = useState<boolean>(
    defaultSetup.fiveRuleEnabled ?? false
  );
  const [botDifficulty, setBotDifficulty] = useState<AIDifficulty>(
    defaultSetup.botDifficulty || 'medium'
  );
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(false);
  const [isQuestsOpen, setIsQuestsOpen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth >= 1500 && window.innerHeight >= 700
  );
  const [flippedDemoCards, setFlippedDemoCards] = useState<Record<string, boolean>>({});
  const [lang, setLang] = useState<Language>(getLanguage());
  const [isTransitioningLang, setIsTransitioningLang] = useState(false);

  const t = translations[lang];
  const mx = MENU_EXTRAS[lang] || MENU_EXTRAS.tr;

  const { hasUpdate, latestVersion, reloadToUpdate } = useVersionChecker();
  const lvlInfo = calculateLevel(userProfile.xp || 0);

  React.useEffect(() => {
    return onLanguageChange(newLang => {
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

  const toggleDemoFlip = (id: string) => {
    sound.playCardPlay();
    setFlippedDemoCards(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const isSakura = theme === 'sakura';
  const isMonaco = theme === 'monaco_velvet';

  return (
    <div
      onClick={() => {
        if (isFriendsOpen) {
          onOpenFriends();
        }
      }}
      className={`relative h-[100dvh] w-full flex flex-col items-center justify-between p-4 sm:p-6 overflow-x-hidden overflow-y-auto select-none transition-opacity duration-200 ${
        isTransitioningLang ? 'opacity-30 scale-[0.995]' : 'opacity-100'
      } ${getMenuBackdrop(theme)}`}
    >
      {/* Theme Particle Engine */}
      <AmbientParticles theme={theme} intensity="normal" quality={graphicsQuality} />

      {/* Warm Salon Overhead Spotlight */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: isSakura
            ? 'radial-gradient(circle at 50% 42%, rgba(244, 114, 182, 0.11) 0%, rgba(225, 29, 72, 0.04) 40%, transparent 70%)'
            : isMonaco
            ? 'radial-gradient(circle at 50% 42%, rgba(245, 158, 11, 0.12) 0%, rgba(168, 85, 247, 0.07) 42%, transparent 70%)'
            : 'radial-gradient(circle at 50% 42%, rgba(245, 158, 11, 0.09) 0%, rgba(16, 185, 129, 0.04) 40%, transparent 70%)'
        }}
      />

      {/* Subtle Architectural Hairline Compass */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-[0.04]">
        <div className="w-[660px] h-[660px] rounded-full border border-white" />
        <div className="absolute w-[480px] h-[480px] rounded-full border border-dashed border-white" />
      </div>

      {/* Live Client Update Notification Pill */}
      {hasUpdate && (
        <div className="relative z-30 w-full max-w-xl mx-auto mb-2">
          <div className="flex items-center justify-between gap-3 px-4 py-2 rounded-2xl bg-emerald-950/90 border border-emerald-400/75 shadow-[0_0_25px_rgba(16,185,129,0.3)] backdrop-blur-xl">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-200">
              <span>
                {mx.updateAvailable} {latestVersion ? `(v${latestVersion})` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={reloadToUpdate}
              className="px-3 py-1 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs tracking-wider transition-all shadow-md cursor-pointer shrink-0"
            >
              {mx.reloadNow}
            </button>
          </div>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="relative z-20 shrink-0 w-full max-w-6xl flex flex-wrap items-center justify-center sm:justify-between gap-2 px-2 py-1">
        {/* Brand Emblem */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/90 border border-white/15 shadow-lg">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-amber-300 to-amber-500 flex items-center justify-center text-slate-950 font-black text-xs shadow-xs">
            <Spade className="w-3.5 h-3.5 fill-slate-950" aria-hidden="true" />
          </div>
          <span className="font-black text-xs sm:text-sm tracking-[0.14em] text-amber-200">
            {BRAND_NAME}
          </span>
          <span className="hidden xl:inline text-[11px] font-medium text-slate-400 border-l border-white/10 pl-2">
            {BRAND_GAMES}
          </span>
        </div>

        {/* Unified Action Controls */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {/* Player Identity & Level Progress */}
          <div className="flex flex-col items-end mr-0.5">
            <button
              type="button"
              onClick={() => handleClick(onOpenProfile)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/90 hover:bg-slate-900 border border-amber-400/35 hover:border-amber-400/80 text-xs font-bold text-slate-200 transition-all shadow-md cursor-pointer"
              title={t.profile}
            >
              <AvatarBadge
                avatarId={userProfile.avatarId}
                customAvatarUrl={userProfile.customAvatarDataUrl}
                size="xs"
                isOwner={userProfile.isOwner}
              />
              <span className="text-amber-200 font-extrabold max-w-[76px] sm:max-w-[116px] truncate">
                {userProfile.name}
              </span>
              {userProfile.isOwner && (
                <span title={t.founder} className="text-amber-400 select-none">
                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              )}
              <span className="hidden sm:inline text-[10px] font-mono text-slate-400 tabular-nums">
                #{userProfile.friendCode}
              </span>
            </button>

            <div
              onClick={() => handleClick(onOpenProfile)}
              className="w-full px-2 mt-1 flex items-center justify-between gap-1.5 cursor-pointer tabular-nums"
              title={`${t.levelLabel} ${lvlInfo.level}: ${lvlInfo.currentLevelXp}/${lvlInfo.xpForNextLevel} XP`}
            >
              <span className="text-[10px] font-mono font-bold text-amber-400 tracking-wider">
                {t.levelLabel ? t.levelLabel.slice(0, 3).toUpperCase() : 'LVL'} {lvlInfo.level}
              </span>
              <div className="flex-1 h-1.5 rounded-full bg-slate-900 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-amber-300 rounded-full transition-all duration-500"
                  style={{ width: `${lvlInfo.progressPercent}%` }}
                />
              </div>
              <span className="text-[9px] font-mono text-slate-400">
                {lvlInfo.currentLevelXp}/{lvlInfo.xpForNextLevel}
              </span>
            </div>
          </div>

          {/* Table & Deck Atelier (Live Skin Studio) */}
          {onOpenAtelier && (
            <button
              type="button"
              onClick={() => handleClick(onOpenAtelier)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-amber-500/12 hover:bg-amber-500/22 border border-amber-400/35 text-xs font-semibold text-amber-200 transition-colors cursor-pointer"
              title={mx.atelier}
            >
              <Palette className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden md:inline">{mx.atelier}</span>
            </button>
          )}

          {/* Daily Quests */}
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setIsQuestsOpen(o => !o);
            }}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
              isQuestsOpen
                ? 'bg-white/15 border-white/30 text-white'
                : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-slate-200'
            }`}
            title={t.tabTasks || 'Görevler'}
          >
            <CalendarCheck className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden md:inline">{t.tabTasks || 'Görevler'}</span>
          </button>

          {/* Global Leaderboard */}
          <button
            type="button"
            onClick={() => handleClick(() => setIsLeaderboardOpen(true))}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
            title={t.leaderboard || 'Liderlik Tablosu'}
          >
            <Trophy className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden md:inline">{t.leaderboard || 'Sıralama'}</span>
          </button>

          {/* Guild / Lonca */}
          {onOpenGuild && (
            <button
              type="button"
              onClick={() => handleClick(onOpenGuild)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
              title={mx.guild}
            >
              <Shield className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden md:inline">{mx.guild}</span>
            </button>
          )}

          {/* Rules */}
          <button
            type="button"
            onClick={() => handleClick(onOpenRules)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
            title={t.howToPlay}
          >
            <BookOpen className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden xl:inline">{t.howToPlay}</span>
          </button>

          {/* Settings */}
          <button
            type="button"
            onClick={() => handleClick(onOpenSettings)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
            title={t.settings}
          >
            <SettingsIcon className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden xl:inline">{t.settings}</span>
          </button>

          {/* Social Drawer */}
          <button
            type="button"
            onClick={() => handleClick(onOpenFriends)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
            title={t.social}
          >
            <UserPlus className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden sm:inline">{t.social}</span>
            {userProfile.incomingFriendRequests && userProfile.incomingFriendRequests.length > 0 ? (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black tabular-nums">
                {userProfile.incomingFriendRequests.length}
              </span>
            ) : userProfile.friends && userProfile.friends.length > 0 ? (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black tabular-nums">
                {userProfile.friends.length}
              </span>
            ) : null}
          </button>

          {/* Discord */}
          <a
            href="https://discord.gg/WSrKGWyGWd"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => sound.playClick()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#5865F2]/15 hover:bg-[#5865F2]/30 border border-[#5865F2]/40 text-xs font-semibold text-[#9aaaf0] hover:text-white transition-colors cursor-pointer"
            title={t.discord}
          >
            <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
            </svg>
            <span className="hidden xl:inline">Discord</span>
          </a>
        </div>
      </header>

      {/* Floating Daily Quests Panel */}
      {isQuestsOpen && (
        <div className="fixed left-3 sm:left-5 top-16 z-30 w-60 max-w-[85vw] shadow-[0_15px_40px_rgba(0,0,0,0.75)]">
          <DailyQuestsWidget
            userProfile={userProfile}
            onProfileUpdated={onUpdateProfile}
            onClose={() => setIsQuestsOpen(false)}
          />
        </div>
      )}

      {/* Main Salon Hub */}
      <main className="relative z-10 w-full max-w-5xl flex flex-col items-center my-auto py-3">
        {/* Hero Title & Interactive Tactile Showcase Cards */}
        <div className="flex items-center justify-center gap-8 lg:gap-12 w-full mb-5">
          {/* Left Interactive Fan */}
          <div className="hidden xl:flex items-center relative w-32 h-40">
            {SHOWCASE_LEFT_CARDS.map((baseCard, idx) => {
              const flipped = Boolean(flippedDemoCards[baseCard.id]);
              const card: Card = { ...baseCard, faceUp: flipped ? !baseCard.faceUp : baseCard.faceUp };
              return (
                <div
                  key={baseCard.id}
                  onClick={() => toggleDemoFlip(baseCard.id)}
                  className={`absolute ${
                    idx === 0
                      ? 'top-2 left-0 -rotate-12 hover:-translate-y-2'
                      : 'top-6 left-10 rotate-12 hover:-translate-y-2'
                  } transition-transform duration-300 cursor-pointer`}
                >
                  <CardView
                    card={card}
                    isOpponent={!card.faceUp}
                    cardBack={cardBack}
                    theme={theme}
                    size="md"
                  />
                </div>
              );
            })}
          </div>

          {/* Center Emblem */}
          <div className="flex flex-col items-center text-center">
            <div className="text-[10px] font-bold uppercase tracking-[0.34em] text-amber-200/60 mb-1">
              {t.arcadeHubBadge}
            </div>

            <h1
              className={`text-5xl sm:text-7xl font-arcade tracking-[0.08em] text-transparent bg-clip-text ${
                isSakura
                  ? 'bg-gradient-to-b from-white via-pink-100 to-rose-400'
                  : 'bg-gradient-to-b from-white via-amber-100 to-amber-500'
              }`}
            >
              {BRAND_NAME}
            </h1>
            <p
              className={`text-xs sm:text-sm tracking-[0.26em] font-bold uppercase mt-0.5 ${
                isSakura ? 'text-pink-200/85' : 'text-slate-300/90'
              }`}
            >
              {t.arcadeSubtitle}
            </p>
          </div>

          {/* Right Interactive Fan */}
          <div className="hidden xl:flex items-center relative w-32 h-40">
            {SHOWCASE_RIGHT_CARDS.map((baseCard, idx) => {
              const flipped = Boolean(flippedDemoCards[baseCard.id]);
              const card: Card = { ...baseCard, faceUp: flipped ? !baseCard.faceUp : baseCard.faceUp };
              return (
                <div
                  key={baseCard.id}
                  onClick={() => toggleDemoFlip(baseCard.id)}
                  className={`absolute ${
                    idx === 0
                      ? 'top-2 right-10 -rotate-12 hover:-translate-y-2'
                      : 'top-6 right-0 rotate-12 hover:-translate-y-2'
                  } transition-transform duration-300 cursor-pointer`}
                >
                  <CardView
                    card={card}
                    isOpponent={!card.faceUp}
                    cardBack={cardBack}
                    theme={theme}
                    size="md"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* 2-Column Salon Cards: [1] Singleplayer Table | [2] Online Salon */}
        <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
          {/* COLUMN 1: SINGLEPLAYER (PİŞTİ & RENQ) */}
          <section className="flex flex-col justify-between rounded-3xl bg-slate-950/88 backdrop-blur-xl border border-white/12 hover:border-amber-400/40 p-5 sm:p-6 shadow-[0_22px_55px_rgba(0,0,0,0.8)] transition-colors duration-300">
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-white/10">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  <h2 className="text-base sm:text-lg font-extrabold text-white tracking-wide uppercase">
                    {t.offlineSectionTitle}
                  </h2>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">{t.offlineSectionSub}</p>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-amber-500/12 text-amber-300 border border-amber-400/25 shrink-0">
                {t.againstBots}
              </span>
            </div>

            <div className="space-y-3.5">
              {/* Sub-panel A: PİŞTİ */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-white/10 hover:border-amber-400/30 transition-colors">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 flex items-center justify-center text-slate-950 shadow-sm shrink-0">
                    <Swords className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-white tracking-wide">
                      {t.spTitle}
                    </h3>
                    <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{t.spDesc}</p>
                  </div>
                </div>

                {/* Tactile Match Configuration Row 1: Target Score & 5-Rule */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                  <div className="flex items-center justify-between bg-slate-950/85 px-2.5 py-1.5 rounded-xl border border-white/10">
                    <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-amber-400" />
                      {t.target}
                    </span>
                    <div className="flex items-center gap-0.5 tabular-nums">
                      {TARGET_SCORES.map(score => (
                        <button
                          key={score}
                          type="button"
                          onClick={() => {
                            sound.playClick();
                            setTargetScore(score);
                          }}
                          className={`px-2 py-0.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                            targetScore === score
                              ? 'bg-amber-400 text-slate-950 shadow-xs'
                              : 'text-slate-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          {score}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 5-Slam Instant Win Rule Toggle */}
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setFiveRuleEnabled(v => !v);
                    }}
                    aria-pressed={fiveRuleEnabled}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer ${
                      fiveRuleEnabled
                        ? 'bg-amber-500/15 border-amber-400/60 text-amber-200'
                        : 'bg-slate-950/85 border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Flame
                        className={`w-3.5 h-3.5 ${
                          fiveRuleEnabled ? 'text-amber-400 fill-amber-400' : 'text-slate-500'
                        }`}
                      />
                      <span>{mx.fiveRule}</span>
                    </span>
                    <span
                      className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                        fiveRuleEnabled ? 'bg-amber-400 justify-end' : 'bg-slate-800 justify-start'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full bg-slate-950 shadow-xs" />
                    </span>
                  </button>
                </div>

                {/* Tactile Match Configuration Row 2: Bot Difficulty */}
                <div className="mb-3 flex items-center justify-between bg-slate-950/85 px-2.5 py-1.5 rounded-xl border border-white/10">
                  <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5 text-amber-400" />
                    {mx.aiLabel}
                  </span>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'easy', label: mx.easy },
                        { id: 'medium', label: mx.medium },
                        { id: 'hard', label: mx.hard }
                      ] as const
                    ).map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setBotDifficulty(opt.id);
                        }}
                        className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          botDifficulty === opt.id
                            ? 'bg-amber-400 text-slate-950 shadow-xs'
                            : 'text-slate-400 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 1v1 & 4P Launch Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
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
                    className="py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[0_6px_20px_rgba(245,158,11,0.25)] transition-all active:translate-y-[1px] cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-slate-950" />
                    <span>{t.duel1v1}</span>
                  </button>

                  <button
                    type="button"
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
                    className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-200 border border-amber-400/40 hover:border-amber-400 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all active:translate-y-[1px] cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{t.players4}</span>
                  </button>
                </div>
              </div>

              {/* Sub-panel B: RENQ */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-white/10 hover:border-rose-400/35 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-red-700 border border-amber-300/40 flex items-center justify-center text-amber-200 shadow-sm font-black italic text-[11px] shrink-0">
                    RENQ
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm sm:text-base font-extrabold text-white tracking-wide">
                        {t.renqTitle}
                      </h3>
                      <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-400/25">
                        {t.specialMode}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{t.renqDesc}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleClick(onStartUnoGame)}
                  className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(225,29,72,0.28)] transition-all active:translate-y-[1px] cursor-pointer shrink-0"
                >
                  <Flame className="w-3.5 h-3.5 fill-amber-200 text-amber-200" />
                  <span>{t.renqBtn}</span>
                </button>
              </div>
            </div>
          </section>

          {/* COLUMN 2: ONLINE MULTIPLAYER SALON */}
          <section className="flex flex-col justify-between rounded-3xl bg-slate-950/88 backdrop-blur-xl border border-white/12 hover:border-sky-400/45 p-5 sm:p-6 shadow-[0_22px_55px_rgba(0,0,0,0.8)] transition-colors duration-300 relative overflow-hidden">
            <div className="absolute -top-16 -right-16 w-48 h-48 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

            <div>
              <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                    <h2 className="text-base sm:text-lg font-extrabold text-white tracking-wide uppercase">
                      {t.onlineSectionTitle}
                    </h2>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{t.onlineSectionSub}</p>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-sky-500/12 text-sky-300 border border-sky-400/25 shrink-0">
                  {t.onlineLobbyTag}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/85 border border-sky-400/20 mb-4">
                <div className="flex items-center gap-3.5 mb-3.5">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center text-slate-950 shadow-md shrink-0">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-white tracking-wide">
                      {t.mpTitle}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed mt-0.5">{t.mpDesc}</p>
                  </div>
                </div>

                <div className="space-y-2.5 pt-3 border-t border-white/10">
                  <div className="flex items-center gap-2.5 text-xs text-slate-200">
                    <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{t.mpFeatureQuick}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-slate-200">
                    <Swords className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span>{t.mpFeatureModes}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-slate-200">
                    <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{t.mpFeatureSocial}</span>
                  </div>
                </div>

                {/* Capability Pills */}
                <div className="flex flex-wrap items-center gap-1.5 mt-3.5 pt-3 border-t border-white/10">
                  {['1v1 Duel', '2v2 Team', 'RENQ 4P', 'Ranked ELO', 'WebRTC Voice', 'Spectator'].map(
                    chip => (
                      <span
                        key={chip}
                        className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/10 text-[10px] font-semibold text-slate-300"
                      >
                        {chip}
                      </span>
                    )
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleClick(onOpenMultiplayer)}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-500 hover:from-sky-300 hover:to-blue-400 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(14,165,233,0.3)] transition-all active:translate-y-[1px] cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              <span>{t.mpBtn}</span>
            </button>
          </section>
        </div>
      </main>

      {/* Bottom-Right Version Tag */}
      <div className="fixed bottom-3 right-4 sm:bottom-4 sm:right-6 z-30 pointer-events-none select-none">
        <span className="text-xs font-mono font-bold tracking-widest text-emerald-300/90 bg-slate-950/85 px-2.5 py-1 rounded-lg border border-emerald-500/25 shadow-md backdrop-blur-sm tabular-nums">
          v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.40.0'}
        </span>
      </div>

      {/* Global Leaderboard Modal */}
      <LeaderboardModal
        isOpen={isLeaderboardOpen}
        onClose={() => setIsLeaderboardOpen(false)}
        currentUserProfile={userProfile}
      />
    </div>
  );
};
