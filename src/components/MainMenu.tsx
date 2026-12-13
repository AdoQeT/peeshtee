import React, { useState } from 'react';
import { BRAND_NAME } from '../config/brand';
import { Settings as SettingsIcon, Crown } from 'lucide-react';
import { sound } from '../core/audio/soundEngine';
import { Card, GameSetupConfig, TableTheme } from '../types/game';
import { CardView } from './CardView';
import { UnoCardView } from './UnoCardView';
import { AvatarBadge } from './AvatarBadge';
import { UserProfile, calculateLevel } from '../features/profile/profileManager';
import { UnoCard } from '../features/uno/unoTypes';
import { getLanguage, onLanguageChange, translations, Language } from '../utils/i18n';
import { LeaderboardModal } from './LeaderboardModal';
import { useVersionChecker } from '../hooks/useVersionChecker';
import { AmbientParticles } from './AmbientParticles';
import { getThemeDef } from '../config/tableThemes';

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

const PISTI_CARDS: Card[] = [
  { id: 'm-d10', suit: 'diamonds', value: 10, symbol: '10', basePoints: 3, isSpecial: true, faceUp: true },
  { id: 'm-sj', suit: 'spades', value: 11, symbol: 'J', basePoints: 1, isSpecial: true, faceUp: true },
  { id: 'm-c2', suit: 'clubs', value: 2, symbol: '2', basePoints: 2, isSpecial: true, faceUp: true }
];

const RENQ_CARDS: UnoCard[] = [
  { id: 'r-1', color: 'red', value: '7', scoreValue: 7 },
  { id: 'r-2', color: 'yellow', value: 'skip', scoreValue: 20 },
  { id: 'r-3', color: 'blue', value: 'draw2', scoreValue: 20 }
];

const COPY: Record<
  Language,
  { rules: string; table: string; friends: string; ranking: string; update: string; reload: string }
> = {
  tr: { rules: 'Kurallar', table: 'Masa', friends: 'Arkadaşlar', ranking: 'Sıralama', update: 'Yeni sürüm yayında', reload: 'Yenile' },
  en: { rules: 'Rules', table: 'Table', friends: 'Friends', ranking: 'Ranking', update: 'New version available', reload: 'Reload' },
  de: { rules: 'Regeln', table: 'Tisch', friends: 'Freunde', ranking: 'Rangliste', update: 'Neue Version verfügbar', reload: 'Neu laden' },
  es: { rules: 'Reglas', table: 'Mesa', friends: 'Amigos', ranking: 'Clasificación', update: 'Nueva versión disponible', reload: 'Recargar' }
};

/** Small round seats around a table: the online panel's picture. */
const SeatsArt: React.FC<{ accent: string }> = ({ accent }) => (
  <svg viewBox="0 0 220 150" className="w-full max-w-[220px] h-auto" aria-hidden="true">
    <rect x="40" y="34" width="140" height="82" rx="41" fill="rgba(0,0,0,0.28)" stroke={accent} strokeOpacity="0.7" strokeWidth="2" />
    {[
      [110, 14],
      [110, 136],
      [22, 75],
      [198, 75]
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="11" fill="#0b0d11" stroke={accent} strokeWidth="2" />
    ))}
    <circle cx="110" cy="75" r="4" fill={accent} />
  </svg>
);

interface PanelProps {
  index: string;
  title: string;
  desc: string;
  accent: string;
  art: React.ReactNode;
  action?: React.ReactNode;
  corner?: React.ReactNode;
  children: React.ReactNode;
}

const Panel: React.FC<PanelProps> = ({ index, title, desc, accent, art, corner, children }) => (
  <section
    className="group relative flex flex-col rounded-2xl bg-black/30 border border-white/10 hover:border-white/25 transition-colors p-5 sm:p-6 md:min-h-[440px] short:min-h-0 short:p-3"
    style={{ ['--accent' as string]: accent }}
  >
    <div className="flex items-start justify-between text-[11px] font-mono text-slate-500 tabular-nums">
      <span>{index}</span>
      {corner}
    </div>
    <div className="hidden md:flex short:hidden flex-1 min-h-[170px] items-center justify-center py-4">{art}</div>
    <div className="mt-2 md:mt-0">
      <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{title}</h2>
      <p className="mt-1.5 text-sm text-slate-400 leading-snug min-h-[2.6em] short:text-xs short:min-h-0">{desc}</p>
    </div>
    <div className="mt-4 flex flex-wrap gap-2 short:mt-2">{children}</div>
  </section>
);

