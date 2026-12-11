import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createUnoDeck, shuffleUnoDeck, dealUnoGame } from '../src/features/uno/unoDeck.ts';
import { getBotUnoPlay } from '../src/features/uno/unoRules.ts';
import { pickRoom, shouldMergeInto } from '../src/features/multiplayer/matchmakerLogic.ts';
import { computeSeasonRollover, canClaimFirstWinBonus } from '../src/features/progression/seasonManager.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('E2E smoke: production dist bundle and version.json exist and match package.json', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const ver = JSON.parse(fs.readFileSync(path.join(rootDir, 'public/version.json'), 'utf8'));
  assert.equal(ver.version, pkg.version);
  assert.ok(fs.existsSync(path.join(rootDir, 'dist/index.html')), 'dist/index.html must exist (run npm run build first)');
});

test('E2E smoke: 2-tab matchmaking + KROMA 4P round + season/first-win progression flow', () => {
  const now = Date.now();
  const room1 = {
    code: '551100',
    hostUid: 'same-uid',
    hostInstanceId: 'tab-1',
    hostName: 'Host',
    size: 4,
    filled: 1,
    elo: 0,
    createdAt: now - 1000,
    lastSeen: now - 100
  };
  const room2 = {
    code: '551101',
    hostUid: 'same-uid',
    hostInstanceId: 'tab-2',
    hostName: 'Guest',
    size: 4,
    filled: 1,
    elo: 0,
    createdAt: now - 400,
    lastSeen: now - 100
  };
  assert.equal(pickRoom([room1, room2], {
    now,
    excludeCodes: new Set(),
    selfUid: 'same-uid',
    selfInstanceId: 'tab-2',
    myElo: 0,
    elapsedMs: 500
  })?.code, '551100');
  assert.equal(shouldMergeInto(room2, room1), true);

  // Full 4P KROMA deal & 10 turns
  const { hands, remainingDeck, initialDiscard, initialColor } = dealUnoGame(shuffleUnoDeck(createUnoDeck()), 4);
  let top = initialDiscard;
  let color = initialColor;
  let penalty = 0;
  for (let i = 0; i < 10; i++) {
    const p = getBotUnoPlay(hands[i % 4], top, color, penalty);
    if (p.cardToPlay) {
      top = p.cardToPlay;
      color = p.cardToPlay.color === 'wild' ? (p.chosenWildColor || 'red') : p.cardToPlay.color;
      penalty = p.cardToPlay.value === 'draw2' ? penalty + 2 : p.cardToPlay.value === 'wild_draw4' ? penalty + 4 : 0;
    } else {
      hands[i % 4].push(...remainingDeck.splice(0, penalty > 0 ? penalty : 1));
      penalty = 0;
    }
  }
  assert.ok(['red', 'blue', 'green', 'yellow'].includes(color));

  // Season & first win bonus
  assert.equal(canClaimFirstWinBonus(undefined), true);
  const next = computeSeasonRollover({ seasonId: '2026-11', elo: 300 }, new Date('2026-12-12T10:00:00Z'));
  assert.equal(next.elo, 150);
  assert.equal(next.seasonBadges[0].tier, 'Gold');
});
