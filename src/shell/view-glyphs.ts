/** The View card's pictures, Survey's own (Icons.jsx, ThinLinesMenu.jsx and the rest), on its 24 grid at 1.5. */
const GLYPHS = {
  fitPage: `<rect x="6" y="3" width="12" height="18" rx="1.33"/><path d="M9 7H15M9 11H15M9 15H13"/>`,
  fitWidth: `<rect x="4" y="5" width="16" height="14" rx="1.56"/><path d="M7 12H17M7 12L10 9M7 12L10 15M17 12L14 9M17 12L14 15"/>`,
  fitHeight: `<rect x="5" y="4" width="14" height="16" rx="1.56"/><path d="M12 7V17M12 7L9 10M12 7L15 10M12 17L9 14M12 17L15 14"/>`,
  pagesSingle: `<rect x="7" y="4" width="10" height="16" rx="1.11"/>`,
  pagesDouble: `<rect x="3.5" y="5" width="7.75" height="14" rx=".86"/><rect x="12.75" y="5" width="7.75" height="14" rx=".86"/>`,
  pagesCover: `<rect x="3.5" y="5" width="7.75" height="14" rx=".86" stroke-dasharray="2 2" opacity=".5"/><rect x="12.75" y="5" width="7.75" height="14" rx=".86"/>`,
  pagesGrid: `<rect x="4" y="4" width="6.75" height="6.75" rx=".75"/><rect x="13.25" y="4" width="6.75" height="6.75" rx=".75"/><rect x="4" y="13.25" width="6.75" height="6.75" rx=".75"/><rect x="13.25" y="13.25" width="6.75" height="6.75" rx=".75"/>`,
  scrollDown: `<rect x="4" y="3" width="10" height="8" rx=".89"/><rect x="4" y="13" width="10" height="8" rx=".89"/><path d="M19 6V18M19 18L16.75 15.75M19 18L21.25 15.75"/>`,
  scrollAcross: `<rect x="3" y="3" width="8" height="10" rx=".89"/><rect x="13" y="3" width="8" height="10" rx=".89"/><path d="M6 19H18M18 19L15.75 16.75M18 19L15.75 21.25"/>`,
  scrollPage: `<rect x="8" y="4" width="8" height="16" rx=".89"/><path d="M5 9.5L2.5 12L5 14.5M19 9.5L21.5 12L19 14.5"/>`,
  fullScreen: `<path d="M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15"/>`,
  exitFullScreen: `<path d="M9 4V9H4M20 9H15V4M15 20V15H20M4 15H9V20"/>`,
  paper: `<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 8.5h14M5 12.5h14M5 16.5h14M9 3v18"/>`,
  lines: `<path d="M4 5.5h16"/><rect x="4" y="10" width="16" height="2.5" rx="1.25"/><rect x="4" y="16" width="16" height="4" rx="2" fill="currentColor"/>`,
  grid: `<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9.33 4v16M14.67 4v16M4 9.33h16M4 14.67h16"/>`,
  dark: `<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>`,
} as const;

export type ViewGlyph = keyof typeof GLYPHS;

export function viewGlyph(name: ViewGlyph, size = 18): string {
  return `<svg class="view-glyph" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${GLYPHS[name]}</svg>`;
}
