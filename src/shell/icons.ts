/**
 * One icon set for the whole product: Lucide, 16px, 2px stroke, inlined as an
 * SVG sprite. §9 picks it and says why — square-cut terminals at a drafting
 * line's weight, MIT, no runtime. No icon font, no `<img>`, no second family.
 *
 * The symbol list is the one `prototype/desk-v2.html` was measured with, so the
 * built chrome and the accepted visual contract draw the same glyphs.
 */

import { MENU_SYMBOLS, type MenuIconName } from "./menu-icons.ts";
import { EDIT_SYMBOLS, type EditIconName } from "./icons-edit.ts";
import { SELECT_SYMBOLS, type SelectIconName } from "./select-icons.ts";

export type IconName =
  | "plot" | "undo" | "redo" | "select" | "hand" | "lasso" | "line" | "wall" | "offset" | "fillet" | "chamfer" | "rotate" | "move" | "copy" | "duplicate" | "scale" | "mirror" | "array" | "arrow" | "polyline" | "arc"
  | "square" | "circle" | "polygon" | "cloud" | "hatch" | "pen" | "highlighter" | "freehand" | "text" | "callout" | "dimension" | "measure"
  | "image" | "block" | "notes" | "marker" | "view" | "eraser" | "trim" | "group" | "ungroup"
  | "layers" | "table" | "magnet" | "eye" | "eyeoff" | "lock" | "unlock" | "print"
  | "search" | "command" | "chev" | "chevs" | "chevLeft" | "chevRight" | "plus" | "minus" | "textLeft" | "textCenter" | "textRight" | "more" | "ruler" | "file" | "sheet"
  | "save" | "fileDown" | "warn" | "trash" | "folder" | "home" | "menu" | "x" | "check" | "enter" | "caret" | "keyboard" | "info" | "appearance" | "grip"
  | EditIconName
  | LayerIconName
  | "opening" | "zone" | "divider" | "matchline" | "flip" | "renumber" | "history" | "list" | "typical" | "route" | "network" | "hammer"
  | "bookmarkPlus" | "pencil" | "arrowUp" | "arrowDown" | "map"
  | "splitColumns" | "splitRows" | "splitQuad" | "wholeSet" | "layoutGrid" | "expand" | "collapse" | "pipette"
  | "crosshair" | "draftingCompass" | "sort" | "crop" | "sparkle" | "users" | "user" | "bold" | "annotations"
  | "clipboard" | "clock" | "share" | "person" | "settings" | "logIn" | "logOut" | "link" | "stamp" | "stickyNote" | "rotateCcw" | "rotateCw" | "expandMenu" | "panelRight" | "toolbars" | "pin"
  // Survey's own glyphs for the tools and settings the two apps share (KAL-1001).
  | "textBox" | "calloutBox" | "hyperlink" | "pageScale" | "tapeMeasure" | "measureLength" | "measureArea" | "measurePerimeter" | "measureAngle" | "curveSwitch" | "italic" | "underline" | "strike" | "eraserFull" | "eraserPartial"
  // One icon for one thing (SUITE-RULES): each File and Share row has its own glyph (#755, #832).
  | "projectSettings" | "folderPlus" | "cloudDownload" | "cloudUpload" | "driveUpload" | "fieldChanges" | "importIn" | "sendSurvey" | "sendWalkthru" | "cable"
  | "filePdf" | "presentation" | "fileSpreadsheet" | "workflow" | "refresh" | "package" | "backup" | "fileCad"
  // Home's Documents list, Survey's glyphs (KAL-907 round 4): Filter, Select and Done, Labels, Download, Tiles.
  | "filter" | "listChecks" | "listChecksDone" | "tag" | "download" | "pages"
  | MenuIconName
  | SelectIconName
  | SurveyIconName;
/**
 * KAL-907 round 5: Survey's own Home glyphs (src/Icons.jsx), path for path
 * at Survey's 1.5 stroke on its 24 grid (the house tab on its 192 grid), so
 * Plot's Home draws icon for icon what Survey's does. The drawing keeps
 * Plot's Lucide set; Home uses these.
 */
