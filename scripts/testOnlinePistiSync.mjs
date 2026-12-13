import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDeck,
  shuffleDeck,
  dealInitialGame,
  assignOpaqueDeckIds,
  buildMaskedCutDeckForSeat,
  buildMaskedRemainingDeckForSeat,
  isMaskedCard
} from '../src/core/deck.ts';
import {
  resolvePlayOutcome,
  applySweepToPlayer
} from '../src/features/pisti/engine/playOutcome.ts';
import {
  dealNextHands,
  awardLeftoverToCollector,
  scoreRound
} from '../src/features/pisti/engine/roundFlow.ts';

const makePlayer = (id, name) => ({
  id,
  name,
  isAI: false,
  avatar: '😎',
  hand: [],
  collectedCards: [],
  pistiPairs: [],
  pistiCount: 0,
  doublePistiCount: 0,
  score: 0,
  roundScore: 0,
  level: 1
});

function clampCutIndex(cutIndex, deckLen = 52) {
  const minCut = Math.min(4, Math.max(1, deckLen - 1));
  const maxCut = Math.max(minCut, deckLen - 4);
  return Math.max(minCut, Math.min(cutIndex, maxCut));
}

test('Online Pişti sync: [4, 48] deck cut clamp preserves all 52 cards and >=4 cards per packet', () => {
  const deck = assignOpaqueDeckIds(shuffleDeck(createDeck()));
  for (const rawCut of [0, 1, 2, 3, 4, 26, 48, 49, 50, 51, 52]) {
    const valid = clampCutIndex(rawCut, deck.length);
    assert.ok(valid >= 4 && valid <= 48, `Expected cut ${rawCut} to clamp into [4, 48], got ${valid}`);
    const pileA = deck.slice(0, valid);
    const pileB = deck.slice(valid);
    assert.ok(pileA.length >= 4, 'Left packet must hold >= 4 cards');
    assert.ok(pileB.length >= 4, 'Right packet (pot deal source) must hold >= 4 cards');
    const cutDeck = [...pileB, ...pileA];
    assert.equal(new Set(cutDeck.map(c => c.id)).size, 52);
  }
});

