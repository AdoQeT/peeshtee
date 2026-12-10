/**
 * Pure round-level Pişti logic: dealing the next hands, handing the leftover pile to the last
 * collector and scoring a finished round. No React, no timers.
 */
import type { Card, Player } from '../../../types/game';
import { calculateRoundBreakdown, type DetailedRoundScore } from '../../../core/rules.ts';

export const CARDS_PER_HAND = 4;

/** Deals CARDS_PER_HAND cards to each absolute seat, taking from the END of the deck. */
export function dealNextHands(
  deck: Card[],
  playerCount: number
): { hands: Card[][]; remainingDeck: Card[] } {
  const remainingDeck = [...deck];
  const hands: Card[][] = Array.from({ length: playerCount }, () => []);
  for (let seat = 0; seat < playerCount; seat++) {
    for (let i = 0; i < CARDS_PER_HAND; i++) {
      const card = remainingDeck.pop();
      if (card) hands[seat].push(card);
    }
  }
  return { hands, remainingDeck };
}

/** The last player to capture takes whatever is still on the table when the deck runs out. */
export function awardLeftoverToCollector(
  players: Player[],
  collectorIndex: number,
  leftover: Card[]
): Player[] {
  return players.map((p, idx) =>
    idx === collectorIndex ? { ...p, collectedCards: [...p.collectedCards, ...leftover] } : p
  );
}

/** Merges two partners (seats 0+2 or 1+3) into one scoring side. */
function mergeSide(a: Player, b: Player): Player {
  return {
    ...a,
    name: `${a.name} & ${b.name}`,
    pistiCount: a.pistiCount + b.pistiCount,
    doublePistiCount: a.doublePistiCount + b.doublePistiCount,
    bonusPoints: (a.bonusPoints || 0) + (b.bonusPoints || 0),
    pistiPairs: [...a.pistiPairs, ...b.pistiPairs],
    collectedCards: [...a.collectedCards, ...b.collectedCards]
  };
}

function uniqueCards(side: Player): Card[] {
  const raw = [
    ...side.collectedCards,
    ...(side.pistiPairs || []).flatMap(p => [p.bottomCard, p.topCard])
  ];
  return Array.from(new Map(raw.map(c => [c.id, c])).values());
}

export interface RoundScoring {
  userSide: Player;
  oppSide: Player;
  userCards: Card[];
  oppCards: Card[];
  userHasMajority: boolean;
  oppHasMajority: boolean;
  userBreakdown: DetailedRoundScore;
  oppBreakdown: DetailedRoundScore;
  newUserScore: number;
  newOppScore: number;
  gameOver: boolean;
  userWon: boolean;
  userPistiPoints: number;
  oppPistiPoints: number;
}

/** Team 0 = seats 0 (+2); team 1 = seats 1 (+3). Seats 0 and 1 carry the running match score. */
export function scoreRound(finalPlayers: Player[], targetScore: number): RoundScoring {
  const isFourP = finalPlayers.length === 4;
  const userSide = isFourP ? mergeSide(finalPlayers[0], finalPlayers[2]) : finalPlayers[0];
  const oppSide = isFourP ? mergeSide(finalPlayers[1], finalPlayers[3]) : finalPlayers[1];

  const userCards = uniqueCards(userSide);
  const oppCards = uniqueCards(oppSide);
  const userHasMajority = userCards.length > oppCards.length;
  const oppHasMajority = oppCards.length > userCards.length;

  const userBreakdown = calculateRoundBreakdown(userSide, userHasMajority);
  const oppBreakdown = calculateRoundBreakdown(oppSide, oppHasMajority);
  const newUserScore = finalPlayers[0].score + userBreakdown.totalRoundPoints;
  const newOppScore = finalPlayers[1].score + oppBreakdown.totalRoundPoints;

  // Targets of 25 or less (or the 1-round mode) are single-round matches.
  const isSingleRound = targetScore <= 25 || targetScore === 1;
  const gameOver =
    isSingleRound ||
    ((newUserScore >= targetScore || newOppScore >= targetScore) && newUserScore !== newOppScore);

  return {
    userSide,
    oppSide,
    userCards,
    oppCards,
    userHasMajority,
    oppHasMajority,
    userBreakdown,
    oppBreakdown,
    newUserScore,
    newOppScore,
    gameOver,
    userWon: newUserScore > newOppScore,
    userPistiPoints: userSide.pistiCount * 10 + userSide.doublePistiCount * 20,
    oppPistiPoints: oppSide.pistiCount * 10 + oppSide.doublePistiCount * 20
  };
}
