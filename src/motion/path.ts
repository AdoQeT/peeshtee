/**
 * Pure flight-path maths for the card motion engine.
 *
 * No React, no DOM, no GSAP: feed it two points and it returns a sampled
 * cinematic trajectory. Keeping this pure makes the feel testable and lets the
 * Motion Lab preview exact game values.
 */

import { motion, type MotionType } from './config.ts';

export interface FlightParams {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  startRotation: number;
  targetRotation: number;
  startFaceUp: boolean;
  endFaceUp: boolean;
  startScale?: number;
  targetScale?: number;
  arcHeight?: number;
  waypointX?: number;
  waypointY?: number;
  waypointRotation?: number;
  waypointScale?: number;
  waypointOffset?: number;
  motionType?: MotionType;
}

export interface MotionFrame {
  t: number;
  x: number;
  y: number;
  rot: number;
  scale: number;
  pitch: number;
  roll: number;
  height: number;
  heightNorm: number;
  shadowX: number;
  shadowY: number;
  shadowScale: number;
  shadowOpacity: number;
}

export interface FlipWindow {
  from: number;
  to: number;
  begin: number;
  end: number;
}

export interface MotionPath {
  durationMs: number;
  frames: MotionFrame[];
  flip: FlipWindow | null;
  shadow: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);
const easeOutQuint = (t: number) => 1 - Math.pow(1 - t, 5);
const easeInQuart = (t: number) => t * t * t * t;
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const easeFor = (kind: 'outQuart' | 'outQuint' | 'inOutCubic') =>
  kind === 'outQuint' ? easeOutQuint : kind === 'inOutCubic' ? easeInOutCubic : easeOutQuart;

interface Pose {
  x: number;
  y: number;
  rot: number;
  scale: number;
  pitch: number;
  roll: number;
  height: number;
  heightNorm: number;
}

function shadowFrom(
  pose: Pose,
  baseScale: number,
  strength: number,
  spread: number,
  shadowOn: boolean
): Pick<MotionFrame, 'shadowX' | 'shadowY' | 'shadowScale' | 'shadowOpacity'> {
  if (!shadowOn) {
    return { shadowX: pose.x, shadowY: pose.y, shadowScale: 1, shadowOpacity: 0 };
  }
  const lift = pose.heightNorm;
  return {
    shadowX: pose.x + pose.height * 0.22,
    shadowY: pose.y + 7 + pose.height * 0.46,
    shadowScale: baseScale * (1 + (spread - 1) * lift),
    shadowOpacity: strength * (1 - 0.58 * lift)
  };
}

export function buildMotionPath(
  params: FlightParams,
  type: MotionType = params.motionType ?? 'deal'
): MotionPath {
  const profile = motion.profile(type);
  const reduced = motion.prefersReducedMotion();
  const startScale = params.startScale ?? 1;
  const targetScale = params.targetScale ?? 1;

  const dx = params.targetX - params.startX;
  const dy = params.targetY - params.startY;
  const dist = Math.hypot(dx, dy);

  const flip: FlipWindow | null =
    params.startFaceUp === params.endFaceUp
      ? null
      : {
          from: params.startFaceUp ? 0 : 180,
          to: params.endFaceUp ? 0 : 180,
          begin: profile.flip[0],
          end: profile.flip[1]
        };

  const durationMs = reduced ? 1 : motion.duration(type, dist);

  if (reduced) {
    const pose: Pose = {
      x: params.targetX,
      y: params.targetY,
      rot: params.targetRotation,
      scale: targetScale,
      pitch: 0,
      roll: 0,
      height: 0,
      heightNorm: 0
    };
    const frames: MotionFrame[] = [
      {
        t: 0,
        ...pose,
        ...{ shadowX: pose.x, shadowY: pose.y, shadowScale: 1, shadowOpacity: 0 }
      },
      {
        t: 1,
        ...pose,
        ...{ shadowX: pose.x, shadowY: pose.y, shadowScale: 1, shadowOpacity: 0 }
      }
    ];
    return { durationMs: 1, frames, flip: null, shadow: false };
  }

  const shadowOn = motion.shadowsEnabled();
  const sampler =
    type === 'pisti_slam'
      ? slamSampler(params, type, startScale, targetScale, dist)
      : type === 'center_reveal'
        ? revealSampler(params, type, startScale, targetScale)
        : travelSampler(params, type, startScale, targetScale, dist);

  const count = motion.sampleCount();
  const frames: MotionFrame[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const pose = sampler(t);
    frames.push({
      t,
      ...pose,
      ...shadowFrom(
        pose,
        startScale + (targetScale - startScale) * t,
        profile.shadowStrength,
        profile.shadowScale,
        shadowOn
      )
    });
  }

  return { durationMs, frames, flip, shadow: shadowOn };
}

