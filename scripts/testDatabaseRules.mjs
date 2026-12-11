import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rulesJson = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../database.rules.json'), 'utf8')
);

/**
 * Lightweight Firebase RTDB Rule Snapshot simulator for evaluating
 * exact expression strings from `database.rules.json`.
 */
function makeSnapshot(obj) {
  return {
    exists() {
      return obj !== undefined && obj !== null;
    },
    val() {
      return obj === undefined ? null : obj;
    },
    isString() {
      return typeof obj === 'string';
    },
    isBoolean() {
      return typeof obj === 'boolean';
    },
    isNumber() {
      return typeof obj === 'number';
    },
    hasChildren(keys) {
      if (!obj || typeof obj !== 'object') return false;
      return keys.every(k => obj[k] !== undefined && obj[k] !== null);
    },
    child(relPath) {
      const parts = String(relPath).split('/').filter(Boolean);
      let cur = obj;
      for (const p of parts) {
        if (cur && typeof cur === 'object' && p in cur) {
          cur = cur[p];
        } else {
          cur = null;
          break;
        }
      }
      return makeSnapshot(cur);
    }
  };
}

function evalRule(expr, context) {
  if (typeof expr === 'boolean') return expr;
  const keys = Object.keys(context);
  const vals = Object.values(context);
  const fn = new Function(...keys, `return Boolean(${expr});`);
  return fn(...vals);
}

test('database.rules.json: rooms/$code does not expose root .read and restricts events/presence to members or host', () => {
  const roomRules = rulesJson.rules.rooms.$code;
  assert.equal('.read' in roomRules, false, 'rooms/$code must not have open .read');

  const dbTree = {
    rooms: {
      '123456': {
        meta: { hostUid: 'uid_host', active: true, created: 1, roomToken: 'tok' },
        members: { uid_guest: true },
        presence: {
          inst_host: { instanceId: 'inst_host', uid: 'uid_host', role: 'host', lastSeen: 1000 },
          inst_guest: { instanceId: 'inst_guest', uid: 'uid_guest', role: 'guest', lastSeen: 1000 }
        }
      }
    }
  };

  const root = makeSnapshot(dbTree);

  // Outsider cannot read events or presence
  assert.equal(
    evalRule(roomRules.events['.read'], { auth: { uid: 'uid_outsider' }, root, $code: '123456' }),
    false
  );
  assert.equal(
    evalRule(roomRules.presence['.read'], { auth: { uid: 'uid_outsider' }, root, $code: '123456' }),
    false
  );

  // Host and member can read events and presence
  assert.equal(
    evalRule(roomRules.events['.read'], { auth: { uid: 'uid_host' }, root, $code: '123456' }),
    true
  );
  assert.equal(
    evalRule(roomRules.events['.read'], { auth: { uid: 'uid_guest' }, root, $code: '123456' }),
    true
  );
});

test('database.rules.json: events/$id rejects spoofed senderId and allows verified presence uid', () => {
  const eventRules = rulesJson.rules.rooms.$code.events.$id;
  const dbTree = {
    rooms: {
      '123456': {
        meta: { hostUid: 'uid_host', active: true, created: 1, roomToken: 'tok' },
        members: { uid_guest: true },
        presence: {
          inst_host: { instanceId: 'inst_host', uid: 'uid_host', role: 'host', lastSeen: 1000 },
          inst_guest: { instanceId: 'inst_guest', uid: 'uid_guest', role: 'guest', lastSeen: 1000 }
        }
      }
    }
  };
  const root = makeSnapshot(dbTree);
  const emptyData = makeSnapshot(null);

  // Guest trying to spoof senderId = 'inst_host'
  const spoofedPayload = makeSnapshot({
    msgId: 'msg-1',
    senderId: 'inst_host',
    timestamp: 12345,
    payload: { type: 'PLAY_CARD' }
  });

  assert.equal(
    evalRule(eventRules['.write'], {
      auth: { uid: 'uid_guest' },
      root,
      data: emptyData,
      newData: spoofedPayload,
      $code: '123456',
      $id: 'evt1'
    }),
    false,
    'Spoofed senderId must be rejected by .write rule'
  );

  // Guest writing with own verified instanceId ('inst_guest' -> 'uid_guest')
  const authenticPayload = makeSnapshot({
    msgId: 'msg-2',
    senderId: 'inst_guest',
    timestamp: 12345,
    payload: { type: 'PLAY_CARD' }
  });

  assert.equal(
    evalRule(eventRules['.write'], {
      auth: { uid: 'uid_guest' },
      root,
      data: emptyData,
      newData: authenticPayload,
      $code: '123456',
      $id: 'evt2'
    }),
    true
  );
  assert.equal(
    evalRule(eventRules['.validate'], {
      auth: { uid: 'uid_guest' },
      root,
      data: emptyData,
      newData: authenticPayload,
      $code: '123456',
      $id: 'evt2'
    }),
    true
  );
});

