import React, { useState } from 'react';
import { Check, Lock, Palette, Sparkles, X } from 'lucide-react';
import { Card, TableTheme, getCardBackForTheme } from '../../types/game';
import { CardView } from '../CardView';
import { TableAtmosphere } from '../TableAtmosphere';
import { UserProfile, calculateLevel } from '../../features/profile/profileManager';
import { isItemLockedByLevel } from '../../features/progression/levelRewards';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { Language } from '../../utils/i18n';
import { sound } from '../../core/audio/soundEngine';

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
  { id: 'atelier-back', suit: 'spades', value: 1, symbol: 'A', basePoints: 1, isSpecial: true, faceUp: false },
  { id: 'atelier-d10', suit: 'diamonds', value: 10, symbol: '10', basePoints: 3, isSpecial: true, faceUp: true },
  { id: 'atelier-sk', suit: 'spades', value: 13, symbol: 'K', basePoints: 0, isSpecial: false, faceUp: true }
];

const THEMES: Array<{
  id: TableTheme;
  name: string;
  swatch: string;
  stageBg: string;
}> = [
  {
    id: 'traditional',
    name: 'Zümrüt Kıraathane',
    swatch: 'from-[#12593d] to-[#041c13] border-amber-500/60',
    stageBg: 'bg-[radial-gradient(ellipse_at_center,_#12593d_0%,_#06291c_58%,_#02120c_100%)] border-amber-600/60'
  },
  {
    id: 'luxury_gold',
    name: 'Lüks Varak',
    swatch: 'from-[#522013] to-[#120507] border-amber-400/75',
    stageBg: 'bg-[radial-gradient(ellipse_at_center,_#522013_0%,_#260d13_58%,_#080204_100%)] border-amber-400/70'
  },
  {
    id: 'estoril_blue',
    name: 'Estoril Blue',
    swatch: 'from-[#12589e] to-[#020b17] border-sky-400/75',
    stageBg: 'bg-[radial-gradient(ellipse_at_center,_#12589e_0%,_#07284f_56%,_#01060f_100%)] border-sky-400/75'
  },
  {
    id: 'alpine_white',
    name: 'Alpine White',
    swatch: 'from-[#64748b] to-[#12161f] border-slate-200/75',
    stageBg: 'bg-[radial-gradient(ellipse_at_center,_#404c5c_0%,_#222a38_56%,_#0a0d12_100%)] border-slate-300/70'
  },
  {
    id: 'melbourne_red',
    name: 'Melbourne Red',
    swatch: 'from-[#6e0d19] to-[#170305] border-red-400/75',
    stageBg: 'bg-[radial-gradient(ellipse_at_center,_#6e0d19_0%,_#36060c_56%,_#0a0102_100%)] border-red-500/70'
  },
  {
    id: 'monaco_velvet',
    name: 'Monaco Velvet',
    swatch: 'from-[#510b8c] to-[#10021c] border-amber-400/80',
    stageBg: 'bg-[radial-gradient(ellipse_at_center,_#510b8c_0%,_#2e0652_56%,_#080111_100%)] border-amber-400/75'
  },
  {
    id: 'sakura',
    name: 'Sakura Spirit',
    swatch: 'from-[#4a0e38] to-[#0f0212] border-pink-400/75',
    stageBg: 'bg-[radial-gradient(ellipse_at_center,_#4a0e38_0%,_#220627_56%,_#09010b_100%)] border-pink-400/70'
  },
  {
    id: 'neon_cyber',
    name: 'Neon Cyber',
    swatch: 'from-[#0e3a5c] to-[#1e0b36] border-cyan-400/80',
    stageBg: 'bg-[radial-gradient(ellipse_at_center,_#0e3a5c_0%,_#1e0b36_56%,_#03040c_100%)] border-cyan-400/75'
  },
  {
    id: 'ottoman_palace',
    name: 'Saray İhtişamı',
    swatch: 'from-[#5c1127] to-[#14040a] border-amber-400/80',
    stageBg: 'bg-[radial-gradient(ellipse_at_center,_#5c1127_0%,_#2e0714_56%,_#0a0205_100%)] border-amber-400/75'
  },
  {
    id: 'arctic_aurora',
    name: 'Arctic Aurora',
    swatch: 'from-[#0d4f4f] to-[#021019] border-emerald-300/80',
    stageBg: 'bg-[radial-gradient(ellipse_at_center,_#0d4f4f_0%,_#07283b_56%,_#010912_100%)] border-emerald-300/75'
  }
];

