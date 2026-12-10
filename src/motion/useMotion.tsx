import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { motion, type MotionQuality, type MotionTempo } from './config';

interface MotionContextValue {
  tempo: MotionTempo;
  quality: MotionQuality;
  reducedMotion: boolean;
}

const MotionContext = createContext<MotionContextValue>({
  tempo: 'cinematic',
  quality: 'auto',
  reducedMotion: false
});

export interface MotionProviderProps {
  tempo?: MotionTempo;
  quality?: MotionQuality;
  /** `true` forces reduced motion, `false`/undefined follows the OS preference. */
  reducedMotion?: boolean;
  children: React.ReactNode;
}

/**
 * Wires the saved player settings into the motion engine and keeps the rest of
 * the app (and the Motion Lab) reading the same values.
 */
export function MotionProvider({
  tempo = 'cinematic',
  quality = 'auto',
  reducedMotion = false,
  children
}: MotionProviderProps) {
  useEffect(() => {
    motion.setTempo(tempo);
    motion.setQuality(quality);
    motion.setReducedMotion(reducedMotion ? true : null);
  }, [tempo, quality, reducedMotion]);

  const value = useMemo(
    () => ({ tempo, quality, reducedMotion: reducedMotion || motion.prefersReducedMotion() }),
    [tempo, quality, reducedMotion]
  );

  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export function useMotionSettings() {
  return useContext(MotionContext);
}
