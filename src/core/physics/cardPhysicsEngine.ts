/**
 * Card motion engine (v2 — cinematic dealer).
 *
 * Public API kept compatible with the previous engine: callers still ask for a
 * `GeneratedFlightPlan` and still get keyframes. The difference is the feel:
 * longer throws, real 3D arcs, high apexes and weighty but wobble-free landings.
 * The numbers themselves live in `src/motion/config.ts`.
 */

import { motion, type MotionQuality, type MotionTempo, type MotionType } from '../../motion/config.ts';
import { buildMotionPath, type MotionFrame } from '../../motion/path.ts';
import type { FlightParams } from '../../motion/path.ts';

export type { MotionFrame };

export type CardFlightParams = FlightParams;

export interface GeneratedFlightPlan {
  keyframes: Keyframe[];
  flipKeyframes: Keyframe[] | null;
  /** Drop shadow that follows the card; null when the quality level disables it. */
  shadowKeyframes: Keyframe[] | null;
  /** Raw sampled path, used by the GSAP renderer. */
  frames: MotionFrame[];
  /** When the face turns over, as timeline shares; null when no flip is needed. */
  flipWindow: { from: number; to: number; begin: number; end: number } | null;
  durationMs: number;
  /** Always 'linear': the frames are sampled with their easing already baked in. */
  easing: string;
  flipEasing: string;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const frameTransform = (f: MotionFrame) =>
  `translate3d(${f.x.toFixed(2)}px, ${f.y.toFixed(2)}px, 0) translate(-50%, -50%) ` +
  `rotate(${f.rot.toFixed(2)}deg) rotateX(${f.pitch.toFixed(2)}deg) ` +
  `rotateZ(${f.roll.toFixed(2)}deg) scale(${f.scale.toFixed(3)})`;

const shadowTransform = (f: MotionFrame) =>
  `translate3d(${f.shadowX.toFixed(2)}px, ${f.shadowY.toFixed(2)}px, 0) ` +
  `translate(-50%, -50%) rotate(${f.rot.toFixed(2)}deg) scale(${f.shadowScale.toFixed(3)})`;

class CardPhysicsEngine {
  public setQuality(quality: MotionQuality) {
    motion.setQuality(quality);
  }

  public setTempo(tempo: MotionTempo) {
    motion.setTempo(tempo);
  }

  public setReducedMotion(override: boolean | null) {
    motion.setReducedMotion(override);
  }

  public generateFlightPlan(
    params: CardFlightParams,
    _baseDurationMs: number = 480
  ): GeneratedFlightPlan {
    const type: MotionType = params.motionType ?? 'deal';
    const path = buildMotionPath(params, type);

    const keyframes: Keyframe[] = path.frames.map(f => ({
      offset: clamp(f.t, 0, 1),
      transform: frameTransform(f)
    }));

    const shadowKeyframes: Keyframe[] | null = path.shadow
      ? path.frames.map(f => ({
          offset: clamp(f.t, 0, 1),
          opacity: Number(f.shadowOpacity.toFixed(3)),
          transform: shadowTransform(f)
        }))
      : null;

    return {
      keyframes,
      flipKeyframes: this.buildFlip(path.flip),
      shadowKeyframes,
      frames: path.frames,
      flipWindow: path.flip,
      durationMs: path.durationMs,
      easing: 'linear',
      flipEasing: 'linear'
    };
  }

  private buildFlip(flip: { from: number; to: number; begin: number; end: number } | null): Keyframe[] | null {
    if (!flip) return null;
    const frames: Keyframe[] = [];
    const n = 24;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const k = clamp((t - flip.begin) / Math.max(0.0001, flip.end - flip.begin), 0, 1);
      frames.push({
        offset: t,
        transform: `rotateY(${lerp(flip.from, flip.to, easeInOutCubic(k)).toFixed(1)}deg)`
      });
    }
    return frames;
  }
}

export const cardPhysics = new CardPhysicsEngine();
