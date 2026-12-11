import React, { useCallback, useEffect, useMemo } from 'react';
import { Card, TableTheme, Player, OnTableCountState } from '../types/game';
import { CardView, CardBackSurface, CARD_DIMENSIONS } from './CardView';
import { Clock, Sparkles, RotateCcw, Scissors } from 'lucide-react';
import { DeckCutStage } from './table/DeckCutStage';
import { RadialEmoteWheel } from './table/RadialEmoteWheel';
import { PerimeterSeatBanners } from './table/PerimeterSeatBanners';
import { CollectedCardsPile, CrossedPistiPile } from './table/TablePiles';
import { DetailedRoundScore } from '../core/rules';
import { AmbientParticles } from './AmbientParticles';
import { TableAtmosphere } from './TableAtmosphere';
import { cardDomElements } from '../hooks/useCardFlightState';
import { getLanguage, onLanguageChange, translations, Language } from '../utils/i18n';
import { sound } from '../core/audio/soundEngine';

export interface TableDomRefs {
  deckEl: HTMLDivElement | null;
  potEl: HTMLDivElement | null;
  handEls: (HTMLDivElement | null)[];
  collectedEls: (HTMLDivElement | null)[];
  pistiEls: (HTMLDivElement | null)[];
}

export interface ActiveEmote {
  playerIdx: number;
  emoji: string;
  id: string;
}

export interface RecentCaptureFeedback {
  id: string;
  playerIdx: number;
  isPisti: boolean;
  label: string;
  subLabel?: string;
}

export interface SlotReadinessInfo {
  seatIndex: number;
  name: string;
  isReady: boolean;
  isAI: boolean;
}

export const RoleChip: React.FC<{ role: 'dealer' | 'cutter'; className?: string }> = () => null;

interface TableSurfaceProps {
  theme: TableTheme;
  cardBack: string;
  graphicsQuality?: 'auto' | 'low' | 'medium' | 'high';
  tableCards: Card[];
  players: Player[];
  currentTurn: number;
  deckCount: number;
  dealerIndex?: number;
  cutterIndex?: number;
  isBusy: boolean;
  isShuffling: boolean;
  hiddenCardIds?: Set<string>;
  recentCapture?: RecentCaptureFeedback | null;
  turnTimeRemaining: number;
  isMultiplayer?: boolean;
  activeEmotes?: ActiveEmote[];
  onSendEmote?: (emoji: string) => void;
  onTableCountState?: OnTableCountState | null;
  onSkipCounting?: () => void;
  onToggleFastCounting?: () => void;
  onFinishCounting?: () => void;
  tableRefs: React.MutableRefObject<TableDomRefs>;
  onPlayCard: (card: Card, rect: DOMRect, tiltAngle: number) => void;
  devSeeAllHands?: boolean;
  isGameOver?: boolean;
  gameOverWinner?: Player | null;
  roundScores?: {
    user: DetailedRoundScore;
    opp: DetailedRoundScore;
    winner: Player | null;
    isGameOver: boolean;
  } | null;
  onNextRound?: () => void;
  onRestartGame?: () => void;
  onExitToMenu?: () => void;
  isReadyForNextRound?: boolean;
  readySeatsCount?: number;
  totalHumanPlayersCount?: number;
  slotsReadiness?: SlotReadinessInfo[];
  onToggleReady?: () => void;
  deckCutState?: {
    isActive: boolean;
    cutterSeat: number;
    cutterName: string;
    isHumanCutter: boolean;
    step: 'waiting_cut' | 'splitting' | 'dealing_pot' | 'jack_reveal' | 'merging' | 'stowing';
    cutIndex?: number;
    initialPileACount?: number;
    pileACount: number;
    pileBCount: number;
    revealedJackCards?: Card[];
    botCutIndex?: number;
    activeJackCard?: Card | null;
    revealedTopCard?: Card | null;
  } | null;
  onCutDeck?: (cutIndex: number) => void;
}

const DRAG_PLAY_THRESHOLD_Y = -65;

const ACTION_HINTS: Record<
  Language,
  { doublePisti: string; pisti: string; capture: string; jackSweep: string; play: string }
> = {
  tr: {
    doublePisti: 'Çift Pişti yap (+20)',
    pisti: 'Pişti yap (+10)',
    capture: 'Eşleştir ve topla',
    jackSweep: 'Vale ile masayı süpür',
    play: 'Yere oyna'
  },
  en: {
    doublePisti: 'Score Double Pişti (+20)',
    pisti: 'Score Pişti (+10)',
    capture: 'Match and sweep',
    jackSweep: 'Sweep pile with Jack',
    play: 'Play to table'
  },
  de: {
    doublePisti: 'Doppel-Pişti (+20)',
    pisti: 'Pişti erzielen (+10)',
    capture: 'Passend abräumen',
    jackSweep: 'Mit Bube abräumen',
    play: 'Auf den Tisch spielen'
  },
  es: {
    doublePisti: 'Doble Pişti (+20)',
    pisti: 'Hacer Pişti (+10)',
    capture: 'Emparejar y recoger',
    jackSweep: 'Barrer con Sota',
    play: 'Jugar a la mesa'
  }
};

