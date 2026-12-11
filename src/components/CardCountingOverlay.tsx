/**
 * CardCountingOverlay.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Otantik Pişti 52 Fiziksel Kart Masa İçi Canlı Sayım Sistemi:
 *
 * 1. SIFIR PENCERE / SIFIR KARARTMA: Oyun alanı, çuha ve masa olduğu gibi kalır (`pointer-events-none`).
 * 2. MEVCUT DESTEDEN SÜZÜLÜŞ (Zero-Teleportation Physical Glide):
 *    2 kişilik oyunda toplanan deste (`tableRefs.collectedEls`) gizlenmez; kartlar tek tek
 *    mevcut deste konumundan (`collectedEls`) kalkıp 3B olarak ters dönerek (`CardBackSurface` -> `CardFrontSurface`)
 *    sayım alanındaki "Sayılmış" veya "Puanlar" yuvasına süzülür.
 * 3. DÜZ METİN VE ROZETLER (Zero Inversion):
 *    Tüm isim, skor, rozet ve sayaç metinleri ekrana göre %100 DÜZ (0°) okunur.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React, { useEffect, useRef, useState, useCallback, useLayoutEffect } from 'react';
import { Card, OnTableCountState, TableTheme, Player } from '../types/game';
import { CardFrontSurface, CardBackSurface } from './CardView';
import { AvatarBadge } from './AvatarBadge';
import { DetailedRoundScore } from '../core/rules';
import type { TableDomRefs } from './TableSurface';
import { RotateCcw, ArrowRight, Trophy, Home, UserPlus, Check } from 'lucide-react';
import { friendNetwork } from '../features/friends/friendNetwork';
import { getLanguage, onLanguageChange, translations, Language } from '../utils/i18n';
import { sound } from '../core/audio/soundEngine';
import { motion } from '../motion/config';
import { getUserProfile } from '../features/profile/profileManager';

/** The end-of-round count runs at half the previous speed for clear readability. */
const COUNT_SPEEDUP = 3;
/** The gather flight into the team decks is scaled proportionally. */
const GATHER_SPEEDUP = 1.7;

interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface FlippingCardFlight {
  card: Card;
  index: number;
  isPoint: boolean;
  startRect: RectBox;
  targetRect: RectBox;
  targetRotation?: number;
}

interface FlyingCountCardProps {
  flight: FlippingCardFlight;
  cardBack: string;
  theme: TableTheme;
  durationMs: number;
  pointBadgeClass: string;
}

const FlyingCountCard: React.FC<FlyingCountCardProps> = ({
  flight,
  cardBack,
  theme,
  durationMs,
  pointBadgeClass
}) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const outerEl = outerRef.current;
    const innerEl = innerRef.current;
    if (!outerEl || !innerEl) return;

    const dx = flight.targetRect.left - flight.startRect.left;
    const dy = flight.targetRect.top - flight.startRect.top;
    const targetRot = flight.targetRotation || 0;
    const reduced = motion.prefersReducedMotion();

    // A real dealer lifts the card well above the felt, flips it in the air and
    // lets it settle — no bounce, no wobble, just a soft deceleration.
    const lift = Math.min(104, Math.max(56, Math.hypot(dx, dy) * 0.16));
    const duration = reduced ? 1 : durationMs;

    const outerAnim = outerEl.animate(
      [
        { transform: 'translate3d(0px, 0px, 0px) scale(1) rotate(0deg)' },
        {
          transform: `translate3d(${dx * 0.5}px, ${dy * 0.5 - lift}px, 0px) scale(1.14) rotate(${targetRot * 0.5}deg)`,
          offset: 0.42
        },
        {
          transform: `translate3d(${dx * 0.88}px, ${dy * 0.88 - lift * 0.16}px, 0px) scale(1.04) rotate(${targetRot * 0.86}deg)`,
          offset: 0.82
        },
        { transform: `translate3d(${dx}px, ${dy}px, 0px) scale(1) rotate(${targetRot}deg)` }
      ],
      {
        duration,
        easing: 'cubic-bezier(0.22, 0.68, 0.14, 1)',
        fill: 'forwards'
      }
    );

    // Flip mid-air: the face is revealed while the card glides toward the slot.
    const innerAnim = innerEl.animate(
      [
        { transform: 'rotateY(0deg)' },
        { transform: 'rotateY(180deg)', offset: 0.58 },
        { transform: 'rotateY(180deg)' }
      ],
      {
        duration,
        easing: 'cubic-bezier(0.45, 0, 0.25, 1)',
        fill: 'forwards'
      }
    );

    return () => {
      outerAnim.cancel();
      innerAnim.cancel();
    };
  }, [flight, durationMs]);

  return (
    <div
      ref={outerRef}
      style={{
        position: 'fixed',
        left: flight.startRect.left,
        top: flight.startRect.top,
        width: flight.startRect.width,
        height: flight.startRect.height,
        perspective: '1000px',
        zIndex: 45,
        pointerEvents: 'none',
        willChange: 'transform'
      }}
    >
      <div
        ref={innerRef}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          transformStyle: 'preserve-3d',
          willChange: 'transform'
        }}
      >
        {/* Kapalı Arka Yüz (desteden kalkarken görünür) */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(0deg)'
          }}
          className="rounded-xl overflow-hidden shadow-xl"
        >
          <CardBackSurface cardBack={cardBack} />
        </div>

        {/* Açık Ön Yüz (havada 180° döndükten sonra sayım yuvasına inerken görünür) */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)'
          }}
          className="rounded-xl overflow-hidden shadow-2xl"
        >
          <CardFrontSurface card={flight.card} theme={theme} />
          {flight.isPoint && (
            <div
              className={`absolute top-1 right-1 px-1.5 py-0.5 rounded-full font-black text-[9px] shadow-lg z-40 ${pointBadgeClass}`}
            >
              +{flight.card.basePoints}P
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface GatherFlightItem {
  id: string;
  startRect: RectBox;
  targetRect: RectBox;
  topFaceCard?: Card;
  delayMs: number;
}

const GatheringPileCard: React.FC<{
  item: GatherFlightItem;
  cardBack: string;
  theme: TableTheme;
  durationMs: number;
}> = ({ item, cardBack, theme, durationMs }) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const outerEl = outerRef.current;
    const innerEl = innerRef.current;
    if (!outerEl || !innerEl) return;

    const dx = item.targetRect.left - item.startRect.left;
    const dy = item.targetRect.top - item.startRect.top;
    const reduced = motion.prefersReducedMotion();
    const lift = Math.min(96, Math.max(48, Math.hypot(dx, dy) * 0.14));
    const duration = reduced ? 1 : durationMs;

    const outerAnim = outerEl.animate(
      [
        { transform: 'translate3d(0px, 0px, 0px) scale(1)', opacity: 1 },
        {
          transform: `translate3d(${dx * 0.48}px, ${dy * 0.48 - lift}px, 0px) scale(1.1)`,
          opacity: 1,
          offset: 0.46
        },
        {
          transform: `translate3d(${dx * 0.9}px, ${dy * 0.9 - lift * 0.14}px, 0px) scale(1.02)`,
          opacity: 1,
          offset: 0.84
        },
        { transform: `translate3d(${dx}px, ${dy}px, 0px) scale(0.97)`, opacity: 0.94 }
      ],
      {
        duration,
        delay: reduced ? 0 : item.delayMs,
        easing: 'cubic-bezier(0.22, 0.68, 0.14, 1)',
        fill: 'forwards'
      }
    );

    const innerAnim = item.topFaceCard
      ? innerEl.animate(
          [
            { transform: 'rotateY(180deg)' },
            { transform: 'rotateY(0deg)', offset: 0.6 },
            { transform: 'rotateY(0deg)' }
          ],
          {
            duration,
            delay: reduced ? 0 : item.delayMs,
            easing: 'cubic-bezier(0.45, 0, 0.25, 1)',
            fill: 'forwards'
          }
        )
      : null;

    return () => {
      outerAnim.cancel();
      innerAnim?.cancel();
    };
  }, [item, durationMs]);

  return (
    <div
      ref={outerRef}
      style={{
        position: 'fixed',
        left: item.startRect.left,
        top: item.startRect.top,
        width: item.targetRect.width,
        height: item.targetRect.height,
        perspective: '1000px',
        zIndex: 46,
        pointerEvents: 'none',
        willChange: 'transform'
      }}
    >
      <div
        ref={innerRef}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          transformStyle: 'preserve-3d',
          transform: item.topFaceCard ? 'rotateY(180deg)' : 'rotateY(0deg)',
          willChange: 'transform'
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(0deg)'
          }}
          className="rounded-xl overflow-hidden shadow-xl"
        >
          <CardBackSurface cardBack={cardBack} />
        </div>
        {item.topFaceCard && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)'
            }}
            className="rounded-xl overflow-hidden shadow-2xl border border-amber-400/80"
          >
            <CardFrontSurface card={item.topFaceCard} theme={theme} />
          </div>
        )}
      </div>
    </div>
  );
};

