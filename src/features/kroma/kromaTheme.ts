import { UnoColor } from '../uno/unoTypes';
import { Language } from '../../utils/i18n';

export interface KromaColorTheme {
  hex: string;
  glowRgba: string;
  ringRgba: string;
  bgGradient: string;
  pillClass: string;
  dotClass: string;
}

export const KROMA_THEMES: Record<UnoColor, KromaColorTheme> = {
  red: {
    hex: '#ef4444',
    glowRgba: 'rgba(239, 68, 68, 0.34)',
    ringRgba: 'rgba(248, 113, 113, 0.55)',
    bgGradient:
      'radial-gradient(ellipse 75% 65% at 50% 48%, rgba(220, 38, 38, 0.30) 0%, rgba(127, 29, 29, 0.14) 45%, #07090e 100%)',
    pillClass: 'bg-red-500/20 text-red-200 border-red-400/50',
    dotClass: 'bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.85)]'
  },
  blue: {
    hex: '#3b82f6',
    glowRgba: 'rgba(59, 130, 246, 0.34)',
    ringRgba: 'rgba(96, 165, 250, 0.55)',
    bgGradient:
      'radial-gradient(ellipse 75% 65% at 50% 48%, rgba(37, 99, 235, 0.30) 0%, rgba(30, 58, 138, 0.16) 45%, #07090e 100%)',
    pillClass: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
    dotClass: 'bg-sky-500 shadow-[0_0_12px_rgba(14,165,233,0.85)]'
  },
  green: {
    hex: '#10b981',
    glowRgba: 'rgba(16, 185, 129, 0.34)',
    ringRgba: 'rgba(52, 211, 153, 0.55)',
    bgGradient:
      'radial-gradient(ellipse 75% 65% at 50% 48%, rgba(5, 150, 105, 0.30) 0%, rgba(6, 78, 59, 0.16) 45%, #07090e 100%)',
    pillClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
    dotClass: 'bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.85)]'
  },
  yellow: {
    hex: '#f59e0b',
    glowRgba: 'rgba(245, 158, 11, 0.34)',
    ringRgba: 'rgba(251, 191, 36, 0.55)',
    bgGradient:
      'radial-gradient(ellipse 75% 65% at 50% 48%, rgba(217, 119, 6, 0.30) 0%, rgba(120, 53, 15, 0.16) 45%, #07090e 100%)',
    pillClass: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
    dotClass: 'bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]'
  },
  wild: {
    hex: '#a855f7',
    glowRgba: 'rgba(168, 85, 247, 0.30)',
    ringRgba: 'rgba(192, 132, 252, 0.50)',
    bgGradient:
      'radial-gradient(ellipse 75% 65% at 50% 48%, rgba(147, 51, 234, 0.25) 0%, rgba(59, 7, 100, 0.14) 45%, #07090e 100%)',
    pillClass: 'bg-purple-500/20 text-purple-200 border-purple-400/50',
    dotClass: 'bg-purple-500 shadow-[0_0_12px_rgba(168,85,247,0.85)]'
  }
};

export function getKromaColorLabel(color: UnoColor, lang: Language): string {
  const dict: Record<Language, Record<UnoColor, string>> = {
    tr: { red: 'Kırmızı', blue: 'Mavi', green: 'Yeşil', yellow: 'Sarı', wild: 'Çok Renkli' },
    en: { red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow', wild: 'Wild' },
    de: { red: 'Rot', blue: 'Blau', green: 'Grün', yellow: 'Gelb', wild: 'Farbwahl' },
    es: { red: 'Rojo', blue: 'Azul', green: 'Verde', yellow: 'Amarillo', wild: 'Comodín' }
  };
  return (dict[lang] || dict.tr)[color];
}
