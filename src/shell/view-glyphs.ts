import { iconFitHeight, iconFitPage, iconFitWidth, iconFocusMode, iconFocusModeExit, iconPagesCover, iconPagesDouble, iconPagesGrid, iconPagesSingle, iconScrollAcross, iconScrollDown, iconScrollPageByPage } from "../vendor/survey-feel/suiteIcons.js";

/** The View card's pictures: Survey's icons, then the four it draws in the card itself, on its 24 grid at 1.5. */
const GLYPHS = {
  fitPage: iconFitPage.body,
  fitWidth: iconFitWidth.body,
  fitHeight: iconFitHeight.body,
  pagesSingle: iconPagesSingle.body,
  pagesDouble: iconPagesDouble.body,
  pagesCover: iconPagesCover.body,
  pagesGrid: iconPagesGrid.body,
  scrollDown: iconScrollDown.body,
  scrollAcross: iconScrollAcross.body,
  scrollPage: iconScrollPageByPage.body,
  fullScreen: iconFocusMode.body,
  exitFullScreen: iconFocusModeExit.body,
  paper: `<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 8.5h14M5 12.5h14M5 16.5h14M9 3v18"/>`,
  lines: `<path d="M4 5.5h16"/><rect x="4" y="10" width="16" height="2.5" rx="1.25"/><rect x="4" y="16" width="16" height="4" rx="2" fill="currentColor"/>`,
  grid: `<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9.33 4v16M14.67 4v16M4 9.33h16M4 14.67h16"/>`,
  dark: `<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>`,
} as const;

export type ViewGlyph = keyof typeof GLYPHS;

export function viewGlyph(name: ViewGlyph, size = 18): string {
  return `<svg class="view-glyph" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${GLYPHS[name]}</svg>`;
}
