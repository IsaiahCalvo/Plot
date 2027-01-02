/**
 * Every icon Plot shares with Survey and Walkthru (KAL-1023). Each one comes from Survey's own file,
 * copied by scripts/sync-survey-feel.mjs, so the three apps can't drift. Never type a path for one of
 * these here: change it in Survey's src/Icons.jsx, run Survey's scripts/build-suite-icons.mjs, copy.
 * Plot's own icons (walls, trims, title blocks and the like) stay in icons.ts, menu-icons.ts and icons-edit.ts.
 */
import {
  iconAccount, iconAlignCenter, iconAlignLeft, iconAlignRight, iconAnnotations, iconArrow, iconAvailableOffline,
  iconBell, iconBrush, iconCallout, iconCheck, iconChevronDown, iconChevronLeft, iconChevronRight,
  iconChevronUp, iconClock, iconClose, iconCloud, iconCompany, iconCopy, iconCreditCard,
  iconDocument, iconDownload, iconDuplicate, iconEdit, iconEditListDone,
  iconEllipse, iconEraser, iconEraserModeFull, iconEraserModePartial, iconExpandMenu, iconFileDown,
  iconFilter, iconFlipHorizontal, iconFlipVertical, iconFolder,
  iconFormatBold, iconFormatHyperlink, iconFormatItalic, iconFormatStrikethrough, iconFormatUnderline, iconGrip, iconGroup, iconHelp,
  iconHighlighter, iconHistory, iconHome, iconHomeTab, iconHyperlink, iconImage,
  iconInfoCircle, iconKeyboard, iconLassoSelect, iconLayers, iconLibrary, iconLine,
  iconListChecks, iconListRows, iconLock, iconLockOpen, iconLogin, iconMeasureAngle,
  iconMeasureArea, iconMeasureLength, iconMeasurePerimeter, iconMeasureScale, iconMenu, iconMinus,
  iconMonitorDown, iconMore, iconMoreHorizontal, iconMoveTo, iconCopyTo, iconPackage, iconPages,
  iconPaintBucket, iconPan, iconPanelRight, iconPasskey, iconPaste, iconPen, iconPlug, iconPlus,
  iconPolygon, iconPolyline, iconPolylineCurve, iconPrinter, iconPushPin,
  iconRect, iconRedo, iconRotateCcw, iconRotateCw, iconScissors, iconSearch,
  iconSelectCursor, iconSelectGroup, iconSettings, iconShapeCloud, iconShare, iconShieldCheck,
  iconSignout, iconStamp, iconStickyNote, iconSync, iconTag, iconTapeMeasure, iconTemplate,
  iconText, iconTextBox, iconTextHighlightTool, iconTextSelect, iconTextSquiggleTool, iconTextStrikeTool,
  iconTextUnderlineTool, iconTrash, iconUndo, iconUngroup, iconUpload, iconUsers,
  iconWarningTriangle,
  type SuiteIcon,
} from "../vendor/survey-feel/suiteIcons.js";
import {
  logoCad, logoCsv, logoExcel, logoGoogle, logoGoogleDrive, logoGoogleSheets, logoKalVoe, logoMicrosoft, logoOneDrive,
  logoPdf, logoPowerPoint, logoSharePoint, logoSurvey, logoVisio, logoWalkthru, type BrandLogoPicture,
} from "../vendor/survey-feel/brandLogos.js";