const CARD_BACKS: Array<{ id: string; name: string }> = [
  { id: 'classic_blue', name: 'Classic Blue' },
  { id: 'estoril_sport', name: 'Estoril Sport' },
  { id: 'alpine_platinum', name: 'Alpine Platinum' },
  { id: 'melbourne_speed', name: 'Melbourne Speed' },
  { id: 'monaco_royal', name: 'Monaco Royal' },
  { id: 'sakura_blossom', name: 'Sakura Mon' },
  { id: 'cyber_neon', name: 'Cyber Circuit' },
  { id: 'gold_dragon', name: 'Imperial Gold' },
  { id: 'ottoman_tughra', name: 'Payitaht Seal' },
  { id: 'aurora_crystal', name: 'Aurora Star' },
  { id: 'obsidian_flame', name: 'Obsidian Ember' }
];

const COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    tableTab: string;
    cardTab: string;
    pairBtn: string;
    flipHint: string;
    close: string;
    done: string;
  }
> = {
  tr: {
    title: 'Masa & Deste Atölyesi',
    subtitle: 'Çuha dokusunu ve kart arkasını canlı masada dene',
    tableTab: 'Masa Çuhaları',
    cardTab: 'Kart Arkaları',
    pairBtn: 'Temanın Kendi Destesini Kuşan',
    flipHint: 'Kartlara dokunarak çevirebilirsin',
    close: 'Atölyeyi Kapat',
    done: 'Tamam'
  },
  en: {
    title: 'Table & Deck Atelier',
    subtitle: 'Preview and equip table baize & vector card backs live',
    tableTab: 'Table Felts',
    cardTab: 'Card Backs',
    pairBtn: 'Equip Matching Card Back',
    flipHint: 'Tap preview cards to flip',
    close: 'Close Atelier',
    done: 'Done'
  },
  de: {
    title: 'Tisch- & Karten-Atelier',
    subtitle: 'Tischtuch und Kartenrücken live testen und ausrüsten',
    tableTab: 'Tischtücher',
    cardTab: 'Kartenrücken',
    pairBtn: 'Passenden Kartenrücken wählen',
    flipHint: 'Karten antippen zum Umdrehen',
    close: 'Atelier schließen',
    done: 'Fertig'
  },
  es: {
    title: 'Atelier de Mesa y Baraja',
    subtitle: 'Prueba en vivo el paño de mesa y el dorso de cartas',
    tableTab: 'Paños de Mesa',
    cardTab: 'Dorsos de Carta',
    pairBtn: 'Equipar Dorso a Juego',
    flipHint: 'Toca las cartas para voltearlas',
    close: 'Cerrar Atelier',
    done: 'Listo'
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
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const c = COPY[lang] || COPY.tr;
  const userLevel = calculateLevel(userProfile.xp || 0).level;
  const isOwner = Boolean(userProfile.isOwner);
  const activeStage = THEMES.find(item => item.id === theme) || THEMES[0];
  const recommendedBack = getCardBackForTheme(theme);

  const togglePreviewFlip = (id: string) => {
    sound.playCardPlay();
    setFlippedIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const closedRef = React.useRef(false);
  React.useEffect(() => {
    if (isOpen) closedRef.current = false;
  }, [isOpen]);

  const handleDismiss = () => {
    if (closedRef.current) return;
    closedRef.current = true;
    sound.playClick();
    onClose();
  };

  const handlePointerUpDismiss = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    window.setTimeout(handleDismiss, 0);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={c.title}
      onClick={e => {
        if (e.target === e.currentTarget) {
          handleDismiss();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md select-none"
    >
      <div className="relative w-full max-w-3xl rounded-3xl bg-slate-950 border border-amber-400/30 p-5 sm:p-7 shadow-[0_25px_70px_rgba(0,0,0,0.9)] flex flex-col max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black text-white tracking-tight">{c.title}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{c.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            onPointerUp={handlePointerUpDismiss}
            aria-label={c.close}
            title={c.close}
            className="p-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Miniature Illuminated Baize Stage */}
        <div
          className={`relative my-4 h-44 sm:h-52 w-full rounded-2xl border-2 overflow-hidden flex flex-col items-center justify-center shadow-[inset_0_0_60px_rgba(0,0,0,0.75)] transition-colors duration-300 ${activeStage.stageBg}`}
        >
          <TableAtmosphere theme={theme} />

          <div className="relative z-10 flex items-center justify-center gap-4 sm:gap-7">
            {PREVIEW_CARDS.map((baseCard, idx) => {
              const isFlipped = Boolean(flippedIds[baseCard.id]);
              const card: Card = {
                ...baseCard,
                faceUp: isFlipped ? !baseCard.faceUp : baseCard.faceUp
              };
              const tilt = (idx - 1) * 7;
              return (
                <div
                  key={baseCard.id}
                  onClick={() => togglePreviewFlip(baseCard.id)}
                  className="cursor-pointer transition-transform duration-200 hover:-translate-y-1.5 active:scale-95"
                >
                  <CardView
                    card={card}
                    isPlayable={false}
                    isOpponent={!card.faceUp}
                    tiltAngle={tilt}
                    cardBack={cardBack}
                    theme={theme}
                    size="md"
                  />
                </div>
              );
            })}
          </div>

          <span className="relative z-10 mt-2.5 text-[10px] font-medium text-white/60 tracking-wide">
            {c.flipHint}
          </span>
        </div>

        {/* Table Felt Swatches */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {c.tableTab}
            </span>
            {cardBack !== recommendedBack &&
              (!isItemLockedByLevel('card_back', recommendedBack, userLevel).isLocked || isOwner) && (
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onSelectTheme(theme, recommendedBack);
                  }}
                  className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{c.pairBtn}</span>
                </button>
              )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {THEMES.map(item => {
              const lockInfo = isItemLockedByLevel('theme', item.id, userLevel);
              const locked = lockInfo.isLocked && !isOwner;
              const active = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    if (locked) return;
                    sound.playClick();
                    onSelectTheme(item.id);
                  }}
                  className={`relative px-2.5 py-2 rounded-xl border text-left transition-all flex items-center gap-2 ${
                    locked
                      ? 'opacity-45 cursor-not-allowed bg-slate-900/50 border-white/10'
                      : active
                      ? 'bg-amber-500/15 border-amber-400 text-white shadow-[0_0_15px_rgba(245,158,11,0.2)] cursor-pointer'
                      : 'bg-slate-900/80 hover:bg-slate-900 border-white/10 hover:border-white/25 text-slate-200 cursor-pointer'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full bg-gradient-to-br border shrink-0 ${item.swatch}`}
                  />
                  <span className="text-[11px] font-bold truncate flex-1">{item.name}</span>
                  {locked ? (
                    <span className="text-[9px] font-mono text-amber-300 flex items-center gap-0.5 shrink-0">
                      <Lock className="w-2.5 h-2.5" />
                      {lockInfo.requiredLevel}
                    </span>
                  ) : active ? (
                    <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Card Back Swatches */}
        <div className="mb-5">
          <span className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
            {c.cardTab}
          </span>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {CARD_BACKS.map(cb => {
              const lockInfo = isItemLockedByLevel('card_back', cb.id, userLevel);
              const locked = lockInfo.isLocked && !isOwner;
              const active = cardBack === cb.id;
              return (
                <button
                  key={cb.id}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    if (locked) return;
                    sound.playClick();
                    onSelectTheme(theme, cb.id);
                  }}
                  className={`px-2.5 py-2 rounded-xl border text-left transition-all flex items-center justify-between gap-1.5 ${
                    locked
                      ? 'opacity-45 cursor-not-allowed bg-slate-900/50 border-white/10'
                      : active
                      ? 'bg-amber-500/15 border-amber-400 text-white shadow-[0_0_14px_rgba(245,158,11,0.2)] cursor-pointer'
                      : 'bg-slate-900/80 hover:bg-slate-900 border-white/10 hover:border-white/25 text-slate-300 cursor-pointer'
                  }`}
                >
                  <span className="text-[11px] font-semibold truncate">{cb.name}</span>
                  {locked ? (
                    <span className="text-[9px] font-mono text-amber-300 flex items-center gap-0.5 shrink-0">
                      <Lock className="w-2.5 h-2.5" />
                      {lockInfo.requiredLevel}
                    </span>
                  ) : active ? (
                    <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-white/10 flex items-center justify-end">
          <button
            type="button"
            onClick={handleDismiss}
            onPointerUp={handlePointerUpDismiss}
            className="px-6 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs tracking-wider uppercase transition-colors cursor-pointer"
          >
            {c.done}
          </button>
        </div>
      </div>
    </div>
  );
};
