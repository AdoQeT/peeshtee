import React, { useLayoutEffect, useRef } from 'react';
import { cardPhysics, type CardFlightParams } from '../../core/physics/cardPhysicsEngine';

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

/** Table feedback when a card touches down: ring size, strength, color, timing and haptic pulse. */
const IMPACT: Partial<
  Record<
    NonNullable<FlightSpec['motionType']>,
    { scale: number; opacity: number; ms: number; at: number; border: string; glow: string; haptic?: number }
  >
> = {
  play: {
    scale: 1.85,
    opacity: 0.24,
    ms: 360,
    at: 0.78,
    border: '1.5px solid rgba(255,255,255,0.5)',
    glow: '0 0 18px rgba(255,255,255,0.16)',
    haptic: 8
  },
  jack: {
    scale: 2.35,
    opacity: 0.34,
    ms: 460,
    at: 0.48,
    border: '2px solid rgba(125,211,252,0.7)',
    glow: '0 0 28px rgba(56,189,248,0.28)',
    haptic: 14
  },
  pisti_slam: {
    scale: 3.3,
    opacity: 0.48,
    ms: 560,
    at: 0.58,
    border: '2px solid rgba(251,191,36,0.85)',
    glow: '0 0 34px rgba(245,158,11,0.4)',
    haptic: 28
  }
};

/**
 * One card flying across the screen with a flip.
 *
 * The path is sampled by the pure motion engine and played with the Web Animations
 * API, so it runs on the compositor. Only `transform` and `opacity` are animated.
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
  const ringRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const duration = flight.duration ?? defaultDuration;
  const startScale = flight.startScale ?? 1;
  const targetScale = flight.targetScale ?? 1;
  const arcHeight = flight.arcHeight ?? defaultArcHeight;

  useLayoutEffect(() => {
    let hapticTimer = 0;
    const el = outerRef.current;
    if (!el) return;

    const plan = cardPhysics.generateFlightPlan(
      { ...flight, startScale, targetScale, arcHeight },
      duration
    );
    const inner = innerRef.current;
    const shadow = shadowRef.current;
    const ring = ringRef.current;

    let finished = false;
    const complete = () => {
      if (!finished) {
        finished = true;
        onCompleteRef.current?.();
      }
    };

    // The flight is played by the browser's own animation timeline: it runs off the
    // main thread, so React renders and game logic can't make a card stutter.
    const animations: Animation[] = [];
    const opts: KeyframeAnimationOptions = {
      duration: plan.durationMs,
      easing: 'linear',
      fill: 'both'
    };
    const main = el.animate(plan.keyframes, opts);
    animations.push(main);
    if (shadow && plan.shadowKeyframes) animations.push(shadow.animate(plan.shadowKeyframes, opts));
    if (inner && plan.flipKeyframes) animations.push(inner.animate(plan.flipKeyframes, opts));

    // Table feedback at the moment of touchdown.
    const impact = IMPACT[flight.motionType ?? 'deal'];
    const reduced = plan.durationMs <= 2;
    if (ring && impact && !reduced) {
      const ringAnim = ring.animate(
        [
          { opacity: 0, transform: `translate3d(${flight.targetX}px, ${flight.targetY}px, 0) translate(-50%, -50%) scale(0.55)` },
          { opacity: impact.opacity, transform: `translate3d(${flight.targetX}px, ${flight.targetY}px, 0) translate(-50%, -50%) scale(0.8)`, offset: 0.18 },
          { opacity: 0, transform: `translate3d(${flight.targetX}px, ${flight.targetY}px, 0) translate(-50%, -50%) scale(${impact.scale})` }
        ],
        { duration: impact.ms, delay: plan.durationMs * impact.at, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'both' }
      );
      animations.push(ringAnim);
      if (impact.haptic && typeof navigator !== 'undefined' && navigator.vibrate) {
        const timer = window.setTimeout(() => navigator.vibrate?.(impact.haptic ?? 0), plan.durationMs * impact.at);
        hapticTimer = timer;
      }
    }

    main.onfinish = complete;
    if (reduced) complete();

    // Backgrounded tabs can pause animations; guarantee the game moves on.
    const fallbackTimer = window.setTimeout(complete, plan.durationMs + 90);

    return () => {
      finished = true;
      window.clearTimeout(fallbackTimer);
      if (hapticTimer) window.clearTimeout(hapticTimer);
      animations.forEach(a => a.cancel());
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
        ref={ringRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          zIndex: zIndex - 1,
          width: 120,
          height: 120,
          borderRadius: '50%',
          pointerEvents: 'none',
          opacity: 0,
          transform: `translate3d(${flight.targetX}px, ${flight.targetY}px, 0) translate(-50%, -50%) scale(0.55)`,
          border: IMPACT[flight.motionType ?? 'deal']?.border ?? '1.5px solid rgba(255,255,255,0.5)',
          boxShadow: IMPACT[flight.motionType ?? 'deal']?.glow ?? '0 0 20px rgba(255,255,255,0.16)',
          willChange: 'transform, opacity'
        }}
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
          willChange: 'transform'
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