// ---------------------------------------------------------------------------
// Deal / play / sweep / jack
// ---------------------------------------------------------------------------

function travelSampler(
  p: FlightParams,
  type: MotionType,
  startScale: number,
  targetScale: number,
  dist: number
): (t: number) => Pose {
  const pr = motion.profile(type);
  const ease = easeFor(pr.ease);
  const dx = p.targetX - p.startX;
  const dy = p.targetY - p.startY;
  const nx = dist > 1 ? -dy / dist : 0;
  const ny = dist > 1 ? dx / dist : 0;
  const ux = dist > 1 ? dx / dist : 0;
  const peak = motion.arc(type, p.arcHeight, dist);
  const curveMag = clamp(dist * pr.curve, 4, 70);
  const side = nx === 0 && ny === 0 ? 1 : Math.sign(nx || ny || 1);
  const hasWaypoint = p.waypointX !== undefined && p.waypointY !== undefined;
  const u = clamp(p.waypointOffset ?? 0.4, 0.15, 0.85);

  // Quadratic bezier control point. With a waypoint it is solved so the path passes through it.
  let cx = p.startX + dx * 0.5 + nx * curveMag;
  let cy = p.startY + dy * 0.5 + ny * curveMag;
  if (hasWaypoint) {
    const k = 2 * u * (1 - u);
    cx = (p.waypointX! - (1 - u) * (1 - u) * p.startX - u * u * p.targetX) / k;
    cy = (p.waypointY! - (1 - u) * (1 - u) * p.startY - u * u * p.targetY) / k;
  }

  const a = pr.anticipation;
  const travelEnd = pr.travelEnd;

  return (t: number): Pose => {
    // Wind-up: lean back and lift slightly before the throw.
    const wind = a > 0 ? (t < a ? easeOutCubic(t / a) : 1) : 0;
    const windFade = a > 0 ? Math.pow(1 - clamp(t / Math.max(a, 0.0001), 0, 1), 1) : 0;

    let tp = clamp((t - a) / (travelEnd - a), 0, 1);
    if (a > 0 && t < a) tp = 0;
    const s = ease(tp);
    const inv = 1 - s;

    let x = inv * inv * p.startX + 2 * inv * s * cx + s * s * p.targetX;
    let y = inv * inv * p.startY + 2 * inv * s * cy + s * s * p.targetY;

    // The wind-up melts away as the throw starts.
    const windAmount = wind * windFade;
    x += -ux * 14 * windAmount;
    y += -4 * windAmount;

    const hNorm =
      Math.sin(Math.PI * Math.pow(tp, 0.74)) * (1 - 0.16 * tp) +
      0.06 * windAmount;
    const height = peak * hNorm;

    const rotProgress = easeOutCubic(tp);
    let rot = p.startRotation + (p.targetRotation - p.startRotation) * rotProgress;
    rot += side * pr.spin * Math.sin(Math.PI * tp) * (1 - 0.35 * tp);

    let scale =
      lerp(startScale, targetScale, easeOutCubic(tp)) *
      (1 + pr.liftScale * hNorm + 0.05 * windAmount);
    if (hasWaypoint && p.waypointScale !== undefined) {
      scale += Math.sin(Math.PI * tp) * (p.waypointScale - Math.max(startScale, targetScale)) * 0.5;
    }

    // Landing: the card presses into the felt and rebounds once. Weight comes from the
    // press (a quick squash in scale plus a tiny drop), not from an elastic wobble.
    if (travelEnd < 1 && t > travelEnd && pr.press > 0) {
      const w = (t - travelEnd) / (1 - travelEnd);
      const damp = Math.exp(-3.2 * w);
      const wave = Math.sin(Math.PI * 2.2 * w);
      scale *= 1 - pr.press * wave * damp;
      y += wave * damp * pr.press * 22;
      rot += side * wave * damp * pr.press * 14;
    }

    const pitch = pr.pitch * Math.sin(Math.PI * Math.pow(tp, 0.58));
    const roll = side * pr.bank * Math.sin(Math.PI * tp);

    return { x, y, rot, scale, pitch, roll, height, heightNorm: clamp(hNorm, 0, 1.25) };
  };
}

// ---------------------------------------------------------------------------
// Pişti slam
// ---------------------------------------------------------------------------

