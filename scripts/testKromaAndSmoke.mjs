import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnoDeck, shuffleUnoDeck, dealUnoGame } from '../src/features/uno/unoDeck.ts';
import { canPlayUnoCard, getBotUnoPlay } from '../src/features/uno/unoRules.ts';
import {
  makeBucket,
  pickRoom,
  shouldMergeInto
} from '../src/features/multiplayer/matchmakerLogic.ts';

test('KROMA 4P deal conserves all 108 cards and starts with a valid active color', () => {
  const deck = shuffleUnoDeck(createUnoDeck());
  assert.equal(deck.length, 108);

  const dealt = dealUnoGame(deck, 4);
  assert.equal(dealt.hands.length, 4);
  for (const hand of dealt.hands) {
    assert.equal(hand.length, 7);
  }
  assert.ok(dealt.initialDiscard);
  assert.equal(28 + 1 + dealt.remainingDeck.length, 108);
  assert.ok(['red', 'blue', 'green', 'yellow'].includes(dealt.initialColor));
});

test('KROMA 4P bot can play through multiple turns without stalling', () => {
  const deck = shuffleUnoDeck(createUnoDeck());
  const { hands, remainingDeck, initialDiscard, initialColor } = dealUnoGame(deck, 4);
  let activeColor = initialColor;
  let top = initialDiscard;
  let pile = [...remainingDeck];
  let penalty = 0;

  for (let turn = 0; turn < 20; turn++) {
    const seat = turn % 4;
    const play = getBotUnoPlay(hands[seat], top, activeColor, penalty);
    if (play.cardToPlay) {
      assert.equal(canPlayUnoCard(play.cardToPlay, top, activeColor, penalty), true);
      hands[seat] = hands[seat].filter((c) => c.id !== play.cardToPlay.id);
      top = play.cardToPlay;
      activeColor =
        play.cardToPlay.color === 'wild' ? play.chosenWildColor || 'red' : play.cardToPlay.color;
      if (play.cardToPlay.value === 'draw2') penalty += 2;
      else if (play.cardToPlay.value === 'wild_draw4') penalty += 4;
      else penalty = 0;
    } else {
      const drawCount = penalty > 0 ? penalty : 1;
      const drawn = pile.splice(0, drawCount);
      hands[seat].push(...drawn);
      penalty = 0;
    }
    if (hands[seat].length === 0) break;
  }
  assert.ok(['red', 'blue', 'green', 'yellow'].includes(activeColor));
});

test('2-tab smoke test: two tabs in same browser converge into one KROMA 4P room', () => {
  const bucket = makeBucket('uno', 4);
  assert.equal(bucket, 'uno_4');

  const now = Date.now();
  const tabA = {
    code: '400001',
    hostUid: 'shared-browser-uid',
    hostInstanceId: 'inst_tab_A',
    hostName: 'Player A',
    size: 4,
    filled: 1,
    elo: 0,
    createdAt: now - 500,
    lastSeen: now - 100
  };
  const tabB = {
    code: '400002',
    hostUid: 'shared-browser-uid',
    hostInstanceId: 'inst_tab_B',
    hostName: 'Player B',
    size: 4,
    filled: 1,
    elo: 0,
    createdAt: now - 200,
    lastSeen: now - 100
  };

  // Tab B picks Tab A's room despite sharing the same Firebase uid
  const picked = pickRoom([tabA, tabB], {
    now,
    excludeCodes: new Set(),
    selfUid: 'shared-browser-uid',
    selfInstanceId: 'inst_tab_B',
    myElo: 0,
    elapsedMs: 1_000
  });
  assert.equal(picked?.code, '400001');

  // If both hosted simultaneously, Tab B merges into older Tab A, never the reverse
  assert.equal(shouldMergeInto(tabB, tabA), true);
  assert.equal(shouldMergeInto(tabA, tabB), false);
});
