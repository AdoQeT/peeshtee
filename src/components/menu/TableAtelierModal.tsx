import React, { useState } from 'react';
import { Check, Lock, Sparkles, X } from 'lucide-react';
import { Card, TableTheme, getCardBackForTheme } from '../../types/game';
import { CardView, CardBackSurface } from '../CardView';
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
  { id: 'pv-2', suit: 'spades', value: 11, symbol: 'J', basePoints: 1, isSpecial: true, faceUp: true },
  { id: 'pv-3', suit: 'clubs', value: 2, symbol: '2', basePoints: 2, isSpecial: true, faceUp: true }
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
  {
    title: string;
    tabTables: string;
    tabBacks: string;
    syncBack: string;
    done: string;
    tapHint: string;
  }
> = {
  tr: {
    title: 'Masa & Kart Atölyesi',
    tabTables: 'Masa Temaları',
    tabBacks: 'Kart Arkaları',
    syncBack: 'Temanın kart arkasını eşle',
    done: 'Tamam',
    tapHint: 'Çevirmek için kartlara dokun'
  },
  en: {
    title: 'Table & Deck Studio',
    tabTables: 'Table Themes',
    tabBacks: 'Card Backs',
    syncBack: 'Match theme card back',
    done: 'Done',
    tapHint: 'Tap cards to flip'
  },
  de: {
    title: 'Tisch & Karten-Studio',
    tabTables: 'Tischthemen',
    tabBacks: 'Kartenrücken',
    syncBack: 'Passenden Rücken wählen',
    done: 'Fertig',
    tapHint: 'Karten zum Drehen antippen'
  },
  es: {
    title: 'Estudio de Mesa',
    tabTables: 'Temas de mesa',
    tabBacks: 'Dorsos',
    syncBack: 'Emparejar dorso del tema',
    done: 'Listo',
    tapHint: 'Toca las cartas para girar'
  }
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
  const [tab, setTab] = useState<'tables' | 'backs'>('tables');
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [syncBack, setSyncBack] = useState(() => cardBack === getCardBackForTheme(theme));

  if (!isOpen) return null;

  const c = COPY[lang] || COPY.tr;
  const level = calculateLevel(userProfile.xp || 0).level;
  const isOwner = Boolean(userProfile.isOwner);
  const active = getThemeDef(theme);

  const isBackLocked = (id: string) =>
    isItemLockedByLevel('card_back', id, level).isLocked && !isOwner;

  const pickTheme = (id: TableTheme) => {
    const lock = isItemLockedByLevel('theme', id, level);
    if (lock.isLocked && !isOwner) return;
    sound.playClick();
    const matching = getCardBackForTheme(id);
    onSelectTheme(id, syncBack && !isBackLocked(matching) ? matching : undefined);
  };

  const pickBack = (id: string) => {
    if (isBackLocked(id)) return;
    sound.playClick();
    setSyncBack(id === getCardBackForTheme(theme));
    onSelectTheme(theme, id);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={c.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm select-none"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl bg-[#0c0f14] border border-white/10 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <h2 className="text-base font-bold text-white tracking-tight">{c.title}</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label={c.done}
            className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/75 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Felt Preview Stage */}
        <div className="px-6 pt-5 pb-3 shrink-0">
          <div
            className="relative h-44 sm:h-48 rounded-2xl overflow-hidden border-4 flex items-center justify-center transition-all duration-300"
            style={{
              background: themeStage(active),
              borderColor: active.rail
            }}
          >
            <div className="flex items-center justify-center -space-x-4 sm:-space-x-3 z-10">
              {PREVIEW_CARDS.map((card, i) => {
                const isFaceDown = Boolean(flipped[card.id]);
                const rot = (i - 1) * 7;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      sound.playCardHover();
                      setFlipped((prev) => ({ ...prev, [card.id]: !prev[card.id] }));
                    }}
                    style={{ transform: `rotate(${rot}deg) translateY(${Math.abs(i - 1) * 6}px)` }}
                    className="transition-transform duration-200 hover:-translate-y-2 cursor-pointer focus:outline-none"
                  >
                    <CardView
                      card={{ ...card, faceUp: !isFaceDown }}
                      cardBack={cardBack}
                      theme={theme}
                      size="sm"
                    />
                  </button>
                );
              })}
            </div>

            <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between text-[11px] pointer-events-none">
              <span className="px-2.5 py-1 rounded-full bg-black/55 text-white font-semibold backdrop-blur-sm">
                {active.name} · {themeNote(active, lang)}
              </span>
              <span className="hidden sm:inline px-2.5 py-1 rounded-full bg-black/45 text-white/70 backdrop-blur-sm">
                {c.tapHint}
              </span>
            </div>
          </div>
        </div>

        {/* Segmented Tabs + Sync Toggle */}
        <div className="px-6 pb-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="inline-flex rounded-xl bg-white/[0.04] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setTab('tables');
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'tables' ? 'bg-white text-neutral-950' : 'text-white/65 hover:text-white'
              }`}
            >
              {c.tabTables}
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setTab('backs');
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'backs' ? 'bg-white text-neutral-950' : 'text-white/65 hover:text-white'
              }`}
            >
              {c.tabBacks}
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-white/65 cursor-pointer">
            <input
              type="checkbox"
              checked={syncBack}
              onChange={(e) => {
                const next = e.target.checked;
                setSyncBack(next);
                if (next) {
                  const matching = getCardBackForTheme(theme);
                  if (!isBackLocked(matching)) onSelectTheme(theme, matching);
                }
              }}
              className="w-4 h-4 accent-emerald-500 rounded"
            />
            <span>{c.syncBack}</span>
          </label>
        </div>

        {/* Grid Body */}
        <div className="flex-1 overflow-y-auto px-6 pb-5">
          {tab === 'tables' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {TABLE_THEMES.map((item) => {
                const lock = isItemLockedByLevel('theme', item.id, level);
                const locked = lock.isLocked && !isOwner;
                const selected = item.id === theme;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={locked}
                    onClick={() => pickTheme(item.id)}
                    className={`group relative rounded-2xl p-3 border text-left transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      selected
                        ? 'border-emerald-400 bg-emerald-500/10'
                        : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                    }`}
                  >
                    <div
                      className="h-14 rounded-xl border-2 mb-2.5 relative overflow-hidden"
                      style={{ background: themeStage(item), borderColor: item.rail }}
                    >
                      {selected && (
                        <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-400 text-neutral-950 flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                      {locked && (
                        <div className="absolute inset-0 bg-black/55 flex items-center justify-center gap-1 text-[11px] font-bold text-white/90">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Lv.{lock.requiredLevel}</span>
                        </div>
                      )}
                    </div>
                    <p className="text-xs font-bold text-white truncate">{item.name}</p>
                    <p className="text-[11px] text-white/45 truncate mt-0.5">
                      {themeNote(item, lang)}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {CARD_BACKS.map((back) => {
                const lock = isItemLockedByLevel('card_back', back.id, level);
                const locked = lock.isLocked && !isOwner;
                const selected = back.id === cardBack;
                return (
                  <button
                    key={back.id}
                    type="button"
                    disabled={locked}
                    onClick={() => pickBack(back.id)}
                    className={`relative rounded-2xl p-2.5 border flex flex-col items-center gap-2 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      selected
                        ? 'border-emerald-400 bg-emerald-500/10'
                        : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="relative w-14 h-20 rounded-lg overflow-hidden shadow-md">
                      <CardBackSurface cardBack={back.id} />
                      {locked && (
                        <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center text-[10px] font-bold text-white">
                          <Lock className="w-3.5 h-3.5 mb-0.5" />
                          <span>Lv.{lock.requiredLevel}</span>
                        </div>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-white/85 truncate w-full text-center">
                      {back.name}
                    </span>
                    {selected && (
                      <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-emerald-400 text-neutral-950 flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/10 flex justify-end shrink-0">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-sm px-6 py-2.5 min-h-[44px] transition-colors cursor-pointer"
          >
            {c.done}
          </button>
        </div>
      </div>
    </div>
  );
};
