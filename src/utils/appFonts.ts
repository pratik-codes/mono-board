export type AppFontCategory = 'sans' | 'serif' | 'mono' | 'display';

export interface AppFont {
  id: string;
  name: string;
  family: string;
  category: AppFontCategory;
}

/** Fonts from Figma's modern fonts list that Google Fonts can serve. */
export const APP_FONTS: AppFont[] = [
  { id: 'instrument-sans', name: 'Instrument Sans', family: 'Instrument Sans', category: 'sans' },
  { id: 'work-sans', name: 'Work Sans', family: 'Work Sans', category: 'sans' },
  { id: 'instrument-serif', name: 'Instrument Serif', family: 'Instrument Serif', category: 'serif' },
  { id: 'rethink-sans', name: 'Rethink Sans', family: 'Rethink Sans', category: 'sans' },
  { id: 'quintessential', name: 'Quintessential', family: 'Quintessential', category: 'display' },
  { id: 'plus-jakarta-sans', name: 'Plus Jakarta Sans', family: 'Plus Jakarta Sans', category: 'sans' },
  { id: 'inclusive-sans', name: 'Inclusive Sans', family: 'Inclusive Sans', category: 'sans' },
  { id: 'playfair-display', name: 'Playfair Display', family: 'Playfair Display', category: 'serif' },
  { id: 'montserrat', name: 'Montserrat', family: 'Montserrat', category: 'sans' },
  { id: 'open-sans', name: 'Open Sans', family: 'Open Sans', category: 'sans' },
  { id: 'lato', name: 'Lato', family: 'Lato', category: 'sans' },
  { id: 'poppins', name: 'Poppins', family: 'Poppins', category: 'sans' },
  { id: 'charis-sil', name: 'Charis SIL', family: 'Charis SIL', category: 'serif' },
  { id: 'domine', name: 'Domine', family: 'Domine', category: 'serif' },
  { id: 'bodoni-moda', name: 'Bodoni Moda', family: 'Bodoni Moda', category: 'serif' },
  { id: 'forum', name: 'Forum', family: 'Forum', category: 'serif' },
  { id: 'chonburi', name: 'Chonburi', family: 'Chonburi', category: 'display' },
  { id: 'xanh-mono', name: 'Xanh Mono', family: 'Xanh Mono', category: 'mono' },
  { id: 'corben', name: 'Corben', family: 'Corben', category: 'display' },
  { id: 'roboto-serif', name: 'Roboto Serif', family: 'Roboto Serif', category: 'serif' },
  { id: 'pridi', name: 'Pridi', family: 'Pridi', category: 'serif' },
  { id: 'arapey', name: 'Arapey', family: 'Arapey', category: 'serif' },
  { id: 'tienne', name: 'Tienne', family: 'Tienne', category: 'serif' },
  { id: 'manrope', name: 'Manrope', family: 'Manrope', category: 'sans' },
  { id: 'nunito-sans', name: 'Nunito Sans', family: 'Nunito Sans', category: 'sans' },
  { id: 'inter', name: 'Inter', family: 'Inter', category: 'sans' },
  { id: 'dm-sans', name: 'DM Sans', family: 'DM Sans', category: 'sans' },
  { id: 'red-hat-display', name: 'Red Hat Display', family: 'Red Hat Display', category: 'sans' },
  { id: 'ubuntu', name: 'Ubuntu', family: 'Ubuntu', category: 'sans' },
  { id: 'kanit', name: 'Kanit', family: 'Kanit', category: 'sans' },
  { id: 'anonymous-pro', name: 'Anonymous Pro', family: 'Anonymous Pro', category: 'mono' },
  { id: 'ibm-plex-mono', name: 'IBM Plex Mono', family: 'IBM Plex Mono', category: 'mono' },
  { id: 'space-mono', name: 'Space Mono', family: 'Space Mono', category: 'mono' },
];

export const DEFAULT_FONT_ID = 'plus-jakarta-sans';

export const APP_FONT_STYLESHEET =
  'https://fonts.googleapis.com/css2?' +
  APP_FONTS.map((font) => `family=${font.family.replace(/ /g, '+')}`).join('&') +
  '&display=swap';

const FONT_BY_ID = new Map(APP_FONTS.map((font) => [font.id, font]));

export function getAppFont(fontId?: string | null): AppFont {
  return FONT_BY_ID.get(fontId ?? '') ?? FONT_BY_ID.get(DEFAULT_FONT_ID)!;
}

export function fontStack(font: AppFont): string {
  const fallback =
    font.category === 'mono'
      ? 'ui-monospace, monospace'
      : font.category === 'serif' || font.category === 'display'
        ? 'Georgia, serif'
        : 'sans-serif';
  return `"${font.family}", ${fallback}`;
}

export function applyAppFont(fontId?: string | null) {
  const font = getAppFont(fontId);
  const stack = fontStack(font);
  const root = document.documentElement;
  root.style.setProperty('--font-app', stack);
  root.style.setProperty('--font-sans', stack);
  root.style.setProperty('--font-serif', stack);
  root.style.setProperty('--font-mono', stack);
  root.dataset.font = font.id;
}
