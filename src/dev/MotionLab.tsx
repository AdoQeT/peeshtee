import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlyingCard3D } from '../components/animation/FlyingCard3D';
import { motion, MOTION_TYPES, type LabOverrides, type MotionType } from '../motion/config';

/**
 * Dev-only Motion Lab (`?motionlab=1`).
 *
 * Tune the cinematic feel with sliders, preview a real flight through the same
 * engine the game uses, then copy the JSON into `src/motion/config.ts`.
 */
export function MotionLab() {
  const [open, setOpen] = useState(true);
  const [type, setType] = useState<MotionType>('deal');
  const [durationScale, setDurationScale] = useState(1);
  const [arcScale, setArcScale] = useState(1);
  const [pitchScale, setPitchScale] = useState(1);
  const [bankScale, setBankScale] = useState(1);
  const [shadowScale, setShadowScale] = useState(1);
  const [runId, setRunId] = useState(0);
  const [fps, setFps] = useState(60);
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 1200,
    h: typeof window !== 'undefined' ? window.innerHeight : 800
  });
  const frameCount = useRef(0);
  const lastFps = useRef(performance.now());

  const overrides: LabOverrides = useMemo(
    () => ({ durationScale, arcScale, pitchScale, bankScale, shadowScale }),
    [durationScale, arcScale, pitchScale, bankScale, shadowScale]
  );

  useEffect(() => {
    motion.setLabOverrides(overrides);
  }, [overrides]);

  useEffect(() => {
    const onResize = () =>
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      frameCount.current++;
      const now = performance.now();
      if (now - lastFps.current >= 500) {
        setFps(Math.round((frameCount.current * 1000) / (now - lastFps.current)));
        frameCount.current = 0;
        lastFps.current = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const exportJson = useCallback(() => {
    const payload = JSON.stringify(overrides, null, 2);
    void navigator.clipboard?.writeText(payload);
    // eslint-disable-next-line no-console
    console.log('[MotionLab] overrides', payload);
  }, [overrides]);

  const reset = useCallback(() => {
    setDurationScale(1);
    setArcScale(1);
    setPitchScale(1);
    setBankScale(1);
    setShadowScale(1);
    motion.setLabOverrides(null);
    setRunId(v => v + 1);
  }, []);

  const startX = Math.round(viewport.w * 0.18);
  const startY = Math.round(viewport.h * 0.82);
  const targetX = Math.round(viewport.w * 0.5);
  const targetY = Math.round(viewport.h * 0.46);
  const duration = motion.duration(type, Math.hypot(targetX - startX, targetY - startY));

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 10001 }}
        className="px-4 py-2 rounded-xl bg-violet-500 text-white font-black text-sm shadow-2xl cursor-pointer"
      >
        Motion Lab
      </button>
    );
  }

  const Slider = ({
    label,
    value,
    onChange,
    min = 0.4,
    max = 1.8
  }: {
    label: string;
    value: number;
    onChange: (v: number) => void;
    min?: number;
    max?: number;
  }) => (
    <label className="block text-[11px] font-bold text-slate-300">
      <span className="flex justify-between">
        <span>{label}</span>
        <span className="text-violet-300">{value.toFixed(2)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={0.02}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full accent-violet-500"
      />
    </label>
  );

  return (
    <>
      <div
        style={{
          position: 'fixed',
          left: 16,
          top: 16,
          zIndex: 10000,
          width: 280
        }}
        className="rounded-2xl bg-slate-950/95 border border-violet-500/40 p-4 text-white shadow-2xl backdrop-blur"
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-xs font-black tracking-widest text-violet-300">
              MOTION LAB
            </div>
            <div className="text-[10px] text-slate-400">
              {fps} fps • {duration} ms
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
          >
            gizle
          </button>
        </div>

        <div className="flex flex-wrap gap-1 mb-3">
          {MOTION_TYPES.map(t => (
            <button
              key={t}
              onClick={() => {
                setType(t);
                setRunId(v => v + 1);
              }}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                type === t ? 'bg-violet-500 text-white' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <Slider label="Süre" value={durationScale} onChange={setDurationScale} />
          <Slider label="Yay" value={arcScale} onChange={setArcScale} />
          <Slider label="Pitch" value={pitchScale} onChange={setPitchScale} />
          <Slider label="Bank" value={bankScale} onChange={setBankScale} />
          <Slider label="Gölge" value={shadowScale} onChange={setShadowScale} />
        </div>

        <div className="flex gap-2 mt-3">
          <button
            onClick={() => setRunId(v => v + 1)}
            className="flex-1 px-3 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-xs font-black cursor-pointer"
          >
            Uçur
          </button>
          <button
            onClick={exportJson}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-black cursor-pointer"
          >
            JSON
          </button>
          <button
            onClick={reset}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-black cursor-pointer"
          >
            Sıfırla
          </button>
        </div>
      </div>

      {runId >= 0 && (
        <FlyingCard3D
          key={`${runId}-${type}`}
          id={`lab-${runId}-${type}`}
          flight={{
            startX,
            startY,
            targetX,
            targetY,
            startRotation: -14,
            targetRotation: 0,
            startFaceUp: true,
            endFaceUp: true,
            startScale: 0.9,
            targetScale: 1,
            motionType: type
          }}
          sizeClass="w-24 h-[140px] rounded-xl"
          zIndex={9999}
          defaultDuration={520}
          defaultArcHeight={96}
          front={
            <div className="w-full h-full rounded-xl bg-gradient-to-br from-rose-500 to-red-700 border-2 border-white/80 flex items-center justify-center text-white text-3xl font-black">
              A♠
            </div>
          }
          back={
            <div className="w-full h-full rounded-xl bg-gradient-to-br from-indigo-600 to-slate-900 border-2 border-white/30" />
          }
        />
      )}
    </>
  );
}