export type SurveyIconName =
  | "sDoc" | "sFolder" | "sTemplate" | "sClock" | "sChevRight" | "sChevDown" | "sTag" | "sSearch" | "sDownload" | "sUpload"
  | "sPlus" | "sFilter" | "sListChecks" | "sListDone" | "sListView" | "sPages" | "sCheck" | "sMore" | "sClose" | "sSettings"
  | "sCloud" | "sMonitorDown" | "sKeyboard" | "sInfo" | "sSignout" | "sEdit" | "sTrash" | "sShare" | "sDuplicate" | "sMoveTo" | "sCopy"
  | "sMenu" | "sGrip" | "sUsers" | "sHomeTab" | "sRestore" | "sLink" | "sPaste" | "sLock" | "sLockOpen" | "sOffline" | "sLibrary" | "sGridView" | "sImage";
// Layers 2: Don't print, and hide in this view only.
export type LayerIconName = "printOff" | "viewEye" | "viewEyeOff";

const W = ' stroke-width="1.5"';
const F = ' fill="currentColor" stroke="none"';
/** Survey's Icons.jsx glyphs for Home (KAL-907 round 5). */
export const SURVEY_SYMBOLS: Readonly<Record<SurveyIconName, string>> = {
  sDoc: `<path${W} d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path${W} d="M14 2v5h5"/>`,
  sFolder: `<path${W} d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.5L10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z"/>`,
  sTemplate: `<rect${W} x="5" y="4" width="14" height="16" rx="1.56"/><path${W} d="M9 4C9 3.44772 9.44772 3 10 3H14C14.5523 3 15 3.44772 15 4V6H9V4Z"/><path${W} d="M7 10H17M7 13H17M7 16H15M7 19H16"/>`,
  sClock: `<circle${W} cx="12" cy="12" r="9"/><path${W} d="M12 7V12L15 14"/>`,
  sChevRight: `<path${W} d="M9 18L15 12L9 6"/>`,
  sChevDown: `<path${W} d="M6 9L12 15L18 9"/>`,
  sTag: `<path${W} d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle${F} cx="7.5" cy="7.5" r="1"/>`,
  sSearch: `<circle${W} cx="11" cy="11" r="8"/><path${W} d="M20 20L16 16"/>`,
  sDownload: `<path${W} d="M21 15V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V15"/><path${W} d="M7 10L12 15L17 10"/><path${W} d="M12 15V3"/>`,
  sUpload: `<path${W} d="M21 15V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V15"/><path${W} d="M7 10L12 5L17 10"/><path${W} d="M12 5V15"/>`,
  sPlus: `<path${W} d="M12 5V19M5 12H19"/>`,
  sFilter: `<path${W} d="M3 5H21M6 12H18M10 19H14"/>`,
  sListChecks: `<path${W} d="M3 7L5 9L9 5M3 17L5 19L9 15"/><path${W} d="M13 6H21M13 12H21M13 18H21"/>`,
  sListDone: `<path${W} d="M3 6h18M3 12h9M3 18h5"/><path${W} d="M13 17l3 3 5-6"/>`,
  // The List view button's own glyph (decision 7: not Select's): rows in a box.
  sListView: `<path${W} d="M4 6H4.01M4 12H4.01M4 18H4.01M9 6H20M9 12H20M9 18H20"/>`,
  sLibrary: `<path${W} d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20V22H6.5A2.5 2.5 0 0 1 4 19.5V4.5A2.5 2.5 0 0 1 6.5 2Z"/>`,
  // The Grid view button (Survey's SheetViewGlyph, drawn on 16, here on 24).
  sGridView: `<rect${W} x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect${W} x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect${W} x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect${W} x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>`,
  sImage: `<rect${W} x="3" y="3" width="18" height="18" rx="1.56"/><circle${W} cx="9" cy="9" r="2"/><path${W} d="M21 15 17.5 11.5 6 21"/>`,
  sPages: `<rect${W} x="3" y="5.5" width="9" height="13" rx="1"/><rect${W} x="12" y="5.5" width="9" height="13" rx="1"/>`,
  sCheck: `<path${W} d="M20 6L9 17L4 12"/>`,
  sMore: `<circle${F} cx="12" cy="5" r="1.5"/><circle${F} cx="12" cy="12" r="1.5"/><circle${F} cx="12" cy="19" r="1.5"/>`,
  sClose: `<path${W} d="M18 6L6 18M6 6L18 18"/>`,
  sSettings: `<path${F} fill-rule="evenodd" d="M12 8.25C9.92894 8.25 8.25 9.92893 8.25 12C8.25 14.0711 9.92894 15.75 12 15.75C14.0711 15.75 15.75 14.0711 15.75 12C15.75 9.92893 14.0711 8.25 12 8.25ZM9.75 12C9.75 10.7574 10.7574 9.75 12 9.75C13.2426 9.75 14.25 10.7574 14.25 12C14.25 13.2426 13.2426 14.25 12 14.25C10.7574 14.25 9.75 13.2426 9.75 12Z"/><path${F} fill-rule="evenodd" d="M11.9747 1.25C11.5303 1.24999 11.1592 1.24999 10.8546 1.27077C10.5375 1.29241 10.238 1.33905 9.94761 1.45933C9.27379 1.73844 8.73843 2.27379 8.45932 2.94762C8.31402 3.29842 8.27467 3.66812 8.25964 4.06996C8.24756 4.39299 8.08454 4.66251 7.84395 4.80141C7.60337 4.94031 7.28845 4.94673 7.00266 4.79568C6.64714 4.60777 6.30729 4.45699 5.93083 4.40743C5.20773 4.31223 4.47642 4.50819 3.89779 4.95219C3.64843 5.14353 3.45827 5.3796 3.28099 5.6434C3.11068 5.89681 2.92517 6.21815 2.70294 6.60307L2.67769 6.64681C2.45545 7.03172 2.26993 7.35304 2.13562 7.62723C1.99581 7.91267 1.88644 8.19539 1.84541 8.50701C1.75021 9.23012 1.94617 9.96142 2.39016 10.5401C2.62128 10.8412 2.92173 11.0602 3.26217 11.2741C3.53595 11.4461 3.68788 11.7221 3.68786 12C3.68785 12.2778 3.53592 12.5538 3.26217 12.7258C2.92169 12.9397 2.62121 13.1587 2.39007 13.4599C1.94607 14.0385 1.75012 14.7698 1.84531 15.4929C1.88634 15.8045 1.99571 16.0873 2.13552 16.3727C2.26983 16.6469 2.45535 16.9682 2.67758 17.3531L2.70284 17.3969C2.92507 17.7818 3.11058 18.1031 3.28089 18.3565C3.45817 18.6203 3.64833 18.8564 3.89769 19.0477C4.47632 19.4917 5.20763 19.6877 5.93073 19.5925C6.30717 19.5429 6.647 19.3922 7.0025 19.2043C7.28833 19.0532 7.60329 19.0596 7.8439 19.1986C8.08452 19.3375 8.24756 19.607 8.25964 19.9301C8.27467 20.3319 8.31403 20.7016 8.45932 21.0524C8.73843 21.7262 9.27379 22.2616 9.94761 22.5407C10.238 22.661 10.5375 22.7076 10.8546 22.7292C11.1592 22.75 11.5303 22.75 11.9747 22.75H12.0252C12.4697 22.75 12.8407 22.75 13.1454 22.7292C13.4625 22.7076 13.762 22.661 14.0524 22.5407C14.7262 22.2616 15.2616 21.7262 15.5407 21.0524C15.686 20.7016 15.7253 20.3319 15.7403 19.93C15.7524 19.607 15.9154 19.3375 16.156 19.1985C16.3966 19.0596 16.7116 19.0532 16.9974 19.2042C17.3529 19.3921 17.6927 19.5429 18.0692 19.5924C18.7923 19.6876 19.5236 19.4917 20.1022 19.0477C20.3516 18.8563 20.5417 18.6203 20.719 18.3565C20.8893 18.1031 21.0748 17.7818 21.297 17.3969L21.3223 17.3531C21.5445 16.9682 21.7301 16.6468 21.8644 16.3726C22.0042 16.0872 22.1135 15.8045 22.1546 15.4929C22.2498 14.7697 22.0538 14.0384 21.6098 13.4598C21.3787 13.1586 21.0782 12.9397 20.7378 12.7258C20.464 12.5538 20.3121 12.2778 20.3121 11.9999C20.3121 11.7221 20.464 11.4462 20.7377 11.2742C21.0783 11.0603 21.3788 10.8414 21.6099 10.5401C22.0539 9.96149 22.2499 9.23019 22.1547 8.50708C22.1136 8.19546 22.0043 7.91274 21.8645 7.6273C21.7302 7.35313 21.5447 7.03183 21.3224 6.64695L21.2972 6.60318C21.0749 6.21825 20.8894 5.89688 20.7191 5.64347C20.5418 5.37967 20.3517 5.1436 20.1023 4.95225C19.5237 4.50826 18.7924 4.3123 18.0692 4.4075C17.6928 4.45706 17.353 4.60782 16.9975 4.79572C16.7117 4.94679 16.3967 4.94036 16.1561 4.80144C15.9155 4.66253 15.7524 4.39297 15.7403 4.06991C15.7253 3.66808 15.686 3.2984 15.5407 2.94762C15.2616 2.27379 14.7262 1.73844 14.0524 1.45933C13.762 1.33905 13.4625 1.29241 13.1454 1.27077C12.8407 1.24999 12.4697 1.24999 12.0252 1.25H11.9747ZM10.5216 2.84515C10.5988 2.81319 10.716 2.78372 10.9567 2.76729C11.2042 2.75041 11.5238 2.75 12 2.75C12.4762 2.75 12.7958 2.75041 13.0432 2.76729C13.284 2.78372 13.4012 2.81319 13.4783 2.84515C13.7846 2.97202 14.028 3.21536 14.1548 3.52165C14.1949 3.61826 14.228 3.76887 14.2414 4.12597C14.271 4.91835 14.68 5.68129 15.4061 6.10048C16.1321 6.51968 16.9974 6.4924 17.6984 6.12188C18.0143 5.9549 18.1614 5.90832 18.265 5.89467C18.5937 5.8514 18.9261 5.94047 19.1891 6.14228C19.2554 6.19312 19.3395 6.27989 19.4741 6.48016C19.6125 6.68603 19.7726 6.9626 20.0107 7.375C20.2488 7.78741 20.4083 8.06438 20.5174 8.28713C20.6235 8.50382 20.6566 8.62007 20.6675 8.70287C20.7108 9.03155 20.6217 9.36397 20.4199 9.62698C20.3562 9.70995 20.2424 9.81399 19.9397 10.0041C19.2684 10.426 18.8122 11.1616 18.8121 11.9999C18.8121 12.8383 19.2683 13.574 19.9397 13.9959C20.2423 14.186 20.3561 14.29 20.4198 14.373C20.6216 14.636 20.7107 14.9684 20.6674 15.2971C20.6565 15.3799 20.6234 15.4961 20.5173 15.7128C20.4082 15.9355 20.2487 16.2125 20.0106 16.6249C19.7725 17.0373 19.6124 17.3139 19.474 17.5198C19.3394 17.72 19.2553 17.8068 19.189 17.8576C18.926 18.0595 18.5936 18.1485 18.2649 18.1053C18.1613 18.0916 18.0142 18.045 17.6983 17.8781C16.9973 17.5075 16.132 17.4803 15.4059 17.8995C14.68 18.3187 14.271 19.0816 14.2414 19.874C14.228 20.2311 14.1949 20.3817 14.1548 20.4784C14.028 20.7846 13.7846 21.028 13.4783 21.1549C13.4012 21.1868 13.284 21.2163 13.0432 21.2327C12.7958 21.2496 12.4762 21.25 12 21.25C11.5238 21.25 11.2042 21.2496 10.9567 21.2327C10.716 21.2163 10.5988 21.1868 10.5216 21.1549C10.2154 21.028 9.97201 20.7846 9.84514 20.4784C9.80512 20.3817 9.77195 20.2311 9.75859 19.874C9.72896 19.0817 9.31997 18.3187 8.5939 17.8995C7.86784 17.4803 7.00262 17.5076 6.30158 17.8781C5.98565 18.0451 5.83863 18.0917 5.73495 18.1053C5.40626 18.1486 5.07385 18.0595 4.81084 17.8577C4.74458 17.8069 4.66045 17.7201 4.52586 17.5198C4.38751 17.314 4.22736 17.0374 3.98926 16.625C3.75115 16.2126 3.59171 15.9356 3.4826 15.7129C3.37646 15.4962 3.34338 15.3799 3.33248 15.2971C3.28921 14.9684 3.37828 14.636 3.5801 14.373C3.64376 14.2901 3.75761 14.186 4.0602 13.9959C4.73158 13.5741 5.18782 12.8384 5.18786 12.0001C5.18791 11.1616 4.73165 10.4259 4.06021 10.004C3.75769 9.81389 3.64385 9.70987 3.58019 9.62691C3.37838 9.3639 3.28931 9.03149 3.33258 8.7028C3.34348 8.62001 3.37656 8.50375 3.4827 8.28707C3.59181 8.06431 3.75125 7.78734 3.98935 7.37493C4.22746 6.96253 4.3876 6.68596 4.52596 6.48009C4.66055 6.27983 4.74468 6.19305 4.81093 6.14222C5.07395 5.9404 5.40636 5.85133 5.73504 5.8946C5.83873 5.90825 5.98576 5.95483 6.30173 6.12184C7.00273 6.49235 7.86791 6.51962 8.59394 6.10045C9.31998 5.68128 9.72896 4.91837 9.75859 4.12602C9.77195 3.76889 9.80512 3.61827 9.84514 3.52165C9.97201 3.21536 10.2154 2.97202 10.5216 2.84515Z"/>`,
  // Connected Storage: one neutral cloud (decision 4), no brand logo.
  sCloud: `<path${W} d="M7 18.5H17.5C19.9853 18.5 22 16.4853 22 14C22 11.5147 19.9853 9.5 17.5 9.5C17.3605 9.5 17.2225 9.50634 17.0862 9.51876C16.3412 6.63168 13.7193 4.5 10.6 4.5C6.90589 4.5 3.9 7.50589 3.9 11.2C3.9 11.4067 3.90936 11.611 3.92767 11.8129C2.76549 12.6278 2 13.9774 2 15.5C2 17.1569 3.34315 18.5 5 18.5H7Z"/>`,
  // Lucide monitor-down: get the desktop app.
  sMonitorDown: `<path${W} d="M12 13V7M15 10L12 13L9 10M12 17V21M8 21H16"/><rect${W} x="2" y="3" width="20" height="14" rx="1.56"/>`,
  sKeyboard: `<rect${W} x="2.75" y="5.75" width="18.5" height="12.5" rx="1.39"/><path${W} d="M6.5 9.5H7M10 9.5H10.5M13.5 9.5H14M17 9.5H17.5M6.5 12.25H7M10 12.25H10.5M13.5 12.25H14M17 12.25H17.5M8.5 15H15.5"/>`,
  sInfo: `<circle${W} cx="12" cy="12" r="9"/><circle${F} cx="12" cy="8" r="1"/><path${W} d="M12 11V16"/>`,
  sSignout: `<path${W} d="M9 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H9M16 17L21 12L16 7M21 12H9"/>`,
  sEdit: `<path${W} d="M11 4H4A2 2 0 0 0 2 6V20A2 2 0 0 0 4 22H18A2 2 0 0 0 20 20V13"/><path${W} d="M18.5 2.5A2.121 2.121 0 0 1 21.5 5.5L12 15L8 16L9 12L18.5 2.5Z"/>`,
  sTrash: `<path${W} d="M3 6H5H21"/><path${W} d="M8 6V4A2 2 0 0 1 10 2H14A2 2 0 0 1 16 4V6M19 6V20A2 2 0 0 1 17 22H7A2 2 0 0 1 5 20V6H19Z"/><path${W} d="M10 11V17M14 11V17"/>`,
  sShare: `<circle${W} cx="18" cy="5" r="3"/><circle${W} cx="6" cy="12" r="3"/><circle${W} cx="18" cy="19" r="3"/><path${W} d="M8.6 13.5L15.4 17.5M15.4 6.5L8.6 10.5"/>`,
  sDuplicate: `<path${W} d="M15 12V18M12 15H18"/><rect${W} x="8" y="8" width="14" height="14" rx="1.56"/><path${W} d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>`,
  sMoveTo: `<path${W} stroke-dasharray="1.5 3" d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/><rect${W} x="8" y="8" width="14" height="14" rx="1.56"/><path${W} d="M11.5 15h6.5M15.5 12l3 3-3 3"/>`,
  sCopy: `<rect${W} x="8" y="8" width="14" height="14" rx="1.56"/><path${W} d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>`,
  sMenu: `<path${W} d="M4 7H20M4 12H20M4 17H20"/>`,
  sGrip: `<circle${F} cx="9" cy="5" r="1.5"/><circle${F} cx="15" cy="5" r="1.5"/><circle${F} cx="9" cy="12" r="1.5"/><circle${F} cx="15" cy="12" r="1.5"/><circle${F} cx="9" cy="19" r="1.5"/><circle${F} cx="15" cy="19" r="1.5"/>`,
  sUsers: `<circle${W} cx="9" cy="8" r="3.5"/><path${W} d="M2 20A7 7 0 0 1 16 20M17 11A3 3 0 1 0 15 6M22 19A5 5 0 0 0 17 14"/>`,
  // Survey's homeTab is drawn on a 192 grid at stroke 12 (= 1.5 on 24); here scaled to the 24 grid.
  sHomeTab: `<path${W} stroke-miterlimit="5" d="M5.217 20.017v-7.4H2.75L12 3.983l9.25 8.634h-2.467v7.4H13.85v-5.55h-3.7v5.55z"/>`,
  sPaste: `<rect${W} x="8" y="2" width="8" height="4" rx="0.44"/><path${W} d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>`,
  sLock: `<rect${W} x="4" y="11" width="16" height="10" rx="1.11"/><path${W} d="M8 11V7A4 4 0 0 1 16 7V11"/>`,
  sLockOpen: `<rect${W} x="4" y="11" width="16" height="10" rx="1.11"/><path${W} d="M8 11V7A4 4 0 0 1 15.75 5.6"/>`,
  sOffline: `<path${W} d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"/><path${W} d="M12 8v8"/><path${W} d="M8.5 12.5 12 16l3.5-3.5"/>`,
  sRestore: `<g transform="matrix(1 0 0 -1 0.5 22.5)"><path${W} d="M9 14H14C17.3137 14 20 11.3137 20 8C20 4.68629 17.3137 2 14 2H9"/><path${W} d="M9 14V19L3 14L9 9V14Z" fill="currentColor"/></g>`,
  sLink: `<path${W} d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path${W} d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>`,
};