function formatCutBannerText(
  deckCutState: NonNullable<TableSurfaceProps['deckCutState']>,
  t: (typeof translations)['tr'],
  lang: Language
): string {
  if (deckCutState.step === 'waiting_cut') {
    return deckCutState.isHumanCutter
      ? t.cutDeckPrompt
      : `${deckCutState.cutterName} ${t.cuttingDeck}`;
  }
  if (deckCutState.step === 'splitting') {
    return `${t.splittingDeck} ${deckCutState.pileACount} & ${deckCutState.pileBCount} ${t.cardsUnit}`;
  }
  if (deckCutState.step === 'jack_reveal' && deckCutState.activeJackCard) {
    const sym = deckCutState.activeJackCard.symbol;
    if (lang === 'en') return `JACK REVEALED (${sym}) — ${deckCutState.cutterName} CLAIMS IT!`;
    if (lang === 'de') return `BUBE AUFGEDECKT (${sym}) — ${deckCutState.cutterName} NIMMT IHN!`;
    if (lang === 'es') return `¡SOTA REVELADA (${sym}) — ${deckCutState.cutterName} LA RECOGE!`;
    return `VALE ÇIKTI (${sym}) • ${deckCutState.cutterName} ALIYOR & YENİ KART AÇILIYOR`;
  }
  if (deckCutState.revealedTopCard) {
    const sym = deckCutState.revealedTopCard.symbol;
    if (lang === 'en') return `OPEN CARD: ${sym} • MERGING PACKETS`;
    if (lang === 'de') return `OFFENE KARTE: ${sym} • STAPEL VEREINEN`;
    if (lang === 'es') return `CARTA ABIERTA: ${sym} • UNIENDO MAZOS`;
    return `AÇILAN KART: ${sym} • DESTELER BİRLEŞİYOR`;
  }
  if (deckCutState.step === 'dealing_pot') return t.dealingPot;
  if (deckCutState.step === 'merging') return t.mergingDeck;
  return t.stowingDeck;
}

function getThemeBg(theme: TableTheme): string {
  switch (theme) {
    case 'sakura':
      return 'bg-[#0f0212] bg-[radial-gradient(ellipse_at_center,_#4a0e38_0%,_#220627_50%,_#09010b_100%)] border-pink-500/65 shadow-[inset_0_0_140px_rgba(244,114,182,0.22),0_0_40px_rgba(244,114,182,0.16),0_25px_70px_rgba(0,0,0,0.95)]';
    case 'estoril_blue':
      return 'bg-[#020b17] bg-[radial-gradient(ellipse_at_center,_#12589e_0%,_#07284f_48%,_#01060f_100%)] border-sky-400/75 shadow-[inset_0_0_150px_rgba(14,165,233,0.4),0_0_50px_rgba(56,189,248,0.25),0_25px_70px_rgba(0,0,0,0.98)]';
    case 'alpine_white':
      return 'bg-[#12161f] bg-[radial-gradient(ellipse_at_center,_#404c5c_0%,_#222a38_50%,_#0a0d12_100%)] border-slate-200/65 shadow-[inset_0_0_130px_rgba(255,255,255,0.12),0_0_35px_rgba(203,213,225,0.16),0_25px_70px_rgba(0,0,0,0.92)]';
    case 'melbourne_red':
      return 'bg-[#170305] bg-[radial-gradient(ellipse_at_center,_#6e0d19_0%,_#36060c_50%,_#0a0102_100%)] border-red-500/65 shadow-[inset_0_0_140px_rgba(220,38,38,0.32),0_0_40px_rgba(239,68,68,0.22),0_25px_70px_rgba(0,0,0,0.95)]';
    case 'monaco_velvet':
      return 'bg-[#10021c] bg-[radial-gradient(ellipse_at_center,_#510b8c_0%,_#2e0652_52%,_#080111_100%)] border-amber-400/75 shadow-[inset_0_0_150px_rgba(245,158,11,0.34),0_0_45px_rgba(168,85,247,0.25),0_25px_70px_rgba(0,0,0,0.98)]';
    case 'luxury_gold':
      return 'bg-[#0a0703] bg-[radial-gradient(ellipse_at_center,_#2b2110_0%,_#140e06_55%,_#050302_100%)] border-amber-400/75 shadow-[inset_0_0_150px_rgba(245,158,11,0.3),0_0_40px_rgba(245,158,11,0.22),0_25px_70px_rgba(0,0,0,0.95)]';
    case 'neon_cyber':
      return 'bg-[#040714] bg-[radial-gradient(ellipse_at_center,_#1d1048_0%,_#0d0726_52%,_#02020a_100%)] border-cyan-400/75 shadow-[inset_0_0_150px_rgba(34,211,238,0.35),0_0_45px_rgba(217,70,239,0.24),0_25px_70px_rgba(0,0,0,0.98)]';
    case 'ottoman_palace':
      return 'bg-[#14040a] bg-[radial-gradient(ellipse_at_center,_#5c1127_0%,_#2e0714_52%,_#0a0205_100%)] border-amber-400/75 shadow-[inset_0_0_150px_rgba(245,158,11,0.32),0_0_40px_rgba(45,212,191,0.2),0_25px_70px_rgba(0,0,0,0.96)]';
    case 'arctic_aurora':
      return 'bg-[#021019] bg-[radial-gradient(ellipse_at_center,_#0d4f4f_0%,_#07283b_52%,_#010912_100%)] border-emerald-300/75 shadow-[inset_0_0_150px_rgba(52,211,153,0.32),0_0_45px_rgba(56,189,248,0.24),0_25px_70px_rgba(0,0,0,0.96)]';
    case 'traditional':
    default:
      return 'bg-[#041c13] bg-[radial-gradient(ellipse_at_center,_#12593d_0%,_#093827_52%,_#02130d_100%)] border-amber-700/70 shadow-[inset_0_0_150px_rgba(0,0,0,0.92),0_0_36px_rgba(245,158,11,0.18),0_25px_70px_rgba(0,0,0,0.95)]';
  }
}

