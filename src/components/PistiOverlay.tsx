import React, { useEffect, useRef, useState } from 'react';
import { SlamEvent } from '../types/game';
import { getLanguage, onLanguageChange, Language } from '../utils/i18n';

interface PistiOverlayProps {
  slam: SlamEvent | null;
  onComplete: () => void;
}

export const PistiOverlay: React.FC<PistiOverlayProps> = React.memo(({ slam, onComplete }) => {
  const [lang, setLang] = useState<Language>(getLanguage());
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const firedIdRef = useRef<string | null>(null);

  useEffect(() => onLanguageChange(setLang), []);

  useEffect(() => {
    if (!slam) return;
    firedIdRef.current = null;

    const duration = slam.type === 'five_slam_instant_win' ? 1300 : 850;
    const slamId = slam.id;
    const timer = window.setTimeout(() => {
      if (firedIdRef.current !== slamId) {
        firedIdRef.current = slamId;
        onCompleteRef.current();
      }
    }, duration);

    return () => window.clearTimeout(timer);
  }, [slam?.id, slam?.type]);

  if (!slam) return null;

  const isDouble = slam.type === 'double_pisti';
  const isFiveWin = slam.type === 'five_slam_instant_win';
  const isPisti = slam.type === 'pisti' || isDouble || isFiveWin;
  const isJack = slam.type === 'jack_sweep';

  const texts = {
    tr: {
      move: slam.playerName,
      fiveTitle: "5'E BASTI",
      fiveSub: 'MAÇ ANINDA KAZANILDI',
      doubleTitle: 'ÇİFT PİŞTİ',
      doubleSub: '+20 PUAN',
      pistiTitle: 'PİŞTİ',
      pistiSub: '+10 PUAN',
      jackTitle: 'VALE SÜPÜRDÜ',
      jackSub: 'MASA TEMİZLENDİ',
      matchTitle: 'TOPLADI'
    },
    en: {
      move: slam.playerName,
      fiveTitle: 'FIVE SLAM',
      fiveSub: 'INSTANT MATCH VICTORY',
      doubleTitle: 'DOUBLE PİŞTİ',
      doubleSub: '+20 POINTS',
      pistiTitle: 'PİŞTİ',
      pistiSub: '+10 POINTS',
      jackTitle: 'JACK SWEEP',
      jackSub: 'TABLE CLEARED',
      matchTitle: 'CAPTURED'
    },
    de: {
      move: slam.playerName,
      fiveTitle: 'FÜNFER-SCHLAG',
      fiveSub: 'SOFORTIGER MATCH-SIEG',
      doubleTitle: 'DOPPEL-PIŞTI',
      doubleSub: '+20 PUNKTE',
      pistiTitle: 'PIŞTI',
      pistiSub: '+10 PUNKTE',
      jackTitle: 'BUBEN-ABRÄUMER',
      jackSub: 'TISCH GERÄUMT',
      matchTitle: 'EINGESAMMELT'
    },
    es: {
      move: slam.playerName,
      fiveTitle: 'GOLPE DE CINCO',
      fiveSub: 'VICTORIA INSTANTÁNEA',
      doubleTitle: 'DOBLE PİŞTİ',
      doubleSub: '+20 PUNTOS',
      pistiTitle: 'PİŞTİ',
      pistiSub: '+10 PUNTOS',
      jackTitle: 'BARRIDA DE SOTA',
      jackSub: 'MESA LIMPIA',
      matchTitle: 'RECOGIDO'
    }
  }[lang];

  return (
    <div className="fixed inset-x-0 top-16 sm:top-20 pointer-events-none z-50 flex flex-col items-center justify-start overflow-hidden px-4">
      {/* Peripheral Vignette Pulse */}
      <div
        className={`fixed inset-0 pointer-events-none transition-opacity duration-200 -z-10 ${
          isFiveWin
            ? 'shadow-[inset_0_0_90px_rgba(239,68,68,0.4)]'
            : isDouble
            ? 'shadow-[inset_0_0_80px_rgba(217,70,239,0.3)]'
            : isPisti
            ? 'shadow-[inset_0_0_80px_rgba(245,158,11,0.3)]'
            : 'shadow-[inset_0_0_55px_rgba(56,189,248,0.2)]'
        }`}
      />

      {/* Expanding Felt Shockwave Ring */}
      {isPisti && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center -z-10">
          <div
            className={`w-64 h-64 rounded-full border-2 animate-ping opacity-75 ${
              isFiveWin
                ? 'border-red-400 shadow-[0_0_60px_rgba(239,68,68,0.75)]'
                : isDouble
                ? 'border-fuchsia-400 shadow-[0_0_60px_rgba(217,70,239,0.75)]'
                : 'border-amber-400 shadow-[0_0_55px_rgba(245,158,11,0.75)]'
            }`}
            style={{ animationDuration: '0.7s', animationIterationCount: 1 }}
          />
        </div>
      )}

      {/* Tactile Casino Plaque Banner */}
      <div
        onAnimationEnd={() => {
          if (slam && firedIdRef.current !== slam.id) {
            firedIdRef.current = slam.id;
            onCompleteRef.current();
          }
        }}
        className="relative flex flex-col items-center animate-banner-pop max-w-md w-full"
      >
        <div className="mb-1 bg-slate-950/90 border border-white/15 px-3 py-0.5 rounded-full text-[10px] font-bold tracking-[0.18em] uppercase text-slate-300 shadow-lg backdrop-blur-md">
          {texts.move}
        </div>

        {isFiveWin ? (
          <div className="flex flex-col items-center text-center px-6 py-2.5 rounded-2xl bg-slate-950/95 border border-red-400/65 shadow-[0_14px_40px_rgba(0,0,0,0.85),0_0_30px_rgba(239,68,68,0.5)] backdrop-blur-md">
            <h1 className="text-3xl sm:text-5xl font-arcade tracking-[0.12em] text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-red-400 to-rose-600">
              {texts.fiveTitle}
            </h1>
            <span className="text-[11px] sm:text-xs font-extrabold text-amber-200 tracking-[0.22em] mt-0.5">
              {texts.fiveSub}
            </span>
          </div>
        ) : isDouble ? (
          <div className="flex flex-col items-center text-center px-6 py-2.5 rounded-2xl bg-slate-950/95 border border-fuchsia-400/60 shadow-[0_14px_40px_rgba(0,0,0,0.85),0_0_28px_rgba(217,70,239,0.45)] backdrop-blur-md">
            <h1 className="text-3xl sm:text-5xl font-arcade tracking-[0.12em] text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-fuchsia-300 to-purple-500">
              {texts.doubleTitle}
            </h1>
            <span className="text-xs sm:text-sm font-black text-amber-300 tracking-[0.22em] tabular-nums">
              {texts.doubleSub}
            </span>
          </div>
        ) : isPisti ? (
          <div className="flex flex-col items-center text-center px-7 py-2.5 rounded-2xl bg-slate-950/95 border border-amber-400/65 shadow-[0_14px_40px_rgba(0,0,0,0.85),0_0_28px_rgba(245,158,11,0.45)] backdrop-blur-md">
            <h1 className="text-3xl sm:text-5xl font-arcade tracking-[0.18em] text-transparent bg-clip-text bg-gradient-to-b from-white via-amber-200 to-amber-500">
              {texts.pistiTitle}
            </h1>
            <span className="text-xs sm:text-sm font-black text-amber-300 tracking-[0.22em] tabular-nums">
              {texts.pistiSub}
            </span>
          </div>
        ) : isJack ? (
          <div className="flex flex-col items-center text-center px-5 py-2 rounded-2xl bg-slate-950/95 border border-sky-400/50 shadow-[0_14px_35px_rgba(0,0,0,0.8),0_0_22px_rgba(56,189,248,0.35)] backdrop-blur-md">
            <h1 className="text-2xl sm:text-4xl font-arcade tracking-[0.12em] text-transparent bg-clip-text bg-gradient-to-b from-white via-sky-200 to-sky-400">
              {texts.jackTitle}
            </h1>
            <span className="text-[11px] font-bold text-sky-300 tracking-[0.2em]">
              {texts.jackSub}
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-center px-4 py-1.5 rounded-xl bg-slate-950/90 border border-white/15 shadow-lg">
            <h1 className="text-lg sm:text-xl font-arcade tracking-[0.14em] text-amber-200">
              {texts.matchTitle}
            </h1>
          </div>
        )}
      </div>
    </div>
  );
});
