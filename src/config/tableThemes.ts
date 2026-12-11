import { TableTheme } from '../types/game';
import { Language } from '../utils/i18n';

/**
 * One place that describes every table theme: its name, the colours the menu and the theme
 * picker draw from, and the matching card back. The in-game felt itself is still painted by
 * TableSurface / TableAtmosphere; keep the `felt` and `rail` values here in step with them.
 */
export interface TableThemeDef {
  id: TableTheme;
  name: string;
  /** One short line, per language (de/es fall back to en). */
  note: Record<'tr' | 'en', string>;
  /** Centre of the felt. */
  felt: string;
  /** Outer, darker end of the felt gradient. */
  feltDark: string;
  /** Rail / trim colour. */
  rail: string;
  /** Colour used for primary buttons and highlights in the menu. */
  accent: string;
  /** CSS background for the main menu. */
  menuBackdrop: string;
  /** Card back that belongs to this theme. */
  cardBack: string;
}

const backdrop = (a: string, b: string, c: string) =>
  `radial-gradient(120% 90% at 50% -10%, ${a} 0%, ${b} 58%, ${c} 100%)`;

export const TABLE_THEMES: TableThemeDef[] = [
  {
    id: 'traditional',
    name: 'Kıraathane',
    note: { tr: 'Yeşil çuha, pirinç şerit.', en: 'Green baize, brass rail.' },
    felt: '#12593d',
    feltDark: '#02130d',
    rail: '#c0842c',
    accent: '#f2c14e',
    menuBackdrop: backdrop('#0d4a33', '#062619', '#020d09'),
    cardBack: 'classic_blue'
  },
  {
    id: 'luxury_gold',
    name: 'Obsidyen',
    note: { tr: 'Sıcak siyah, altın kenar.', en: 'Warm black with a gold edge.' },
    felt: '#2b2110',
    feltDark: '#070503',
    rail: '#e0b04a',
    accent: '#e8b64c',
    menuBackdrop: backdrop('#2c2210', '#120d06', '#050302'),
    cardBack: 'gold_dragon'
  },
  {
    id: 'ottoman_palace',
    name: 'Saray',
    note: { tr: 'Hünkar bordosu, altın varak.', en: 'Imperial wine and gold leaf.' },
    felt: '#5c1127',
    feltDark: '#0a0205',
    rail: '#e7b84d',
    accent: '#f0c75e',
    menuBackdrop: backdrop('#531024', '#29060f', '#090204'),
    cardBack: 'ottoman_tughra'
  },
  {
    id: 'melbourne_red',
    name: 'Melbourne',
    note: { tr: 'Yarış kırmızısı.', en: 'Racing red.' },
    felt: '#7a0f1c',
    feltDark: '#0a0102',
    rail: '#f26d6d',
    accent: '#ff7b6b',
    menuBackdrop: backdrop('#4d0b14', '#1e0508', '#0d0203'),
    cardBack: 'melbourne_speed'
  },
  {
    id: 'estoril_blue',
    name: 'Estoril',
    note: { tr: 'Derin deniz mavisi.', en: 'Deep marine blue.' },
    felt: '#0f5496',
    feltDark: '#01060f',
    rail: '#4cc2f4',
    accent: '#5cc8f7',
    menuBackdrop: backdrop('#123a63', '#091d33', '#050e17'),
    cardBack: 'estoril_sport'
  },
  {
    id: 'arctic_aurora',
    name: 'Aurora',
    note: { tr: 'Buzul turkuazı.', en: 'Glacial teal.' },
    felt: '#0f5a5a',
    feltDark: '#010912',
    rail: '#6ee7b7',
    accent: '#7ae8c2',
    menuBackdrop: backdrop('#0b4747', '#062434', '#010811'),
    cardBack: 'aurora_crystal'
  },
  {
    id: 'alpine_white',
    name: 'Alpin',
    note: { tr: 'Antrasit, platin kenar.', en: 'Anthracite, platinum edge.' },
    felt: '#434f60',
    feltDark: '#0a0d12',
    rail: '#e2e8f0',
    accent: '#dbe3ee',
    menuBackdrop: backdrop('#2e3541', '#161a21', '#0b0d11'),
    cardBack: 'alpine_platinum'
  },
  {
    id: 'monaco_velvet',
    name: 'Monako',
    note: { tr: 'Mor kadife, altın kenar.', en: 'Purple velvet, gold edge.' },
    felt: '#4f0c88',
    feltDark: '#080111',
    rail: '#f2a81c',
    accent: '#f5b73a',
    menuBackdrop: backdrop('#35075a', '#1c0333', '#08010f'),
    cardBack: 'monaco_royal'
  },
  {
    id: 'sakura',
    name: 'Sakura',
    note: { tr: 'Gece eriği, pembe ışık.', en: 'Night plum, pink glow.' },
    felt: '#4a0e38',
    feltDark: '#09010b',
    rail: '#f272ae',
    accent: '#f58bbd',
    menuBackdrop: backdrop('#3d0f2f', '#16061a', '#07020a'),
    cardBack: 'sakura_blossom'
  },
  {
    id: 'neon_cyber',
    name: 'Neon Gece',
    note: { tr: 'Mor-siyah zemin, camgöbeği çizgi.', en: 'Indigo-black, cyan lines.' },
    felt: '#1d1048',
    feltDark: '#02020a',
    rail: '#22d3ee',
    accent: '#3fe0f2',
    menuBackdrop: backdrop('#1b0f3d', '#0b0722', '#020208'),
    cardBack: 'cyber_neon'
  }
];

export function getThemeDef(theme: TableTheme): TableThemeDef {
  return TABLE_THEMES.find(item => item.id === theme) || TABLE_THEMES[0];
}

export function themeNote(def: TableThemeDef, lang: Language): string {
  return lang === 'tr' ? def.note.tr : def.note.en;
}

export function themeStage(def: TableThemeDef): string {
  return `radial-gradient(ellipse at 50% 45%, ${def.felt} 0%, ${def.feltDark} 100%)`;
}
