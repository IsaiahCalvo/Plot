export {
  applyAction,
  createProject,
  drawingScaleOf,
  emptySections,
  nextSheetId,
  parsePlot,
  parsePlotValue,
  PLOT_EXTENSION,
  PLOT_KIND,
  PLOT_VERSION,
  SECTION_LETTERS,
  SECTION_TITLES,
  sectionLettersOf,
  serializePlot,
  sheetToOpen,
  type PlotAction,
  type PlotDocument,
  type Project,
  type Section,
  type SectionLetter,
  type Sheet,
  type SheetKind,
  type TitleBlock,
  type TitleBlockEdit,
  type Underlay,
  type UnderlayKind,
  type UnderlayPageScale,
  type Viewport,
  type Block,
  type Category,
  type Device,
  type DeviceDeleteMode,
  type Stencil,
  type Marker,
  type Note,
  type NotesFrame,
  type PlotSelection,
  type Layer,
  type SheetLayerState,
  type Group,
  type PickItem,
  type Shape,
  type StrokeStyle,
  type Arrowheads,
  type CircleConstruction,
  type ArcConstruction,
  type DrawPoint,
  PlotDocumentError,
  ScheduleClashError,
  PatchingClashError,
  type OpenScheduleKind,
  type ScheduleClash,
  type ScheduleClashResolution,
  type ScheduleCopies,
  type ScheduleExcelRow,
  type ScheduleField,
  type ScheduleKind,
  type ScheduleRowView,
  type PatchingClash,
  type PatchingClashResolution,
  type PatchingExcelRow,
  type PatchingField,
  type PatchingRowView,
  type PatchingTableStyle,
  type PrintScope,
  IssueError,
  projectSymbolSizeIn,
  projectTagPt,
} from "./model.ts";

export {
  defaultStencil,
  dropSizeInches,
  findBlock,
  formatDeviceName,
  isIpBlock,
  isIpDevice,
  planLabelOf,
  placedDevicesOnSheet,
  unplacedDevices,
  UNSCALED_DROP_IN,
  DEFAULT_SYMBOL_SIZE_IN,
  DEFAULT_TAG_PT,
  MIN_TAG_PT,
  isAnnotativeBlock,
} from "./device.ts";

export {
  DEFAULT_NOTES_FRAME,
  NOTES_HEADING,
  emptySelection,
  highlightedMarkerIds,
  highlightedNoteId,
  markerNumber,
  markersOfNote,
  nextNoteNumber,
} from "./notes.ts";

export {
  defaultLayers,
  isLayerHidden,
  isLayerLocked,
  layerIdForCategory,
  LAYER_CAMERAS,
  LAYER_MARKERS,
  LAYER_NOTES,
  LAYER_SHAPES,
  LAYER_UNDERLAY,
} from "./layers.ts";

export {
  selectedDeviceIds,
  selectionItems,
  selectionOfItems,
  selectionSheetId,
} from "./select.ts";

export {
  TEST_SHAPE_IN,
  DEFAULT_WEIGHT_IN,
  DEFAULT_ARROW_IN,
  deviceBox,
  shapeBox,
  defaultStroke,
  calloutAnchor,
} from "./shapes.ts";

export { fitCubics, flattenCubics, ERASE_RADIUS_IN, MIN_INK_IN } from "./ink.ts";
export { erasedWhole } from "./draw.ts";
export { cloudOutline, MIN_CLOUD_IN } from "./cloud.ts";
export { DEFAULT_TEXT_WIDTH_IN, DEFAULT_TEXT_HEIGHT_IN } from "./draw.ts";

export {
  constrainSegmentTo15,
  snapStraight,
  setShiftStepDeg,
  SHIFT_STEP_CHOICES,
  SHIFT_STEP_DEG,
  shiftStepDeg,
  STRAIGHT_SNAP_PX,
  SNAP_APERTURE_PX,
} from "./geom.ts";

export { snapPoint, apertureInches, SNAP_KINDS, type SnapHit, type SnapKind } from "./snap.ts";

export {
  allSheets,
  authoredSheets,
  AUTHORED_SHEET_KINDS,
  drawingScaleLabel,
  titleBlockScaleLabel,
  drawingSizeLabel,
  EXCLUDED_SHEET_KINDS,
  findSheet,
  formatSheetInSet,
  sheetInSet,
  setSheets,
  isInSet,
  DRAFT_SHEET_IN_SET,
  TITLE_BLOCK_TEXT_FIELDS,
  TITLE_STRIP_DEPTH_IN,
  viewportBoxInches,
  type TitleBlockTextField,
} from "./sheet.ts";

export {
  classifyUnderlay,
  decodeUnderlayBytes,
  encodeUnderlayBytes,
  fitUnderlayInViewport,
  UNDERLAY_PDF_ANNOTATION_MODE,
  type PlaceUnderlayInput,
  type ScaleUv,
  type UnderlayPlacement,
  type UnderlaySource,
} from "./underlay.ts";

export {
  applyCalibrationToUnderlay,
  formatDrawingScale,
  parseWorldInches,
  resolveScalePages,
  type CalibrateDrawingScaleInput,
  type ScaleApplyScope,
  type ScalePoint,
} from "./scale.ts";

export {
  ARCH_D_PAPER,
  EDC_ARCH_D_TEMPLATE,
  EDC_ARCH_D_TEMPLATE_ID,
  EDC_COMPANY,
  type Template,
} from "./template.ts";

export { issuePlot, listPlotsInJobFolder, openPlot, plotExists, preparePlotForSave, saveNewPlot, savePlot } from "./files.ts";

export {
  devicesOnSchedule,
  parseScheduleTsv,
  parseScheduleXlsx,
  scheduleRowsOf,
  scheduleTitle,
  serializeScheduleTsv,
  serializeScheduleXlsx,
  SCHEDULE_HEADERS,
  SCHEDULE_KINDS,
  OPEN_SCHEDULE_KINDS,
} from "./schedule.ts";

export {
  applyPatchingExcelOn,
  buildPatchingScheduleOn,
  ipDevicesOf,
  isPatchingSheet,
  parsePatchingTsv,
  parsePatchingXlsx,
  patchingRowsOf,
  patchingSheetSizes,
  patchingLayoutFor,
  patchingXlsxPathFor,
  rowsOnPatchingSheet,
  serializePatchingTsv,
  serializePatchingXlsx,
  tightenPatchingTableStyle,
  DEFAULT_PATCHING_TABLE_STYLE,
  PATCHING_HEADERS,
  PATCHING_DEFAULT_ROWS,
  PATCHING_TABLE_STYLE_FLOOR,
  PATCHING_TITLE,
} from "./patching.ts";

export {
  inspectIssuePdf,
  issuedSheets,
  issueFileName,
  parsePrintScope,
  renderIssuePdf,
  sheetsForIssue,
  validateIssueSet,
} from "./print.ts";

export { ARCH_D_HEIGHT_IN, ARCH_D_WIDTH_IN, ARCH_D_WIDTH_PT, ARCH_D_HEIGHT_PT } from "./pdf-write.ts";

export { PLOT_NAME_MAX, validatePlotName } from "./names.ts";

export {
  assertSafeRelativeName,
  INTENDED_JOBS_ROOT,
  plotFileName,
  resolveJobsRoot,
  resolveUnderRoot,
  sanitizeFileName,
} from "./jobs-root.ts";
