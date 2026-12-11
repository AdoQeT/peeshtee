import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCurrentSeasonId,
  canClaimFirstWinBonus,
  computeSeasonRollover
} from '../src/features/progression/seasonManager.ts';

test('getCurrentSeasonId formats YYYY-MM accurately', () => {
  assert.equal(getCurrentSeasonId(new Date('2026-12-12T10:00:00Z')), '2026-12');
  assert.equal(getCurrentSeasonId(new Date('2027-01-05T10:00:00Z')), '2027-01');
});

test('canClaimFirstWinBonus returns true once per calendar day', () => {
  const today = new Date('2026-12-12T12:00:00Z');
  assert.equal(canClaimFirstWinBonus(undefined, today), true);
  assert.equal(canClaimFirstWinBonus('2026-12-11', today), true);
  assert.equal(canClaimFirstWinBonus('2026-12-12', today), false);
});

test('computeSeasonRollover awards permanent badge for Silver+ and soft-resets DP by 50%', () => {
  const nextMonth = new Date('2027-01-02T10:00:00Z');
  const res = computeSeasonRollover(
    { seasonId: '2026-12', elo: 540, seasonBadges: [] },
    nextMonth
  );

  assert.equal(res.changed, true);
  assert.equal(res.seasonId, '2027-01');
  assert.equal(res.elo, 270);
  assert.equal(res.seasonBadges.length, 1);
  assert.equal(res.seasonBadges[0].tier, 'Platinum');
  assert.equal(res.seasonBadges[0].seasonId, '2026-12');
  assert.equal(res.seasonBadges[0].peakDp, 540);
});

test('computeSeasonRollover does not award badge for Bronze (<100 DP) and is idempotent within same season', () => {
  const nextMonth = new Date('2027-01-02T10:00:00Z');
  const bronze = computeSeasonRollover({ seasonId: '2026-12', elo: 60 }, nextMonth);
  assert.equal(bronze.elo, 30);
  assert.equal(bronze.seasonBadges.length, 0);

  const same = computeSeasonRollover({ seasonId: '2027-01', elo: 30 }, nextMonth);
  assert.equal(same.changed, false);
  assert.equal(same.elo, 30);
});
