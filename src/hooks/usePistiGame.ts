import { logger } from '../utils/logger';
import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Card,
  GameSettings,
  GameSetupConfig,
  Player,
  SlamEvent,
  ShuffleStyle,
  OnTableCountState
} from '../types/game';
import {
  createDeck,
  shuffleDeck,
  dealInitialGame,
  assignOpaqueDeckIds,
  createMaskedCard,
  buildMaskedCutDeckForSeat
} from '../core/deck';
import { calculateRoundBreakdown } from '../core/rules';
import {
  resolvePlayOutcome,
  applySweepToPlayer,
  nextTurnIndex,
  pickReaction
} from '../features/pisti/engine/playOutcome';
import {
  scoreRound,
  awardLeftoverToCollector,
  dealNextHands
} from '../features/pisti/engine/roundFlow';
import { runPlayEffects, buildSlamEvent } from '../features/pisti/effects/playEffects';
import { chooseAICard, getBotContextualReaction } from '../core/ai/bot';
import { getLanguage, getRandomBotNames } from '../utils/i18n';
import { sound } from '../core/audio/soundEngine';
import { particleEngine } from '../core/particles/particleEngine';
import { motion } from '../motion/config';
import { multiplayerManager, LobbyPlayerSlot } from '../features/multiplayer/peerManager';
import { friendNetwork } from '../features/friends/friendNetwork';
import type { TableDomRefs, SlotReadinessInfo } from '../components/TableSurface';
import { MatchIntroPlayer } from '../components/MatchIntroOverlay';
import { UserProfile, getUserProfile, recordMatchStats } from '../features/profile/profileManager';
import {
  SHUFFLE_STYLES,
  getShuffleDuration,
  orientHandsForPerspective,
  buildInitialPistiPlayers
} from '../utils/pistiPlayerFactory';
export { SHUFFLE_STYLES, getShuffleDuration, orientHandsForPerspective };
import { checkAndUnlockAchievements } from '../features/progression/achievements';
import { useCardFlightState, getCenter, cardDomElements } from './useCardFlightState';
import { FlyingCardData } from '../components/CardAnimationLayer';
import { ChatMessage } from '../components/InGameChat';
import { RoundScoresState } from './useMultiplayerRoom';

export interface DeckCutState {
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
  /** Where the bot will cut; lets the table animate its hand toward the real cut. */
  botCutIndex?: number;
  activeJackCard?: Card | null;
  revealedTopCard?: Card | null;
}

export interface PendingDealContext {
  seedDeck: Card[];
  configuredSettings: GameSettings;
  isMp: boolean;
  mySeat: number;
  startingTurn: number;
}

export interface UsePistiGameProps {
  settings: GameSettings;
  setSettings: React.Dispatch<React.SetStateAction<GameSettings>>;
  settingsRef: React.MutableRefObject<GameSettings>;
  userProfile: UserProfile;
  setUserProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  screen: 'menu' | 'game' | 'uno';
  setScreen: (screen: 'menu' | 'game' | 'uno') => void;
  playersRef: React.MutableRefObject<Player[]>;
  // Multiplayer session link
  isMultiplayerGame: boolean;
  isMultiplayerGameRef: React.MutableRefObject<boolean>;
  isMultiplayerHost: boolean;
  isMultiplayerHostRef: React.MutableRefObject<boolean>;
  myMultiplayerSeat: number;
  myMultiplayerSeatRef: React.MutableRefObject<number>;
  isSpectatorRef?: React.MutableRefObject<boolean>;
  activeMultiplayerSlots: LobbyPlayerSlot[];
  activeMultiplayerSlotsRef: React.MutableRefObject<LobbyPlayerSlot[]>;
  readySeatsForNextRound: Set<number>;
  setReadySeatsForNextRound: React.Dispatch<React.SetStateAction<Set<number>>>;
  setIsMultiplayerGame: React.Dispatch<React.SetStateAction<boolean>>;
  setIsMultiplayerHost: React.Dispatch<React.SetStateAction<boolean>>;
  setMyMultiplayerSeat: React.Dispatch<React.SetStateAction<number>>;
  setActiveMultiplayerSlots: React.Dispatch<React.SetStateAction<LobbyPlayerSlot[]>>;
  setIsMultiplayerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  resetMultiplayerState: () => void;
  // Visual / Overlay hooks
  setIsSetupOpen: React.Dispatch<React.SetStateAction<boolean>>;
  runWithIntro: (
    info: { players: MatchIntroPlayer[]; label: string; gameType?: 'pisti' | 'uno' },
    start: () => void
  ) => void;
  showDevToast: (msg: string) => void;
  onBotReaction?: (playerIdx: number, emoji: string, text?: string) => void;
}

