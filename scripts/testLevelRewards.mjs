import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVEL_REWARDS,
  getUnlockedLevelRewards,
  getUpcomingReward,
  isItemLockedByLevel
} from '../src/features/progression/levelRewards.ts';

test('levelRewards: level 1 unlocks nothing and level 8 unlocks everything', () => {
  assert.equal(getUnlockedLevelRewards(1).length, 0);
  assert.equal(getUnlockedLevelRewards(8).length, LEVEL_REWARDS.length);
});

test('levelRewards: unlocks grow with the level and never shrink', () => {
  let previous = 0;
  for (let level = 1; level <= 8; level += 1) {
    const count = getUnlockedLevelRewards(level).length;
    assert.ok(count >= previous, `level ${level} unlocks fewer rewards than level ${level - 1}`);
    previous = count;
  }
});

test('levelRewards: the next reward is always above the current level', () => {
  for (let level = 1; level <= 7; level += 1) {
    const next = getUpcomingReward(level);
    assert.ok(next, `level ${level} should have an upcoming reward`);
    assert.ok(next.level > level);
  }
  assert.equal(getUpcomingReward(8), undefined);
});

test('levelRewards: every unlockable item sits in the reward table', () => {
  const ids = LEVEL_REWARDS.map(r => `${r.type}:${r.rewardId}`);
  assert.equal(new Set(ids).size, ids.length, 'no duplicate item in two reward tiers');
});

test('levelRewards: locked items report the level they need', () => {
  assert.deepEqual(isItemLockedByLevel('theme', 'monaco_velvet', 1), { isLocked: true, requiredLevel: 3 });
  assert.deepEqual(isItemLockedByLevel('theme', 'monaco_velvet', 3), { isLocked: false, requiredLevel: 3 });
  assert.deepEqual(isItemLockedByLevel('card_back', 'gold_dragon', 8), { isLocked: false, requiredLevel: 3 });
});

test('levelRewards: items outside the table are never locked', () => {
  assert.deepEqual(isItemLockedByLevel('theme', 'not_a_real_theme', 1), { isLocked: false });
});
