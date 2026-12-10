/**
 * Card motion engine.
 *
 * Turns "this card goes from A to B" into sampled Web Animations keyframes, so every card game
 * shares one motion language. Everything is transform/opacity only (compositor friendly).
 *
 * The feel rests on four ideas:
 *  1. Cards slide low over the felt. The lift is small and only exists to drive scale and shadow.
 *  2. Fast out, soft in: motion starts at full speed and decelerates (ease-out), except sweeps,
 *     which wind up and whip away.
 *  3. Landing has weight: a short press (the card squashes a little) and a damped wobble.
 *  4. The shadow tells the height: it drifts away, softens and fades while the card is airborne.
 */

export interface CardFlightParams {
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
  /** deal = dealing, play = a card played from a hand, sweep = collecting the pile,
   *  jack = jack sweep, pisti_slam = Pişti strike, center_reveal = card revealed in the middle. */
  motionType?: 'deal' | 'play' | 'sweep' | 'jack' | 'pisti_slam' | 'center_reveal';
}

export interface GeneratedFlightPlan {
  keyframes: Keyframe[];
  flipKeyframes: Keyframe[] | null;
  /** Drop shadow that follows the card; null when the quality level disables it. */
  shadowKeyframes: Keyframe[] | null;
  durationMs: number;
  /** Always 'linear': the keyframes are sampled with their easing already baked in. */
  easing: string;
  flipEasing: string;
}

type MotionType = NonNullable<CardFlightParams['motionType']>;

interface Sample {
  x: number;
  y: number;
  rot: number;
  scale: number;
  pitch: number;
  roll: number;
  /** Height above the table in px; drives the shadow. */
  height: number;
  /** 0..1 height relative to this motion's peak. */
  heightNorm: number;
}

interface Profile {
  /** Multiplier on the caller's duration hint. */
  durationFactor: number;
  distanceMs: number;
  minMs: number;
  maxMs: number;
  /** Share of the timeline spent travelling; the rest is the landing settle. */
  travelEnd: number;
  /** Share of the timeline spent on the wind-up (card lifts before it leaves). */
  anticipation: number;
  ease: (t: number) => number;
  peakHeight: (dist: number, hint: number) => number;
  /** Extra scale at the highest point (perspective: closer to the viewer = bigger). */
  liftScale: number;
  pitchMax: number;
  bank: number;
  /** How much the card squashes when it lands, and how far it wobbles (degrees). */
  press: number;
  wobble: number;
  curve: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);
const easeInQuart = (t: number) => t * t * t * t;
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const PROFILES: Record<Exclude<MotionType, 'pisti_slam' | 'center_reveal'>, Profile> = {
  // Dealing: a quick flick across the felt.
  deal: {
    durationFactor: 0.6,
    distanceMs: 0.05,
    minMs: 190,
    maxMs: 420,
    travelEnd: 0.84,
    anticipation: 0,
    ease: easeOutQuart,
    peakHeight: (d, h) => clamp(d * 0.08, 8, Math.min(h, 34)),
    liftScale: 0.08,
    pitchMax: 16,
    bank: 5,
    press: 0.03,
    wobble: 2.2,
    curve: 0.05
  },
  // Playing from the hand: a short pick-up, then a confident throw.
  play: {
    durationFactor: 0.58,
    distanceMs: 0.06,
    minMs: 240,
    maxMs: 460,
    travelEnd: 0.82,
    anticipation: 0.12,
    ease: easeOutQuart,
    peakHeight: (d, h) => clamp(d * 0.12, 14, Math.min(h, 56)),
    liftScale: 0.14,
    pitchMax: 22,
    bank: 6,
    press: 0.05,
    wobble: 3.2,
    curve: 0.06
  },
  // Collecting a pile: wind up slowly, then whip it away. No landing, it leaves the table.
  sweep: {
    durationFactor: 0.78,
    distanceMs: 0.06,
    minMs: 260,
    maxMs: 520,
    travelEnd: 1,
    anticipation: 0.1,
    ease: easeInOutCubic,
    peakHeight: (d, h) => clamp(d * 0.1, 12, Math.min(h, 44)),
    liftScale: 0.1,
    pitchMax: 18,
    bank: 9,
    press: 0,
    wobble: 0,
    curve: 0.16
  },
  jack: {
    durationFactor: 0.88,
    distanceMs: 0.07,
    minMs: 340,
    maxMs: 640,
    travelEnd: 1,
    anticipation: 0.14,
    ease: easeInOutCubic,
    peakHeight: (d, h) => clamp(d * 0.16, 20, Math.min(h, 64)),
    liftScale: 0.2,
    pitchMax: 26,
    bank: 12,
    press: 0,
    wobble: 0,
    curve: 0.2
  }
};

