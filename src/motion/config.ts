/**
 * Card Motion Engine v2 — single source of truth.
 *
 * Every animation number lives here so the game logic, the flight engine and the
 * Motion Lab can never drift apart. The old engine hard-coded a fast, low slide
 * (8–34 px lift, 280 ms deals); this one is built around a cinematic dealer:
 * high arcs, real 3D pitch, long soft landings and almost no wobble.
 */

export type MotionType =
  | 'deal'
  | 'play'
  | 'sweep'
  | 'jack'
  | 'pisti_slam'
  | 'center_reveal';

export type MotionTempo = 'cinematic' | 'balanced' | 'brisk';
export type MotionQuality = 'auto' | 'low' | 'medium' | 'high';

export type MotionEase = 'outQuart' | 'outQuint' | 'inOutCubic';

export interface FlightProfile {
  /** Base flight time in ms at 1.0 tempo. */
  baseMs: number;
  /** Extra ms per pixel travelled. */
  distanceMs: number;
  minMs: number;
  maxMs: number;
  /** Arc height in px before the distance bonus. */
  baseArc: number;
  /** Extra arc px per pixel travelled. */
  arcPerDistance: number;
  maxArc: number;
  /** Nose-up pitch at the apex, degrees. */
  pitch: number;
  /** Aerodynamic bank into the curve, degrees. */
  bank: number;
  /** Extra throw spin, degrees. */
  spin: number;
  /** Share of the timeline spent pulling the card back before the throw. */
  anticipation: number;
  /** Share of the timeline where travel ends and the landing settle begins. */
  travelEnd: number;
  /** Lateral curve magnitude (px per px of distance). */
  curve: number;
  /** Perspective growth at the apex. */
  liftScale: number;
  /** Shadow opacity at ground level. */
  shadowStrength: number;
  /** Shadow spread at the apex. */
  shadowScale: number;
  /** When the face flip starts/ends, as a share of the timeline. */
  flip: [number, number];
  /** Delay before the next card in a batch, in ms. */
  stagger: number;
  ease: MotionEase;
}

const CINEMATIC: Record<MotionType, FlightProfile> = {
  // Dealing: a crisp throw with a visible arc, the card turns over near the end.
  deal: {
    baseMs: 560,
    distanceMs: 0.1,
    minMs: 470,
    maxMs: 720,
    baseArc: 82,
    arcPerDistance: 0.1,
    maxArc: 128,
    pitch: 22,
    bank: 7,
    spin: 0,
    anticipation: 0.05,
    travelEnd: 0.86,
    curve: 0.07,
    liftScale: 0.11,
    shadowStrength: 0.34,
    shadowScale: 1.1,
    flip: [0.42, 0.74],
    stagger: 92,
    ease: 'outQuart'
  },
  // Playing from the hand: pull back, then a confident, high throw.
  play: {
    baseMs: 520,
    distanceMs: 0.11,
    minMs: 450,
    maxMs: 700,
    baseArc: 96,
    arcPerDistance: 0.12,
    maxArc: 150,
    pitch: 27,
    bank: 9,
    spin: 5,
    anticipation: 0.1,
    travelEnd: 0.84,
    curve: 0.08,
    liftScale: 0.14,
    shadowStrength: 0.36,
    shadowScale: 1.16,
    flip: [0.28, 0.62],
    stagger: 0,
    ease: 'outQuart'
  },
  // Collecting a pile: cards rise in sequence and stream to the winner.
  sweep: {
    baseMs: 660,
    distanceMs: 0.12,
    minMs: 560,
    maxMs: 860,
    baseArc: 74,
    arcPerDistance: 0.14,
    maxArc: 140,
    pitch: 20,
    bank: 13,
    spin: 8,
    anticipation: 0.12,
    travelEnd: 1,
    curve: 0.18,
    liftScale: 0.12,
    shadowStrength: 0.28,
    shadowScale: 1.2,
    flip: [0.24, 0.6],
    stagger: 26,
    ease: 'inOutCubic'
  },
  // Jack sweep: the showpiece. Wide fan, long hang, dramatic arrival.
  jack: {
    baseMs: 840,
    distanceMs: 0.14,
    minMs: 720,
    maxMs: 1040,
    baseArc: 118,
    arcPerDistance: 0.16,
    maxArc: 180,
    pitch: 31,
    bank: 15,
    spin: 12,
    anticipation: 0.14,
    travelEnd: 1,
    curve: 0.22,
    liftScale: 0.18,
    shadowStrength: 0.3,
    shadowScale: 1.24,
    flip: [0.2, 0.56],
    stagger: 34,
    ease: 'inOutCubic'
  },
  // Pişti strike: raised high, hangs for a beat, then slammed down.
  pisti_slam: {
    baseMs: 760,
    distanceMs: 0.08,
    minMs: 680,
    maxMs: 920,
    baseArc: 122,
    arcPerDistance: 0.08,
    maxArc: 168,
    pitch: 36,
    bank: 14,
    spin: 0,
    anticipation: 0,
    travelEnd: 1,
    curve: 0.05,
    liftScale: 0.22,
    shadowStrength: 0.42,
    shadowScale: 0.9,
    flip: [0.04, 0.3],
    stagger: 0,
    ease: 'outQuart'
  },
  // A card turned over in the middle: spotlight, slow flip, soft descent.
  center_reveal: {
    baseMs: 680,
    distanceMs: 0.09,
    minMs: 600,
    maxMs: 860,
    baseArc: 96,
    arcPerDistance: 0.08,
    maxArc: 136,
    pitch: 20,
    bank: 5,
    spin: 0,
    anticipation: 0,
    travelEnd: 0.88,
    curve: 0.04,
    liftScale: 0.16,
    shadowStrength: 0.38,
    shadowScale: 1.05,
    flip: [0.14, 0.54],
    stagger: 120,
    ease: 'outQuart'
  }
};

