import React, { useState } from 'react';
import { Check, Lock, X } from 'lucide-react';
import { Card, TableTheme, getCardBackForTheme } from '../../types/game';
import { CardView, CardBackSurface } from '../CardView';
import { TableAtmosphere } from '../TableAtmosphere';
import { UserProfile, calculateLevel } from '../../features/profile/profileManager';
import { isItemLockedByLevel } from '../../features/progression/levelRewards';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { Language } from '../../utils/i18n';
import { sound } from '../../core/audio/soundEngine';
import { TABLE_THEMES, getThemeDef, themeNote, themeStage } from '../../config/tableThemes';

interface TableAtelierModalProps {
  isOpen: boolean;
  theme: TableTheme;
  cardBack: string;
  userProfile: UserProfile;
  lang: Language;
  onSelectTheme: (theme: TableTheme, matchingCardBack?: string) => void;
  onClose: () => void;
}

const PREVIEW_CARDS: Card[] = [
  { id: 'pv-1', suit: 'diamonds', value: 10, symbol: '10', basePoints: 3, isSpecial: true, faceUp: true },
  { id: 'pv-2', suit: 'spades', value: 12, symbol: 'Q', basePoints: 0, isSpecial: false, faceUp: true },
  { id: 'pv-3', suit: 'hearts', value: 1, symbol: 'A', basePoints: 1, isSpecial: true, faceUp: true }
];

const CARD_BACKS: Array<{ id: string; name: string }> = [
  { id: 'classic_blue', name: 'Klasik' },
  { id: 'estoril_sport', name: 'Estoril' },
  { id: 'alpine_platinum', name: 'Alpin' },
  { id: 'melbourne_speed', name: 'Melbourne' },
  { id: 'monaco_royal', name: 'Monako' },
  { id: 'sakura_blossom', name: 'Sakura' },
  { id: 'cyber_neon', name: 'Devre' },
  { id: 'gold_dragon', name: 'Ejder' },
  { id: 'ottoman_tughra', name: 'Tuğra' },
  { id: 'aurora_crystal', name: 'Kristal' },
  { id: 'obsidian_flame', name: 'Alev' }
];

const COPY: Record<
  Language,
  { title: string; backs: string; follow: string; done: string; flip: string }
> = {
  tr: { title: 'Masa teması', backs: 'Kart arkası', follow: 'Temanın kart arkasını kullan', done: 'Tamam', flip: 'Kartlara dokun' },
  en: { title: 'Table theme', backs: 'Card back', follow: "Use the theme's card back", done: 'Done', flip: 'Tap the cards' },
  de: { title: 'Tischthema', backs: 'Kartenrücken', follow: 'Rücken des Themas nutzen', done: 'Fertig', flip: 'Karten antippen' },
  es: { title: 'Tema de mesa', backs: 'Dorso', follow: 'Usar el dorso del tema', done: 'Listo', flip: 'Toca las cartas' }
};

