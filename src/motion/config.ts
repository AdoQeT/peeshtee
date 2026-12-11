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
  /** Squash on touchdown (0 = none, 0.1 = heavy). */
  press: number;
  ease: MotionEase;
}

const PROFILES: Record<MotionType, FlightProfile> = {
  // Dealing: a quick, low pitch across the felt. The card barely leaves the table.
  deal: {
    baseMs: 300,
    distanceMs: 0.07,
    minMs: 250,
    maxMs: 400,
    baseArc: 22,
    arcPerDistance: 0.025,
    maxArc: 38,
    pitch: 9,
    bank: 3,
    spin: 0,
    anticipation: 0,
    travelEnd: 0.82,
    curve: 0.035,
    liftScale: 0.06,
    shadowStrength: 0.42,
    shadowScale: 1.08,
    flip: [0.34, 0.7],
    stagger: 64,
    press: 0.03,
    ease: 'outQuart'
  },
  // Playing from the hand: a short pull-back, then a firm throw that lands with weight.
  play: {
    baseMs: 340,
    distanceMs: 0.08,
    minMs: 290,
    maxMs: 460,
    baseArc: 30,
    arcPerDistance: 0.04,
    maxArc: 52,
    pitch: 12,
    bank: 4,
    spin: 3,
    anticipation: 0.09,
    travelEnd: 0.78,
    curve: 0.04,
    liftScale: 0.1,
    shadowStrength: 0.46,
    shadowScale: 1.14,
    flip: [0.2, 0.55],
    stagger: 0,
    press: 0.055,
    ease: 'outQuart'
  },
  // Collecting a pile: cards gather for a beat, then whip to the winner one after another.
  sweep: {
    baseMs: 420,
    distanceMs: 0.09,
    minMs: 360,
    maxMs: 560,
    baseArc: 30,
    arcPerDistance: 0.05,
    maxArc: 56,
    pitch: 10,
    bank: 7,
    spin: 6,
    anticipation: 0.16,
    travelEnd: 1,
    curve: 0.1,
    liftScale: 0.08,
    shadowStrength: 0.34,
    shadowScale: 1.14,
    flip: [0.2, 0.55],
    stagger: 22,
    press: 0,
    ease: 'inOutCubic'
  },
  // Jack sweep: same idea as a sweep, longer wind-up and a wider throw.
  jack: {
    baseMs: 520,
    distanceMs: 0.1,
    minMs: 450,
    maxMs: 680,
    baseArc: 48,
    arcPerDistance: 0.07,
    maxArc: 84,
    pitch: 14,
    bank: 10,
    spin: 9,
    anticipation: 0.2,
    travelEnd: 1,
    curve: 0.14,
    liftScale: 0.12,
    shadowStrength: 0.34,
    shadowScale: 1.2,
    flip: [0.18, 0.5],
    stagger: 28,
    press: 0,
    ease: 'inOutCubic'
  },
  // Pişti strike: raised, held for a beat, then slammed down hard.
  pisti_slam: {
    baseMs: 620,
    distanceMs: 0.05,
    minMs: 560,
    maxMs: 720,
    baseArc: 96,
    arcPerDistance: 0.05,
    maxArc: 128,
    pitch: 18,
    bank: 6,
    spin: 0,
    anticipation: 0,
    travelEnd: 1,
    curve: 0.03,
    liftScale: 0.2,
    shadowStrength: 0.5,
    shadowScale: 0.95,
    flip: [0.04, 0.3],
    stagger: 0,
    press: 0.1,
    ease: 'outQuart'
  },
  // A card turned over in the middle: a small rise, a slow flip, a soft landing.
  center_reveal: {
    baseMs: 480,
    distanceMs: 0.06,
    minMs: 420,
    maxMs: 620,
    baseArc: 52,
    arcPerDistance: 0.05,
    maxArc: 80,
    pitch: 10,
    bank: 3,
    spin: 0,
    anticipation: 0,
    travelEnd: 0.8,
    curve: 0.02,
    liftScale: 0.14,
    shadowStrength: 0.42,
    shadowScale: 1.1,
    flip: [0.2, 0.62],
    stagger: 100,
    press: 0.04,
    ease: 'outQuart'
  }
};

const TEMPO_SCALE: Record<MotionTempo, number> = {
  cinematic: 1.12,
  balanced: 1,
  brisk: 0.78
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
  private tempo: MotionTempo = 'balanced';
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
    const base = PROFILES[type];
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

  public arc(type: MotionType, _hint?: number, distancePx = 0): number {
    const p = this.profile(type);
    return clamp(p.baseArc + distancePx * p.arcPerDistance, 12, p.maxArc);
  }

  public stagger(type: MotionType): number {
    if (this.prefersReducedMotion()) return 1;
    return Math.round(this.profile(type).stagger * this.timeScale());
  }

  public pause(): number {
    if (this.prefersReducedMotion()) return 1;
    return Math.round(150 * this.timeScale());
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
export const MOTION_PROFILES = PROFILES;
export const MOTION_TYPES: MotionType[] = [
  'deal',
  'play',
  'sweep',
  'jack',
  'pisti_slam',
  'center_reveal'
];
