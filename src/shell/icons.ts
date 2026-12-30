/**
 * Plot's icons, inlined as one SVG sprite: no icon font, no `<img>`. Every icon the three apps share comes
 * from Survey's file (suite-icons.ts). The rest, below, are Plot's own: Lucide's paths, or drawn on the same
 * 24 grid. All of them draw at Survey's 1.5 line (chrome.css `.ic`).
 */

import { MENU_SYMBOLS, type MenuIconName } from "./menu-icons.ts";
import { EDIT_SYMBOLS, type EditIconName } from "./icons-edit.ts";
import { SUITE_ICONS, type SuiteIconName } from "./suite-icons.ts";

export type IconName =
  | "plot" | "lasso" | "wall" | "offset" | "fillet" | "chamfer" | "rotate" | "move" | "scale" | "mirror" | "array" | "arc"
  | "hatch" | "freehand" | "callout" | "dimension" | "measure"
  | "block" | "notes" | "marker" | "view" | "trim"
  | "table" | "magnet" | "eye" | "eyeoff"
  | "command" | "chevs" | "chevsUp" | "ruler" | "sheet"
  | "save" | "enter" | "appearance"
  | EditIconName
  | LayerIconName
  | "opening" | "zone" | "divider" | "matchline" | "flip" | "renumber" | "typical" | "route" | "network" | "hammer"
  | "bookmarkPlus" | "pencil" | "arrowUp" | "arrowDown" | "map"
  | "splitColumns" | "splitRows" | "splitQuad" | "wholeSet" | "layoutGrid" | "expand" | "collapse" | "pipette"
  | "crosshair" | "draftingCompass" | "sort" | "crop" | "sparkle" | "user"
  | "person" | "link" | "toolbars"
  // One icon for one thing (SUITE-RULES): each File and Share row has its own glyph (#755, #832).
  | "projectSettings" | "folderPlus" | "cloudDownload" | "fieldChanges" | "importIn" | "sendSurvey" | "cable"
  | "workflow" | "refresh" | "backup" | "fileCad" | "issue"
  | MenuIconName
  | SurveyIconName
  | SuiteIconName;
/** Three of Home's icons that Survey draws outside its icon file, path for path. */
export type SurveyIconName = "sRestore" | "sLink" | "sGridView";
// Layers 2: Don't print, and hide in this view only.
export type LayerIconName = "printOff" | "viewEye" | "viewEyeOff";

const W = ' stroke-width="1.5"';
/** Survey's Icons.jsx glyphs for Home (KAL-907 round 5). */
export const SURVEY_SYMBOLS: Readonly<Record<SurveyIconName, string>> = {
  // The Grid view button (Survey's SheetViewGlyph, drawn on 16, here on 24).
  sGridView: `<rect${W} x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect${W} x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect${W} x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect${W} x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>`,
  sRestore: `<g transform="matrix(1 0 0 -1 0.5 22.5)"><path${W} d="M9 14H14C17.3137 14 20 11.3137 20 8C20 4.68629 17.3137 2 14 2H9"/><path${W} d="M9 14V19L3 14L9 9V14Z" fill="currentColor"/></g>`,
  sLink: `<path${W} d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path${W} d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`,
};

