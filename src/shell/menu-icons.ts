/**
 * The right-click menu's own glyphs (KAL-1001), so no two rows share one
 * (SUITE-RULES, "One icon for one thing"). Copy format, Paste format, Flip,
 * Note and the Block with a plus are Survey's or Lucide's, path for path.
 */
export type MenuIconName =
  | "copyFormat" | "pasteFormat" | "note" | "flipH" | "flipV" | "editSubject" | "blockPlus" | "bringFront" | "sendBack" | "oneUp" | "oneDown"
  | "layerOne" | "layersPair" | "moveLayer" | "removeCopies" | "wipeout" | "textCase" | "selectLike" | "pasteInPlace" | "pasteAt" | "wordsFront" | "hatchesBack"
  | "showOnly" | "uncrop" | "trimMargins" | "duplicatePage" | "renamePage" | "copyPicture" | "bendArc" | "removeArrow" | "removePoint" | "placeMore" | "movePlan" | "turnLeft";

const LAYER_TOP = `<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/>`;
const COPY_TWO = `<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>`;
const CLIP = `<rect x="8" y="2" width="8" height="4" rx=".5"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>`;
const PAGE = `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h4"/><path d="M15 2v5h5"/><path d="M20 7v3"/>`;

export const MENU_SYMBOLS: Readonly<Record<MenuIconName, string>> = {
  copyFormat: `<path d="m11 10 3 3"/><path d="M6.5 21A3.5 3.5 0 1 0 3 17.5a2.62 2.62 0 0 1-.708 1.792A1 1 0 0 0 3 21z"/><path d="M9.969 17.031 21.378 5.624a1 1 0 0 0-3.002-3.002L6.967 14.031"/>`,
  pasteFormat: `<path d="M19 11 11 3l-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0z"/><path d="m5 2 5 5"/><path d="M2 13h15"/><path d="M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4Z"/>`,
  note: `<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.2 3.4a.5.5 0 0 1-.8-.4V16a1 1 0 0 1-1-1z"/><path d="M8 8.5h8M8 11.5h5"/>`,
  flipH: `<path d="M12 14v2M12 20v2M12 2v2M12 8v2"/><path d="M20.288 16.703A1 1 0 0 0 22 16V8a1 1 0 0 0-1.712-.703l-3.99 3.991a1 1 0 0 0-.001 1.424z"/><path d="M3.712 16.703A1 1 0 0 1 2 16V8a1 1 0 0 1 1.712-.703l3.99 3.991a1 1 0 0 1 .001 1.424z"/>`,
  flipV: `<path d="M10 12H8M16 12h-2M22 12h-2M4 12H2"/><path d="M7.298 20.288A1 1 0 0 0 8 22h8a1 1 0 0 0 .703-1.712l-3.991-3.99a1 1 0 0 0-1.424-.001z"/><path d="M7.298 3.712A1 1 0 0 1 8 2h8a1 1 0 0 1 .703 1.712l-3.991 3.99a1 1 0 0 1-1.424.001z"/>`,
  editSubject: `<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/>`,
  blockPlus: `<path d="M12 22V12"/><path d="M16 17h6"/><path d="M19 14v6"/><path d="M21 10.535V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.729l7 4a2 2 0 0 0 2 .001l1.675-.955"/><path d="M3.29 7 12 12l8.71-5"/>`,
  bringFront: `<rect x="8" y="8" width="8" height="8" rx="2"/><path d="M4 10a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2"/><path d="M14 20a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2"/>`,
  sendBack: `<rect x="14" y="14" width="8" height="8" rx="2"/><rect x="2" y="2" width="8" height="8" rx="2"/><path d="M7 14v1a2 2 0 0 0 2 2h1"/><path d="M14 7h1a2 2 0 0 1 2 2v1"/>`,
  oneUp: `<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M4 21h16"/>`,
  oneDown: `<path d="M12 9v12"/><path d="m7 16 5 5 5-5"/><path d="M4 3h16"/>`,
  layerOne: `<path d="M13 17.74a2 2 0 0 1-2 0l-8.5-4.87a1 1 0 0 1 0-1.74L11 6.26a2 2 0 0 1 2 0l8.5 4.87a1 1 0 0 1 0 1.74z"/>`,
  layersPair: `<path d="M13 13.74a2 2 0 0 1-2 0L2.5 8.87a1 1 0 0 1 0-1.74L11 2.26a2 2 0 0 1 2 0l8.5 4.87a1 1 0 0 1 0 1.74z"/><path d="m20 14.285 1.5.845a1 1 0 0 1 0 1.74L13 21.74a2 2 0 0 1-2 0l-8.5-4.87a1 1 0 0 1 0-1.74l1.5-.845"/>`,
  moveLayer: `${LAYER_TOP}<path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91"/><path d="M14 18h8"/><path d="m19 15 3 3-3 3"/>`,
  removeCopies: `<path d="m12.5 12.5 5 5"/><path d="m17.5 12.5-5 5"/>${COPY_TWO}`,
  wipeout: `<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 3"/><rect x="8" y="8" width="8" height="8" rx="1"/>`,
  textCase: `<path d="m3 15 4-8 4 8"/><path d="M4 13h6"/><circle cx="18" cy="12" r="3"/><path d="M21 9v6"/>`,
  selectLike: `<path d="M5 3a2 2 0 0 0-2 2M19 3a2 2 0 0 1 2 2M5 21a2 2 0 0 1-2-2M9 3h1M9 21h1M14 3h1M3 9v1M21 9v1M3 14v1"/><path d="m12 12 4 10 1.7-4.3L22 16z"/>`,
  pasteInPlace: `${CLIP}<circle cx="12" cy="14" r="3"/>`,
  pasteAt: `${CLIP}<path d="M12 10.5v7M8.5 14h7"/>`,
  wordsFront: `<path d="M4 9V7h9v2"/><path d="M8.5 7v11"/><path d="M6.5 18h4"/><path d="M18 18V7"/><path d="m15 10 3-3 3 3"/>`,
  hatchesBack: `<rect x="3" y="4" width="10" height="14" rx="1"/><path d="m3 11 7-7M4 18l9-9"/><path d="M18 7v11"/><path d="m15 15 3 3 3-3"/>`,
  showOnly: `<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="1"/><path d="M5.5 12a7.5 7.5 0 0 1 13 0 7.5 7.5 0 0 1-13 0"/>`,
  uncrop: `<path d="M6 2v4M2 6h4M18 22v-4M22 18h-4"/><rect x="6" y="6" width="12" height="12" stroke-dasharray="3 3"/>`,
  trimMargins: `<rect x="7" y="7" width="10" height="10" rx="1"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>`,
  duplicatePage: `${PAGE}<path d="M17 14v8M13 18h8"/>`,
  renamePage: `${PAGE}<path d="m13 21 1-3 6-6 2 2-6 6z"/>`,
  copyPicture: `<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>`,
  bendArc: `<circle cx="4" cy="18" r="2"/><circle cx="20" cy="18" r="2"/><path d="M4 16a8 8 0 0 1 16 0"/>`,
  removeArrow: `<path d="M3 21 21 3"/><path d="M12 3h9v9"/><path d="M15 19h7"/>`,
  removePoint: `<path d="M2 12h6M16 12h6"/><circle cx="12" cy="12" r="4"/><path d="M10.5 12h3"/>`,
  placeMore: `<path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0"/><path d="M12 7v6M9 10h6"/>`,
  movePlan: `<path d="M12 2v20M2 12h20"/><path d="m9 5 3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>`,
  turnLeft: `<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v6h6"/>`,
};
