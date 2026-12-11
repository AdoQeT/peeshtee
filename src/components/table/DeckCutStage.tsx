import React, { useEffect, useRef, useState } from 'react';
import type { DeckCutState } from '../../hooks/usePistiGame';
import { CARD_DIMENSIONS, CardBackSurface } from '../CardView';
import { sound } from '../../core/audio/soundEngine';

/**
 * The cut, drawn the way it happens at a real table:
 *   1. the deck is spread face down in a ribbon and the cutter picks a spot,
 *   2. the upper packet is lifted off and set down to the left,
 *   3. the pot cards are dealt from the packet that is now on top,
 *   4. the top packet is placed back over the other one and the deck is squared up.
 *
 * Packet sizes follow the real cut index, so a cut near the top or bottom looks like one.
 */

interface DeckCutStageProps {
  state: DeckCutState;
  cardBack: string;
  onCut?: (cutIndex: number) => void;
}

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Horizontal distance of each packet from the centre. Must match the flight start in usePistiGame. */
export const cutPileOffset = () =>
  typeof window !== 'undefined' && window.innerWidth >= 640 ? 165 : 115;

const deckSlotOffset = () =>
  typeof window !== 'undefined' && window.innerWidth >= 640 ? 72 : 52;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A stack of face-down cards. Thickness follows the card count. */
const Packet: React.FC<{
  count: number;
  cardBack: string;
  style: React.CSSProperties;
}> = ({ count, cardBack, style }) => {
  if (count <= 0) return null;
  const layers = clamp(Math.ceil(count / 6), 1, 9);
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        marginTop: 0,
        willChange: 'transform',
        ...style
      }}
      className={CARD_DIMENSIONS.md.classes}
    >
      {Array.from({ length: layers - 1 }).map((_, i) => (
        <div
          key={i}
          className="absolute inset-0 rounded-[inherit] border border-blue-300/40 bg-blue-900"
          style={{ transform: `translateY(${(layers - 1 - i) * 2.6 + 2.6}px)` }}
        />
      ))}
      <div className="absolute inset-0 rounded-[inherit] shadow-[0_2px_6px_rgba(0,0,0,0.55)]">
        <CardBackSurface cardBack={cardBack} />
      </div>
    </div>
  );
};