const OWN_SYMBOLS: Readonly<Record<Exclude<IconName, SuiteIconName>, string>> = {
  plot: `<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 15h9V3"/>`,
  // The left rail's foot: Survey's ToolbarsGlyph (ToolbarsMenu.jsx), a window with its top bar.
  toolbars: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h4"/>`,
  // Lucide clipboard-list, for the Typicals panel: numbered install details.
  typical: `<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>`,
  // Lucide pipette, for the color popover's eyedropper.
  // Lucide crosshair and drafting-compass: object snap tracking (F11) and polar tracking (F10).
  crosshair: `<circle cx="12" cy="12" r="10"/><path d="M22 12h-4"/><path d="M6 12H2"/><path d="M12 6V2"/><path d="M12 22v-4"/>`,
  draftingCompass: `<path d="m12.99 6.74 1.93 3.44"/><path d="M19.136 12a10 10 0 0 1-14.271 0"/><path d="m21 21-2.16-3.84"/><path d="m3 21 8.02-14.26"/><circle cx="12" cy="5" r="2"/>`,
  pipette: `<path d="m12 9-8.414 8.414A2 2 0 0 0 3 18.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 3.828 21h1.344a2 2 0 0 0 1.414-.586L15 12"/><path d="m18 9 .4.4a1 1 0 1 1-3 3l-3.8-3.8a1 1 0 1 1 3-3l.4.4 3.4-3.4a1 1 0 1 1 3 3z"/><path d="m2 22 .414-.414"/>`,
  lasso: `<path d="M7 22a5 5 0 0 1-2-4"/><path d="M7 16.9c.96.4 1.96.7 3 .9"/><path d="M3.34 14A6.8 6.8 0 0 1 2 10c0-4.4 4.5-8 10-8s10 3.6 10 8a7.2 7.2 0 0 1-.33 2"/><circle cx="5" cy="16" r="2"/>`,
  // Lucide door-open, square-dashed and flip-horizontal-2, for Rayon's Opening, Zone and swing flip.
  opening: `<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h3"/><path d="M13 20h9"/><path d="M10 12v.01"/><path d="M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.561Z"/>`,
  zone: `<path d="M5 3a2 2 0 0 0-2 2"/><path d="M19 3a2 2 0 0 1 2 2"/><path d="M21 19a2 2 0 0 1-2 2"/><path d="M5 21a2 2 0 0 1-2-2"/><path d="M9 3h1"/><path d="M9 21h1"/><path d="M14 3h1"/><path d="M14 21h1"/><path d="M3 9v1"/><path d="M21 9v1"/><path d="M3 14v1"/><path d="M21 14v1"/>`,
  // Lucide square-split-horizontal, for Rayon's Zone divider: one room, split in two.
  divider: `<path d="M8 19H5c-1 0-2-1-2-2V7c0-1 1-2 2-2h3"/><path d="M16 5h3c1 0 2 1 2 2v10c0 1-1 2-2 2h-3"/><path d="M12 4v16"/>`,
  // Lucide unfold-vertical: a dashed line the plan carries on past, for the Match line.
  matchline: `<path d="M12 22v-6"/><path d="M12 8V2"/><path d="M4 12H2"/><path d="M10 12H8"/><path d="M16 12h-2"/><path d="M22 12h-2"/><path d="m15 19-3 3-3-3"/><path d="m15 5-3-3-3 3"/>`,
  flip: `<path d="m3 7 5 5-5 5V7"/><path d="m21 7-5 5 5 5V7"/><path d="M12 20v2"/><path d="M12 14v2"/><path d="M12 8v2"/><path d="M12 2v2"/>`,
  wall: `<path d="M4 18 16 6"/><path d="M8 20 20 8"/>`,
  /** One bend inside another. Two plain lines are the Wall. */
  offset: `<path d="M4 20V10a6 6 0 0 1 6-6h10"/><path d="M10 20v-7a3 3 0 0 1 3-3h7"/>`,
  fillet: `<path d="M4 20V10"/><path d="M4 10a6 6 0 0 1 6-6H20"/>`,
  chamfer: `<path d="M4 20V8"/><path d="M4 8 12 4"/><path d="M12 4H20"/>`,
  rotate: `<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>`,
  move: `<path d="M12 2v20"/><path d="M2 12h20"/><path d="m15 5 4 7-4 7"/><path d="m9 5-4 7 4 7"/>`,
  scale: `<path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="M9 21H3v-6"/><path d="m3 21 7-7"/>`,
  mirror: `<path d="M12 3v18"/><path d="M12 7 5 17h7"/><path d="M12 7l7 10h-7"/>`,
  array: `<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>`,
  arc: `<path d="M3 19a13 13 0 0 1 18-13"/>`,
  // Lucide "map".
  map: `<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>`,
  // Lucide paint-bucket, for Hatch: click inside a closed area to fill it.
  hatch: `<path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z"/><path d="m5 2 5 5"/><path d="M2 13h15"/><path d="M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4Z"/>`,
  freehand: `<path d="M3 17c3-8 6 4 9-2s4 3 9-4"/>`,
  callout: `<path d="M4 4h16v11H11l-5 5v-5H4z"/>`,
  dimension: `<path d="M4 4v6"/><path d="M20 4v6"/><path d="M4 7h16"/><path d="m7 5-3 2 3 2"/><path d="m17 5 3 2-3 2"/><rect x="4" y="14" width="16" height="6" rx="1"/>`,
  measure: `<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>`,
  block: `<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>`,
  notes: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h5"/><path d="M16 13H8"/><path d="M16 17H8"/>`,
  marker: `<path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>`,
  view: `<rect x="3" y="4" width="18" height="16" rx="1"/><rect x="6" y="7" width="9" height="7"/>`,
  trim: `<path d="M20 4 8.1 15.9"/><path d="M14.5 14.5 20 20"/><path d="M8.1 8.1 12 12"/><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>`,
  table: `<path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/>`,
  magnet: `<path d="m6 15-4-4 6.8-6.8a7.8 7.8 0 0 1 11 11L13 22l-4-4 6.4-6.4a2.1 2.1 0 0 0-3-3L6 15"/><path d="m5 8 4 4"/><path d="m12 15 4 4"/>`,
  eye: `<path d="M2 12a10.7 10.7 0 0 1 20 0 10.7 10.7 0 0 1-20 0"/><circle cx="12" cy="12" r="3"/>`,
  eyeoff: `<path d="M2 8a10.6 10.6 0 0 0 20 0"/><path d="m15 18-.7-3.3"/><path d="m20 15-1.7-2"/><path d="m4 15 1.7-2"/><path d="m9 18 .7-3.3"/>`,
  // Lucide printer with Lucide's "-off" slash: a Layer marked Don't print.
  printOff: `<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="8" rx="1"/><path d="m2 2 20 20"/>`,
  // Lucide scan-eye: a Layer shown in this view; with the eye shut, hidden in this view only.
  viewEye: `<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="1"/><path d="M18.944 12.33a1 1 0 0 0 0-.66 7.5 7.5 0 0 0-13.888 0 1 1 0 0 0 0 .66 7.5 7.5 0 0 0 13.888 0"/>`,
  viewEyeOff: `<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M5.5 10.5a7.5 7.5 0 0 0 13 0"/><path d="M12 14.5v1.8"/><path d="m8.4 13.7-1 1.4"/><path d="m15.6 13.7 1 1.4"/>`,
  // Lucide crop: Crop plan (AutoCAD XCLIP).
  crop: `<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>`,
  // Lucide arrow-down-up: the Projects page's sort pick, as Rayon's home has (UI audit 25).
  sort: `<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/>`,
  chevsUp: `<path d="m17 11-5-5-5 5"/><path d="m17 18-5-5-5 5"/>`,
  chevs: `<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/>`,
  // Lucide list-ordered, for Renumber (Visio's Number Shapes).
  renumber: `<path d="M10 12h11"/><path d="M10 18h11"/><path d="M10 6h11"/><path d="M4 10h2"/><path d="M4 6h1v4"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>`,
  ruler: `<path d="M3 15 15 3l6 6L9 21z"/><path d="m7 11 2 2"/><path d="m11 7 2 2"/>`,
  sheet: `<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18"/>`,
  save: `<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/>`,
  enter: `<path d="M9 10 4 15l5 5"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/>`,
  /** Lucide command: the box that runs an action by its name. The glass is the plan's words (Search text). */
  command: `<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>`,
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
  user: `<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662"/>`,
  person: `<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>`,
  // Lucide link, for the Hyperlink tool and Settings' Connected services (KAL-917).
  link: `<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`,
  // Lucide 0.460: sliders-horizontal, folder-plus, cloud-download, cloud-upload, file-diff, import, clipboard-check (Send to Survey: its checklists),
  // footprints (Send to Walkthru: the walk), cable (Patching Schedule),
  // file-text, presentation, file-spreadsheet, workflow, refresh-cw, package, hard-drive-download, file-axis-3d.
  projectSettings: `<path d="M21 4h-7"/><path d="M10 4H3"/><path d="M21 12h-9"/><path d="M8 12H3"/><path d="M21 20h-5"/><path d="M12 20H3"/><path d="M14 2v4"/><path d="M8 10v4"/><path d="M16 18v4"/>`,
  folderPlus: `<path d="M12 10v6"/><path d="M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>`,
  cloudDownload: `<path d="M12 13v8l-4-4"/><path d="m12 21 4-4"/><path d="M4.393 15.269A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.436 8.284"/>`,
  fieldChanges: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M9 10h6"/><path d="M12 13V7"/><path d="M9 17h6"/>`,
  importIn: `<path d="M12 3v12"/><path d="m8 11 4 4 4-4"/><path d="M8 5H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4"/>`,
  sendSurvey: `<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>`,
  cable: `<path d="M17 21v-2a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1"/><path d="M19 15V6.5a1 1 0 0 0-7 0v11a1 1 0 0 1-7 0V9"/><path d="M21 21v-2h-4"/><path d="M3 5h4V3"/><path d="M7 5a1 1 0 0 1 1 1v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1V3"/>`,
  workflow: `<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>`,
  refresh: `<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>`,
  backup: `<path d="M12 2v8"/><path d="m16 6-4 4-4-4"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 18h.01"/><path d="M10 18h.01"/>`,
  fileCad: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m8 18 4-4"/><path d="M8 10v8h8"/>`,
  // Issue: Lucide's file-badge, a page with a seal.
  issue: `<path d="M12 22h6a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v3"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M5 17a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/><path d="M7 16.5 8 22l-3-1-3 1 1-5.5"/>`,
  ...EDIT_SYMBOLS,
  ...MENU_SYMBOLS,
  ...SURVEY_SYMBOLS,
};

/** One `<use>` reference. `size` is only for the handful of off-16px glyphs. */
export function icon(name: IconName, size?: number): string {
  const style = size === undefined ? "" : ` style="width:${size}px;height:${size}px"`;
  return `<svg class="ic"${style} aria-hidden="true"><use href="#ic-${name}"/></svg>`;
}

const SYMBOLS: ReadonlyMap<IconName, { readonly box: string; readonly body: string }> = new Map([
  ...(Object.entries(OWN_SYMBOLS) as [IconName, string][]).map(([name, body]) => [name, { box: "0 0 24 24", body }] as const),
  ...(Object.entries(SUITE_ICONS) as [IconName, { readonly box: string; readonly body: string }][]),
]);

/** Painted once per frame, so every `<use>` above has something to point at. */
export function renderIconSpriteHtml(): string {
  const symbols = [...SYMBOLS].map(([name, { box, body }]) => `<symbol id="ic-${name}" viewBox="${box}">${body}</symbol>`).join("");
  return `<svg class="icon-sprite" width="0" height="0" aria-hidden="true" focusable="false"><defs>${symbols}</defs></svg>`;
}

export function iconNames(): readonly IconName[] {
  return [...SYMBOLS.keys()];
}