/** Plot's name for an icon, and Survey's drawing of it. The `s…` names are Home's. */
export const SUITE_ICONS = {
  undo: iconUndo, redo: iconRedo, select: iconSelectGroup, hand: iconPan,
  line: iconLine, arrow: iconArrow, polyline: iconPolyline, square: iconRect,
  circle: iconEllipse, polygon: iconPolygon, cloud: iconShapeCloud, pen: iconPen,
  highlighter: iconHighlighter, image: iconImage, eraser: iconEraser, eraserFull: iconEraserModeFull,
  eraserPartial: iconEraserModePartial, text: iconText, textBox: iconTextBox, calloutBox: iconCallout,
  hyperlink: iconHyperlink, stamp: iconStamp, stickyNote: iconStickyNote, curveSwitch: iconPolylineCurve,
  pageScale: iconMeasureScale, tapeMeasure: iconTapeMeasure, measureLength: iconMeasureLength, measureArea: iconMeasureArea,
  measurePerimeter: iconMeasurePerimeter, measureAngle: iconMeasureAngle, textLeft: iconAlignLeft, textCenter: iconAccount, iconAlignCenter,
  textRight: iconAlignRight, bold: iconFormatBold, italic: iconFormatItalic, underline: iconFormatUnderline,
  strike: iconFormatStrikethrough, layers: iconLayers, search: iconSearch, lock: iconLock,
  unlock: iconLockOpen, print: iconPrinter, trash: iconTrash, folder: iconFolder,
  home: iconHome, menu: iconMenu, x: iconClose, check: iconCheck,
  keyboard: iconKeyboard, info: iconInfoCircle, history: iconHistory, annotations: iconAnnotations,
  share: iconShare, settings: iconSettings, users: iconUsers, warn: iconWarningTriangle,
  pin: iconPushPin, list: iconListRows, plus: iconPlus, minus: iconMinus,
  chev: iconChevronDown, chevRight: iconChevronRight, chevLeft: iconChevronLeft, caret: iconChevronUp,
  grip: iconGrip, more: iconMoreHorizontal, copy: iconCopy, duplicate: iconDuplicate,
  group: iconGroup, ungroup: iconUngroup, rotateCcw: iconRotateCcw, rotateCw: iconRotateCw,
  expandMenu: iconExpandMenu, panelRight: iconPanelRight, clipboard: iconTemplate, clock: iconClock,
  file: iconDocument, logIn: iconLogin, logOut: iconSignout, tag: iconTag,
  download: iconDownload, pages: iconPages, filter: iconFilter, listChecks: iconListChecks,
  listChecksDone: iconEditListDone, fileDown: iconFileDown,
  package: iconPackage, paste: iconPaste, cut: iconScissors, flipH: iconFlipHorizontal,
  flipV: iconFlipVertical, copyFormat: iconBrush, pasteFormat: iconPaintBucket, editSubject: iconEdit,
  boxSelect: iconSelectCursor, lassoSelect: iconLassoSelect, textSelect: iconTextSelect, textHighlight: iconTextHighlightTool,
  textUnderline: iconTextUnderlineTool, textSquiggle: iconTextSquiggleTool, textStrike: iconTextStrikeTool, sDoc: iconDocument,
  sFolder: iconFolder, sTemplate: iconTemplate, sClock: iconClock, sChevRight: iconChevronRight,
  sChevDown: iconChevronDown, sTag: iconTag, sSearch: iconSearch, sDownload: iconDownload,
  sUpload: iconUpload, sPlus: iconPlus, sFilter: iconFilter, sListChecks: iconListChecks,
  sListDone: iconEditListDone, sListView: iconListRows, sPages: iconPages, sCheck: iconCheck,
  sMore: iconMore, sClose: iconClose, sSettings: iconSettings, sCloud: iconCloud,
  sMonitorDown: iconMonitorDown, sKeyboard: iconKeyboard, sInfo: iconInfoCircle, sSignout: iconSignout,
  sEdit: iconEdit, sTrash: iconTrash, sShare: iconShare, sDuplicate: iconDuplicate,
  sMoveTo: iconMoveTo, sCopyTo: iconCopyTo, sCopy: iconCopy, sMenu: iconMenu, sGrip: iconGrip,
  sUsers: iconUsers, sHomeTab: iconHomeTab, sPaste: iconPaste, sLock: iconLock,
  sLockOpen: iconLockOpen, sOffline: iconAvailableOffline, sLibrary: iconLibrary, sImage: iconImage,
  passkey: iconPasskey, shieldCheck: iconShieldCheck, formatHyperlink: iconFormatHyperlink, sync: iconSync,
  account: iconAccount, bell: iconBell, company: iconCompany, creditCard: iconCreditCard, help: iconHelp, plug: iconPlug,
} as const satisfies Readonly<Record<string, SuiteIcon>>;

export type SuiteIconName = keyof typeof SUITE_ICONS;

/**
 * The logos (KAL-1072): Kal Voe, the three suite apps, other makers, and kinds of file. Each one comes from Survey's
 * src/utils/brandLogos.js, made by its scripts/build-brand-logos.mjs from each owner's own file. An app is
 * always drawn by its own mark, and a kind of file by one picture, in all three apps. Never recolour one.
 */
export const SUITE_LOGOS = {
  kalVoe: logoKalVoe, surveyApp: logoSurvey, walkthruApp: logoWalkthru, filePdf: logoPdf, fileCad: logoCad, fileCsv: logoCsv,
  excel: logoExcel, powerPoint: logoPowerPoint, visio: logoVisio, oneDrive: logoOneDrive, sharePoint: logoSharePoint,
  googleDrive: logoGoogleDrive, googleSheets: logoGoogleSheets, google: logoGoogle, microsoft: logoMicrosoft,
} as const satisfies Readonly<Record<string, SuiteIcon | BrandLogoPicture>>;

export type SuiteLogoName = keyof typeof SUITE_LOGOS;
