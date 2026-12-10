import React, { useLayoutEffect, useRef } from 'react';
import { cardPhysics, type CardFlightParams } from '../../core/physics/cardPhysicsEngine';

/** Everything the physics engine needs, plus timing. Shared by every card game. */
export type FlightSpec = Pick<
  CardFlightParams,
  | 'startX'
  | 'startY'
  | 'targetX'
  | 'targetY'
  | 'startRotation'
  | 'targetRotation'
  | 'startFaceUp'
  | 'endFaceUp'
  | 'waypointX'
  | 'waypointY'
  | 'waypointRotation'
  | 'waypointScale'
  | 'waypointOffset'
  | 'motionType'
> & {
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

/**
 * One card flying across the screen with a flip: the single implementation behind both the
 * Pişti and the UNO animation layers. Games only supply the two card faces and defaults.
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

    const flightAnim = el.animate(plan.keyframes, {
      duration: plan.durationMs,
      easing: plan.easing,
      fill: 'forwards'
    });
    const flipAnim =
      innerRef.current && plan.flipKeyframes
        ? innerRef.current.animate(plan.flipKeyframes, {
            duration: plan.durationMs,
            easing: plan.flipEasing,
            fill: 'forwards'
          })
        : null;
    const shadowAnim =
      shadowRef.current && plan.shadowKeyframes
        ? shadowRef.current.animate(plan.shadowKeyframes, {
            duration: plan.durationMs,
            easing: 'linear',
            fill: 'forwards'
          })
        : null;

    let finished = false;
    const complete = () => {
      if (!finished) {
        finished = true;
        onCompleteRef.current?.();
      }
    };
    flightAnim.onfinish = complete;
    // Backgrounded tabs can skip the finish event, so a timer guarantees the game moves on.
    const fallbackTimer = window.setTimeout(complete, plan.durationMs + 35);

    return () => {
      finished = true;
      window.clearTimeout(fallbackTimer);
      try {
        flightAnim.cancel();
        flipAnim?.cancel();
        shadowAnim?.cancel();
      } catch {
        /* animation already gone */
      }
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
      {/* Shadow: a soft dark copy of the card that the flight plan moves independently. */}
      <div
        ref={shadowRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          zIndex,
          pointerEvents: 'none',
          opacity: 0.5,
          transform: startTransform,
          background: 'rgba(0, 0, 0, 0.85)',
          filter: 'blur(7px)',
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
          perspective: '1000px',
          transformStyle: 'preserve-3d',
          transform: startTransform,
          willChange: 'transform',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.55)'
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