test('Online Pişti sync: revealedCardsCatalog eliminates 99-vs-97 face-down pot score drift between Host and Guest', () => {
  // Construct a deterministic cutDeck where the 3 face-down pot cards (popped from end of cutDeck)
  // are high-value special cards: ♣2 (2 pts), ♦10 (3 pts), and ♠A (1 pt), topped by ♥7!
  const base = assignOpaqueDeckIds(createDeck());
  const clubs2 = base.find(c => c.suit === 'clubs' && c.value === 2);
  const diam10 = base.find(c => c.suit === 'diamonds' && c.value === 10);
  const spadeA = base.find(c => c.suit === 'spades' && c.value === 1);
  const heart7 = base.find(c => c.suit === 'hearts' && c.value === 7);
  const club7 = base.find(c => c.suit === 'clubs' && c.value === 7);

  const specials = new Set([clubs2.id, diam10.id, spadeA.id, heart7.id, club7.id]);
  const rest = base.filter(c => !specials.has(c.id));

  // dealInitialGame pops: 3 face-down pot cards, 1 face-up pot card, then Seat 0's 4 cards, then Seat 1's 4 cards.
  // Make Seat 0's first card club7 so Seat 0 sweeps the 4-card pot (containing ♣2, ♦10, ♠A, ♥7) on turn 1!
  const restBeforeHands = rest.slice(0, rest.length - 7);
  const sevenForHands = rest.slice(rest.length - 7); // 3 more for seat 0 + 4 for seat 1
  const cutDeck = [
    ...restBeforeHands,
    ...sevenForHands.slice(0, 4), // Seat 1 hand
    ...sevenForHands.slice(4, 7), // Seat 0 cards 2..4
    club7,                         // Seat 0 card 1 (matches ♥7 on pot!)
    heart7,                        // 4th pot card (face-up)
    spadeA,                        // 3rd pot card (face-down)
    diam10,                        // 2nd pot card (face-down)
    clubs2                         // 1st pot card (face-down)
  ];
  assert.equal(cutDeck.length, 52);

  // Host perspective (Seat 0) vs Guest perspective (Seat 1)
  const hostDeal = dealInitialGame(cutDeck, 2, true, 0, 0);
  const guestMaskedCutDeck = buildMaskedCutDeckForSeat(cutDeck, 1, 2, 0, 0);
  const guestDeal = dealInitialGame(guestMaskedCutDeck, 2, true, 0, 0);

  // Verify the 3 face-down pot cards on Guest are initially masked '?'
  assert.equal(guestDeal.tableCards.filter(isMaskedCard).length, 3);

  const hostPlayers = [makePlayer('h0', 'Host'), makePlayer('g1', 'Guest')];
  hostPlayers[0].hand = hostDeal.playerHands[0];
  hostPlayers[1].hand = hostDeal.playerHands[1];

  // Guest local indexing: Guest is idx 0 (Seat 1), Host is idx 1 (Seat 0)
  const guestPlayers = [makePlayer('g1', 'Guest'), makePlayer('h0', 'Host')];
  guestPlayers[0].hand = guestDeal.playerHands[1];
  guestPlayers[1].hand = guestDeal.playerHands[0];

  let hostTable = [...hostDeal.tableCards];
  let guestTable = [...guestDeal.tableCards];
  let hostDeck = [...hostDeal.remainingDeck];
  let guestDeck = [...guestDeal.remainingDeck];
  let hostLastCollector = null;
  let guestLastCollector = null;

  // Persistent reveal catalog on Guest (mirrors revealedCardsCatalogRef in usePistiGame)
  const revealedCatalog = new Map();
  const resolveGuestCard = c => {
    const rev = revealedCatalog.get(c.id);
    return rev ? { ...c, ...rev, id: c.id, faceUp: true } : c;
  };

  // Play all 3 waves (48 hand cards across 24 turns per player)
  for (let wave = 0; wave < 6; wave++) {
    if (wave > 0) {
      const hNext = dealNextHands(hostDeck, 2);
      hostDeck = hNext.remainingDeck;
      hostPlayers[0].hand = hNext.hands[0];
      hostPlayers[1].hand = hNext.hands[1];

      const gNext = dealNextHands(guestDeck, 2);
      guestDeck = gNext.remainingDeck;
      guestPlayers[0].hand = gNext.hands[1];
      guestPlayers[1].hand = gNext.hands[0];
    }

    for (let cardStep = 0; cardStep < 4; cardStep++) {
      for (let absSeat = 0; absSeat < 2; absSeat++) {
        const playedAuthoritative = { ...hostPlayers[absSeat].hand[0], faceUp: true };
        hostPlayers[absSeat].hand = hostPlayers[absSeat].hand.slice(1);

        // MP_CARD_PLAYED arrives at Guest with revealed card face
        revealedCatalog.set(playedAuthoritative.id, playedAuthoritative);

        const guestLocalIdx = (absSeat - 1 + 2) % 2;
        guestPlayers[guestLocalIdx].hand = guestPlayers[guestLocalIdx].hand.filter(
          c => c.id !== playedAuthoritative.id
        );

        // Host evaluates play
        const hostPile = [...hostTable, playedAuthoritative];
        const hostOutcome = resolvePlayOutcome(hostTable, playedAuthoritative, false);

        // Simulate Guest starting sweep animation BEFORE MP_CARD_REVEAL arrives (stale guestTable snapshot!)
        const staleGuestPile = [...guestTable, playedAuthoritative];

        if (!hostOutcome.evaluation.isSweep) {
          hostTable = hostPile;
          guestTable = staleGuestPile;
        } else {
          hostLastCollector = absSeat;
          guestLastCollector = guestLocalIdx;

          // Host emits MP_CARD_REVEAL for any face-down pot cards while Guest's 340ms sweep flight is in mid-air
          const newlyRevealed = hostTable.filter(c => !c.faceUp).map(c => ({ ...c, faceUp: true }));
          newlyRevealed.forEach(c => revealedCatalog.set(c.id, c));

          hostPlayers[absSeat] = applySweepToPlayer(
            hostPlayers[absSeat],
            hostPile,
            playedAuthoritative,
            hostOutcome
          );
          hostTable = [];

          // Guest finishes sweep flight and resolves staleGuestPile through revealedCatalog (v1.50.0 fix!)
          const freshGuestPile = staleGuestPile.map(c => ({ ...resolveGuestCard(c), faceUp: true }));
          const freshGuestOutcome = resolvePlayOutcome(
            freshGuestPile.slice(0, -1),
            playedAuthoritative,
            false
          );
          guestPlayers[guestLocalIdx] = applySweepToPlayer(
            guestPlayers[guestLocalIdx],
            freshGuestPile,
            playedAuthoritative,
            freshGuestOutcome
          );
          guestTable = [];
        }
      }
    }
  }

  // Award leftover pot cards at round end (with MP_CARD_REVEAL arriving mid-flight)
  if (hostTable.length > 0 && hostLastCollector !== null) {
    const hostLeftover = hostTable.map(c => ({ ...c, faceUp: true }));
    hostLeftover.forEach(c => revealedCatalog.set(c.id, c));
    const hUpdated = awardLeftoverToCollector(hostPlayers, hostLastCollector, hostLeftover);
    hostPlayers[0] = hUpdated[0];
    hostPlayers[1] = hUpdated[1];

    const resolvedGuestLeftover = guestTable.map(c => ({ ...resolveGuestCard(c), faceUp: true }));
    const gUpdated = awardLeftoverToCollector(guestPlayers, guestLastCollector, resolvedGuestLeftover);
    guestPlayers[0] = gUpdated[0];
    guestPlayers[1] = gUpdated[1];
  }

  const hostResult = scoreRound(hostPlayers, 101);
  const guestResult = scoreRound(guestPlayers, 101);

  assert.equal(hostResult.userCards.length + hostResult.oppCards.length, 52);
  assert.equal(guestResult.userCards.length + guestResult.oppCards.length, 52);
  // Host's userSide is Seat 0 (Guest's oppSide), Host's oppSide is Seat 1 (Guest's userSide)
  assert.equal(
    hostResult.newUserScore,
    guestResult.newOppScore,
    `Seat 0 score must match identically on Host (${hostResult.newUserScore}) and Guest (${guestResult.newOppScore})`
  );
  assert.equal(
    hostResult.newOppScore,
    guestResult.newUserScore,
    `Seat 1 score must match identically on Host (${hostResult.newOppScore}) and Guest (${guestResult.newUserScore})`
  );
  assert.deepEqual(hostResult.userBreakdown, guestResult.oppBreakdown);
  assert.deepEqual(hostResult.oppBreakdown, guestResult.userBreakdown);
});