export const TableAtelierModal: React.FC<TableAtelierModalProps> = ({
  isOpen,
  theme,
  cardBack,
  userProfile,
  lang,
  onSelectTheme,
  onClose
}) => {
  useEscapeKey(isOpen, onClose);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  // Starts on when the back in use already belongs to the table in use.
  const [follow, setFollow] = useState(() => cardBack === getCardBackForTheme(theme));

  if (!isOpen) return null;

  const c = COPY[lang] || COPY.tr;
  const level = calculateLevel(userProfile.xp || 0).level;
  const isOwner = Boolean(userProfile.isOwner);
  const active = getThemeDef(theme);

  const isBackLocked = (id: string) => isItemLockedByLevel('card_back', id, level).isLocked && !isOwner;

  const pickTheme = (id: TableTheme) => {
    const lock = isItemLockedByLevel('theme', id, level);
    if (lock.isLocked && !isOwner) return;
    sound.playClick();
    const matching = getCardBackForTheme(id);
    onSelectTheme(id, follow && !isBackLocked(matching) ? matching : undefined);
  };

  const pickBack = (id: string) => {
    if (isBackLocked(id)) return;
    sound.playClick();
    setFollow(id === getCardBackForTheme(theme));
    onSelectTheme(theme, id);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={c.title}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center sm:p-6 bg-black/80 select-none"
    >
      <div className="relative w-full max-w-6xl max-h-full sm:max-h-[92vh] flex flex-col md:flex-row overflow-hidden sm:rounded-2xl bg-[#0b0d11] border-0 sm:border border-white/10 shadow-2xl">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onClose();
          }}
          aria-label={c.done}
          className="absolute top-3 right-3 z-20 w-9 h-9 flex items-center justify-center rounded-full bg-black/50 text-slate-200 hover:bg-black/70 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Stage: the chosen table, drawn like the real one */}
        <div className="relative md:w-[42%] short:md:w-[32%] shrink-0 h-56 sm:h-72 md:h-auto md:min-h-[520px] p-4 sm:p-6 flex flex-col">
          <div
            className="relative flex-1 rounded-[28px] overflow-hidden border-[5px] transition-colors duration-300"
            style={{
              background: themeStage(active),
              borderColor: active.rail,
              boxShadow: `inset 0 0 70px rgba(0,0,0,0.6), 0 0 0 1px rgba(0,0,0,0.6), 0 18px 40px rgba(0,0,0,0.55)`
            }}
          >
            <TableAtmosphere theme={theme} />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="flex items-center justify-center -space-x-6">
                {PREVIEW_CARDS.map((base, i) => {
                  const isFlipped = Boolean(flipped[base.id]);
                  const card: Card = { ...base, faceUp: isFlipped ? !base.faceUp : base.faceUp };
                  return (
                    <button
                      key={base.id}
                      type="button"
                      onClick={() => {
                        sound.playCardPlay();
                        setFlipped(prev => ({ ...prev, [base.id]: !prev[base.id] }));
                      }}
                      className="cursor-pointer transition-transform duration-200 hover:-translate-y-2"
                      style={{ transform: `rotate(${(i - 1) * 10}deg) translateY(${Math.abs(i - 1) * 6}px)` }}
                      aria-label={base.symbol}
                    >
                      <CardView card={card} isOpponent={!card.faceUp} cardBack={cardBack} theme={theme} size="md" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="mt-4 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xl font-bold text-white leading-tight truncate">{active.name}</div>
              <div className="text-sm text-slate-400 truncate">{themeNote(active, lang)}</div>
            </div>
            <span className="hidden sm:block text-[11px] text-slate-500 shrink-0">{c.flip}</span>
          </div>
        </div>

        {/* Choices */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 md:pl-2">
          <h3 className="text-sm font-semibold text-slate-300 mb-3">{c.title}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 short:grid-cols-3 gap-3">
            {TABLE_THEMES.map(item => {
              const lock = isItemLockedByLevel('theme', item.id, level);
              const locked = lock.isLocked && !isOwner;
              const isActive = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={locked}
                  onClick={() => pickTheme(item.id)}
                  aria-pressed={isActive}
                  className={`group text-left rounded-xl p-1.5 transition-colors ${
                    locked ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer hover:bg-white/5'
                  } ${isActive ? 'bg-white/[0.07]' : ''}`}
                >
                  <span
                    className="relative block aspect-[16/10] rounded-xl overflow-hidden border-[3px]"
                    style={{
                      background: themeStage(item),
                      borderColor: isActive ? '#ffffff' : item.rail,
                      boxShadow: 'inset 0 0 28px rgba(0,0,0,0.55)'
                    }}
                  >
                    <span
                      className="absolute left-1/2 bottom-2 -translate-x-1/2 w-7 h-10 rounded-[5px] overflow-hidden shadow-lg ring-1 ring-black/40"
                      style={{ transform: 'translateX(-50%) rotate(-6deg)' }}
                    >
                      <CardBackSurface cardBack={item.cardBack} />
                    </span>
                    <span
                      className="absolute left-[calc(50%+12px)] bottom-2 w-7 h-10 rounded-[5px] bg-[#f6f3ea] shadow-lg ring-1 ring-black/40 flex items-start justify-start p-[3px] text-[9px] font-black leading-none"
                      style={{ transform: 'rotate(7deg)', color: '#b3202a' }}
                    >
                      A
                    </span>
                    {isActive && (
                      <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-white text-slate-950 flex items-center justify-center">
                        <Check className="w-3 h-3" strokeWidth={3} />
                      </span>
                    )}
                    {locked && (
                      <span className="absolute inset-0 bg-black/45 flex items-center justify-center gap-1 text-xs text-white tabular-nums">
                        <Lock className="w-3.5 h-3.5" />
                        {lock.requiredLevel}
                      </span>
                    )}
                  </span>
                  <span className="block mt-1.5 px-0.5 text-[13px] font-semibold text-white truncate">{item.name}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-7">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h3 className="text-sm font-semibold text-slate-300">{c.backs}</h3>
              <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={follow}
                  onChange={e => {
                    sound.playClick();
                    setFollow(e.target.checked);
                    const matching = getCardBackForTheme(theme);
                    if (e.target.checked && !isBackLocked(matching)) onSelectTheme(theme, matching);
                  }}
                  className="accent-amber-300 w-3.5 h-3.5"
                />
                {c.follow}
              </label>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-x-2 gap-y-3">
              {CARD_BACKS.map(cb => {
                const locked = isBackLocked(cb.id);
                const isActive = cardBack === cb.id;
                const lock = isItemLockedByLevel('card_back', cb.id, level);
                return (
                  <button
                    key={cb.id}
                    type="button"
                    disabled={locked}
                    onClick={() => pickBack(cb.id)}
                    aria-pressed={isActive}
                    className={`flex flex-col items-center gap-1.5 ${
                      locked ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    <span
                      className={`block w-12 h-[70px] rounded-md overflow-hidden transition-shadow ${
                        isActive ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0b0d11]' : 'ring-1 ring-white/10'
                      }`}
                    >
                      <CardBackSurface cardBack={cb.id} />
                    </span>
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      {locked ? `Lv ${lock.requiredLevel}` : cb.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-8 flex justify-end">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              className="px-6 py-2.5 rounded-lg text-sm font-bold text-slate-950 cursor-pointer"
              style={{ background: active.accent }}
            >
              {c.done}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
