import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseAICard, getBotContextualReaction } from '../src/core/ai/bot.ts';

test('bot.ts: directly captures with matching card when available', () => {
  const hand = [
    { id: 'c1', value: 3, isSpecial: false, basePoints: 0 },
    { id: 'c2', value: 9, isSpecial: false, basePoints: 0 },
    { id: 'c3', value: 11, isSpecial: true, basePoints: 1 }
  ];
  const table = [{ id: 't1', value: 9, isSpecial: false, basePoints: 0 }];

  const chosen = chooseAICard(hand, table, [], 'hard');
  assert.equal(chosen.value, 9);
});

test('bot.ts: Jack sweeps when table is valuable or pile threshold met', () => {
  const hand = [
    { id: 'c1', value: 3, isSpecial: false, basePoints: 0 },
    { id: 'c2', value: 11, isSpecial: true, basePoints: 1 }
  ];
  // Table has diamond 10 (basePoints = 3)
  const valuableTable = [{ id: 't1', value: 10, suit: 'diamonds', isSpecial: true, basePoints: 3 }];
  const chosenWithValuable = chooseAICard(hand, valuableTable, [], 'hard');
  assert.equal(chosenWithValuable.value, 11);

  // Table has only 2 non-valuable cards -> Hard bot preserves Jack
  const smallTable = [
    { id: 't1', value: 6, isSpecial: false, basePoints: 0 },
    { id: 't2', value: 7, isSpecial: false, basePoints: 0 }
  ];
  const chosenPreserve = chooseAICard(hand, smallTable, [], 'hard');
  assert.equal(chosenPreserve.value, 3);
});

test('bot.ts: empty table discard avoids Jack and avoids high-value cards', () => {
  const hand = [
    { id: 'c1', value: 11, isSpecial: true, basePoints: 1 }, // Jack
    { id: 'c2', value: 1, isSpecial: true, basePoints: 1 }, // Ace (special)
    { id: 'c3', value: 4, isSpecial: false, basePoints: 0 } // Safe 4
  ];
  const chosen = chooseAICard(hand, [], [], 'hard');
  assert.equal(chosen.value, 4);
});

test('bot.ts: card counting on hard difficulty selects most-seen rank to prevent Pişti', () => {
  const hand = [
    { id: 'c1', value: 7, isSpecial: false, basePoints: 0 },
    { id: 'c2', value: 8, isSpecial: false, basePoints: 0 }
  ];
  const seenCards = [
    { id: 's1', value: 8 },
    { id: 's2', value: 8 },
    { id: 's3', value: 8 }
  ];
  const chosen = chooseAICard(hand, [], seenCards, 'hard');
  assert.equal(chosen.value, 8);
});

test('bot.ts: aggressive personality eagerly plays Jack on thin 2-card table', () => {
  const hand = [
    { id: 'c1', value: 3, isSpecial: false, basePoints: 0 },
    { id: 'c2', value: 11, isSpecial: true, basePoints: 1 }
  ];
  const thinTable = [
    { id: 't1', value: 6, isSpecial: false, basePoints: 0 },
    { id: 't2', value: 7, isSpecial: false, basePoints: 0 }
  ];
  const chosenAggressive = chooseAICard(hand, thinTable, [], 'medium', 'aggressive');
  assert.equal(chosenAggressive.value, 11);
});

test('bot.ts: endgame conservation holds Jack in final sub-deal for last-trick sweep', () => {
  const hand = [
    { id: 'c1', value: 4, isSpecial: false, basePoints: 0 },
    { id: 'c2', value: 11, isSpecial: true, basePoints: 1 }
  ];
  // 4 cards on table with only 1 base point — normally hard bot sweeps 4+ cards,
  // but in final sub-deal (remainingDeckCount === 0) with cards still in hand, holding Jack locks final sweep!
  const mediumPot = [
    { id: 't1', value: 1, isSpecial: true, basePoints: 1 },
    { id: 't2', value: 6, isSpecial: false, basePoints: 0 },
    { id: 't3', value: 7, isSpecial: false, basePoints: 0 },
    { id: 't4', value: 9, isSpecial: false, basePoints: 0 }
  ];
  const heldChoice = chooseAICard(hand, mediumPot, [], 'hard', 'tactician', {
    remainingDeckCount: 0
  });
  assert.equal(heldChoice.value, 4);

  // On its very last card, it plays the Jack
  const finalCardChoice = chooseAICard([hand[1]], mediumPot, [], 'hard', 'tactician', {
    remainingDeckCount: 0
  });
  assert.equal(finalCardChoice.value, 11);
});

test('bot.ts: fiveRuleEnabled prevents discarding a live 5 onto an empty table', () => {
  const hand = [
    { id: 'c5', value: 5, isSpecial: false, basePoints: 0 },
    { id: 'c6', value: 6, isSpecial: false, basePoints: 0 }
  ];
  // Even if two 5s were seen (more than 6s), 5 is still dangerous (one unseen 5 could instant-win!)
  const seen = [
    { id: 's1', value: 5 },
    { id: 's2', value: 5 }
  ];
  const chosen = chooseAICard(hand, [], seen, 'hard', 'balanced', { fiveRuleEnabled: true });
  assert.equal(chosen.value, 6);
});

test('bot.ts: contextual banter supports TR, EN, DE, and ES cleanly', () => {
  for (const lang of ['tr', 'en', 'de', 'es']) {
    const r = getBotContextualReaction('pisti_scored', 'tactician', lang);
    assert.ok(r.text.length > 5);
    assert.ok(r.emoji.length > 0);
  }
});
