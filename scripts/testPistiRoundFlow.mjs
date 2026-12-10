import test from 'node:test';
import assert from 'node:assert/strict';
import { createDeck } from '../src/core/deck.ts';
import { dealNextHands, awardLeftoverToCollector, scoreRound } from '../src/features/pisti/engine/roundFlow.ts';

const mk = (value, suit = 'hearts', n = '') => ({
  id: `${suit}-${value}${n}`, suit, value, symbol: String(value), basePoints: 0, isSpecial: false, faceUp: true
});
const cards = (count, start = 3) => Array.from({ length: count }, (_, i) => mk(start + (i % 7), 'spades', `-${i}`));
const player = (over = {}) => ({
  id: 'p', name: 'P', isAI: false, avatar: '', hand: [], collectedCards: [], pistiPairs: [],
  pistiCount: 0, doublePistiCount: 0, score: 0, roundScore: 0, level: 1, ...over
});

test('roundFlow: dealing gives 4 cards per seat and shrinks the deck', () => {
  const deck = createDeck();
  const { hands, remainingDeck } = dealNextHands(deck, 4);
  assert.equal(hands.length, 4);
  assert.ok(hands.every(h => h.length === 4));
  assert.equal(remainingDeck.length, deck.length - 16);
  assert.equal(deck.length, createDeck().length, 'input deck is untouched');
  const ids = new Set([...hands.flat(), ...remainingDeck].map(c => c.id));
  assert.equal(ids.size, deck.length, 'no card is lost or duplicated');
});

test('roundFlow: a short deck deals what is left without crashing', () => {
  const { hands, remainingDeck } = dealNextHands(cards(5), 2);
  assert.deepEqual(hands.map(h => h.length), [4, 1]);
  assert.equal(remainingDeck.length, 0);
});

test('roundFlow: leftover pile goes only to the last collector', () => {
  const ps = [player(), player()];
  const out = awardLeftoverToCollector(ps, 1, [mk(9)]);
  assert.equal(out[0].collectedCards.length, 0);
  assert.equal(out[1].collectedCards.length, 1);
  assert.equal(ps[1].collectedCards.length, 0, 'input is untouched');
});

test('roundFlow: majority gives 3 points to the side with more cards only', () => {
  const r = scoreRound([player({ collectedCards: cards(30) }), player({ collectedCards: cards(22) })], 101);
  assert.equal(r.userHasMajority, true);
  assert.equal(r.oppHasMajority, false);
  assert.equal(r.userBreakdown.majorityPoints, 3);
  assert.equal(r.oppBreakdown.majorityPoints, 0);
});

test('roundFlow: equal card counts give nobody the majority', () => {
  const r = scoreRound([player({ collectedCards: cards(26) }), player({ collectedCards: cards(26) })], 101);
  assert.equal(r.userBreakdown.majorityPoints + r.oppBreakdown.majorityPoints, 0);
});

test('roundFlow: special cards and pişti points are counted', () => {
  const special = [mk(1, 'hearts'), mk(11, 'clubs'), mk(10, 'diamonds'), mk(2, 'clubs')]; // 1 + 1 + 3 + 2
  const r = scoreRound([player({ collectedCards: special, pistiCount: 1, doublePistiCount: 1 }), player()], 101);
  assert.equal(r.userBreakdown.specialCardPoints, 7);
  assert.equal(r.userPistiPoints, 30);
  assert.equal(r.userBreakdown.totalRoundPoints, 7 + 10 + 20 + 3); // +3: 4 cards vs 0 is a majority
});

test('roundFlow: scores accumulate on the running match score', () => {
  const r = scoreRound([player({ score: 50, collectedCards: cards(30) }), player({ score: 40 })], 101);
  assert.equal(r.newUserScore, 50 + r.userBreakdown.totalRoundPoints);
  assert.equal(r.newOppScore, 40 + r.oppBreakdown.totalRoundPoints);
});

test('roundFlow: match ends at the target only when scores differ', () => {
  const win = scoreRound([player({ score: 99, collectedCards: cards(30) }), player({ score: 10 })], 101);
  assert.equal(win.gameOver, true);
  assert.equal(win.userWon, true);
  const open = scoreRound([player({ score: 10, collectedCards: cards(30) }), player({ score: 10 })], 101);
  assert.equal(open.gameOver, false);
});

test('roundFlow: 25-point (or less) targets are always a single round', () => {
  assert.equal(scoreRound([player(), player()], 25).gameOver, true);
  assert.equal(scoreRound([player(), player()], 1).gameOver, true);
});

test('roundFlow: 4 players merge partners 0+2 and 1+3', () => {
  const ps = [
    player({ name: 'A', collectedCards: cards(10, 3), pistiCount: 1 }),
    player({ name: 'B', collectedCards: cards(5, 3) }),
    player({ name: 'C', collectedCards: cards(10, 3), pistiCount: 1 }),
    player({ name: 'D', collectedCards: cards(5, 3) })
  ];
  ps[2].collectedCards = ps[2].collectedCards.map(c => ({ ...c, id: c.id + 'x' }));
  ps[3].collectedCards = ps[3].collectedCards.map(c => ({ ...c, id: c.id + 'y' }));
  const r = scoreRound(ps, 101);
  assert.equal(r.userSide.name, 'A & C');
  assert.equal(r.oppSide.name, 'B & D');
  assert.equal(r.userSide.pistiCount, 2);
  assert.equal(r.userCards.length, 20);
  assert.equal(r.userHasMajority, true);
});

test('roundFlow: a pişti pair is not double counted with collected cards', () => {
  const bottom = mk(7, 'spades'); const top = mk(7, 'hearts');
  const r = scoreRound([
    player({ collectedCards: [bottom], pistiPairs: [{ bottomCard: bottom, topCard: top, isDouble: false }], pistiCount: 1 }),
    player()
  ], 101);
  assert.equal(r.userCards.length, 2);
});