const SYMBOLS: Readonly<Record<IconName, string>> = {
  plot: `<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 15h9V3"/>`,
  // The suite's one Annotations glyph (SUITE-RULES, "One icon for one thing"):
  // a list led by a circle, a square and a triangle, as Survey and Walkthru draw it.
  annotations: `<circle cx="5.5" cy="5.75" r="2.25"/><rect x="3.25" y="9.75" width="4.5" height="4.5" rx="0.5"/><path d="M5.5 16.5 7.9 20.75H3.1Z"/><path d="M11 6h9.5M11 12h9.5M11 18.5h9.5"/>`,
  // The left rail's foot: Survey's ToolbarsGlyph (ToolbarsMenu.jsx), a window with its top bar.
  toolbars: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h4"/>`,
  // Survey's history (src/Icons.jsx), then Lucide's list.
  history: `<path d="M3.0156 10H7M3.0156 10V6M3.0156 10L6.34315 6.34315C9.46734 3.21895 14.5327 3.21895 17.6569 6.34315C20.781 9.46734 20.781 14.5327 17.6569 17.6569C14.5327 20.781 9.46734 20.781 6.34315 17.6569C5.55928 16.873 4.97209 15.9669 4.58158 15M12 9V13L15 14.5"/>`,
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
  // Survey's Duplicate (Lucide copy-plus): Copy with a plus, so the two never share an icon.
  duplicate: `<path d="M15 12v6M12 15h6"/><rect x="8" y="8" width="14" height="14" rx="1.56"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>`,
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
  // Survey's Pen and Highlighter glyphs: one icon for one tool in all three apps (#742).
  pen: `<g transform="translate(12 12) scale(0.93) translate(-11.9 -12.2)"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></g>`,
  freehand: `<path d="M3 17c3-8 6 4 9-2s4 3 9-4"/>`,
  highlighter: `<g transform="scale(.1875)" stroke-width="8"><path d="M93 16.8Q94.8 16.8 96.6 18.6L112.5 34.5Q116.2 38.2 112.8 42.3L63.3 102.1Q60.3 105.7 55.9 103L52 100.6Q46 96.9 37 103L31 110Q30 110 29.2 109.7L15.5 102.8L27 92Q34 85 29.2 77.2L27.1 73.9Q24.5 69.2 29 65.4L90.1 17.7Q91.6 16.7 93 16.8Z"/><path d="M40.7 55.5 70.4 90.1"/><path d="M27 92 37 103"/></g>`,
  // Lucide hand, Survey's Pan tool.
  hand: `<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>`,
  textBox: `<path d="M9 9H15"/><path d="M12 15V9"/><circle cx="4" cy="4" r="2"/><circle cx="4" cy="20" r="2"/><circle cx="20" cy="4" r="2"/><circle cx="20" cy="20" r="2"/><path d="M6 20H18"/><path d="M18 4H6"/><path d="M20 18V6"/><path d="M4 6V18"/>`,
  calloutBox: `<rect x="6.75" y="2.95" width="14.5" height="11" rx="1.22"/><path d="M11.9375 6.3875H16.0625"/><path d="M14 6.3875V10.5125"/><path d="M9.6 13.95 2.95 21.05"/><path d="M7.95 20.89 2.95 21.05 2.79 16.05"/>`,
  hyperlink: `<path d="M8 12H16"/><path d="M9 8H6C3.79 8 2 9.79 2 12C2 14.21 3.79 16 6 16H9"/><path d="M15 8H18C20.21 8 22 9.79 22 12C22 14.21 20.21 16 18 16H15"/>`,
  pageScale: `<path d="m12.99 6.74 1.93 3.44"/><path d="M19.136 12a10 10 0 0 1-14.271 0"/><path d="m21 21-2.16-3.84"/><path d="m3 21 8.02-14.26"/><path d="M12 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"/>`,
  tapeMeasure: `<path d="M5 9.97873C5 11.095 6.79086 12 9 12V9.97873C9 8.98454 9 8.48745 8.60252 8.18419C8.20504 7.88092 7.811 7.99435 7.02292 8.22121C5.81469 8.56902 5 9.2258 5 9.97873Z"/><path d="M16 8.5C16 10.433 12.866 12 9 12C5.13401 12 2 10.433 2 8.5C2 6.567 5.13401 5 9 5C12.866 5 16 6.567 16 8.5Z"/><path d="M2 9V15.6667C2 17.5076 5.13401 19 9 19H20C20.9428 19 21.4142 19 21.7071 18.7071C22 18.4142 22 17.9428 22 17V14C22 13.0572 22 12.5858 21.7071 12.2929C21.4142 12 20.9428 12 20 12H9"/><path d="M18 19V17M14 19V17M10 19V17M6 18.5V16.5"/>`,
  measureLength: `<path d="M2 8V4"/><path d="M22 6H2"/><path d="M22 8V4"/><path d="M6 15v-3"/><path d="M10 15v-3"/><path d="M14 15v-3"/><path d="M18 15v-3"/><path d="M4 12h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2Z"/>`,
  measureArea: `<path d="M4 4H20V20H4Z"/><path d="M8 16L16 8M8 12L12 8M12 16L16 12"/>`,
  measurePerimeter: `<path d="M12 3.5L20 9V18.5H4V9Z"/><g fill="currentColor" stroke="none"><circle cx="12" cy="3.5" r="1.5"/><circle cx="20" cy="18.5" r="1.5"/><circle cx="4" cy="18.5" r="1.5"/></g>`,
  measureAngle: `<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M3 11a10 10 0 0 1 10 10"/>`,
  curveSwitch: `<path d="M6.2 15.4C9 6.5 15 17.5 17.8 8.6"/><circle cx="5" cy="17.5" r="2"/><circle cx="19" cy="6.5" r="2"/>`,
  italic: `<path d="M19 4h-9"/><path d="M14 20H5"/><path d="M15 4 9 20"/>`,
  underline: `<path d="M6 4v6a6 6 0 0 0 12 0V4"/><path d="M4 20h16"/>`,
  strike: `<path d="M16 4H9a3 3 0 0 0-2.83 4"/><path d="M14 12a4 4 0 0 1 0 8H6"/><path d="M4 12h16"/>`,
  text: `<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>`,
  callout: `<path d="M4 4h16v11H11l-5 5v-5H4z"/>`,
  dimension: `<path d="M4 4v6"/><path d="M20 4v6"/><path d="M4 7h16"/><path d="m7 5-3 2 3 2"/><path d="m17 5 3 2-3 2"/><rect x="4" y="14" width="16" height="6" rx="1"/>`,
  measure: `<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>`,
  image: `<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.6-4.6L5 21"/>`,
  block: `<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>`,
  notes: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h5"/><path d="M16 13H8"/><path d="M16 17H8"/>`,
  marker: `<path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>`,
  view: `<rect x="3" y="4" width="18" height="16" rx="1"/><rect x="6" y="7" width="9" height="7"/>`,
  // Survey's eraser (src/Icons.jsx): a block on its corner with the sleeve line across it.
  eraser: `<g transform="rotate(225 12 12)"><rect x="7" y="4" width="10" height="16" rx="1.11"/><path d="M7 10h10"/></g>`,
  // Survey's two erasers: the whole stroke, and the same stroke broken up.
  eraserFull: `<path d="M3 15C6 8 9 7 12 12C15 17 18 16 21 9"/>`,
  eraserPartial: `<path d="M3 15C6 8 9 7 12 12C15 17 18 16 21 9" stroke-dasharray="2 3"/>`,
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
  // Survey's three (Icons.jsx).
  textLeft: `<path d="M4 6H20M4 12H14M4 18H18"/>`,
  textCenter: `<path d="M4 6H20M7 12H17M5 18H19"/>`,
  textRight: `<path d="M4 6H20M10 12H20M6 18H20"/>`,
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
  /** Lucide command: the box that runs an action by its name. The glass is the plan's words (Search text). */
  command: `<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>`,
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
  // Survey's Stamp and Note glyphs (Icons.jsx).
  stamp: `<path d="M10 11V8.5a2 2 0 1 1 4 0V11"/><rect x="4.75" y="11" width="14.5" height="4.5" rx="0.5"/><path d="M5.5 19H18.5"/>`,
  stickyNote: `<path d="M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z"/><path d="M15 3v5a1 1 0 0 0 1 1h5"/>`,
  // Survey's page menu glyphs (Icons.jsx), for the same rows here (KAL-1001).
  rotateCcw: `<path d="M4 12A8 8 0 1 0 6.4 6.3"/><path d="M3 3V8H8"/>`,
  rotateCw: `<path d="M20 12A8 8 0 1 1 17.6 6.3"/><path d="M21 3V8H16"/>`,
  // Lucide link, for the Hyperlink tool and Settings' Connected services (KAL-917).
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
  ...MENU_SYMBOLS,
  ...SELECT_SYMBOLS,
  ...SURVEY_SYMBOLS,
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
