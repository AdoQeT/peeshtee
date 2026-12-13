import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { ArrowLeft, Volume2, VolumeX, Flame, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import { UnoCard, UnoColor, UnoPlayer } from '../uno/unoTypes';
import { createUnoDeck, shuffleUnoDeck, dealUnoGame } from '../uno/unoDeck';
import { canPlayUnoCard, calculateUnoHandPoints, getBotUnoPlay } from '../uno/unoRules';
import { sortUnoCardsByColor, formatCardName } from '../uno/unoFormatters';
import { UnoCardView, UnoCardBack } from '../../components/UnoCardView';
import { AvatarBadge } from '../../components/AvatarBadge';
import { AmbientParticles } from '../../components/AmbientParticles';
import { VoiceChatBar } from '../../components/VoiceChatBar';
import { getUserProfile, recordMatchStats, getRankTierInfo } from '../profile/profileManager';
import { checkAndUnlockAchievements } from '../progression/achievements';
import { getLanguage, onLanguageChange, Language, getRandomBotNames } from '../../utils/i18n';
import { sound } from '../../core/audio/soundEngine';
import { multiplayerManager, LobbyPlayerSlot } from '../multiplayer/peerManager';
import { friendNetwork } from '../friends/friendNetwork';
import { KROMA_THEMES, getKromaColorLabel } from './kromaTheme';
import { KromaFlight, KromaFlightLayer, KromaShockwave } from './KromaFlightLayer';
import { KromaSeat } from './KromaSeat';
import { KromaColorWheel } from './KromaColorWheel';
import { KromaRoundOver } from './KromaRoundOver';

export interface UnoGameViewProps {
  onExitToMenu: () => void;
  playerCount?: number;
  targetScore?: number;
  isMultiplayer?: boolean;
  isHost?: boolean;
  mySeatIndex?: number;
  isSpectator?: boolean;
  graphicsQuality?: 'auto' | 'low' | 'medium' | 'high';
  mpSlots?: LobbyPlayerSlot[];
  seedCards?: UnoCard[];
}

interface DiscardItem {
  card: UnoCard;
  rotation: number;
  offsetX: number;
  offsetY: number;
}

const BOT_AVATARS = ['lion', 'eagle', 'cyber_samurai', 'dayi', 'queen', 'wizard'];

function buildFourPlayers(
  profile: ReturnType<typeof getUserProfile>,
  isMultiplayer: boolean,
  mySeatIndex: number,
  mpSlots?: LobbyPlayerSlot[]
): UnoPlayer[] {
  const botNames = getRandomBotNames(3);
  if (isMultiplayer && mpSlots && mpSlots.length >= 2) {
    return Array.from({ length: 4 }, (_, relIdx) => {
      const absSeat = (mySeatIndex + relIdx) % 4;
      const slot = mpSlots.find((s) => s.seatIndex === absSeat);
      if (slot) {
        return {
          id: slot.peerId || `seat-${absSeat}`,
          name: slot.name,
          avatarId: slot.avatarId || 'wolf',
          customAvatarUrl: slot.customAvatarUrl,
          isAI: Boolean(slot.isAI),
          hand: [],
          score: 0,
          hasCalledUno: false
        };
      }
      return {
        id: `bot-${relIdx}`,
        name: botNames[(relIdx - 1 + 3) % 3] || `Bot ${relIdx}`,
        avatarId: BOT_AVATARS[relIdx % BOT_AVATARS.length],
        isAI: true,
        hand: [],
        score: 0,
        hasCalledUno: false
      };
    });
  }

  return [
    {
      id: profile.id,
      name: profile.name || 'Guest',
      avatarId: profile.avatarId || 'wolf',
      customAvatarUrl: profile.customAvatarDataUrl,
      isAI: false,
      hand: [],
      score: 0,
      hasCalledUno: false
    },
    ...botNames.map((bName, i) => ({
      id: `kroma-bot-${i + 1}`,
      name: bName,
      avatarId: BOT_AVATARS[i % BOT_AVATARS.length],
      isAI: true,
      hand: [],
      score: 0,
      hasCalledUno: false
    }))
  ];
}

/** Deterministic shuffle seeded from card IDs so Host and all Guests produce the exact same recycled draw pile */
function deterministicShuffleUno(cards: UnoCard[]): UnoCard[] {
  const arr = [...cards];
  let seed = arr.reduce((acc, c) => {
    for (let i = 0; i < c.id.length; i++) {
      acc = (acc * 31 + c.id.charCodeAt(i)) | 0;
    }
    return acc;
  }, 1337);
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) | 0;
    return ((seed >>> 0) % 10000) / 10000;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getRectCenter(el: HTMLElement | null, fallbackX: number, fallbackY: number) {
  if (!el) return { x: fallbackX, y: fallbackY };
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return { x: fallbackX, y: fallbackY };
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Flat 2D translucent pulsing orbital direction arrows OUTSIDE the center ring */
const OrbitalDirectionArrows: React.FC<{ direction: 1 | -1; colorHex: string }> = ({
  direction,
  colorHex
}) => (
  <div
    className="absolute -inset-9 sm:-inset-11 pointer-events-none opacity-35 animate-pulse"
    aria-hidden="true"
  >
    <svg
      viewBox="0 0 460 460"
      className="w-full h-full transition-transform duration-500"
      style={{
        transform: direction === 1 ? 'scaleX(1)' : 'scaleX(-1)',
        animation: 'spin 24s linear infinite'
      }}
    >
      <defs>
        <marker
          id="kroma-arrow-2d"
          viewBox="0 0 12 12"
          refX="6"
          refY="6"
          markerWidth="8"
          markerHeight="8"
          orient="auto"
        >
          <path d="M 1 1 L 11 6 L 1 11 z" fill={colorHex} />
        </marker>
      </defs>
      <path
        d="M 85 110 A 198 198 0 0 1 375 110"
        fill="none"
        stroke={colorHex}
        strokeWidth="4.5"
        strokeLinecap="round"
        markerEnd="url(#kroma-arrow-2d)"
      />
      <path
        d="M 375 350 A 198 198 0 0 1 85 350"
        fill="none"
        stroke={colorHex}
        strokeWidth="4.5"
        strokeLinecap="round"
        markerEnd="url(#kroma-arrow-2d)"
      />
    </svg>
  </div>
);

export const KromaGameView: React.FC<UnoGameViewProps> = ({
  onExitToMenu,
  isMultiplayer = false,
  isHost = true,
  mySeatIndex = 0,
  isSpectator = false,
  graphicsQuality = 'auto',
  mpSlots,
  seedCards
}) => {
  const [lang, setLang] = useState<Language>(getLanguage());
  const [soundOn, setSoundOn] = useState(sound.isEnabled());
  useEffect(() => onLanguageChange(setLang), []);

  const [players, setPlayers] = useState<UnoPlayer[]>(() =>
    buildFourPlayers(getUserProfile(), isMultiplayer, mySeatIndex, mpSlots)
  );
  const [drawPile, setDrawPile] = useState<UnoCard[]>([]);
  const [discardStack, setDiscardStack] = useState<DiscardItem[]>([]);
  const [activeColor, setActiveColor] = useState<UnoColor>('blue');
  const [direction, setDirection] = useState<1 | -1>(1);
  const [currentTurn, setCurrentTurn] = useState<number>(0);
  const [pendingPenalty, setPendingPenalty] = useState<number>(0);
  const [isRoundOver, setIsRoundOver] = useState(false);
  const [winner, setWinner] = useState<UnoPlayer | null>(null);
  const [lastDpDelta, setLastDpDelta] = useState<number | null>(null);
  const [isLocked, setIsLocked] = useState(true);
  const [pendingWildCard, setPendingWildCard] = useState<{
    card: UnoCard;
    startPos: { x: number; y: number };
  } | null>(null);
  const [flights, setFlights] = useState<KromaFlight[]>([]);
  const [shockwaves, setShockwaves] = useState<KromaShockwave[]>([]);
  const [inFlightIds, setInFlightIds] = useState<Set<string>>(new Set());
  const [callout, setCallout] = useState<{ text: string; colorHex: string; key: number } | null>(null);
  const [bubbles, setBubbles] = useState<Record<number, string>>({});
  const [turnSecondsLeft, setTurnSecondsLeft] = useState<number>(15);
  const [kromaCalled, setKromaCalled] = useState<boolean>(false);
  const [hostAbortReason, setHostAbortReason] = useState<string | null>(null);
  const pendingRemoteActionsRef = useRef<
    Array<
      | { kind: 'play'; relSeat: number; cardId: string; card?: UnoCard; chosenColor?: UnoColor }
      | { kind: 'draw'; relSeat: number; count: number; advanceTurn: boolean }
    >
  >([]);

  // Live refs
  const playersRef = useRef(players);
  playersRef.current = players;
  const drawPileRef = useRef(drawPile);
  drawPileRef.current = drawPile;
  const discardRef = useRef(discardStack);
  discardRef.current = discardStack;
  const activeColorRef = useRef(activeColor);
  activeColorRef.current = activeColor;
  const directionRef = useRef(direction);
  directionRef.current = direction;
  const currentTurnRef = useRef(currentTurn);
  currentTurnRef.current = currentTurn;
  const pendingPenaltyRef = useRef(pendingPenalty);
  pendingPenaltyRef.current = pendingPenalty;
  const isRoundOverRef = useRef(isRoundOver);
  isRoundOverRef.current = isRoundOver;
  const isLockedRef = useRef(isLocked);
  isLockedRef.current = isLocked;
  const kromaCalledRef = useRef(kromaCalled);
  kromaCalledRef.current = kromaCalled;
  const matchRecordedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  // DOM anchors
  const discardElRef = useRef<HTMLDivElement | null>(null);
  const drawElRef = useRef<HTMLDivElement | null>(null);
  const userHandElRef = useRef<HTMLDivElement | null>(null);
  const seatElRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const handCardRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  const showCallout = useCallback(
    (text: string, colorHex: string) => {
      setCallout({ text, colorHex, key: Date.now() });
      schedule(() => setCallout(null), 1350);
    },
    [schedule]
  );

  const showBubble = useCallback(
    (seatIdx: number, text: string) => {
      setBubbles((prev) => ({ ...prev, [seatIdx]: text }));
      schedule(() => {
        setBubbles((prev) => {
          const next = { ...prev };
          delete next[seatIdx];
          return next;
        });
      }, 2000);
    },
    [schedule]
  );

  const spawnShockwave = useCallback(
    (x: number, y: number, colorHex: string, large = false) => {
      const id = `sw-${Date.now()}-${Math.random()}`;
      setShockwaves((prev) => [...prev, { id, x, y, colorHex, large }]);
      schedule(() => {
        setShockwaves((prev) => prev.filter((s) => s.id !== id));
      }, 620);
    },
    [schedule]
  );

  const getSeatPos = useCallback((seatIdx: number) => {
    const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 600;
    const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 400;
    if (seatIdx === 0) return getRectCenter(userHandElRef.current, cx, window.innerHeight - 95);
    return getRectCenter(
      seatElRefs.current[seatIdx] || null,
      seatIdx === 1 ? cx + 320 : seatIdx === 3 ? cx - 320 : cx,
      seatIdx === 2 ? 110 : cy
    );
  }, []);

  // True physical dealing: hands start EMPTY (0 cards), each of the 28 cards flies from draw pile -> seat and lands into hand!
  const startNewRound = useCallback(
    (customDeck?: UnoCard[]) => {
      clearAllTimers();
      matchRecordedRef.current = false;
      setIsRoundOver(false);
      setWinner(null);
      setLastDpDelta(null);
      setPendingWildCard(null);
      setPendingPenalty(0);
      setDirection(1);
      setKromaCalled(false);
      setHostAbortReason(null);
      pendingRemoteActionsRef.current = [];
      setFlights([]);
      setInFlightIds(new Set());
      setIsLocked(true);

      const deckToUse =
        customDeck && customDeck.length >= 35 ? [...customDeck] : shuffleUnoDeck(createUnoDeck());
      const { hands, remainingDeck, initialDiscard, initialColor } = dealUnoGame(deckToUse, 4);

      // Start with EMPTY hands so cards visibly arrive 1 by 1
      const emptyPlayers = buildFourPlayers(getUserProfile(), isMultiplayer, mySeatIndex, mpSlots);
      playersRef.current = emptyPlayers;
      setPlayers(emptyPlayers);
      setDrawPile(deckToUse);
      setDiscardStack([]);
      setActiveColor(initialColor);
      setCurrentTurn(isMultiplayer ? (0 - mySeatIndex + 4) % 4 : 0);

      // Build ordered 28-card deal sequence (round-robin 7 rounds x 4 seats)
      const dealQueue: Array<{ seatIdx: number; card: UnoCard }> = [];
      for (let round = 0; round < 7; round++) {
        for (let relSeat = 0; relSeat < 4; relSeat++) {
          const absSeat = isMultiplayer ? (mySeatIndex + relSeat) % 4 : relSeat;
          const card = hands[absSeat]?.[round];
          if (card) dealQueue.push({ seatIdx: relSeat, card });
        }
      }

      // Wait 1 frame for DOM anchors to settle, then fly cards smoothly
      schedule(() => {
        const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 600;
        const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 400;
        const origin = getRectCenter(drawElRef.current, cx - 80, cy);

        dealQueue.forEach((item, idx) => {
          schedule(() => {
            if (idx % 2 === 0) sound.playCardDeal();
            const target = getSeatPos(item.seatIdx);
            const fid = `deal-${item.card.id}-${idx}`;
            setFlights((prev) => [
              ...prev,
              {
                id: fid,
                card: item.card,
                startX: origin.x,
                startY: origin.y,
                targetX: target.x,
                targetY: target.y,
                startRotation: -6,
                targetRotation: item.seatIdx === 1 ? -90 : item.seatIdx === 3 ? 90 : 0,
                startFaceUp: false,
                endFaceUp: item.seatIdx === 0,
                motionType: 'deal',
                duration: 210,
                arcHeight: 24,
                onComplete: () => {
                  setPlayers((curr) =>
                    curr.map((p, sIdx) => {
                      if (sIdx !== item.seatIdx) return p;
                      // Arrive in random dealt order first; sorted by color right after dealing finishes
                      return {
                        ...p,
                        hand: [...p.hand, item.card]
                      };
                    })
                  );
                  requestAnimationFrame(() => {
                    setFlights((prev) => prev.filter((f) => f.id !== fid));
                  });
                }
              }
            ]);
          }, idx * 38);
        });

        // After all 28 cards are dealt, flip the initial discard card to center & unlock play
        const revealAt = dealQueue.length * 38 + 230;
        schedule(() => {
          setDrawPile(remainingDeck);
          if (initialDiscard) {
            const target = getRectCenter(discardElRef.current, cx + 60, cy);
            const fid = `reveal-init-${initialDiscard.id}`;
            sound.playCardDeal();
            setFlights((prev) => [
              ...prev,
              {
                id: fid,
                card: initialDiscard,
                startX: origin.x,
                startY: origin.y,
                targetX: target.x,
                targetY: target.y,
                startRotation: -6,
                targetRotation: -3,
                startFaceUp: false,
                endFaceUp: true,
                motionType: 'center_reveal',
                duration: 260,
                arcHeight: 34,
                onComplete: () => {
                  setDiscardStack([{ card: initialDiscard, rotation: -3, offsetX: 0, offsetY: 0 }]);
                  requestAnimationFrame(() => {
                    setFlights((prev) => prev.filter((f) => f.id !== fid));
                  });
                  // Smooth FLIP animation: capture each card's current X before sorting, then glide to sorted slot
                  schedule(() => {
                    sound.playCardHover();
                    const prevRects = new Map<string, number>();
                    handCardRefs.current.forEach((el, id) => {
                      prevRects.set(id, el.getBoundingClientRect().left);
                    });
                    setPlayers((curr) =>
                      curr.map((p, sIdx) =>
                        sIdx === 0 ? { ...p, hand: sortUnoCardsByColor(p.hand) } : p
                      )
                    );
                    requestAnimationFrame(() => {
                      handCardRefs.current.forEach((el, id) => {
                        const oldLeft = prevRects.get(id);
                        if (oldLeft === undefined) return;
                        const dx = oldLeft - el.getBoundingClientRect().left;
                        if (Math.abs(dx) > 2) {
                          el.animate(
                            [
                              { transform: `translateX(${dx}px)` },
                              { transform: 'translateX(0px)' }
                            ],
                            { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
                          );
                        }
                      });
                    });
                    setIsLocked(false);
                  }, 260);
                }
              }
            ]);
          } else {
            setIsLocked(false);
          }
        }, revealAt);
      }, 60);
    },
    [clearAllTimers, getSeatPos, isMultiplayer, mySeatIndex, mpSlots, schedule]
  );

  useEffect(() => {
    startNewRound(seedCards);
    friendNetwork.setStatus('playing', multiplayerManager.roomCode || undefined, 'uno');
    return () => {
      friendNetwork.setStatus('menu', undefined);
    };
  }, [startNewRound, seedCards]);

  // Refill draw pile from discard stack if low (deterministic in multiplayer so all clients stay 100% synced)
  const ensureDrawCards = useCallback((needed: number): UnoCard[] => {
    let pile = [...drawPileRef.current];
    if (pile.length < needed && discardRef.current.length > 1) {
      const top = discardRef.current[0];
      const recycled = isMultiplayer
        ? deterministicShuffleUno(discardRef.current.slice(1).map((d) => d.card))
        : shuffleUnoDeck(discardRef.current.slice(1).map((d) => d.card));
      pile = [...pile, ...recycled];
      setDiscardStack([top]);
    }
    const taken = pile.slice(0, needed);
    const rest = pile.slice(needed);
    drawPileRef.current = rest;
    setDrawPile(rest);
    return taken;
  }, [isMultiplayer]);

  // Zero-teleport draw animation (1 card or +2/+4 penalty wave) — always lands dead-center on target seat/hand!
  const executeDraw = useCallback(
    (seatIdx: number, count: number, advanceTurnAfter: boolean, broadcast = false) => {
      if (isRoundOverRef.current) return;
      const drawn = ensureDrawCards(count);
      if (drawn.length === 0) return;

      setIsLocked(true);
      if (broadcast && isMultiplayer) {
        multiplayerManager.send({
          type: 'MP_UNO_DRAW_CARD',
          seatIndex: (mySeatIndex + seatIdx) % 4,
          count: drawn.length,
          penalty: pendingPenaltyRef.current > 0,
          advanceTurn: advanceTurnAfter,
          senderPeerId: multiplayerManager.instanceId
        });
      }

      drawn.forEach((card, i) => {
        schedule(() => {
          sound.playCardDeal();
          const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 600;
          const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 400;
          const startPos = getRectCenter(drawElRef.current, cx - 80, cy);
          let targetPos = getSeatPos(seatIdx);
          // For local user (seat 0), aim directly at the card's exact sorted slot X coordinate
          if (seatIdx === 0 && userHandElRef.current) {
            const currentHand = playersRef.current[0]?.hand || [];
            const nextSorted = sortUnoCardsByColor([...currentHand, card]);
            const targetIdx = Math.max(0, nextSorted.findIndex((c) => c.id === card.id));
            const total = nextSorted.length;
            const rect = userHandElRef.current.getBoundingClientRect();
            const cardStep = typeof window !== 'undefined' && window.innerWidth >= 640 ? 74 : 56;
            const span = Math.min(rect.width - 80, Math.max(0, (total - 1) * cardStep));
            const frac = total <= 1 ? 0.5 : targetIdx / (total - 1);
            targetPos = {
              x: rect.left + rect.width / 2 - span / 2 + frac * span,
              y: rect.top + rect.height / 2 + 12
            };
          }
          const animId = `draw-${card.id}-${Date.now()}-${i}`;
          const isLast = i === drawn.length - 1;

          setFlights((prev) => [
            ...prev,
            {
              id: animId,
              card,
              startX: startPos.x,
              startY: startPos.y,
              targetX: targetPos.x,
              targetY: targetPos.y,
              startRotation: -6,
              targetRotation: seatIdx === 0 ? 0 : seatIdx === 1 ? -90 : seatIdx === 3 ? 90 : 0,
              startFaceUp: false,
              endFaceUp: seatIdx === 0,
              motionType: 'deal',
              duration: 270,
              arcHeight: 32,
              onComplete: () => {
                setPlayers((curr) =>
                  curr.map((p, idx) => {
                    if (idx !== seatIdx) return p;
                    const updated = [...p.hand, card];
                    return {
                      ...p,
                      hand: idx === 0 ? sortUnoCardsByColor(updated) : updated,
                      hasCalledUno: false
                    };
                  })
                );
                requestAnimationFrame(() => {
                  setFlights((prev) => prev.filter((f) => f.id !== animId));
                });

                if (isLast) {
                  setPendingPenalty(0);
                  if (advanceTurnAfter) {
                    setCurrentTurn((t) => (t + directionRef.current + 4) % 4);
                  }
                  setIsLocked(false);
                }
              }
            }
          ]);
        }, i * 115);
      });
    },
    [ensureDrawCards, getSeatPos, isMultiplayer, mySeatIndex, schedule]
  );

  // Zero-teleport card play
  const executePlay = useCallback(
    (
      seatIdx: number,
      card: UnoCard,
      chosenColor?: UnoColor,
      customStartPos?: { x: number; y: number },
      broadcast = false
    ) => {
      if (isRoundOverRef.current) return;
      const actor = playersRef.current[seatIdx];
      if (!actor) return;

      setIsLocked(true);
      const nextColor: UnoColor = card.color === 'wild' ? chosenColor || 'red' : card.color;
      const isPower =
        card.value === 'draw2' ||
        card.value === 'wild_draw4' ||
        card.value === 'skip' ||
        card.value === 'reverse' ||
        card.value === 'wild';

      if (broadcast && isMultiplayer) {
        multiplayerManager.send({
          type: 'MP_UNO_PLAY_CARD',
          seatIndex: (mySeatIndex + seatIdx) % 4,
          cardId: card.id,
          card,
          chosenColor: card.color === 'wild' ? nextColor : undefined,
          senderPeerId: multiplayerManager.instanceId
        });
      }

      const startPos = customStartPos || getSeatPos(seatIdx);
      const targetPos = getRectCenter(
        discardElRef.current,
        (typeof window !== 'undefined' ? window.innerWidth / 2 : 600) + 60,
        typeof window !== 'undefined' ? window.innerHeight / 2 : 400
      );
      const finalRot = Math.round(Math.random() * 14 - 7);
      const animId = `play-${card.id}-${Date.now()}`;

      setInFlightIds((prev) => new Set(prev).add(card.id));

      setFlights((prev) => [
        ...prev,
        {
          id: animId,
          card,
          startX: startPos.x,
          startY: startPos.y,
          targetX: targetPos.x,
          targetY: targetPos.y,
          startRotation: seatIdx === 0 ? 0 : seatIdx === 1 ? -90 : seatIdx === 3 ? 90 : 0,
          targetRotation: finalRot,
          startFaceUp: seatIdx === 0,
          endFaceUp: true,
          motionType: isPower ? 'pisti_slam' : 'play',
          duration: isPower ? 400 : 320,
          arcHeight: isPower ? 54 : 38,
          onComplete: () => {
            if (isPower) {
              sound.playPistiSlam();
              spawnShockwave(targetPos.x, targetPos.y, KROMA_THEMES[nextColor].hex, card.value === 'wild_draw4');
            } else {
              sound.playClick();
            }

            setDiscardStack((prev) => [
              { card, rotation: finalRot, offsetX: 0, offsetY: 0 },
              ...prev.slice(0, 5)
            ]);
            setActiveColor(nextColor);

            const updatedPlayers = playersRef.current.map((p, idx) =>
              idx === seatIdx ? { ...p, hand: p.hand.filter((c) => c.id !== card.id) } : p
            );
            playersRef.current = updatedPlayers;
            setPlayers(updatedPlayers);

            requestAnimationFrame(() => {
              setFlights((prev) => prev.filter((f) => f.id !== animId));
              setInFlightIds((prev) => {
                const next = new Set(prev);
                next.delete(card.id);
                return next;
              });
            });

            const remainingCount = updatedPlayers[seatIdx].hand.length;
            showBubble(
              seatIdx,
              card.color === 'wild'
                ? `${formatCardName(card, lang)} → ${getKromaColorLabel(nextColor, lang)}`
                : formatCardName(card, lang)
            );

            if (remainingCount === 0) {
              const roundPts = updatedPlayers.reduce(
                (sum, p, idx) => (idx === seatIdx ? sum : sum + calculateUnoHandPoints(p.hand)),
                0
              );
              const scored = updatedPlayers.map((p, idx) =>
                idx === seatIdx ? { ...p, score: p.score + roundPts } : p
              );
              playersRef.current = scored;
              setPlayers(scored);
              setWinner(scored[seatIdx]);
              setIsRoundOver(true);
              setIsLocked(false);
              sound.playUnoShout();
              confetti({ particleCount: 150, spread: 95, origin: { y: 0.52 } });

              if (!isSpectator && !matchRecordedRef.current) {
                matchRecordedRef.current = true;
                const isUserWin = seatIdx === 0;
                const oppName = isUserWin ? scored[1]?.name || 'KROMA' : scored[seatIdx].name;
                const myFinal = scored[0].score;
                const oppFinal = isUserWin ? scored[1]?.score || 0 : scored[seatIdx].score;
                const res = recordMatchStats(
                  isUserWin,
                  Math.max(myFinal, isUserWin ? 50 : 0),
                  0,
                  0,
                  true,
                  oppName,
                  oppFinal
                );
                setLastDpDelta(res.dpDelta);
                checkAndUnlockAchievements(getUserProfile(), { isUnoWild4: card.value === 'wild_draw4' });
              }
              return;
            }

            if (remainingCount === 1) {
              if (seatIdx === 0 && !kromaCalledRef.current) {
                showCallout(lang === 'tr' ? 'KROMA DEMEYİ UNUTTUN! (+2)' : 'FORGOT KROMA! (+2)', '#f43f5e');
                schedule(() => {
                  if (!isRoundOverRef.current) {
                    executeDraw(0, 2, false, isMultiplayer);
                  }
                }, 420);
              } else {
                sound.playUnoShout();
                showCallout('KROMA!', '#fbbf24');
              }
            }
            if (seatIdx === 0 && remainingCount !== 1) {
              setKromaCalled(false);
            }

            let nextDir = directionRef.current;
            let step = 1;
            let nextPen = pendingPenaltyRef.current;

            if (card.value === 'reverse') {
              nextDir = (nextDir * -1) as 1 | -1;
              setDirection(nextDir);
              showCallout(lang === 'tr' ? 'YÖN DEĞİŞTİ!' : 'REVERSE!', KROMA_THEMES[nextColor].hex);
            } else if (card.value === 'skip') {
              step = 2;
              showCallout(lang === 'tr' ? 'PAS GEÇTİ!' : 'SKIP!', KROMA_THEMES[nextColor].hex);
            } else if (card.value === 'draw2') {
              nextPen += 2;
              setPendingPenalty(nextPen);
              showCallout(`+${nextPen}!`, KROMA_THEMES[nextColor].hex);
            } else if (card.value === 'wild_draw4') {
              nextPen += 4;
              setPendingPenalty(nextPen);
              showCallout(`+${nextPen} KROMA!`, KROMA_THEMES[nextColor].hex);
            }

            setCurrentTurn((seatIdx + nextDir * step + 4) % 4);
            setIsLocked(false);
          }
        }
      ]);
    },
    [executeDraw, getSeatPos, isMultiplayer, isSpectator, lang, mySeatIndex, schedule, showBubble, showCallout, spawnShockwave]
  );

  // User clicks a card
  const handleUserCardClick = useCallback(
    (card: UnoCard) => {
      if (isSpectator || isRoundOver || isLocked || currentTurn !== 0) return;
      const top = discardStack[0]?.card;
      if (!top || !canPlayUnoCard(card, top, activeColor, pendingPenalty)) {
        sound.playCardHover();
        return;
      }

      const btn = handCardRefs.current.get(card.id) || null;
      const startPos = getRectCenter(btn, window.innerWidth / 2, window.innerHeight - 110);

      if (card.color === 'wild') {
        sound.playClick();
        setPendingWildCard({ card, startPos });
        return;
      }
      executePlay(0, card, undefined, startPos, isMultiplayer);
    },
    [activeColor, currentTurn, discardStack, executePlay, isLocked, isMultiplayer, isRoundOver, isSpectator, pendingPenalty]
  );

  // User clicks draw pile
  const handleUserDrawClick = useCallback(() => {
    if (isSpectator || isRoundOver || isLocked || currentTurn !== 0) return;
    const count = pendingPenalty > 0 ? pendingPenalty : 1;
    executeDraw(0, count, true, isMultiplayer);
  }, [currentTurn, executeDraw, isLocked, isMultiplayer, isRoundOver, isSpectator, pendingPenalty]);

  // Auto-draw +2 / +4 penalty if user has no counter card in hand
  useEffect(() => {
    if (isSpectator || isRoundOver || isLocked || currentTurn !== 0) return;
    if (pendingPenalty <= 0) return;
    const top = discardStack[0]?.card;
    if (!top) return;
    const myHand = players[0]?.hand || [];
    const canCounter = myHand.some((c) => canPlayUnoCard(c, top, activeColor, pendingPenalty));
    if (canCounter) return;

    const tid = schedule(() => {
      if (isRoundOverRef.current || isLockedRef.current || currentTurnRef.current !== 0) return;
      if (pendingPenaltyRef.current <= 0) return;
      showBubble(0, `+${pendingPenaltyRef.current}!`);
      executeDraw(0, pendingPenaltyRef.current, true, isMultiplayer);
    }, 550);
    return () => window.clearTimeout(tid);
  }, [activeColor, currentTurn, discardStack, executeDraw, isLocked, isMultiplayer, isRoundOver, isSpectator, pendingPenalty, players, schedule, showBubble]);

  // Bot turn AI loop
  useEffect(() => {
    if (isRoundOver || isLocked) return;
    const actor = players[currentTurn];
    if (!actor || !actor.isAI) return;
    if (isMultiplayer && !isHost) return;

    const top = discardStack[0]?.card;
    if (!top) return;

    const delay = 650 + Math.floor(Math.random() * 350);
    const tid = schedule(() => {
      if (isRoundOverRef.current || isLockedRef.current || currentTurnRef.current !== currentTurn) return;
      const decision = getBotUnoPlay(actor.hand, top, activeColorRef.current, pendingPenaltyRef.current);
      if (decision.cardToPlay) {
        executePlay(currentTurn, decision.cardToPlay, decision.chosenWildColor, undefined, isMultiplayer);
      } else {
        const count = pendingPenaltyRef.current > 0 ? pendingPenaltyRef.current : 1;
        executeDraw(currentTurn, count, true, isMultiplayer);
      }
    }, delay);

    return () => window.clearTimeout(tid);
  }, [currentTurn, discardStack, executeDraw, executePlay, isHost, isLocked, isMultiplayer, isRoundOver, players, schedule]);

  // Online 15-second turn timer + AFK auto-draw (including Host fallback for backgrounded remote Guests)
  useEffect(() => {
    if (!isMultiplayer || isRoundOver) return;
    setTurnSecondsLeft(15);
    const iv = window.setInterval(() => {
      setTurnSecondsLeft((prev) => {
        if (prev <= 1) {
          if (currentTurnRef.current === 0 && !isLockedRef.current && !isSpectator) {
            const count = pendingPenaltyRef.current > 0 ? pendingPenaltyRef.current : 1;
            executeDraw(0, count, true, true);
          } else if (isHost && currentTurnRef.current !== 0 && !isLockedRef.current) {
            const stalledSeat = currentTurnRef.current;
            const stalledPlayer = playersRef.current[stalledSeat];
            if (stalledPlayer && !stalledPlayer.isAI) {
              schedule(() => {
                if (
                  !isRoundOverRef.current &&
                  !isLockedRef.current &&
                  currentTurnRef.current === stalledSeat
                ) {
                  const count = pendingPenaltyRef.current > 0 ? pendingPenaltyRef.current : 1;
                  executeDraw(stalledSeat, count, true, true);
                }
              }, 2200);
            }
          }
          return 15;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, [currentTurn, executeDraw, isHost, isMultiplayer, isRoundOver, isSpectator, schedule]);

  // Flush queued remote KROMA actions FIFO as soon as local flights/deals unlock
  useEffect(() => {
    if (!isMultiplayer || isLocked || isRoundOver) return;
    if (pendingRemoteActionsRef.current.length === 0) return;
    const next = pendingRemoteActionsRef.current.shift();
    if (!next) return;
    if (next.kind === 'play') {
      const card = next.card || playersRef.current[next.relSeat]?.hand.find((c) => c.id === next.cardId);
      if (card) {
        executePlay(next.relSeat, card, next.chosenColor, undefined, false);
      }
    } else {
      executeDraw(next.relSeat, next.count, next.advanceTurn, false);
    }
  }, [isMultiplayer, isLocked, isRoundOver, players, executePlay, executeDraw]);

  // Multiplayer incoming events
  useEffect(() => {
    if (!isMultiplayer) return;
    return multiplayerManager.onEvent((ev) => {
      if (ev.type === 'MP_UNO_PLAY_CARD') {
        if (ev.senderPeerId === multiplayerManager.instanceId) return;
        const relSeat = (ev.seatIndex - mySeatIndex + 4) % 4;
        if (isLockedRef.current) {
          pendingRemoteActionsRef.current.push({
            kind: 'play',
            relSeat,
            cardId: ev.cardId,
            card: ev.card,
            chosenColor: ev.chosenColor as UnoColor | undefined
          });
          return;
        }
        const card = ev.card || playersRef.current[relSeat]?.hand.find((c) => c.id === ev.cardId);
        if (card) {
          executePlay(relSeat, card, ev.chosenColor as UnoColor | undefined, undefined, false);
        }
      } else if (ev.type === 'MP_UNO_DRAW_CARD') {
        if (ev.senderPeerId === multiplayerManager.instanceId) return;
        const relSeat = (ev.seatIndex - mySeatIndex + 4) % 4;
        const count = Math.max(1, ev.count || 1);
        const shouldAdvance = ev.advanceTurn !== false;
        if (isLockedRef.current) {
          pendingRemoteActionsRef.current.push({
            kind: 'draw',
            relSeat,
            count,
            advanceTurn: shouldAdvance
          });
          return;
        }
        executeDraw(relSeat, count, shouldAdvance, false);
      } else if (ev.type === 'MP_UNO_CALL_UNO') {
        if (ev.senderPeerId === multiplayerManager.instanceId) return;
        const relSeat = (ev.seatIndex - mySeatIndex + 4) % 4;
        sound.playUnoShout();
        showBubble(relSeat, 'KROMA!');
        showCallout('KROMA!', '#fbbf24');
      } else if (ev.type === 'MP_UNO_NEXT_ROUND') {
        startNewRound(ev.seedUnoDeck);
      } else if (ev.type === 'MP_EMOTE') {
        if (ev.senderPeerId === multiplayerManager.instanceId) return;
        const relSeat = (ev.seatIndex - mySeatIndex + 4) % 4;
        showBubble(relSeat, ev.emoji);
      } else if (ev.type === 'MP_BOT_TAKEOVER') {
        const relSeat = (ev.seatIndex - mySeatIndex + 4) % 4;
        setPlayers((prev) =>
          prev.map((p, i) => (i === relSeat ? { ...p, isAI: true, name: ev.botName } : p))
        );
      } else if (ev.type === 'PEER_DISCONNECTED') {
        if (isRoundOverRef.current) return;
        const hostSlot = mpSlots?.find((s) => s.isHost || s.seatIndex === 0);
        if (!isHost && (!ev.peerId || (hostSlot && ev.peerId === hostSlot.peerId))) {
          setHostAbortReason(
            lang === 'tr'
              ? 'Oda kurucusu bağlantıyı kesti.'
              : 'The room host disconnected.'
          );
        }
      } else if (ev.type === 'MP_MATCH_ABORTED') {
        if (isRoundOverRef.current) return;
        if (ev.gameType && ev.gameType !== 'uno') return;
        const hostSlot = mpSlots?.find((s) => s.isHost || s.seatIndex === 0);
        const leaverSlot = ev.senderPeerId ? mpSlots?.find((s) => s.peerId === ev.senderPeerId) : undefined;
        if (leaverSlot && !leaverSlot.isHost && isHost) {
          const relSeat = (leaverSlot.seatIndex - mySeatIndex + 4) % 4;
          const botName = `${leaverSlot.name} (Bot)`;
          setPlayers((prev) =>
            prev.map((p, i) => (i === relSeat ? { ...p, isAI: true, name: botName } : p))
          );
          multiplayerManager.send({
            type: 'MP_BOT_TAKEOVER',
            seatIndex: leaverSlot.seatIndex,
            botName,
            botAvatar: '🤖',
            botAvatarId: leaverSlot.avatarId || 'lion',
            senderPeerId: multiplayerManager.instanceId
          });
          return;
        }
        if (!isHost && (!leaverSlot || (hostSlot && leaverSlot.peerId === hostSlot.peerId))) {
          setHostAbortReason(
            lang === 'tr'
              ? `${ev.senderName || 'Oda kurucusu'} oyundan ayrıldı.`
              : `${ev.senderName || 'Room host'} left the match.`
          );
        }
      }
    });
  }, [executeDraw, executePlay, isHost, isMultiplayer, lang, mpSlots, mySeatIndex, showBubble, showCallout, startNewRound]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pendingWildCard || isRoundOver || isLocked || currentTurn !== 0) return;
      if (e.key === 'd' || e.key === 'D') {
        handleUserDrawClick();
        return;
      }
      if (e.key === 'k' || e.key === 'K' || e.key === 'u' || e.key === 'U') {
        if ((players[0]?.hand.length || 0) <= 2 && !kromaCalledRef.current) {
          sound.playUnoShout();
          setKromaCalled(true);
          showCallout('KROMA!', '#fbbf24');
          if (isMultiplayer) {
            multiplayerManager.send({
              type: 'MP_UNO_CALL_UNO',
              seatIndex: mySeatIndex,
              senderPeerId: multiplayerManager.instanceId
            });
          }
        }
        return;
      }
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= 9) {
        const card = players[0]?.hand[num - 1];
        if (card) handleUserCardClick(card);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentTurn, handleUserCardClick, handleUserDrawClick, isLocked, isRoundOver, pendingWildCard, players, showCallout]);

  const theme = KROMA_THEMES[activeColor];
  const lowQuality = graphicsQuality === 'low';
  const myRankBadge = useMemo(() => {
    void isRoundOver;
    return getRankTierInfo(getUserProfile().elo ?? 0).badge;
  }, [isRoundOver]);
  const setSeatRef1 = useCallback((el: HTMLDivElement | null) => {
    seatElRefs.current[1] = el;
  }, []);
  const setSeatRef2 = useCallback((el: HTMLDivElement | null) => {
    seatElRefs.current[2] = el;
  }, []);
  const setSeatRef3 = useCallback((el: HTMLDivElement | null) => {
    seatElRefs.current[3] = el;
  }, []);
  const topDiscard = discardStack[0]?.card;
  const userHand = useMemo(
    () => (players[0]?.hand || []).filter((c) => !inFlightIds.has(c.id)),
    [players, inFlightIds]
  );
  const isUserTurn = currentTurn === 0 && !isRoundOver && !isSpectator && !isLocked;

  const handlePlayAgain = () => {
    sound.playClick();
    if (isMultiplayer && isHost) {
      const freshDeck = shuffleUnoDeck(createUnoDeck());
      multiplayerManager.send({
        type: 'MP_UNO_NEXT_ROUND',
        seedUnoDeck: freshDeck,
        startingTurnSeat: 0,
        senderPeerId: multiplayerManager.instanceId
      });
      startNewRound(freshDeck);
    } else if (isMultiplayer && !isHost) {
      showCallout(
        lang === 'tr' ? 'KURUCU BEKLENİYOR...' : 'WAITING FOR HOST...',
        '#fbbf24'
      );
    } else {
      startNewRound();
    }
  };

  const handleExit = () => {
    sound.playClick();
    clearAllTimers();
    if (isMultiplayer) {
      try {
        if (!isSpectator && !isRoundOverRef.current) {
          multiplayerManager.send({
            type: 'MP_MATCH_ABORTED',
            gameType: 'uno',
            reason: 'surrender',
            senderName: getUserProfile().name,
            senderPeerId: multiplayerManager.instanceId
          });
        }
        multiplayerManager.leaveRoom(false);
      } catch {}
    }
    onExitToMenu();
  };

  return (
    <div
      className="relative w-full h-[100dvh] overflow-hidden select-none transition-all duration-700"
      style={{ background: theme.bgGradient }}
    >
      <AmbientParticles
        theme="uno"
        unoColor={activeColor === 'wild' ? 'blue' : activeColor}
        quality={graphicsQuality}
      />

      {/* Top HUD */}
      <header className="absolute top-0 inset-x-0 z-30 flex items-center justify-between px-4 py-3">
        <button
          type="button"
          onClick={handleExit}
          className="inline-flex items-center gap-2 rounded-xl bg-black/45 hover:bg-black/65 border border-white/10 px-3.5 py-2 text-xs font-bold text-white/85 backdrop-blur-md transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">{lang === 'en' ? 'Menu' : 'Menü'}</span>
        </button>

        {/* Active Color Pill + Online 15s Timer */}
        <div className="flex items-center gap-2">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 backdrop-blur-md text-xs font-bold transition-all duration-500 ${theme.pillClass}`}
          >
            <span className={`w-2.5 h-2.5 rounded-full ${theme.dotClass}`} />
            <span className="tracking-wide uppercase">KROMA</span>
            <span className="opacity-50">·</span>
            <span>{getKromaColorLabel(activeColor, lang)}</span>
          </div>
          {isMultiplayer && !isRoundOver && (
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold border backdrop-blur-md ${
                turnSecondsLeft <= 5
                  ? 'bg-rose-500/25 text-rose-200 border-rose-400/50 animate-pulse'
                  : 'bg-black/45 text-white/80 border-white/15'
              }`}
            >
              {turnSecondsLeft}s
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isMultiplayer && !isSpectator && <VoiceChatBar isMultiplayer={true} />}
          <button
            type="button"
            onClick={() => {
              const next = !soundOn;
              sound.setEnabled(next);
              setSoundOn(next);
            }}
            aria-label="Toggle sound"
            className="w-9 h-9 rounded-xl bg-black/45 hover:bg-black/65 border border-white/10 flex items-center justify-center text-white/80 backdrop-blur-md transition-colors cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-white/40" />}
          </button>
        </div>
      </header>

      {/* 3 Opponent Perimeter Seats */}
      {players[1] && (
        <KromaSeat
          player={players[1]}
          position="right"
          isTurn={currentTurn === 1 && !isRoundOver}
          accentHex={theme.hex}
          bubble={bubbles[1]}
          lowQuality={lowQuality}
          seatRef={setSeatRef1}
        />
      )}
      {players[2] && (
        <KromaSeat
          player={players[2]}
          position="top"
          isTurn={currentTurn === 2 && !isRoundOver}
          accentHex={theme.hex}
          bubble={bubbles[2]}
          lowQuality={lowQuality}
          seatRef={setSeatRef2}
        />
      )}
      {players[3] && (
        <KromaSeat
          player={players[3]}
          position="left"
          isTurn={currentTurn === 3 && !isRoundOver}
          accentHex={theme.hex}
          bubble={bubbles[3]}
          lowQuality={lowQuality}
          seatRef={setSeatRef3}
        />
      )}

      {/* Center Arena: Translucent Orbital Direction Arrows + Draw Pile + Discard Stack */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className="relative w-[320px] h-[320px] sm:w-[400px] sm:h-[400px] rounded-full flex items-center justify-center transition-all duration-700"
          style={{
            border: `2px dashed ${theme.ringRgba}`,
            boxShadow: `inset 0 0 70px ${theme.glowRgba}, 0 0 60px ${theme.glowRgba}`
          }}
        >
          {/* Translucent Rotating Direction Arrows */}
          <OrbitalDirectionArrows direction={direction} colorHex={theme.hex} />

          {/* Stacking Penalty Badge */}
          {pendingPenalty > 0 && (
            <div className="absolute -top-12 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-gradient-to-r from-orange-500 to-rose-600 text-white font-black text-sm shadow-[0_0_25px_rgba(244,63,94,0.7)] flex items-center gap-1.5 animate-bounce">
              <Flame className="w-4 h-4 fill-current" />
              <span>+{pendingPenalty}</span>
            </div>
          )}

          {/* Action Callout */}
          {callout && (
            <div
              key={callout.key}
              style={{ color: callout.colorHex, textShadow: `0 0 24px ${callout.colorHex}` }}
              className="absolute -bottom-11 left-1/2 -translate-x-1/2 text-lg sm:text-2xl font-black tracking-wider uppercase whitespace-nowrap animate-in zoom-in-75 fade-in duration-200"
            >
              {callout.text}
            </div>
          )}

          {/* Center Piles */}
          <div className="flex items-center gap-6 sm:gap-10 pointer-events-auto z-10">
            {/* Draw Pile */}
            <div ref={drawElRef} className="relative flex flex-col items-center">
              <button
                type="button"
                disabled={!isUserTurn}
                onClick={handleUserDrawClick}
                className={`relative transition-transform duration-200 cursor-pointer disabled:cursor-default ${
                  isUserTurn ? 'hover:scale-105 active:scale-95 ring-2 ring-white/35 rounded-xl' : 'opacity-90'
                }`}
              >
                <UnoCardBack size="md" />
              </button>
              <span className="mt-1.5 text-[10px] font-mono font-bold text-white/55 bg-black/45 px-2 py-0.5 rounded-full">
                {drawPile.length}
              </span>
            </div>

            {/* Discard Stack */}
            <div
              ref={discardElRef}
              className="relative w-20 h-[116px] sm:w-24 sm:h-[140px] flex items-center justify-center"
            >
              {discardStack
                .slice(0, 4)
                .reverse()
                .map((item, idx) => (
                  <div
                    key={`${item.card.id}-${idx}`}
                    style={{
                      position: 'absolute',
                      transform: `translate3d(${item.offsetX}px, ${item.offsetY}px, 0) rotate(${item.rotation}deg)`
                    }}
                  >
                    <UnoCardView card={item.card} size="md" />
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom User Area: Lifts UP on your turn, tucks DOWN slightly when waiting */}
      <div className="absolute bottom-0 inset-x-0 z-30 flex flex-col items-center pb-3 sm:pb-4 px-3">
        <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
          <div
            className={`inline-flex items-center gap-2 rounded-2xl px-3 py-1.5 backdrop-blur-md border transition-all duration-300 ${
              isUserTurn
                ? 'bg-slate-900/95 scale-105'
                : 'bg-slate-950/65 border-white/10 opacity-75'
            }`}
            style={
              isUserTurn
                ? { borderColor: theme.hex, boxShadow: `0 0 24px ${theme.hex}66` }
                : undefined
            }
          >
            <AvatarBadge
              avatarId={players[0]?.avatarId || 'wolf'}
              customAvatarUrl={players[0]?.customAvatarUrl}
              size="xs"
            />
            <span className="text-xs font-bold text-white">{players[0]?.name}</span>
            <span className="text-xs" title="DP Lig">
              {myRankBadge}
            </span>
            {isUserTurn && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                <Sparkles className="w-3 h-3" />
                {lang === 'en' ? 'Your turn' : 'Sıra sende'}
              </span>
            )}
          </div>

          {!isSpectator && userHand.length <= 2 && userHand.length > 0 && !isRoundOver && (
            <button
              type="button"
              onClick={() => {
                sound.playUnoShout();
                setKromaCalled(true);
                showCallout('KROMA!', '#fbbf24');
                if (isMultiplayer) {
                  multiplayerManager.send({
                    type: 'MP_UNO_CALL_UNO',
                    seatIndex: mySeatIndex,
                    senderPeerId: multiplayerManager.instanceId
                  });
                }
              }}
              className={`px-3.5 py-1.5 rounded-2xl text-xs font-black tracking-wider transition-all cursor-pointer ${
                kromaCalled
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                  : 'bg-amber-400 hover:bg-amber-300 text-neutral-950 shadow-lg animate-pulse'
              }`}
            >
              {kromaCalled ? '✓ KROMA!' : 'KROMA!'}
            </button>
          )}

          <div className="hidden sm:flex items-center gap-1 rounded-2xl bg-black/40 border border-white/10 px-1.5 py-1 backdrop-blur-md">
            {['👏', '🔥', '😂', '😎', '😱'].map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  sound.playClick();
                  showBubble(0, emoji);
                  if (isMultiplayer) {
                    multiplayerManager.send({
                      type: 'MP_EMOTE',
                      seatIndex: mySeatIndex,
                      emoji,
                      senderPeerId: multiplayerManager.instanceId
                    });
                  }
                }}
                className="w-7 h-7 rounded-lg hover:bg-white/15 flex items-center justify-center text-sm transition-transform hover:scale-110 cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        {/* Fanned Hand: drops down slightly when NOT your turn, stays 100% opaque, dynamically tightens on 9+ cards */}
        <div
          ref={userHandElRef}
          className={`relative flex items-end max-w-full overflow-x-auto px-6 pt-8 pb-1 min-h-[154px] transition-transform duration-300 ease-out ${
            isUserTurn
              ? 'translate-y-0 scale-100'
              : 'translate-y-7 sm:translate-y-9 scale-[0.96]'
          }`}
        >
          <div
            className={`flex items-end mx-auto ${
              userHand.length >= 13
                ? '-space-x-10 sm:-space-x-9'
                : userHand.length >= 9
                  ? '-space-x-8 sm:-space-x-7'
                  : '-space-x-6 sm:-space-x-5'
            }`}
          >
            {userHand.map((card, idx) => {
              const playable =
                isUserTurn &&
                Boolean(topDiscard && canPlayUnoCard(card, topDiscard, activeColor, pendingPenalty));
              const mid = (userHand.length - 1) / 2;
              const angle = Math.max(-14, Math.min(14, (idx - mid) * (userHand.length > 10 ? 1.5 : 2.4)));
              // Playable cards step 1 notch UP when it's your turn so valid moves stand out immediately
              const baseY = Math.abs(idx - mid) * (userHand.length > 10 ? 1.2 : 2) - (playable ? 18 : 0);
              return (
                <div
                  key={card.id}
                  style={{
                    transform: `translateY(${baseY}px) rotate(${angle}deg)`,
                    zIndex: idx + 1
                  }}
                  className={`relative shrink-0 transition-transform duration-200 ${
                    playable ? 'hover:z-40' : ''
                  }`}
                >
                  <button
                    ref={(el) => {
                      if (el) handCardRefs.current.set(card.id, el);
                      else handCardRefs.current.delete(card.id);
                    }}
                    type="button"
                    disabled={!playable}
                    onClick={() => handleUserCardClick(card)}
                    className={`block transition-transform duration-200 focus:outline-none ${
                      playable
                        ? 'hover:-translate-y-4 hover:scale-105 active:scale-95 cursor-pointer'
                        : 'cursor-default'
                    }`}
                  >
                    <UnoCardView
                      card={card}
                      size="md"
                      isPlayable={playable}
                      shortcutKey={idx < 9 ? String(idx + 1) : undefined}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Zero-Teleport WAAPI Flight & Shockwave Layer */}
      <KromaFlightLayer flights={flights} shockwaves={shockwaves} />

      {/* Chromatic Wild Color Picker */}
      <KromaColorWheel
        isOpen={Boolean(pendingWildCard)}
        lang={lang}
        onSelectColor={(chosen) => {
          if (!pendingWildCard) return;
          const { card, startPos } = pendingWildCard;
          setPendingWildCard(null);
          executePlay(0, card, chosen, startPos, isMultiplayer);
        }}
      />

      {/* Round Over / Victory Modal */}
      <KromaRoundOver
        isOpen={isRoundOver}
        winner={winner}
        players={players}
        dpDelta={lastDpDelta}
        lang={lang}
        canRestart={!isMultiplayer || isHost}
        onPlayAgain={handlePlayAgain}
        onExitToMenu={handleExit}
      />

      {/* Host Disconnect / Match Aborted Overlay */}
      {hostAbortReason && !isRoundOver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0c0f14] border border-white/15 p-6 text-center space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-white">
              {lang === 'tr' ? 'Maç Sonlandı' : 'Match Ended'}
            </h3>
            <p className="text-sm text-white/70">{hostAbortReason}</p>
            <button
              type="button"
              onClick={handleExit}
              className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-sm py-3 transition-colors cursor-pointer"
            >
              {lang === 'tr' ? 'Ana Menüye Dön' : 'Back to Menu'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
