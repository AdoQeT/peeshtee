import test from 'node:test';
import assert from 'node:assert/strict';
import { cardPhysics } from '../src/core/physics/cardPhysicsEngine.ts';

cardPhysics.setQuality('high'); // sampling density must not depend on the CI machine's core count
const TYPES = ['deal', 'play', 'sweep', 'jack', 'pisti_slam', 'center_reveal'];
const base = { startX: 100, startY: 600, targetX: 640, targetY: 360, startRotation: -12, targetRotation: 7, startFaceUp: true, endFaceUp: true };
const parse = tf => {
  const m = tf.match(/translate3d\(([-\d.]+)px, ([-\d.]+)px.*rotate\(([-\d.]+)deg\).*scale\(([-\d.]+)\)/);
  return { x: +m[1], y: +m[2], rot: +m[3], scale: +m[4] };
};

for (const motionType of TYPES) {
  test(`motion: ${motionType} starts at the source and lands exactly on the target`, () => {
    const plan = cardPhysics.generateFlightPlan({ ...base, motionType, targetScale: 1 }, 450);
    const first = parse(plan.keyframes[0].transform);
    const last = parse(plan.keyframes.at(-1).transform);
    assert.ok(Math.abs(first.x - base.startX) < 1 && Math.abs(first.y - base.startY) < 1, 'start position');
    assert.ok(Math.abs(last.x - base.targetX) < 1 && Math.abs(last.y - base.targetY) < 1, 'end position');
    assert.ok(Math.abs(last.rot - base.targetRotation) < 0.5, `end rotation ${last.rot}`);
    assert.ok(Math.abs(last.scale - 1) < 0.01, `end scale ${last.scale}`);
  });

  test(`motion: ${motionType} has sane duration, no NaN and no teleporting frames`, () => {
    const plan = cardPhysics.generateFlightPlan({ ...base, motionType }, 450);
    assert.ok(plan.durationMs >= 180 && plan.durationMs <= 760, `duration ${plan.durationMs}`);
    assert.equal(plan.easing, 'linear');
    let prev = null;
    for (const k of plan.keyframes) {
      assert.ok(!/NaN|Infinity/.test(String(k.transform)));
      const cur = parse(k.transform);
      if (prev) assert.ok(Math.hypot(cur.x - prev.x, cur.y - prev.y) < 260, 'jump between frames');
      prev = cur;
    }
    for (const k of plan.shadowKeyframes ?? []) assert.ok(k.opacity >= 0 && k.opacity <= 0.5);
  });
}

test('motion: face flips are sampled from the source face to the target face', () => {
  const plan = cardPhysics.generateFlightPlan({ ...base, startFaceUp: false, endFaceUp: true, motionType: 'deal' }, 400);
  assert.match(plan.flipKeyframes[0].transform, /rotateY\(180/);
  assert.match(plan.flipKeyframes.at(-1).transform, /rotateY\(0/);
  assert.equal(cardPhysics.generateFlightPlan({ ...base, motionType: 'deal' }, 400).flipKeyframes, null);
});

test('motion: a waypoint bends the path through it', () => {
  const wp = { waypointX: 300, waypointY: 200, waypointOffset: 0.4 };
  const plan = cardPhysics.generateFlightPlan({ ...base, ...wp, motionType: 'sweep' }, 450);
  let best = Infinity;
  for (const k of plan.keyframes) { const p = parse(k.transform); best = Math.min(best, Math.hypot(p.x - 300, p.y - 200)); }
  assert.ok(best < 20, `closest approach to waypoint ${best}`);
});

test('motion: cards slide low; the dealing arc stays shallow', () => {
  const plan = cardPhysics.generateFlightPlan({ ...base, targetY: 600, targetX: 700, motionType: 'deal' }, 400);
  const lift = Math.max(...plan.keyframes.map(k => 600 - parse(k.transform).y));
  assert.ok(lift < 45, `peak lift ${lift}px`);
});
