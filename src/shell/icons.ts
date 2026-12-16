/**
 * One icon set for the whole product: Lucide, 16px, 2px stroke, inlined as an
 * SVG sprite. §9 picks it and says why — square-cut terminals at a drafting
 * line's weight, MIT, no runtime. No icon font, no `<img>`, no second family.
 *
 * The symbol list is the one `prototype/desk-v2.html` was measured with, so the
 * built chrome and the accepted visual contract draw the same glyphs.
 */

import { EDIT_SYMBOLS, type EditIconName } from "./icons-edit.ts";

export type IconName =
  | "plot" | "undo" | "redo" | "select" | "hand" | "lasso" | "line" | "wall" | "offset" | "fillet" | "chamfer" | "rotate" | "move" | "copy" | "scale" | "mirror" | "array" | "arrow" | "polyline" | "arc"
  | "square" | "circle" | "polygon" | "cloud" | "hatch" | "pen" | "highlighter" | "freehand" | "text" | "callout" | "dimension" | "measure"
  | "image" | "block" | "notes" | "marker" | "view" | "eraser" | "trim" | "group" | "ungroup"
  | "layers" | "table" | "magnet" | "eye" | "eyeoff" | "lock" | "unlock" | "print"
  | "search" | "chev" | "chevs" | "chevLeft" | "chevRight" | "plus" | "minus" | "more" | "ruler" | "file" | "sheet"
  | "save" | "fileDown" | "warn" | "trash" | "folder" | "home" | "menu" | "x" | "check" | "enter" | "caret" | "keyboard" | "info" | "appearance" | "grip"
  | EditIconName
  | LayerIconName
  | "opening" | "zone" | "divider" | "matchline" | "flip" | "renumber" | "history" | "list" | "typical" | "route" | "network" | "hammer"
  | "bookmarkPlus" | "pencil" | "arrowUp" | "arrowDown" | "map"
  | "splitColumns" | "splitRows" | "splitQuad" | "wholeSet" | "layoutGrid" | "expand" | "collapse" | "pipette"
  | "crosshair" | "draftingCompass" | "sort" | "crop" | "sparkle" | "users" | "user" | "bold" | "annotations"
  | "clipboard" | "clock" | "share" | "person" | "settings" | "logIn" | "logOut" | "link" | "expandMenu" | "panelRight" | "pin"
  // One icon for one thing (SUITE-RULES): each File and Share row has its own glyph (#755, #832).
  | "projectSettings" | "folderPlus" | "cloudDownload" | "cloudUpload" | "driveUpload" | "fieldChanges" | "importIn" | "sendSurvey" | "sendWalkthru" | "cable"
  | "filePdf" | "presentation" | "fileSpreadsheet" | "workflow" | "refresh" | "package" | "backup" | "fileCad"
  // Home's Documents list, Survey's glyphs (KAL-907 round 4): Filter, Select and Done, Labels, Download, Tiles.
  | "filter" | "listChecks" | "listChecksDone" | "tag" | "download" | "pages";
// Layers 2: Don't print, and hide in this view only.
export type LayerIconName = "printOff" | "viewEye" | "viewEyeOff";

