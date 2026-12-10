import test from 'node:test';
import assert from 'node:assert/strict';
import { cardPhysics } from '../src/core/physics/cardPhysicsEngine.ts';
import { motion } from '../src/motion/config.ts';

// Sampling density must not depend on the CI machine's core count.
cardPhysics.setQuality('high');
cardPhysics.setTempo('cinematic');
cardPhysics.setReducedMotion(false);

const TYPES = ['deal', 'play', 'sweep', 'jack', 'pisti_slam', 'center_reveal'];
const EXPECTED_DURATION = {
  deal: [470, 720],
  play: [450, 700],
  sweep: [560, 860],
  jack: [720, 1040],
  pisti_slam: [680, 920],
  center_reveal: [600, 860]
};

const base = {
  startX: 100,
  startY: 600,
  targetX: 640,
  targetY: 360,
  startRotation: -12,
  targetRotation: 7,
  startFaceUp: true,
  endFaceUp: true
};

const parse = tf => {
  const m = tf.match(
    /translate3d\(([-\d.]+)px, ([-\d.]+)px.*rotate\(([-\d.]+)deg\).*scale\(([-\d.]+)\)/
  );
  return { x: +m[1], y: +m[2], rot: +m[3], scale: +m[4] };
};

for (const motionType of TYPES) {
  test(`motion: ${motionType} starts at the source and lands exactly on the target`, () => {
    const plan = cardPhysics.generateFlightPlan({ ...base, motionType, targetScale: 1 }, 450);
    const first = parse(plan.keyframes[0].transform);
    const last = parse(plan.keyframes.at(-1).transform);
    assert.ok(Math.abs(first.x - base.startX) < 1 && Math.abs(first.y - base.startY) < 1, 'start position');
    assert.ok(Math.abs(last.x - base.targetX) < 1, 'end x');
    assert.ok(Math.abs(last.y - base.targetY) < 3, 'end y');
    assert.ok(Math.abs(last.scale - 1) < 0.02, `end scale ${last.scale}`);
  });

  test(`motion: ${motionType} is cinematic in duration and free of bad frames`, () => {
    const plan = cardPhysics.generateFlightPlan({ ...base, motionType }, 450);
    const [min, max] = EXPECTED_DURATION[motionType];
    assert.ok(plan.durationMs >= min && plan.durationMs <= max, `duration ${plan.durationMs}`);

    let prev = null;
    for (const k of plan.keyframes) {
      assert.ok(!/NaN|Infinity/.test(String(k.transform)));
      const cur = parse(k.transform);
      if (prev) assert.ok(Math.hypot(cur.x - prev.x, cur.y - prev.y) < 120, 'jump between frames');
      prev = cur;
    }
    for (const k of plan.shadowKeyframes ?? []) {
      assert.ok(k.opacity >= 0 && k.opacity <= 0.6);
    }
  });

  test(`motion: ${motionType} lifts the card off the felt`, () => {
    const plan = cardPhysics.generateFlightPlan({ ...base, motionType }, 450);
    const peak = Math.max(...plan.frames.map(f => f.height));
    const profile = motion.profile(motionType);
    assert.ok(peak >= profile.baseArc * 0.75, `peak lift ${peak}px for ${motionType}`);
    assert.ok(peak <= profile.maxArc * 1.05, `peak lift ${peak}px too high`);
  });
}

test('motion: face flips are sampled from the source face to the target face', () => {
  const plan = cardPhysics.generateFlightPlan(
    { ...base, startFaceUp: false, endFaceUp: true, motionType: 'deal' },
    400
  );
  assert.match(plan.flipKeyframes[0].transform, /rotateY\(180/);
  assert.match(plan.flipKeyframes.at(-1).transform, /rotateY\(0/);
  assert.equal(
    cardPhysics.generateFlightPlan({ ...base, motionType: 'deal' }, 400).flipKeyframes,
    null
  );
  assert.ok(plan.flipWindow && plan.flipWindow.begin < plan.flipWindow.end);
});

test('motion: a waypoint bends the path through it', () => {
  const wp = { waypointX: 300, waypointY: 200, waypointOffset: 0.4 };
  const plan = cardPhysics.generateFlightPlan({ ...base, ...wp, motionType: 'sweep' }, 450);
  let best = Infinity;
  for (const k of plan.keyframes) {
    const p = parse(k.transform);
    best = Math.min(best, Math.hypot(p.x - 300, p.y - 200));
  }
  assert.ok(best < 24, `closest approach to waypoint ${best}`);
});

test('motion: pisti slam raises the card high before striking', () => {
  const plan = cardPhysics.generateFlightPlan({ ...base, motionType: 'pisti_slam' }, 450);
  const peak = Math.max(...plan.frames.map(f => f.height));
  assert.ok(peak >= 110, `slam lift ${peak}px`);
  const last = plan.frames.at(-1);
  assert.ok(last.height < 2, 'ends on the table');
});

test('motion: tempo changes duration without changing the destination', () => {
  cardPhysics.setTempo('cinematic');
  const cinematic = cardPhysics.generateFlightPlan({ ...base, motionType: 'deal' }, 450);
  cardPhysics.setTempo('brisk');
  const brisk = cardPhysics.generateFlightPlan({ ...base, motionType: 'deal' }, 450);
  cardPhysics.setTempo('cinematic');
  assert.ok(brisk.durationMs < cinematic.durationMs, 'brisk is faster');
  const end = parse(brisk.keyframes.at(-1).transform);
  assert.ok(Math.abs(end.x - base.targetX) < 1 && Math.abs(end.y - base.targetY) < 3);
});

test('motion: reduced motion snaps instantly to the destination', () => {
  cardPhysics.setReducedMotion(true);
  const plan = cardPhysics.generateFlightPlan({ ...base, motionType: 'jack' }, 450);
  assert.equal(plan.durationMs, 1);
  assert.equal(plan.shadowKeyframes, null);
  const first = parse(plan.keyframes[0].transform);
  assert.ok(Math.abs(first.x - base.targetX) < 1 && Math.abs(first.y - base.targetY) < 1);
  cardPhysics.setReducedMotion(false);
});

test('motion: low quality disables the drop shadow', () => {
  cardPhysics.setQuality('low');
  const plan = cardPhysics.generateFlightPlan({ ...base, motionType: 'deal' }, 450);
  assert.equal(plan.shadowKeyframes, null);
  cardPhysics.setQuality('high');
  const high = cardPhysics.generateFlightPlan({ ...base, motionType: 'deal' }, 450);
  assert.ok(high.shadowKeyframes && high.shadowKeyframes.length > 10);
});