const TEMPO_SCALE: Record<MotionTempo, number> = {
  cinematic: 1,
  balanced: 0.86,
  brisk: 0.7
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface LabOverrides {
  tempoScale?: number;
  arcScale?: number;
  pitchScale?: number;
  bankScale?: number;
  staggerScale?: number;
  shadowScale?: number;
  durationScale?: number;
  profiles?: Partial<Record<MotionType, Partial<FlightProfile>>>;
}

class MotionEngineConfig {
  private tempo: MotionTempo = 'cinematic';
  private quality: MotionQuality = 'auto';
  private reducedMotionOverride: boolean | null = null;
  private lab: LabOverrides | null = null;

  public setTempo(tempo: MotionTempo) {
    this.tempo = tempo;
  }

  public getTempo(): MotionTempo {
    return this.tempo;
  }

  public setQuality(quality: MotionQuality) {
    this.quality = quality;
  }

  public getQuality(): MotionQuality {
    return this.quality;
  }

  /** `null` follows the operating system preference. */
  public setReducedMotion(override: boolean | null) {
    this.reducedMotionOverride = override;
  }

  public prefersReducedMotion(): boolean {
    if (this.reducedMotionOverride !== null) return this.reducedMotionOverride;
    return (
      typeof window !== 'undefined' &&
      !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );
  }

  public setLabOverrides(overrides: LabOverrides | null) {
    this.lab = overrides;
  }

  public getLabOverrides(): LabOverrides | null {
    return this.lab;
  }

  /** Effective time multiplier for the current tempo, lab settings and reduced motion. */
  public timeScale(): number {
    if (this.prefersReducedMotion()) return 0.001;
    const lab = this.lab?.durationScale ?? 1;
    const tempo = this.lab?.tempoScale ?? TEMPO_SCALE[this.tempo];
    return tempo * lab;
  }

  public tempoScale(): number {
    return TEMPO_SCALE[this.tempo];
  }

  public profile(type: MotionType): FlightProfile {
    const base = CINEMATIC[type];
    const override = this.lab?.profiles?.[type];
    const merged = override ? { ...base, ...override } : base;
    if (!this.lab) return merged;
    return {
      ...merged,
      baseArc: merged.baseArc * (this.lab.arcScale ?? 1),
      maxArc: merged.maxArc * (this.lab.arcScale ?? 1),
      pitch: merged.pitch * (this.lab.pitchScale ?? 1),
      bank: merged.bank * (this.lab.bankScale ?? 1),
      stagger: merged.stagger * (this.lab.staggerScale ?? 1),
      shadowStrength: merged.shadowStrength * (this.lab.shadowScale ?? 1)
    };
  }

  /** Flight duration used by both the animation and the scheduling timers. */
  public duration(type: MotionType, distancePx = 0): number {
    if (this.prefersReducedMotion()) return 1;
    const p = this.profile(type);
    const raw = clamp(p.baseMs + distancePx * p.distanceMs, p.minMs, p.maxMs);
    return Math.round(raw * this.timeScale());
  }

  public arc(type: MotionType, hint?: number, distancePx = 0): number {
    const p = this.profile(type);
    const base = hint ?? p.baseArc;
    return clamp(base + distancePx * p.arcPerDistance, 24, p.maxArc);
  }

  public stagger(type: MotionType): number {
    if (this.prefersReducedMotion()) return 1;
    return Math.round(this.profile(type).stagger * this.timeScale());
  }

  public pause(): number {
    if (this.prefersReducedMotion()) return 1;
    return Math.round(190 * this.timeScale());
  }

  public sampleCount(): number {
    if (this.prefersReducedMotion()) return 2;
    const q = this.effectiveQuality();
    if (q === 'low') return 20;
    if (q === 'medium') return 34;
    return 58;
  }

  public shadowsEnabled(): boolean {
    if (this.prefersReducedMotion()) return false;
    return this.effectiveQuality() !== 'low';
  }

  public effectiveQuality(): Exclude<MotionQuality, 'auto'> {
    if (this.quality !== 'auto') return this.quality;
    if (typeof navigator === 'undefined') return 'high';
    const cores = navigator.hardwareConcurrency || 4;
    if (cores <= 2) return 'low';
    if (cores <= 4) return 'medium';
    return 'high';
  }
}

export const motion = new MotionEngineConfig();

/** Profiles are exported for the Motion Lab UI. */
export const MOTION_PROFILES = CINEMATIC;
export const MOTION_TYPES: MotionType[] = [
  'deal',
  'play',
  'sweep',
  'jack',
  'pisti_slam',
  'center_reveal'
];
