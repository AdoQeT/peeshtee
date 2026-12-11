import React, { useEffect, useRef } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { Language } from '../../utils/i18n';

interface RadialEmoteWheelProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelectEmote?: (emoji: string) => void;
  triggerTitle: string;
  lang: Language;
}

const EMOTE_ITEMS: Array<{ emoji: string; labels: Record<Language, string> }> = [
  { emoji: '🔥', labels: { tr: 'Alev', en: 'On Fire', de: 'Heiß', es: 'En Llamas' } },
  { emoji: '😎', labels: { tr: 'Usta İşi', en: 'Masterplay', de: 'Meisterhaft', es: 'Jugada Maestra' } },
  { emoji: '☕', labels: { tr: 'Çay Molası', en: 'Tea Break', de: 'Teepause', es: 'Hora del Té' } },
  { emoji: '👏', labels: { tr: 'Tebrikler', en: 'Well Played', de: 'Gut gespielt', es: 'Bien Jugado' } },
  { emoji: '🃏', labels: { tr: 'Vale Sürprizi', en: 'Jack Surprise', de: 'Buben-Überraschung', es: 'Sorpresa de Sota' } },
  { emoji: '😅', labels: { tr: 'Şansa Bak', en: 'Close One', de: 'Knapp', es: 'Por Poco' } },
  { emoji: '😡', labels: { tr: 'Olmadı Bu!', en: 'No Way!', de: 'Nicht doch!', es: '¡No Puede Ser!' } },
  { emoji: '👑', labels: { tr: 'Masa Hakimi', en: 'Table Sovereign', de: 'Tischkönig', es: 'Rey de la Mesa' } }
];

export const RadialEmoteWheel: React.FC<RadialEmoteWheelProps> = React.memo(
  ({ isOpen, onToggle, onClose, onSelectEmote, triggerTitle, lang }) => {
    const containerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      if (!isOpen) return;
      const handleKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      const handleOutside = (e: MouseEvent) => {
        if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
          onClose();
        }
      };
      window.addEventListener('keydown', handleKey);
      window.addEventListener('mousedown', handleOutside);
      return () => {
        window.removeEventListener('keydown', handleKey);
        window.removeEventListener('mousedown', handleOutside);
      };
    }, [isOpen, onClose]);

    return (
      <div ref={containerRef} className="relative shrink-0">
        <button
          type="button"
          onClick={onToggle}
          title={triggerTitle}
          aria-label={triggerTitle}
          aria-expanded={isOpen}
          className={`p-2.5 rounded-2xl border shadow-xl transition-all active:scale-95 cursor-pointer flex items-center justify-center ${
            isOpen
              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
              : 'bg-slate-950/85 hover:bg-slate-900 border-white/15 hover:border-amber-400/60 text-amber-300'
          }`}
        >
          <MessageCircle className="w-5 h-5" aria-hidden="true" />
        </button>

        {isOpen && (
          <div
            role="menu"
            className="absolute bottom-14 right-0 z-50 w-44 h-44 rounded-full bg-slate-950/95 border border-amber-400/70 shadow-[0_16px_45px_rgba(0,0,0,0.92)] backdrop-blur-xl animate-in zoom-in-95 duration-150 flex items-center justify-center"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            {EMOTE_ITEMS.map((item, idx, arr) => {
              const angle = (idx / arr.length) * Math.PI * 2 - Math.PI / 2;
              const radius = 58;
              const x = Math.round(Math.cos(angle) * radius);
              const y = Math.round(Math.sin(angle) * radius);
              const label = item.labels[lang] || item.labels.en;

              return (
                <button
                  key={item.emoji}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSelectEmote?.(item.emoji);
                    onClose();
                  }}
                  title={label}
                  aria-label={label}
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`
                  }}
                  className="w-10 h-10 rounded-full bg-slate-900 hover:bg-amber-400/20 border border-white/15 hover:border-amber-400 flex items-center justify-center text-xl transition-transform hover:scale-120 active:scale-90 cursor-pointer shadow-md"
                >
                  {item.emoji}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }
);