export const TableSurface: React.FC<TableSurfaceProps> = React.memo(
  ({
    theme,
    cardBack,
    graphicsQuality = 'auto',
    tableCards,
    players,
    currentTurn,
    deckCount,
    isBusy,
    isShuffling,
    hiddenCardIds,
    turnTimeRemaining,
    isMultiplayer = false,
    activeEmotes,
    onSendEmote,
    onTableCountState = null,
    tableRefs,
    onPlayCard,
    devSeeAllHands = false,
    isGameOver = false,
    gameOverWinner = null,
    onRestartGame,
    onExitToMenu,
    deckCutState = null,
    onCutDeck
  }) => {
    const [lang, setLang] = React.useState<Language>(getLanguage());
    useEffect(() => onLanguageChange(setLang), []);
    const t = translations[lang];
    const hints = ACTION_HINTS[lang] || ACTION_HINTS.tr;

    const [showEmotePicker, setShowEmotePicker] = React.useState(false);
    const [hoveredHandCardId, setHoveredHandCardId] = React.useState<string | null>(null);
    const [dragCard, setDragCard] = React.useState<{ id: string; dx: number; dy: number } | null>(
      null
    );
    const dragStartRef = React.useRef<{ id: string; x: number; y: number; moved: boolean } | null>(
      null
    );
    const suppressClickRef = React.useRef(false);

    const isFourPlayers = players.length === 4;
    const user = players[0];
    const isCountingActive = Boolean(onTableCountState?.isActive || onTableCountState?.isDone);
    const isPlayerTurn = currentTurn === 0 && !isBusy && !isCountingActive;
    const isDragArmedToPlay = Boolean(dragCard && dragCard.dy < DRAG_PLAY_THRESHOLD_Y && isPlayerTurn);

    const visibleTableCards = useMemo(
      () => tableCards.filter(c => !hiddenCardIds?.has(c.id)),
      [tableCards, hiddenCardIds]
    );

    const topVisibleTableCard =
      visibleTableCards.length > 0 ? visibleTableCards[visibleTableCards.length - 1] : null;

    const hoveredHandCard = useMemo(
      () => user.hand.find(c => c.id === hoveredHandCardId) || null,
      [user.hand, hoveredHandCardId]
    );

    const isHoveredCardCapturing = Boolean(
      isPlayerTurn &&
        topVisibleTableCard &&
        hoveredHandCard &&
        (hoveredHandCard.value === topVisibleTableCard.value || hoveredHandCard.value === 11)
    );

    const isSingleCardPistiChance =
      !isCountingActive &&
      !isShuffling &&
      visibleTableCards.length === 1 &&
      visibleTableCards[0].faceUp;

    // Keyboard shortcuts: 1..4 immediately plays that card; Left/Right cycles focus across playable cards
    const playCardByIndex = useCallback(
      (idx: number) => {
        if (!isPlayerTurn) return;
        const card = user.hand[idx];
        if (!card || hiddenCardIds?.has(card.id)) return;
        const el = cardDomElements.get(card.id);
        const rect =
          el?.getBoundingClientRect() ??
          new DOMRect(window.innerWidth / 2 - 44, window.innerHeight - 140, 88, 128);
        const baseTilt = (idx - (user.hand.length - 1) / 2) * 5;
        onPlayCard(card, rect, baseTilt);
      },
      [isPlayerTurn, user.hand, hiddenCardIds, onPlayCard]
    );

    useEffect(() => {
      if (!isPlayerTurn) return;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

        if (e.key >= '1' && e.key <= '4') {
          const idx = Number(e.key) - 1;
          if (idx < user.hand.length) {
            e.preventDefault();
            playCardByIndex(idx);
          }
          return;
        }

        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          const playableCards = user.hand.filter(c => !hiddenCardIds?.has(c.id));
          if (playableCards.length === 0) return;
          e.preventDefault();
          const focusedEl = document.activeElement as HTMLElement | null;
          const currentIdx = playableCards.findIndex(c => {
            const wrapper = cardDomElements.get(c.id);
            return wrapper && wrapper.contains(focusedEl);
          });
          const nextIdx =
            e.key === 'ArrowRight'
              ? (currentIdx + 1) % playableCards.length
              : (currentIdx - 1 + playableCards.length) % playableCards.length;
          const nextWrapper = cardDomElements.get(playableCards[nextIdx].id);
          const focusable = nextWrapper?.querySelector<HTMLElement>('[tabindex="0"]');
          focusable?.focus();
          setHoveredHandCardId(playableCards[nextIdx].id);
          sound.playCardHover();
        }
      };

      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [isPlayerTurn, user.hand, hiddenCardIds, playCardByIndex]);

    const handleCardClick = (
      card: Card,
      tiltAngle: number,
      e: React.MouseEvent<HTMLDivElement>
    ) => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false;
        return;
      }
      if (!isPlayerTurn) return;
      const rect = e.currentTarget.getBoundingClientRect();
      onPlayCard(card, rect, tiltAngle);
    };

    const topOpponentIdx = isFourPlayers ? 2 : 1;
    const topOpponent = players[topOpponentIdx] || players[1];

    return (
      <div
        className={`relative flex-1 min-h-0 w-full max-w-6xl mx-auto flex flex-col justify-between items-center py-2 sm:py-3 short:py-1 px-2 sm:px-6 select-none rounded-3xl border-4 shadow-[inset_0_0_80px_rgba(0,0,0,0.75),0_25px_60px_rgba(0,0,0,0.8)] transition-colors duration-500 ${getThemeBg(theme)}`}
      >
        {/* Theme Baize Weave, Stitched Rails & Medallion */}
        <TableAtmosphere theme={theme} />

        {/* Dynamic Ambient Particles */}
        <AmbientParticles theme={theme} intensity="dense" quality={graphicsQuality} />

        {/* 0. External Perimeter Player Banners */}
        <PerimeterSeatBanners
          players={players}
          currentTurn={currentTurn}
          isFourPlayers={isFourPlayers}
          isCountingActive={isCountingActive}
          partnerLabel={t.yourPartner}
        />

        {/* 1. TOP OPPONENT / 2v2 PARTNER AREA */}
        <div className="relative z-10 flex items-center justify-center gap-6 sm:gap-12 w-full max-w-4xl mx-auto px-2 pt-2 short:pt-0">
          <div className="w-24 sm:w-28 flex justify-end shrink-0">
            <CollectedCardsPile
              player={topOpponent}
              playerIdx={topOpponentIdx}
              cardBack={cardBack}
              isFourPlayers={isFourPlayers}
              isCountingActive={isCountingActive}
              onTableCountState={onTableCountState}
              tableRefs={tableRefs}
            />
          </div>

          <div className="max-w-[calc(100vw-20px)] w-full sm:w-[340px] flex flex-col items-center shrink-0 relative">
            {activeEmotes
              ?.filter(e => e.playerIdx === topOpponentIdx)
              .map(e => (
                <div
                  key={e.id}
                  style={{ animation: 'emotePop2s 2000ms cubic-bezier(0.2, 0.9, 0.3, 1) forwards' }}
                  className="absolute top-1 left-1/2 -translate-x-1/2 z-[100] pointer-events-none"
                >
                  <div className="px-3.5 py-1.5 rounded-2xl bg-slate-900/95 border border-amber-400 text-3xl shadow-[0_10px_35px_rgba(0,0,0,0.9)] flex items-center justify-center">
                    {e.emoji}
                  </div>
                </div>
              ))}

            <div
              ref={el => {
                tableRefs.current.handEls[topOpponentIdx] = el;
              }}
              className="flex justify-center items-center min-h-[96px] sm:min-h-[116px] short:min-h-[56px] min-w-[170px] -space-x-6 sm:-space-x-7"
            >
              {topOpponent.hand.map((card, idx) => {
                const tilt = (idx - (topOpponent.hand.length - 1) / 2) * 5;
                const isHidden = hiddenCardIds?.has(card.id) ?? false;
                return (
                  <div
                    key={card.id}
                    data-card-id={card.id}
                    ref={el => {
                      if (el) cardDomElements.set(card.id, el);
                      else cardDomElements.delete(card.id);
                    }}
                    className="transition-transform duration-200 ease-out"
                  >
                    <CardView
                      card={devSeeAllHands ? { ...card, faceUp: true, devForceFaceUp: true } : card}
                      isOpponent={true}
                      isHiddenInFlight={isHidden}
                      tiltAngle={tilt}
                      cardBack={cardBack}
                      theme={theme}
                      size={isFourPlayers ? 'sm' : 'md'}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="w-24 sm:w-28 flex justify-start shrink-0">
            <CrossedPistiPile
              player={topOpponent}
              playerIdx={topOpponentIdx}
              cardBack={cardBack}
              theme={theme}
              isFourPlayers={isFourPlayers}
              isCountingActive={isCountingActive}
              doubleLabel={t.doubleLabel}
              tableRefs={tableRefs}
              labelPos="bottom"
            />
          </div>
        </div>

        {/* 2. MIDDLE AREA: SIDE SEATS (4P) + CENTER DECK & POT */}
        <div className="relative z-10 w-full flex items-center justify-between px-1 sm:px-4 my-auto">
          {isFourPlayers && players[3] ? (
            <div
              className={`flex flex-col items-center justify-center gap-2 relative transition-opacity duration-300 ${
                isCountingActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              {activeEmotes
                ?.filter(e => e.playerIdx === 3)
                .map(e => (
                  <div
                    key={e.id}
                    style={{ animation: 'emotePop2s 2000ms cubic-bezier(0.2, 0.9, 0.3, 1) forwards' }}
                    className="absolute -top-12 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
                  >
                    <div className="px-3.5 py-1.5 rounded-2xl bg-slate-900/95 border border-rose-400 text-3xl shadow-[0_10px_35px_rgba(0,0,0,0.9)] flex items-center justify-center">
                      {e.emoji}
                    </div>
                  </div>
                ))}

              <CollectedCardsPile
                player={players[3]}
                playerIdx={3}
                cardBack={cardBack}
                isFourPlayers={isFourPlayers}
                isCountingActive={isCountingActive}
                onTableCountState={onTableCountState}
                tableRefs={tableRefs}
                compact
              />

              <div
                ref={el => {
                  tableRefs.current.handEls[3] = el;
                }}
                className="flex flex-col items-center justify-center min-h-[110px] min-w-[68px] -space-y-11 my-1"
              >
                {players[3].hand.map((card, idx) => {
                  const isHidden = hiddenCardIds?.has(card.id) ?? false;
                  const tilt = 90 + (idx - (players[3].hand.length - 1) / 2) * 4;
                  return (
                    <div
                      key={card.id}
                      data-card-id={card.id}
                      ref={el => {
                        if (el) cardDomElements.set(card.id, el);
                        else cardDomElements.delete(card.id);
                      }}
                      className="transition-transform duration-200"
                    >
                      <CardView
                        card={devSeeAllHands ? { ...card, faceUp: true, devForceFaceUp: true } : card}
                        isOpponent={true}
                        isHiddenInFlight={isHidden}
                        tiltAngle={tilt}
                        cardBack={cardBack}
                        theme={theme}
                        size="sm"
                      />
                    </div>
                  );
                })}
              </div>

              <CrossedPistiPile
                player={players[3]}
                playerIdx={3}
                cardBack={cardBack}
                theme={theme}
                isFourPlayers={isFourPlayers}
                isCountingActive={isCountingActive}
                doubleLabel={t.doubleLabel}
                tableRefs={tableRefs}
                labelPos="bottom"
                compact
              />
            </div>
          ) : (
            <div className="w-4 sm:w-12" />
          )}

          {/* CENTER TABLE: Physical Deck Cut, Deck Stack & Pot */}
          <div className="relative w-full flex flex-col items-center justify-center min-h-[170px] sm:min-h-[200px] short:min-h-[96px]">
            {deckCutState?.isActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center select-none z-30 pointer-events-none">
                <div
                  className={`absolute -top-8 sm:-top-10 px-4 py-1.5 rounded-full text-xs font-bold tracking-wide flex items-center gap-2 z-50 transition-all duration-300 pointer-events-auto shadow-xl ${
                    deckCutState.step === 'jack_reveal'
                      ? 'bg-amber-950/95 border border-yellow-300 text-yellow-100 shadow-[0_0_30px_rgba(250,204,21,0.75)]'
                      : deckCutState.revealedTopCard
                      ? 'bg-emerald-950/95 border border-emerald-400 text-emerald-100 shadow-[0_0_24px_rgba(16,185,129,0.6)]'
                      : 'bg-slate-950/95 border border-amber-400/70 text-amber-200'
                  }`}
                >
                  <Scissors className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{formatCutBannerText(deckCutState, t, lang)}</span>
                </div>

                <DeckCutStage state={deckCutState} cardBack={cardBack} onCut={onCutDeck} />
              </div>
            )}

            <div
              className={`flex items-center justify-center gap-6 sm:gap-12 mx-auto transition-opacity duration-300 ${
                isCountingActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              {/* Draw Deck Stack */}
              <div
                className={`flex flex-col items-center transition-opacity duration-200 ${
                  deckCutState?.isActive && deckCutState.step !== 'stowing'
                    ? 'opacity-0 pointer-events-none'
                    : 'opacity-100'
                }`}
              >
                <div
                  ref={el => {
                    tableRefs.current.deckEl = el;
                  }}
                  className={`relative ${CARD_DIMENSIONS.md.classes} flex items-center justify-center rounded-xl`}
                >
                  {deckCutState?.isActive ? (
                    <div className="flex flex-col items-center justify-center text-amber-200/40 text-[10px] font-bold text-center px-1 select-none">
                      <Scissors className="w-3.5 h-3.5 mb-1 text-amber-400/60" />
                      <span>{t.deckOnTable}</span>
                    </div>
                  ) : isShuffling ? (
                    <div className="flex flex-col items-center justify-center text-amber-300/70 text-[10px] font-bold text-center px-2">
                      <Sparkles className="w-4 h-4 mb-1 animate-spin text-amber-400" />
                      <span>{t.shuffling}</span>
                    </div>
                  ) : deckCount > 0 ? (
                    <div className="relative w-full h-full">
                      {Array.from({ length: Math.min(8, Math.ceil(deckCount / 6)) }).map(
                        (_, layerIdx) => (
                          <div
                            key={layerIdx}
                            style={{
                              position: 'absolute',
                              inset: 0,
                              transform: `translate3d(${layerIdx * -1.2}px, ${layerIdx * -1.5}px, 0)`
                            }}
                            className="rounded-xl shadow-md"
                          >
                            <CardBackSurface cardBack={cardBack} />
                          </div>
                        )
                      )}
                    </div>
                  ) : null}
                </div>
                {deckCount > 0 && !deckCutState?.isActive ? (
                  <span className="mt-1.5 text-[10px] text-slate-200 font-bold bg-slate-950/90 px-2.5 py-0.5 rounded-full border border-white/15 shadow-md tabular-nums">
                    {`${t.deck}: ${deckCount}`}
                  </span>
                ) : null}
              </div>

              {/* Center Pot Pile with Magnetic Drag-Throw Drop Ring */}
              <div
                style={{
                  transform:
                    deckCutState?.isActive && deckCutState.step !== 'stowing'
                      ? `translateX(-${typeof window !== 'undefined' && window.innerWidth >= 640 ? 72 : 52}px)`
                      : 'translateX(0px)',
                  transition: 'transform 0.48s cubic-bezier(0.22, 1, 0.36, 1)'
                }}
                className={`relative flex flex-col items-center justify-center z-40 ${
                  deckCutState?.isActive ? 'pointer-events-none' : ''
                }`}
              >
                <div
                  ref={el => {
                    tableRefs.current.potEl = el;
                  }}
                  className={`relative ${CARD_DIMENSIONS.md.classes} flex items-center justify-center rounded-2xl transition-all duration-200 ${
                    deckCutState?.step === 'jack_reveal'
                      ? 'border-2 border-yellow-300 bg-amber-400/25 ring-4 ring-yellow-300/60 shadow-[0_0_50px_rgba(250,204,21,0.85)] scale-110'
                      : isDragArmedToPlay
                      ? 'border-2 border-amber-300 bg-amber-400/15 ring-4 ring-amber-300/45 shadow-[0_0_36px_rgba(251,191,36,0.55)] scale-[1.06]'
                      : isHoveredCardCapturing
                      ? 'border-2 border-emerald-400 bg-emerald-500/15 ring-4 ring-emerald-400/45 shadow-[0_0_34px_rgba(16,185,129,0.55)] scale-105'
                      : isSingleCardPistiChance
                      ? 'border border-amber-400/70 bg-amber-500/[0.08] shadow-[0_0_24px_rgba(245,158,11,0.22)]'
                      : visibleTableCards.length === 0
                      ? 'border border-white/[0.06] bg-black/[0.14] shadow-[inset_0_2px_8px_rgba(0,0,0,0.4)]'
                      : ''
                  }`}
                >
                  {visibleTableCards.length === 0 && tableCards.length === 0
                    ? null
                    : tableCards.slice(-14).map((card, idx) => {
                        const ox = card.tableOffsetX ?? 0;
                        const oy = card.tableOffsetY ?? 0;
                        const rot = card.tableRotation ?? 0;
                        const isHidden = hiddenCardIds?.has(card.id) ?? false;

                        return (
                          <div
                            key={card.id}
                            data-card-id={card.id}
                            ref={el => {
                              if (el) cardDomElements.set(card.id, el);
                              else cardDomElements.delete(card.id);
                            }}
                            style={{
                              position: 'absolute',
                              inset: 0,
                              transform: `translate3d(${ox}px, ${oy}px, 0) rotate(${rot}deg)`,
                              zIndex: idx + 1
                            }}
                          >
                            <CardView
                              card={card}
                              isOpponent={!card.faceUp}
                              isHiddenInFlight={isHidden}
                              tiltAngle={0}
                              cardBack={cardBack}
                              theme={theme}
                              size="md"
                            />
                          </div>
                        );
                      })}
                </div>

                {visibleTableCards.length > 0 && (
                  <div className="mt-1.5 bg-slate-950/90 border border-white/15 text-slate-200 text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-lg tabular-nums">
                    {t.onFloor} {visibleTableCards.length} {t.cardsUnit}
                  </div>
                )}

                {isGameOver && !isCountingActive && (
                  <div className="absolute inset-0 -inset-x-8 z-30 flex flex-col items-center justify-center bg-black/85 backdrop-blur-md rounded-2xl p-4 shadow-2xl animate-in fade-in duration-300">
                    <div className="px-4 py-2 rounded-2xl bg-amber-500/20 border border-amber-400 text-amber-200 font-black text-sm shadow-[0_0_24px_rgba(245,158,11,0.35)] flex items-center gap-2 mb-3">
                      <span>
                        {gameOverWinner
                          ? `${gameOverWinner.name.toUpperCase()} ${t.wonMatch}`
                          : t.matchCompleted}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      {onRestartGame && (
                        <button
                          onClick={onRestartGame}
                          className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow-lg cursor-pointer transition-transform active:scale-95 flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t.newMatchShort}</span>
                        </button>
                      )}
                      {onExitToMenu && (
                        <button
                          onClick={onExitToMenu}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-slate-200 border border-white/20 cursor-pointer transition-all active:scale-95"
                        >
                          {t.mainMenu}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Player (Seat 1 in 4-Player mode) */}
          {isFourPlayers && players[1] ? (
            <div
              className={`flex flex-col items-center justify-center gap-2 relative transition-opacity duration-300 ${
                isCountingActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              {activeEmotes
                ?.filter(e => e.playerIdx === 1)
                .map(e => (
                  <div
                    key={e.id}
                    style={{ animation: 'emotePop2s 2000ms cubic-bezier(0.2, 0.9, 0.3, 1) forwards' }}
                    className="absolute -top-12 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
                  >
                    <div className="px-3.5 py-1.5 rounded-2xl bg-slate-900/95 border border-rose-400 text-3xl shadow-[0_10px_35px_rgba(0,0,0,0.9)] flex items-center justify-center">
                      {e.emoji}
                    </div>
                  </div>
                ))}

              <CollectedCardsPile
                player={players[1]}
                playerIdx={1}
                cardBack={cardBack}
                isFourPlayers={isFourPlayers}
                isCountingActive={isCountingActive}
                onTableCountState={onTableCountState}
                tableRefs={tableRefs}
                compact
              />

              <div
                ref={el => {
                  tableRefs.current.handEls[1] = el;
                }}
                className="flex flex-col items-center justify-center min-h-[110px] min-w-[68px] -space-y-11 my-1"
              >
                {players[1].hand.map((card, idx) => {
                  const isHidden = hiddenCardIds?.has(card.id) ?? false;
                  const tilt = -90 + (idx - (players[1].hand.length - 1) / 2) * 4;
                  return (
                    <div
                      key={card.id}
                      data-card-id={card.id}
                      ref={el => {
                        if (el) cardDomElements.set(card.id, el);
                        else cardDomElements.delete(card.id);
                      }}
                      className="transition-transform duration-200"
                    >
                      <CardView
                        card={devSeeAllHands ? { ...card, faceUp: true, devForceFaceUp: true } : card}
                        isOpponent={true}
                        isHiddenInFlight={isHidden}
                        tiltAngle={tilt}
                        cardBack={cardBack}
                        theme={theme}
                        size="sm"
                      />
                    </div>
                  );
                })}
              </div>

              <CrossedPistiPile
                player={players[1]}
                playerIdx={1}
                cardBack={cardBack}
                theme={theme}
                isFourPlayers={isFourPlayers}
                isCountingActive={isCountingActive}
                doubleLabel={t.doubleLabel}
                tableRefs={tableRefs}
                labelPos="bottom"
                compact
              />
            </div>
          ) : (
            <div className="w-4 sm:w-12" />
          )}
        </div>

        {/* 3. BOTTOM HUMAN PLAYER HAND AREA & CONTROLS */}
        <div className="relative z-10 flex items-center justify-center gap-6 sm:gap-14 w-full max-w-4xl mx-auto px-2 pb-2">
          <div className="w-24 sm:w-28 flex flex-col items-end gap-1 shrink-0">
            <CollectedCardsPile
              player={user}
              playerIdx={0}
              cardBack={cardBack}
              isFourPlayers={isFourPlayers}
              isCountingActive={isCountingActive}
              onTableCountState={onTableCountState}
              tableRefs={tableRefs}
            />
          </div>

          {/* Center: User Hand + Turn Indicator */}
          <div className="max-w-[calc(100vw-20px)] w-full sm:w-[340px] flex flex-col items-center shrink-0 relative">
            {activeEmotes
              ?.filter(e => e.playerIdx === 0)
              .map(e => (
                <div
                  key={e.id}
                  style={{ animation: 'emotePop2s 2000ms cubic-bezier(0.2, 0.9, 0.3, 1) forwards' }}
                  className="absolute -top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
                >
                  <div className="px-3.5 py-1.5 rounded-2xl bg-slate-900/95 border border-emerald-400 text-3xl shadow-[0_10px_35px_rgba(0,0,0,0.9)] flex items-center justify-center">
                    {e.emoji}
                  </div>
                </div>
              ))}

            <div className="mb-1 flex flex-col items-center w-full max-w-xs">
              {isMultiplayer ? (
                <>
                  <div className="flex items-center justify-between w-full px-2 mb-0.5 text-[11px]">
                    {isPlayerTurn ? (
                      <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                        {t.yourTurnSelect}
                      </span>
                    ) : (
                      <span className="text-slate-300 font-medium">
                        {`${players[currentTurn]?.name || t.opponent} ${t.isPlaying}`}
                      </span>
                    )}

                    <span
                      className={`font-mono font-bold tabular-nums flex items-center gap-1 ${
                        turnTimeRemaining <= 5 ? 'text-red-400 animate-pulse' : 'text-slate-200'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {turnTimeRemaining}s
                    </span>
                  </div>

                  <div className="w-full h-1.5 bg-black/50 rounded-full overflow-hidden border border-white/15">
                    <div
                      style={{ width: `${(turnTimeRemaining / 15) * 100}%` }}
                      className={`h-full transition-all duration-300 ${
                        turnTimeRemaining <= 5
                          ? 'bg-gradient-to-r from-red-600 to-amber-500'
                          : isPlayerTurn
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                          : 'bg-gradient-to-r from-blue-500 to-indigo-500'
                      }`}
                    />
                  </div>
                </>
              ) : (
                <div
                  className={`flex items-center justify-center w-full py-0.5 ${
                    isCountingActive ? 'invisible' : ''
                  }`}
                >
                  {isPlayerTurn ? (
                    <span className="text-xs font-bold text-emerald-200 flex items-center gap-1.5 px-3.5 py-0.5 rounded-full bg-emerald-950/85 border border-emerald-400/50 shadow-md">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
                      {t.yourTurnSelect}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-300 px-3.5 py-0.5 rounded-full bg-slate-950/80 border border-white/15">
                      {`${players[currentTurn]?.name || t.opponent} ${t.isThinking}`}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* User Hand with Tactical Auto-Lift, Wrist-Pivot Drag Physics & Keyboard Navigation */}
            <div
              ref={el => {
                tableRefs.current.handEls[0] = el;
              }}
              role="group"
              aria-label={t.yourTurnSelect}
              className="flex justify-center items-center min-h-[140px] sm:min-h-[156px] short:min-h-[88px] min-w-[240px] -space-x-2.5 sm:-space-x-3.5 pt-4 short:pt-0 pb-1"
            >
              {user.hand.map((card, idx) => {
                const baseTilt = (idx - (user.hand.length - 1) / 2) * 5;
                const isHidden = hiddenCardIds?.has(card.id) ?? false;
                const isHovered = hoveredHandCardId === card.id;
                const isDraggingThis = dragCard?.id === card.id;

                const isPistiMatch = Boolean(
                  isPlayerTurn &&
                    !isHidden &&
                    topVisibleTableCard &&
                    visibleTableCards.length === 1 &&
                    card.value === topVisibleTableCard.value
                );
                const isDoublePistiMatch = Boolean(isPistiMatch && card.value === 11);
                const isCaptureMatch = Boolean(
                  isPlayerTurn &&
                    !isHidden &&
                    topVisibleTableCard &&
                    visibleTableCards.length > 1 &&
                    card.value === topVisibleTableCard.value
                );
                const isJackSweep = Boolean(
                  isPlayerTurn &&
                    !isHidden &&
                    topVisibleTableCard &&
                    card.value === 11 &&
                    card.value !== topVisibleTableCard.value
                );

                let displaceX = 0;
                if (hoveredHandCardId && !isHovered) {
                  const hovIdx = user.hand.findIndex(c => c.id === hoveredHandCardId);
                  if (hovIdx !== -1) {
                    displaceX = idx < hovIdx ? -12 : 12;
                  }
                }

                let liftY = 0;
                if (isPistiMatch) liftY = -22;
                else if (isCaptureMatch) liftY = -16;
                else if (isJackSweep) liftY = -12;

                const activeTilt = isHovered ? 0 : baseTilt;
                const dragPivotDeg = isDraggingThis
                  ? Math.max(-14, Math.min(14, dragCard.dx * 0.075))
                  : 0;

                const actionHint = !isPlayerTurn
                  ? undefined
                  : isDoublePistiMatch
                  ? hints.doublePisti
                  : isPistiMatch
                  ? hints.pisti
                  : isCaptureMatch
                  ? hints.capture
                  : isJackSweep
                  ? hints.jackSweep
                  : hints.play;

                return (
                  <div
                    key={card.id}
                    data-card-id={card.id}
                    ref={el => {
                      if (el) cardDomElements.set(card.id, el);
                      else cardDomElements.delete(card.id);
                    }}
                    onMouseEnter={() => {
                      setHoveredHandCardId(card.id);
                      if (isPlayerTurn && !isHidden) {
                        sound.playCardHover();
                      }
                    }}
                    onMouseLeave={() => setHoveredHandCardId(null)}
                    onPointerDown={e => {
                      if (
                        !isPlayerTurn ||
                        isHidden ||
                        (e.pointerType === 'mouse' && e.button !== 0)
                      ) {
                        return;
                      }
                      dragStartRef.current = {
                        id: card.id,
                        x: e.clientX,
                        y: e.clientY,
                        moved: false
                      };
                    }}
                    onPointerMove={e => {
                      const st = dragStartRef.current;
                      if (!st || st.id !== card.id) return;
                      const dx = e.clientX - st.x;
                      const dy = e.clientY - st.y;
                      if (!st.moved && Math.hypot(dx, dy) < 8) return;
                      if (!st.moved) {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        st.moved = true;
                      }
                      setDragCard({ id: card.id, dx, dy });
                    }}
                    onPointerUp={e => {
                      const st = dragStartRef.current;
                      dragStartRef.current = null;
                      if (!st || st.id !== card.id || !st.moved) return;
                      suppressClickRef.current = true;
                      window.setTimeout(() => {
                        suppressClickRef.current = false;
                      }, 0);
                      const dy = e.clientY - st.y;
                      const rect = e.currentTarget.getBoundingClientRect();
                      setDragCard(null);
                      if (dy < DRAG_PLAY_THRESHOLD_Y && isPlayerTurn) {
                        onPlayCard(card, rect, dragPivotDeg);
                      } else {
                        sound.playCardHover();
                      }
                    }}
                    onPointerCancel={() => {
                      dragStartRef.current = null;
                      setDragCard(null);
                    }}
                    style={{
                      transform: isDraggingThis
                        ? `translate3d(${dragCard.dx}px, ${dragCard.dy}px, 0) rotate(${dragPivotDeg.toFixed(1)}deg) scale(${dragCard.dy < DRAG_PLAY_THRESHOLD_Y ? 1.1 : 1.05})`
                        : `translate3d(${displaceX}px, ${liftY}px, 0)`,
                      zIndex: isDraggingThis
                        ? 70
                        : isHovered
                        ? 40
                        : isPistiMatch || isCaptureMatch
                        ? 20 + idx
                        : idx + 1,
                      touchAction: isPlayerTurn ? 'none' : undefined,
                      cursor: isDraggingThis ? 'grabbing' : undefined
                    }}
                    className={`relative ease-out ${isDraggingThis ? '' : 'transition-all duration-200'}`}
                  >
                    <CardView
                      card={card}
                      isPlayable={isPlayerTurn && !isHidden}
                      isHiddenInFlight={isHidden}
                      onClick={e => handleCardClick(card, activeTilt, e)}
                      tiltAngle={isDraggingThis ? 0 : activeTilt}
                      cardBack={cardBack}
                      theme={theme}
                      size="md"
                      actionHint={actionHint}
                      shortcutKey={String(idx + 1)}
                      className={
                        isPistiMatch
                          ? 'ring-2 ring-amber-300/90'
                          : isCaptureMatch
                          ? 'ring-2 ring-emerald-300/80'
                          : isJackSweep
                          ? 'ring-2 ring-sky-300/75'
                          : ''
                      }
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: User Pişti Pile + Radial Emote Wheel */}
          <div className="w-24 sm:w-28 flex items-center justify-start gap-2.5 shrink-0">
            <CrossedPistiPile
              player={user}
              playerIdx={0}
              cardBack={cardBack}
              theme={theme}
              isFourPlayers={isFourPlayers}
              isCountingActive={isCountingActive}
              doubleLabel={t.doubleLabel}
              tableRefs={tableRefs}
              labelPos="top"
            />

            <RadialEmoteWheel
              isOpen={showEmotePicker}
              onToggle={() => setShowEmotePicker(prev => !prev)}
              onClose={() => setShowEmotePicker(false)}
              onSelectEmote={onSendEmote}
              triggerTitle={t.sendReaction}
              lang={lang}
            />
          </div>
        </div>
      </div>
    );
  }
);
