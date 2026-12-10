/**
 * Pure Pişti play resolution: no React, no DOM, no audio. Everything the table needs to know
 * after a card lands is computed here so it can be unit-tested and reused by bots and multiplayer.
 */
import type { Card, Player, PistiPair, SlamEvent } from '../../../types/game';
import { evaluatePlay, type PlayEvaluation } from '../../../core/rules.ts';

export type PlayKind =
  | 'five_slam'
  | 'double_pisti'
  | 'pisti'
  | 'jack_sweep'
  | 'match_sweep'
  | 'placed';

export interface PlayOutcome {
  kind: PlayKind;
  evaluation: PlayEvaluation;
  /** Slam banner to show, or null for plain sweeps and placements. */
  slamType: SlamEvent['type'] | null;
  slamPoints: number;
  /** True for Pişti and Double Pişti: only the bottom card is collected, the pair is stored aside. */
  isPistiLike: boolean;
  captureLabel: string;
}

const KIND_BY_REASON: Record<PlayEvaluation['reason'], PlayKind> = {
  five_slam_instant_win: 'five_slam',
  double_pisti: 'double_pisti',
  pisti: 'pisti',
  jack_sweep: 'jack_sweep',
  match_sweep: 'match_sweep',
  placed_on_table: 'placed'
};

export function resolvePlayOutcome(
  tableBefore: Card[],
  placedCard: Card,
  fiveRuleEnabled: boolean
): PlayOutcome {
  const evaluation = evaluatePlay(tableBefore, placedCard, fiveRuleEnabled);
  const kind = KIND_BY_REASON[evaluation.reason];
  const captured = evaluation.capturedCards.length;

  switch (kind) {
    case 'five_slam':
      return { kind, evaluation, slamType: 'five_slam_instant_win', slamPoints: 0, isPistiLike: false, captureLabel: '' };
    case 'double_pisti':
      return { kind, evaluation, slamType: 'double_pisti', slamPoints: 20, isPistiLike: true, captureLabel: '🔥 +20P ÇİFTE PİŞTİ!' };
    case 'pisti':
      return { kind, evaluation, slamType: 'pisti', slamPoints: 10, isPistiLike: true, captureLabel: '🌸 +10P PİŞTİ!' };
    case 'jack_sweep':
      return { kind, evaluation, slamType: 'jack_sweep', slamPoints: 0, isPistiLike: false, captureLabel: `🃏 VALE SÜPÜRDÜ (${captured})` };
    case 'match_sweep':
      return { kind, evaluation, slamType: null, slamPoints: 0, isPistiLike: false, captureLabel: `+${captured} KART` };
    default:
      return { kind, evaluation, slamType: null, slamPoints: 0, isPistiLike: false, captureLabel: '' };
  }
}

/**
 * Applies a finished sweep to the player who made it.
 * @param pileWithPlacedCard table pile including the card that was just played (bottom card first).
 */
export function applySweepToPlayer(
  player: Player,
  pileWithPlacedCard: Card[],
  placedCard: Card,
  outcome: PlayOutcome
): Player {
  const { evaluation, isPistiLike, kind } = outcome;
  const pair: PistiPair | null = isPistiLike
    ? {
        bottomCard: { ...pileWithPlacedCard[0], faceUp: false },
        topCard: { ...placedCard, faceUp: true },
        isDouble: kind === 'double_pisti'
      }
    : null;

  return {
    ...player,
    pistiPairs: pair ? [...player.pistiPairs, pair] : player.pistiPairs,
    pistiCount: kind === 'pisti' ? player.pistiCount + 1 : player.pistiCount,
    doublePistiCount: kind === 'double_pisti' ? player.doublePistiCount + 1 : player.doublePistiCount,
    bonusPoints: player.bonusPoints || 0,
    collectedCards: isPistiLike
      ? [...player.collectedCards, pileWithPlacedCard[0]]
      : [...player.collectedCards, ...evaluation.capturedCards]
  };
}

export function nextTurnIndex(current: number, playerCount: number): number {
  return (current + 1) % playerCount;
}

export type BotReactionTrigger = 'pisti_scored' | 'pisti_suffered' | 'jack_sweep' | 'opponent_jack';

/**
 * Who should react to a play, and with which kind of line. Returns null when nobody should.
 * `speaker: 'actor'` means the player who played reacts (only bots do); `'opponent'` means a
 * bot opponent reacts to a human's play.
 */
export function pickReaction(
  outcome: PlayOutcome,
  placedCard: Card,
  actorIsAI: boolean
): { speaker: 'actor' | 'opponent'; trigger: BotReactionTrigger } | null {
  if (outcome.isPistiLike) {
    return actorIsAI
      ? { speaker: 'actor', trigger: 'pisti_scored' }
      : { speaker: 'opponent', trigger: 'pisti_suffered' };
  }
  if (placedCard.value === 11) {
    return actorIsAI
      ? { speaker: 'actor', trigger: 'jack_sweep' }
      : { speaker: 'opponent', trigger: 'opponent_jack' };
  }
  return null;
}
