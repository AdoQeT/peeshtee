import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolvePlayOutcome,
  applySweepToPlayer,
  nextTurnIndex,
  pickReaction
} from '../src/features/pisti/engine/playOutcome.ts';

const mk = (value, suit = 'hearts', faceUp = true) => ({
  id: `${suit}-${value}`, suit, value, symbol: String(value), basePoints: 0, isSpecial: false, faceUp
});
const player = () => ({
  id: 'p', name: 'P', isAI: false, avatar: '', hand: [], collectedCards: [], pistiPairs: [],
  pistiCount: 0, doublePistiCount: 0, score: 0, roundScore: 0, level: 1
});

test('engine: plain card on empty table is just placed', () => {
  const o = resolvePlayOutcome([], mk(7), false);
  assert.equal(o.kind, 'placed');
  assert.equal(o.slamType, null);
  assert.equal(o.evaluation.isSweep, false);
});

test('engine: matching single card is a Pişti worth 10', () => {
  const o = resolvePlayOutcome([mk(7, 'spades')], mk(7), false);
  assert.equal(o.kind, 'pisti');
  assert.equal(o.slamPoints, 10);
  assert.equal(o.isPistiLike, true);
});

test('engine: Jack on a single Jack is a Double Pişti worth 20', () => {
  const o = resolvePlayOutcome([mk(11, 'spades')], mk(11), false);
  assert.equal(o.kind, 'double_pisti');
  assert.equal(o.slamPoints, 20);
});

test('engine: Jack on a different single card sweeps but is not a Pişti', () => {
  const o = resolvePlayOutcome([mk(4, 'spades')], mk(11), false);
  assert.equal(o.kind, 'jack_sweep');
  assert.equal(o.isPistiLike, false);
  assert.equal(o.slamType, 'jack_sweep');
});

test('engine: match on a bigger pile is a normal sweep with a card count label', () => {
  const o = resolvePlayOutcome([mk(2), mk(9, 'clubs'), mk(7, 'spades')], mk(7, 'diamonds'), false);
  assert.equal(o.kind, 'match_sweep');
  assert.equal(o.captureLabel, '+4 KART');
});

test('engine: five on a single five wins instantly only when the rule is on', () => {
  assert.equal(resolvePlayOutcome([mk(5, 'spades')], mk(5), true).kind, 'five_slam');
  assert.equal(resolvePlayOutcome([mk(5, 'spades')], mk(5), false).kind, 'pisti');
});

test('engine: non-matching card is placed and keeps the pile', () => {
  const o = resolvePlayOutcome([mk(3), mk(9)], mk(6), false);
  assert.equal(o.kind, 'placed');
  assert.equal(o.evaluation.newTableCards.length, 3);
});

test('engine: pisti stores a face-down/face-up pair and counts once', () => {
  const bottom = mk(7, 'spades');
  const placed = mk(7);
  const o = resolvePlayOutcome([bottom], placed, false);
  const p = applySweepToPlayer(player(), [bottom, placed], placed, o);
  assert.equal(p.pistiCount, 1);
  assert.equal(p.doublePistiCount, 0);
  assert.equal(p.pistiPairs.length, 1);
  assert.equal(p.pistiPairs[0].bottomCard.faceUp, false);
  assert.equal(p.pistiPairs[0].topCard.faceUp, true);
  assert.equal(p.pistiPairs[0].isDouble, false);
  assert.deepEqual(p.collectedCards.map(c => c.id), [bottom.id]);
});

test('engine: double pisti increments only the double counter', () => {
  const bottom = mk(11, 'spades');
  const placed = mk(11);
  const o = resolvePlayOutcome([bottom], placed, false);
  const p = applySweepToPlayer(player(), [bottom, placed], placed, o);
  assert.equal(p.pistiCount, 0);
  assert.equal(p.doublePistiCount, 1);
  assert.equal(p.pistiPairs[0].isDouble, true);
});

test('engine: normal sweep collects every card and adds no pair', () => {
  const table = [mk(2), mk(9, 'clubs'), mk(7, 'spades')];
  const placed = mk(7, 'diamonds');
  const o = resolvePlayOutcome(table, placed, false);
  const p = applySweepToPlayer(player(), [...table, placed], placed, o);
  assert.equal(p.collectedCards.length, 4);
  assert.equal(p.pistiPairs.length, 0);
  assert.equal(p.pistiCount, 0);
});

test('engine: applying a sweep never mutates the input player', () => {
  const before = player();
  const snapshot = JSON.stringify(before);
  const bottom = mk(7, 'spades'); const placed = mk(7);
  applySweepToPlayer(before, [bottom, placed], placed, resolvePlayOutcome([bottom], placed, false));
  assert.equal(JSON.stringify(before), snapshot);
});

test('engine: turn order wraps for 2 and 4 players', () => {
  assert.equal(nextTurnIndex(0, 2), 1);
  assert.equal(nextTurnIndex(1, 2), 0);
  assert.equal(nextTurnIndex(3, 4), 0);
});

test('engine: reactions go to the right speaker', () => {
  const pisti = resolvePlayOutcome([mk(7, 'spades')], mk(7), false);
  assert.deepEqual(pickReaction(pisti, mk(7), true), { speaker: 'actor', trigger: 'pisti_scored' });
  assert.deepEqual(pickReaction(pisti, mk(7), false), { speaker: 'opponent', trigger: 'pisti_suffered' });
  const jack = resolvePlayOutcome([mk(4), mk(6)], mk(11), false);
  assert.deepEqual(pickReaction(jack, mk(11), false), { speaker: 'opponent', trigger: 'opponent_jack' });
  const plain = resolvePlayOutcome([mk(4), mk(6)], mk(9), false);
  assert.equal(pickReaction(plain, mk(9), true), null);
});