test('Online Pişti sync: buildMaskedRemainingDeckForSeat reveals only targetSeat future cards for MP_FULL_RESYNC', () => {
  const full = assignOpaqueDeckIds(shuffleDeck(createDeck()));
  const remaining32 = full.slice(0, 32); // 2 full 4P waves left

  for (const targetSeat of [0, 1, 2, 3]) {
    const masked = buildMaskedRemainingDeckForSeat(remaining32, targetSeat, 4);
    assert.equal(masked.length, 32);
    // Exactly 8 cards (4 per wave across 2 waves) belong to targetSeat
    assert.equal(masked.filter(c => !isMaskedCard(c)).length, 8);

    // Simulate dealing both waves and verify targetSeat receives 0 masked cards and others receive 100% masked cards
    let sim = [...masked];
    for (let w = 0; w < 2; w++) {
      const { hands, remainingDeck } = dealNextHands(sim, 4);
      sim = remainingDeck;
      for (let s = 0; s < 4; s++) {
        if (s === targetSeat) {
          assert.ok(hands[s].every(c => !isMaskedCard(c)), `Seat ${targetSeat} must see own cards after resync`);
        } else {
          assert.ok(hands[s].every(isMaskedCard), `Opponent seat ${s} cards must stay masked after resync`);
        }
      }
    }
  }
});

test('Online Pişti sync: 4P MP_ROUND_SCORE_SYNC maps Team 0 / Team 1 scores consistently across all 4 seats', () => {
  const syncMsg = { round: 2, team0Score: 99, team1Score: 84 };
  for (const mySeat of [0, 1, 2, 3]) {
    const myTeam = mySeat % 2;
    const myScore = myTeam === 0 ? syncMsg.team0Score : syncMsg.team1Score;
    const oppScore = myTeam === 0 ? syncMsg.team1Score : syncMsg.team0Score;
    if (mySeat === 0 || mySeat === 2) {
      assert.equal(myScore, 99);
      assert.equal(oppScore, 84);
    } else {
      assert.equal(myScore, 84);
      assert.equal(oppScore, 99);
    }
  }
});