export const MainMenu: React.FC<MainMenuProps> = ({
  theme,
  cardBack,
  graphicsQuality = 'auto',
  defaultSetup,
  userProfile,
  onOpenAtelier,
  onQuickStartGame,
  onOpenMultiplayer,
  onOpenFriends,
  isFriendsOpen = false,
  onOpenRules,
  onOpenSettings,
  onOpenProfile,
  onStartUnoGame
}) => {
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
  const [lang, setLang] = useState<Language>(getLanguage());
  React.useEffect(() => onLanguageChange(setLang), []);

  const t = translations[lang];
  const c = COPY[lang] || COPY.tr;
  const def = getThemeDef(theme);
  const accent = def.accent;
  const { hasUpdate, latestVersion, reloadToUpdate } = useVersionChecker();
  const lvl = calculateLevel(userProfile.xp || 0);
  const xpPct = Math.min(100, Math.round((lvl.currentLevelXp / Math.max(1, lvl.xpForNextLevel)) * 100));
  const requests = userProfile.incomingFriendRequests?.length || 0;

  const act = (action: () => void) => {
    sound.playClick();
    if (isFriendsOpen) onOpenFriends();
    action();
  };

  const primary =
    'px-5 py-2.5 rounded-lg text-sm font-bold text-slate-950 transition-[filter,transform] hover:brightness-110 active:scale-[0.98] cursor-pointer short:py-1.5 short:px-3 short:text-xs';
  const secondary =
    'px-5 py-2.5 rounded-lg text-sm font-semibold text-white border border-white/25 hover:bg-white/10 transition-colors active:scale-[0.98] cursor-pointer short:py-1.5 short:px-3 short:text-xs';
  const linkBtn =
    'relative text-xs text-slate-400 hover:text-white transition-colors cursor-pointer py-1';

  const fan = (i: number) => ({
    transform: `rotate(${(i - 1) * 9}deg) translateY(${Math.abs(i - 1) * 8}px)`,
    transformOrigin: '50% 120%'
  });

  return (
    <div
      onClick={() => {
        if (isFriendsOpen) onOpenFriends();
      }}
      style={{ background: def.menuBackdrop }}
      className="relative h-[100dvh] w-full overflow-x-hidden overflow-y-auto select-none text-slate-100 transition-[background] duration-500"
    >
      <AmbientParticles theme={theme} intensity="normal" quality={graphicsQuality} />

      {hasUpdate && (
        <div className="relative z-30 flex items-center justify-center gap-3 bg-white text-slate-950 text-xs font-semibold py-1.5">
          <span>
            {c.update}
            {latestVersion ? ` (v${latestVersion})` : ''}
          </span>
          <button type="button" onClick={reloadToUpdate} className="underline underline-offset-2 font-bold cursor-pointer">
            {c.reload}
          </button>
        </div>
      )}

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-8 min-h-full flex flex-col">
        <header className="flex items-center justify-between gap-4 py-4 short:py-2">
          <span className="font-arcade text-xl sm:text-2xl tracking-wide text-white">{BRAND_NAME}</span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => act(onOpenProfile)}
              title={t.profile}
              className="flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-full hover:bg-white/10 transition-colors cursor-pointer text-left"
            >
              <AvatarBadge
                avatarId={userProfile.avatarId}
                customAvatarUrl={userProfile.customAvatarDataUrl}
                size="sm"
                isOwner={userProfile.isOwner}
              />
              <span className="leading-tight">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-white max-w-[9rem] truncate">
                  {userProfile.name}
                  {userProfile.isOwner && <Crown className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />}
                </span>
                <span className="flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
                  {t.levelLabel} {lvl.level}
                  <span className="relative w-14 h-[3px] rounded-full bg-white/15 overflow-hidden">
                    <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${xpPct}%`, background: accent }} />
                  </span>
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => act(onOpenSettings)}
              title={t.settings}
              aria-label={t.settings}
              className="w-10 h-10 flex items-center justify-center rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SettingsIcon className="w-[18px] h-[18px]" />
            </button>
          </div>
        </header>

        <main className="flex-1 flex flex-col justify-center py-4 short:py-1">
          <div className="grid gap-4 md:grid-cols-3 short:grid-cols-3 short:gap-2">
            <Panel
              index="01"
              title={t.spTitle}
              desc={t.spDesc}
              accent={accent}
              corner={
                <button type="button" onClick={() => act(onOpenRules)} className="text-xs font-sans text-slate-400 hover:text-white underline underline-offset-4 cursor-pointer">
                  {c.rules}
                </button>
              }
              art={
                <div className="relative flex items-end justify-center -space-x-8 transition-transform duration-300 group-hover:-translate-y-1">
                  {PISTI_CARDS.map((card, i) => (
                    <div key={card.id} style={fan(i)}>
                      <CardView card={card} cardBack={cardBack} theme={theme} size="md" />
                    </div>
                  ))}
                </div>
              }
            >
              <button
                type="button"
                className={primary}
                style={{ background: accent }}
                onClick={() => act(() => onQuickStartGame({ ...defaultSetup, playerCount: 2 }))}
              >
                {t.duel1v1}
              </button>
              <button
                type="button"
                className={secondary}
                onClick={() => act(() => onQuickStartGame({ ...defaultSetup, playerCount: 4 }))}
              >
                {t.players4}
              </button>
            </Panel>

            <Panel
              index="02"
              title={t.renqTitle}
              desc={t.renqDesc}
              accent={accent}
              art={
                <div className="relative flex items-end justify-center -space-x-8 transition-transform duration-300 group-hover:-translate-y-1">
                  {RENQ_CARDS.map((card, i) => (
                    <div key={card.id} style={fan(i)}>
                      <UnoCardView card={card} size="md" />
                    </div>
                  ))}
                </div>
              }
            >
              <button type="button" className={primary} style={{ background: accent }} onClick={() => act(onStartUnoGame)}>
                {t.renqBtn}
              </button>
            </Panel>

            <Panel
              index="03"
              title={t.mpTitle}
              desc={t.mpDesc}
              accent={accent}
              art={<SeatsArt accent={accent} />}
            >
              <button type="button" className={primary} style={{ background: accent }} onClick={() => act(onOpenMultiplayer)}>
                {t.mpBtn}
              </button>
            </Panel>
          </div>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4 short:py-2">
          <div className="flex items-center gap-5">
            {onOpenAtelier && (
              <button type="button" onClick={() => act(onOpenAtelier)} className={`${linkBtn} flex items-center gap-2`}>
                <span
                  className="w-3.5 h-3.5 rounded-full border-2"
                  style={{ background: def.felt, borderColor: def.rail }}
                />
                {c.table}: <span className="text-slate-200 font-semibold">{def.name}</span>
              </button>
            )}
            <button type="button" onClick={() => act(() => setIsLeaderboardOpen(true))} className={linkBtn}>
              {c.ranking}
            </button>
            <button type="button" onClick={() => act(onOpenFriends)} className={linkBtn}>
              {c.friends}
              {requests > 0 && (
                <span
                  className="ml-1.5 inline-flex min-w-4 h-4 px-1 items-center justify-center rounded-full text-[10px] font-bold text-slate-950 tabular-nums"
                  style={{ background: accent }}
                >
                  {requests}
                </span>
              )}
            </button>
          </div>
          <span className="text-[11px] font-mono text-slate-600 tabular-nums">
            v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.51.0'}
          </span>
        </footer>
      </div>

      <LeaderboardModal
        isOpen={isLeaderboardOpen}
        onClose={() => setIsLeaderboardOpen(false)}
        currentUserProfile={userProfile}
      />
    </div>
  );
};
