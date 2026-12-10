import { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';

const PORTRAIT_PHONE = '(orientation: portrait) and (max-width: 820px)';

/**
 * The table layouts are built for landscape. On a phone held upright we ask the player to rotate,
 * but never block play: the hint can be dismissed and comes back only on the next rotation.
 */
export function RotateDeviceHint() {
  const [isPortraitPhone, setIsPortraitPhone] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(PORTRAIT_PHONE).matches
  );
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(PORTRAIT_PHONE);
    const onChange = (e: MediaQueryListEvent) => {
      setIsPortraitPhone(e.matches);
      if (!e.matches) setDismissed(false);
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  if (!isPortraitPhone || dismissed) return null;

  return (
    <div
      role="alertdialog"
      aria-label="Telefonu yatay çevir"
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-5 bg-slate-950/95 p-6 text-center backdrop-blur-sm"
    >
      <Smartphone className="h-16 w-16 -rotate-90 text-amber-300 animate-pulse" aria-hidden="true" />
      <p className="font-cyber text-lg font-black tracking-wider text-amber-300">
        Telefonu yatay çevir
      </p>
      <p className="max-w-xs text-sm text-slate-300">
        Masa yatay ekranda tam görünür. İstersen dik de oynayabilirsin.
      </p>
      <button
        onClick={() => setDismissed(true)}
        className="rounded-xl border border-white/20 px-5 py-2 text-sm font-bold text-slate-200 cursor-pointer"
      >
        Dik devam et
      </button>
    </div>
  );
}