test('database.rules.json: invites, requests, and notices enforce recipient read/delete and sender ownership', () => {
  const inviteRules = rulesJson.rules.invites.$friendCode;
  const dbTree = {
    profiles: {
      '111111': { ownerUid: 'uid_alice', name: 'Alice' },
      '222222': { ownerUid: 'uid_bob', name: 'Bob' }
    }
  };
  const root = makeSnapshot(dbTree);

  // Only Bob (owner of 222222) can read invites/222222
  assert.equal(
    evalRule(inviteRules['.read'], { auth: { uid: 'uid_bob' }, root, $friendCode: '222222' }),
    true
  );
  assert.equal(
    evalRule(inviteRules['.read'], { auth: { uid: 'uid_alice' }, root, $friendCode: '222222' }),
    false
  );

  // Alice can create an invite to 222222 if senderUid === uid_alice and fromFriendCode === 111111
  const validInvite = makeSnapshot({
    fromId: 'p-alice',
    fromFriendCode: '111111',
    senderUid: 'uid_alice',
    roomCode: '654321',
    timestamp: 1000
  });
  assert.equal(
    evalRule(inviteRules.$id['.write'], {
      auth: { uid: 'uid_alice' },
      root,
      data: makeSnapshot(null),
      newData: validInvite,
      $friendCode: '222222',
      $id: 'inv1'
    }),
    true
  );

  // Impersonator (uid_mallory claiming fromFriendCode 111111) is rejected
  const forgedInvite = makeSnapshot({
    fromId: 'p-alice',
    fromFriendCode: '111111',
    senderUid: 'uid_mallory',
    roomCode: '654321',
    timestamp: 1000
  });
  assert.equal(
    evalRule(inviteRules.$id['.write'], {
      auth: { uid: 'uid_mallory' },
      root,
      data: makeSnapshot(null),
      newData: forgedInvite,
      $friendCode: '222222',
      $id: 'inv2'
    }),
    false
  );
});

test('database.rules.json: admins/$uid is read-only for the matching user and never client-writable', () => {
  const adminRules = rulesJson.rules.admins.$uid;
  assert.equal(adminRules['.write'], false);
  assert.equal(evalRule(adminRules['.read'], { auth: { uid: 'uid_1' }, $uid: 'uid_1' }), true);
  assert.equal(evalRule(adminRules['.read'], { auth: { uid: 'uid_2' }, $uid: 'uid_1' }), false);
});

test('database.rules.json: private/$peerId restricts reads to target peer or host and writes to host only (C2)', () => {
  const privRules = rulesJson.rules.rooms.$code.private.$peerId;
  const dbTree = {
    rooms: {
      '123456': {
        meta: { hostUid: 'uid_host', active: true, created: 1, roomToken: 'tok' },
        presence: {
          inst_host: { instanceId: 'inst_host', uid: 'uid_host', role: 'host', lastSeen: 1000 },
          inst_guest1: { instanceId: 'inst_guest1', uid: 'uid_guest1', role: 'guest', lastSeen: 1000 },
          inst_guest2: { instanceId: 'inst_guest2', uid: 'uid_guest2', role: 'guest', lastSeen: 1000 }
        }
      }
    }
  };
  const root = makeSnapshot(dbTree);

  // Target guest1 and host can read inst_guest1's private node; guest2 and outsiders cannot
  assert.equal(
    evalRule(privRules['.read'], { auth: { uid: 'uid_guest1' }, root, $code: '123456', $peerId: 'inst_guest1' }),
    true
  );
  assert.equal(
    evalRule(privRules['.read'], { auth: { uid: 'uid_host' }, root, $code: '123456', $peerId: 'inst_guest1' }),
    true
  );
  assert.equal(
    evalRule(privRules['.read'], { auth: { uid: 'uid_guest2' }, root, $code: '123456', $peerId: 'inst_guest1' }),
    false
  );

  // Only host can write private messages
  assert.equal(
    evalRule(privRules.$id['.write'], { auth: { uid: 'uid_host' }, root, $code: '123456', $peerId: 'inst_guest1' }),
    true
  );
  assert.equal(
    evalRule(privRules.$id['.write'], { auth: { uid: 'uid_guest2' }, root, $code: '123456', $peerId: 'inst_guest1' }),
    false
  );
});

test('database.rules.json: optional live @firebase/rules-unit-testing check when emulator is active', async (t) => {
  if (!process.env.FIREBASE_DATABASE_EMULATOR_HOST) {
    t.skip('FIREBASE_DATABASE_EMULATOR_HOST not set; static rule AST evaluation passed above');
    return;
  }

  const { initializeTestEnvironment, assertSucceeds, assertFails } = await import(
    '@firebase/rules-unit-testing'
  );
  const [host, portStr] = process.env.FIREBASE_DATABASE_EMULATOR_HOST.split(':');
  const testEnv = await initializeTestEnvironment({
    projectId: 'pisti-overdrive-test',
    database: {
      host,
      port: Number(portStr || 9000),
      rules: fs.readFileSync(path.join(__dirname, '../database.rules.json'), 'utf8')
    }
  });

  try {
    const aliceDb = testEnv.authenticatedContext('uid_alice').database();
    const malloryDb = testEnv.authenticatedContext('uid_mallory').database();

    await assertSucceeds(
      aliceDb.ref('rooms/123456/meta').set({
        created: Date.now(),
        hostUid: 'uid_alice',
        roomToken: 'tok_123',
        active: true
      })
    );
    await assertFails(malloryDb.ref('rooms/123456/events').get());
  } finally {
    await testEnv.cleanup();
  }
});

