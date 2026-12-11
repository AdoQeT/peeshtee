import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isFresh,
  eloWindow,
  pickRoom,
  shouldMergeInto,
  makeBucket,
} from '../src/features/multiplayer/matchmakerLogic.ts';

test('makeBucket builds expected bucket keys', () => {
  assert.equal(makeBucket('pisti', 2), 'pisti_2');
  assert.equal(makeBucket('pisti', 4), 'pisti_4');
  assert.equal(makeBucket('uno', 2), 'uno_2');
  assert.equal(makeBucket('uno', 4), 'uno_4');
});

test('isFresh accepts rooms under 25s and rejects >= 25s', () => {
  const now = 100_000;
  assert.equal(isFresh({ lastSeen: now - 24_999 }, now), true);
  assert.equal(isFresh({ lastSeen: now }, now), true);
  assert.equal(isFresh({ lastSeen: now - 25_000 }, now), false);
  assert.equal(isFresh({ lastSeen: now - 60_000 }, now), false);
});

test('eloWindow widens for 0-based DP every 5s and becomes Infinity at 20s', () => {
  assert.equal(eloWindow(0), 80);
  assert.equal(eloWindow(4_999), 80);
  assert.equal(eloWindow(5_000), 160);
  assert.equal(eloWindow(10_000), 280);
  assert.equal(eloWindow(15_000), 450);
  assert.equal(eloWindow(19_999), 450);
  assert.equal(eloWindow(20_000), Infinity);
  assert.equal(eloWindow(45_000), Infinity);
});

test('pickRoom filters stale, full, excluded, self, and out-of-window rooms, then picks oldest', () => {
  const now = 500_000;
  const rooms = [
    { code: 'STALE1', hostUid: 'u1', hostName: 'A', size: 2, filled: 1, elo: 1200, createdAt: 100, lastSeen: now - 30_000 },
    { code: 'FULL01', hostUid: 'u2', hostName: 'B', size: 2, filled: 2, elo: 1200, createdAt: 110, lastSeen: now - 1_000 },
    { code: 'EXCL01', hostUid: 'u3', hostName: 'C', size: 2, filled: 1, elo: 1200, createdAt: 120, lastSeen: now - 1_000 },
    { code: 'SELF01', hostUid: 'me', hostName: 'Me', size: 2, filled: 1, elo: 1200, createdAt: 130, lastSeen: now - 1_000 },
    { code: 'FARELO', hostUid: 'u4', hostName: 'D', size: 2, filled: 1, elo: 400, createdAt: 140, lastSeen: now - 1_000 },
    { code: 'NEWER1', hostUid: 'u5', hostName: 'E', size: 2, filled: 1, elo: 120, createdAt: 200, lastSeen: now - 1_000 },
    { code: 'OLDER1', hostUid: 'u6', hostName: 'F', size: 2, filled: 1, elo: 140, createdAt: 150, lastSeen: now - 1_000 },
  ];

  const picked = pickRoom(rooms, {
    now,
    excludeCodes: new Set(['EXCL01']),
    selfUid: 'me',
    myElo: 100,
    elapsedMs: 1_000, // window = 80
  });
  assert.equal(picked?.code, 'OLDER1');

  // After 20s, FARELO is within Infinity window and older than OLDER1
  const pickedWide = pickRoom(rooms, {
    now,
    excludeCodes: new Set(['EXCL01']),
    selfUid: 'me',
    myElo: 100,
    elapsedMs: 25_000,
  });
  assert.equal(pickedWide?.code, 'FARELO');
});

test('shouldMergeInto is strictly one-directional even on equal createdAt', () => {
  const a = { code: '100001', createdAt: 1000, filled: 1, size: 2 };
  const b = { code: '200002', createdAt: 1000, filled: 1, size: 2 };

  // b merges into a, a does NOT merge into b
  assert.equal(shouldMergeInto(b, a), true);
  assert.equal(shouldMergeInto(a, b), false);

  // older createdAt wins regardless of code
  const older = { code: '999999', createdAt: 900, filled: 1, size: 2 };
  assert.equal(shouldMergeInto(a, older), true);
  assert.equal(shouldMergeInto(older, a), false);

  // never merge if my room already has 2+ players or target is full
  assert.equal(shouldMergeInto({ ...b, filled: 2 }, a), false);
  assert.equal(shouldMergeInto(b, { ...a, filled: 2 }), false);
});

test('pickRoom allows two tabs with same uid but different hostInstanceId to match', () => {
  const now = 500_000;
  const rooms = [
    {
      code: 'TAB001',
      hostUid: 'same-uid',
      hostInstanceId: 'inst_tab_1',
      hostName: 'Tab 1',
      size: 2,
      filled: 1,
      elo: 1000,
      createdAt: 100,
      lastSeen: now - 1_000,
    },
  ];

  // Tab 2 (same uid, different instanceId) SHOULD pick Tab 1's room
  const pickedByTab2 = pickRoom(rooms, {
    now,
    excludeCodes: new Set(),
    selfUid: 'same-uid',
    selfInstanceId: 'inst_tab_2',
    myElo: 1000,
    elapsedMs: 0,
  });
  assert.equal(pickedByTab2?.code, 'TAB001');

  // Tab 1 (same instanceId) MUST NOT pick its own room
  const pickedByTab1 = pickRoom(rooms, {
    now,
    excludeCodes: new Set(),
    selfUid: 'same-uid',
    selfInstanceId: 'inst_tab_1',
    myElo: 1000,
    elapsedMs: 0,
  });
  assert.equal(pickedByTab1, null);
});