class CardPhysicsEngine {
  private quality: 'auto' | 'low' | 'medium' | 'high' = 'auto';

  public setQuality(quality: 'auto' | 'low' | 'medium' | 'high') {
    this.quality = quality;
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );
  }

  private isLowQuality(): boolean {
    if (this.prefersReducedMotion() || this.quality === 'low') return true;
    return (
      this.quality === 'auto' &&
      typeof navigator !== 'undefined' &&
      (navigator.hardwareConcurrency || 4) <= 2
    );
  }

  public generateFlightPlan(
    params: CardFlightParams,
    baseDurationMs: number = 480
  ): GeneratedFlightPlan {
    const motion: MotionType = params.motionType ?? 'deal';
    const low = this.isLowQuality();
    const reduced = this.prefersReducedMotion();

    const dist = Math.hypot(params.targetX - params.startX, params.targetY - params.startY);
    const samplerFor = this.pickSampler(motion);
    const { duration, sample } = samplerFor(params, baseDurationMs, dist, reduced);

    const hasWaypoint = params.waypointX !== undefined && params.waypointY !== undefined;
    const count = low ? 24 : hasWaypoint ? 96 : 56;
    const keyframes: Keyframe[] = [];
    const shadow: Keyframe[] = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const s = sample(t);
      keyframes.push({
        offset: t,
        transform:
          `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) translate(-50%, -50%) ` +
          `rotate(${s.rot.toFixed(2)}deg) rotateX(${s.pitch.toFixed(1)}deg) ` +
          `rotateZ(${s.roll.toFixed(2)}deg) scale(${s.scale.toFixed(3)})`
      });
      // The shadow slides away from the light and shrinks back as the card comes down.
      const fade = t > 0.78 ? 1 - (t - 0.78) / 0.22 : 1;
      shadow.push({
        offset: t,
        opacity: Number((clamp(0.5 - 0.22 * s.heightNorm, 0.18, 0.5) * fade).toFixed(3)),
        transform:
          `translate3d(${(s.x + s.height * 0.28).toFixed(1)}px, ${(s.y + 3 + s.height * 0.7).toFixed(1)}px, 0) ` +
          `translate(-50%, -50%) rotate(${s.rot.toFixed(2)}deg) scale(${(s.scale * (1 + s.heightNorm * 0.05)).toFixed(3)})`
      });
    }

    return {
      keyframes,
      flipKeyframes: this.flipFor(params, motion),
      shadowKeyframes: low ? null : shadow,
      durationMs: duration,
      easing: 'linear',
      flipEasing: 'linear'
    };
  }

  // ---------------------------------------------------------------------------------------------

  private pickSampler(motion: MotionType) {
    if (motion === 'pisti_slam') return this.slamSampler;
    if (motion === 'center_reveal') return this.revealSampler;
    const profile = PROFILES[motion];
    return (p: CardFlightParams, base: number, dist: number, reduced: boolean) =>
      this.travelSampler(profile, p, base, dist, reduced);
  }

  /** Shared path for deal / play / sweep / jack. */
  private travelSampler(
    pr: Profile,
    p: CardFlightParams,
    base: number,
    dist: number,
    reduced: boolean
  ) {
    const duration = Math.round(
      clamp(base * pr.durationFactor + dist * pr.distanceMs, pr.minMs, pr.maxMs) *
        (reduced ? 0.6 : 1)
    );
    const startScale = p.startScale ?? 1;
    const targetScale = p.targetScale ?? 1;
    const dx = p.targetX - p.startX;
    const dy = p.targetY - p.startY;
    const nx = dist > 1 ? -dy / dist : 0;
    const ny = dist > 1 ? dx / dist : 0;
    const ux = dist > 1 ? dx / dist : 0;
    const peak = pr.peakHeight(dist, p.arcHeight ?? 60);
    const curveMag = clamp(dist * pr.curve, 6, 46);
    const side = nx === 0 && ny === 0 ? 1 : Math.sign(nx || ny || 1);
    const hasWaypoint = p.waypointX !== undefined && p.waypointY !== undefined;
    const u = clamp(p.waypointOffset ?? 0.4, 0.15, 0.85);

    // Quadratic Bezier control point. With a waypoint it is solved so the curve passes through it.
    let cx = p.startX + dx * 0.5 + nx * curveMag;
    let cy = p.startY + dy * 0.5 + ny * curveMag;
    if (hasWaypoint) {
      const k = 2 * u * (1 - u);
      cx = (p.waypointX! - (1 - u) * (1 - u) * p.startX - u * u * p.targetX) / k;
      cy = (p.waypointY! - (1 - u) * (1 - u) * p.startY - u * u * p.targetY) / k;
    }

    const sample = (t: number): Sample => {
      const a = pr.anticipation;
      const travelStart = a;
      const travelEnd = pr.travelEnd;

      // Wind-up: the card lifts and leans back a touch before it leaves.
      const wind = a > 0 && t < a ? easeOutCubic(t / a) : a > 0 ? 1 : 0;
      const windX = -ux * 7 * wind;
      const windY = -9 * wind;

      let tp = clamp((t - travelStart) / (travelEnd - travelStart), 0, 1);
      if (a > 0 && t < a) tp = 0;
      const s = pr.ease(tp);
      const inv = 1 - s;

      let x = inv * inv * p.startX + 2 * inv * s * cx + s * s * p.targetX;
      let y = inv * inv * p.startY + 2 * inv * s * cy + s * s * p.targetY;
      // The wind-up offset melts away as the throw begins.
      const windFade = Math.pow(1 - tp, 3);
      x += windX * windFade;
      y += windY * windFade;

      const hNorm = Math.sin(Math.PI * Math.pow(tp, 0.8)) * (1 - 0.25 * tp);
      const height = peak * hNorm + 9 * wind * windFade;

      const rotProgress = easeOutCubic(tp);
      let rot = p.startRotation + (p.targetRotation - p.startRotation) * rotProgress;
      let scale =
        lerp(startScale, targetScale, easeOutCubic(tp)) *
        (1 + pr.liftScale * hNorm + 0.07 * wind * windFade);
      if (hasWaypoint && p.waypointScale !== undefined) {
        scale += Math.sin(Math.PI * tp) * (p.waypointScale - Math.max(startScale, targetScale)) * 0.5;
      }

      // Landing: a short press and a damped wobble.
      if (travelEnd < 1 && t > travelEnd) {
        const w = (t - travelEnd) / (1 - travelEnd);
        scale *= 1 - pr.press * Math.sin(Math.PI * w) * Math.exp(-2 * w);
        rot += side * pr.wobble * Math.exp(-4.5 * w) * Math.sin(2 * Math.PI * 1.7 * w);
      }

      const pitch = pr.pitchMax * Math.sin(Math.PI * Math.pow(tp, 0.6));
      const roll = side * pr.bank * Math.sin(Math.PI * tp);
      return { x, y, rot, scale, pitch, roll, height, heightNorm: hNorm };
    };

    return { duration, sample };
  }

  /** Pişti strike: the card is raised high, hangs for a beat, then is slammed down hard. */
  private slamSampler = (
    p: CardFlightParams,
    base: number,
    dist: number,
    reduced: boolean
  ) => {
    const duration = Math.round(clamp(base * 0.95, 520, 760) * (reduced ? 0.6 : 1));
    const startScale = p.startScale ?? 1;
    const targetScale = p.targetScale ?? 1;
    const dx = p.targetX - p.startX;
    const dy = p.targetY - p.startY;
    const lift = clamp(110 + dist * 0.08, 110, 150);
    const apexX = p.startX + dx * 0.34;
    const apexY = p.startY + dy * 0.34 - lift;
    const side = Math.sign(dx || 1);

    const sample = (t: number): Sample => {
      let x: number, y: number, scale: number, pitch: number, rot: number, height: number;
      if (t < 0.34) {
        const e = easeOutCubic(t / 0.34);
        x = lerp(p.startX, apexX, e);
        y = lerp(p.startY, apexY, e);
        scale = lerp(startScale, startScale + 0.4, e);
        pitch = 34 * e;
        rot = lerp(p.startRotation, lerp(p.startRotation, p.targetRotation, 0.3), e);
        height = lift * e;
      } else if (t < 0.5) {
        const h = (t - 0.34) / 0.16;
        // A slow float at the top: the beat before the strike.
        x = apexX + dx * 0.04 * h;
        y = apexY - 6 * Math.sin(Math.PI * h * 0.5);
        scale = startScale + 0.4 + 0.04 * h;
        pitch = 34 + 4 * h;
        rot = lerp(p.startRotation, p.targetRotation, 0.3 + 0.08 * h);
        height = lift + 6 * h;
      } else if (t < 0.7) {
        const e = easeInQuart((t - 0.5) / 0.2);
        const fromX = apexX + dx * 0.04;
        const fromY = apexY - 6;
        x = lerp(fromX, p.targetX, e);
        y = lerp(fromY, p.targetY, e);
        scale = lerp(startScale + 0.44, targetScale, e);
        pitch = lerp(38, 0, e);
        rot = lerp(lerp(p.startRotation, p.targetRotation, 0.38), p.targetRotation, e);
        height = (lift + 6) * (1 - e);
      } else {
        // Impact: a hard press then a visible wobble.
        const w = (t - 0.7) / 0.3;
        x = p.targetX;
        y = p.targetY;
        scale = targetScale * (1 - 0.09 * Math.sin(Math.PI * Math.min(1, w * 1.6)) * Math.exp(-1.8 * w));
        pitch = 0;
        rot = p.targetRotation + side * 5 * Math.exp(-4 * w) * Math.sin(2 * Math.PI * 1.5 * w);
        height = 0;
      }
      return {
        x,
        y,
        rot,
        scale,
        pitch,
        roll: side * 5 * Math.sin(Math.PI * Math.min(1, t / 0.7)),
        height,
        heightNorm: clamp(height / lift, 0, 1)
      };
    };
    return { duration, sample };
  };

  /** A card turned over in the middle of the table: it rises, turns in the air, then glides down. */
  private revealSampler = (
    p: CardFlightParams,
    base: number,
    _dist: number,
    reduced: boolean
  ) => {
    const duration = Math.round(clamp(base * 0.9, 420, 700) * (reduced ? 0.6 : 1));
    const startScale = p.startScale ?? 1;
    const targetScale = p.targetScale ?? 1;
    const dx = p.targetX - p.startX;
    const dy = p.targetY - p.startY;
    const peak = clamp(p.arcHeight ?? 100, 70, 110);
    const side = Math.sign(dx || 1);
    const travelEnd = 0.84;

    const sample = (t: number): Sample => {
      const tp = clamp(t / travelEnd, 0, 1);
      // Fast rise, long soft descent.
      const e = easeOutCubic(tp * 0.9) / easeOutCubic(0.9);
      const x = p.startX + dx * e;
      const y = p.startY + dy * e;
      const hNorm = Math.sin(Math.PI * Math.pow(tp, 0.62));
      const height = peak * hNorm;
      let scale = lerp(startScale, targetScale, e) * (1 + 0.32 * hNorm);
      let rot = lerp(p.startRotation, p.targetRotation, easeInOutCubic(tp));
      if (t > travelEnd) {
        const w = (t - travelEnd) / (1 - travelEnd);
        scale *= 1 - 0.04 * Math.sin(Math.PI * w) * Math.exp(-2 * w);
        rot += side * 2.5 * Math.exp(-4.5 * w) * Math.sin(2 * Math.PI * 1.7 * w);
      }
      return {
        x,
        y,
        rot,
        scale,
        pitch: 16 * Math.sin(Math.PI * tp),
        roll: -side * 4 * Math.sin(Math.PI * tp),
        height,
        heightNorm: hNorm
      };
    };
    return { duration, sample };
  };

  /** The turn around the vertical axis, sampled so it can ease like the flight does. */
  private flipFor(p: CardFlightParams, motion: MotionType): Keyframe[] | null {
    if (p.startFaceUp === p.endFaceUp) return null;
    const from = p.startFaceUp ? 0 : 180;
    const to = p.endFaceUp ? 0 : 180;
    // When the turn happens: reveals turn early in the air, deals turn at the top of the throw,
    // the slam stays flat until it comes down.
    const [begin, end] =
      motion === 'center_reveal' ? [0.1, 0.55] : motion === 'pisti_slam' ? [0.05, 0.34] : [0.12, 0.62];
    const frames: Keyframe[] = [];
    const n = 20;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const k = clamp((t - begin) / (end - begin), 0, 1);
      frames.push({
        offset: t,
        transform: `rotateY(${lerp(from, to, easeInOutCubic(k)).toFixed(1)}deg)`
      });
    }
    return frames;
  }
}

export const cardPhysics = new CardPhysicsEngine();