function slamSampler(
  p: FlightParams,
  type: MotionType,
  startScale: number,
  targetScale: number,
  dist: number
): (t: number) => Pose {
  const pr = motion.profile(type);
  const dx = p.targetX - p.startX;
  const dy = p.targetY - p.startY;
  const lift = Math.min(pr.maxArc, pr.baseArc + dist * pr.arcPerDistance);
  const apexX = p.startX + dx * 0.42;
  const apexY = p.startY + dy * 0.42 - lift;
  const side = Math.sign(dx || 1);

  return (t: number): Pose => {
    if (t < 0.34) {
      const e = easeOutCubic(t / 0.34);
      return {
        x: lerp(p.startX, apexX, e),
        y: lerp(p.startY, apexY, e),
        scale: lerp(startScale, startScale + 0.28, e),
        pitch: pr.pitch * e,
        rot: lerp(p.startRotation, lerp(p.startRotation, p.targetRotation, 0.2), e),
        roll: side * pr.bank * 0.35 * e,
        height: lift * e,
        heightNorm: e
      };
    }
    if (t < 0.46) {
      const h = (t - 0.34) / 0.12;
      return {
        x: apexX + dx * 0.03 * h,
        y: apexY - 5 * Math.sin(Math.PI * h * 0.5),
        scale: startScale + 0.28 + 0.03 * h,
        pitch: pr.pitch + 4 * h,
        rot: lerp(p.startRotation, p.targetRotation, 0.2 + 0.06 * h),
        roll: side * pr.bank * 0.35 * (1 - 0.4 * h),
        height: lift + 5 * h,
        heightNorm: 1 + 0.03 * h
      };
    }
    if (t < 0.58) {
      const e = easeInQuart((t - 0.46) / 0.12);
      const fromX = apexX + dx * 0.03;
      const fromY = apexY - 5;
      return {
        x: lerp(fromX, p.targetX, e),
        y: lerp(fromY, p.targetY, e),
        scale: lerp(startScale + 0.31, targetScale, e),
        pitch: lerp(pr.pitch + 4, 0, e),
        rot: lerp(lerp(p.startRotation, p.targetRotation, 0.26), p.targetRotation, e),
        roll: side * pr.bank * 0.2 * (1 - e),
        height: (lift + 5) * (1 - e),
        heightNorm: 1 - e
      };
    }

    // Impact: a hard press, one small rebound, then still.
    const w = (t - 0.58) / 0.42;
    const damp = Math.exp(-4.2 * w);
    const wave = Math.sin(Math.PI * 2.4 * w);
    return {
      x: p.targetX,
      y: p.targetY + wave * damp * pr.press * 30,
      scale: targetScale * (1 - pr.press * wave * damp),
      pitch: 0,
      rot: p.targetRotation + side * wave * damp * 3,
      roll: 0,
      height: 0,
      heightNorm: 0
    };
  };
}

// ---------------------------------------------------------------------------
// Center reveal
// ---------------------------------------------------------------------------

function revealSampler(
  p: FlightParams,
  type: MotionType,
  startScale: number,
  targetScale: number
): (t: number) => Pose {
  const pr = motion.profile(type);
  const dx = p.targetX - p.startX;
  const dy = p.targetY - p.startY;
  const dist = Math.hypot(dx, dy);
  const peak = motion.arc(type, p.arcHeight, dist);
  const side = Math.sign(dx || 1);
  const travelEnd = pr.travelEnd;

  return (t: number): Pose => {
    const tp = clamp(t / travelEnd, 0, 1);
    const e = easeOutQuint(tp);
    const x = p.startX + dx * e;
    let y = p.startY + dy * e;
    const hNorm = Math.sin(Math.PI * Math.pow(tp, 0.62)) * (1 - 0.08 * tp);
    const height = peak * hNorm;
    let scale = lerp(startScale, targetScale, e) * (1 + pr.liftScale * hNorm);
    const rot = lerp(p.startRotation, p.targetRotation, easeInOutCubic(tp));

    if (t > travelEnd) {
      const w = (t - travelEnd) / (1 - travelEnd);
      const damp = Math.exp(-3.2 * w);
      const wave = Math.sin(Math.PI * 2.2 * w);
      y += wave * damp * pr.press * 22;
      scale *= 1 - pr.press * wave * damp;
    }

    return {
      x,
      y,
      rot,
      scale,
      pitch: pr.pitch * Math.sin(Math.PI * tp) * 0.8,
      roll: -side * pr.bank * Math.sin(Math.PI * tp) * 0.5,
      height,
      heightNorm: clamp(hNorm, 0, 1.2)
    };
  };
}
