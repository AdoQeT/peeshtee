import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolvePlayOutcome,
  applySweepToPlayer,
  nextTurnIndex,
  pickReaction
} from '../src/features/pisti/engine/playOutcome.ts';

const mk = (value, suit = 'hearts', n = '') => ({
  id: `${suit}-${value}${n}`, suit, value, symbol: String(value), basePoints: 0, isSpecial: false, faceUp: true
});

const player = (over = {}) => ({
  id: 'p', name: 'P', isAI: false, avatar: '', hand: [], collectedCards: [], pistiPairs: [],
  pistiCount: 0, doublePistiCount: 0, score: 0, roundScore: 0, level: 1, ...over
});

test('playOutcome: an empty table only places the card', () => {
  const out = resolvePlayOutcome([], mk(7), false);
  assert.equal(out.kind, 'placed');
  assert.equal(out.slamType, null);
  assert.equal(out.isPistiLike, false);
  assert.equal(out.evaluation.newTableCards.length, 1);
});

test('playOutcome: matching a single card reports a pişti worth 10 points', () => {
  const out = resolvePlayOutcome([mk(9, 'spades')], mk(9, 'hearts'), false);
  assert.equal(out.kind, 'pisti');
  assert.equal(out.slamType, 'pisti');
  assert.equal(out.slamPoints, 10);
  assert.equal(out.isPistiLike, true);
  assert.equal(out.evaluation.capturedCards.length, 2);
});

test('playOutcome: jack on jack is a double pişti worth 20 points', () => {
  const out = resolvePlayOutcome([mk(11, 'spades')], mk(11, 'clubs'), false);
  assert.equal(out.kind, 'double_pisti');
  assert.equal(out.slamType, 'double_pisti');
  assert.equal(out.slamPoints, 20);
});

test('playOutcome: the five rule turns five on five into an instant win', () => {
  const withRule = resolvePlayOutcome([mk(5, 'spades')], mk(5, 'clubs'), true);
  assert.equal(withRule.kind, 'five_slam');
  assert.equal(withRule.slamType, 'five_slam_instant_win');

  const withoutRule = resolvePlayOutcome([mk(5, 'spades')], mk(5, 'clubs'), false);
  assert.equal(withoutRule.kind, 'pisti');
});

test('playOutcome: a jack sweeps a mixed pile without pişti points', () => {
  const out = resolvePlayOutcome([mk(3, 'spades'), mk(4, 'spades')], mk(11, 'hearts'), false);
  assert.equal(out.kind, 'jack_sweep');
  assert.equal(out.slamPoints, 0);
  assert.equal(out.isPistiLike, false);
  assert.equal(out.evaluation.capturedCards.length, 3);
});

test('playOutcome: a value match on a mixed pile is a plain sweep', () => {
  const out = resolvePlayOutcome([mk(3, 'spades'), mk(8, 'spades')], mk(8, 'hearts'), false);
  assert.equal(out.kind, 'match_sweep');
  assert.equal(out.slamType, null);
  assert.equal(out.captureLabel, '+3 KART');
});

test('playOutcome: a sweep stores only the bottom card for a pişti', () => {
  const bottom = mk(6, 'spades');
  const placed = mk(6, 'hearts');
  const out = resolvePlayOutcome([bottom], placed, false);
  const after = applySweepToPlayer(player(), [bottom, { ...placed, faceUp: true }], placed, out);

  assert.equal(after.pistiCount, 1);
  assert.equal(after.doublePistiCount, 0);
  assert.equal(after.pistiPairs.length, 1);
  assert.equal(after.pistiPairs[0].isDouble, false);
  assert.equal(after.collectedCards.length, 1);
});

test('playOutcome: a jack sweep collects every card and increases no counter', () => {
  const pile = [mk(2, 'spades'), mk(4, 'spades')];
  const placed = mk(11, 'hearts');
  const out = resolvePlayOutcome(pile, placed, false);
  const after = applySweepToPlayer(player(), [...pile, { ...placed, faceUp: true }], placed, out);

  assert.equal(after.pistiCount, 0);
  assert.equal(after.pistiPairs.length, 0);
  assert.equal(after.collectedCards.length, 3);
});

test('playOutcome: turn order wraps around the seat count', () => {
  assert.equal(nextTurnIndex(0, 2), 1);
  assert.equal(nextTurnIndex(1, 2), 0);
  assert.equal(nextTurnIndex(3, 4), 0);
});

test('playOutcome: only bots speak for their own pişti, humans get a reaction', () => {
  const pisti = resolvePlayOutcome([mk(9, 'spades')], mk(9, 'hearts'), false);
  assert.deepEqual(pickReaction(pisti, mk(9, 'hearts'), true), { speaker: 'actor', trigger: 'pisti_scored' });
  assert.deepEqual(pickReaction(pisti, mk(9, 'hearts'), false), { speaker: 'opponent', trigger: 'pisti_suffered' });

  const placed = resolvePlayOutcome([], mk(4), false);
  assert.equal(pickReaction(placed, mk(4), false), null);
});
