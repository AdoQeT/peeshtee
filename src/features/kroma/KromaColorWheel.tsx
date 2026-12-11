import React, { useEffect } from 'react';
import { UnoColor } from '../uno/unoTypes';
import { Language } from '../../utils/i18n';
import { getKromaColorLabel } from './kromaTheme';

interface KromaColorWheelProps {
  isOpen: boolean;
  lang: Language;
  onSelectColor: (color: UnoColor) => void;
}

const CHOICES: Array<{ color: UnoColor; key: string; bg: string; ring: string }> = [
  { color: 'red', key: '1', bg: 'from-red-500 to-rose-700', ring: 'hover:ring-red-300' },
  { color: 'blue', key: '2', bg: 'from-sky-400 to-blue-700', ring: 'hover:ring-sky-300' },
  { color: 'green', key: '3', bg: 'from-emerald-400 to-green-700', ring: 'hover:ring-emerald-300' },
  { color: 'yellow', key: '4', bg: 'from-yellow-300 to-amber-600', ring: 'hover:ring-amber-200' }
];

export const KromaColorWheel: React.FC<KromaColorWheelProps> = ({
  isOpen,
  lang,
  onSelectColor
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const hit = CHOICES.find((c) => c.key === e.key);
      if (hit) {
        e.preventDefault();
        onSelectColor(hit.color);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onSelectColor]);

  if (!isOpen) return null;

  const title =
    lang === 'en'
      ? 'Choose Color'
      : lang === 'de'
        ? 'Farbe wählen'
        : lang === 'es'
          ? 'Elige color'
          : 'Renk Seç';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
      <div className="w-full max-w-xs rounded-3xl bg-[#0c0f14] border border-white/15 p-6 shadow-2xl text-center space-y-5">
        <h3 className="text-lg font-bold text-white tracking-tight">{title}</h3>
        <div className="grid grid-cols-2 gap-3">
          {CHOICES.map((c) => (
            <button
              key={c.color}
              type="button"
              onClick={() => onSelectColor(c.color)}
              className={`relative h-24 rounded-2xl bg-gradient-to-br ${c.bg} ring-2 ring-white/20 ${c.ring} hover:scale-[1.03] active:scale-95 transition-all flex flex-col items-center justify-center shadow-lg cursor-pointer`}
            >
              <span className="text-sm font-black text-white drop-shadow">
                {getKromaColorLabel(c.color, lang)}
              </span>
              <span className="mt-1 text-[10px] font-mono font-bold text-white/75 bg-black/25 px-1.5 py-0.5 rounded">
                {c.key}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