const SYMBOLS: Readonly<Record<IconName, string>> = {
  plot: `<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 15h9V3"/>`,
  // The suite's one Annotations glyph (SUITE-RULES, "One icon for one thing"):
  // a list led by a circle, a square and a triangle, as Survey and Walkthru draw it.
  annotations: `<circle cx="5.5" cy="5.75" r="2.25"/><rect x="3.25" y="9.75" width="4.5" height="4.5" rx="0.5"/><path d="M5.5 16.5 7.9 20.75H3.1Z"/><path d="M11 6h9.5M11 12h9.5M11 18.5h9.5"/>`,
  // Lucide history and list.
  history: `<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>`,
  // Lucide clipboard-list, for the Typicals panel: numbered install details.
  typical: `<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>`,
  // Lucide pipette, for the color popover's eyedropper.
  // Lucide crosshair and drafting-compass: object snap tracking (F11) and polar tracking (F10).
  crosshair: `<circle cx="12" cy="12" r="10"/><path d="M22 12h-4"/><path d="M6 12H2"/><path d="M12 6V2"/><path d="M12 22v-4"/>`,
  draftingCompass: `<path d="m12.99 6.74 1.93 3.44"/><path d="M19.136 12a10 10 0 0 1-14.271 0"/><path d="m21 21-2.16-3.84"/><path d="m3 21 8.02-14.26"/><circle cx="12" cy="5" r="2"/>`,
  pipette: `<path d="m12 9-8.414 8.414A2 2 0 0 0 3 18.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 3.828 21h1.344a2 2 0 0 0 1.414-.586L15 12"/><path d="m18 9 .4.4a1 1 0 1 1-3 3l-3.8-3.8a1 1 0 1 1 3-3l.4.4 3.4-3.4a1 1 0 1 1 3 3z"/><path d="m2 22 .414-.414"/>`,
  list: `<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>`,
  undo: `<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>`,
  redo: `<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>`,
  select: `<path d="m4 4 7.07 17 2.51-7.39L21 11.07z"/>`,
  lasso: `<path d="M7 22a5 5 0 0 1-2-4"/><path d="M7 16.9c.96.4 1.96.7 3 .9"/><path d="M3.34 14A6.8 6.8 0 0 1 2 10c0-4.4 4.5-8 10-8s10 3.6 10 8a7.2 7.2 0 0 1-.33 2"/><circle cx="5" cy="16" r="2"/>`,
  // Line, Arrow, Polyline, Polygon, Rectangle, Circle and Cloud are Survey's
  // own tool glyphs, copied path for path (Isaiah 2026-11-23: one icon for one
  // tool in all three apps; SUITE-RULES "One icon for one thing").
  line: `<line x1="3" y1="21" x2="21" y2="3"/>`,
  // Lucide door-open, square-dashed and flip-horizontal-2, for Rayon's Opening, Zone and swing flip.
  opening: `<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h3"/><path d="M13 20h9"/><path d="M10 12v.01"/><path d="M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.561Z"/>`,
  zone: `<path d="M5 3a2 2 0 0 0-2 2"/><path d="M19 3a2 2 0 0 1 2 2"/><path d="M21 19a2 2 0 0 1-2 2"/><path d="M5 21a2 2 0 0 1-2-2"/><path d="M9 3h1"/><path d="M9 21h1"/><path d="M14 3h1"/><path d="M14 21h1"/><path d="M3 9v1"/><path d="M21 9v1"/><path d="M3 14v1"/><path d="M21 14v1"/>`,
  // Lucide square-split-horizontal, for Rayon's Zone divider: one room, split in two.
  divider: `<path d="M8 19H5c-1 0-2-1-2-2V7c0-1 1-2 2-2h3"/><path d="M16 5h3c1 0 2 1 2 2v10c0 1-1 2-2 2h-3"/><path d="M12 4v16"/>`,
  // Lucide unfold-vertical: a dashed line the plan carries on past, for the Match line.
  matchline: `<path d="M12 22v-6"/><path d="M12 8V2"/><path d="M4 12H2"/><path d="M10 12H8"/><path d="M16 12h-2"/><path d="M22 12h-2"/><path d="m15 19-3 3-3-3"/><path d="m15 5-3-3-3 3"/>`,
  flip: `<path d="m3 7 5 5-5 5V7"/><path d="m21 7-5 5 5 5V7"/><path d="M12 20v2"/><path d="M12 14v2"/><path d="M12 8v2"/><path d="M12 2v2"/>`,
  wall: `<path d="M4 18 16 6"/><path d="M8 20 20 8"/>`,
  offset: `<path d="M4 16 14 6"/><path d="M10 18 20 8"/>`,
  fillet: `<path d="M4 20V10"/><path d="M4 10a6 6 0 0 1 6-6H20"/>`,
  chamfer: `<path d="M4 20V8"/><path d="M4 8 12 4"/><path d="M12 4H20"/>`,
  rotate: `<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>`,
  move: `<path d="M12 2v20"/><path d="M2 12h20"/><path d="m15 5 4 7-4 7"/><path d="m9 5-4 7 4 7"/>`,
  copy: `<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M4 16V4h12"/>`,
  scale: `<path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="M9 21H3v-6"/><path d="m3 21 7-7"/>`,
  mirror: `<path d="M12 3v18"/><path d="M12 7 5 17h7"/><path d="M12 7l7 10h-7"/>`,
  array: `<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>`,
  arrow: `<line x1="3" y1="21" x2="21" y2="3"/><path d="M12 3h9v9"/>`,
  polyline: `<g><path d="M5.52 16.49 8.34 9.68"/><path d="M10.67 9.07 12.61 10.59"/><path d="M15.45 10.28 17.98 7.2"/></g><circle cx="4.75" cy="18.34" r="2"/><circle cx="9.1" cy="7.83" r="2"/><circle cx="14.18" cy="11.82" r="2"/><circle cx="19.25" cy="5.66" r="2"/>`,
  arc: `<path d="M3 19a13 13 0 0 1 18-13"/>`,
  square: `<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>`,
  circle: `<circle cx="12" cy="12" r="9.3"/>`,
  polygon: `<g><path d="M12.77 5.41 7.85 6.64"/><path d="M5.67 9.12 5.01 14.74"/><path d="M6.7 17.25 11.66 18.57"/><path d="M14.93 17.6 17.89 14.32"/><path d="M18.24 11.09 15.7 6.66"/></g><circle cx="14.71" cy="4.92" r="2"/><circle cx="5.91" cy="7.13" r="2"/><circle cx="4.77" cy="16.73" r="2"/><circle cx="13.59" cy="19.08" r="2"/><circle cx="19.23" cy="12.83" r="2"/>`,
  // Lucide "map".
  map: `<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>`,
  cloud: `<g transform="translate(12 12) scale(0.93) translate(-12 -12)"><path d="M17.4776 10.0001C17.485 10 17.4925 10 17.5 10C19.9853 10 22 12.0147 22 14.5C22 16.9853 19.9853 19 17.5 19H7C4.23858 19 2 16.7614 2 14C2 11.4003 3.98398 9.26407 6.52042 9.0227M17.4776 10.0001C17.4924 9.83536 17.5 9.66856 17.5 9.5C17.5 6.46243 15.0376 4 12 4C9.12324 4 6.76233 6.20862 6.52042 9.0227M17.4776 10.0001C17.3753 11.1345 16.9286 12.1696 16.2428 13M6.52042 9.0227C6.67826 9.00768 6.83823 9 7 9C8.12582 9 9.16474 9.37209 10.0005 10"/></g>`,
  // Lucide paint-bucket, for Hatch: click inside a closed area to fill it.
  hatch: `<path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z"/><path d="m5 2 5 5"/><path d="M2 13h15"/><path d="M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4Z"/>`,
  pen: `<path d="m12 19 7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.6 7.6"/>`,
  freehand: `<path d="M3 17c3-8 6 4 9-2s4 3 9-4"/>`,
  // Lucide's highlighter.
  highlighter: `<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>`,
  // Lucide hand, Survey's Pan tool.
  hand: `<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>`,
  text: `<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>`,
  callout: `<path d="M4 4h16v11H11l-5 5v-5H4z"/>`,
  dimension: `<path d="M4 4v6"/><path d="M20 4v6"/><path d="M4 7h16"/><path d="m7 5-3 2 3 2"/><path d="m17 5 3 2-3 2"/><rect x="4" y="14" width="16" height="6" rx="1"/>`,
  measure: `<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>`,
  image: `<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.6-4.6L5 21"/>`,
  block: `<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>`,
  notes: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h5"/><path d="M16 13H8"/><path d="M16 17H8"/>`,
  marker: `<path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>`,
  view: `<rect x="3" y="4" width="18" height="16" rx="1"/><rect x="6" y="7" width="9" height="7"/>`,
  eraser: `<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>`,
  trim: `<path d="M20 4 8.1 15.9"/><path d="M14.5 14.5 20 20"/><path d="M8.1 8.1 12 12"/><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>`,
  group: `<rect x="3" y="3" width="12" height="12" rx="1"/><path d="M9 21h12V9"/>`,
  ungroup: `<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>`,
  layers: `<path d="M12.8 2.2a2 2 0 0 0-1.6 0L2.6 6.1a1 1 0 0 0 0 1.8l8.6 3.9a2 2 0 0 0 1.6 0l8.6-3.9a1 1 0 0 0 0-1.8z"/><path d="m22 17.6-9.2 4.2a2 2 0 0 1-1.6 0L2 17.6"/><path d="m22 12.6-9.2 4.2a2 2 0 0 1-1.6 0L2 12.6"/>`,
  table: `<path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/>`,
  magnet: `<path d="m6 15-4-4 6.8-6.8a7.8 7.8 0 0 1 11 11L13 22l-4-4 6.4-6.4a2.1 2.1 0 0 0-3-3L6 15"/><path d="m5 8 4 4"/><path d="m12 15 4 4"/>`,
  eye: `<path d="M2 12a10.7 10.7 0 0 1 20 0 10.7 10.7 0 0 1-20 0"/><circle cx="12" cy="12" r="3"/>`,
  eyeoff: `<path d="M2 8a10.6 10.6 0 0 0 20 0"/><path d="m15 18-.7-3.3"/><path d="m20 15-1.7-2"/><path d="m4 15 1.7-2"/><path d="m9 18 .7-3.3"/>`,
  lock: `<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>`,
  unlock: `<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.9-.8"/>`,
  print: `<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>`,
  // Lucide printer with Lucide's "-off" slash: a Layer marked Don't print.
  printOff: `<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="8" rx="1"/><path d="m2 2 20 20"/>`,
  // Lucide scan-eye: a Layer shown in this view; with the eye shut, hidden in this view only.
  viewEye: `<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="1"/><path d="M18.944 12.33a1 1 0 0 0 0-.66 7.5 7.5 0 0 0-13.888 0 1 1 0 0 0 0 .66 7.5 7.5 0 0 0 13.888 0"/>`,
  viewEyeOff: `<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M5.5 10.5a7.5 7.5 0 0 0 13 0"/><path d="M12 14.5v1.8"/><path d="m8.4 13.7-1 1.4"/><path d="m15.6 13.7 1 1.4"/>`,
  search: `<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>`,
  // Lucide crop: Crop plan (AutoCAD XCLIP).
  crop: `<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>`,
  // Lucide arrow-down-up: the Projects page's sort pick, as Rayon's home has (UI audit 25).
  sort: `<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/>`,
  chev: `<path d="m6 9 6 6 6-6"/>`,
  // Lucide chevron-left: back out of a pane's inner page.
  chevLeft: `<path d="m15 18-6-6 6-6"/>`,
  // Lucide chevron-right: the rail's folded Documents filters (KAL-907).
  chevRight: `<path d="m9 18 6-6-6-6"/>`,
  chevs: `<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/>`,
  plus: `<path d="M5 12h14"/><path d="M12 5v14"/>`,
  minus: `<path d="M5 12h14"/>`,
  // Lucide list-ordered, for Renumber (Visio's Number Shapes).
  renumber: `<path d="M10 12h11"/><path d="M10 18h11"/><path d="M10 6h11"/><path d="M4 10h2"/><path d="M4 6h1v4"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>`,
  more: `<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>`,
  ruler: `<path d="M3 15 15 3l6 6L9 21z"/><path d="m7 11 2 2"/><path d="m11 7 2 2"/>`,
  clipboard: `<rect x="5" y="4" width="14" height="16" rx="1.56"/><path d="M9 4C9 3.44772 9.44772 3 10 3H14C14.5523 3 15 3.44772 15 4V6H9V4Z"/><path d="M7 10H17"/><path d="M7 13H17"/><path d="M7 16H15"/><path d="M7 19H16"/>`,
  clock: `<circle cx="12" cy="12" r="9" stroke-width="1.5"/><path d="M12 7V12L15 14" stroke-width="1.5"/>`,
  file: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h5"/>`,
  sheet: `<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18"/>`,
  folder: `<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.5L10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z"/>`,
  home: `<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/>`,
  // Lucide file-down: write a Page out as a file (Export as DXF).
  fileDown: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M12 18v-6"/><path d="m9 15 3 3 3-3"/>`,
  save: `<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/>`,
  warn: `<path d="M12 3 2 20h20z"/><path d="M12 9v5"/><path d="M12 17h.01"/>`,
  trash: `<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 15h10l1-15"/>`,
  // Lucide grip-vertical: the handle a row or a terminal is dragged by.
  grip: `<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>`,
  menu: `<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>`,
  x: `<path d="M18 6 6 18"/><path d="m6 6 12 12"/>`,
  check: `<path d="M20 6 9 17l-5-5"/>`,
  enter: `<path d="M9 10 4 15l5 5"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/>`,
  caret: `<path d="m7 14 5-5 5 5"/>`,
  keyboard: `<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M18 13h.01M9 15h6"/>`,
  info: `<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/>`,
  // Lucide contrast, for Appearance: light, dark, or the system's.
  appearance: `<circle cx="12" cy="12" r="10"/><path d="M12 18a6 6 0 0 0 0-12v12z"/>`,
  // Lucide route, for tracing a wire's circuit end to end.
  route: `<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>`,
  // Lucide network, for the Closets panel: the closets and the cables between them.
  // Lucide hammer: a Device's renovation status (new, existing, relocate, remove).
  hammer: `<path d="m15 12-8.373 8.373a1 1 0 1 1-3-3L12 9"/><path d="m18 15 4-4"/><path d="m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172V7l-2.26-2.26a6 6 0 0 0-4.202-1.756L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5"/>`,
  network: `<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/>`,
  // Lucide bookmark-plus, pencil, arrow-up and arrow-down: Tool sets (src/shell/tool-sets-panel.ts).
  bookmarkPlus: `<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/><path d="M12 7v6"/><path d="M15 10H9"/>`,
  pencil: `<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>`,
  arrowUp: `<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>`,
  arrowDown: `<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>`,
  // Lucide columns-2, rows-2 and grid-2x2: the split view (docs/ui/split-view/DESIGN.md).
  // Lucide gallery-vertical-end and layout-grid, for the whole set view.
  wholeSet: `<path d="M7 2h10"/><path d="M5 6h14"/><rect width="18" height="12" x="3" y="10" rx="2"/>`,
  // Lucide sparkle: the color popover's spectrum view, as Survey's picker marks it (KAL-792).
  sparkle: `<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>`,
  layoutGrid: `<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>`,
  splitColumns: `<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 3v18"/>`,
  splitRows: `<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 12h18"/>`,
  splitQuad: `<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 12h18"/><path d="M12 3v18"/>`,
  // Lucide maximize-2 and minimize-2, for Title block mode's Expand and Collapse.
  expand: `<path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/><path d="M9 21H3v-6"/>`,
  collapse: `<path d="m14 10 7-7"/><path d="M20 10h-6V4"/><path d="m3 21 7-7"/><path d="M4 14h6v6"/>`,
  // Lucide users and circle-user: a job shared in a Survey Project, and the signed-in account (KAL-580).
  users: `<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>`,
  user: `<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662"/>`,
  // Lucide bold, for the text bar beside a box you type in (text-edit-bar.ts).
  bold: `<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>`,
  // Lucide share-2, user, settings, log-in and log-out: the header's Share button and the account menu
  // (docs/suite/SUITE-RULES.md "Where things sit" and "One icon for one thing").
  // The suite's Expand menu (SUITE-RULES "One icon for one thing"): a box with a column of three short
  // lines on its right, as Survey's expandMenu and Walkthru's ExpandMenuIcon draw it. Collapse menu is the
  // same box with its panel shut (Survey's panelRight), and Pin is Survey's pushPin.
  expandMenu: `<rect x="3.5" y="4.5" width="17" height="15" rx="1.67"/><path d="M14 4.5v15"/><path d="M16.5 9H18M16.5 12H18M16.5 15H18"/>`,
  panelRight: `<rect x="3.5" y="4.5" width="17" height="15" rx="1.67"/><path d="M14 4.5v15"/>`,
  pin: `<path d="M9 4h6l-1 6 3 3H7l3-3-1-6Z"/><path d="M12 13v7"/>`,
  share: `<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98"/><path d="m15.41 6.51-6.82 3.98"/>`,
  person: `<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>`,
  settings: `<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>`,
  logIn: `<path d="m10 17 5-5-5-5"/><path d="M15 12H3"/><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>`,
  logOut: `<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>`,
  // Lucide link, for Settings' Connected services (KAL-917).
  link: `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`,
  // Lucide 0.460: sliders-horizontal, folder-plus, cloud-download, cloud-upload, file-diff, import, clipboard-check (Send to Survey: its checklists),
  // footprints (Send to Walkthru: the walk), cable (Patching Schedule),
  // file-text, presentation, file-spreadsheet, workflow, refresh-cw, package, hard-drive-download, file-axis-3d.
  projectSettings: `<path d="M21 4h-7"/><path d="M10 4H3"/><path d="M21 12h-9"/><path d="M8 12H3"/><path d="M21 20h-5"/><path d="M12 20H3"/><path d="M14 2v4"/><path d="M8 10v4"/><path d="M16 18v4"/>`,
  folderPlus: `<path d="M12 10v6"/><path d="M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>`,
  cloudDownload: `<path d="M12 13v8l-4-4"/><path d="m12 21 4-4"/><path d="M4.393 15.269A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.436 8.284"/>`,
  cloudUpload: `<path d="M12 13v8"/><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="m8 17 4-4 4 4"/>`,
  // Lucide hard-drive-upload: Save to Google Drive (OneDrive keeps cloudUpload; one icon per thing).
  driveUpload: `<path d="m16 6-4-4-4 4"/><path d="M12 2v8"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 18h.01"/><path d="M10 18h.01"/>`,
  fieldChanges: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M9 10h6"/><path d="M12 13V7"/><path d="M9 17h6"/>`,
  importIn: `<path d="M12 3v12"/><path d="m8 11 4 4 4-4"/><path d="M8 5H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4"/>`,
  sendSurvey: `<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>`,
  sendWalkthru: `<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/>`,
  cable: `<path d="M17 21v-2a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1"/><path d="M19 15V6.5a1 1 0 0 0-7 0v11a1 1 0 0 1-7 0V9"/><path d="M21 21v-2h-4"/><path d="M3 5h4V3"/><path d="M7 5a1 1 0 0 1 1 1v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1V3"/>`,
  filePdf: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>`,
  presentation: `<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>`,
  fileSpreadsheet: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M8 13h2"/><path d="M14 13h2"/><path d="M8 17h2"/><path d="M14 17h2"/>`,
  workflow: `<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>`,
  refresh: `<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>`,
  package: `<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/><path d="m7.5 4.27 9 5.15"/>`,
  backup: `<path d="M12 2v8"/><path d="m16 6-4 4-4-4"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 18h.01"/><path d="M10 18h.01"/>`,
  fileCad: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m8 18 4-4"/><path d="M8 10v8h8"/>`,
  // Survey's Icons.jsx filter, listChecks, editListDone, tag, download and pages (KAL-907 round 4), so Home's
  // Filter, Select / Done, Labels, Download and Tiles draw the same glyph in all three apps.
  filter: `<path d="M3 5H21M6 12H18M10 19H14"/>`,
  listChecks: `<path d="M3 7L5 9L9 5M3 17L5 19L9 15"/><path d="M13 6H21M13 12H21M13 18H21"/>`,
  listChecksDone: `<path d="M3 6h18M3 12h9M3 18h5"/><path d="M13 17l3 3 5-6"/>`,
  tag: `<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r="1"/>`,
  download: `<path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15"/><path d="M7 10L12 15L17 10"/><path d="M12 15V3"/>`,
  pages: `<rect x="3" y="5.5" width="9" height="13" rx="1"/><rect x="12" y="5.5" width="9" height="13" rx="1"/>`,
  ...EDIT_SYMBOLS,
};

/** One `<use>` reference. `size` is only for the handful of off-16px glyphs. */
export function icon(name: IconName, size?: number): string {
  const style = size === undefined ? "" : ` style="width:${size}px;height:${size}px"`;
  return `<svg class="ic"${style} aria-hidden="true"><use href="#ic-${name}"/></svg>`;
}

/** Painted once per frame, so every `<use>` above has something to point at. */
export function renderIconSpriteHtml(): string {
  const symbols = (Object.keys(SYMBOLS) as IconName[])
    .map((name) => `<symbol id="ic-${name}" viewBox="0 0 24 24">${SYMBOLS[name]}</symbol>`)
    .join("");
  return `<svg class="icon-sprite" width="0" height="0" aria-hidden="true" focusable="false"><defs>${symbols}</defs></svg>`;
}

export function iconNames(): readonly IconName[] {
  return Object.keys(SYMBOLS) as IconName[];
}