interface Props {
  isActive: boolean;
  countState: OnTableCountState;
  userCards: Card[];
  oppCards: Card[];
  roundScores: {
    user: DetailedRoundScore;
    opp: DetailedRoundScore;
    winner: Player | null;
    isGameOver: boolean;
  } | null;
  players: Player[];
  tableRefs?: React.MutableRefObject<TableDomRefs>;
  theme?: TableTheme;
  cardBack?: string;
  dealSpeed?: 'fast' | 'normal' | 'cinematic';
  targetScore: number;
  isMultiplayer?: boolean;
  isReadyForNextRound?: boolean;
  readySeatsCount?: number;
  totalHumanPlayersCount?: number;
  slotsReadiness?: { seatIndex: number; name: string; isReady: boolean }[];
  onNextRound?: () => void;
  onRestartGame?: () => void;
  onExitToMenu?: () => void;
  onToggleReady?: () => void;
  onSkipCounting?: () => void;
  onCountProgress?: (userCounted: number, oppCounted: number) => void;
  onCountingDone?: () => void;
}

export const CardCountingOverlay: React.FC<Props> = ({
  isActive,
  countState,
  userCards,
  oppCards,
  roundScores,
  players,
  tableRefs,
  theme = 'traditional',
  cardBack = 'classic_blue',
  dealSpeed = 'cinematic',
  targetScore,
  isMultiplayer = false,
  isReadyForNextRound = false,
  readySeatsCount = 0,
  totalHumanPlayersCount = 0,
  slotsReadiness = [],
  onNextRound,
  onRestartGame,
  onExitToMenu,
  onToggleReady,
  onSkipCounting: _onSkipCounting,
  onCountProgress,
  onCountingDone
}) => {
  const [phase, setPhase] = useState<'ready' | 'gathering' | 'counting' | 'completed'>('ready');

  // Step counter: k = 0..maxCards.
  // At step k:
  // - drawnCount = min(k, cards.length) have left the collected pile
  // - landedCount = min(max(0, k - 1), cards.length) have landed in the open/points stack
  // - card[k - 1] is currently in flight from collectedEls to open/points stack
  const [stepTick, setStepTick] = useState(0);

  const [isDone, setIsDone] = useState(false);
  const [isFast, setIsFast] = useState(false);

  const [gatherFlights, setGatherFlights] = useState<GatherFlightItem[]>([]);
  const [userFlight, setUserFlight] = useState<FlippingCardFlight | null>(null);
  const [oppFlight, setOppFlight] = useState<FlippingCardFlight | null>(null);

  const timerRef = useRef<number | null>(null);
  const startedRef = useRef(false);

  const userOpenPileRef = useRef<HTMLDivElement | null>(null);
  const oppOpenPileRef = useRef<HTMLDivElement | null>(null);
  const userPointsBoxRef = useRef<HTMLDivElement | null>(null);
  const oppPointsBoxRef = useRef<HTMLDivElement | null>(null);

  const [lang, setLang] = useState<Language>(getLanguage());
  const [friendReqSent, setFriendReqSent] = useState(false);
  useEffect(() => {
    return onLanguageChange(setLang);
  }, []);
  const t = translations[lang];

  const isFourPlayers = players.length === 4;
  const user = players[0];
  const opp = players[1];
  const isGameOver = Boolean(roundScores?.isGameOver);

  const userPistiPoints = countState.userPistiPoints ?? 0;
  const oppPistiPoints = countState.oppPistiPoints ?? 0;

  const prefersReducedMotion = motion.prefersReducedMotion();

  const baseStepDelay = Math.round(
    (dealSpeed === 'fast' ? 160 : dealSpeed === 'cinematic' ? 360 : 260) / COUNT_SPEEDUP
  );
  const stepDelay = prefersReducedMotion ? 16 : isFast ? 24 : baseStepDelay;

  const measureFlightRects = useCallback(
    (isUser: boolean, isPoint: boolean, currentPointCount: number): { startRect: RectBox; targetRect: RectBox } => {
      const defaultW = typeof window !== 'undefined' && window.innerWidth >= 640 ? 96 : 88;
      const defaultH = typeof window !== 'undefined' && window.innerWidth >= 640 ? 144 : 128;
      const centerX = typeof window !== 'undefined' ? window.innerWidth / 2 : 500;
      const centerY = typeof window !== 'undefined' ? window.innerHeight / 2 : 400;

      // Hem 2 kişilik hem 4 kişilik oyunda mevcut toplanan deste elemanından (collectedEls[0] ve sağ rakip collectedEls[1]) başla
      const oppSourceIdx = 1;
      const sourceEl = tableRefs?.current?.collectedEls?.[isUser ? 0 : oppSourceIdx];

      const openEl = isUser ? userOpenPileRef.current : oppOpenPileRef.current;
      const pointsEl = isUser ? userPointsBoxRef.current : oppPointsBoxRef.current;

      const fallbackStart: RectBox = {
        left: isUser ? centerX - 240 : isFourPlayers ? centerX + 220 : centerX - 240,
        top: isUser ? centerY + 120 : isFourPlayers ? centerY - 60 : centerY - 240,
        width: defaultW,
        height: defaultH
      };
      const fallbackOpen: RectBox = {
        left: isUser ? centerX - 110 : isFourPlayers ? centerX + 80 : centerX - 110,
        top: isUser ? centerY + 90 : isFourPlayers ? centerY - 60 : centerY - 210,
        width: defaultW,
        height: defaultH
      };

      const sRect = sourceEl?.getBoundingClientRect();
      const startRect: RectBox =
        sRect && sRect.width > 0
          ? { left: sRect.left, top: sRect.top, width: sRect.width, height: sRect.height }
          : fallbackStart;

      if (!isPoint) {
        const oRect = openEl?.getBoundingClientRect();
        const targetRect: RectBox =
          oRect && oRect.width > 0
            ? { left: oRect.left, top: oRect.top, width: oRect.width, height: oRect.height }
            : fallbackOpen;
        return { startRect, targetRect };
      }

      const pRect = pointsEl?.getBoundingClientRect();
      const overlapStep = defaultW >= 96 ? 68 : 62;
      const shiftAmount = Math.min(currentPointCount, 6) * overlapStep;
      const isRotatedOpp4P = !isUser && isFourPlayers;
      const targetRect: RectBox =
        pRect && pRect.width > 0
          ? isRotatedOpp4P
            ? {
                left: pRect.left + Math.max(0, (pRect.width - startRect.width) / 2),
                top: pRect.bottom - startRect.height - shiftAmount,
                width: startRect.width,
                height: startRect.height
              }
            : {
                left: pRect.left + shiftAmount,
                top: pRect.top,
                width: startRect.width,
                height: startRect.height
              }
          : {
              left: fallbackOpen.left + (isRotatedOpp4P ? 0 : 120 + shiftAmount),
              top: fallbackOpen.top - (isRotatedOpp4P ? shiftAmount : 0),
              width: defaultW,
              height: defaultH
            };

      return { startRect, targetRect };
    },
    [isFourPlayers, tableRefs]
  );

  // Latest-value refs so the startup effect NEVER cancels its gatherTimer/readyTimer when players/callbacks re-render
  const playersLatestRef = useRef(players);
  playersLatestRef.current = players;
  const isFourPlayersRef = useRef(isFourPlayers);
  isFourPlayersRef.current = isFourPlayers;
  const tableRefsLatestRef = useRef(tableRefs);
  tableRefsLatestRef.current = tableRefs;
  const onCountProgressRef = useRef(onCountProgress);
  onCountProgressRef.current = onCountProgress;
  const prefersReducedMotionRef = useRef(prefersReducedMotion);
  prefersReducedMotionRef.current = prefersReducedMotion;

  // Başlatma + Pişti ve 4 Kişilik Takım Destelerinin Birleşme Koreografisi (Gathering Phase)
  useEffect(() => {
    if (!isActive) {
      startedRef.current = false;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setGatherFlights([]);
      setUserFlight(null);
      setOppFlight(null);
      return;
    }

    if (startedRef.current) return;
    startedRef.current = true;

    const latestPlayers = playersLatestRef.current;
    const latestFourPlayers = isFourPlayersRef.current;
    const latestTableRefs = tableRefsLatestRef.current;
    const latestReduced = prefersReducedMotionRef.current;

    setStepTick(0);
    setIsDone(false);
    setIsFast(false);
    setUserFlight(null);
    setOppFlight(null);
    onCountProgressRef.current?.(0, 0);

    const defaultW = typeof window !== 'undefined' && window.innerWidth >= 640 ? 96 : 88;
    const defaultH = typeof window !== 'undefined' && window.innerWidth >= 640 ? 144 : 128;
    const centerX = typeof window !== 'undefined' ? window.innerWidth / 2 : 500;
    const centerY = typeof window !== 'undefined' ? window.innerHeight / 2 : 400;

    const oppSourceIdx = 1;
    const userDeckEl = latestTableRefs?.current?.collectedEls?.[0];
    const oppDeckEl = latestTableRefs?.current?.collectedEls?.[oppSourceIdx];

    const uDeckRect = userDeckEl?.getBoundingClientRect();
    const oDeckRect = oppDeckEl?.getBoundingClientRect();

    const userTargetRect: RectBox =
      uDeckRect && uDeckRect.width > 0
        ? { left: uDeckRect.left, top: uDeckRect.top, width: uDeckRect.width, height: uDeckRect.height }
        : { left: centerX - 240, top: centerY + 140, width: defaultW, height: defaultH };

    const oppTargetRect: RectBox =
      oDeckRect && oDeckRect.width > 0
        ? { left: oDeckRect.left, top: oDeckRect.top, width: oDeckRect.width, height: oDeckRect.height }
        : {
            left: latestFourPlayers ? centerX + 220 : centerX - 240,
            top: latestFourPlayers ? centerY - 60 : centerY - 240,
            width: defaultW,
            height: defaultH
          };

    const items: GatherFlightItem[] = [];

    // 1. Tüm oyuncuların Pişti yığınlarını (pistiEls) kendi takımlarının ana destesine uçur
    latestPlayers.forEach((p, idx) => {
      const pairs = p.pistiPairs || [];
      if (pairs.length > 0) {
        const pistiEl = latestTableRefs?.current?.pistiEls?.[idx];
        const pRect = pistiEl?.getBoundingClientRect();
        if (pRect && pRect.width > 0) {
          const isUserTeam = idx === 0 || (latestFourPlayers && idx === 2);
          const topPair = pairs[pairs.length - 1];
          items.push({
            id: `gather-pisti-${idx}`,
            startRect: { left: pRect.left, top: pRect.top, width: pRect.width, height: pRect.height },
            targetRect: isUserTeam ? userTargetRect : oppTargetRect,
            topFaceCard: topPair?.topCard,
            delayMs: Math.round((idx * 90) / GATHER_SPEEDUP)
          });
        }
      }
    });

    // 2. 4 Kişilik modda ortak (Koltuk 2) ve sol rakibin (Koltuk 3) toplanan destelerini ana takım destelerine (Koltuk 0 ve Koltuk 1) uçur
    if (latestFourPlayers) {
      if ((latestPlayers[2]?.collectedCards.length || 0) > 0) {
        const partnerEl = latestTableRefs?.current?.collectedEls?.[2];
        const pRect = partnerEl?.getBoundingClientRect();
        if (pRect && pRect.width > 0) {
          items.push({
            id: 'gather-team-partner-2',
            startRect: { left: pRect.left, top: pRect.top, width: pRect.width, height: pRect.height },
            targetRect: userTargetRect,
            delayMs: 32
          });
        }
      }
      if ((latestPlayers[3]?.collectedCards.length || 0) > 0) {
        const leftOppEl = latestTableRefs?.current?.collectedEls?.[3];
        const sRect = leftOppEl?.getBoundingClientRect();
        if (sRect && sRect.width > 0) {
          items.push({
            id: 'gather-team-opp-3',
            startRect: { left: sRect.left, top: sRect.top, width: sRect.width, height: sRect.height },
            targetRect: oppTargetRect,
            delayMs: 56
          });
        }
      }
    }

    if (items.length > 0 && !latestReduced) {
      setGatherFlights(items);
      setPhase('gathering');
      const gatherTimer = window.setTimeout(() => {
        setGatherFlights([]);
        setPhase('counting');
      }, Math.max(1, Math.round((1400 / GATHER_SPEEDUP) * motion.timeScale())));
      return () => window.clearTimeout(gatherTimer);
    }

    setGatherFlights([]);
    setPhase('ready');
    const readyTimer = window.setTimeout(() => {
      setPhase('counting');
    }, 80);

    return () => {
      window.clearTimeout(readyTimer);
    };
  }, [isActive]);

  // Adım adım fiziksel kart çekme ve süzülme motoru
  useEffect(() => {
    if (!isActive || phase !== 'counting' || isDone) return;

    const maxSteps = Math.max(userCards.length, oppCards.length);

    // Tüm kartlar hedefe indiyse sayımı bitir
    if (stepTick > maxSteps) {
      setPhase('completed');
      setIsDone(true);
      setUserFlight(null);
      setOppFlight(null);
      sound.playMatchPointSting();
      onCountProgress?.(userCards.length, oppCards.length);
      onCountingDone?.();
      return;
    }

    // stepTick === 0 ise ilk kartı hemen kaldır, sonraki adımları stepDelay ile ilerlet
    const delay = stepTick === 0 ? 16 : stepDelay;

    timerRef.current = window.setTimeout(() => {
      const nextTick = stepTick + 1;
      const drawIdx = nextTick - 1; // 0-tabanlı çekilen kart indeksi

      const nextUserDrawn = Math.min(nextTick, userCards.length);
      const nextOppDrawn = Math.min(nextTick, oppCards.length);
      onCountProgress?.(nextUserDrawn, nextOppDrawn);

      // Çekilen karttan önce hedefe inmiş olan değerli kart sayısı (hedef yuva kayması için)
      const userLandedPointsCount = userCards
        .slice(0, drawIdx)
        .filter(c => (c.basePoints || 0) > 0).length;
      const oppLandedPointsCount = oppCards
        .slice(0, drawIdx)
        .filter(c => (c.basePoints || 0) > 0).length;

      const uCard = drawIdx < userCards.length ? userCards[drawIdx] : null;
      const oCard = drawIdx < oppCards.length ? oppCards[drawIdx] : null;
      const isUPoint = uCard ? (uCard.basePoints || 0) > 0 : false;
      const isOPoint = oCard ? (oCard.basePoints || 0) > 0 : false;

      // Snappy rhythmic counting audio:
      if (isUPoint || isOPoint) {
        const maxPts = Math.max(uCard?.basePoints || 0, oCard?.basePoints || 0);
        sound.playPointCardChime(maxPts);
      } else if (uCard || oCard) {
        sound.playCountTick(1.0 + (drawIdx % 8) * 0.035);
      }

      if (uCard) {
        const { startRect, targetRect } = measureFlightRects(true, isUPoint, userLandedPointsCount);
        setUserFlight({
          card: uCard,
          index: drawIdx,
          isPoint: isUPoint,
          startRect,
          targetRect
        });
      } else {
        setUserFlight(null);
      }

      if (oCard) {
        const { startRect, targetRect } = measureFlightRects(false, isOPoint, oppLandedPointsCount);
        setOppFlight({
          card: oCard,
          index: drawIdx,
          isPoint: isOPoint,
          startRect,
          targetRect,
          targetRotation: isFourPlayers ? -90 : 0
        });
      } else {
        setOppFlight(null);
      }

      setStepTick(nextTick);
    }, delay);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [
    isActive,
    phase,
    stepTick,
    userCards,
    oppCards,
    stepDelay,
    isDone,
    countState.userMajority,
    measureFlightRects,
    onCountProgress,
    onCountingDone
  ]);

  // Fit both counting stations into whatever viewport we have, so labels and
  // card rows never run into the HUD, each other or the score modal.
  const oppStationRef = useRef<HTMLDivElement | null>(null);
  const userStationRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState({ scale: 1, margin: 108, bottomMargin: 108 });
  useLayoutEffect(() => {
    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const short = vh < 520;
      const margin = short ? 100 : vw < 640 ? 96 : 134;
      const bottomMargin = short ? 54 : margin;
      const modalH = short ? 0 : 240;
      const stationH = short ? 170 : 188;
      const naturalW = Math.max(
        oppStationRef.current?.offsetWidth ?? 0,
        userStationRef.current?.offsetWidth ?? 0,
        640
      );
      const byW = (vw - 24) / naturalW;
      const byH = (vh - margin - bottomMargin - modalH) / (stationH * 2);
      const scale = Math.max(0.38, Math.min(1, byW, byH));
      setFit(prev =>
        Math.abs(prev.scale - scale) < 0.005 && prev.margin === margin && prev.bottomMargin === bottomMargin ? prev : { scale, margin, bottomMargin }
      );
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isActive, stepTick]);

  if (!isActive) return null;

  // Masaya inmiş (landed) kart sayısı:
  // stepTick === 1 iken 0. kart havadadır, landed = 0'dır.
  // stepTick === 2 iken 0. kart inmiştir (landed = 1), 1. kart havadadır.
  const userLandedCount = isDone
    ? userCards.length
    : Math.min(Math.max(0, stepTick - 1), userCards.length);
  const oppLandedCount = isDone
    ? oppCards.length
    : Math.min(Math.max(0, stepTick - 1), oppCards.length);

  const userLandedCards = userCards.slice(0, userLandedCount);
  const oppLandedCards = oppCards.slice(0, oppLandedCount);

  const userPointCards = userLandedCards.filter(c => (c.basePoints || 0) > 0);
  const oppPointCards = oppLandedCards.filter(c => (c.basePoints || 0) > 0);

  const userCountedPile = userLandedCards.filter(c => (c.basePoints || 0) === 0);
  const oppCountedPile = oppLandedCards.filter(c => (c.basePoints || 0) === 0);

  const userCardScore = userPointCards.reduce((acc, c) => acc + (c.basePoints || 0), 0);
  const oppCardScore = oppPointCards.reduce((acc, c) => acc + (c.basePoints || 0), 0);

  const userTotalPts =
    userCardScore +
    userPistiPoints +
    (isDone && countState.userMajority ? 3 : 0);
  const oppTotalPts =
    oppCardScore +
    oppPistiPoints +
    (isDone && countState.oppMajority ? 3 : 0);

  const ourRoundScore = roundScores?.user.totalRoundPoints ?? userTotalPts;
  const oppRoundScore = roundScores?.opp.totalRoundPoints ?? oppTotalPts;

  const userRoundPistiPts = (roundScores?.user.pistiPoints ?? 0) + (roundScores?.user.doublePistiPoints ?? 0);
  const totalUserPistiPts = userRoundPistiPts > 0 ? userRoundPistiPts : userPistiPoints;
  const userPistiCount = isFourPlayers
    ? (players[0]?.pistiCount || 0) + (players[2]?.pistiCount || 0) + (players[0]?.doublePistiCount || 0) + (players[2]?.doublePistiCount || 0)
    : (user?.pistiCount || 0) + (user?.doublePistiCount || 0);
  const effectiveUserPistiCount = userPistiCount > 0
    ? userPistiCount
    : (totalUserPistiPts > 0 ? Math.max(1, Math.round(totalUserPistiPts / 10)) : 0);

  const oppRoundPistiPts = (roundScores?.opp.pistiPoints ?? 0) + (roundScores?.opp.doublePistiPoints ?? 0);
  const totalOppPistiPts = oppRoundPistiPts > 0 ? oppRoundPistiPts : oppPistiPoints;
  const oppPistiCount = isFourPlayers
    ? (players[1]?.pistiCount || 0) + (players[3]?.pistiCount || 0) + (players[1]?.doublePistiCount || 0) + (players[3]?.doublePistiCount || 0)
    : (opp?.pistiCount || 0) + (opp?.doublePistiCount || 0);
  const effectiveOppPistiCount = oppPistiCount > 0
    ? oppPistiCount
    : (totalOppPistiPts > 0 ? Math.max(1, Math.round(totalOppPistiPts / 10)) : 0);

  return (
    <div className="fixed inset-0 z-40 pointer-events-none select-none overflow-hidden">
      {/* ── TOP RIGHT: Minik Sayım Kontrol Butonu (Sadece Hız Değişimi, Atlama Yok) ── */}
      {!isDone && (
        <div className="absolute top-3 right-3 sm:right-6 flex items-center gap-2 pointer-events-auto z-50">
          <button
            onClick={() => setIsFast(prev => !prev)}
            className="px-3 py-1 rounded-full text-xs font-bold bg-slate-950/85 text-amber-300 border border-amber-400/50 hover:bg-slate-900 transition-all cursor-pointer shadow-lg active:scale-95"
          >
            {isFast ? t.normalSpeed : t.fastSpeed}
          </button>
        </div>
      )}

      {/* ── AŞAMA 1: PİŞTİLERİN VE TAKIM DESTELERİNİN ANA DESTEYE BİRLEŞME UÇUŞU ── */}
      {gatherFlights.map(item => (
        <GatheringPileCard
          key={item.id}
          item={item}
          cardBack={cardBack}
          theme={theme}
          durationMs={Math.max(1, Math.round((1150 / GATHER_SPEEDUP) * motion.timeScale()))}
        />
      ))}

      {/* ── AŞAMA 2: HAVADA SÜZÜLEREK 3B AÇILAN FİZİKSEL KARTLAR ── */}
      {userFlight && (
        <FlyingCountCard
          key={`user-flight-${userFlight.index}`}
          flight={userFlight}
          cardBack={cardBack}
          theme={theme}
          durationMs={Math.max(70, stepDelay + 12)}
          pointBadgeClass="bg-amber-400 text-slate-950"
        />
      )}
      {oppFlight && (
        <FlyingCountCard
          key={`opp-flight-${oppFlight.index}`}
          flight={oppFlight}
          cardBack={cardBack}
          theme={theme}
          durationMs={Math.max(70, stepDelay + 12)}
          pointBadgeClass="bg-rose-500 text-white"
        />
      )}

      {/* ── 1. RAKİBİN MASADAKİ SAYIM İSTASYONU (Pencere/Kutu Yok — Doğrudan Çuha Üzerinde) ── */}
      <div
        className={`absolute pointer-events-none z-30 transition-opacity duration-300 ${
          isFourPlayers ? 'right-4 sm:right-16 top-1/2' : 'left-1/2'
        } ${isDone ? 'opacity-35' : 'opacity-100'}`}
        style={{
          top: isFourPlayers ? undefined : fit.margin,
          transformOrigin: isFourPlayers ? 'center' : 'top center',
          transform: isFourPlayers
            ? `translateY(-50%) rotate(-90deg) scale(${fit.scale})`
            : `translateX(-50%) scale(${fit.scale})`
        }}
      >
        <div ref={oppStationRef} className="flex items-center gap-3 sm:gap-4 p-1 w-max">
          {/* Rakip Açılan Normal Deste */}
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-mono text-slate-200 mb-1 font-bold drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-sm">
              {t.countedLabel} ({oppLandedCount}/{oppCards.length})
            </span>
            <div
              ref={oppOpenPileRef}
              className="relative w-[88px] h-[128px] sm:w-24 sm:h-36 rounded-xl flex items-center justify-center border border-dashed border-white/25 bg-black/20"
            >
              {oppCountedPile.length > 0 &&
                oppCountedPile.slice(-5).map((c, idx) => {
                  const rot = ((idx * 11) % 7) - 3;
                  const ox = ((idx * 7) % 5) - 2;
                  const oy = idx * -0.8;
                  return (
                    <div
                      key={c.id}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        transform: `translate3d(${ox}px, ${oy}px, 0) rotate(${rot}deg)`
                      }}
                      className="rounded-xl overflow-hidden shadow-2xl"
                    >
                      <CardFrontSurface card={c} theme={theme} />
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Rakip Ayıklanan Değerli Puan Kartları */}
          <div className="flex flex-col items-start pl-1 sm:pl-2 min-w-[96px] sm:min-w-[140px]">
            <span className="text-[10px] font-bold text-rose-300 uppercase tracking-wider mb-1 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-sm">
              {t.pointsLabel} (+{oppCardScore}P)
            </span>
            <div
              ref={oppPointsBoxRef}
              className="relative flex items-center -space-x-5 sm:-space-x-7 min-w-[88px] min-h-[128px] sm:min-w-24 sm:min-h-36"
            >
              {oppPointCards.map((pc, idx) => (
                <div
                  key={`opp-pc-${pc.id}-${idx}`}
                  className="relative w-[88px] h-[128px] sm:w-24 sm:h-36 rounded-xl shadow-2xl border-2 border-rose-400 overflow-hidden shrink-0"
                >
                  <CardFrontSurface card={pc} theme={theme} />
                  <div className="absolute top-0 right-0 px-1.5 py-0.5 rounded-bl bg-rose-500 text-white font-black text-[10px]">
                    +{pc.basePoints}P
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Rakip Skor Özeti Rozeti (Zarif Masa Üstü Rozeti) */}
          <div className="flex flex-col items-center px-3 py-1.5 rounded-2xl bg-black/55 backdrop-blur-md border border-rose-400/50 shadow-xl min-w-[90px]">
            <span className="text-[11px] text-rose-300 font-bold truncate max-w-[120px]">
              {isFourPlayers ? t.rivalTeam : (opp?.name || t.opponent)}
            </span>
            <span className="text-xl sm:text-2xl font-black font-cyber text-rose-300">
              +{oppCardScore}P
            </span>
            {isDone && countState.oppMajority && (
              <span className="text-[10px] font-bold text-amber-300 mt-0.5">
                +3P {t.majorityWord}
              </span>
            )}
            {isDone && totalOppPistiPts > 0 && (
              <span className="text-[10px] font-bold text-rose-300 mt-0.5">
                +{totalOppPistiPts}P {effectiveOppPistiCount > 0 ? `${effectiveOppPistiCount}x ` : ''}Pişti
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── 2. MASA MERKEZİ: YENİ NESİL SKOR KARTI & SONRAKİ EL BUTONU (Atlama butonu iptal edildi) ── */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-40">
        {isDone && (
          <div className="flex flex-col items-center gap-3 p-4 sm:p-5 rounded-3xl bg-slate-950/92 backdrop-blur-xl border border-amber-400/40 shadow-[0_20px_60px_rgba(0,0,0,0.85),0_0_35px_rgba(245,158,11,0.2)] animate-in zoom-in-95 duration-200 pointer-events-auto w-[min(92vw,380px)] max-h-[calc(100dvh-16px)] overflow-y-auto short:gap-1.5 short:p-2">
            {/* Visual Score Duel Pods (Bizim Puan vs Rakibin Puanı + Altında Toplam Puan) */}
            <div className="w-full flex items-center justify-between gap-2.5 sm:gap-3">
              {/* Left Pod: Our Score */}
              <div className="flex-1 flex flex-col items-center p-2.5 sm:p-3 rounded-2xl bg-gradient-to-b from-emerald-950/70 to-slate-900/90 border border-emerald-400/40 shadow-inner">
                <div className="flex items-center gap-1.5 mb-1">
                  <AvatarBadge
                    avatarId={user?.avatarId || 'wolf'}
                    customAvatarUrl={user?.customAvatarUrl}
                    fallbackEmoji={user?.avatar || '🐺'}
                    size="xs"
                    showBorder={false}
                  />
                  <span className="text-[11px] font-bold text-emerald-200 truncate max-w-[85px]">
                    {isFourPlayers ? t.ourTeam : (user?.name || t.youLabel)}
                  </span>
                </div>
                <span className="text-2xl sm:text-3xl font-arcade text-amber-300 leading-none my-0.5 drop-shadow-[0_2px_10px_rgba(251,191,36,0.4)]">
                  +{ourRoundScore}
                </span>
                <div className="mt-1.5 px-2.5 py-0.5 rounded-full bg-black/45 border border-white/10 text-[10px] font-semibold text-slate-300">
                  {t.totalScoreLabel}:{' '}
                  <span className="text-emerald-300 font-cyber font-black">{user?.score ?? 0}</span>
                </div>
              </div>

              {/* Center VS Pill */}
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 font-black text-[11px] flex items-center justify-center shadow-[0_0_15px_rgba(245,158,11,0.5)] shrink-0">
                VS
              </div>

              {/* Right Pod: Opponent Score */}
              <div className="flex-1 flex flex-col items-center p-2.5 sm:p-3 rounded-2xl bg-gradient-to-b from-rose-950/70 to-slate-900/90 border border-rose-400/40 shadow-inner">
                <div className="flex items-center gap-1.5 mb-1">
                  <AvatarBadge
                    avatarId={opp?.avatarId || 'lion'}
                    customAvatarUrl={opp?.customAvatarUrl}
                    fallbackEmoji={opp?.avatar || '🦁'}
                    size="xs"
                    showBorder={false}
                  />
                  <span className="text-[11px] font-bold text-rose-200 truncate max-w-[85px]">
                    {isFourPlayers ? t.rivalTeam : (opp?.name || t.opponent)}
                  </span>
                </div>
                <span className="text-2xl sm:text-3xl font-arcade text-rose-300 leading-none my-0.5 drop-shadow-[0_2px_10px_rgba(251,113,133,0.4)]">
                  +{oppRoundScore}
                </span>
                <div className="mt-1.5 px-2.5 py-0.5 rounded-full bg-black/45 border border-white/10 text-[10px] font-semibold text-slate-300">
                  {t.totalScoreLabel}:{' '}
                  <span className="text-rose-300 font-cyber font-black">{opp?.score ?? 0}</span>
                </div>
              </div>
            </div>

            {/* Action Button: Next Round or Match Over */}
            {isGameOver ? (
              <div className="w-full flex flex-col items-center gap-3 animate-in fade-in zoom-in-95 duration-300">
                {/* Winner Podium Showcase */}
                <div className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-gradient-to-b from-amber-500/25 via-yellow-500/10 to-amber-950/40 border-2 border-amber-400/90 shadow-[0_0_35px_rgba(245,158,11,0.5)] w-full text-center">
                  <div className="relative">
                    <AvatarBadge
                      avatarId={roundScores?.winner?.avatarId || 'lion'}
                      customAvatarUrl={roundScores?.winner?.customAvatarUrl}
                      size="md"
                    />
                    <div className="absolute -top-2.5 -right-2 bg-amber-400 text-slate-950 text-[10px] font-black px-1.5 py-0.5 rounded-full shadow-md">
                      1.
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 text-amber-300 font-black text-xs sm:text-sm">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <span>
                      {roundScores?.winner
                        ? `${roundScores.winner.name.toUpperCase()} ${t.wonMatch}`
                        : t.matchCompleted}
                    </span>
                  </div>
                  <span className="text-[10px] text-amber-200/80 font-mono">
                    Hedef {targetScore} Puan Aşıldı
                  </span>
                  {(() => {
                    const lastMatch = getUserProfile().matchHistory?.[0];
                    if (
                      lastMatch &&
                      typeof lastMatch.dpDelta === 'number' &&
                      Date.now() - lastMatch.date < 60_000
                    ) {
                      const pos = lastMatch.dpDelta >= 0;
                      return (
                        <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-black font-mono border ${
                              pos
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                                : 'bg-rose-500/20 text-rose-300 border-rose-400/40'
                            }`}
                          >
                            {pos ? `+${lastMatch.dpDelta}` : lastMatch.dpDelta} DP
                          </span>
                          {lastMatch.firstWinBonus && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-200 border border-amber-400/40">
                              ★ {lang === 'en' ? 'First Win +15' : 'İlk Galibiyet +15'}
                            </span>
                          )}
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>

                {isMultiplayer ? (
                  <div className="w-full flex flex-col items-center gap-2">
                    {slotsReadiness.length > 0 && (
                      <div className="flex flex-wrap justify-center gap-1.5">
                        {slotsReadiness.map(slot => (
                          <div
                            key={slot.seatIndex}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 ${
                              slot.isReady
                                ? 'bg-emerald-950/90 text-emerald-300 border-emerald-400/80 shadow-[0_0_10px_rgba(52,211,153,0.35)]'
                                : 'bg-slate-900/85 text-slate-400 border-slate-700/60'
                            }`}
                          >
                            <span>{slot.isReady ? '' : ''}</span>
                            <span>{slot.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <button
                      onClick={onToggleReady}
                      className={`w-full py-2.5 rounded-2xl text-xs sm:text-sm font-black transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer shadow-xl ${
                        isReadyForNextRound
                          ? 'bg-emerald-600/90 hover:bg-emerald-500 text-white border border-emerald-300'
                          : 'bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 text-slate-950 animate-pulse'
                      }`}
                    >
                      <RotateCcw className="w-4 h-4" />
                      {isReadyForNextRound ? (
                        <span>
                          {lang === 'tr' ? 'Rövanş İçin Hazır' : 'Ready for Rematch'} ({readySeatsCount}/{totalHumanPlayersCount})
                        </span>
                      ) : (
                        <span>{lang === 'tr' ? 'Rövanş İste (Hazır)' : 'Request Rematch (Ready)'}</span>
                      )}
                    </button>
                  </div>
                ) : (
                  onRestartGame && (
                    <button
                      onClick={onRestartGame}
                      className="w-full py-2.5 rounded-2xl text-xs sm:text-sm font-black bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-500 hover:from-emerald-300 hover:to-teal-400 text-slate-950 shadow-xl cursor-pointer transition-transform active:scale-95 flex items-center justify-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{t.newMatch}</span>
                    </button>
                  )
                )}

                {isMultiplayer && (() => {
                  const oppName = opp?.name;
                  if (!oppName) return null;
                  const myProf = getUserProfile();
                  const alreadyFriend = myProf.friends?.some(
                    (f) => f.name.toLowerCase() === oppName.toLowerCase()
                  );
                  const onlineMatch = friendNetwork
                    .getOnlinePlayers()
                    .find((p) => p.name.toLowerCase() === oppName.toLowerCase());
                  if (alreadyFriend || !onlineMatch?.friendCode) return null;
                  return (
                    <button
                      type="button"
                      disabled={friendReqSent}
                      onClick={() => {
                        sound.playClick();
                        friendNetwork.sendFriendRequest({
                          friendCode: onlineMatch.friendCode,
                          name: onlineMatch.name
                        });
                        setFriendReqSent(true);
                      }}
                      className="w-full py-2 rounded-2xl text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      {friendReqSent ? <Check className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                      <span>
                        {friendReqSent
                          ? (lang === 'en' ? 'Friend Request Sent' : 'Arkadaşlık İsteği Gönderildi')
                          : (lang === 'en' ? `Add ${oppName}` : `${oppName} · Arkadaş Ekle`)}
                      </span>
                    </button>
                  );
                })()}

                {onExitToMenu && (
                  <button
                    type="button"
                    onClick={onExitToMenu}
                    className="w-full py-2 rounded-2xl text-xs font-bold bg-white/10 hover:bg-white/15 border border-white/15 text-slate-200 hover:text-white transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Home className="w-3.5 h-3.5" />
                    <span>{lang === 'en' ? 'Main Menu' : lang === 'de' ? 'Hauptmenü' : lang === 'es' ? 'Menú Principal' : 'Ana Menü'}</span>
                  </button>
                )}
              </div>
            ) : isMultiplayer ? (
              <div className="w-full flex flex-col items-center gap-2">
                {slotsReadiness.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {slotsReadiness.map(slot => (
                      <div
                        key={slot.seatIndex}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 ${
                          slot.isReady
                            ? 'bg-emerald-950/90 text-emerald-300 border-emerald-400/80 shadow-[0_0_10px_rgba(52,211,153,0.35)]'
                            : 'bg-slate-900/85 text-slate-400 border-slate-700/60'
                        }`}
                      >
                        <span>{slot.isReady ? '' : ''}</span>
                        <span>{slot.name}</span>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  onClick={onToggleReady}
                  className={`w-full py-2.5 rounded-2xl text-xs sm:text-sm font-black transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer shadow-xl ${
                    isReadyForNextRound
                      ? 'bg-emerald-600/90 hover:bg-emerald-500 text-white border border-emerald-300'
                      : 'bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 text-slate-950 animate-pulse'
                  }`}
                >
                  {isReadyForNextRound ? (
                    <>
                      <span>{t.ready}</span>
                      <span className="text-emerald-100 font-mono text-xs">
                        ({readySeatsCount}/{totalHumanPlayersCount} {t.readyRatio})
                      </span>
                    </>
                  ) : (
                    <>
                      <span>{t.startNextRoundReady}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            ) : (
              <button
                onClick={onNextRound}
                className="w-full py-2.5 rounded-2xl text-xs sm:text-sm font-black bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 shadow-[0_0_25px_rgba(245,158,11,0.45)] transition-transform active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{t.startNextRoundBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── 3. KULLANICININ MASADAKİ SAYIM İSTASYONU (Pencere/Kutu Yok — Doğrudan Çuha Üzerinde) ── */}
      <div
        className={`absolute left-1/2 pointer-events-none z-30 transition-opacity duration-300 ${isDone ? 'opacity-35' : 'opacity-100'}`}
        style={{
          bottom: fit.bottomMargin,
          transformOrigin: 'bottom center',
          transform: `translateX(-50%) scale(${fit.scale})`
        }}
      >
        <div ref={userStationRef} className="flex items-center gap-3 sm:gap-4 p-1 w-max">
          {/* Kullanıcı Açılan Normal Deste */}
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-mono text-slate-200 mb-1 font-bold drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-sm">
              {t.countedLabel} ({userLandedCount}/{userCards.length})
            </span>
            <div
              ref={userOpenPileRef}
              className="relative w-[88px] h-[128px] sm:w-24 sm:h-36 rounded-xl flex items-center justify-center border border-dashed border-white/25 bg-black/20"
            >
              {userCountedPile.length > 0 &&
                userCountedPile.slice(-5).map((c, idx) => {
                  const rot = ((idx * 11) % 7) - 3;
                  const ox = ((idx * 7) % 5) - 2;
                  const oy = idx * -0.8;
                  return (
                    <div
                      key={c.id}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        transform: `translate3d(${ox}px, ${oy}px, 0) rotate(${rot}deg)`
                      }}
                      className="rounded-xl overflow-hidden shadow-2xl"
                    >
                      <CardFrontSurface card={c} theme={theme} />
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Kullanıcı Ayıklanan Değerli Puan Kartları */}
          <div className="flex flex-col items-start pl-1 sm:pl-2 min-w-[96px] sm:min-w-[140px]">
            <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider mb-1 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-sm">
              {t.pointsLabel} (+{userCardScore}P)
            </span>
            <div
              ref={userPointsBoxRef}
              className="relative flex items-center -space-x-5 sm:-space-x-7 min-w-[88px] min-h-[128px] sm:min-w-24 sm:min-h-36"
            >
              {userPointCards.map((pc, idx) => (
                <div
                  key={`user-pc-${pc.id}-${idx}`}
                  className="relative w-[88px] h-[128px] sm:w-24 sm:h-36 rounded-xl shadow-2xl border-2 border-amber-400 overflow-hidden shrink-0"
                >
                  <CardFrontSurface card={pc} theme={theme} />
                  <div className="absolute top-0 right-0 px-1.5 py-0.5 rounded-bl bg-amber-400 text-slate-950 font-black text-[10px]">
                    +{pc.basePoints}P
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Kullanıcı Skor Özeti Rozeti (Zarif Masa Üstü Rozeti) */}
          <div className="flex flex-col items-center px-3 py-1.5 rounded-2xl bg-black/55 backdrop-blur-md border border-emerald-400/50 shadow-xl min-w-[90px]">
            <span className="text-[11px] text-emerald-300 font-bold truncate max-w-[120px]">
              {isFourPlayers ? t.ourTeam : (user?.name || t.youLabel)}
            </span>
            <span className="text-xl sm:text-2xl font-black font-cyber text-amber-300">
              +{userCardScore}P
            </span>
            {isDone && countState.userMajority && (
              <span className="text-[10px] font-bold text-emerald-300 mt-0.5">
                +3P {t.majorityWord}
              </span>
            )}
            {isDone && totalUserPistiPts > 0 && (
              <span className="text-[10px] font-bold text-amber-300 mt-0.5">
                +{totalUserPistiPts}P {effectiveUserPistiCount > 0 ? `${effectiveUserPistiCount}x ` : ''}Pişti
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
