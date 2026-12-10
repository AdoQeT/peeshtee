import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { cardPhysics, type CardFlightParams } from '../../core/physics/cardPhysicsEngine';
import type { MotionFrame } from '../../motion/path';

/** Everything the physics engine needs, plus timing. Shared by every card game. */
export type FlightSpec = {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  startRotation: number;
  targetRotation: number;
  startFaceUp: boolean;
  endFaceUp: boolean;
  waypointX?: number;
  waypointY?: number;
  waypointRotation?: number;
  waypointScale?: number;
  waypointOffset?: number;
  motionType?: CardFlightParams['motionType'];
  startScale?: number;
  targetScale?: number;
  duration?: number;
  arcHeight?: number;
};

export interface FlyingCard3DProps {
  /** Stable id: the card only restarts its flight when this changes or the flight numbers do. */
  id: string;
  flight: FlightSpec;
  /** Tailwind size + radius classes for the card box. */
  sizeClass: string;
  zIndex: number;
  defaultDuration: number;
  defaultArcHeight: number;
  front: React.ReactNode;
  back: React.ReactNode;
  onComplete?: () => void;
}

const faceStyle = (rotateY: number): React.CSSProperties => ({
  position: 'absolute',
  inset: 0,
  backfaceVisibility: 'hidden',
  WebkitBackfaceVisibility: 'hidden',
  transform: `rotateY(${rotateY}deg)`
});

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function frameTransform(f: MotionFrame) {
  return (
    `translate3d(${f.x.toFixed(2)}px, ${f.y.toFixed(2)}px, 0) translate(-50%, -50%) ` +
    `rotate(${f.rot.toFixed(2)}deg) rotateX(${f.pitch.toFixed(2)}deg) ` +
    `rotateZ(${f.roll.toFixed(2)}deg) scale(${f.scale.toFixed(3)})`
  );
}

function shadowTransform(f: MotionFrame) {
  return (
    `translate3d(${f.shadowX.toFixed(2)}px, ${f.shadowY.toFixed(2)}px, 0) ` +
    `translate(-50%, -50%) rotate(${f.rot.toFixed(2)}deg) scale(${f.shadowScale.toFixed(3)})`
  );
}

/**
 * One card flying across the screen with a flip.
 *
 * The path is sampled by the pure motion engine, then played by a GSAP timeline
 * so every flight shares one ticker with the rest of the choreography. Only
 * `transform` and `opacity` are written — no layout, no filters.
 */
export function FlyingCard3D({
  id,
  flight,
  sizeClass,
  zIndex,
  defaultDuration,
  defaultArcHeight,
  front,
  back,
  onComplete
}: FlyingCard3DProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const duration = flight.duration ?? defaultDuration;
  const startScale = flight.startScale ?? 1;
  const targetScale = flight.targetScale ?? 1;
  const arcHeight = flight.arcHeight ?? defaultArcHeight;

  useLayoutEffect(() => {
    const el = outerRef.current;
    if (!el) return;

    const plan = cardPhysics.generateFlightPlan(
      { ...flight, startScale, targetScale, arcHeight },
      duration
    );
    const frames = plan.frames;
    const last = frames.length - 1;
    const inner = innerRef.current;
    const shadow = shadowRef.current;

    let finished = false;
    const complete = () => {
      if (!finished) {
        finished = true;
        onCompleteRef.current?.();
      }
    };

    const apply = (t: number) => {
      const idx = clamp(Math.round(t * last), 0, last);
      const f = frames[idx];
      if (!f) return;
      el.style.transform = frameTransform(f);
      if (shadow) {
        shadow.style.transform = shadowTransform(f);
        shadow.style.opacity = String(f.shadowOpacity);
      }
      if (inner && plan.flipWindow) {
        const { begin, end, from, to } = plan.flipWindow;
        const raw = clamp((t - begin) / Math.max(0.0001, end - begin), 0, 1);
        inner.style.transform = `rotateY(${lerp(from, to, easeInOutCubic(raw)).toFixed(1)}deg)`;
      }
    };

    apply(0);

    const reduced = plan.durationMs <= 2;
    const tl = gsap.timeline({
      paused: false,
      onComplete: complete
    });
    const progress = { p: 0 };
    tl.to(progress, {
      p: 1,
      duration: Math.max(plan.durationMs, 1) / 1000,
      ease: 'none',
      onUpdate: () => apply(progress.p)
    });

    if (reduced) {
      apply(1);
      tl.progress(1);
    }

    // Backgrounded tabs can stall the ticker; guarantee the game moves on.
    const fallbackTimer = window.setTimeout(complete, plan.durationMs + 90);

    return () => {
      finished = true;
      window.clearTimeout(fallbackTimer);
      tl.kill();
      if (shadow) shadow.style.opacity = '0';
    };
    // The flight is fully described by these numbers; `flight` itself is a new object each render.
  }, [
    id,
    flight.startX,
    flight.startY,
    flight.targetX,
    flight.targetY,
    flight.startRotation,
    flight.targetRotation,
    flight.startFaceUp,
    flight.endFaceUp,
    flight.waypointX,
    flight.waypointY,
    flight.waypointRotation,
    flight.waypointScale,
    flight.waypointOffset,
    flight.motionType,
    duration,
    startScale,
    targetScale,
    arcHeight
  ]);

  const startTransform = `translate3d(${flight.startX}px, ${flight.startY}px, 0) translate(-50%, -50%) rotate(${flight.startRotation}deg) scale(${startScale})`;

  return (
    <>
      {/*
        Shadow: a pre-softened radial gradient. Scaling and fading a gradient is
        free on the compositor, unlike the old blurred rectangle.
      */}
      <div
        ref={shadowRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          zIndex,
          pointerEvents: 'none',
          opacity: 0,
          transform: startTransform,
          background:
            'radial-gradient(ellipse at center, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.38) 42%, rgba(0,0,0,0.12) 68%, transparent 78%)',
          willChange: 'transform, opacity'
        }}
        className={sizeClass}
      />
      <div
        ref={outerRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          zIndex,
          pointerEvents: 'none',
          perspective: '1200px',
          transformStyle: 'preserve-3d',
          transform: startTransform,
          willChange: 'transform',
          filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.45))'
        }}
        className={sizeClass}
      >
        <div
          ref={innerRef}
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            transformStyle: 'preserve-3d',
            transform: `rotateY(${flight.startFaceUp ? 0 : 180}deg)`,
            willChange: 'transform'
          }}
          className="rounded-[inherit]"
        >
          <div style={faceStyle(0)} className="rounded-[inherit]">
            {front}
          </div>
          <div style={faceStyle(180)} className="rounded-[inherit]">
            {back}
          </div>
        </div>
      </div>
    </>
  );
}