export function usePistiGame({
  settings,
  setSettings,
  settingsRef,
  userProfile,
  setUserProfile,
  screen,
  setScreen,
  playersRef,
  isMultiplayerGame,
  isMultiplayerGameRef,
  isMultiplayerHost,
  isMultiplayerHostRef,
  myMultiplayerSeat,
  myMultiplayerSeatRef,
  isSpectatorRef,
  activeMultiplayerSlots,
  activeMultiplayerSlotsRef,
  readySeatsForNextRound,
  setReadySeatsForNextRound,
  setIsMultiplayerGame,
  setIsMultiplayerHost,
  setMyMultiplayerSeat,
  setActiveMultiplayerSlots,
  setIsMultiplayerOpen,
  setChatMessages,
  resetMultiplayerState,
  setIsSetupOpen,
  runWithIntro,
  showDevToast,
  onBotReaction
}: UsePistiGameProps) {
  // Animation & Zero-Teleportation States
  const [isShuffling, setIsShuffling] = useState(false);
  const [shuffleStyle, setShuffleStyle] = useState<ShuffleStyle>('riffle_bridge');
  const [isDealingAnimation, setIsDealingAnimation] = useState(false);
  const isDealingAnimationRef = useRef(false);
  isDealingAnimationRef.current = isDealingAnimation;

  const [isActionLocked, setIsActionLocked] = useState(false);
  const isActionLockedRef = useRef(false);
  isActionLockedRef.current = isActionLocked;

  const isShufflingRef = useRef(false);
  isShufflingRef.current = isShuffling;

  const [isShaking, setIsShaking] = useState(false);
  const [deckCutState, setDeckCutState] = useState<DeckCutState | null>(null);
  const deckCutStateRef = useRef<DeckCutState | null>(null);
  deckCutStateRef.current = deckCutState;
  const [pendingDealContext, setPendingDealContext] = useState<PendingDealContext | null>(null);
  const pendingDealContextRef = useRef<PendingDealContext | null>(null);

  // Turn Timer (Used strictly in multiplayer mode)
  const [turnTimeRemaining, setTurnTimeRemaining] = useState<number>(15);

  // Setup Players based on count & difficulty
  const createInitialPlayers = useCallback(buildInitialPistiPlayers, []);

  // On-Table Live Card Counting Ceremony State
  const [onTableCount, setOnTableCount] = useState<OnTableCountState>({
    isActive: false,
    userCountedIndex: 0,
    oppCountedIndex: 0,
    userTotal: 0,
    oppTotal: 0,
    userPointCards: [],
    oppPointCards: [],
    userCardPoints: 0,
    oppCardPoints: 0,
    userPistiPoints: 0,
    oppPistiPoints: 0,
    userMajority: false,
    oppMajority: false,
    isDone: false,
    isFast: false
  });

  // Refs for DOM elements on table
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const countTimerRef = useRef<number | null>(null);
  const tableRefs = useRef<TableDomRefs>({
    deckEl: null,
    potEl: null,
    handEls: [null, null, null, null],
    collectedEls: [null, null, null, null],
    pistiEls: [null, null, null, null]
  });

  // Game Core State
  const [deck, setDeck] = useState<Card[]>([]);
  const [tableCards, setTableCards] = useState<Card[]>([]);
  const [players, setPlayers] = useState<Player[]>([
    {
      id: 'user',
      name: 'Oyuncu (Sen)',
      isAI: false,
      avatar: '😎',
      avatarId: 'wolf',
      hand: [],
      collectedCards: [],
      pistiPairs: [],
      pistiCount: 0,
      doublePistiCount: 0,
      score: 0,
      roundScore: 0,
      level: 1
    },
    {
      id: 'bot-1',
      name: 'Kurnaz Bot',
      isAI: true,
      avatar: '🤖',
      avatarId: 'lion',
      hand: [],
      collectedCards: [],
      pistiPairs: [],
      pistiCount: 0,
      doublePistiCount: 0,
      score: 0,
      roundScore: 0,
      level: 1
    }
  ]);

  // Live state refs
  const deckRef = useRef<Card[]>(deck);
  deckRef.current = deck;
  const tableCardsRef = useRef<Card[]>(tableCards);
  tableCardsRef.current = tableCards;
  playersRef.current = players;
  const dealTimersRef = useRef<number[]>([]);
  const matchStatsRecordedRef = useRef(false);
  const revealedCardsCatalogRef = useRef<Map<string, Card>>(new Map());
  const authoritativeRoundScoreRef = useRef<{
    round: number;
    team0Score: number;
    team1Score: number;
  } | null>(null);
  const pendingRemotePlaysRef = useRef<
    Array<{ playerIndex: number; cardId: string; revealedCard?: Card }>
  >([]);
  const lastLocalPlayedCardIdRef = useRef<string>('');

  const resolveRevealedCard = useCallback((card: Card): Card => {
    const rev = revealedCardsCatalogRef.current.get(card.id);
    return rev ? { ...card, ...rev, id: card.id } : card;
  }, []);

  const {
    flyingCards,
    setFlyingCards,
    hiddenCardIds,
    setHiddenCardIds,
    recentCapture,
    setRecentCapture,
    getHandCardFallbackTarget,
    clearFlights,
    animateSweepToCollector
  } = useCardFlightState(tableRefs, playersRef, dealTimersRef, setTableCards);

  const [currentTurn, setCurrentTurn] = useState<number>(0);
  const currentTurnRef = useRef<number>(currentTurn);
  currentTurnRef.current = currentTurn;
  const [round, setRound] = useState<number>(1);
  const roundRef = useRef<number>(round);
  roundRef.current = round;
  const [dealerIndex, setDealerIndex] = useState<number>(1);
  const [lastCollectorIndex, setLastCollectorIndex] = useState<number | null>(null);
  const lastCollectorIndexRef = useRef<number | null>(lastCollectorIndex);
  lastCollectorIndexRef.current = lastCollectorIndex;
  const [activeSlam, setActiveSlam] = useState<SlamEvent | null>(null);
  const [seenCards, setSeenCards] = useState<Card[]>([]);

  // Round summary breakdowns
  const [roundScores, setRoundScores] = useState<RoundScoresState | null>(null);

  // Card counting overlay card lists (produced alongside onTableCount)
  const [countingUserCards, setCountingUserCards] = useState<Card[]>([]);
  const [countingOppCards, setCountingOppCards] = useState<Card[]>([]);

  const clearScheduledTimers = useCallback(() => {
    dealTimersRef.current.forEach(id => window.clearTimeout(id));
    dealTimersRef.current = [];
    if (countTimerRef.current) {
      window.clearInterval(countTimerRef.current);
      countTimerRef.current = null;
    }
  }, []);

  const triggerShake = useCallback(() => {
    if (!settingsRef.current.screenShake) return;
    setIsShaking(true);
    window.setTimeout(() => setIsShaking(false), 500);
  }, [settingsRef]);

  /**
   * Run synchronized card flight dealing choreography
   */
  const runDealChoreography = useCallback(
    (
      tableToDeal: Card[],
      handsToDeal: Card[][],
      finalRemainingDeck: Card[],
      totalPlayers: number,
      firstPlayerIdx: number = 0,
      keepCurrentTurn: boolean = false
    ) => {
      clearScheduledTimers();
      setIsDealingAnimation(true);
      setIsActionLocked(true);

      // The MotionProvider has already loaded the player's tempo; the schedulers read the
      // same engine values, so a long cinematic landing is never cut off by a safety timer.
      const dealDuration = motion.duration('deal');
      const revealDuration = motion.duration('center_reveal');

      // Prepare deterministic pot offsets for initial 4 table cards
      const preparedTableCards: Card[] = tableToDeal.map((rawCard, idx) => ({
        ...rawCard,
        tableOffsetX: (idx - 1.5) * 6,
        tableOffsetY: (idx - 1.5) * 4,
        tableRotation: (idx - 1.5) * 6
      }));

      // Collect all card IDs that will be dealt in this batch and hide them in DOM slots initially
      const idsToHide = new Set<string>();
      preparedTableCards.forEach(c => idsToHide.add(c.id));

      // Cards already held in players' hands (e.g. Jack awarded from cut ritual) must not be hidden or re-flown
      const existingHandCardIds = playersRef.current.map(p => new Set(p.hand.map(c => c.id)));
      handsToDeal.forEach((h, pIdx) => {
        h.forEach(c => {
          if (!existingHandCardIds[pIdx]?.has(c.id)) {
            idsToHide.add(c.id);
          }
        });
      });

      setHiddenCardIds(idsToHide);
      if (preparedTableCards.length > 0) {
        setTableCards(preparedTableCards);
      }
      setPlayers(prev =>
        prev.map((p, idx) => ({
          ...p,
          hand: handsToDeal[idx] ? [...handsToDeal[idx]] : p.hand
        }))
      );

      interface DealStep {
        kind: 'table' | 'hand';
        card: Card;
        playerIdx?: number;
        cardIdxInHand?: number;
        delay: number;
        pitch: number;
        isLastOfBatch?: boolean;
      }

      const steps: DealStep[] = [];
      let currentDelay = Math.round(90 * motion.timeScale());
      const cardStepInterval = motion.stagger('deal');
      const playerPauseInterval = motion.pause();

      // 1. Initial 4 table cards (first 3 face-down, 4th face-up flip)
      preparedTableCards.forEach((cardWithOffset, cIdx) => {
        steps.push({
          kind: 'table',
          card: cardWithOffset,
          delay: currentDelay,
          pitch: 0.95 + cIdx * 0.04
        });
        currentDelay += cardStepInterval;
      });

      if (preparedTableCards.length > 0) {
        currentDelay += playerPauseInterval;
      }

      // 2. Player hands dealt sequentially in packets round-robin
      for (let offset = 0; offset < totalPlayers; offset++) {
        const pIdx = (firstPlayerIdx + offset) % totalPlayers;
        const playerHand = handsToDeal[pIdx] || [];
        playerHand.forEach((c, cIdx) => {
          // If this card is already sitting in the cutter's hand from the cut ritual, skip flight
          if (existingHandCardIds[pIdx]?.has(c.id)) {
            return;
          }
          const isLast = cIdx === playerHand.length - 1;
          steps.push({
            kind: 'hand',
            card: c,
            playerIdx: pIdx,
            cardIdxInHand: cIdx,
            delay: currentDelay,
            pitch: 1.0 + cIdx * 0.05,
            isLastOfBatch: isLast
          });
          currentDelay += cardStepInterval;
        });
        currentDelay += playerPauseInterval;
      }

      const centerX = typeof window !== 'undefined' ? window.innerWidth / 2 : 400;
      const centerY = typeof window !== 'undefined' ? window.innerHeight / 2 : 300;
      const deckPos = getCenter(tableRefs.current.deckEl, centerX, centerY);
      const potPos = getCenter(tableRefs.current.potEl, centerX, centerY);

      const totalSteps = steps.length;
      let completedCount = 0;

      // The deal can end through the last flight or through the safety timer below; only the
      // first one may reset the turn, otherwise a late call hands the move back mid-game.
      let dealFinished = false;
      const finishAllDealing = () => {
        if (dealFinished) return;
        dealFinished = true;
        setFlyingCards([]);
        setHiddenCardIds(new Set());
        setDeck(finalRemainingDeck);
        if (!keepCurrentTurn) {
          setCurrentTurn(firstPlayerIdx);
        }
        setTurnTimeRemaining(15);
        setIsDealingAnimation(false);
        setIsActionLocked(false);
      };

      if (totalSteps === 0) {
        finishAllDealing();
        return;
      }

      steps.forEach((step, sIdx) => {
        const timerId = window.setTimeout(() => {
          sound.playCardDeal(step.pitch);
          setDeck(prev => (prev.length > 0 ? prev.slice(0, -1) : prev));

          if (step.kind === 'table') {
            const isFourthCard = sIdx === 3;
            const flyId = `fly-table-deal-${step.card.id}-${Date.now()}`;
            const targetX = potPos.x + (step.card.tableOffsetX || 0);
            const targetY = potPos.y + (step.card.tableOffsetY || 0);
            const targetRot = step.card.tableRotation || 0;

            const flyItem: FlyingCardData = {
              id: flyId,
              card: step.card,
              startX: deckPos.x,
              startY: deckPos.y,
              targetX,
              targetY,
              startRotation: 0,
              targetRotation: targetRot,
              startFaceUp: false,
              endFaceUp: isFourthCard,
              startScale: 1,
              targetScale: 1,
              duration: dealDuration,
              arcHeight: motion.arc('deal', 82, 180),
              size: 'md',
              zIndex: 50 + sIdx,
              onComplete: () => {
                setHiddenCardIds(prev => {
                  const next = new Set(prev);
                  next.delete(step.card.id);
                  return next;
                });
                setFlyingCards(prev => prev.filter(f => f.id !== flyId));

                if (isFourthCard) {
                  sound.playCardPlay();
                }

                completedCount++;
                if (completedCount >= totalSteps) {
                  finishAllDealing();
                }
              }
            };

            setFlyingCards(prev => [...prev, flyItem]);
          } else if (step.kind === 'hand' && step.playerIdx !== undefined) {
            const pIdx = step.playerIdx;
            const isHuman = pIdx === 0;
            const fallback = getHandCardFallbackTarget(pIdx, step.cardIdxInHand || 0, totalPlayers);

            let targetX = fallback.x;
            let targetY = fallback.y;

            const cardEl = cardDomElements.get(step.card.id);
            if (cardEl) {
              const rect = cardEl.getBoundingClientRect();
              if (rect.width > 0 && rect.height > 0) {
                targetX = rect.left + rect.width / 2;
                targetY = rect.top + rect.height / 2;
              }
            }

            const flyId = `fly-hand-deal-${step.card.id}-${Date.now()}`;
            const arc = motion.arc('deal', isHuman ? 96 : 76);

            const flyItem: FlyingCardData = {
              id: flyId,
              card: step.card,
              startX: deckPos.x,
              startY: deckPos.y,
              targetX,
              targetY,
              startRotation: 0,
              targetRotation: fallback.rotation,
              startFaceUp: false,
              endFaceUp: isHuman,
              startScale: 1,
              targetScale: 1,
              duration: dealDuration,
              arcHeight: arc,
              size: fallback.size,
              zIndex: 60 + sIdx,
              onComplete: () => {
                setHiddenCardIds(prev => {
                  const next = new Set(prev);
                  next.delete(step.card.id);
                  return next;
                });
                setFlyingCards(prev => prev.filter(f => f.id !== flyId));

                if (step.isLastOfBatch) {
                  sound.playCardFan();
                }

                completedCount++;
                if (completedCount >= totalSteps) {
                  finishAllDealing();
                }
              }
            };

            setFlyingCards(prev => [...prev, flyItem]);
          }
        }, step.delay);

        dealTimersRef.current.push(timerId);
      });

      // Master safety timer so deals can never get stuck
      const masterFinishTimer = window.setTimeout(() => {
        finishAllDealing();
      }, currentDelay + Math.max(dealDuration, revealDuration) + 160);
      dealTimersRef.current.push(masterFinishTimer);
    },
    [clearScheduledTimers, getHandCardFallbackTarget, settingsRef, setHiddenCardIds, setFlyingCards]
  );

  /**
   * Launch a Singleplayer or Synchronized Multiplayer Match
   */
  const startMatchWithDeck = useCallback(
    (
      configuredSettings: GameSettings,
      seedDeck: Card[],
      chosenShuffle: ShuffleStyle,
      mpOptions?: {
        isMultiplayer: boolean;
        isHost: boolean;
        mySeatIndex: number;
        slots: LobbyPlayerSlot[];
      }
    ) => {
      clearScheduledTimers();
      matchStatsRecordedRef.current = false;
      const isMp = Boolean(mpOptions?.isMultiplayer);
      const isHost = mpOptions ? mpOptions.isHost : true;
      // Preserve local player's personal theme, cardBack, audio & graphics when joining a host's online match
      if (isMp && !isHost) {
        setSettings(prev => ({
          ...prev,
          targetScore: configuredSettings.targetScore,
          fiveRuleEnabled: configuredSettings.fiveRuleEnabled,
          playerCount: configuredSettings.playerCount,
          aiDifficulty: configuredSettings.aiDifficulty,
        }));
      } else {
        setSettings(configuredSettings);
      }
      setIsSetupOpen(false);
      setIsMultiplayerOpen(false);

      const mySeat = mpOptions ? mpOptions.mySeatIndex : 0;
      setMyMultiplayerSeat(mySeat);
      myMultiplayerSeatRef.current = mySeat;
      if (mpOptions?.slots) {
        setActiveMultiplayerSlots(mpOptions.slots);
        activeMultiplayerSlotsRef.current = mpOptions.slots;
      }

      setIsMultiplayerGame(isMp);
      setIsMultiplayerHost(isHost);
      setScreen('game');
      setShuffleStyle(chosenShuffle);
      setChatMessages([]);

      const newPlayers = createInitialPlayers(
        configuredSettings.playerCount as 2 | 4,
        configuredSettings.aiDifficulty,
        'Oyuncu (Sen)',
        '',
        undefined,
        undefined,
        mpOptions?.slots,
        mySeat
      );

      setPlayers(newPlayers);
      setTableCards([]);
      setDeck(seedDeck);
      setFlyingCards([]);
      setHiddenCardIds(new Set());
      setRecentCapture(null);
      matchStatsRecordedRef.current = false;
      authoritativeRoundScoreRef.current = null;
      revealedCardsCatalogRef.current.clear();
      pendingRemotePlaysRef.current = [];
      lastLocalPlayedCardIdRef.current = '';
      setRound(1);
      // In Multiplayer: Seat 0 always starts first in Round 1
      const startingTurn = isMp
        ? (0 - mySeat + configuredSettings.playerCount) % configuredSettings.playerCount
        : 0;
      setCurrentTurn(startingTurn);
      setDealerIndex(configuredSettings.playerCount - 1);
      setLastCollectorIndex(null);
      setActiveSlam(null);
      setRoundScores(null);
      setOnTableCount({
        isActive: false,
        userCountedIndex: 0,
        oppCountedIndex: 0,
        userTotal: 0,
        oppTotal: 0,
        userPointCards: [],
        oppPointCards: [],
        userCardPoints: 0,
        oppCardPoints: 0,
        userPistiPoints: 0,
        oppPistiPoints: 0,
        userMajority: false,
        oppMajority: false,
        isDone: false,
        isFast: false
      });
      setTurnTimeRemaining(15);

      setIsShuffling(true);
      setIsActionLocked(true);
      if (chosenShuffle === 'table_wash') {
        sound.playWashScramble();
      } else if (chosenShuffle === 'triple_cut') {
        sound.playTripleCut();
      } else {
        sound.playRiffleShuffle();
      }

      const shuffleDuration = getShuffleDuration(chosenShuffle);
      const timer = window.setTimeout(() => {
        setIsShuffling(false);
        const ctx: PendingDealContext = {
          seedDeck,
          configuredSettings,
          isMp: Boolean(isMp),
          mySeat,
          startingTurn
        };
        pendingDealContextRef.current = ctx;
        setPendingDealContext(ctx);

        const isHuman = isMp ? (startingTurn === 0 && !isSpectatorRef?.current) : true;
        const cutterSeatIdx = startingTurn;
        const cName = newPlayers[cutterSeatIdx]?.name || 'Oyuncu';
        sound.playWashScramble();

        const plannedBotCut = Math.max(
          4,
          Math.min(48, Math.round(26 + (Math.random() + Math.random() + Math.random() - 1.5) * 22))
        );
        setDeckCutState({
          isActive: true,
          botCutIndex: plannedBotCut,
          cutterSeat: cutterSeatIdx,
          cutterName: cName,
          isHumanCutter: isHuman,
          step: 'waiting_cut',
          cutIndex: 26,
          pileACount: 26,
          pileBCount: 26,
          revealedJackCards: []
        });

        const N = configuredSettings.playerCount;
        const absCutterSeat = isMp ? (cutterSeatIdx + mySeat) % N : cutterSeatIdx;
        const cutterSlot = activeMultiplayerSlotsRef.current?.find(s => s.seatIndex === absCutterSeat);
        const isAiSlot = isMp ? Boolean(cutterSlot?.isAI) : !isHuman;
        const shouldAutoCut = (!isMp && !isHuman) || (isMp && multiplayerManager.isHost && isAiSlot);
        if (shouldAutoCut) {
          const botTimer = window.setTimeout(() => {
            handleCutDeckAndProceed(plannedBotCut);
          }, 1700);
          dealTimersRef.current.push(botTimer);
        } else if (isMp && multiplayerManager.isHost && !isHuman) {
          // Safety fallback: if remote human cutter doesn't cut within 10s, Host auto-cuts to prevent freeze
          const safetyCutTimer = window.setTimeout(() => {
            if (pendingDealContextRef.current) {
              const fallbackCut = Math.floor(18 + Math.random() * 18);
              handleCutDeckAndProceed(fallbackCut);
            }
          }, 10000);
          dealTimersRef.current.push(safetyCutTimer);
        } else if (isMp && multiplayerManager.isHost && isHuman) {
          // Safety fallback: if Host themselves is the cutter and is AFK/backgrounded for 12s, auto-cut
          const hostAfkCutTimer = window.setTimeout(() => {
            if (pendingDealContextRef.current) {
              const fallbackCut = Math.floor(18 + Math.random() * 18);
              handleCutDeckAndProceed(fallbackCut);
            }
          }, 12000);
          dealTimersRef.current.push(hostAfkCutTimer);
        }
      }, shuffleDuration);

      dealTimersRef.current.push(timer);
    },
    [
      clearScheduledTimers,
      createInitialPlayers,
      setSettings,
      setIsSetupOpen,
      setIsMultiplayerOpen,
      setMyMultiplayerSeat,
      myMultiplayerSeatRef,
      setActiveMultiplayerSlots,
      activeMultiplayerSlotsRef,
      setIsMultiplayerGame,
      setIsMultiplayerHost,
      setScreen,
      setChatMessages,
      setFlyingCards,
      setHiddenCardIds,
      setRecentCapture
    ]
  );

  const handleCutDeckAndProceed = useCallback(
    (cutIndex: number, overrideCutDeck?: Card[]) => {
      const activeCtx = pendingDealContextRef.current || pendingDealContext;
      if (!activeCtx) return;
      const { seedDeck, configuredSettings, isMp, mySeat, startingTurn } = activeCtx;

      // Clamp deck cut to [4, 48] so both split packets always hold at least 4 physical cards!
      const minCut = Math.min(4, Math.max(1, seedDeck.length - 1));
      const maxCut = Math.max(minCut, seedDeck.length - 4);
      const validIndex = Math.max(minCut, Math.min(cutIndex, maxCut));

      // Guest cutter sends MP_DECK_CUT to Host and waits for Host's MP_PRIVATE_DEAL_VIEW before proceeding!
      if (isMp && !multiplayerManager.isHost && !overrideCutDeck) {
        if (deckCutState?.isHumanCutter && multiplayerManager.isConnected) {
          multiplayerManager.send({
            type: 'MP_DECK_CUT',
            cutIndex: validIndex,
            cutterSeat: mySeat,
            senderPeerId: multiplayerManager.instanceId
          });
        }
        return;
      }

      // Immediately consume pendingDealContext so double-clicks or duplicate events cannot launch a second parallel cut!
      pendingDealContextRef.current = null;
      setPendingDealContext(null);

      const cutDeck = overrideCutDeck
        ? overrideCutDeck.map(resolveRevealedCard)
        : [...seedDeck.slice(validIndex), ...seedDeck.slice(0, validIndex)];

      // Host broadcasts MP_DECK_CUT and sends private masked deal views to each guest seat (C2)
      if (isMp && multiplayerManager.isConnected && multiplayerManager.isHost) {
        const N = configuredSettings.playerCount;
        const absStartingTurn = (startingTurn + mySeat) % N;
        const absCutterSeat = absStartingTurn;
        multiplayerManager.send({
          type: 'MP_DECK_CUT',
          cutIndex: validIndex,
          cutterSeat: absCutterSeat,
          senderPeerId: multiplayerManager.instanceId
        });

        const dealPreview = dealInitialGame(
          cutDeck,
          configuredSettings.playerCount,
          true,
          absStartingTurn,
          absCutterSeat
        );
        const publicReveals = [
          ...dealPreview.tableCards.filter(c => c.faceUp),
          ...(dealPreview.jacksAwardedToCutter || [])
        ];
        if (publicReveals.length > 0) {
          multiplayerManager.send({
            type: 'MP_CARD_REVEAL',
            cards: publicReveals
          });
        }

        const slots = activeMultiplayerSlotsRef.current || [];
        slots.forEach(slot => {
          if (!slot.isHost && !slot.isAI && slot.peerId) {
            const maskedForGuest = buildMaskedCutDeckForSeat(
              cutDeck,
              slot.seatIndex,
              N,
              absStartingTurn,
              absCutterSeat
            );
            multiplayerManager.sendPrivate(slot.peerId, {
              type: 'MP_PRIVATE_DEAL_VIEW',
              round,
              cutIndex: validIndex,
              cutterSeat: absCutterSeat,
              maskedCutDeck: maskedForGuest
            });
          }
        });
      }

      // Step 1: 3D Splitting animation on the felt (Left: Pile A, Right: Pile B, Center: Open Stage)
      sound.playTripleCut();
      setTableCards([]);
      setDeckCutState(prev =>
        prev
          ? {
              ...prev,
              step: 'splitting',
              cutIndex: validIndex,
              initialPileACount: validIndex,
              pileACount: validIndex,
              pileBCount: seedDeck.length - validIndex,
              activeJackCard: null,
              revealedTopCard: null
            }
          : null
      );

      const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
      const pileOffsetX = isMobile ? 115 : 165;
      const centerX = typeof window !== 'undefined' ? window.innerWidth / 2 : 400;
      const centerY = typeof window !== 'undefined' ? window.innerHeight / 2 : 300;
      const potElCenter = getCenter(tableRefs.current.potEl, centerX, centerY);
      // During deckCutState, potEl is centered horizontally at centerX between Pile A and Pile B
      const potPos = {
        x: centerX,
        y: potElCenter.y
      };
      // After the cut the lower packet is on top, so the pot cards are dealt from it.
      const pileAPos = {
        x: centerX + pileOffsetX,
        y: potElCenter.y
      };

      // Step 2: Dealing pot cards from Pile A into Center Stage (starts after 680ms split animation)
      const timerPot = window.setTimeout(() => {
        setDeckCutState(prev => (prev ? { ...prev, step: 'dealing_pot' } : null));

        const N = configuredSettings.playerCount;
        const absStartingTurn = isMp ? (startingTurn + mySeat) % N : startingTurn;
        const absCutterSeat = isMp ? absStartingTurn : startingTurn;
        const initialDeal = dealInitialGame(
          cutDeck,
          configuredSettings.playerCount,
          true,
          absStartingTurn,
          absCutterSeat
        );
        const orientedHands = orientHandsForPerspective(
          initialDeal.playerHands,
          isMp ? mySeat : 0
        );

        setSeenCards([
          ...initialDeal.tableCards.filter(c => c.faceUp),
          ...orientedHands[0]
        ]);

        // Prepare table card offsets
        const preparedTableCards: Card[] = initialDeal.tableCards.map((rawCard, idx) => ({
          ...rawCard,
          tableOffsetX: (idx - 1.5) * 6,
          tableOffsetY: (idx - 1.5) * 4,
          tableRotation: (idx - 1.5) * 6
        }));

        interface PotStep {
          card: Card;
          faceUp: boolean;
          isJackAward?: boolean;
          delay: number;
        }

        const potSteps: PotStep[] = [];
        const ts = motion.timeScale();
        let currentDelay = Math.round(60 * ts);

        // 1) 3 face-down cards to center pot
        for (let i = 0; i < 3; i++) {
          potSteps.push({
            card: preparedTableCards[i],
            faceUp: false,
            delay: currentDelay
          });
          currentDelay += Math.round(190 * ts);
        }

        // A short beat before the 4th card is turned face up
        currentDelay += Math.round(170 * ts);

        // 2) Awarded Jacks (if any, "Vale Kesene Yarar" — flips open in center, gleams, swoops to cutter, then next card opens!)
        const jacks = initialDeal.jacksAwardedToCutter || [];
        jacks.forEach(jackCard => {
          potSteps.push({
            card: jackCard,
            faceUp: true,
            isJackAward: true,
            delay: currentDelay
          });
          // reveal flight + a moment to read the jack before it swoops to the cutter
          currentDelay += motion.duration('center_reveal') + Math.round(780 * ts);
        });

        // 3) 4th top face-up card to center pot
        potSteps.push({
          card: preparedTableCards[3],
          faceUp: true,
          delay: currentDelay
        });
        // reveal flight + a short pause before the piles merge
        currentDelay += motion.duration('center_reveal') + Math.round(380 * ts);

        // Execute pot deal flights
        potSteps.forEach((pStep, sIdx) => {
          const tFlight = window.setTimeout(() => {
            sound.playCardDeal(pStep.faceUp ? 1.14 : 0.95 + sIdx * 0.04);
            setDeck(prev => (prev.length > 0 ? prev.slice(0, -1) : prev));
            setDeckCutState(prev =>
              prev
                ? {
                    ...prev,
                    step: 'dealing_pot',
                    activeJackCard: null,
                    pileBCount: Math.max(0, prev.pileBCount - 1)
                  }
                : null
            );

            if (pStep.isJackAward) {
              const flyToPotId = `pot-jack-${sIdx}-${Date.now()}`;
              setFlyingCards(prev => [
                ...prev,
                {
                  id: flyToPotId,
                  card: pStep.card,
                  startX: pileAPos.x,
                  startY: pileAPos.y,
                  targetX: potPos.x,
                  targetY: potPos.y,
                  startRotation: -8,
                  targetRotation: 0,
                  startFaceUp: false,
                  endFaceUp: true,
                  duration: motion.duration('center_reveal'),
                  arcHeight: motion.arc('center_reveal', 104, 180),
                  motionType: 'center_reveal',
                  size: 'md',
                  zIndex: 85 + sIdx,
                  onComplete: () => {
                    setFlyingCards(prev => prev.filter(f => f.id !== flyToPotId));
                    sound.playPointCardChime(3);
                    particleEngine.emitBurst(potPos.x, potPos.y, '#fbbf24', 32);

                    const cutterName = playersRef.current[startingTurn]?.name || 'Kesen Oyuncu';
                    showDevToast(
                      `VALE KESENE YARAR! Ortaya açılan Vale (${pStep.card.suit === 'hearts' || pStep.card.suit === 'diamonds' ? 'Kırmızı' : 'Siyah'} J) ${cutterName}'e gidiyor ve yeni kart açılıyor!`
                    );

                    // Place the revealed Jack visibly on top of the center pot for 720ms showcase!
                    const showcaseJackCard: Card = {
                      ...pStep.card,
                      faceUp: true,
                      tableOffsetX: 0,
                      tableOffsetY: -3,
                      tableRotation: 2
                    };
                    setTableCards(prev => [...prev, showcaseJackCard]);
                    setDeckCutState(prev =>
                      prev
                        ? {
                            ...prev,
                            step: 'jack_reveal',
                            activeJackCard: showcaseJackCard
                          }
                        : null
                    );

                    // After 720ms showcase on the center pot, smoothly glide the Jack to the Cutter's Hand!
                    const tJackSwoop = window.setTimeout(() => {
                      setTableCards(prev => prev.filter(c => c.id !== pStep.card.id));
                      sound.playCardDeal();

                      const cutterHandEl = tableRefs.current.handEls[startingTurn];
                      let cutterPos = { x: centerX, y: window.innerHeight - 80 };
                      if (cutterHandEl) {
                        const r = cutterHandEl.getBoundingClientRect();
                        if (r.width > 0 && r.height > 0) {
                          cutterPos = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
                        }
                      } else if (startingTurn === 1 && configuredSettings.playerCount === 2) {
                        cutterPos = { x: centerX, y: 80 };
                      }

                      const targetRot =
                        startingTurn === 0
                          ? 0
                          : startingTurn === 1 && configuredSettings.playerCount === 2
                          ? 180
                          : startingTurn === 1
                          ? 90
                          : startingTurn === 3
                          ? -90
                          : 180;

                      const flyToHandId = `jack-hand-${Date.now()}`;
                      setFlyingCards(prev => [
                        ...prev,
                        {
                          id: flyToHandId,
                          card: pStep.card,
                          startX: potPos.x,
                          startY: potPos.y,
                          targetX: cutterPos.x,
                          targetY: cutterPos.y,
                          startRotation: 2,
                          targetRotation: targetRot,
                          startFaceUp: true,
                          endFaceUp: startingTurn === 0,
                          duration: motion.duration('deal'),
                          arcHeight: motion.arc('deal', 78, 160),
                          motionType: 'deal',
                          size: 'md',
                          zIndex: 95,
                          onComplete: () => {
                            setFlyingCards(prev => prev.filter(f => f.id !== flyToHandId));
                            particleEngine.emitBurst(cutterPos.x, cutterPos.y, '#fbbf24', 16);
                            setPlayers(prev =>
                              prev.map((p, idx) => {
                                if (idx === startingTurn) {
                                  return {
                                    ...p,
                                    hand: [
                                      ...p.hand,
                                      { ...pStep.card, faceUp: startingTurn === 0 }
                                    ]
                                  };
                                }
                                return p;
                              })
                            );
                          }
                        }
                      ]);
                    }, 720);
                    dealTimersRef.current.push(tJackSwoop);
                  }
                }
              ]);
            } else {
              const flyId = `pot-card-${sIdx}-${Date.now()}`;
              const isOpenReveal = pStep.faceUp;
              setFlyingCards(prev => [
                ...prev,
                {
                  id: flyId,
                  card: pStep.card,
                  startX: pileAPos.x,
                  startY: pileAPos.y,
                  targetX: potPos.x + (pStep.card.tableOffsetX ?? 0),
                  targetY: potPos.y + (pStep.card.tableOffsetY ?? 0),
                  startRotation: isOpenReveal ? -8 : 0,
                  targetRotation: pStep.card.tableRotation ?? 0,
                  startFaceUp: false,
                  endFaceUp: pStep.faceUp,
                  duration: isOpenReveal ? motion.duration('center_reveal') : motion.duration('deal'),
                  arcHeight: isOpenReveal
                    ? motion.arc('center_reveal', 96, 160)
                    : motion.arc('deal', 70, 160),
                  motionType: isOpenReveal ? 'center_reveal' : 'deal',
                  size: 'md',
                  zIndex: 75 + sIdx,
                  onComplete: () => {
                    setFlyingCards(prev => prev.filter(f => f.id !== flyId));
                    setTableCards(prev => [...prev, pStep.card]);
                    if (isOpenReveal) {
                      sound.playCardPlay();
                      setDeckCutState(prev =>
                        prev
                          ? {
                              ...prev,
                              activeJackCard: null,
                              revealedTopCard: pStep.card
                            }
                          : null
                      );
                    }
                  }
                }
              ]);
            }
          }, pStep.delay);
          dealTimersRef.current.push(tFlight);
        });

        // Step 3: Merging remaining cut portions back into main deck (Pile B arcs over Center Pot onto Pile A)
        const timerMerge = window.setTimeout(() => {
          sound.playSweepGather();
          setDeckCutState(prev =>
            prev ? { ...prev, step: 'merging', activeJackCard: null } : null
          );

          const timerMergeSlap = window.setTimeout(() => {
            sound.playTripleCut();
          }, 380);
          dealTimersRef.current.push(timerMergeSlap);

          // Step 4: Stowing merged deck to deckEl while Center Pot glides to potEl
          const timerStow = window.setTimeout(() => {
            sound.playCardFan();
            setDeckCutState(prev =>
              prev ? { ...prev, step: 'stowing', revealedTopCard: null } : null
            );

            const timerComplete = window.setTimeout(() => {
              setDeckCutState(null);
              pendingDealContextRef.current = null;
              setPendingDealContext(null);

              runDealChoreography(
                [],
                orientedHands,
                initialDeal.remainingDeck,
                configuredSettings.playerCount,
                startingTurn
              );
            }, 500);
            dealTimersRef.current.push(timerComplete);
          }, 700);
          dealTimersRef.current.push(timerStow);
        }, currentDelay);

        dealTimersRef.current.push(timerMerge);
      }, 680);

      dealTimersRef.current.push(timerPot);
    },
    [pendingDealContext, deckCutState, runDealChoreography, showDevToast, setFlyingCards, resolveRevealedCard]
  );

  // Standard Singleplayer Start
  const handleStartGame = useCallback(
    (configuredSettings: GameSettings) => {
      const randomStyle = SHUFFLE_STYLES[Math.floor(Math.random() * SHUFFLE_STYLES.length)];
      const freshDeck = shuffleDeck(createDeck());

      const is4Player = configuredSettings.playerCount === 4;
      const playersList: MatchIntroPlayer[] = [];
      const introBotNames = getRandomBotNames(3, getLanguage());

      if (is4Player) {
        playersList.push({
          name: userProfile.name,
          avatar: userProfile.avatarId || '🦁',
          avatarId: userProfile.avatarId,
          customAvatarUrl: userProfile.customAvatarDataUrl,
          isMe: true,
          team: 0
        });
        playersList.push({
          name: introBotNames[1] || 'Leo',
          avatar: '🤖',
          avatarId: 'wolf',
          isMe: false,
          team: 0
        });
        playersList.push({
          name: introBotNames[0] || 'Alex',
          avatar: '🤖',
          avatarId: 'lion',
          isMe: false,
          team: 1
        });
        playersList.push({
          name: introBotNames[2] || 'Max',
          avatar: '🤖',
          avatarId: 'eagle',
          isMe: false,
          team: 1
        });
      } else {
        playersList.push({
          name: userProfile.name,
          avatar: userProfile.avatarId || '🦁',
          avatarId: userProfile.avatarId,
          customAvatarUrl: userProfile.customAvatarDataUrl,
          isMe: true,
          team: 0
        });
        playersList.push({
          name: introBotNames[0] || 'Alex',
          avatar: '🤖',
          avatarId: 'wolf',
          isMe: false,
          team: 1
        });
      }

      runWithIntro(
        {
          players: playersList,
          label: 'Tek Kişilik Maç',
          gameType: 'pisti'
        },
        () => {
          startMatchWithDeck(configuredSettings, freshDeck, randomStyle);
        }
      );
    },
    [startMatchWithDeck, userProfile, runWithIntro]
  );

  // Quick Start from MainMenu Cards
  const handleQuickStartFromMenu = useCallback(
    (quickConfig: GameSetupConfig) => {
      const merged: GameSettings = {
        ...settings,
        playerCount: quickConfig.playerCount,
        targetScore: quickConfig.targetScore,
        fiveRuleEnabled: quickConfig.fiveRuleEnabled,
        aiDifficulty: quickConfig.botDifficulty
      };
      handleStartGame(merged);
    },
    [settings, handleStartGame]
  );

  // Start Next Round (Supports both Singleplayer and Synchronized Multiplayer)
  const startNextRoundWithDeck = useCallback(
    (
      seedDeck: Card[],
      chosenShuffle: ShuffleStyle,
      nextStartingTurn: number,
      isRematch: boolean = false
    ) => {
      clearScheduledTimers();
      sound.playClick();
      setRoundScores(null);
      setReadySeatsForNextRound(new Set());
      setOnTableCount({
        isActive: false,
        userCountedIndex: 0,
        oppCountedIndex: 0,
        userTotal: 0,
        oppTotal: 0,
        userPointCards: [],
        oppPointCards: [],
        userCardPoints: 0,
        oppCardPoints: 0,
        userPistiPoints: 0,
        oppPistiPoints: 0,
        userMajority: false,
        oppMajority: false,
        isDone: false,
        isFast: false
      });
      authoritativeRoundScoreRef.current = null;
      revealedCardsCatalogRef.current.clear();
      pendingRemotePlaysRef.current = [];
      lastLocalPlayedCardIdRef.current = '';
      if (isRematch) {
        matchStatsRecordedRef.current = false;
        setRound(1);
      } else {
        setRound(r => r + 1);
      }
      setCurrentTurn(nextStartingTurn);
      setLastCollectorIndex(null);
      setActiveSlam(null);
      setRecentCapture(null);
      setTurnTimeRemaining(15);
      setShuffleStyle(chosenShuffle);

      setDeck(seedDeck);
      setTableCards([]);
      setFlyingCards([]);
      setHiddenCardIds(new Set());

      setPlayers(prev =>
        prev.map(p => ({
          ...p,
          hand: [],
          pistiPairs: [],
          pistiCount: 0,
          doublePistiCount: 0,
          bonusPoints: 0,
          collectedCards: []
        }))
      );

      setIsShuffling(true);
      setIsActionLocked(true);
      if (chosenShuffle === 'table_wash') {
        sound.playWashScramble();
      } else if (chosenShuffle === 'triple_cut') {
        sound.playTripleCut();
      } else {
        sound.playRiffleShuffle();
      }

      const currentSettings = settingsRef.current;
      const isMp = isMultiplayerGameRef.current;

      const shuffleDuration = getShuffleDuration(chosenShuffle);
      const t = window.setTimeout(() => {
        setIsShuffling(false);
        const ctx: PendingDealContext = {
          seedDeck,
          configuredSettings: currentSettings,
          isMp: Boolean(isMp),
          mySeat: isMp ? myMultiplayerSeatRef.current : 0,
          startingTurn: nextStartingTurn
        };
        pendingDealContextRef.current = ctx;
        setPendingDealContext(ctx);

        const isHuman = isMp ? (nextStartingTurn === 0 && !isSpectatorRef?.current) : (nextStartingTurn === 0);
        const cutterSeatIdx = nextStartingTurn;
        const cName = playersRef.current[cutterSeatIdx]?.name || 'Oyuncu';
        sound.playWashScramble();

        setDeckCutState({
          isActive: true,
          cutterSeat: cutterSeatIdx,
          cutterName: cName,
          isHumanCutter: isHuman,
          step: 'waiting_cut',
          cutIndex: 26,
          pileACount: 26,
          pileBCount: 26,
          revealedJackCards: []
        });

        const N = currentSettings.playerCount;
        const mySeatNow = isMp ? myMultiplayerSeatRef.current : 0;
        const absCutterSeat = isMp ? (cutterSeatIdx + mySeatNow) % N : cutterSeatIdx;
        const cutterSlot = activeMultiplayerSlotsRef.current?.find(s => s.seatIndex === absCutterSeat);
        const isAiSlot = isMp ? Boolean(cutterSlot?.isAI) : !isHuman;
        const shouldAutoCut = (!isMp && !isHuman) || (isMp && multiplayerManager.isHost && isAiSlot);
        if (shouldAutoCut) {
          const botTimer = window.setTimeout(() => {
            const botCut = Math.floor(16 + Math.random() * 20);
            handleCutDeckAndProceed(botCut);
          }, 1350);
          dealTimersRef.current.push(botTimer);
        } else if (isMp && multiplayerManager.isHost && !isHuman) {
          // Safety fallback: if remote human cutter doesn't cut within 10s, Host auto-cuts to prevent freeze
          const safetyCutTimer = window.setTimeout(() => {
            if (pendingDealContextRef.current) {
              const fallbackCut = Math.floor(18 + Math.random() * 18);
              handleCutDeckAndProceed(fallbackCut);
            }
          }, 10000);
          dealTimersRef.current.push(safetyCutTimer);
        } else if (isMp && multiplayerManager.isHost && isHuman) {
          // Safety fallback: if Host themselves is the cutter and is AFK/backgrounded for 12s, auto-cut
          const hostAfkCutTimer = window.setTimeout(() => {
            if (pendingDealContextRef.current) {
              const fallbackCut = Math.floor(18 + Math.random() * 18);
              handleCutDeckAndProceed(fallbackCut);
            }
          }, 12000);
          dealTimersRef.current.push(hostAfkCutTimer);
        }
      }, shuffleDuration);
      dealTimersRef.current.push(t);
    },
    [
      clearScheduledTimers,
      handleCutDeckAndProceed,
      setReadySeatsForNextRound,
      settingsRef,
      isMultiplayerGameRef,
      myMultiplayerSeatRef,
      activeMultiplayerSlotsRef,
      setFlyingCards,
      setHiddenCardIds,
      setRecentCapture
    ]
  );

  const handleNextRound = useCallback(() => {
    setReadySeatsForNextRound(new Set());
    setRoundScores(null);
    const N = players.length;
    const nextDealer = (dealerIndex + 1) % N;
    setDealerIndex(nextDealer);
    const hostTurn = (nextDealer + 1) % N;

    const randomStyle = SHUFFLE_STYLES[Math.floor(Math.random() * SHUFFLE_STYLES.length)];
    const freshDeck = assignOpaqueDeckIds(shuffleDeck(createDeck()));

    if (isMultiplayerGame && multiplayerManager.isConnected) {
      const nextDealerAbs = (nextDealer + myMultiplayerSeatRef.current) % N;
      const startingTurnSeat = (nextDealerAbs + 1) % N;
      const publicMaskedDeck = freshDeck.map(c => createMaskedCard(c.id));
      multiplayerManager.send({
        type: 'MP_NEXT_ROUND',
        seedDeck: publicMaskedDeck,
        shuffleStyle: randomStyle,
        round: round + 1,
        startingTurnSeat
      });
      startNextRoundWithDeck(freshDeck, randomStyle, hostTurn);
    } else {
      startNextRoundWithDeck(freshDeck, randomStyle, hostTurn);
    }
  }, [
    dealerIndex,
    players.length,
    round,
    isMultiplayerGame,
    myMultiplayerSeatRef,
    startNextRoundWithDeck,
    setReadySeatsForNextRound
  ]);

  /**
   * Play a card from Human, Bot, or Remote Multiplayer Opponent with zero-teleportation flight
   */
  const handlePlayCardWithAnimation = useCallback(
    (
      playerIndex: number,
      card: Card,
      sourceRect?: DOMRect,
      initialTilt: number = 0,
      isRemoteMultiplayerMove: boolean = false
    ) => {
      // Guard against click spam while dealing, shuffling, busy, already action-locked, out-of-turn, spectator, or card not in hand
      if (!isRemoteMultiplayerMove && (isSpectatorRef?.current || lastLocalPlayedCardIdRef.current === card.id)) {
        return;
      }
      if (isRemoteMultiplayerMove) {
        if (
          isBusyRef.current ||
          isDealingAnimationRef.current ||
          isShufflingRef.current ||
          isActionLockedRef.current ||
          deckCutStateRef.current?.isActive
        ) {
          if (!pendingRemotePlaysRef.current.some(item => item.cardId === card.id)) {
            pendingRemotePlaysRef.current.push({
              playerIndex,
              cardId: card.id,
              revealedCard: card
            });
          }
          return;
        }
        if (currentTurnRef.current !== playerIndex) {
          currentTurnRef.current = playerIndex;
          setCurrentTurn(playerIndex);
        }
        if (!playersRef.current[playerIndex]?.hand.some(c => c.id === card.id)) {
          return;
        }
      } else if (
        isBusyRef.current ||
        isDealingAnimationRef.current ||
        isShufflingRef.current ||
        isActionLockedRef.current ||
        currentTurnRef.current !== playerIndex ||
        !playersRef.current[playerIndex]?.hand.some(c => c.id === card.id)
      ) {
        return;
      } else {
        lastLocalPlayedCardIdRef.current = card.id;
      }
      isActionLockedRef.current = true;
      isBusyRef.current = true;
      setIsActionLocked(true);

      const centerX = window.innerWidth / 2;
      const centerY = window.innerHeight / 2;
      const isHuman = playerIndex === 0;

      // Deterministic offset based on card ID
      const hashNum = card.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const tableOffsetX = (hashNum % 15) - 7;
      const tableOffsetY = ((hashNum * 3) % 13) - 6;
      const tableRotation = ((hashNum * 7) % 19) - 9;

      // Broadcast move if local player in Multiplayer OR if host simulating bot/timeout in Multiplayer
      const N = settingsRef.current.playerCount;
      const absSeat = (playerIndex + myMultiplayerSeatRef.current) % N;
      const targetPlayerObj = playersRef.current[playerIndex];
      const shouldBroadcast =
        !isRemoteMultiplayerMove &&
        multiplayerManager.isConnected &&
        isMultiplayerGameRef.current &&
        ((isHuman && !isSpectatorRef?.current) || isMultiplayerHostRef.current);

      if (shouldBroadcast) {
        multiplayerManager.send({
          type: 'MP_CARD_PLAYED',
          cardId: card.id,
          card: { ...card, faceUp: true },
          seatIndex: absSeat,
          tableOffsetX,
          tableOffsetY,
          tableRotation,
          senderPeerId: multiplayerManager.instanceId
        });
      }

      const totalPlayers = settingsRef.current.playerCount;
      const cardIdx = targetPlayerObj ? targetPlayerObj.hand.findIndex(c => c.id === card.id) : 0;
      const safeCardIdx = cardIdx >= 0 ? cardIdx : 1;
      const fallbackTarget = getHandCardFallbackTarget(playerIndex, safeCardIdx, totalPlayers);

      let startX = fallbackTarget.x;
      let startY = fallbackTarget.y;
      const startRot = initialTilt !== 0 ? initialTilt : fallbackTarget.rotation;
      const isSideSeat = totalPlayers === 4 && (playerIndex === 1 || playerIndex === 3 || playerIndex === 2);
      const startScale = isSideSeat ? 0.78 : 1;

      if (sourceRect && sourceRect.width > 0 && sourceRect.height > 0) {
        startX = sourceRect.left + sourceRect.width / 2;
        startY = sourceRect.top + sourceRect.height / 2;
      } else {
        const cardDom = cardDomElements.get(card.id) || (document.querySelector(
          `[data-card-id="${card.id}"]`
        ) as HTMLElement | null);
        if (cardDom) {
          const r = cardDom.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            startX = r.left + r.width / 2;
            startY = r.top + r.height / 2;
          }
        }
      }

      const potPos = getCenter(tableRefs.current.potEl, centerX + 40, centerY);

      const placedCard: Card = {
        ...card,
        faceUp: true,
        tableOffsetX,
        tableOffsetY,
        tableRotation
      };

      const flyId = `play-${card.id}-${Date.now()}`;

      setHiddenCardIds(prev => new Set(prev).add(card.id));

      const currentTablePile = tableCardsRef.current;
      const isPistiImpending =
        currentTablePile.length === 1 &&
        currentTablePile[0].faceUp &&
        card.value === currentTablePile[0].value;
      const isFiveSlamImpending =
        settingsRef.current.fiveRuleEnabled &&
        currentTablePile.length === 1 &&
        card.value === 5 &&
        currentTablePile[0].value === 5;
      const isSlamStrike = isPistiImpending || isFiveSlamImpending;

      const flyData: FlyingCardData = {
        id: flyId,
        card: placedCard,
        startX,
        startY,
        targetX: potPos.x + tableOffsetX,
        targetY: potPos.y + tableOffsetY,
        startRotation: startRot,
        targetRotation: tableRotation,
        startFaceUp: isHuman,
        endFaceUp: true,
        startScale,
        targetScale: 1,
        duration: isSlamStrike
          ? motion.duration('pisti_slam')
          : motion.duration('play'),
        arcHeight: isSlamStrike
          ? motion.arc('pisti_slam', 150, 160)
          : motion.arc('play', 104, 160),
        motionType: isSlamStrike ? 'pisti_slam' : 'play',
        size: 'md',
        zIndex: isSlamStrike ? 95 : 85,
        onComplete: () => {
          setPlayers(prev =>
            prev.map((p, idx) =>
              idx === playerIndex
                ? { ...p, hand: p.hand.filter(c => c.id !== card.id) }
                : p
            )
          );
          setHiddenCardIds(prev => {
            const next = new Set(prev);
            next.delete(card.id);
            return next;
          });

          const currentTable = tableCardsRef.current;
          const currentPlayers = playersRef.current;
          const actingPlayer = currentPlayers[playerIndex];

          sound.playCardPlay();
          particleEngine.triggerCardPlace(
            potPos.x + tableOffsetX,
            potPos.y + tableOffsetY
          );

          const updatedPile = [...currentTable, placedCard];

          setFlyingCards(prev => prev.filter(f => f.id !== flyId));
          setTableCards(updatedPile);
          setSeenCards(prev => [...prev, placedCard]);

          const outcome = resolvePlayOutcome(
            currentTable,
            placedCard,
            settingsRef.current.fiveRuleEnabled
          );
          const { evaluation } = outcome;
          const burstAt = { x: potPos.x, y: potPos.y };

          // Special Case: 5'e Basmalı Instant Win!
          if (outcome.kind === 'five_slam') {
            runPlayEffects(outcome, burstAt, triggerShake);
            setActiveSlam(buildSlamEvent(outcome, placedCard, actingPlayer));

            const winTimer = window.setTimeout(() => {
              const latestPlayers = playersRef.current;
              const uBreakdown = calculateRoundBreakdown(latestPlayers[0], true);
              const oBreakdown = calculateRoundBreakdown(latestPlayers[1], false);
              const isUserWin =
                playerIndex === 0 || (latestPlayers.length === 4 && playerIndex === 2);
              const oppName = latestPlayers[1]?.name || 'Rakip';

              if (
                isMultiplayerGameRef.current &&
                isMultiplayerHostRef.current &&
                multiplayerManager.isConnected
              ) {
                const hostTeam = myMultiplayerSeatRef.current % 2;
                const uScore = isUserWin ? Math.max(settingsRef.current.targetScore, 50) : (latestPlayers[0]?.score || 0);
                const oScore = isUserWin ? (latestPlayers[1]?.score || 0) : Math.max(settingsRef.current.targetScore, 50);
                multiplayerManager.send({
                  type: 'MP_ROUND_SCORE_SYNC',
                  team0Score: hostTeam === 0 ? uScore : oScore,
                  team1Score: hostTeam === 0 ? oScore : uScore,
                  round: roundRef.current,
                  senderPeerId: multiplayerManager.instanceId
                });
              }

              if (!isSpectatorRef?.current && !matchStatsRecordedRef.current) {
                matchStatsRecordedRef.current = true;
                recordMatchStats(
                  isUserWin,
                  isUserWin ? 50 : 0,
                  isUserWin ? 1 : 0,
                  0,
                  false,
                  oppName,
                  isUserWin ? 0 : 50
                );
                setUserProfile(getUserProfile());
                friendNetwork.announcePresence();
              }
              setRoundScores({
                user: uBreakdown,
                opp: oBreakdown,
                winner: actingPlayer,
                isGameOver: true
              });
              isActionLockedRef.current = false;
              setIsActionLocked(false);
            }, 1600);
            dealTimersRef.current.push(winTimer);
            return;
          }

          // Case A: Card does NOT sweep
          if (!evaluation.isSweep) {
            const nextTurn = nextTurnIndex(currentTurnRef.current, currentPlayers.length);
            currentTurnRef.current = nextTurn;
            setCurrentTurn(nextTurn);
            setTurnTimeRemaining(15);
            isActionLockedRef.current = false;
            setIsActionLocked(false);
            return;
          }

          // Case B: Sweep (Pişti, Double Pişti, Jack, Match)
          setLastCollectorIndex(playerIndex);

          // Host reveals any captured face-down cards so guests can accurately count points at round end (C2)
          if (
            isMultiplayerGameRef.current &&
            isMultiplayerHostRef.current &&
            multiplayerManager.isConnected
          ) {
            const newlyCapturedFaceDown = currentTable.filter(c => !c.faceUp);
            if (newlyCapturedFaceDown.length > 0) {
              multiplayerManager.send({
                type: 'MP_CARD_REVEAL',
                cards: newlyCapturedFaceDown.map(c => ({ ...c, faceUp: true }))
              });
            }
          }

          setSeenCards(prev => {
            const existingIds = new Set(prev.map(c => c.id));
            const newlyRevealed = evaluation.capturedCards.filter(
              c => !existingIds.has(c.id)
            );
            return [...prev, ...newlyRevealed];
          });

          runPlayEffects(outcome, burstAt, triggerShake);
          const slam = buildSlamEvent(outcome, placedCard, actingPlayer);
          if (slam) setActiveSlam(slam);

          // Contextual AI speech & emote reactions
          const reaction = onBotReaction ? pickReaction(outcome, placedCard, actingPlayer.isAI) : null;
          if (onBotReaction && reaction) {
            const curLang = getLanguage();
            if (reaction.speaker === 'actor') {
              const r = getBotContextualReaction(reaction.trigger, actingPlayer.personality, curLang);
              onBotReaction(playerIndex, r.emoji, r.text);
            } else {
              const oppBotIdx = currentPlayers.findIndex((p, i) => i !== playerIndex && p.isAI);
              if (oppBotIdx !== -1) {
                const oppBot = currentPlayers[oppBotIdx];
                const r = getBotContextualReaction(reaction.trigger, oppBot.personality, curLang);
                const botReactTimer = window.setTimeout(() => onBotReaction(oppBotIdx, r.emoji, r.text), 500);
                dealTimersRef.current.push(botReactTimer);
              }
            }
          }

          const sweepTimer = window.setTimeout(() => {
            animateSweepToCollector(
              updatedPile,
              playerIndex,
              outcome.isPistiLike,
              outcome.captureLabel,
              () => {
                // Re-resolve captured pile against revealedCardsCatalogRef so MP_CARD_REVEAL packets
                // arriving mid-sweep never get overwritten by a stale masked closure!
                const freshPile = updatedPile.map(c => {
                  const rev = revealedCardsCatalogRef.current.get(c.id);
                  return rev ? { ...c, ...rev, id: c.id, faceUp: true } : { ...c, faceUp: true };
                });
                const freshPlaced = freshPile[freshPile.length - 1] || placedCard;
                const freshOutcome = resolvePlayOutcome(
                  freshPile.slice(0, -1),
                  freshPlaced,
                  settingsRef.current.fiveRuleEnabled
                );
                setPlayers(prev =>
                  prev.map((p, idx) =>
                    idx === playerIndex
                      ? applySweepToPlayer(p, freshPile, freshPlaced, freshOutcome)
                      : p
                  )
                );

                const nextTurn = nextTurnIndex(currentTurnRef.current, playersRef.current.length);
                currentTurnRef.current = nextTurn;
                setCurrentTurn(nextTurn);
                setTurnTimeRemaining(15);
                isActionLockedRef.current = false;
                setIsActionLocked(false);
              }
            );
          }, 340);
          dealTimersRef.current.push(sweepTimer);
        }
      };

      setFlyingCards(prev => [...prev, flyData]);
    },
    [triggerShake, animateSweepToCollector, settingsRef, myMultiplayerSeatRef, isMultiplayerGameRef, isMultiplayerHostRef, setHiddenCardIds, setFlyingCards, isSpectatorRef, onBotReaction, setUserProfile]
  );

  /**
   * Queues incoming MP_CARD_PLAYED moves while local flight/sweep/deal animations are running
   * and executes them in exact FIFO order as soon as the table settles (zero dropped remote moves).
   */
  const executeOrQueueRemotePlay = useCallback(
    (playerIndex: number, cardId: string, revealedCard?: Card) => {
      if (revealedCard && revealedCard.symbol !== '?') {
        revealedCardsCatalogRef.current.set(cardId, { ...revealedCard, id: cardId, faceUp: true });
      }

      const allHandsEmpty = playersRef.current.every(p => p.hand.length === 0);
      const waitingForDeal =
        Boolean(deckCutStateRef.current?.isActive) ||
        (allHandsEmpty && deckRef.current.length > 0);
      const busyNow =
        isBusyRef.current ||
        isDealingAnimationRef.current ||
        isShufflingRef.current ||
        isActionLockedRef.current ||
        waitingForDeal;

      if (busyNow) {
        if (!pendingRemotePlaysRef.current.some(item => item.cardId === cardId)) {
          pendingRemotePlaysRef.current.push({ playerIndex, cardId, revealedCard });
        }
        return;
      }

      const targetPlayer = playersRef.current[playerIndex];
      const foundCard = targetPlayer?.hand.find(c => c.id === cardId);
      if (!foundCard) {
        logger.warn(
          `Card desync: player localIdx ${playerIndex} played ${cardId} while idle, requesting resync.`
        );
        if (!multiplayerManager.isHost && multiplayerManager.isConnected) {
          multiplayerManager.send({
            type: 'REQUEST_RESYNC',
            seatIndex: myMultiplayerSeatRef.current,
            senderPeerId: multiplayerManager.instanceId
          });
        }
        return;
      }

      if (
        multiplayerManager.isHost &&
        revealedCard &&
        (foundCard.suit !== revealedCard.suit || foundCard.value !== revealedCard.value)
      ) {
        logger.warn(
          `[Anti-Cheat] Card face mismatch on localIdx ${playerIndex}: claimed ${revealedCard.suit}-${revealedCard.value} vs authoritative ${foundCard.suit}-${foundCard.value}.`
        );
      }

      const resolvedCard: Card =
        !multiplayerManager.isHost && revealedCard
          ? { ...foundCard, ...revealedCard, id: foundCard.id, faceUp: true }
          : foundCard;

      if (!multiplayerManager.isHost && revealedCard) {
        const nextPlayers = playersRef.current.map((p, idx) =>
          idx === playerIndex
            ? { ...p, hand: p.hand.map(c => (c.id === foundCard.id ? resolvedCard : c)) }
            : p
        );
        playersRef.current = nextPlayers;
        setPlayers(nextPlayers);
      }

      currentTurnRef.current = playerIndex;
      setCurrentTurn(playerIndex);
      handlePlayCardWithAnimation(playerIndex, resolvedCard, undefined, 0, true);
    },
    [handlePlayCardWithAnimation, myMultiplayerSeatRef, playersRef]
  );

  const startOnTableCounting = useCallback(
    (rawFinalPlayersState: Player[]) => {
      const finalPlayersState = rawFinalPlayersState.map(p => ({
        ...p,
        collectedCards: p.collectedCards.map(resolveRevealedCard),
        pistiPairs: p.pistiPairs.map(pair => ({
          ...pair,
          bottomCard: resolveRevealedCard(pair.bottomCard),
          topCard: resolveRevealedCard(pair.topCard)
        }))
      }));

      const {
        userSide: userSideAggregate,
        oppSide: oppSideAggregate,
        userCards,
        oppCards,
        userHasMajority,
        oppHasMajority,
        userBreakdown: uBreakdown,
        oppBreakdown: oBreakdown,
        newUserScore: computedUserScore,
        newOppScore: computedOppScore,
        gameOver: computedGameOver,
        userPistiPoints: uPistiPts,
        oppPistiPoints: oPistiPts
      } = scoreRound(finalPlayersState, settingsRef.current.targetScore);

      let newUserScore = computedUserScore;
      let newOppScore = computedOppScore;
      let gameOver = computedGameOver;

      // Host broadcasts authoritative round scores so all guests stay 100% synced (no 1-2 pt drift)
      if (isMultiplayerGameRef.current && isMultiplayerHostRef.current && multiplayerManager.isConnected) {
        const hostTeam = myMultiplayerSeatRef.current % 2;
        multiplayerManager.send({
          type: 'MP_ROUND_SCORE_SYNC',
          team0Score: hostTeam === 0 ? newUserScore : newOppScore,
          team1Score: hostTeam === 0 ? newOppScore : newUserScore,
          round: roundRef.current,
          senderPeerId: multiplayerManager.instanceId
        });
      } else if (isMultiplayerGameRef.current && !isMultiplayerHostRef.current) {
        // If Host's MP_ROUND_SCORE_SYNC arrived before Guest's counting ceremony began, enforce it!
        const authSync = authoritativeRoundScoreRef.current;
        if (authSync && authSync.round === roundRef.current) {
          const myTeam = myMultiplayerSeatRef.current % 2;
          newUserScore = myTeam === 0 ? authSync.team0Score : authSync.team1Score;
          newOppScore = myTeam === 0 ? authSync.team1Score : authSync.team0Score;
          const target = settingsRef.current.targetScore;
          const isSingleRound = target <= 25 || target === 1;
          gameOver =
            isSingleRound ||
            ((newUserScore >= target || newOppScore >= target) && newUserScore !== newOppScore);
        }
      }

      let matchWinner: Player | null = null;
      if (gameOver) {
        matchWinner = newUserScore > newOppScore ? userSideAggregate : oppSideAggregate;
        const isUserWin = newUserScore > newOppScore;
        const oppName = oppSideAggregate.name || 'Rakip';
        if (!isSpectatorRef?.current && !matchStatsRecordedRef.current) {
          matchStatsRecordedRef.current = true;
          const xpRes = recordMatchStats(
            isUserWin,
            newUserScore,
            userSideAggregate.pistiCount,
            userSideAggregate.doublePistiCount,
            false,
            oppName,
            newOppScore
          );
          setUserProfile(getUserProfile());
          friendNetwork.announcePresence();
          checkAndUnlockAchievements(getUserProfile(), {
            score: newUserScore,
            justPisti: userSideAggregate.pistiCount > 0,
            justDoublePisti: userSideAggregate.doublePistiCount > 0,
          });
          if (xpRes.leveledUp) {
            showDevToast(`SEVİYE ATLADIN! Yeni Seviye: Level ${xpRes.newLevel} (+${xpRes.xpEarned} XP)`);
          }
        }
      }

      setRoundScores({
        user: uBreakdown,
        opp: oBreakdown,
        winner: matchWinner,
        isGameOver: gameOver
      });

      setPlayers(prev =>
        prev.map((p, idx) => {
          if (idx === 0 || idx === 2) {
            return {
              ...p,
              score: newUserScore,
              collectedCards: finalPlayersState[idx].collectedCards,
              pistiPairs: finalPlayersState[idx].pistiPairs
            };
          }
          return {
            ...p,
            score: newOppScore,
            collectedCards: finalPlayersState[idx].collectedCards,
            pistiPairs: finalPlayersState[idx].pistiPairs
          };
        })
      );

      setCountingUserCards([...userCards]);
      setCountingOppCards([...oppCards]);

      setOnTableCount({
        isActive: true,
        userCountedIndex: 0,
        oppCountedIndex: 0,
        userTotal: userCards.length,
        oppTotal: oppCards.length,
        userCurrentCard: userCards[0],
        oppCurrentCard: oppCards[0],
        userPointCards: [],
        oppPointCards: [],
        userCardPoints: 0,
        oppCardPoints: 0,
        userPistiPoints: uPistiPts,
        oppPistiPoints: oPistiPts,
        userMajority: userHasMajority,
        oppMajority: oppHasMajority,
        isDone: false,
        isFast: false
      });

      if (countTimerRef.current) {
        window.clearInterval(countTimerRef.current);
        countTimerRef.current = null;
      }
    },
    [settingsRef, setUserProfile, showDevToast, resolveRevealedCard, isMultiplayerGameRef, isMultiplayerHostRef, myMultiplayerSeatRef, isSpectatorRef]
  );

  const handleUpdateCountingProgress = useCallback(
    (userCountedIndex: number, oppCountedIndex: number) => {
      setOnTableCount(prev => {
        if (
          prev.userCountedIndex === userCountedIndex &&
          prev.oppCountedIndex === oppCountedIndex
        ) {
          return prev;
        }
        return {
          ...prev,
          userCountedIndex,
          oppCountedIndex
        };
      });
    },
    []
  );

  const handleSkipCounting = useCallback(() => {
    if (countTimerRef.current) {
      window.clearInterval(countTimerRef.current);
      countTimerRef.current = null;
    }
    setOnTableCount(prev => ({
      ...prev,
      userCountedIndex: prev.userTotal,
      oppCountedIndex: prev.oppTotal,
      userCardPoints: roundScores?.user.specialCardPoints ?? prev.userCardPoints,
      oppCardPoints: roundScores?.opp.specialCardPoints ?? prev.oppCardPoints,
      isDone: true
    }));
  }, [roundScores]);

  const handleToggleFastCounting = useCallback(() => {
    handleSkipCounting();
  }, [handleSkipCounting]);

  const handleFinishCounting = useCallback(() => {
    if (countTimerRef.current) {
      window.clearInterval(countTimerRef.current);
      countTimerRef.current = null;
    }
    setOnTableCount(prev => ({
      ...prev,
      userCountedIndex: prev.userTotal,
      oppCountedIndex: prev.oppTotal,
      isActive: false,
      isDone: true
    }));
  }, []);

  // Turn Countdown Timer: ONLY active in Multiplayer mode!
  const turnTimeRef = useRef<number>(15);
  turnTimeRef.current = turnTimeRemaining;

  useEffect(() => {
    if (
      !isMultiplayerGame ||
      screen !== 'game' ||
      isDealingAnimation ||
      isShuffling ||
      isActionLocked ||
      deckCutState?.isActive ||
      onTableCount.isActive ||
      onTableCount.isDone ||
      roundScores?.isGameOver
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      const nextVal = turnTimeRef.current - 1;
      if (nextVal <= 0) {
        turnTimeRef.current = 15;
        setTurnTimeRemaining(15);
        if (currentTurnRef.current === 0 && !isSpectatorRef?.current) {
          const userPlayer = playersRef.current[0];
          if (userPlayer && userPlayer.hand.length > 0) {
            const randomCard =
              userPlayer.hand[Math.floor(Math.random() * userPlayer.hand.length)];
            handlePlayCardWithAnimation(0, randomCard);
          }
        } else if (multiplayerManager.isHost && currentTurnRef.current !== 0) {
          // Host authoritative timeout fallback if a remote guest's tab is backgrounded/frozen
          const stalledIdx = currentTurnRef.current;
          const fallbackTimer = window.setTimeout(() => {
            if (
              currentTurnRef.current === stalledIdx &&
              !isBusyRef.current &&
              !isDealingAnimationRef.current &&
              !isShufflingRef.current
            ) {
              const stalledPlayer = playersRef.current[stalledIdx];
              if (stalledPlayer && stalledPlayer.hand.length > 0) {
                const fallbackCard = stalledPlayer.hand[0];
                handlePlayCardWithAnimation(stalledIdx, fallbackCard);
              }
            }
          }, 2200);
          dealTimersRef.current.push(fallbackTimer);
        }
      } else {
        turnTimeRef.current = nextVal;
        setTurnTimeRemaining(nextVal);
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [
    isMultiplayerGame,
    screen,
    isDealingAnimation,
    isShuffling,
    isActionLocked,
    deckCutState?.isActive,
    onTableCount.isActive,
    onTableCount.isDone,
    roundScores?.isGameOver,
    currentTurn,
    handlePlayCardWithAnimation
  ]);

  // Deal Next 4 Cards or Conclude Round when all hands are empty
  useEffect(() => {
    if (
      screen !== 'game' ||
      isDealingAnimation ||
      isShuffling ||
      isActionLocked ||
      deckCutState?.isActive ||
      flyingCards.length > 0 ||
      onTableCount.isActive ||
      onTableCount.isDone ||
      roundScores?.isGameOver
    ) {
      return;
    }

    const allHandsEmpty = players.every(p => p.hand.length === 0);
    if (!allHandsEmpty) return;

    if (deck.length > 0) {
      const timer = window.setTimeout(() => {
        const { hands: absoluteHands, remainingDeck: currentDeck } = dealNextHands(
          deck,
          settings.playerCount
        );

        const orientedHands = orientHandsForPerspective(
          absoluteHands,
          isMultiplayerGame ? myMultiplayerSeatRef.current : 0
        );
        setSeenCards(prev => [...prev, ...orientedHands[0]]);

        runDealChoreography(
          [],
          orientedHands,
          currentDeck,
          settings.playerCount,
          currentTurnRef.current,
          true
        );
      }, 280);
      return () => window.clearTimeout(timer);
    }

    const timer = window.setTimeout(() => {
      if (tableCards.length > 0 && lastCollectorIndex !== null) {
        setIsActionLocked(true);
        const leftover = tableCards.map(c => ({ ...c, faceUp: true }));
        if (
          isMultiplayerGameRef.current &&
          isMultiplayerHostRef.current &&
          multiplayerManager.isConnected
        ) {
          multiplayerManager.send({
            type: 'MP_CARD_REVEAL',
            cards: leftover
          });
        }
        animateSweepToCollector(
          leftover,
          lastCollectorIndex,
          false,
          `SON EL (+${leftover.length} KART)`,
          () => {
            const finalizeLeftover = () => {
              const resolvedLeftover = leftover.map(c => {
                const rev = revealedCardsCatalogRef.current.get(c.id);
                return rev ? { ...c, ...rev, id: c.id, faceUp: true } : { ...c, faceUp: true };
              });
              const updatedPlayers = awardLeftoverToCollector(
                playersRef.current,
                lastCollectorIndex,
                resolvedLeftover
              );
              isActionLockedRef.current = false;
              setIsActionLocked(false);
              startOnTableCounting(updatedPlayers);
            };

            const stillHasMasked =
              isMultiplayerGameRef.current &&
              !isMultiplayerHostRef.current &&
              leftover.some(c => c.symbol === '?' && !revealedCardsCatalogRef.current.has(c.id));

            if (stillHasMasked) {
              const waitRevealTimer = window.setTimeout(finalizeLeftover, 180);
              dealTimersRef.current.push(waitRevealTimer);
            } else {
              finalizeLeftover();
            }
          }
        );
      } else {
        startOnTableCounting(playersRef.current);
      }
    }, 380);

    return () => window.clearTimeout(timer);
  }, [
    players,
    deck,
    screen,
    tableCards,
    lastCollectorIndex,
    dealerIndex,
    settings.playerCount,
    isMultiplayerGame,
    isDealingAnimation,
    isShuffling,
    isActionLocked,
    deckCutState?.isActive,
    flyingCards.length,
    onTableCount.isActive,
    onTableCount.isDone,
    roundScores?.isGameOver,
    myMultiplayerSeatRef,
    runDealChoreography,
    animateSweepToCollector,
    startOnTableCounting
  ]);

  // AI Turn Automator
  useEffect(() => {
    if (
      screen !== 'game' ||
      currentTurn === 0 ||
      isDealingAnimation ||
      isShuffling ||
      isActionLocked ||
      deckCutState?.isActive ||
      flyingCards.length > 0 ||
      onTableCount.isActive ||
      onTableCount.isDone ||
      roundScores?.isGameOver
    ) {
      return;
    }

    if (isMultiplayerGame && !isMultiplayerHost) return;

    const currentBot = players[currentTurn];
    if (!currentBot || currentBot.hand.length === 0 || !currentBot.isAI) return;

    const delay = Math.round((Math.floor(Math.random() * 340) + 480) * Math.max(0.6, motion.timeScale()));
    const timer = window.setTimeout(() => {
      const chosenCard = chooseAICard(
        currentBot.hand,
        tableCards,
        seenCards,
        settings.aiDifficulty,
        currentBot.personality || 'balanced',
        {
          remainingDeckCount: deck.length,
          fiveRuleEnabled: settings.fiveRuleEnabled
        }
      );
      handlePlayCardWithAnimation(currentTurn, chosenCard);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    currentTurn,
    screen,
    players,
    tableCards,
    seenCards,
    settings.aiDifficulty,
    isDealingAnimation,
    isShuffling,
    isActionLocked,
    deckCutState?.isActive,
    flyingCards.length,
    onTableCount.isActive,
    onTableCount.isDone,
    roundScores?.isGameOver,
    isMultiplayerGame,
    isMultiplayerHost,
    handlePlayCardWithAnimation
  ]);

  const getDeckTargetPos = useCallback(() => {
    if (tableRefs.current.deckEl) {
      const rect = tableRefs.current.deckEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2
        };
      }
    }
    const isSm = window.innerWidth >= 640;
    const deckW = isSm ? 96 : 80;
    const gap = isSm ? 48 : 24;
    const halfSpan = gap / 2 + deckW / 2;
    return {
      x: window.innerWidth / 2 - halfSpan,
      y: window.innerHeight / 2
    };
  }, []);

  const isBusy =
    isShuffling || isDealingAnimation || isActionLocked || flyingCards.length > 0;
  const isBusyRef = useRef(false);
  isBusyRef.current = isBusy;

  // Flush queued remote multiplayer plays FIFO as soon as local animations/deals settle
  useEffect(() => {
    if (
      screen !== 'game' ||
      isBusy ||
      isDealingAnimation ||
      isShuffling ||
      isActionLocked ||
      deckCutState?.isActive ||
      onTableCount.isActive ||
      onTableCount.isDone ||
      roundScores?.isGameOver
    ) {
      return;
    }
    if (pendingRemotePlaysRef.current.length === 0) return;
    const allHandsEmpty = playersRef.current.every(p => p.hand.length === 0);
    if (allHandsEmpty && deckRef.current.length > 0) return;

    const nextMove = pendingRemotePlaysRef.current.shift();
    if (nextMove) {
      executeOrQueueRemotePlay(nextMove.playerIndex, nextMove.cardId, nextMove.revealedCard);
    }
  }, [
    screen,
    isBusy,
    isDealingAnimation,
    isShuffling,
    isActionLocked,
    deckCutState?.isActive,
    onTableCount.isActive,
    onTableCount.isDone,
    roundScores?.isGameOver,
    players,
    deck.length,
    executeOrQueueRemotePlay,
    playersRef
  ]);

  // Synchronous Ready-Check calculation for Multiplayer Next Round
  const slotsReadiness = useMemo<SlotReadinessInfo[]>(() => {
    if (!isMultiplayerGame) return [];
    const count = settings.playerCount;
    const slots =
      activeMultiplayerSlots.length >= count
        ? activeMultiplayerSlots.slice(0, count)
        : Array.from({ length: count }, (_, i) => ({
            seatIndex: i,
            name: i === 0 ? 'Sen' : `Oyuncu ${i + 1}`,
            avatar: '👤',
            peerId: i === 0 ? multiplayerManager.instanceId : 'peer',
            isHost: i === 0,
            isAI: false,
            team: (i % 2 === 0 ? 'A' : 'B') as 'A' | 'B'
          }));

    return slots.map(slot => ({
      seatIndex: slot.seatIndex,
      name: slot.name,
      isReady: slot.isAI ? true : readySeatsForNextRound.has(slot.seatIndex),
      isAI: Boolean(slot.isAI)
    }));
  }, [isMultiplayerGame, settings.playerCount, activeMultiplayerSlots, readySeatsForNextRound]);

  const humanSlots = useMemo<SlotReadinessInfo[]>(() => {
    return slotsReadiness.filter((s: SlotReadinessInfo) => !s.isAI);
  }, [slotsReadiness]);

  const readySeatsCount = useMemo(() => {
    return humanSlots.filter((s: SlotReadinessInfo) => s.isReady).length;
  }, [humanSlots]);

  const totalHumanPlayersCount = humanSlots.length;

  const isReadyForNextRound = readySeatsForNextRound.has(myMultiplayerSeat);

  const handleToggleReady = useCallback(() => {
    sound.playClick();
    const mySeat = myMultiplayerSeatRef.current;
    const isCurrentlyReady = readySeatsForNextRound.has(mySeat);
    const newReady = !isCurrentlyReady;

    setReadySeatsForNextRound(prev => {
      const next = new Set(prev);
      if (newReady) {
        next.add(mySeat);
      } else {
        next.delete(mySeat);
      }
      return next;
    });

    if (isMultiplayerGame && multiplayerManager.isConnected) {
      multiplayerManager.send({
        type: 'MP_ROUND_READY',
        seatIndex: mySeat,
        senderPeerId: multiplayerManager.instanceId,
        isReady: newReady
      });
    }
  }, [readySeatsForNextRound, isMultiplayerGame, myMultiplayerSeatRef, setReadySeatsForNextRound]);

  const handleStartMultiplayerRematch = useCallback(() => {
    setReadySeatsForNextRound(new Set());
    setRoundScores(null);
    setRound(1);
    const N = players.length;
    setDealerIndex(N - 1);
    const hostTurn = 0;

    const resetPlayers = playersRef.current.map(p => ({
      ...p,
      score: 0,
      roundScore: 0,
      pistiCount: 0,
      doublePistiCount: 0,
      collectedCards: [],
      pistiPairs: []
    }));
    playersRef.current = resetPlayers;
    setPlayers(resetPlayers);

    const randomStyle = SHUFFLE_STYLES[Math.floor(Math.random() * SHUFFLE_STYLES.length)];
    const freshDeck = assignOpaqueDeckIds(shuffleDeck(createDeck()));

    if (isMultiplayerGame && multiplayerManager.isConnected) {
      const publicMaskedDeck = freshDeck.map(c => createMaskedCard(c.id));
      multiplayerManager.send({
        type: 'MP_REMATCH_START',
        seedDeck: publicMaskedDeck,
        shuffleStyle: randomStyle,
        startingTurnSeat: 0,
        senderPeerId: multiplayerManager.instanceId
      });
      startNextRoundWithDeck(freshDeck, randomStyle, hostTurn, true);
    }
  }, [
    players.length,
    isMultiplayerGame,
    startNextRoundWithDeck,
    setReadySeatsForNextRound,
    playersRef
  ]);

  // Host Synchronous Auto-Start (Next Round OR Post-Match Rematch, including five_slam game over)
  useEffect(() => {
    if (
      !isMultiplayerGame ||
      !multiplayerManager.isHost ||
      (!onTableCount.isDone && !roundScores?.isGameOver) ||
      humanSlots.length === 0
    ) {
      return;
    }

    const allReady = humanSlots.every((s: SlotReadinessInfo) => s.isReady);
    if (allReady) {
      const t = window.setTimeout(() => {
        if (roundScores?.isGameOver) {
          handleStartMultiplayerRematch();
        } else {
          handleNextRound();
        }
      }, 500);
      return () => window.clearTimeout(t);
    }
  }, [
    isMultiplayerGame,
    onTableCount.isDone,
    roundScores?.isGameOver,
    humanSlots,
    handleNextRound,
    handleStartMultiplayerRematch
  ]);

  const handleRestartGame = useCallback(() => {
    setOnTableCount(prev => ({ ...prev, isActive: false, isDone: false }));
    setRoundScores(null);
    setReadySeatsForNextRound(new Set());
    setChatMessages([]);
    if (isMultiplayerGame) {
      setIsMultiplayerOpen(true);
    } else {
      setIsSetupOpen(true);
    }
  }, [isMultiplayerGame, setIsMultiplayerOpen, setIsSetupOpen, setReadySeatsForNextRound, setChatMessages]);

  const handleExitToMenu = useCallback(() => {
    clearScheduledTimers();
    clearFlights();
    setDeckCutState(null);
    pendingDealContextRef.current = null;
    setPendingDealContext(null);
    setIsShuffling(false);
    setIsDealingAnimation(false);
    setIsActionLocked(false);

    if (isMultiplayerGameRef.current) {
      const isSpectatorNow = Boolean(isSpectatorRef?.current);
      const isAlreadyOver = Boolean(roundScores?.isGameOver || matchStatsRecordedRef.current);
      if (!isSpectatorNow && roundScores && !isAlreadyOver && playersRef.current.length >= 2) {
        matchStatsRecordedRef.current = true;
        const uScore = playersRef.current[0].score;
        const oScore = playersRef.current[1].score;
        const isWin = uScore > oScore;
        const oppName = playersRef.current[1].name || 'Online Rakip';
        recordMatchStats(
          isWin,
          uScore,
          playersRef.current[0].pistiCount || 0,
          playersRef.current[0].doublePistiCount || 0,
          false,
          oppName,
          oScore
        );
        setUserProfile(getUserProfile());
        friendNetwork.announcePresence();
      }
      try {
        if (!isSpectatorNow && !isAlreadyOver) {
          multiplayerManager.send({
            type: 'MP_MATCH_ABORTED',
            reason: 'surrender',
            senderName: userProfile.name,
            senderPeerId: multiplayerManager.instanceId
          });
        }
        multiplayerManager.leaveRoom(false);
      } catch (e) {
        logger.warn(e);
      }
      setIsMultiplayerGame(false);
      setMyMultiplayerSeat(0);
      myMultiplayerSeatRef.current = 0;
    }
    friendNetwork.setStatus('menu', undefined);
    resetMultiplayerState();
    setOnTableCount(prev => ({ ...prev, isActive: false, isDone: false }));
    setRoundScores(null);
    setReadySeatsForNextRound(new Set());
    setChatMessages([]);
    setScreen('menu');
  }, [
    userProfile.name,
    roundScores,
    clearScheduledTimers,
    clearFlights,
    isMultiplayerGameRef,
    isSpectatorRef,
    playersRef,
    setUserProfile,
    setIsMultiplayerGame,
    setMyMultiplayerSeat,
    myMultiplayerSeatRef,
    resetMultiplayerState,
    setReadySeatsForNextRound,
    setChatMessages,
    setScreen
  ]);

  return {
    canvasRef,
    tableRefs,
    dealTimersRef,
    // Game Core State
    deck,
    setDeck,
    deckRef,
    tableCards,
    setTableCards,
    tableCardsRef,
    players,
    setPlayers,
    playersRef,
    currentTurn,
    setCurrentTurn,
    currentTurnRef,
    round,
    setRound,
    roundRef,
    dealerIndex,
    lastCollectorIndex,
    setLastCollectorIndex,
    lastCollectorIndexRef,
    revealedCardsCatalogRef,
    authoritativeRoundScoreRef,
    executeOrQueueRemotePlay,
    activeSlam,
    setActiveSlam,
    seenCards,
    roundScores,
    setRoundScores,
    countingUserCards,
    countingOppCards,
    onTableCount,
    setOnTableCount,
    // Animations & Flight
    isShuffling,
    setIsShuffling,
    shuffleStyle,
    isDealingAnimation,
    setIsDealingAnimation,
    isDealingAnimationRef,
    isActionLocked,
    setIsActionLocked,
    isActionLockedRef,
    isShaking,
    deckCutState,
    turnTimeRemaining,
    flyingCards,
    setFlyingCards,
    hiddenCardIds,
    setHiddenCardIds,
    recentCapture,
    setRecentCapture,
    clearFlights,
    clearScheduledTimers,
    triggerShake,
    getDeckTargetPos,
    // Flow Actions
    createInitialPlayers,
    startMatchWithDeck,
    handleCutDeckAndProceed,
    handleStartGame,
    handleQuickStartFromMenu,
    startNextRoundWithDeck,
    handleNextRound,
    handlePlayCardWithAnimation,
    startOnTableCounting,
    handleUpdateCountingProgress,
    handleSkipCounting,
    handleToggleFastCounting,
    handleFinishCounting,
    handleRestartGame,
    handleExitToMenu,
    handleToggleReady,
    // Readiness
    isBusy,
    isBusyRef,
    slotsReadiness,
    humanSlots,
    readySeatsCount,
    totalHumanPlayersCount,
    isReadyForNextRound
  };
}