export const DeckCutStage: React.FC<DeckCutStageProps> = ({ state, cardBack, onCut }) => {
  const { step, isHumanCutter } = state;
  const off = cutPileOffset();

  // ---- ribbon (waiting for the cut) ------------------------------------------------------
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const [spread, setSpread] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const hoverRef = useRef<number | null>(null);
  hoverRef.current = hover;
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (step !== 'waiting_cut') {
      setSpread(false);
      setHover(null);
      return;
    }
    const id = window.setTimeout(() => setSpread(true), 40);
    return () => window.clearTimeout(id);
  }, [step]);

  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    },
    []
  );

  const isSm = typeof window !== 'undefined' && window.innerWidth >= 640;
  const halfSpan = isSm ? 250 : 132;

  /**
   * Map a pointer x to the cut index. The 52 cards are laid out around the ribbon's centre,
   * spanning +-halfSpan, so the mapping must use that span (not the full ribbon width) or the
   * seam drifts away from the cursor. The result is the gap between two cards: cut = packet size.
   */
  const cutFromClientX = (clientX: number): number | null => {
    const el = ribbonRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0) return null;
    const offset = clientX - (r.left + r.width / 2);
    const cardPos = (offset / halfSpan) * 26 + 25.5;
    return clamp(Math.round(cardPos + 0.5), 1, 51);
  };

  const hoverFromClientX = (clientX: number) => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const idx = cutFromClientX(clientX);
      if (idx !== null && idx !== hoverRef.current) {
        sound.playCardHover();
        setHover(idx);
      }
    });
  };

  // When somebody else is cutting, their hand wanders over the ribbon and settles on the real cut.
  useEffect(() => {
    if (step !== 'waiting_cut' || isHumanCutter) return;
    const target = clamp(state.botCutIndex ?? 8 + Math.floor(Math.random() * 36), 1, 51);
    const start = clamp(target + (Math.random() < 0.5 ? -1 : 1) * (10 + Math.floor(Math.random() * 12)), 4, 48);
    const hops = [start, Math.round((start + target) / 2 + (Math.random() - 0.5) * 8), target];
    const timers: number[] = [];
    hops.forEach((h, n) => {
      timers.push(
        window.setTimeout(() => {
          sound.playCardHover();
          setHover(clamp(h, 1, 51));
        }, 350 + n * 330)
      );
    });
    return () => timers.forEach(window.clearTimeout);
  }, [step, isHumanCutter, state.botCutIndex]);

  // ---- packets -----------------------------------------------------------------------------
  const [apart, setApart] = useState(false);
  useEffect(() => {
    if (step === 'splitting') {
      setApart(false);
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setApart(true)));
      return () => cancelAnimationFrame(id);
    }
    if (step === 'waiting_cut') setApart(false);
    return undefined;
  }, [step]);

  const packetsVisible = step !== 'waiting_cut';
  const aCount = state.cutIndex ?? 26;
  const bCount = clamp(state.pileBCount, 0, 52);
  const aLayers = clamp(Math.ceil(aCount / 6), 1, 9);

  let ax = 0;
  let bx = 0;
  let by = 0;
  let aTransition = `transform 0.6s ${EASE_OUT}`;
  let bTransition = aTransition;
  let scale = 1;
  let opacity = 1;

  if (step === 'splitting') {
    ax = apart ? -off : 0;
    bx = apart ? off : 0;
  } else if (step === 'dealing_pot' || step === 'jack_reveal') {
    ax = -off;
    bx = off;
  } else if (step === 'merging') {
    // The packet that was on top goes back over the other one.
    ax = -off;
    bx = -off;
    by = -(aLayers * 2.6 + 4);
    scale = 1.03;
    bTransition = `transform 0.62s cubic-bezier(0.34, 1.2, 0.5, 1)`;
  } else if (step === 'stowing') {
    ax = -deckSlotOffset();
    bx = -deckSlotOffset();
    by = -(aLayers * 2.6 + 4);
    aTransition = `transform 0.46s ${EASE_OUT}`;
    bTransition = aTransition;
  }
  if (step === 'stowing') opacity = 1;

  return (
    <div className="absolute inset-0 flex items-center justify-center" style={{ opacity }}>
      {step === 'waiting_cut' && (
        <div
          ref={ribbonRef}
          role={isHumanCutter ? 'slider' : undefined}
          tabIndex={isHumanCutter ? 0 : undefined}
          aria-label="Cut the deck"
          aria-valuemin={1}
          aria-valuemax={51}
          aria-valuenow={hover ?? 26}
          onKeyDown={e => {
            if (!isHumanCutter) return;
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              sound.playCardHover();
              setHover(prev => clamp((prev ?? 26) - 1, 1, 51));
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              sound.playCardHover();
              setHover(prev => clamp((prev ?? 26) + 1, 1, 51));
            } else if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onCut?.(hover ?? 26);
            }
          }}
          // The cards slide under the pointer while hovering, so mousedown and mouseup can land on
          // different cards; the click then only reaches this common parent. Cut from here.
          onClick={e => {
            if (!isHumanCutter) return;
            onCut?.(cutFromClientX(e.clientX) ?? hover ?? 26);
          }}
          onPointerMove={e => isHumanCutter && hoverFromClientX(e.clientX)}
          onPointerLeave={() => isHumanCutter && setHover(null)}
          className="relative w-full h-36 sm:h-44 short:h-24 flex items-center justify-center pointer-events-auto"
          style={{ touchAction: 'none' }}
        >
          {/* Seam marker under the hovered spot */}
          {hover !== null && spread && (
            <div
              className="absolute top-0 bottom-0 z-[95] flex flex-col items-center pointer-events-none"
              style={{
                left: `calc(50% + ${((hover - 26) / 26) * halfSpan}px)`,
                // The container shrinks to the badge width, so centre it on the seam itself.
                transform: 'translateX(-50%)',
                transition: 'left 0.12s ease-out'
              }}
            >
              <div className="-mt-5 px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 font-cyber font-black text-[10px] whitespace-nowrap">
                {hover} | {52 - hover}
              </div>
              <div className="w-px flex-1 bg-amber-200/80" />
            </div>
          )}

          {Array.from({ length: 52 }).map((_, idx) => {
            const norm = (idx - 25.5) / 26;
            let x = spread ? norm * halfSpan : 0;
            let y = spread ? norm * norm * 12 : -idx * 0.3;
            let rot = spread ? norm * 12 : 0;
            let sc = 1;
            let z = idx + 1;
            if (hover !== null && spread) {
              const dist = Math.abs(idx - (hover - 0.5));
              x += idx < hover ? -7 : 7;
              if (dist <= 5) {
                const f = 1 - dist / 6;
                y -= 22 * f;
                sc += 0.1 * f;
                rot += (idx < hover ? -5 : 5) * f;
                z = 60 + Math.round(6 - dist);
              }
            }
            const detailed = idx === 51 || (hover !== null && Math.abs(idx - (hover - 0.5)) <= 5) || idx % 5 === 0;
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: '50%',
                  transform: `translate3d(calc(-50% + ${x.toFixed(1)}px), ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`,
                  zIndex: z,
                  transition: spread
                    ? `transform ${hover === null ? 0.5 : 0.14}s ${EASE_OUT}`
                    : 'none',
                  willChange: 'transform'
                }}
                className={`${CARD_DIMENSIONS.md.classes} ${
                  detailed ? '' : 'bg-blue-950 border border-blue-300/25 shadow-sm'
                } ${isHumanCutter ? 'cursor-pointer' : 'pointer-events-none'}`}
              >
                {detailed && <CardBackSurface cardBack={cardBack} />}
              </div>
            );
          })}
        </div>
      )}

      {packetsVisible && (
        <div className="relative w-full h-36 sm:h-44 short:h-24 pointer-events-none">
          <Packet
            count={aCount}
            cardBack={cardBack}
            style={{
              transform: `translate3d(calc(-50% + ${ax}px), -50%, 0) scale(${scale})`,
              transition: aTransition,
              zIndex: 1
            }}
          />
          <Packet
            count={bCount}
            cardBack={cardBack}
            style={{
              transform: `translate3d(calc(-50% + ${bx}px), calc(-50% + ${by}px), 0) scale(${scale})`,
              transition: bTransition,
              zIndex: 2
            }}
          />
        </div>
      )}
    </div>
  );
};