test('database.rules.json: guilds are owned by their leader and members manage only themselves', () => {
  const g = rulesJson.rules.guilds.$code;
  const root = makeSnapshot({ profiles: { 111111: { ownerUid: 'leader' }, 222222: { ownerUid: 'other' } }, guilds: { G: {} } });
  const data = makeSnapshot({ leaderCode: '111111' });
  const gone = makeSnapshot(null);
  const canWrite = (uid) => evalRule(g['.write'], { auth: { uid }, root, data, newData: gone });
  assert.equal(canWrite('leader'), true);
  assert.equal(canWrite('other'), false);
  const member = (uid) => evalRule(g.members.$friendCode['.write'], { auth: { uid }, root, $code: 'G', $friendCode: '222222' });
  assert.equal(member('other'), true);
  assert.equal(member('leader'), false);
});

test('database.rules.json: a stale presence record cannot be taken over from the profile owner', () => {
  const rule = rulesJson.rules.presence.$friendCode['.write'];
  const root = makeSnapshot({ profiles: { 111111: { ownerUid: 'owner' } } });
  const attempt = (uid) => evalRule(rule, {
    auth: { uid }, root, now: 100000, $friendCode: '111111',
    data: makeSnapshot({ ownerUid: 'owner', lastSeen: 1 }),
    newData: makeSnapshot({ ownerUid: uid })
  });
  assert.equal(attempt('owner'), true);
  assert.equal(attempt('attacker'), false);
});

test('database.rules.json: publicRooms/$bucket/$code allows only room host and validates size/filled', () => {
  const pr = rulesJson.rules.publicRooms.$bucket.$code;
  const root = makeSnapshot({
    rooms: {
      '123456': { meta: { hostUid: 'uid_host', active: true } }
    }
  });

  // Host can write, non-host cannot
  assert.equal(
    evalRule(pr['.write'], { auth: { uid: 'uid_host' }, root, $code: '123456' }),
    true
  );
  assert.equal(
    evalRule(pr['.write'], { auth: { uid: 'uid_other' }, root, $code: '123456' }),
    false
  );

  // Valid payload passes validation
  const valid = makeSnapshot({
    hostUid: 'uid_host',
    hostName: 'Host',
    size: 2,
    filled: 1,
    createdAt: 1000,
    lastSeen: 1000
  });
  assert.equal(evalRule(pr['.validate'], { auth: { uid: 'uid_host' }, newData: valid }), true);

  // size: 3 fails
  const badSize = makeSnapshot({
    hostUid: 'uid_host',
    hostName: 'Host',
    size: 3,
    filled: 1,
    createdAt: 1000,
    lastSeen: 1000
  });
  assert.equal(evalRule(pr['.validate'], { auth: { uid: 'uid_host' }, newData: badSize }), false);

  // filled: 0 fails
  const badFilled = makeSnapshot({
    hostUid: 'uid_host',
    hostName: 'Host',
    size: 2,
    filled: 0,
    createdAt: 1000,
    lastSeen: 1000
  });
  assert.equal(evalRule(pr['.validate'], { auth: { uid: 'uid_host' }, newData: badFilled }), false);
});

test('database.rules.json: profiles/$friendCode enforces +-40 DP delta limit per write', () => {
  const validate = rulesJson.rules.profiles.$friendCode['.validate'];
  const root = makeSnapshot({});
  const existing = makeSnapshot({ ownerUid: 'uid_1', elo: 100 });

  // +35 DP allowed
  assert.equal(
    evalRule(validate, {
      auth: { uid: 'uid_1' },
      root,
      data: existing,
      newData: makeSnapshot({ ownerUid: 'uid_1', elo: 135 })
    }),
    true
  );

  // +500 DP jump rejected (anti-cheat)
  assert.equal(
    evalRule(validate, {
      auth: { uid: 'uid_1' },
      root,
      data: existing,
      newData: makeSnapshot({ ownerUid: 'uid_1', elo: 600 })
    }),
    false
  );

  // New profile starting at 0 DP allowed, starting at 5000 DP rejected
  const empty = makeSnapshot(null);
  assert.equal(
    evalRule(validate, {
      auth: { uid: 'uid_1' },
      root,
      data: empty,
      newData: makeSnapshot({ ownerUid: 'uid_1', elo: 0 })
    }),
    true
  );
  assert.equal(
    evalRule(validate, {
      auth: { uid: 'uid_1' },
      root,
      data: empty,
      newData: makeSnapshot({ ownerUid: 'uid_1', elo: 5000 })
    }),
    false
  );
});
