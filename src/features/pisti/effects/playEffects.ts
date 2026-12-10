/**
 * Presentation side of a Pişti play: sound, particles, confetti, screen shake and the slam banner.
 * The game rules live in ../engine/playOutcome.ts; this file only decides how a result *feels*.
 */
import confetti from 'canvas-confetti';
import type { Card, Player, SlamEvent } from '../../../types/game';
import { sound } from '../../../core/audio/soundEngine';
import { particleEngine } from '../../../core/particles/particleEngine';
import type { PlayKind, PlayOutcome } from '../engine/playOutcome';

interface Burst {
  sound: () => void;
  particles?: (x: number, y: number) => void;
  confetti?: confetti.Options;
  shake: boolean;
}

const BURSTS: Partial<Record<PlayKind, Burst>> = {
  five_slam: {
    sound: () => sound.playDoublePisti(),
    particles: (x, y) => particleEngine.triggerPistiExplosion(x, y, true),
    confetti: { particleCount: 220, spread: 130, origin: { y: 0.4 } },
    shake: true
  },
  double_pisti: {
    sound: () => sound.playDoublePisti(),
    particles: (x, y) => particleEngine.triggerPistiExplosion(x, y, true),
    confetti: { particleCount: 140, spread: 90, origin: { y: 0.5 } },
    shake: true
  },
  pisti: {
    sound: () => sound.playPistiSlam(),
    particles: (x, y) => particleEngine.triggerPistiExplosion(x, y, false),
    confetti: { particleCount: 80, spread: 70, origin: { y: 0.6 } },
    shake: true
  },
  jack_sweep: {
    sound: () => sound.playJackSweep(),
    particles: (x, y) => particleEngine.triggerJackVortex(x, y),
    shake: false
  },
  match_sweep: {
    sound: () => sound.playMatchSweep(),
    shake: false
  }
};

/** Fires every effect for a finished play. `shake` is the table's screen-shake trigger. */
export function runPlayEffects(
  outcome: PlayOutcome,
  at: { x: number; y: number },
  shake: () => void
): void {
  const burst = BURSTS[outcome.kind];
  if (!burst) return;
  if (burst.shake) shake();
  burst.sound();
  burst.particles?.(at.x, at.y);
  if (burst.confetti) confetti(burst.confetti);
}

export function buildSlamEvent(
  outcome: PlayOutcome,
  card: Card,
  actor: Player,
  now: number = Date.now()
): SlamEvent | null {
  if (!outcome.slamType) return null;
  return {
    id: `slam-${outcome.kind === 'five_slam' ? 'five-' : ''}${now}`,
    type: outcome.slamType,
    card,
    playerId: actor.id,
    playerName: actor.name,
    pointsAwarded: outcome.slamPoints,
    timestamp: now
  };
}
