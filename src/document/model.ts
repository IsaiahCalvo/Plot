import { parseActivity, type ActivityEvent } from "./activity.ts";
import { newKeysInStep } from "./sheet-keys.ts";
import { fieldRemovedDevice, goneForField, parseFieldGone, parseFieldRemoved } from "./field-removed.ts";
import { ALLOWANCE_KEYS, ALLOWANCE_LIMITS, checkAllowance, parseCableAllowances, withAllowance, type CableAllowanceKey, type CableAllowances } from "./cable-allowances.ts";
import { watchFields, withKeptFields, type KeptFields } from "./kept-fields.ts";
import { lineUpField, type PlanLineUp } from "./plan-line-up.ts";
import { parseLayersOff, withLayersOff } from "./plan-layers.ts";
import { titlesFollowSystems } from "./systems-words.ts";
import { changedCodes, sectionsWithTypicalRefs } from "./typical-numbers.ts";
import { symbolStyleOf, type BlockSymbolStyles } from "./plan-symbols.ts";
import { isDeviceStatus, type DeviceStatus } from "./device-status.ts";
import { withDeviceStatus } from "./device-status-apply.ts";
import { readerDoorParts } from "./door-parts.ts";
import { applyLinkAction, isLinkAction, LinkError, linksStep, parseLinkLists, type CableRun, type Closet, type Equipment, type FloorRule, type LinkAction } from "./links/index.ts";
import { moveDevicesToSheetOn } from "./move-to-sheet.ts";
import { floorAreasField, hasFloorAreas, settleFloorAreas, sheetAtSpot, type FloorArea } from "./floor-areas.ts";
import { applyEditVerb, type EditVerb } from "./edit-verbs.ts";
import { devicesPutBack } from "./edit-arrange.ts";
import { withLinksBack } from "./cut-links.ts";
import { parseUnderlayDisplay, withUnderlayDisplay, type UnderlayDisplay } from "./underlay-display.ts";
import { parseUnderlayClip, shownPlacement, withUnderlayClip, type UnderlayClip } from "./underlay-clip.ts";
import { sameUnderlaySize } from "./underlay-carry.ts";
import { parseUnderlayTrace, withShapeFill, withUnderlayTrace, type UnderlayTracePatch } from "./trace.ts";
import type { PolylineFill } from "./shapes.ts";
import type { FillStyle } from "./fill-style.ts";
import { isWords } from "./cloud-border.ts";
import { withNewShapesBorder, withNewShapesFill, withShapeStyle, type ShapeStyleEdit } from "./fill-style-actions.ts";
import { drawHatchOn, followBoundHatches } from "./hatch-fill.ts";

import { withTextBackground, type TextBackground } from "./text-background.ts";
import { withTextSize } from "./text-size.ts";
import { validatePlotName } from "./names.ts";
import { applyDimensionAction, type DimensionAction } from "./dimension-actions.ts";
import { applyLayerAction, type LayerAction } from "./layer-actions.ts";
import { syncByLayer } from "./layer-style.ts";
import { parseLayerIsolation } from "./layer-isolate.ts";
import { parseLayerSets, type LayerSet } from "./layer-sets.ts";
import { applyPathwayAction, carryPathwaysOn, deletePathwayOn, type PathwayAction } from "./pathway-actions.ts";
import { applyCurveAction, type CurveAction } from "./curve-actions.ts";
import { defaultLicenseYears, LICENSE_YEARS, licenseYearsOf, savedLicenseYears, type LicenseYears } from "./set-schedules/license-years.ts";
import { CABLE_ROUNDINGS, followMovedDevices, pathwaysField, prunePathwayLinks, type CableRounding } from "./pathways.ts";
import { withHomeRunCloset } from "./home-run-closet.ts";
import { followMovedClosetTags } from "./closet-tag-runs.ts";
import { applyEnlargedPlanAction, newViewSize, type EnlargedPlanAction } from "./enlarged-plan-actions.ts";
import { modelViewSpot } from "./view-spot.ts";
import { fitIntoFrame, scaleWordsFor11x17, slideSheet } from "./old-frame.ts";
import { enlargedPlansField } from "./enlarged-plans.ts";
import { devicesOntoSeries, renumberDevicesOn, sheetFloorsOf, stencilAcross, type RenumberAction } from "./renumber.ts";
import { applySheetAction, lowestFreeSheetId, nextFreeSheetId, type SheetAction } from "./sheet-actions.ts";
import { applyManageSheetAction, placeUnplacedDeviceOn, type ManageAction } from "./manage-actions.ts";
import { SYSTEM_DIAGRAM_SECTION, SYSTEM_DIAGRAM_TITLE, withSystemDiagram } from "./system-diagram.ts";
import { isRiserSystem, systemRiserOf, withSystemRiser } from "./systems/risers.ts";
import { carryUnderlayScale, inOldBox } from "./underlay-carry.ts";
import { relinkDimensions } from "./dimension-links.ts";
import { reglueLines } from "./line-glue.ts";
import { movePlanContents, planCanMove, scalePlanContents } from "./move-plan.ts";
import { turnPlanContents, turnRefit } from "./turn-plan.ts";
import { levelPlanContents, type BakedPlan } from "./level-plan.ts";
import { withTextLook, type TextLook } from "./text-look.ts";
import type { CalloutHead } from "./callout-head.ts";
import { autoRoomsFor, type AutoRooms } from "./auto-location.ts";
import {
  drawingScaleLabel,
  emptyTitleBlock,
  titleSourceSheet,
  withSetWideTitle,
  isSetWideField,
  isSiteField,
  emptyViewport,
  findSheet,
  isSheetKind,
  DEFAULT_COMPANY_NAME,
  sheetTemplateOf,
  viewportBoxInches,
  allSheets,
  type Sheet,
  type SheetKind,
  type TitleBlock,
  type TitleBlockEdit,
  type Viewport,
  type RevisionRow,
  drawingNumber,
  isAuthoredSheetKind,
  holdsDevices,
  notAFloorPlanMessage,
  FURNITURE_CORNERS,
  type FurnitureCorner,
} from "./sheet.ts";
import { ARCH_D_PAPER, EDC_ARCH_D_TEMPLATE, EDC_ARCH_D_TEMPLATE_ID } from "./template.ts";
import {
  applyCalibrationToUnderlay,
  formatDrawingScale,
  modernScaleLabel,
  sameUnderlaySource,
  scaleOfLabel,
  type CalibrateDrawingScaleInput,
  snapPivot,
  withPageScales,
} from "./scale.ts";
import {
  buildUnderlay,
  classifyUnderlay,
  nudgeUnderlayPlacement,
  planLevelledOf,
  planTurnedOf,
  type PlaceUnderlayInput,
  type Underlay,
  type UnderlayPageScale,
  type UnderlayPlacement,
  type UnderlaySource,
} from "./underlay.ts";
import { normalizeClean, type ScanClean } from "./scan-clean.ts";
import {
  createUnplacedDeviceOn,
  deleteDeviceOn,
  dropDevicesOn,
  moveDevicesOn,
  emptyDeviceCatalog,
  isDeviceDeleteMode,
  parseDeviceCatalog,
  requireBuildingFloor,
  retagDevicesOnSheetFloor,
  DEFAULT_SYMBOL_SIZE_IN,
  OLD_DEFAULT_SYMBOL_SIZE_IN,
  DEFAULT_TAG_PT,
  requireSymbolSize,
  requireTagSize,
  savedTagSize,
  MIN_TAG_PT,
  withProjectSymbolSize,
  withTagCounters,
  withTagBuildings,
  sheetBuildingsOf,
  type Device,
  type FieldEvidence,
  type JobAttachment,
  deviceSuiteId,
  type DeviceDeleteMode,
  type Stencil,
  type TagCounters,
} from "./device.ts";
import {
  addMarkerOn,
  addNoteItemOn,
  addNotesOn,
  deleteMarkerOn,
  deleteNoteOn,
  editNoteOn,
  emptySelection,
  moveNotesOn,
  pruneSelection,
  requireNoteNumber,
  requireNoteText,
  resizeNotesOn,
  retargetMarkerOn,
  selectMarkerOn,
  selectNoteOn,
  setMarkerPuffOn,
  type Marker,
  type Note,
  type NotesFrame,
  type PlotSelection,
} from "./notes.ts";
import { moveSheetTable, parseSheetTable, placeSheetTable } from "./sheet-table.ts";
import { addSheetView, moveSheetView, parseSheetViews, setSheetViewZoom } from "./sheet-view.ts";
import {
  defaultLayers,
  isLayerHidden,
  isLayerLocked,
  lockLayerOf,
  parseLayers,
  parseSheetLayerStates,
  requireLayer,
  withCategoryLayers,
  setLayerStateOn,
  LAYER_VIEW_CONES,
  type Layer,
  type SheetLayerState,
} from "./layers.ts";
import {
  LAYER_MARKERS,
  LAYER_NOTES,
  LAYER_UNDERLAY,
} from "./layers.ts";
import {
  assertUnlocked,
  expandGroups,
  groupSelectionOn,
  type FieldMarkGroup,
  withFieldGroups,
  hitAt,
  parseGroups,
  parsePickItems,
  pickByCrossing,
  pickByLasso,
  pickByWindow,
  pruneGroups,
  selectedDeviceIds,
  selectionItems,
  selectionOfItems,
  selectionSheetId,
  ungroupSelectionOn,
  type Group,
  type PickItem,
  type Point,
} from "./select.ts";
import {
  arrayShapeOn,
  copyShapeOn,
  deleteShapeOn,
  dropTestShapeOn,
  mirrorShapeOn,
  moveShapesOn,
  parseShapes,
  resizeShapeOn,
  rotateShapeOn,
  parseShapePin,
  withShapePin,
  scaleShapeOn,
  setShapeEndOn,
  type Shape,
} from "./shapes.ts";
import { chamferLinesOn, filletLinesOn } from "./fillet.ts";
import {
  bendShapeOn,
  drawArcOn,
  drawArrowOn,
  drawCalloutOn,
  drawCircleOn,
  drawCloudOn,
  drawFreehandOn,
  drawSplineOn,
  drawLineOn,
  drawPenOn,
  drawPolygonOn,
  drawPolylineOn,
  drawRectangleOn,
  drawPictureOn,
  drawTextOn,
  editShapeTextOn,
  partialEraseOn,
  setShapeStrokeOn,
  setCloudRevisionOn,
  trimShapeOn,
} from "./draw.ts";
import { makeWipeoutsOn } from "./wipeout.ts";
import { heldMarks, LOCKED_WORDS, setMarkFactsOn, withMarkFacts } from "./mark-facts.ts";
import { drawLinkOn, drawNoteOn, drawStampOn, setLinkOn, setNoteOn, type LinkStyle, type MarkLink } from "./placed-marks.ts";
import { placeImportedShapesOn, type PlaceShapesAction } from "./svg-place.ts";
import type { ArcConstruction, Arrowheads, Box, CircleConstruction, ShapeEnd, StrokeStyle } from "./shapes.ts";
import type { Point as DrawPoint } from "./geom.ts";
import { resizeBlockOnSheetOn, resizeDeviceOn, resizeSheetByRatioOn } from "./resize.ts";
import { editShapeVertexOn, type VertexOp } from "./vertex-edit.ts";
import { holdTouched, pullInsideFrame, type HoldMode } from "./frame-keep.ts";
import { drawZoneDividerOn } from "./zone-divide.ts";
import { drawMatchLineOn, setMatchLineTargetOn, withMatchLinePartner } from "./match-line-actions.ts";
import { packRevisions, withRevisionsRead } from "./revisions.ts";
import { currentRevision } from "./cloud-delta.ts";
import { applyWallEdit, drawWallsOn, drawZoneOn, outlineZoneOn, refitZones, stretchJoinedWalls, type WallEdit } from "./wall-actions.ts";
import { editSymbolOn, placeSymbolOn, type SymbolPatch } from "./symbol-actions.ts";
import { apertureInches } from "./snap.ts";
import { countersAfterResequence, parseTagCounters, raiseTagCounters } from "./tag-counters.ts";
import { fitNotesFrame, legacyNotesPlaced, wasAutoHeight } from "./notes-fit.ts";
import { notesFreedOffPlan } from "./notes-off-plan.ts";
import { withGeneralNotes } from "./general-notes.ts";
import { isFloorPlanSheet } from "./plan-furniture.ts";
import { cloneSheetForDuplicate, devicesAfterDuplicate, relinkDuplicatedDevices } from "./duplicate.ts";
import {
  applyScheduleExcelOn,
  editScheduleFieldOn,
  renameDevicesOn,
  scheduleTypeBlock,
  emptyScheduleCopies,
  isOpenScheduleKind,
  isReadOnlyScheduleKind,
  isScheduleKind,
  markScheduleCopiedOn,
  parseScheduleCopies,
  parseScheduleView,
  ScheduleClashError,
  type OpenScheduleKind,
  type ScheduleClashResolution,
  type ScheduleCopies,
  type ScheduleExcelRow,
  type ScheduleField,
  type ScheduleKind,
} from "./schedule.ts";
import {
  applyPatchingExcelOn,
  buildPatchingScheduleOn,
  clampPatchingTableStyle,
  DEFAULT_PATCHING_TABLE_STYLE,
  editPatchingFieldOn,
  isPatchingSheet,
  parsePatchingTableStyle,
  patchingInSet,
  patchingWants,
  PATCHING_KEY_PREFIX,
  PatchingClashError,
  snapshotPatching,
  type PatchingClashResolution,
  type PatchingCopyRow,
  type PatchingExcelRow,
  type PatchingField,
  type PatchingTableStyle,
} from "./patching.ts";
import { IssueError, validateIssueSet, type PrintScope } from "./print.ts";
import { defaultCableTypes, parseCableTypes, type CableType } from "./cable-types.ts";
import type { Typical } from "./typicals.ts";
import { patchDeviceView, type DeviceViewPatch } from "./view-cone.ts";
import type { DeviceRangePatch } from "./range.ts";
import { applyPartSpot, type PartSpotInput } from "./part-spot-apply.ts";
import { aimRadioPair, withDeviceRange } from "./range-actions.ts";
import { isDeviceFieldKey, keptText, normalRotation, parsePin, plotMadeTag, parseTagAt, requireViewportPoint, SYMBOL_AT_MAX_IN, SYMBOL_AT_MIN_IN, type DeviceFieldKey, type DevicePin } from "./device.ts";
import { parseTypicals } from "./typicals-parse.ts";
import { readyBlockDefault } from "./block-defaults.ts";
import { withDroppedStrobeMatched } from "./systems/lens-strobe-typicals.ts";
import { voiceLinksOffSwitches } from "./voice-link.ts";
import { adoptSwitchDevices, autoLandNew, freeRetired, newSwitchName, rehomeLanded } from "./land-all.ts";
import { packOutdoorSwitches } from "./outdoor-switches.ts";
import { tagIsAway } from "./closet-tag-floor.ts";
import { closetSpotsOf, closetsOf, closetTagPoint, equipmentOf, sameBuildingName } from "./links/types.ts";
import { withAmpZoneLines } from "./systems/paging-zones.ts";
import { closetLeaderIds, closetSpotPt, closetSpotSize, closetSpotsInStep, closetSpotText, riserSpotText, drawClosetSpot, holdLeaderTips, withoutShape } from "./closet-spot.ts";
import { renameClosetWords, retargetStockRuns } from "./closet-rename.ts";
import {
  applyTypicalAction,
  isTypicalAction,
  syncAllDeviceLinks,
  TypicalActionError,
  type TagFitPick,
  type TagStyle,
  type TypicalAction,
} from "./typical-actions.ts";
import { withDetailSheets } from "./detail-sheets.ts";
import { withDroppedSpeakerModel } from "./paging-speaker-default.ts";
import { withBellControllerLinks } from "./systems/bell-controller.ts";
import { offsetShapeOn } from "./edit-offset.ts";
import { applyFrontAction, FrontActionError, isFrontAction, type FrontAction } from "./front-actions.ts";
import { parseFrontMatter, parseSetIssues, type FrontMatter, type SetIssue } from "./front-matter.ts";
import { applyClosetSettingAction, isClosetSettingAction, type ClosetSettingAction } from "./wall-fields/actions.ts";
import { closetChoicesFromOld } from "./wall-fields/closet-choices.ts";
import { applyMountingHeightAction, isMountingHeightAction, parseMountingHeights, type MountingHeightAction } from "./mounting-heights-actions.ts";
import { MountingHeightError, type JobHeights } from "./mounting-heights.ts";
import { withWallFieldSheets } from "./wall-fields/sheets.ts";
import { setSuiteFieldsOn, takeCategoryOn, type SuiteFieldsAction, type TakeCategoryAction } from "./suite-fields.ts";
import { type FieldMarkTaken, parseFieldMarksSeen, withFieldMarksSeen, withFieldWordsSeen, withoutFieldMarksSeen } from "./field-mark-memory.ts";
import { parseWalks, withWalk, type WalkRecord } from "./walk-record.ts";
import { applyClosetAction, ClosetError, isClosetAction, prepareClosetLinkAction, riserInStep, type ClosetAction } from "./closet-actions.ts";
import { withOwnerFurnishedDrops } from "./owner-furnish.ts";
import { applyOverrideAction, isOverrideAction, OverrideError, parseOverrides, sameButPlaces, type OverrideAction, type Overrides } from "./overrides.ts";
import { sameButNotesPlaces } from "./notes-place.ts";
import { applyPanelHandAction, isPanelHandAction, PanelHandError, type PanelHandAction } from "./panel-layout/hand-actions.ts";
import { closetNameIn } from "./closets.ts";
import { panelBlock, panelNeeds, placePanelsOn } from "./panel-layout/place-panels.ts";
import { placeAmpsOn } from "./systems/place-amps.ts";
import { isPanelDevice } from "./panel-layout/doors.ts";
import { withoutDanglingPanelNames } from "./panel-layout/dangling.ts";
import { withTagRefsFollowing } from "./tag-refs.ts";
import type { RiserData } from "./closets.ts";
import { parseRiserData } from "./closet-parse.ts";
import { syncContentsAfterReset, syncContentsToSetting, syncSettingToContents } from "./closet-network.ts";
import { backbonePicksInStep } from "./backbone-rule.ts";
import { isRiserSheet, withRiserSheets } from "./riser/riser-sheets.ts";
import { DIAGRAM_RECIPE, withDiagramSheets, withoutDiagramPage } from "./system-page/diagram-sheets.ts";
import { withPhotoSheets } from "./photo-page/photo-sheets.ts";
import { choiceClosetKey } from "./wall-fields/closet-choices.ts";
import { parseWallPhotos, wallPhotoFrom, wallPhotoOf, withWallPhoto, type WallPhoto, type WallPhotoBox, type WallPhotoScale } from "./wall-fields/wall-photo.ts";
import { cleanNote, parsePhotos, photoFrom, photoOf, withPhoto, type DevicePhoto } from "./photo-page/photos.ts";
import { keepHandWork } from "./generated-keep.ts";
import { parseDetachedFrom, parseGenerated } from "./recipes/generated.ts";
import { applyDetach, isDetachAction, type DetachAction } from "./recipes/detach.ts";
import { applyPageStateAction, isPageStateAction, PageStateError, pruneSources, type LockedSources, type PageStateAction } from "./recipes/page-state.ts";
import { numberSections } from "./recipes/reconcile.ts";
import { stampPageKeys } from "./recipes/stamp.ts";
import { markFrontPages } from "./recipes/front-marks.ts";
import { frontOf } from "./front-matter.ts";
import { openSchedules, scheduleAloneOn, scheduleInSetOn, tableViewOn, withBoardPages, withPatchingHost } from "./schedule-actions.ts";
import { boardRideOf, PANEL_SECTION } from "./panel-sheets.ts";
import { applyBomItemAction, BomItemError, isBomItemAction, parseBomItems, type BomItem, type BomItemAction } from "./bom-items.ts";
import { withAlternate } from "./device-alternate.ts";
import { applyDemoItemAction, DemoItemError, isDemoItemAction, parseDemoItems, type DemoItem, type DemoItemAction } from "./demo-items.ts";
import { applyLaborAction, LaborError, parseJobLabor, type JobLabor, type LaborAction } from "./labor/job.ts";
import { isPurgeAction, purgeOn, PurgeError, type PurgeAction } from "./purge.ts";
import { applyCellNoteAction, isCellNoteAction, parseCellNotes, shiftCustomNotes, type CellNote, type CellNoteAction } from "./cell-notes.ts";
import type { TableView, TableViews } from "./schedule-placement.ts";
import { followAnchors } from "./recipes/anchors.ts";
import { isSetScheduleKind, type SetScheduleKind } from "./set-schedules/index.ts";
import { markTableCopiedOn } from "./tables/excel.ts";
import { carriesPatching, isSetScheduleSheet, patchingMarkedKeys, patchingMayRide, patchingRide, settlingPatching, setScheduleRiders, setSchedulesOnSheets, withSetScheduleSheets } from "./set-schedules/sheets.ts";
import { customSheetFields, customTableOf, isCustomKind, customIdOf } from "./tables/custom.ts";
import { applyCustomTableAction, CustomTableError, isCustomTableAction, type CustomTableAction } from "./tables/custom-actions.ts";
import { applyHandGearAction, HandGearError, isHandGearAction, type HandGearAction } from "./hand-gear-actions.ts";
import { handLayoutField } from "./hand-gear.ts";
import { withCustomPages } from "./tables/custom-pages.ts";
import { isBuildingFloor } from "./floor-label.ts";
import { replaceTextOn } from "./text-replace.ts";
import { parseSuiteLink, type SuiteLink } from "./suite-link.ts";

export const PLOT_KIND = "plot.plt" as const;
export const PLOT_VERSION = 1 as const;
export const PLOT_EXTENSION = ".plt" as const;

export type { Sheet, SheetKind, TitleBlock, TitleBlockEdit, Viewport, RevisionRow } from "./sheet.ts";
export type { Underlay, UnderlayKind, UnderlayPageScale, UnderlayPlacement, UnderlaySource, UnderlaySourceUnit } from "./underlay.ts";
export type { CalibrateDrawingScaleInput, ScaleApplyScope, ScalePoint } from "./scale.ts";
export type {
  Block,
  Category,
  Device,
  DeviceDeleteMode,
  DevicePlacement,
  FigureId,
  Series,
  SeriesPiece,
  Stencil,
} from "./device.ts";
export {
  highlightedMarkerIds,
  highlightedNoteId,
  markerNumber,
  NOTES_HEADING,
  type Marker,
  type Note,
  type NotesFrame,
  type PlotSelection,
} from "./notes.ts";
export type { Layer, SheetLayerState } from "./layers.ts";
export type { Group, PickItem, Point } from "./select.ts";
export { selectedDeviceIds, selectionItems, selectionOfItems, selectionSheetId } from "./select.ts";
export type { Shape, StrokeStyle, Arrowheads, Box, ShapeEnd, CircleConstruction, ArcConstruction } from "./shapes.ts";
export type { Point as DrawPoint } from "./geom.ts";
export type {
  OpenScheduleKind,
  ScheduleClash,
  ScheduleClashChoice,
  ScheduleClashResolution,
  ScheduleCopies,
  ScheduleCopyRow,
  ScheduleExcelRow,
  ScheduleField,
  ScheduleKind,
  ScheduleRowView,
} from "./schedule.ts";
export { ScheduleClashError } from "./schedule.ts";
export type {
  PatchingClash,
  PatchingClashChoice,
  PatchingClashResolution,
  PatchingCopyRow,
  PatchingExcelRow,
  PatchingField,
  PatchingRowView,
  PatchingTableStyle,
} from "./patching.ts";
export { PatchingClashError } from "./patching.ts";
export type { PrintScope } from "./print.ts";
export { IssueError } from "./print.ts";

export const SECTION_LETTERS = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "W",
  "X",
  "Y",
  "Z",
] as const;

export type SectionLetter = (typeof SECTION_LETTERS)[number];

export const SECTION_TITLES: { readonly [Letter in SectionLetter]: string } = {
  A: "Cover",
  B: "Floor plans",
  C: "Risers",
  D: "Schedules",
  E: "",
  F: "",
  G: "",
  H: "",
  I: "",
  J: "",
  K: "",
  L: "",
  M: "",
  N: "",
  O: "",
  P: "",
  Q: "",
  R: "",
  S: "",
  T: "",
  U: "",
  V: "",
  W: "",
  X: "",
  Y: "",
  Z: "",
};

export type Section = {
  readonly letter: SectionLetter;
  readonly title: string;
  readonly sheets: readonly Sheet[];
};

export type Project = {
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  /** The Survey Project this job is shared in (KAL-580). Absent: only on this computer. */
  readonly suite?: SuiteLink;
};

export type PlotDocument = {
  readonly kind: typeof PLOT_KIND;
  readonly version: typeof PLOT_VERSION;
  readonly project: Project;
  readonly sections: readonly Section[];
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly deviceDeleteMode: DeviceDeleteMode;
  readonly layers: readonly Layer[];
  /** Saved Layer sets (layer-sets.ts). Absent in a job from before them. */
  readonly layerSets?: readonly LayerSet[];
  readonly groups: readonly Group[];
  readonly selection: PlotSelection;
  readonly duplicateBringDevices: boolean;
  readonly scheduleView: OpenScheduleKind | null;
  readonly scheduleCopies: ScheduleCopies;
  readonly patchingTableStyle: PatchingTableStyle;
  readonly lastOpenSheetId: string | null;
  /** Who changed what (activity.ts), written with each save. No step of its own, and undo never takes a line back. */
  readonly activity?: readonly ActivityEvent[];
  /**
   * The main Viewport's view on each Sheet, as he left it: a zoom and the plan
   * point at the frame's corner. AutoCAD keeps a viewport's view in the
   * drawing, so it comes back when the file opens again; Plot lost it on a
   * reload (Oct 20 complaints walk, 2026-10-21). View state, not a step: it
   * never changes what prints (the printed scale is the Sheet's own).
   */
  readonly viewportViews?: Readonly<Record<string, ViewportView>>;
  /** Paper size of every Device symbol, in inches, on every Sheet (annotative). Missing reads as the default. */
  readonly symbolSizeIn?: number;
  /** 2 once the job is on the 2026-11-09 symbol size (a job saved at the old 0.25 in default takes the new one, once). */
  readonly symbolSizeEdition?: 2;
  /** Device tag type on paper, in points. Missing reads as the default. */
  readonly tagSizePt?: number;
  /**
   * True: the PDF prints Device symbols in black, for a black-and-white
   * architectural plan. Missing: symbols keep their color, since EDC mostly
   * draws on colored Google Earth images (Isaiah, 2026-10-02).
   */
  readonly blackSymbols?: true;
  /**
   * True: Devices draw the Line set (black NCS outlines, filled inside),
   * for black-and-white plans. Missing: EDC's colored Visio symbols, for
   * aerials (Isaiah, 2026-10-02; plan-symbols.ts). The PDF follows it.
   */
  readonly lineSymbols?: true;
  /** Per-Block symbol set, over the job's (Legend symbols panel, Isaiah 2026-10-20). */
  readonly symbolStyles?: BlockSymbolStyles;
  /** The set's one paper size (Isaiah, 2026-10-02): 11x17 for the whole set. Missing: Arch D, the 11x17 page scaled up (2026-10-04). A new Project carries 11x17. */
  readonly printPaper?: "ansiB";
  /** How the Cable Schedule rounds a run to whole feet (pathways.ts). Missing: up to the next foot. */
  readonly cableRounding?: "upTenth" | "nearest";
  /** The job's cable allowances: slack per end, ceiling drop, floor height, waste (cable-allowances.ts). Missing: Plot's defaults. */
  readonly cableAllowances?: CableAllowances;
  /** Whether the access control ties into the fire alarm (fire-alarm-tie.ts). Missing: the doors decide. */
  readonly fireAlarmTieIn?: "yes" | "no";
  /**
   * How the Cable Schedule lists cable the job reuses (Adelphi gap 10: 1,392 existing rows, 44 pages). Missing: a row
   * a cable, as new cable. "device": one row per Device for all its reused cables. "off": none, and one line says so.
   */
  readonly existingCables?: "device" | "off";
  /**
   * The intercom desk station the Bill of Materials buys for a site with Verkada intercoms and no desk station Device
   * (desk-station-default.ts). Missing: on a school job only. "on": on any job. "off": never.
   */
  readonly deskStations?: "on" | "off";
  /** The Verkada license term the Bill of Materials buys, in years (bom-licenses.ts). Missing: EDC's default (license-years.ts). */
  readonly licenseYears?: LicenseYears;
  /** The door licenses' own term (LIC-AC), when it differs from the job's (license-years.ts). Missing: the job's term. */
  readonly doorLicenseYears?: LicenseYears;
  /** The intercom and desk station licenses' own term (LIC-TD, LIC-TX; Paterson gap 3). Missing: the job's term. */
  readonly intercomLicenseYears?: LicenseYears;
  /**
   * The Bill of Materials lists no licenses: the job's estimate carries none (the owner renews his own, or they are
   * sold on another order; Hoboken, Clifton and Manchester Phase 3, 2026-11-12). Absent: licenses are counted and listed.
   */
  readonly licensesOff?: true;
  /**
   * License lines he set by hand, by the part Plot lists: a count (0 drops the line) and the part the estimate
   * buys in its place (the alarm license's tier, LIC-BX-MB for LIC-BX-MA; hub, Clifton access, 2026-11-12).
   */
  readonly licenseEdits?: Readonly<Record<string, { readonly qty?: number; readonly part?: string }>>;
  /**
   * "11x17": saved on the 11x17 layout (2026-10-04). Missing: saved before it,
   * so the job is brought onto it once when it opens (old-frame.ts): its plans
   * slide whole inside the new frame and its typed scales keep their meaning.
   */
  readonly layout?: "11x17";
  /** Highest tag number ever given per Series and floor (tag-counters.ts). Missing is seeded from the Devices. */
  readonly tagCounters?: TagCounters;
  /** The Project's cable codes (A1, L, E2), seeded from the EDC list; the Legend prints them. */
  readonly cableTypes: readonly CableType[];
  /** The job's Typicals, copied from the EDC library or made here. */
  readonly typicals: readonly Typical[];
  /** Plain name tags, the split bubble, or auto: the bubble once any Device has a Typical or Cable. */
  readonly tagStyle?: TagStyle;
  /** The bubble ring he picked for the job; absent or "auto": Plot picks (print-devices.ts `tagFitOf`). */
  readonly tagFit?: TagFitPick;
  /** Closets, the equipment in them, and every cable run with both ends (links/, docs/spec/v2/model-linking.md). Absent in a PLT from before. */
  readonly closets?: readonly Closet[];
  readonly equipment?: readonly Equipment[];
  readonly cableRuns?: readonly CableRun[];
  readonly closetFloorRules?: readonly FloorRule[];
  /** The cover's own facts and his Legend edits (front-matter.ts). Missing reads as the defaults. */
  readonly front?: FrontMatter;
  /** A site photo per Device, printed on the photo pages (photo-page/photos.ts). Missing reads as none. */
  readonly photos?: readonly DevicePhoto[];
  /** A traced photo per existing closet wall, by closet key (wall-fields/wall-photo.ts, KAL-499). Missing reads as none. */
  readonly wallPhotos?: readonly WallPhoto[];
  /** The set's issues, oldest first: the Drawing List's X columns. Missing reads as none. */
  readonly issues?: readonly SetIssue[];
  /** The riser's own data: the main Closet, backbones, hidden systems (closets.ts). The Closets themselves are model-linking's. */
  readonly riser?: RiserData;
  /** The job's own mounting heights by part kind (mounting-heights.ts). Absent: every part on its default. */
  readonly mountingHeights?: JobHeights;
  /** Printed schedules he took off the set ("camera", "cable", "patching"); every other one the job needs prints (slice 12). */
  readonly schedulesOff?: readonly string[];
  /** What each printed schedule prints: columns, order and sort, per job (schedule-placement.ts). */
  readonly tableViews?: TableViews;
  /** Loose items he typed onto the Bill of Materials (bom-items.ts). Absent: none. */
  readonly bomItems?: readonly BomItem[];
  /** Old head-end gear that comes off in a closet with no Block on the plan (demo-items.ts). Absent: none. */
  readonly demoItems?: readonly DemoItem[];
  /** Plot Nightly: the job's labor calculators and its own rates (labor/job.ts). Absent: the company table and default calculators. */
  readonly labor?: JobLabor;
  /** Excel-style notes on schedule cells: never printed or exported (cell-notes.ts). */
  readonly cellNotes?: readonly CellNote[];
  /** His hand changes to the pages Plot draws, keyed `<recipe>/<item>/<prop>` (overrides.ts). Absent: none. */
  readonly overrides?: Overrides;
  /** Slice 13: the job as it stood when pages were locked, by lock id (recipes/page-state.ts). Absent: no page is locked. */
  readonly lockedSources?: LockedSources;
  /** What each walk from Walkthru last sent this job (walk-record.ts). Absent: no walk has come in. */
  readonly walks?: readonly WalkRecord[];
  /** Devices deleted here because the field deleted them, whole, so one the field brings back is as it was (field-removed.ts). */
  readonly fieldRemoved?: readonly Device[];
  /** Shared ids of Devices another app made and this job deleted, so a crew that still has one doesn't bring it back (KAL-1055). */
  readonly fieldGone?: readonly string[];
  /** The names job files had for Pages deleted since, so no new Page takes one (sheet-keys.ts). */
  readonly pastSheetKeys?: readonly string[];
  /** Fields a newer Plot wrote, set aside until this job is saved (kept-fields.ts). */
  readonly keptFields?: KeptFields;
  /**
   * True once Plot has looked for hand-typed page numbers in the notes and made the sure ones live
   * (note-refs-live.ts). A new job carries it; an old one gets it the first time it opens on the desk.
   */
  readonly notesLive?: true;
};

/** The Project's Device symbol size in paper inches. */
export function projectSymbolSizeIn(document: Pick<PlotDocument, "symbolSizeIn">): number {
  return document.symbolSizeIn ?? DEFAULT_SYMBOL_SIZE_IN;
}

/** The Project's tag size in canvas points, never under the floor (4.5 pt on 11x17). */
export function projectTagPt(document: Pick<PlotDocument, "tagSizePt">): number {
  return Math.max(MIN_TAG_PT, document.tagSizePt ?? DEFAULT_TAG_PT);
}

/** How far a swapped picture's shape may differ from the old one's (width over height) and still sit on the same spots. */
const SWAP_SHAPE_SLACK = 0.01;

export type PlotAction =
  | LinkAction
  /** His own tables (tables/custom-actions.ts, slice 17). */
  | CustomTableAction
  /** Loose items on the Bill of Materials (bom-items.ts). */
  | BomItemAction
  | DemoItemAction
  /** Plot Nightly: the job's labor calculators and rates (labor/job.ts). */
  | LaborAction
  /** PURGE: take out what nothing in the job uses (purge.ts). */
  | PurgeAction
  /** An imported drawing (SVG import) as grouped Annotations, one step (svg-place.ts). */
  | PlaceShapesAction
  | CellNoteAction
  /** Layouts he draws himself (hand-gear-actions.ts, slice 18). */
  | HandGearAction
  | { readonly type: "renameProject"; readonly name: string }
  | { readonly type: "setSymbolStyle"; readonly symbolSizeIn?: number; readonly tagSizePt?: number; readonly blackSymbols?: boolean; readonly lineSymbols?: boolean }
  | { readonly type: "setBlockSymbolStyle"; readonly blockId: string; readonly style: "edc" | "line" | null }
  /** A Device's site photo: a picture sets or replaces it (the note stays unless one comes with it), null takes it off. */
  | { readonly type: "setDevicePhoto"; readonly deviceId: string; readonly image: { readonly mimeType: string; readonly bytesBase64: string; readonly widthPx: number; readonly heightPx: number; readonly source?: string } | null; readonly note?: string; /** Degrees clockwise it prints turned (0 none); left out, the same picture keeps its turn. */ readonly turn?: number }
  | { readonly type: "setDevicePhotoNote"; readonly deviceId: string; readonly note: string }
  /** An existing closet wall's photo as he traced it (KAL-499): the picture, its scale, the wall EDC may use and the boxes already on it, all in photo pixels. Null takes it off. */
  | { readonly type: "setWallPhoto"; readonly closetKey: string; readonly photo: { readonly image: { readonly mimeType: string; readonly bytesBase64: string; readonly widthPx: number; readonly heightPx: number; readonly source?: string }; readonly scale?: WallPhotoScale; readonly area?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }; readonly boxes: readonly WallPhotoBox[] } | null }
  | { readonly type: "setPrintPaper"; readonly paper: "archD" | "ansiB" }
  | { readonly type: "setCableRounding"; readonly rounding: CableRounding }
  | { readonly type: "setCableAllowance"; readonly key: CableAllowanceKey; readonly value: number | null }
  | { readonly type: "setFireAlarmTieIn"; readonly tie: "yes" | "no" | "" }
  | { readonly type: "setExistingCables"; readonly rows: "each" | "device" | "off" }
  | { readonly type: "setDeskStations"; readonly mode: "auto" | "on" | "off" }
  | { readonly type: "setLicenseYears"; /** Missing: the job keeps its term (a door or intercom term set on its own). */ readonly years?: LicenseYears; /** true leaves licenses off the Bill of Materials, false lists them again. */ readonly off?: boolean; /** Hand edits by listed part: a count, the part bought in its place; null puts Plot's line back. */ readonly edits?: Readonly<Record<string, { readonly qty?: number; readonly part?: string } | null>>; /** A system on its own term; null puts it back on the job's term; missing leaves it. */ readonly door?: LicenseYears | null; readonly intercom?: LicenseYears | null }
  | { readonly type: "useProjectSymbolSize"; readonly deviceIds: readonly string[] }
  | { readonly type: "createSheet"; readonly section: SectionLetter; readonly name?: string; readonly buildingFloor?: number }
  /** A new Sheet seeded with a starter system diagram he arranges by hand (riser decision 9; system-diagram.ts). */
  | { readonly type: "addSystemDiagram"; readonly section?: SectionLetter; readonly name?: string; readonly system?: "lens" | "paging" | "clock" }
  | {
      readonly type: "duplicateSheet";
      readonly sheetId: string;
      readonly buildingFloor: number;
      readonly bringDevices: boolean;
      /** The copy's drawing title; absent keeps the source's. */
      readonly title?: string;
      /** Copy the Devices' network facts (IP, switch port, MAC). Default no. */
      readonly copyPatch?: boolean;
      /** Keep the Devices' typed Location (a second bus laid out like the first, hub job 126 gap 2). Default no. */
      readonly copyLocation?: boolean;
      /** Copy the revision table and For Record. Default no. */
      readonly copyRevisions?: boolean;
    }
  | {
      readonly type: "setSheetBuildingFloor";
      readonly sheetId: string;
      readonly buildingFloor: number;
      /** The parts of the plan on another floor (floor-areas.ts): a list puts these in place of the Sheet's, [] takes them all off, absent keeps them. */
      readonly floorAreas?: readonly FloorArea[];
    }
  | { readonly type: "setLastOpenSheet"; readonly sheetId: string | null }
  | { readonly type: "setViewportViews"; readonly views: Readonly<Record<string, ViewportView>> }
  | { readonly type: "editTitleBlockField"; readonly sheetId: string; readonly edit: TitleBlockEdit }
  /** Own: the Sheet keeps its site and address to itself. Off: it takes the set's again. */
  | { readonly type: "setSheetOwnSite"; readonly sheetId: string; readonly own: boolean }
  /** A plan not drawn to scale: it keeps its working scale and prints "NTS" (`Sheet.notToScale`). */
  | { readonly type: "setSheetNotToScale"; readonly sheetId: string; readonly on: boolean }
  /** An ACP dropped in each closet whose doors have no port, beside the closet's tag (panel-layout/place-panels.ts); one closet's when `closetId` names it. */
  | { readonly type: "placePanels"; readonly closetId?: string }
  /** The speakers' zones, and the amplifiers and PA head end those zones take, in one step (systems/place-amps.ts). */
  | { readonly type: "placeAmps" }
  /** Which doors an ACP takes: its own closet's, or any door in the job (`Device.closetDoors`). */
  | { readonly type: "setPanelDoors"; readonly deviceId: string; readonly from: "closet" | "any" }
  /** The scale the plan's PDF says it is (physical inches a real inch), as `sheet plan --printed` set it; null drops the claim. */
  | { readonly type: "setUnderlayPrinted"; readonly sheetId: string; readonly printed: number | null }
  /** Pin how a plan lines up with another plan of its building (`Sheet.lineUp`); null takes the pin off. */
  | { readonly type: "setSheetLineUp"; readonly sheetId: string; readonly lineUp: PlanLineUp | null }
  /** A plan Sheet whose picture is an elevation or a photo (`Sheet.elevation`): no cones, no north or scale asked. */
  | { readonly type: "setSheetElevation"; readonly sheetId: string; readonly on: boolean }
  /** AutoCAD's Display Locked on the floor plan's main Viewport (`Sheet.viewLocked`). */
  | { readonly type: "setViewLocked"; readonly sheetId: string; readonly on: boolean }
  /**
   * Leaving a floor plan's unlocked Viewport: the view he zoomed and panned to is what prints, as in
   * AutoCAD. Everything on the plan scales by `zoom` about the Viewport's corner, then slides by
   * (xIn, yIn): the same mapping the Viewport camera showed (local = (xIn, yIn) + plan * zoom).
   */
  | { readonly type: "setPlanView"; readonly sheetId: string; readonly zoom: number; readonly xIn: number; readonly yIn: number }
  /** Keep a place this size for a key plan picture of his own on a plan Sheet, or null for Plot's key plan again (`Sheet.keyPlanOwn`). */
  | { readonly type: "setOwnKeyPlan"; readonly sheetId: string; readonly size: { readonly widthIn: number; readonly heightIn: number; readonly shapeId?: string } | null }
  /** In: the Sheet counts in the issued set. Off: a draft, kept in the job and skipped by the Drawing List, "Sheet N of M" and Issue (slice 19). */
  | { readonly type: "setSheetInSet"; readonly sheetId: string; readonly inSet: boolean }
  | { readonly type: "setNorthArrow"; readonly sheetId: string; readonly deg?: number; readonly hidden?: boolean; readonly unknown?: boolean; readonly onPlan?: boolean; readonly corner?: FurnitureCorner | "lower-right"; readonly shift?: { readonly xIn: number; readonly yIn: number } }
  /** Put a closet's tag ("MDF (120)") on a plan Sheet, in the plan's middle unless `at` says where; an earlier tag goes. */
  | { readonly type: "placeClosetSpot"; readonly closetId: string; readonly sheetId: string; readonly at?: DrawPoint; readonly only?: boolean; /** The top left of the words, apart from the spot: a Callout whose tip is the spot. With no `at`, the tag already on the Sheet keeps its spot. */ readonly label?: DrawPoint; /** Where that leader bends. Left out, it takes the elbow that crosses the fewest Walls. */ readonly knee?: DrawPoint; /** Where the leader's arrow points, when the spot sits on a wall line: cables still measure to the spot. */ readonly aim?: DrawPoint; /** The width of the words' box, when a long name should wrap. */ readonly labelWidthIn?: number; /** A riser tag on another floor of the closet's building (Mt Vernon gap 8); absent keeps what the tag on that Sheet is. */ readonly riser?: boolean }
  | { readonly type: "addGeneralNotes"; readonly sheetId: string }
  /** Typed page numbers in notes become live references ("C01" to {sheet:riser}): each note's new words, one undo step (note-refs-live.ts). */
  | { readonly type: "makeNotesLive"; readonly edits: readonly { readonly sheetId: string; readonly noteId: string; readonly text: string }[]; readonly undo?: true }
  | ({ readonly type: "placeUnderlay"; readonly sheetId: string } & PlaceUnderlayInput)
  | {
      readonly type: "nudgeUnderlay";
      readonly sheetId: string;
      readonly xIn: number;
      readonly yIn: number;
    }
  /** Move plan: every unlocked Layer in the Viewport slides together (move-plan.ts). */
  | { readonly type: "movePlan"; readonly sheetId: string; readonly dxIn: number; readonly dyIn: number }
  /** Resize plan: the floor plan and every unlocked Layer on it grow or shrink together about `pivot` (the middle of the part that shows when absent); `fit` sizes the part that shows to the Viewport and centers it. For a picture plan with no scale placed too small (Hazlet B02). */
  | { readonly type: "resizePlan"; readonly sheetId: string; readonly k?: number; readonly fit?: true; readonly pivot?: { readonly xIn: number; readonly yIn: number } }
  /** Rotate plan 90° (turn-plan.ts): `bytesBase64` is the page already turned by turnedPdfBytes. */
  | { readonly type: "turnPlan"; readonly sheetId: string; readonly deg: 90 | -90; readonly bytesBase64: string; /** The picture as scanned, turned too, on a plan with Clean scan on. */ readonly scanBase64?: string; /** Resize the turned plan to fit the page's frame (the desk's Rotate). */ readonly fit?: boolean }
  /** Turn plan by any angle (level-plan.ts): `baked` is the plan already turned by leveledPlanBytes; a Sheet with no floor plan needs none. */
  | { readonly type: "levelPlan"; readonly sheetId: string; readonly deg: number; readonly baked?: BakedPlan; readonly keepRoutes?: boolean }
  /** Pull everything the frame cuts back inside it (frame-keep.ts). */
  | { readonly type: "pullIntoViewport"; readonly sheetId: string }
  | { readonly type: "setUnderlayDisplay"; readonly sheetId: string; readonly display: Partial<UnderlayDisplay> }
  /** Plan layers (plan-layers.ts): the floor plan's own CAD layers switched off on this Page, the whole list. */
  | { readonly type: "setPlanLayers"; readonly sheetId: string; readonly off: readonly string[] }
  /** Clean scan (scan-clean.ts): the cleaned picture takes the plan's place and the scan is kept beside it. */
  | { readonly type: "cleanUnderlayScan"; readonly sheetId: string; readonly mimeType: string; readonly bytesBase64: string; readonly clean: ScanClean }
  /** Clean scan off: the plan is the picture as it came in again. */
  | { readonly type: "restoreUnderlayScan"; readonly sheetId: string }
  /**
   * Swap the plan's picture for another of the same view (a cleaner or sharper copy, another pixel size): the
   * plan keeps its spot and size on the Sheet, its crop (carried into the new pixels), Drawing Scale and look, so
   * nothing drawn on it moves. The new picture must have the old one's shape.
   */
  | {
      readonly type: "swapUnderlayPicture";
      readonly sheetId: string;
      readonly fileName: string;
      readonly mimeType: string;
      readonly bytesBase64: string;
      readonly sourceWidth: number;
      readonly sourceHeight: number;
      /** The picture is the scan a PDF plan held, taken out for Clean scan: the PDF plan becomes this picture plan. */
      readonly fromPdfScan?: true;
    }
  /** Trace (trace.ts): the building's axis, and whether the photo prints. */
  | { readonly type: "setUnderlayTrace"; readonly sheetId: string; readonly trace: UnderlayTracePatch }
  /** Crop plan (underlay-clip.ts): show only this part of the page, in the page's units from its top left. */
  | { readonly type: "setUnderlayClip"; readonly sheetId: string; readonly clip: UnderlayClip }
  /** Remove crop: the whole page shows again. */
  | { readonly type: "clearUnderlayClip"; readonly sheetId: string }
  | { readonly type: "setTextBackground"; readonly sheetId: string; readonly shapeIds: readonly string[]; readonly background: TextBackground }
  /** Canvas points (6.29 pt on 11x17 is 13.72): text-size.ts. */
  | { readonly type: "setTextSize"; readonly sheetId: string; readonly shapeIds: readonly string[]; readonly sizePt: number }
  /** A Text box's weight; one line's turn, typeface and lean (text-look.ts). */
  | { readonly type: "setTextLook"; readonly sheetId: string; readonly shapeIds: readonly string[]; readonly look: TextLook }
  /** Shapes by id, as Erase takes them one at a time (plot shape delete). */
  /** `byField`: the field deleted them, not the designer, so they may come back from there. */
  | { readonly type: "deleteShapes"; readonly sheetId: string; readonly shapeIds: readonly string[]; readonly byField?: true }
  | ({ readonly type: "calibrateDrawingScale"; readonly sheetId: string } & CalibrateDrawingScaleInput)
  /**
   * A plan Sheet with no floor plan under it (a small site job with only a pole on it): its Drawing Scale
   * typed as words, "1\" = 20'-0\"" as printed on 11x17; null clears it (Camden gap 12).
   */
  | { readonly type: "setDrawingScale"; readonly sheetId: string; readonly label: string | null }
  /** `ownTypical`: the drop names its own Typical next, so the Block's library default stays out of the job (bughunt 19). */
  /** `tag`, `suiteId`, `location`, `wing`: a Device from Walkthru or Survey keeps its suite fields (#674); `more` batches bulk drops (#672). */
  | {
      readonly type: "dropDevice";
      readonly sheetId: string;
      readonly blockId: string;
      readonly xIn: number;
      readonly yIn: number;
      readonly ownTypical?: boolean;
      readonly typicalId?: string;
      readonly tag?: string;
      readonly suiteId?: string;
      readonly location?: string;
      readonly wing?: string;
      /** What the walk calls the Device's Category (`Device.walkCategory`). */
      readonly walkCategory?: string;
      readonly more?: readonly {
        readonly sheetId: string;
        readonly blockId: string;
        readonly xIn: number;
        readonly yIn: number;
        readonly ownTypical?: boolean;
      readonly typicalId?: string;
        readonly tag?: string;
        readonly suiteId?: string;
        readonly location?: string;
        readonly wing?: string;
        readonly walkCategory?: string;
      }[];
    }
  | { readonly type: "createUnplacedDevice"; readonly blockId: string; readonly buildingFloor?: number; readonly ownTypical?: boolean }
  /** Take placed Devices off their plans and back to the Schedule: a spot the owner designates later (Daybright gap 4). */
  | { readonly type: "unplaceDevices"; readonly deviceIds: readonly string[] }
  /** `byField`: the field deleted it, so the job keeps it for when the field brings it back. */
  | { readonly type: "deleteDevice"; readonly deviceId: string; readonly mode?: DeviceDeleteMode; readonly byField?: boolean }
  /** Puts back a Device that was deleted for the field (`fieldRemoved`). */
  | { readonly type: "restoreDevice"; readonly deviceId: string }
  | { readonly type: "addNotes"; readonly sheetId: string; readonly at?: { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number } }
  | { readonly type: "placeSheetTable"; readonly sheetId: string; readonly kind: OpenScheduleKind }
  | { readonly type: "moveSheetTable"; readonly sheetId: string; readonly xIn: number; readonly yIn: number; readonly widthIn?: number; readonly heightIn?: number }
  | { readonly type: "drawView"; readonly sheetId: string; readonly a: DrawPoint; readonly b: DrawPoint }
  | { readonly type: "moveSheetView"; readonly sheetId: string; readonly viewId: string; readonly xIn: number; readonly yIn: number; readonly widthIn?: number; readonly heightIn?: number }
  | { readonly type: "setSheetViewZoom"; readonly sheetId: string; readonly viewId: string; readonly zoom: number }
  | { readonly type: "addNoteItem"; readonly sheetId: string; readonly text?: string }
  | { readonly type: "editNote"; readonly sheetId: string; readonly noteId: string; readonly number?: number; readonly text?: string }
  | { readonly type: "deleteNote"; readonly sheetId: string; readonly noteId: string }
  /** `auto`: Plot keeps an untouched frame in blank paper (sheet/notes-settle.ts); his own moves leave it off. */
  | { readonly type: "moveNotes"; readonly sheetId: string; readonly xIn: number; readonly yIn: number; readonly auto?: boolean }
  /** `xIn`/`yIn`: a drag on the top or left side moves the top left too. `auto`: Plot reshapes an untouched frame into clear paper. */
  | { readonly type: "resizeNotes"; readonly sheetId: string; readonly widthIn: number; readonly heightIn: number; readonly xIn?: number; readonly yIn?: number; readonly auto?: boolean }
  | { readonly type: "addMarker"; readonly sheetId: string; readonly noteId: string; readonly xIn: number; readonly yIn: number; readonly puff?: boolean }
  | { readonly type: "retargetMarker"; readonly sheetId: string; readonly markerId: string; readonly noteId: string }
  | { readonly type: "setMarkerPuff"; readonly sheetId: string; readonly markerId: string; readonly puff: boolean }
  | { readonly type: "deleteMarker"; readonly sheetId: string; readonly markerId: string }
  | { readonly type: "selectNote"; readonly sheetId: string; readonly noteId: string | null }
  | { readonly type: "selectMarker"; readonly sheetId: string; readonly markerId: string | null }
  /** `member`: pick these Shapes inside their group, not the whole group (Visio's click again on a picked group). */
  | { readonly type: "selectItems"; readonly sheetId: string; readonly items: readonly PickItem[]; readonly member?: boolean }
  | { readonly type: "selectWindow"; readonly sheetId: string; readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }
  | { readonly type: "selectCrossing"; readonly sheetId: string; readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }
  | { readonly type: "selectLasso"; readonly sheetId: string; readonly points: readonly Point[] }
  | { readonly type: "clearSelection" }
  | { readonly type: "groupSelection" }
  | { readonly type: "ungroupSelection" }
  | { readonly type: "eraseAt"; readonly sheetId: string; readonly xIn: number; readonly yIn: number }
  /** `cut`: the pick is on its way to another spot, so every tag stays as it is and the Renumber choice is left alone. */
  | { readonly type: "deleteSelection"; readonly mode?: DeviceDeleteMode; readonly cut?: true }
  | { readonly type: "resizeDevice"; readonly deviceId: string; readonly widthIn: number; readonly heightIn: number; /** The new center, when a corner drag holds the far corner. */ readonly xIn?: number; readonly yIn?: number }
  /** A camera's view cone: heading, zoom, purpose (view-cone.ts). A null clears that setting. */
  | { readonly type: "setDeviceView"; readonly deviceId: string; readonly view: DeviceViewPatch }
  /** A Device's coverage: circle or beam, reach, width, heading (range.ts). A null clears that setting. */
  | { readonly type: "setDeviceRange"; readonly deviceId: string; readonly range: DeviceRangePatch }
  /** A part of the Device's Typical placed on a plan, with its tag and aim (a donor antenna on the roof, part-spots.ts); null takes it off. */
  | { readonly type: "setDevicePartSpot"; readonly deviceId: string; readonly partId: string; readonly spot: PartSpotInput | null }
  /** Turn two radios to face each other and pair them, one undo step. */
  | { readonly type: "aimRadios"; readonly deviceId: string; readonly targetId: string }
  /** Pin a Device's tag where he dragged it, or null to let Plot place it again. */
  | { readonly type: "setDeviceTag"; readonly deviceIds: readonly string[]; readonly at: { readonly dxIn: number; readonly dyIn: number; readonly exact?: true; readonly knee?: { readonly dxIn: number; readonly dyIn: number } } | null }
  | { readonly type: "setDeviceRotation"; readonly deviceIds: readonly string[]; readonly rotationDeg: number }
  /** Visio's pin on each Device: where it turns about, as fractions of its symbol. Null puts it back to the Block's. */
  | { readonly type: "setDevicePin"; readonly deviceIds: readonly string[]; readonly pin: DevicePin | null }
  /** The pin a new Device of this Block starts with. Null puts it back to Plot's default for the symbol. */
  | { readonly type: "setBlockPin"; readonly blockId: string; readonly pin: DevicePin | null }
  /** Renovation status (device-status.ts). Relocate keeps today's spot as the old one; `to` moves the Device to its new spot. */
  | { readonly type: "setDeviceAlternate"; readonly deviceIds: readonly string[]; readonly alternate: number | null }
  | { readonly type: "setDeviceStatus"; readonly deviceIds: readonly string[]; readonly status: DeviceStatus; readonly to?: { readonly xIn: number; readonly yIn: number }; readonly from?: string }
  /**
   * Move a Device's symbol off its real spot, or back (`Device.symbolAt`): `by` moves the symbol from where it is,
   * `to` sets it that far from the spot, `reset` puts it back on the spot. The Device's place never changes.
   */
  | { readonly type: "offsetDeviceSymbol"; readonly sheetId: string; readonly deviceIds: readonly string[]; readonly by?: { readonly dxIn: number; readonly dyIn: number }; readonly to?: { readonly dxIn: number; readonly dyIn: number }; readonly reset?: true; /** false: no dot and leader at the real spot; true: draw them again. */ readonly mark?: boolean }
  | { readonly type: "moveDevices"; readonly sheetId: string; readonly deviceIds: readonly string[]; readonly dxIn: number; readonly dyIn: number; readonly pathwayIds?: readonly string[] }
  /** Move to Sheet: the same Devices (id, tag, IP, cable, landing) onto another plan Sheet, one undo step (move-to-sheet.ts). */
  | { readonly type: "moveDevicesToSheet"; readonly sheetId: string; readonly deviceIds: readonly string[]; readonly at?: { readonly xIn: number; readonly yIn: number } }
  | { readonly type: "resizeBlockOnSheet"; readonly sheetId: string; readonly blockId: string; readonly widthIn: number; readonly heightIn: number }
  | { readonly type: "resizeSheetByRatio"; readonly sheetId: string; readonly ratio: number }
  | { readonly type: "renameLayer"; readonly layerId: string; readonly name: string }
  | { readonly type: "setSheetLayerHidden"; readonly sheetId: string; readonly layerId: string; readonly hidden: boolean }
  | { readonly type: "setSheetLayerLocked"; readonly sheetId: string; readonly layerId: string; readonly locked: boolean }
  | { readonly type: "dropTestShape"; readonly sheetId: string; readonly xIn: number; readonly yIn: number }
  | { readonly type: "drawLine"; readonly sheetId: string; readonly a: DrawPoint; readonly b: DrawPoint; readonly stroke?: Partial<StrokeStyle>; readonly mid?: DrawPoint | null }
  | { readonly type: "drawWall"; readonly sheetId: string; readonly a: DrawPoint; readonly b: DrawPoint; readonly stroke?: Partial<StrokeStyle>; readonly thicknessIn?: number }
  | { readonly type: "drawWalls"; readonly sheetId: string; readonly points: readonly DrawPoint[]; readonly closed?: boolean; readonly thicknessIn?: number; readonly stroke?: Partial<StrokeStyle>; readonly fill?: FillStyle }
  | { readonly type: "editWalls"; readonly sheetId: string; readonly edit: WallEdit }
  | { readonly type: "drawZone"; readonly sheetId: string; readonly at: DrawPoint; readonly name?: string; readonly id?: string }
  /** A Zone traced by its corners, on a plan with no Walls (a scan): `paging room` (wall-actions.ts outlineZoneOn). */
  | { readonly type: "outlineZone"; readonly sheetId: string; readonly points: readonly DrawPoint[]; readonly name: string; readonly id?: string }
  /** AutoCAD's HATCH pick point: a Fill inside the closed area around `at`, islands left empty (hatch-fill.ts). */
  | { readonly type: "drawHatch"; readonly sheetId: string; readonly at: DrawPoint; readonly id?: string; readonly fillStyle?: FillStyle }
  /** Rayon's Zone divider: bounds Zones like a Wall's face, and splits a Zone it crosses (zone-divide.ts). */
  | { readonly type: "drawZoneDivider"; readonly sheetId: string; readonly a: DrawPoint; readonly b: DrawPoint; readonly id?: string; readonly zoneIds?: readonly string[] }
  /** A match line pointed at the Sheet the plan carries on to (match-lines.ts). */
  | { readonly type: "drawMatchLine"; readonly sheetId: string; readonly a: DrawPoint; readonly b: DrawPoint; readonly targetSheetId?: string | null; readonly id?: string }
  | { readonly type: "setMatchLineTarget"; readonly sheetId: string; readonly shapeId: string; readonly targetSheetId: string | null }
  | { readonly type: "placeSymbol"; readonly sheetId: string; readonly symbolId: string; readonly at: DrawPoint; readonly id?: string; readonly widthIn?: number; readonly heightIn?: number; readonly rotationDeg?: number }
  | { readonly type: "editSymbol"; readonly sheetId: string; readonly shapeId: string; readonly patch: SymbolPatch }
  /** Any Line, Polyline, Rectangle, Circle or Arc (edit-offset.ts); the old name stays so saved scripts still run. */
  | { readonly type: "offsetLine"; readonly sheetId: string; readonly shapeId: string; readonly through: DrawPoint; readonly distanceIn?: number }
  | { readonly type: "drawArrow"; readonly sheetId: string; readonly a: DrawPoint; readonly b: DrawPoint; readonly stroke?: Partial<StrokeStyle>; readonly heads?: Partial<Arrowheads>; readonly mid?: DrawPoint | null }
  | { readonly type: "drawPolyline"; readonly sheetId: string; readonly points: readonly DrawPoint[]; readonly stroke?: Partial<StrokeStyle>; readonly bulges?: readonly number[] }
  | {
      readonly type: "drawPolygon";
      readonly sheetId: string;
      readonly points: readonly DrawPoint[];
      readonly stroke?: Partial<StrokeStyle>;
      readonly fill?: PolylineFill;
      /** The Polygon tool's last Fill (fill-style.ts); wins over `fill`. */
      readonly border?: "cloud";
      readonly fillStyle?: FillStyle;
      /** "osm": a starter outline from OpenStreetMap; it prints a credit beside it. */
      readonly source?: "osm";
      /** A traced
 outline's first edge: the Underlay takes it as the building axis when it has none. */
      readonly traceAxisDeg?: number;
    }
  /** Fill on closed Polylines (trace.ts): gray, hatch, white, or none. */
  | { readonly type: "setShapeFill"; readonly sheetId: string; readonly shapeIds: readonly string[]; readonly fill: PolylineFill | "none" }
  /** Fill (None, Solid or a Hatch, each with its color) and the outline's color, weight and dash on many Shapes, one step (fill-style-actions.ts). */
  | { readonly type: "setShapeStyle"; readonly sheetId: string; readonly shapeIds: readonly string[]; readonly style: ShapeStyleEdit }
  /** A mark's Subject, Note or lock (mark-facts.ts), on every Shape named. */
  | { readonly type: "setMarkFacts"; readonly sheetId: string; readonly shapeIds: readonly string[]; readonly facts: { readonly subject?: string; readonly note?: string; readonly locked?: boolean } }
  /** Turn closed Shapes into Wipeouts (wipeout.ts): one color for all, or a color per Shape id. */
  | { readonly type: "drawStamp"; readonly sheetId: string; readonly at: DrawPoint; readonly stamp: string; readonly id?: string }
  | { readonly type: "drawNote"; readonly sheetId: string; readonly at: DrawPoint; readonly text: string; readonly color?: string; readonly id?: string }
  | { readonly type: "setNote"; readonly sheetId: string; readonly shapeId: string; readonly text?: string; readonly color?: string }
  | { readonly type: "drawLink"; readonly sheetId: string; readonly a: DrawPoint; readonly b: DrawPoint; readonly link: MarkLink; readonly style?: LinkStyle; readonly color?: string; readonly id?: string }
  | { readonly type: "setLink"; readonly sheetId: string; readonly shapeId: string; readonly link?: MarkLink; readonly style?: LinkStyle; readonly color?: string }
  | { readonly type: "drawPicture"; readonly sheetId: string; readonly a: DrawPoint; readonly b: DrawPoint; readonly mimeType: string; readonly bytesBase64: string; readonly widthPx: number; readonly heightPx: number; readonly id?: string }
  | { readonly type: "makeWipeout"; readonly sheetId: string; readonly shapeIds: readonly string[]; readonly colors: Readonly<Record<string, string>> | string }
  /** Draw a Wipeout: a Rectangle from `a` to `b`, or a closed outline through `points`. */
  | { readonly type: "drawWipeout"; readonly sheetId: string; readonly a?: DrawPoint; readonly b?: DrawPoint; readonly points?: readonly DrawPoint[]; readonly color: string; readonly id?: string }
  | { readonly type: "drawRectangle"; readonly sheetId: string; readonly a: DrawPoint; readonly b: DrawPoint; readonly stroke?: Partial<StrokeStyle>; readonly border?: "cloud"; readonly fillStyle?: FillStyle; readonly turnDeg?: number }
  | { readonly type: "drawCircle"; readonly sheetId: string; readonly construction: CircleConstruction; readonly points: readonly DrawPoint[]; readonly stroke?: Partial<StrokeStyle>; readonly border?: "cloud"; readonly fillStyle?: FillStyle; readonly turnDeg?: number }
  | { readonly type: "drawArc"; readonly sheetId: string; readonly construction: ArcConstruction; readonly points: readonly DrawPoint[]; readonly stroke?: Partial<StrokeStyle> }
  | { readonly type: "bendShape"; readonly sheetId: string; readonly shapeId: string; readonly mid: DrawPoint | null; readonly zoom?: number }
  | { readonly type: "moveShapes"; readonly sheetId: string; readonly shapeIds: readonly string[]; readonly dxIn: number; readonly dyIn: number; readonly pathwayIds?: readonly string[]; /** A Callout moved by its words: its tips and bends stay where they point (Survey). */ readonly holdTips?: true }
  | { readonly type: "copyShape"; readonly sheetId: string; readonly shapeId: string; readonly dxIn: number; readonly dyIn: number }
  | { readonly type: "arrayShape"; readonly sheetId: string; readonly shapeId: string; readonly dxIn: number; readonly dyIn: number; readonly count: number }
  | { readonly type: "scaleShape"; readonly sheetId: string; readonly shapeId: string; readonly ratio: number; readonly origin: DrawPoint }
  | { readonly type: "mirrorShape"; readonly sheetId: string; readonly shapeId: string; readonly a: DrawPoint; readonly b: DrawPoint }
  | { readonly type: "resizeShape"; readonly sheetId: string; readonly shapeId: string; readonly box: Box; /** `box` is a Callout's words' box: its arrow stays put. */ readonly words?: true }
  | { readonly type: "rotateShape"; readonly sheetId: string; readonly shapeId: string; readonly deg: number; readonly center?: DrawPoint }
  | { readonly type: "setShapePin"; readonly sheetId: string; readonly shapeId: string; readonly pin: { readonly fx: number; readonly fy: number } | null }
  /** `firstAt` and `secondAt`: where he clicked each Line, so each keeps that part (AutoCAD). Radius or distance 0 is a sharp corner. */
  | { readonly type: "filletLines"; readonly sheetId: string; readonly firstId: string; readonly secondId: string; readonly radiusIn: number; readonly firstAt?: DrawPoint; readonly secondAt?: DrawPoint }
  | { readonly type: "chamferLines"; readonly sheetId: string; readonly firstId: string; readonly secondId: string; readonly distanceIn: number; readonly firstAt?: DrawPoint; readonly secondAt?: DrawPoint }
  | { readonly type: "setShapeEnd"; readonly sheetId: string; readonly shapeId: string; readonly end: ShapeEnd; readonly point: DrawPoint }
  | { readonly type: "editShapeVertex"; readonly sheetId: string; readonly shapeId: string; readonly op: VertexOp }
  | { readonly type: "setShapeStroke"; readonly sheetId: string; readonly shapeId: string; readonly stroke?: Partial<StrokeStyle>; readonly heads?: Partial<Arrowheads>; readonly border?: "cloud" | "line" }
  | { readonly type: "drawPen"; readonly sheetId: string; readonly points: readonly DrawPoint[]; readonly stroke?: Partial<StrokeStyle>; readonly pen?: "pro" | "calligraphy"; readonly widths?: readonly number[] }
  | { readonly type: "drawFreehand"; readonly sheetId: string; readonly points: readonly DrawPoint[]; readonly stroke?: Partial<StrokeStyle> }
  | { readonly type: "drawSpline"; readonly sheetId: string; readonly points: readonly DrawPoint[]; readonly method: "fit" | "cv"; readonly knots: "chord" | "sqrt" | "uniform"; readonly closed: boolean; readonly stroke?: Partial<StrokeStyle> }
  | { readonly type: "drawCloud"; readonly sheetId: string; readonly a: DrawPoint; readonly b: DrawPoint; readonly stroke?: Partial<StrokeStyle>; readonly revision?: string; readonly fillStyle?: FillStyle }
  | { readonly type: "setCloudRevision"; readonly sheetId: string; readonly shapeId: string; readonly revision: string }
  /** `look`: its weight, and for one line its turn, typeface and lean (text-look.ts). */
  /** Red lines the field drew in Survey, accepted from Import field changes (field-changes.ts): whole Shapes on the Field marks Layer. */
  | { readonly type: "updateFieldMark"; readonly sheetId: string; readonly shape: Shape; /** Only its Note and Subject are the field's news. */ readonly wordsOnly?: true; /** The mark as the field has it, when some of it stays as changed here. */ readonly drawn?: Shape; /** What Survey said of it, by Shape id. */ readonly taken?: Readonly<Record<string, FieldMarkTaken>>; /** When Survey made the file its Note and Subject came in. */ readonly factsAt?: string }
  | { readonly type: "addFieldMarks"; readonly sheetId: string; readonly shapes: readonly Shape[]; readonly groups?: readonly FieldMarkGroup[]; readonly taken?: Readonly<Record<string, FieldMarkTaken>>; /** When Survey made the file its Note and Subject came in. */ readonly factsAt?: string }
  /** Deleted marks put back from History, each at its own place. */
  | { readonly type: "restoreMarks"; readonly sheetId: string; readonly shapes: readonly Shape[] }
  | { readonly type: "drawText"; readonly sheetId: string; readonly origin: DrawPoint; readonly widthIn?: number; readonly heightIn?: number; readonly text: string; readonly stroke?: Partial<StrokeStyle>; readonly background?: TextBackground; readonly border?: "cloud"; readonly sizePt?: number; readonly align?: "left" | "center"; readonly look?: TextLook }
  | { readonly type: "drawCallout"; readonly sheetId: string; readonly tip: DrawPoint; readonly knee?: DrawPoint; readonly origin: DrawPoint; readonly widthIn?: number; readonly heightIn?: number; readonly text: string; readonly stroke?: Partial<StrokeStyle>; readonly background?: TextBackground; readonly border?: "cloud"; readonly sizePt?: number; readonly look?: TextLook; readonly head?: CalloutHead }
  | { readonly type: "editShapeText"; readonly sheetId: string; readonly shapeId: string; readonly text: string }
  /**
   * Find and replace words across the job in one step (AutoCAD's FIND with Replace, text-replace.ts):
   * Text boxes, Callouts, Dimension words, Keynotes and a Device's free text fields. `hitIds`: only those hits.
   */
  | { readonly type: "replaceText"; readonly find: string; readonly with: string; readonly matchCase?: boolean; readonly wholeWord?: boolean; readonly hitIds?: readonly string[] }
  | { readonly type: "partialErase"; readonly sheetId: string; readonly path: readonly DrawPoint[]; readonly whole?: boolean; readonly radiusIn?: number }
  | { readonly type: "trimAt"; readonly sheetId: string; readonly xIn: number; readonly yIn: number; readonly zoom?: number }
  | { readonly type: "trimShape"; readonly sheetId: string; readonly shapeId: string; readonly point: DrawPoint }
  | { readonly type: "editVerb"; readonly sheetId: string; readonly edit: EditVerb }
  | { readonly type: "openSchedule"; readonly kind: OpenScheduleKind }
  | { readonly type: "closeSchedule" }
  | {
      readonly type: "exportSchedule";
      readonly kind: OpenScheduleKind;
      /** Rooms read off the PDF plan, by Device id; Zones are read here (auto-location.ts). */
      readonly rooms?: AutoRooms;
      /** An import's own file, row by row: its white cells become the base for the next import (tables/excel.ts). */
      readonly fileCopy?: Readonly<Record<string, Readonly<Record<string, string>>>>;
    }
  | {
      readonly type: "applyScheduleExcel";
      readonly kind: ScheduleKind;
      readonly rows: readonly ScheduleExcelRow[];
      readonly resolutions?: readonly ScheduleClashResolution[];
      /** Tag -> Block id picked in the import review for a new row. */
      readonly blocks?: Readonly<Record<string, string>>;
      readonly rooms?: AutoRooms;
    }
  | {
      readonly type: "editScheduleField";
      readonly deviceId: string;
      readonly field: ScheduleField | "tag";
      readonly value: string;
      /** Batch of tag renames validated against the final tag set, so two Devices can swap tags in one step (#673). */
      readonly batch?: readonly { readonly deviceId: string; readonly value: string }[];
    }
  | { readonly type: "keepJobItemData"; readonly key: string; readonly bySuite?: boolean; readonly evidence?: FieldEvidence; readonly description?: string; readonly attachments?: readonly JobAttachment[];
      /** Media ids the walk took off the Device, or the field did (`byField`). A Photo field that still shows one of them is cleared. */
      readonly takeOff?: readonly string[];
      readonly byField?: boolean;
      /** A walk photo for the Device's Photo field, kept only when the Device has none yet (#810). */
      readonly photo?: { readonly mimeType: string; readonly bytesBase64: string; readonly widthPx: number; readonly heightPx: number; readonly source?: string; readonly note?: string } }
  /** Swap the Block (the camera or door model) of many Devices in one step: a pick, or every one in the job. */
  | { readonly type: "setDevicesBlock"; readonly deviceIds: readonly string[]; readonly value: string }
  /** One schedule field on many Devices, one undo step: the Zone or Tap of ten picked speakers. */
  | { readonly type: "setDevicesField"; readonly deviceIds: readonly string[]; readonly field: DeviceFieldKey; readonly value: string }
  | { readonly type: "buildPatchingSchedule" }
  /** Put a set schedule (access, camera, cable, AV, BOM) on its own Sheets; they keep in step after that. */
  | { readonly type: "putScheduleOnSheets"; readonly kind: SetScheduleKind }
  /** Put a printed schedule ("camera", "cable", "patching") in the set, or take it off (slice 12). */
  | { readonly type: "setScheduleInSet"; readonly kind: string; readonly on: boolean }
  /** Give a short set schedule its own Sheet, or let it share one again (set-schedules/sheets.ts). */
  | { readonly type: "setScheduleAlone"; readonly kind: string; readonly alone: boolean }
  /** Save what a printed schedule prints (columns, order, sort); null puts Plot's back. */
  | { readonly type: "setTableView"; readonly kind: string; readonly view: TableView | null }
  | {
      readonly type: "applyPatchingExcel";
      readonly rows: readonly PatchingExcelRow[];
      readonly resolutions?: readonly PatchingClashResolution[];
      readonly blocks?: Readonly<Record<string, string>>;
      readonly rooms?: AutoRooms;
      /** The job's Excel cells as Plot last wrote them: the base copy for an Apply of that workbook. */
      readonly baseline?: readonly PatchingCopyRow[];
    }
  | { readonly type: "editPatchingField"; readonly deviceId: string; readonly field: PatchingField; readonly value: string }
  | { readonly type: "setPatchingTableStyle"; readonly style: Partial<PatchingTableStyle> }
  | { readonly type: "issueSet"; readonly scope?: PrintScope }
  | DimensionAction
  | PathwayAction
  | CurveAction
  | EnlargedPlanAction
  | TypicalAction
  | FrontAction
  | ClosetSettingAction
  | MountingHeightAction
  | LayerAction
  | RenumberAction
  | SheetAction
  | ManageAction
  | ClosetAction
  | SuiteFieldsAction
  | TakeCategoryAction
  /** Remember what a walk sent, so the next send can tell what changed (walk-record.ts). */
  | { readonly type: "keepWalk"; readonly walk: WalkRecord }
  | OverrideAction
  | PageStateAction
  | DetachAction
  | PanelHandAction;

export class PlotDocumentError extends Error {
  readonly name = "PlotDocumentError";
}

function requireProjectName(name: string): string {
  try {
    return validatePlotName(name, "Project name");
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Plot can't use that Project name.");
  }
}

function nowIso(now: Date | undefined): string {
  return (now ?? new Date()).toISOString();
}

export function emptySections(): Section[] {
  return SECTION_LETTERS.map((letter) => ({
    letter,
    title: SECTION_TITLES[letter],
    sheets: [],
  }));
}

export function createProject(input: { name: string; now?: Date }): PlotDocument {
  const name = requireProjectName(input.name);
  const timestamp = nowIso(input.now);
  const catalog = emptyDeviceCatalog();
  return {
    kind: PLOT_KIND,
    version: PLOT_VERSION,
    project: {
      id: crypto.randomUUID(),
      name,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    sections: emptySections(),
    stencil: catalog.stencil,
    devices: catalog.devices,
    deviceDeleteMode: catalog.deviceDeleteMode,
    layers: defaultLayers(),
    groups: [],
    selection: emptySelection(),
    duplicateBringDevices: true,
    scheduleView: null,
    scheduleCopies: emptyScheduleCopies(),
    patchingTableStyle: DEFAULT_PATCHING_TABLE_STYLE,
    lastOpenSheetId: null,
    symbolSizeIn: DEFAULT_SYMBOL_SIZE_IN,
    symbolSizeEdition: 2,
    tagSizePt: DEFAULT_TAG_PT,
    // A new job draws the Line set: small black symbols, as Schneider's SE-011 plans do (Isaiah, 2026-11-09:
    // "Schneider was better"). EDC's colors are one click away in Project > Symbol set; a saved job keeps its set.
    lineSymbols: true,
    tagCounters: {},
    cableTypes: defaultCableTypes(),
    typicals: [],
    tagStyle: "auto",
    printPaper: "ansiB",
    schedulesOff: [],
    layout: "11x17",
    notesLive: true,
  };
}

/**
 * The Sheet to put on the desk when this PLT is opened in a fresh session: the
 * one it was last left on, else the first Sheet in the set. Null only when the
 * Project has no Sheets at all.
 */
export function sheetToOpen(document: PlotDocument): string | null {
  if (document.lastOpenSheetId && findSheet(document, document.lastOpenSheetId)) {
    return document.lastOpenSheetId;
  }
  return allSheets(document)[0]?.id ?? null;
}

function kindForSection(letter: SectionLetter): SheetKind {
  return letter === "A" ? "cover" : "plan";
}

/** A new or duplicated Sheet takes the Section's next free number; gaps stay gaps. */
export function nextSheetId(document: PlotDocument, letter: SectionLetter): string {
  return nextFreeSheetId(document.sections, letter);
}

/** A Sheet Plot makes itself (a riser, a system diagram) takes the Section's lowest free number. */
export function autoSheetId(document: PlotDocument, letter: SectionLetter): string {
  return lowestFreeSheetId(document.sections, letter);
}

function createSheetOn(input: {
  document: PlotDocument;
  section: SectionLetter;
  id?: string;
  name?: string;
  buildingFloor?: number;
  now?: Date;
}): PlotDocument {
  const { document, section: letter } = input;
  if (!isSectionLetter(letter)) {
    throw new PlotDocumentError(`There is no Section ${letter}`);
  }
  let buildingFloor = 1;
  try {
    buildingFloor = requireBuildingFloor(input.buildingFloor ?? 1);
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Type a floor number.");
  }
  const id = input.id ?? nextSheetId(document, letter);
  const drawingTitle = input.name?.trim() ? input.name.trim() : `Page ${drawingNumber(id)}`;
  const sheet: Sheet = {
    id,
    name: drawingTitle,
    kind: kindForSection(letter),
    template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE),
    titleBlock: withSetWideTitle(
      emptyTitleBlock({ projectName: document.project.name, drawingTitle, template: EDC_ARCH_D_TEMPLATE }),
      titleSourceSheet(document)?.titleBlock,
    ),
    viewport: emptyViewport(),
    buildingFloor,
    notes: null,
    sheetTable: null,
    views: [],
    markers: [],
    shapes: [],
    layerStates: [],
  };
  // A new floor plan starts with Schneider's general notes in the upper right;
  // he deletes them per Sheet like any Notes frame. Jobs already made keep theirs.
  const placed = isFloorPlanSheet(sheet) ? withGeneralNotes(document, sheet) : sheet;
  return {
    ...document,
    project: { ...document.project, updatedAt: nowIso(input.now) },
    sections: document.sections.map((section) =>
      section.letter === letter ? { ...section, sheets: [...section.sheets, placed] } : section,
    ),
  };
}

function editTitleBlockOn(input: {
  document: PlotDocument;
  sheetId: string;
  edit: TitleBlockEdit;
  now?: Date;
}): PlotDocument {
  const current = findSheet(input.document, input.sheetId);
  if (!current) {
    throw new PlotDocumentError(`Page ${input.sheetId} is not in this Project`);
  }
  const titleBlock = applyTitleBlockEdit(current.titleBlock, input.edit);
  const name = input.edit.field === "drawingTitle" ? titleBlock.drawingTitle || current.name : current.name;
  // Site, address, Systems and the like are typed once for the set: a blank
  // Sheet takes the value, and every Sheet of the same building that read the
  // same as this one follows. A campus job's other building, or a Sheet he
  // typed differently, keeps its own.
  // A Sheet with its own site and address keeps them to itself, and never
  // takes the set's (Sheet.ownSite).
  const field = input.edit.field;
  const wide = isSetWideField(field) && !(isSiteField(field) && current.ownSite) ? field : null;
  const was = wide ? current.titleBlock[wide] : "";
  const building = current.building ?? "";
  // A building with its own site is one site: its other own-site Sheets that read the same follow this one, as
  // `sheet own-site` carries the whole building (blind test set 9 job 04 round 2: the site typed on B04 left B05).
  const key = (text: string | undefined): string => (text ?? "").trim().toLowerCase();
  const ownField = isSiteField(field) && current.ownSite && key(building) ? field : null;
  const follow = (sheet: Sheet): Sheet => {
    if (ownField && sheet.ownSite && key(sheet.building) === key(building)) {
      const own = sheet.titleBlock[ownField];
      if (own !== current.titleBlock[ownField] && own.trim() !== "") return sheet;
      return { ...sheet, titleBlock: { ...sheet.titleBlock, [ownField]: titleBlock[ownField] }, ...ownSiteBuilding(sheet, true, ownField, titleBlock[ownField]) };
    }
    if (!wide || (isSiteField(wide) && sheet.ownSite)) return sheet;
    const own = sheet.titleBlock[wide];
    // Only the site and address belong to a building; Systems and the company lines read the same across a
    // campus's buildings (Hazlet gap 5: Systems typed on B01 changed only B01 on a four-school job).
    // A Sheet of no building (the cover, the riser, a schedule) speaks for the set: every Sheet that read the same
    // follows it, of any building. A value a building's Sheet took while blank could not be changed or blanked
    // from the cover (NWR7, blind test 05: B03 kept the first address through every edit but its own).
    const same = own === was && (!isSiteField(wide) || !building.trim() || (sheet.building ?? "") === building);
    if (!same && own.trim() !== "") return sheet;
    return { ...sheet, titleBlock: { ...sheet.titleBlock, [wide]: titleBlock[wide] } };
  };
  return {
    ...input.document,
    project: { ...input.document.project, updatedAt: nowIso(input.now) },
    sections: input.document.sections.map((section) => ({
      ...section,
      sheets: section.sheets.map((sheet) =>
        sheet.id === input.sheetId ? { ...sheet, name, titleBlock, ...ownSiteBuilding(current, Boolean(current.ownSite), field, titleBlock.site) } : follow(sheet),
      ),
    })),
  };
}

/**
 * A Sheet with its own site is its own building unless he named one: its closets, paging zones and LENS stay
 * apart from the other sites' (Elmwood Park, hub job 132 gap 3: the second and third schools homed to the first
 * school's IDF until `sheet building` on each Sheet). The building follows the site while it read the same.
 */
function ownSiteBuilding(sheet: Sheet, own: boolean, field: string, site: string): { building?: string } {
  if (field !== "site" || !own) return {};
  const building = (sheet.building ?? "").trim();
  const name = site.trim();
  if (!name || (building && building !== sheet.titleBlock.site.trim())) return {};
  return building === name ? {} : { building: name };
}

/**
 * Turn a Sheet's own site and address on or off. On keeps what it prints now,
 * ready to type over. Off takes the set's again, from the first Sheet that
 * follows the set.
 */
function setSheetOwnSiteOn(document: PlotDocument, sheetId: string, own: boolean, now?: Date): PlotDocument {
  const current = requireSheet(document, sheetId);
  if (Boolean(current.ownSite) === own) return document;
  const { ownSite: _was, ...rest } = current;
  if (own) return updateSheet(document, sheetId, { ...rest, ownSite: true, ...ownSiteBuilding(current, true, "site", current.titleBlock.site) }, now);
  const source = titleSourceSheet({ ...document, sections: document.sections.map((section) => ({ ...section, sheets: section.sheets.filter((sheet) => sheet.id !== sheetId) })) });
  const titleBlock = source ? { ...current.titleBlock, site: source.titleBlock.site, address: source.titleBlock.address } : current.titleBlock;
  return updateSheet(document, sheetId, { ...rest, titleBlock }, now);
}

/** Put a Sheet in the issued set or take it out (a draft); see `Sheet.inSet`. */
function setSheetInSetOn(document: PlotDocument, sheetId: string, inSet: boolean, now?: Date): PlotDocument {
  const current = requireSheet(document, sheetId);
  if (!isAuthoredSheetKind(current.kind)) throw new PlotDocumentError(`${drawingNumber(current.id)} is an outside document, so it is never in the set`);
  if ((current.inSet !== false) === inSet) return document;
  const { inSet: _was, ...rest } = current;
  return updateSheet(document, sheetId, inSet ? rest : { ...rest, inSet: false }, now);
}

/** Turn a plan's north arrow (degrees clockwise from up), or hide or show it. */
/**
 * A closet's tag on a plan. A Sheet that has its tag gets it moved; another Sheet gets a tag of its own
 * beside the ones it has (the site aerial and the building's plan both show it, S21-7), unless that tag sits
 * on a plan of another floor or building, which it leaves. `only`: the tag moves here from every other Sheet.
 */
/** How near a route's end sits to a closet's spot to count as ending on it, paper inches. */
const ROUTE_END_ON_SPOT_IN = 0.06;

function placeClosetSpotOn(document: PlotDocument, closetId: string, sheetId: string, at: DrawPoint | undefined, only: boolean, label: DrawPoint | undefined, now?: Date, knee?: DrawPoint, aim?: DrawPoint, labelWidthIn?: number, riserAsked?: boolean): PlotDocument {
  const closet = (document.closets ?? []).find((item) => item.id === closetId);
  if (!closet) throw new PlotDocumentError("That closet is not in this job");
  let doc = document;
  const spots = closetSpotsOf(closet).filter((spot) => allSheets(doc).some((sheet) => sheet.id === spot.sheetId));
  // A riser tag (Mt Vernon gap 8) stays one when it is moved; asked for, it must stand on another floor of the closet's building.
  const onSheet = requireSheet(doc, sheetId);
  const pointOf = (spot: { readonly shapeId: string }) => closetTagPoint(onSheet.shapes.find((shape) => shape.id === spot.shapeId));
  // On a Sheet of several floors (floor-areas.ts) the tag stands on the floor of its spot, and the closet may have a
  // tag on each floor's part: its own tag on its floor, a riser tag on another (Bellmawr B01, blind test 02 round 3:
  // Burke's basement riser moved the MDF's first-floor tag). The tag here is the one on the same floor as the new spot.
  const plainSize = at ? closetSpotSize(closet, closetSpotPt(doc), closetSpotText(closet)) : null;
  const asked = at && plainSize ? { xIn: at.xIn + plainSize.widthIn / 2, yIn: at.yIn + plainSize.heightIn / 2 } : null;
  const floorKey = (p: { readonly xIn: number; readonly yIn: number }) => { const here = sheetAtSpot(onSheet, p); return `${here.buildingFloor}|${(here.building ?? "").trim().toLowerCase()}`; };
  const sameFloor = (spot: { readonly shapeId: string }): boolean => {
    if (!hasFloorAreas(onSheet) || !asked) return true;
    const point = pointOf(spot);
    return !point || floorKey(point) === floorKey(asked);
  };
  const here = (spot: { readonly sheetId: string; readonly shapeId: string }): boolean => spot.sheetId === sheetId && sameFloor(spot);
  // With no new spot, or a plain tag asked for, the tag already on this Sheet is the one that moves.
  const spotWas = spots.find(here) ?? (asked && riserAsked === true ? undefined : spots.find((spot) => spot.sheetId === sheetId && (!asked || spot.riser !== true)));
  const riser = riserAsked ?? (spotWas?.riser === true);
  const tagAt = asked ?? (spotWas ? pointOf(spotWas) : null);
  const target = tagAt ? sheetAtSpot(onSheet, tagAt) : onSheet;
  const otherBuilding = !!closet.building?.trim() && !!target.building?.trim() && !sameBuildingName(closet.building, target.building);
  if (riser && (otherBuilding || target.buildingFloor === closet.buildingFloor)) {
    throw new PlotDocumentError(`A riser tag goes on a plan of another floor of ${closet.name}'s building, where the riser passes; ${drawingNumber(sheetId)} is ${otherBuilding ? "another building" : `${closet.name}'s own floor`}.`);
  }
  // A tag left on a plan of another floor or building (the closet moved) moves with this one, as before.
  const gone = spots.filter((spot) => only || (spot.sheetId === sheetId ? spot === spotWas || (asked !== null && here(spot)) || (!riser && spot.riser !== true) : tagIsAway(closet, requireSheet(doc, spot.sheetId), spot)));
  // Words moved apart with no new spot: the tag on this Sheet keeps the spot it had, so no length moves.
  const was = label && !at ? spotWas : undefined;
  const held = was ? closetTagPoint(requireSheet(doc, sheetId).shapes.find((shape) => shape.id === was.shapeId)) : null;
  const words = riser ? riserSpotText(closet, target) : closetSpotText(closet);
  const size = closetSpotSize(closet, closetSpotPt(doc), words);
  const spotAt = held ? { xIn: held.xIn - size.widthIn / 2, yIn: held.yIn - size.heightIn / 2 } : at;
  if (label && !spotAt) throw new PlotDocumentError("Put the closet's tag on this Page first, or give the closet's spot too.");
  for (const spot of gone) doc = updateSheet(doc, spot.sheetId, withoutShape(requireSheet(doc, spot.sheetId), spot.shapeId), now);
  const before = spotWas;
  const from = before ? closetTagPoint(requireSheet(document, sheetId).shapes.find((shape) => shape.id === before.shapeId)) : null;
  const made = wrapDrawError(() => drawClosetSpot(requireSheet(doc, sheetId), closet, spotAt, closetSpotPt(doc), label, label ? knee : undefined, label ? aim : undefined, label ? labelWidthIn : undefined, words));
  // The tag redrawn on its own Sheet keeps its Shape id, so a script or a link that holds the id still finds it (look pass 16).
  const sameId = spotWas && gone.includes(spotWas) ? spotWas.shapeId : undefined;
  const drawn = sameId ? { shapeId: sameId, sheet: { ...made.sheet, shapes: made.sheet.shapes.map((shape) => (shape.id === made.shapeId ? { ...shape, id: sameId } : shape)) } } : made;
  // A drawn route that ended on the old spot ends on the new one: its length is read from its points, and
  // a moved closet left both St Leos home runs stopping at the old place (hub, 2026-11-12).
  const to = closetTagPoint(drawn.sheet.shapes.find((shape) => shape.id === drawn.shapeId));
  const moved = from && to && Math.hypot(to.xIn - from.xIn, to.yIn - from.yIn) > 1e-6 ? { from, to } : null;
  const on = (point: { readonly xIn: number; readonly yIn: number }) => moved !== null && Math.hypot(point.xIn - moved.from.xIn, point.yIn - moved.from.yIn) <= ROUTE_END_ON_SPOT_IN;
  const routes = moved ? (drawn.sheet.pathways ?? []).map((run) => {
    const last = run.points.length - 1;
    if (last < 1 || (!on(run.points[0]!) && !on(run.points[last]!))) return run;
    return { ...run, points: run.points.map((point, index) => ((index === 0 || index === last) && on(point) ? { ...point, xIn: moved.to.xIn, yIn: moved.to.yIn } : point)) };
  }) : null;
  doc = updateSheet(doc, sheetId, routes ? { ...drawn.sheet, pathways: routes } : drawn.sheet, now);
  // The first tag stays first: the Closets card and Search go to it.
  const kept = spots.filter((spot) => !gone.includes(spot));
  const fresh = { sheetId, shapeId: drawn.shapeId, ...(riser ? { riser: true as const } : {}) };
  const placed = spots[0] && !gone.includes(spots[0]) ? [...kept, fresh] : spots[0]?.sheetId === sheetId ? [fresh, ...kept] : [...kept, fresh];
  const closets = (doc.closets ?? []).map((item) => {
    if (item.id !== closetId) return item;
    // Shown on a plan, its place is known: the verify in field mark goes (links/types.ts).
    const { moreSpots: _more, verify: _verify, ...rest } = item;
    // A closet with no building, first shown on a Sheet that has its own site, is in that site's building: the
    // other schools' Devices stop homing to it (Elmwood Park, hub job 132 gap 3).
    const sheet = findSheet(doc, sheetId);
    const site = !(item.building ?? "").trim() && sheet?.ownSite ? (sheet.building ?? "").trim() : "";
    return { ...rest, ...(site ? { building: site } : {}), spot: placed[0]!, ...(placed.length > 1 ? { moreSpots: placed.slice(1) } : {}) };
  });
  // Two closets in two own-site buildings are two sites with their own networks: no backbone between the schools
  // (Elmwood Park, hub job 132 gap 3), as `riser sites separate` says. Set once; he can turn it off.
  // A job he said is one campus (`riser sites campus`) stays one: spotting its closets cut the fiber between its
  // buildings and dropped the Campus Backbone Riser (campus bughunt, Nov 17).
  const ownBuilding = (item: (typeof closets)[number]) => {
    const on = item.spot ? findSheet(doc, item.spot.sheetId) : undefined;
    return on?.ownSite && (item.building ?? "").trim() ? (item.building ?? "").trim().toLowerCase() : "";
  };
  const sites = new Set(closets.map(ownBuilding).filter(Boolean));
  const riserData = doc.riser ?? {};
  const separate = sites.size > 1 && !riserData.separateSites && !riserData.sharedCampus && closets.filter((item) => (item.building ?? "").trim()).every((item) => ownBuilding(item));
  return { ...doc, closets, ...(separate ? { riser: { ...riserData, separateSites: true as const } } : {}), selection: { kind: "pick", sheetId, items: [{ kind: "shape", id: drawn.shapeId }] } };
}

function setNorthArrowOn(document: PlotDocument, sheetId: string, deg: number | undefined, hidden: boolean | undefined, corner: FurnitureCorner | "lower-right" | undefined, shift: { readonly xIn: number; readonly yIn: number } | undefined, now?: Date, unknown?: boolean, onPlan?: boolean): PlotDocument {
  const current = requireSheet(document, sheetId);
  if (deg !== undefined && !Number.isFinite(deg)) throw new PlotDocumentError("Type the north arrow's angle in degrees.");
  if (corner !== undefined && corner !== "lower-right" && !FURNITURE_CORNERS.includes(corner)) throw new PlotDocumentError("Pick a corner: lower-right, lower-left, upper-left or upper-right.");
  const turn = deg === undefined ? (current.north?.deg ?? 0) : Math.round((((deg % 360) + 360) % 360) * 100) / 100;
  // North not known: the arrow is off and says why. An angle typed, or the arrow shown again, is a north found.
  const lost = unknown ?? (onPlan ? false : deg === undefined && hidden !== false && Boolean(current.north?.unknown));
  // The plan shows its own north arrow: Plot's stays off, so the set prints one. An angle typed, or --on, ends that.
  const own = onPlan ?? (deg === undefined && hidden !== false && !unknown && Boolean(current.north?.onPlan));
  const hide = lost || own || (hidden ?? (current.north?.unknown || current.north?.onPlan ? false : Boolean(current.north?.hidden)));
  const at = corner === undefined ? current.north?.corner : corner === "lower-right" ? undefined : corner;
  if (shift !== undefined && !(Number.isFinite(shift.xIn) && Number.isFinite(shift.yIn))) throw new PlotDocumentError("Type the shift as two numbers of inches, like -3,0.");
  // A new corner starts from that corner: the old shift was measured from the old one.
  const moved = shift ?? (corner === undefined ? current.north?.shift : undefined);
  const by = moved && (moved.xIn !== 0 || moved.yIn !== 0) ? { xIn: Math.round(moved.xIn * 100) / 100, yIn: Math.round(moved.yIn * 100) / 100 } : undefined;
  const { north: _was, ...rest } = current;
  const next: Sheet = turn === 0 && !hide && !at && !by ? rest : { ...rest, north: { deg: turn, ...(hide ? { hidden: true as const } : {}), ...(lost ? { unknown: true as const } : {}), ...(own && !lost ? { onPlan: true as const } : {}), ...(at ? { corner: at } : {}), ...(by ? { shift: by } : {}) } };
  return updateSheet(document, sheetId, next, now);
}

function updateSheet(document: PlotDocument, sheetId: string, given: Sheet, now?: Date): PlotDocument {
  // A hatch whose edges moved is traced again inside them (hatch-fill.ts, UI audit KAL-798 D#7).
  const before = given.shapes.length > 0 ? findSheet(document, sheetId) : undefined;
  const next = before && before !== given ? followBoundHatches(before, given) : given;
  // Only the Section that holds the Sheet is made anew, and none when the Sheet is as it was (a pick,
  // a note let go on the way to another Sheet): new Sections around the same Sheets read as another
  // job, and each row picked in a schedule worked all 13 schedules out again, 0.3 s a click on 498 Devices.
  let changed = false;
  const sections = document.sections.map((section) => {
    const at = section.sheets.findIndex((sheet) => sheet.id === sheetId);
    if (at < 0 || section.sheets[at] === next) return section;
    changed = true;
    return { ...section, sheets: section.sheets.map((sheet) => (sheet.id === sheetId ? next : sheet)) };
  });
  return {
    ...document,
    project: { ...document.project, updatedAt: nowIso(now) },
    sections: changed ? sections : document.sections,
  };
}

/** A match line's partner on the Sheet it points to, in the same undo step (match-line-actions.ts). */
function withPartnerOf(document: PlotDocument, sheetId: string, shapeId: string, now?: Date): PlotDocument {
  const from = findSheet(document, sheetId);
  const shape = from?.shapes.find((item) => item.id === shapeId);
  const targetId = shape?.geom.kind === "matchline" ? shape.geom.targetSheetId : null;
  const target = targetId ? findSheet(document, targetId) : undefined;
  if (!from || !shape || !target) return document;
  const next = withMatchLinePartner(from, shape, target);
  return next === target ? document : updateSheet(document, target.id, next, now);
}

function requireSheet(document: PlotDocument, sheetId: string): Sheet {
  const current = findSheet(document, sheetId);
  if (!current) {
    throw new PlotDocumentError(`Page ${sheetId} is not in this Project`);
  }
  return current;
}

function placeUnderlayOn(input: {
  document: PlotDocument;
  sheetId: string;
  source: PlaceUnderlayInput;
  now?: Date;
}): PlotDocument {
  const current = requireSheet(input.document, input.sheetId);
  // Placing the plan again keeps its crop when the page is the same size (a revised sheet of the set).
  const old = current.viewport.underlay;
  const keepClip = !input.source.clip && old?.clip && sameUnderlaySize(old.source, { width: input.source.sourceWidth, height: input.source.sourceHeight }) ? { clip: old.clip } : {};
  let underlay: Underlay;
  try {
    underlay = buildUnderlay({
      ...input.source,
      ...keepClip,
      viewport: viewportBoxInches(current),
    });
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Plot can't place the floor plan");
  }
  if (old && input.source.keepBox) {
    return updateSheet(input.document, input.sheetId, { ...current, viewport: { ...current.viewport, underlay: inOldBox(old, underlay) } }, input.now);
  }
  // A plan with no scale placed again at its printed scale (same page, now with placeAt): the scale he said yes to
  // wins over keeping the old fit, and everything drawn on the plan rides to where the page lands. It used to keep
  // the fitted, unscaled plan and say nothing.
  if (old && !old.pageScales.length && underlay.pageScales.length && input.source.keepScale !== true
    && sameUnderlaySize(old.source, underlay.source) && !isLayerLocked(current.layerStates, old.layerId)) {
    let doc = input.document;
    const k = underlay.placement.widthIn / old.placement.widthIn;
    if (Math.abs(k - 1) > 1e-6) doc = resizePlanOn(doc, input.sheetId, { k, pivot: { xIn: old.placement.xIn, yIn: old.placement.yIn } }, input.now);
    const rode = requireSheet(doc, input.sheetId).viewport.underlay!.placement;
    const dx = underlay.placement.xIn - rode.xIn;
    const dy = underlay.placement.yIn - rode.yIn;
    if (Math.hypot(dx, dy) > 1e-6) doc = movePlanOn(doc, input.sheetId, dx, dy, input.now);
    const after = requireSheet(doc, input.sheetId);
    const look = old.display ? { display: old.display } : {};
    return updateSheet(doc, input.sheetId, { ...after, viewport: { drawingScale: underlay.pageScales[0]!.label, underlay: { ...underlay, ...look, layerId: old.layerId } } }, input.now);
  }
  // Replacing a plan with a page of the same size keeps its Drawing Scale (audit 6).
  const carried = current.viewport.underlay ? carryUnderlayScale(current.viewport.underlay, underlay, input.source.keepScale) : null;
  return updateSheet(
    input.document,
    input.sheetId,
    { ...current, viewport: carried ?? { drawingScale: underlay.pageScales[0]?.label ?? null, underlay } },
    input.now,
  );
}

function nudgeUnderlayOn(input: {
  document: PlotDocument;
  sheetId: string;
  xIn: number;
  yIn: number;
  now?: Date;
}): PlotDocument {
  const current = requireSheet(input.document, input.sheetId);
  if (!current.viewport.underlay) {
    throw new PlotDocumentError(`Page ${input.sheetId} has no floor plan to move`);
  }
  if (isLayerLocked(current.layerStates, current.viewport.underlay.layerId)) {
    throw new PlotDocumentError("The floor plan is locked on this Page");
  }
  let underlay: Underlay;
  try {
    underlay = nudgeUnderlayPlacement(current.viewport.underlay, input.xIn, input.yIn);
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Plot can't move the floor plan");
  }
  const moved = { ...current, viewport: { ...current.viewport, underlay } };
  return updateSheet(input.document, input.sheetId, moved, input.now);
}

function movePlanOn(document: PlotDocument, sheetId: string, dxIn: number, dyIn: number, now?: Date): PlotDocument {
  const current = requireSheet(document, sheetId);
  let moved: { sheet: Sheet; devices: Device[] };
  try {
    moved = movePlanContents({ sheet: current, devices: document.devices, dxIn, dyIn });
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Plot can't move the plan");
  }
  return withDevices(updateSheet(document, sheetId, moved.sheet, now), moved.devices, now);
}

/** The plan and everything on it `k` times as large about `pivot`. */
function resizedPlan(current: Sheet, devices: readonly Device[], k: number, pivot: { readonly xIn: number; readonly yIn: number }): { sheet: Sheet; devices: Device[] } {
  const underlay = current.viewport.underlay!;
  const scaled = scalePlanContents({ sheet: current, devices, k, pivot });
  const p = underlay.placement;
  // A plan with a scale keeps it true: the same floor on more paper reads at a larger scale.
  const scales = underlay.pageScales.map((scale) => {
    const paperInPerWorldIn = scale.paperInPerWorldIn * k;
    return { ...scale, paperInPerWorldIn, label: formatDrawingScale(paperInPerWorldIn) };
  });
  const own = scales.find((scale) => scale.page === underlay.source.page);
  const sheet: Sheet = {
    ...scaled.sheet,
    viewport: {
      drawingScale: own ? own.label : current.viewport.drawingScale,
      underlay: { ...underlay, pageScales: scales, placement: { xIn: pivot.xIn + (p.xIn - pivot.xIn) * k, yIn: pivot.yIn + (p.yIn - pivot.yIn) * k, widthIn: p.widthIn * k, heightIn: p.heightIn * k } },
    },
  };
  return { sheet, devices: scaled.devices };
}

function resizePlanOn(document: PlotDocument, sheetId: string, by: { k?: number; fit?: true; pivot?: { readonly xIn: number; readonly yIn: number } }, now?: Date): PlotDocument {
  const current = requireSheet(document, sheetId);
  const underlay = current.viewport.underlay;
  if (!underlay) throw new PlotDocumentError("Place a floor plan before you resize it");
  if (isLayerLocked(current.layerStates, underlay.layerId)) throw new PlotDocumentError("The floor plan's Layer is locked. Unlock it to resize the plan.");
  const shown = shownPlacement(underlay);
  const view = viewportBoxInches(current);
  const k = by.fit ? Math.min(view.w / shown.widthIn, view.h / shown.heightIn) : by.k;
  if (k === undefined || !Number.isFinite(k) || !(k > 0)) throw new PlotDocumentError("Resize the plan by a number over 0, like 1.25.");
  if (by.pivot && !(Number.isFinite(by.pivot.xIn) && Number.isFinite(by.pivot.yIn))) throw new PlotDocumentError("Type the point to resize about as two numbers of inches.");
  const middle = { xIn: shown.xIn + shown.widthIn / 2, yIn: shown.yIn + shown.heightIn / 2 };
  const pivot = by.fit ? middle : (by.pivot ?? middle);
  const resized = resizedPlan(current, document.devices, k, pivot);
  // Fit centers the part that shows in the Viewport; everything on the plan slides with it.
  const centered = by.fit ? movePlanContents({ ...resized, dxIn: view.w / 2 - middle.xIn, dyIn: view.h / 2 - middle.yIn }) : resized;
  return withDevices(updateSheet(document, sheetId, centered.sheet, now), centered.devices, now);
}

/**
 * The view he left an unlocked Viewport at becomes what prints (AutoCAD). A view change moves
 * everything on the plan together, so a locked Layer goes with it too: locks guard edits, and the
 * plan under a locked Layer did not move relative to it. Cable lengths do not change: the plan's
 * scale grows by the same amount as every distance on it.
 */
export function projectPlanView(document: PlotDocument, current: Sheet, view: { zoom: number; xIn: number; yIn: number }) {
  const { zoom: k, xIn, yIn } = view;
  if (![k, xIn, yIn].every(Number.isFinite) || !(k > 0)) throw new PlotDocumentError("The Viewport's view needs a zoom over 0 and a real spot.");
  if (Math.abs(k - 1) < 1e-9 && Math.abs(xIn) < 1e-9 && Math.abs(yIn) < 1e-9) return { sheet: current, devices: document.devices };
  const free: Sheet = { ...current, layerStates: [] };
  const origin = { xIn: 0, yIn: 0 };
  const scaled = Math.abs(k - 1) < 1e-9 ? { sheet: free, devices: [...document.devices] } : scalePlanContents({ sheet: free, devices: document.devices, k, pivot: origin });
  const underlay = current.viewport.underlay;
  let viewport = current.viewport;
  if (underlay && Math.abs(k - 1) >= 1e-9) {
    const scales = underlay.pageScales.map((scale) => {
      const paperInPerWorldIn = scale.paperInPerWorldIn * k;
      return { ...scale, paperInPerWorldIn, label: formatDrawingScale(paperInPerWorldIn) };
    });
    const own = scales.find((scale) => scale.page === underlay.source.page);
    const p = underlay.placement;
    viewport = {
      ...viewport,
      drawingScale: own ? own.label : viewport.drawingScale,
      underlay: { ...underlay, pageScales: scales, placement: { ...p, xIn: p.xIn * k, yIn: p.yIn * k, widthIn: p.widthIn * k, heightIn: p.heightIn * k } },
    };
  } else if (!underlay && Math.abs(k - 1) >= 1e-9 && viewport.drawingScale) {
    // A plan drawn by hand keeps its typed scale true the same way.
    const typed = scaleOfLabel(viewport.drawingScale);
    if (typed && typed > 0) viewport = { ...viewport, drawingScale: formatDrawingScale(typed * k) };
  }
  const resized: Sheet = { ...scaled.sheet, viewport };
  const moved = (Math.abs(xIn) >= 1e-9 || Math.abs(yIn) >= 1e-9) && planCanMove(resized, scaled.devices)
    ? movePlanContents({ sheet: resized, devices: scaled.devices, dxIn: xIn, dyIn: yIn })
    : { sheet: resized, devices: scaled.devices };
  return { sheet: { ...moved.sheet, layerStates: current.layerStates }, devices: moved.devices };
}

function setPlanViewOn(document: PlotDocument, sheetId: string, view: { zoom: number; xIn: number; yIn: number }, now?: Date): PlotDocument {
  const current = requireSheet(document, sheetId);
  const projected = projectPlanView(document, current, view);
  if (projected.sheet === current) return document;
  return withDevices(updateSheet(document, sheetId, projected.sheet, now), projected.devices, now);
}

function turnPlanOn(document: PlotDocument, sheetId: string, deg: 90 | -90, bytes: { readonly bytesBase64: string; readonly scanBase64?: string }, fit: boolean, now?: Date): PlotDocument {
  const { bytesBase64, scanBase64 } = bytes;
  const current = requireSheet(document, sheetId);
  if (deg !== 90 && deg !== -90) throw new PlotDocumentError("Rotate the plan 90° one way or the other");
  if (typeof bytesBase64 !== "string" || bytesBase64.length === 0) throw new PlotDocumentError("The turned floor plan is missing");
  const cameras = new Set(document.stencil.blocks.filter((block) => block.figure === "camera").map((block) => block.id));
  let turned: { sheet: Sheet; devices: Device[] };
  try {
    turned = turnPlanContents({ sheet: current, devices: document.devices, deg, bytesBase64, ...(scanBase64 ? { scanBase64 } : {}), isCamera: (device) => cameras.has(device.blockId) });
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Plot can't rotate the plan");
  }
  const refit = fit ? turnRefit({ before: { sheet: current, devices: document.devices }, after: turned, paper: document.printPaper === "ansiB" ? "half" : "arch-d" }) : null;
  if (refit) {
    if (Math.abs(refit.k - 1) > 1e-9) turned = resizedPlan(turned.sheet, turned.devices, refit.k, refit.about);
    if (Math.hypot(refit.dxIn, refit.dyIn) > 1e-9) turned = movePlanContents({ ...turned, dxIn: refit.dxIn, dyIn: refit.dyIn });
  }
  return withDevices(updateSheet(document, sheetId, turned.sheet, now), turned.devices, now);
}

function calibrateDrawingScaleOn(input: {
  document: PlotDocument;
  sheetId: string;
  calibration: CalibrateDrawingScaleInput;
  now?: Date;
}): PlotDocument {
  const current = requireSheet(input.document, input.sheetId);
  if (!current.viewport.underlay) {
    throw new PlotDocumentError("Place a floor plan before you set Drawing Scale");
  }
  const paper = current.template.paper;
  const titleBlock = current.titleBlock;
  let calibrated: { underlay: Underlay; label: string; pages: readonly number[] };
  try {
    calibrated = applyCalibrationToUnderlay(current.viewport.underlay, input.calibration);
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Plot can't set the Drawing Scale");
  }
  if (current.template.paper.widthIn !== paper.widthIn || current.template.paper.heightIn !== paper.heightIn) {
    throw new PlotDocumentError("Drawing Scale must not change the paper");
  }
  if (current.titleBlock !== titleBlock) {
    throw new PlotDocumentError("Drawing Scale must not change the title block");
  }

  const appliesHere = calibrated.pages.includes(current.viewport.underlay.source.page);
  // A snap resizes the plan; every Device, run, Marker and Shape on it goes with it (S3).
  const k = calibrated.underlay.placement.widthIn / current.viewport.underlay.placement.widthIn;
  const snapped =
    input.calibration.snapTo !== undefined && Number.isFinite(k) && Math.abs(k - 1) > 1e-9
      ? scalePlanContents({
          sheet: current,
          devices: input.document.devices,
          k,
          pivot: snapPivot(input.calibration),
        })
      : { sheet: current, devices: null };
  let next = updateSheet(
    snapped.devices ? withDevices(input.document, snapped.devices, input.now) : input.document,
    input.sheetId,
    {
      ...snapped.sheet,
      viewport: {
        drawingScale: appliesHere ? calibrated.label : current.viewport.drawingScale,
        underlay: { ...calibrated.underlay, pageScales: calibrated.underlay.pageScales.map((scale) => (scale.page === current.viewport.underlay!.source.page ? { ...scale, own: true as const } : scale)) },
      },
    },
    input.now,
  );

  for (const sheet of allSheets(next)) {
    if (sheet.id === input.sheetId) {
      continue;
    }
    const underlay = sheet.viewport.underlay;
    if (!underlay || !sameUnderlaySource(underlay.source, calibrated.underlay.source)) {
      continue;
    }
    if (!calibrated.pages.includes(underlay.source.page)) {
      continue;
    }
    // Two crops of one page that do not meet are two drawings, such as a floor plan and an aerial on one
    // design page: a Sheet that already has its own scale keeps it. Scaling the aerial on B02 rescaled the
    // plan on B01 to 1" = 113'-9 7/8" and stretched every run on it, with no word (Rocket Sports gap 1).
    // Crops that overlap only at their edges are two drawings too, once each has its own scale: a System Surveyor page
    // with a basement plan at 3/16" beside floor 2 at 1/8", cropped with a margin, lost B03's scale when B04 was set
    // (Great Meadows and Paterson, hub jobs 163 gap 9 and 164 gap 1). A floor cut in two still shares its scale,
    // as the second piece never had a scale measured on it.
    const theirs = underlay.pageScales.find((scale) => scale.page === underlay.source.page);
    if (theirs && keepsOwnScale({ underlay, theirs, mine: current.viewport.underlay, calibrated: calibrated.underlay })) {
      continue;
    }
    // The page is one drawing, so its scale carries to every Sheet that shows it, at that Sheet's own size:
    // a snap resizes this Sheet alone, and a floor cut over Sheets may show its pieces at two sizes. The
    // others took this Sheet's label unresized, and their lengths then read wrong (South Amboy B01 split
    // at 3/64" beside 1/32" Sheets of the same page, Nov 10).
    const ratio = underlay.placement.widthIn / calibrated.underlay.placement.widthIn;
    const sameSize = !Number.isFinite(ratio) || Math.abs(ratio - 1) < 1e-6;
    const scales = sameSize
      ? calibrated.underlay.pageScales
      : withPageScales(underlay, calibrated.underlay.pageScales.filter((scale) => calibrated.pages.includes(scale.page)).map((scale) => {
          const paperInPerWorldIn = scale.paperInPerWorldIn * ratio;
          return { ...scale, paperInPerWorldIn, label: formatDrawingScale(paperInPerWorldIn) };
        })).pageScales;
    // A carried scale is not this Sheet's own measure, except on pages it did not take.
    const copied = { ...underlay, pageScales: scales.map((scale) => (calibrated.pages.includes(scale.page) ? withoutOwn(scale) : scale)) };
    const label = scales.find((scale) => scale.page === underlay.source.page)?.label ?? calibrated.label;
    next = updateSheet(
      next,
      sheet.id,
      {
        ...sheet,
        viewport: { drawingScale: label, underlay: copied },
      },
      input.now,
    );
  }

  const after = requireSheet(next, input.sheetId);
  if (after.template.paper.widthIn !== 36 || after.template.paper.heightIn !== 24) {
    throw new PlotDocumentError("Drawing Scale must not change Arch D paper");
  }
  if (JSON.stringify(after.titleBlock) !== JSON.stringify(current.titleBlock)) {
    throw new PlotDocumentError("Drawing Scale must not change the title block");
  }
  return next;
}

/**
 * Another Sheet of the same PDF page keeps the scale it has when it shows another drawing on that page.
 * The tell: before this step the two Sheets read the page at different real sizes (a 3/16" basement beside a 1/8"
 * floor, both placed at their printed scales), or one shows the whole page and has a scale measured on it while the
 * other shows a crop. Great Meadows B03 and Paterson B01 still lost theirs this way (hub jobs 163 gap 9, 164 gap 1).
 */
function keepsOwnScale(input: { underlay: Underlay; theirs: UnderlayPageScale; mine: Underlay; calibrated: Underlay }): boolean {
  const { underlay, theirs, mine, calibrated } = input;
  const before = mine.pageScales.find((scale) => scale.page === underlay.source.page);
  if (before && Math.abs((underlay.placement.widthIn / theirs.paperInPerWorldIn) / (mine.placement.widthIn / before.paperInPerWorldIn) - 1) > 0.05) return true;
  if (!underlay.clip || !calibrated.clip) return Boolean(theirs.own) && Boolean(underlay.clip) !== Boolean(calibrated.clip);
  return !clipsMeet(underlay.clip, calibrated.clip) || (!clipsShare(underlay.clip, calibrated.clip) && Boolean(theirs.own));
}

function withoutOwn(scale: UnderlayPageScale): UnderlayPageScale {
  const { own: _own, ...rest } = scale;
  return rest;
}

/** Two crops that are mostly the same part of the page: they overlap by half the smaller crop or more. */
function clipsShare(a: UnderlayClip, b: UnderlayClip): boolean {
  if (!clipsMeet(a, b)) return false;
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  const area = (c: UnderlayClip) => Math.max(0, c.x1 - c.x0) * Math.max(0, c.y1 - c.y0);
  const smaller = Math.min(area(a), area(b));
  return smaller <= 0 || (w * h) / smaller >= 0.5;
}

/** Two crops of a page that share some of it (edges that touch count, as a floor cut in two does). */
function clipsMeet(a: UnderlayClip, b: UnderlayClip): boolean {
  return a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;
}

function pruneDocument(document: PlotDocument): PlotDocument {
  const groups = pruneGroups({
    groups: document.groups,
    devices: document.devices,
    sheets: allSheets(document),
  });
  const sheetId = selectionSheetId(document.selection);
  const sheet = sheetId ? findSheet(document, sheetId) : undefined;
  let selection = pruneSelection(document.selection, sheet);
  if (selection.kind === "pick") {
    const deviceIds = new Set(document.devices.map((device) => device.id));
    selection = selectionOfItems(
      selection.sheetId,
      selection.items.filter((item) => item.kind !== "device" || deviceIds.has(item.id)),
    );
    selection = pruneSelection(selection, sheet);
  }
  return { ...document, groups, selection };
}

function hasPatchingSheets(document: PlotDocument): boolean {
  return document.sections.some((section) => section.sheets.some((sheet) => isPatchingSheet(sheet)));
}

/**
 * Keeps Patching Sheets in step with the Devices once he has put the schedule
 * on Sheets. Looking at the schedule never adds a Sheet; only
 * `buildPatchingSchedule` (Put on Sheets) does.
 */
function patchingSectionsOf(document: PlotDocument, on: boolean): PlotDocument["sections"] {
  return buildPatchingScheduleOn({
    ...document,
    projectName: document.project.name,
  }, on) as PlotDocument["sections"];
}

function withPatchingSheets(document: PlotDocument): PlotDocument {
  // Held (a drag's frame, a quick edit on the plan): these pages wait with the rest for `settleDragPages`. Every
  // Device's closet was worked out for them first, 20 of a drop's 45 ms on the two-story sample.
  if (drawnHeld > 0) return document;
  // Slice 12: the Patching Schedule is automatic, in Section D once it has a row, until he takes it off the set.
  // Short, it prints on a Section G schedule Sheet and has no page of its own (set-schedules/sheets.ts, `patchingRide`).
  // Whether it does is settled once, at the end of the step (`patchingRideInStep`): here a short one that has no Sheet yet waits for that.
  const on = patchingInSet(document) && (hasPatchingSheets(document) || !patchingMayRide(document));
  if (!on && !hasPatchingSheets(document)) {
    return document;
  }
  return {
    ...document,
    sections: buildPatchingScheduleOn({
      ...document,
      projectName: document.project.name,
    }, on) as PlotDocument["sections"],
  };
}

function buildPatchingOn(document: PlotDocument, now?: Date): PlotDocument {
  return pruneDocument({
    ...document,
    project: { ...document.project, updatedAt: nowIso(now) },
    sections: buildPatchingScheduleOn({
      ...document,
      projectName: document.project.name,
    }) as PlotDocument["sections"],
  });
}

function withDevices(
  document: PlotDocument,
  devices: readonly Device[],
  now?: Date,
  extra?: { deviceDeleteMode?: DeviceDeleteMode },
): PlotDocument {
  const fieldGone = goneForField(document, devices);
  return withPatchingSheets(
    pruneDocument({
      ...document,
      ...(fieldGone === document.fieldGone ? {} : { fieldGone }),
      project: { ...document.project, updatedAt: nowIso(now) },
      // A Panel or switch that names a Device by tag follows a renamed tag (tag-refs.ts).
      devices: withTagRefsFollowing(document.devices, devices),
      deviceDeleteMode: extra?.deviceDeleteMode ?? document.deviceDeleteMode,
    }),
  );
}

function wrapDeviceError<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "Block action failed");
  }
}

function wrapNotesError<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    if (error instanceof PlotDocumentError) {
      throw error;
    }
    throw new PlotDocumentError(error instanceof Error ? error.message : "Keynotes action failed");
  }
}

function wrapSelectError<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    if (error instanceof PlotDocumentError) {
      throw error;
    }
    throw new PlotDocumentError(error instanceof Error ? error.message : "Select action failed");
  }
}

function wrapDrawError<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    if (error instanceof PlotDocumentError) {
      throw error;
    }
    throw new PlotDocumentError(error instanceof Error ? error.message : "Draw action failed");
  }
}

function withSelection(document: PlotDocument, selection: PlotSelection, now?: Date): PlotDocument {
  const sheetId = selectionSheetId(selection);
  const sheet = sheetId ? findSheet(document, sheetId) : undefined;
  return pruneDocument({
    ...document,
    project: { ...document.project, updatedAt: nowIso(now) },
    selection: pruneSelection(selection, sheet),
  });
}

function selectItemsOn(input: {
  document: PlotDocument;
  sheetId: string;
  items: readonly PickItem[];
  member?: boolean;
  now?: Date;
}): PlotDocument {
  requireSheet(input.document, input.sheetId);
  const items = input.member ? input.items : expandGroups(input.document.groups, input.items);
  return withSelection(input.document, selectionOfItems(input.sheetId, items), input.now);
}

function selectGeometryOn(input: {
  document: PlotDocument;
  sheetId: string;
  items: readonly PickItem[];
  now?: Date;
}): PlotDocument {
  requireSheet(input.document, input.sheetId);
  return withSelection(input.document, selectionOfItems(input.sheetId, input.items), input.now);
}

function layerIdOfItem(document: PlotDocument, sheet: Sheet, item: PickItem): string | null {
  if (item.kind === "device") {
    const device = document.devices.find((entry) => entry.id === item.id);
    return device ? lockLayerOf(sheet.layerStates, device) : null;
  }
  if (item.kind === "shape") {
    return sheet.shapes.find((shape) => shape.id === item.id)?.layerId ?? null;
  }
  if (item.kind === "note") {
    return sheet.notes?.layerId ?? null;
  }
  if (item.kind === "pathway") {
    return sheet.pathways?.find((pathway) => pathway.id === item.id)?.layerId ?? null;
  }
  return sheet.markers.find((marker) => marker.id === item.id)?.layerId ?? null;
}

function eraseAtOn(input: {
  document: PlotDocument;
  sheetId: string;
  xIn: number;
  yIn: number;
  now?: Date;
}): PlotDocument {
  const sheet = requireSheet(input.document, input.sheetId);
  const hit = wrapSelectError(() =>
    hitAt({
      sheet,
      devices: input.document.devices,
      xIn: input.xIn,
      yIn: input.yIn,
      kinds: ["shape", "device"],
    }),
  );
  if (!hit) {
    throw new PlotDocumentError("Erase an Annotation or Block");
  }
  wrapSelectError(() =>
    assertUnlocked({ sheet, layers: input.document.layers, layerId: hit.layerId, verb: "erase" }),
  );
  if (hit.item.kind === "shape") {
    return pruneDocument(
      updateSheet(input.document, input.sheetId, wrapSelectError(() => deleteShapeOn(sheet, hit.item.id)), input.now),
    );
  }
  return deleteDeviceActionOn({ document: input.document, deviceId: hit.item.id, now: input.now });
}

function deleteSelectionOn(input: {
  document: PlotDocument;
  mode?: DeviceDeleteMode;
  now?: Date;
}): PlotDocument {
  const items = selectionItems(input.document.selection);
  const sheetId = selectionSheetId(input.document.selection);
  if (items.length === 0 || !sheetId) {
    throw new PlotDocumentError("Pick something to delete");
  }
  const sheet = requireSheet(input.document, sheetId);
  for (const item of items) {
    const layerId = layerIdOfItem(input.document, sheet, item);
    if (layerId) {
      wrapSelectError(() =>
        assertUnlocked({ sheet, layers: input.document.layers, layerId, verb: "delete" }),
      );
    }
  }
  let next = input.document;
  let currentSheet = requireSheet(next, sheetId);
  const noteIds = new Set(items.filter((item) => item.kind === "note").map((item) => item.id));
  for (const item of items) {
    if (item.kind === "shape" && currentSheet.shapes.some((shape) => shape.id === item.id)) {
      currentSheet = wrapSelectError(() => deleteShapeOn(currentSheet, item.id));
      next = updateSheet(next, sheetId, currentSheet, input.now);
    }
  }
  for (const item of items) {
    if (item.kind === "pathway" && currentSheet.pathways?.some((pathway) => pathway.id === item.id)) {
      currentSheet = wrapSelectError(() => deletePathwayOn(currentSheet, item.id));
      next = updateSheet(next, sheetId, currentSheet, input.now);
    }
  }
  for (const item of items) {
    if (item.kind === "note" && currentSheet.notes && currentSheet.notes.notes.some((note) => note.id === item.id)) {
      currentSheet = wrapNotesError(() => deleteNoteOn(currentSheet, item.id));
      next = updateSheet(next, sheetId, currentSheet, input.now);
    }
  }
  for (const item of items) {
    if (item.kind !== "marker") {
      continue;
    }
    if (noteIds.has(currentSheet.markers.find((marker) => marker.id === item.id)?.noteId ?? "")) {
      continue;
    }
    if (currentSheet.markers.some((marker) => marker.id === item.id)) {
      currentSheet = wrapNotesError(() => deleteMarkerOn(currentSheet, item.id));
      next = updateSheet(next, sheetId, currentSheet, input.now);
    }
  }
  const deviceIds = items.filter((item) => item.kind === "device").map((item) => item.id);
  const devices = next.devices
    .filter((device) => deviceIds.includes(device.id))
    .sort((left, right) => right.sequence - left.sequence);
  for (const device of devices) {
    next = deleteDeviceActionOn({
      document: next,
      deviceId: device.id,
      mode: input.mode ?? next.deviceDeleteMode,
      now: input.now,
    });
  }
  return pruneDocument({
    ...next,
    project: { ...next.project, updatedAt: nowIso(input.now) },
    selection: emptySelection(),
  });
}

function resizeDeviceActionOn(input: {
  document: PlotDocument;
  deviceId: string;
  widthIn: number;
  heightIn: number;
  center?: { xIn: number; yIn: number };
  now?: Date;
}): PlotDocument {
  const device = input.document.devices.find((item) => item.id === input.deviceId);
  if (!device || device.placement.kind !== "placed") {
    throw new PlotDocumentError("Resize a Block that is on this Page");
  }
  const sheet = requireSheet(input.document, device.placement.sheetId);
  const devices = wrapSelectError(() =>
    resizeDeviceOn({
      devices: input.document.devices,
      sheet,
      deviceId: input.deviceId,
      widthIn: input.widthIn,
      heightIn: input.heightIn,
      ...(input.center ? { center: input.center } : {}),
    }),
  );
  return withDevices(input.document, devices, input.now);
}

function resizeBlockActionOn(input: {
  document: PlotDocument;
  sheetId: string;
  blockId: string;
  widthIn: number;
  heightIn: number;
  now?: Date;
}): PlotDocument {
  const sheet = requireSheet(input.document, input.sheetId);
  const beforeTitle = JSON.stringify(sheet.titleBlock);
  const beforeNotes = JSON.stringify(sheet.notes);
  const beforeUnderlay = JSON.stringify(sheet.viewport.underlay?.placement ?? null);
  const devices = wrapSelectError(() =>
    resizeBlockOnSheetOn({
      devices: input.document.devices,
      sheet,
      blockId: input.blockId,
      widthIn: input.widthIn,
      heightIn: input.heightIn,
    }),
  );
  const after = requireSheet({ ...input.document, devices }, input.sheetId);
  if (JSON.stringify(after.titleBlock) !== beforeTitle) {
    throw new PlotDocumentError("Resize must not move the title block");
  }
  if (JSON.stringify(after.notes) !== beforeNotes) {
    throw new PlotDocumentError("Resize must not move Keynotes");
  }
  if (JSON.stringify(after.viewport.underlay?.placement ?? null) !== beforeUnderlay) {
    throw new PlotDocumentError("Resize must not move the Underlay");
  }
  return withDevices(input.document, devices, input.now);
}

function resizeRatioActionOn(input: {
  document: PlotDocument;
  sheetId: string;
  ratio: number;
  now?: Date;
}): PlotDocument {
  const sheet = requireSheet(input.document, input.sheetId);
  const beforeTitle = JSON.stringify(sheet.titleBlock);
  const beforeNotes = JSON.stringify(sheet.notes);
  const beforeUnderlay = JSON.stringify(sheet.viewport.underlay?.placement ?? null);
  const result = wrapSelectError(() =>
    resizeSheetByRatioOn({ devices: input.document.devices, sheet, ratio: input.ratio }),
  );
  if (JSON.stringify(result.sheet.titleBlock) !== beforeTitle) {
    throw new PlotDocumentError("Resize must not move the title block");
  }
  if (JSON.stringify(result.sheet.notes) !== beforeNotes) {
    throw new PlotDocumentError("Resize must not move Keynotes");
  }
  if (JSON.stringify(result.sheet.viewport.underlay?.placement ?? null) !== beforeUnderlay) {
    throw new PlotDocumentError("Resize must not move the Underlay");
  }
  return pruneDocument({
    ...updateSheet(input.document, input.sheetId, result.sheet, input.now),
    devices: result.devices,
  });
}

function setSheetLayerOn(input: {
  document: PlotDocument;
  sheetId: string;
  layerId: string;
  hidden?: boolean;
  locked?: boolean;
  now?: Date;
}): PlotDocument {
  const sheet = requireSheet(input.document, input.sheetId);
  wrapSelectError(() => requireLayer(input.document.layers, input.layerId));
  const next = updateSheet(
    input.document,
    input.sheetId,
    { ...sheet, layerStates: setLayerStateOn(sheet.layerStates, input.layerId, input) },
    input.now,
  );
  return input.hidden === true ? dropHiddenPicks(next, input.now) : next;
}

/**
 * A Layer that is hidden lets go of what was picked on it, as AutoCAD does when a layer is frozen.
 * The pick used to stay: the arrows still moved a Device he could no longer see, and Delete still
 * asked about it (broken-feel audit, 2026-11-10). A locked Layer keeps its pick: its things can
 * still be picked to read their card, and the edits themselves refuse (assertUnlocked).
 */
function dropHiddenPicks(document: PlotDocument, now?: Date): PlotDocument {
  const selection = document.selection;
  const sheet = selection.kind === "none" ? undefined : findSheet(document, selection.sheetId);
  if (selection.kind === "none" || !sheet) return document;
  const items = selectionItems(selection);
  const kept = items.filter((item) => {
    const layerId = layerIdOfItem(document, sheet, item);
    return !layerId || !isLayerHidden(sheet.layerStates, layerId);
  });
  return kept.length === items.length ? document : withSelection(document, selectionOfItems(sheet.id, kept), now);
}

function withSheetSelection(
  document: PlotDocument,
  sheetId: string,
  now: Date | undefined,
  work: (sheet: Sheet) => { sheet: Sheet; selection?: PlotSelection },
): PlotDocument {
  const current = requireSheet(document, sheetId);
  const result = wrapNotesError(() => work(current));
  const selection = pruneSelection(result.selection ?? document.selection, result.sheet);
  return {
    ...updateSheet(document, sheetId, result.sheet, now),
    selection,
  };
}

function sectionLetterOf(document: PlotDocument, sheetId: string): SectionLetter {
  const section = document.sections.find((item) => item.sheets.some((sheet) => sheet.id === sheetId));
  if (!section) {
    throw new PlotDocumentError(`Page ${sheetId} is not in this Project`);
  }
  return section.letter;
}

function duplicateSheetOn(input: {
  document: PlotDocument;
  sheetId: string;
  buildingFloor: number;
  bringDevices: boolean;
  title?: string;
  copyPatch?: boolean;
  copyLocation?: boolean;
  copyRevisions?: boolean;
  now?: Date;
}): PlotDocument {
  const source = requireSheet(input.document, input.sheetId);
  if (isPatchingSheet(source) || source.kind === "detail" || isSetScheduleSheet(source)) {
    throw new PlotDocumentError("You can duplicate a plan Page, not a schedule or detail Page");
  }
  // Plot draws the riser from the closets, so a copy would vanish at the next step; it used to reply ok and do nothing.
  if (isRiserSheet(source)) {
    throw new PlotDocumentError("You can duplicate a plan Page, not a riser. Plot draws the riser from your closets and Blocks.");
  }
  const buildingFloor = wrapDeviceError(() => requireBuildingFloor(input.buildingFloor));
  const letter = sectionLetterOf(input.document, input.sheetId);
  const id = nextSheetId(input.document, letter);
  const cloned = cloneSheetForDuplicate({ source, id, buildingFloor, title: input.title, keepRevisions: input.copyRevisions === true });
  const devices = wrapDeviceError(() =>
    devicesAfterDuplicate({
      stencil: input.document.stencil,
      devices: input.document.devices,
      sourceSheetId: source.id,
      targetSheetId: id,
      buildingFloor,
      bringDevices: input.bringDevices,
      keepPatch: input.copyPatch === true,
      keepLocation: input.copyLocation === true,
    }),
  );
  const copies = devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === id);
  const sheet = relinkDuplicatedDevices(cloned, input.document.devices, copies);
  return pruneDocument({
    ...input.document,
    project: { ...input.document.project, updatedAt: nowIso(input.now) },
    sections: input.document.sections.map((section) =>
      section.letter === letter ? { ...section, sheets: [...section.sheets, sheet] } : section,
    ),
    devices,
    duplicateBringDevices: input.bringDevices === true,
    selection: emptySelection(),
  });
}

function setLastOpenSheetOn(input: {
  document: PlotDocument;
  sheetId: string | null;
  now?: Date;
}): PlotDocument {
  // A save stamps the Sheet on the desk. One the step just took away (C01 when the last IDF goes) stamps
  // none, so the save still lands; it threw "Sheet C1 is not in this Project" and the edit was lost on reload.
  if (input.sheetId !== null && !findSheet(input.document, input.sheetId)) {
    return setLastOpenSheetOn({ ...input, sheetId: null });
  }
  if (input.document.lastOpenSheetId === input.sheetId) {
    return input.document;
  }
  return {
    ...input.document,
    project: { ...input.document.project, updatedAt: nowIso(input.now) },
    lastOpenSheetId: input.sheetId,
  };
}

/** A main Viewport's view: the zoom, and where the plan's corner sits in the frame, in inches. */
export type ViewportView = { readonly zoom: number; readonly xIn: number; readonly yIn: number };

function sameViews(a: Readonly<Record<string, ViewportView>>, b: Readonly<Record<string, ViewportView>>): boolean {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((id) => {
    const x = a[id];
    const y = b[id];
    return y !== undefined && x !== undefined && x.zoom === y.zoom && x.xIn === y.xIn && x.yIn === y.yIn;
  });
}

/** Keeps the views of Sheets in the Project; the same views give back the same document. */
function setViewportViewsOn(document: PlotDocument, views: Readonly<Record<string, ViewportView>>): PlotDocument {
  const kept = Object.fromEntries(Object.entries(views).filter(([id]) => findSheet(document, id)));
  if (sameViews(document.viewportViews ?? {}, kept)) return document;
  const { viewportViews: _old, ...rest } = document;
  return Object.keys(kept).length > 0 ? { ...rest, viewportViews: kept } : rest;
}

/** A damaged or unknown entry is dropped: a view is not worth refusing the job over. */
function parseViewportViews(value: unknown): { viewportViews?: Readonly<Record<string, ViewportView>> } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const views: Record<string, ViewportView> = {};
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!raw || typeof raw !== "object") continue;
    const { zoom, xIn, yIn } = raw as Record<string, unknown>;
    if (typeof zoom !== "number" || typeof xIn !== "number" || typeof yIn !== "number") continue;
    if (!(zoom > 0) || !Number.isFinite(zoom) || !Number.isFinite(xIn) || !Number.isFinite(yIn)) continue;
    views[id] = { zoom, xIn, yIn };
  }
  return Object.keys(views).length > 0 ? { viewportViews: views } : {};
}

function setSheetBuildingFloorOn(input: {
  document: PlotDocument;
  sheetId: string;
  buildingFloor: number;
  floorAreas?: readonly FloorArea[];
  now?: Date;
}): PlotDocument {
  const was = requireSheet(input.document, input.sheetId);
  const buildingFloor = wrapDeviceError(() => requireBuildingFloor(input.buildingFloor));
  const areas = input.floorAreas === undefined ? was.floorAreas : input.floorAreas.map((area) => ({ ...area, buildingFloor: wrapDeviceError(() => requireBuildingFloor(area.buildingFloor)) }));
  const { floorAreas: _old, importedFloorLabel, ...bare } = was;
  const keepLabel = importedFloorLabel && input.floorAreas !== undefined && buildingFloor === was.buildingFloor;
  const current: Sheet = {
    ...bare,
    ...(keepLabel ? { importedFloorLabel } : {}),
    ...(areas?.length ? { floorAreas: areas } : {}),
  };
  // A Sheet with floor areas: each Device takes the floor of its spot after the step (settleFloorAreas), and a typed tag stays.
  if (hasFloorAreas(current) || hasFloorAreas(was)) {
    if (current.kind !== "plan") throw new PlotDocumentError("Only a plan Page can show several floors.");
    return updateSheet(input.document, input.sheetId, { ...current, buildingFloor }, input.now);
  }
  const devices = wrapDeviceError(() =>
    retagDevicesOnSheetFloor({
      stencil: input.document.stencil,
      devices: input.document.devices,
      sheetId: input.sheetId,
      buildingFloor,
    }),
  );
  return {
    ...updateSheet(input.document, input.sheetId, { ...current, buildingFloor }, input.now),
    devices,
  };
}

function createUnplacedDeviceActionOn(input: {
  document: PlotDocument;
  blockId: string;
  buildingFloor?: number;
  now?: Date;
}): PlotDocument {
  const devices = wrapDeviceError(() =>
    createUnplacedDeviceOn({
      stencil: input.document.stencil,
      devices: input.document.devices,
      blockId: input.blockId,
      buildingFloor: input.buildingFloor ?? 1,
    }),
  );
  return withDevices(input.document, devices, input.now);
}

/** A Device deleted for the field, put back as it was. Its Tag may be another Device's by now: then it takes the next one free. */
function restoreDeviceOn(document: PlotDocument, deviceId: string, now?: Date): PlotDocument {
  const kept = fieldRemovedDevice(document, deviceId);
  if (!kept || kept.placement.kind !== "placed") throw new PlotDocumentError("This job doesn't hold that Block any more");
  const taken = document.devices.some((one) => one.name.trim().toLowerCase() === kept.name.trim().toLowerCase());
  let back = kept;
  if (taken) {
    const { sheetId, xIn, yIn } = kept.placement;
    const dropped = applyAction({ document, action: { type: "dropDevice", sheetId, blockId: kept.blockId, xIn, yIn }, now });
    const fresh = dropped.devices.find((one) => !document.devices.some((was) => was.id === one.id))!;
    back = { ...kept, name: fresh.name, sequence: fresh.sequence, seriesId: fresh.seriesId };
  }
  const { fieldRemoved, ...rest } = withDevices(document, [...document.devices, back], now);
  const left = (fieldRemoved ?? []).filter((one) => one.id !== deviceId);
  return left.length ? { ...rest, fieldRemoved: left } : rest;
}

function deleteDeviceActionOn(input: {
  document: PlotDocument;
  deviceId: string;
  mode?: DeviceDeleteMode;
  byField?: boolean;
  now?: Date;
}): PlotDocument {
  const mode = input.mode ?? input.document.deviceDeleteMode;
  if (!isDeviceDeleteMode(mode)) {
    throw new PlotDocumentError("Delete must choose resequence or leave a gap");
  }
  const current = input.document.devices.find((device) => device.id === input.deviceId);
  if (current?.placement.kind === "placed") {
    const sheet = findSheet(input.document, current.placement.sheetId);
    if (sheet) {
      wrapSelectError(() =>
        assertUnlocked({
          sheet,
          layers: input.document.layers,
          layerId: lockLayerOf(sheet.layerStates, current),
          verb: "delete",
        }),
      );
    }
  }
  const result = wrapDeviceError(() =>
    deleteDeviceOn({
      stencil: input.document.stencil,
      devices: input.document.devices,
      deviceId: input.deviceId,
      mode,
    }),
  );
  const counters = result.mode === "resequence" && current ? countersAfterResequence(input.document.stencil, input.document.devices, result.devices, current, input.document.tagCounters) : input.document.tagCounters;
  // Equipment tied to the Block goes with it, and the cables landed there wait to land again: a paging head end's own
  // switch stayed with its amplifiers landed on it, and `job check` failed "PA-1-01 is tied to a Block that is gone"
  // (blind test set 4, job 04, round 2 bug 1). A closet's switch stays: the closet takes it back (land-all.ts, bughunt 6).
  const tied = equipmentOf(input.document).filter((item) => item.deviceId === input.deviceId && !item.closetId);
  const cleared = tied.reduce<PlotDocument>((doc, item) => ({ ...doc, ...applyLinkAction(doc, { type: "deleteEquipment", equipmentId: item.id }) }), input.document);
  const done = withDevices(cleared, result.devices, input.now, { deviceDeleteMode: result.mode });
  const kept = input.byField && current ? { ...done, fieldRemoved: [...(done.fieldRemoved ?? []).filter((one) => one.id !== current.id), current] } : done;
  return counters === input.document.tagCounters ? kept : { ...kept, tagCounters: counters };
}

function trimApertureIn(zoom?: number): number {
  return typeof zoom === "number" && Number.isFinite(zoom) ? Math.max(0.12, apertureInches(zoom, 14)) : 0.12;
}

function trimAtOn(input: { document: PlotDocument; sheet: Sheet; xIn: number; yIn: number; zoom?: number }): Sheet {
  const apertureIn = trimApertureIn(input.zoom);
  const deviceHit = wrapSelectError(() =>
    hitAt({
      sheet: input.sheet,
      devices: input.document.devices,
      xIn: input.xIn,
      yIn: input.yIn,
      kinds: ["device"],
    }),
  );
  const shapeHit = wrapSelectError(() =>
    hitAt({
      sheet: input.sheet,
      devices: input.document.devices,
      xIn: input.xIn,
      yIn: input.yIn,
      kinds: ["shape"],
      apertureIn,
    }),
  );
  if (deviceHit && !shapeHit) {
    throw new PlotDocumentError("Trim cuts Annotations, not Blocks");
  }
  if (!shapeHit) {
    throw new PlotDocumentError("Click the part of an Annotation to throw away");
  }
  return trimShapeOn(input.sheet, {
    shapeId: shapeHit.item.id,
    point: { xIn: input.xIn, yIn: input.yIn },
    apertureIn,
  });
}

function applyTitleBlockEdit(titleBlock: TitleBlock, edit: TitleBlockEdit): TitleBlock {
  switch (edit.field) {
    case "forRecord":
      return { ...titleBlock, forRecord: edit.value };
    case "revision": {
      if (edit.row < 0 || edit.row >= titleBlock.revisions.length) {
        throw new PlotDocumentError("Revision row is out of range");
      }
      return {
        ...titleBlock,
        revisions: titleBlock.revisions.map((row, index) =>
          index === edit.row ? { ...row, [edit.column]: edit.value } : row,
        ),
      };
    }
    case "revisions": {
      const rows = edit.value.map((row) => {
        if (!row || typeof row !== "object") throw new PlotDocumentError("Plot can't read that revision row.");
        const text = (value: unknown): string => (typeof value === "string" ? value : "");
        return { number: text(row.number), date: text(row.date), description: text(row.description), by: text(row.by) };
      });
      try {
        return { ...titleBlock, revisions: packRevisions(rows) };
      } catch (error) {
        throw new PlotDocumentError(error instanceof Error ? error.message : "Plot can't read those revision rows.");
      }
    }
    default:
      return { ...titleBlock, [edit.field]: edit.value };
  }
}

/** The tag counters and each Sheet's building, for the length of one action (device.ts `withTagBuildings`). */
export function withTagScope<T>(document: Pick<PlotDocument, "tagCounters" | "sections">, work: () => T): T {
  return withTagCounters(document.tagCounters, () => withTagBuildings(sheetBuildingsOf(document.sections), work));
}

function holdTouchedForAction(before: PlotDocument, core: PlotDocument, action: PlotAction): PlotDocument {
  if (core === before) return core;
  if (action.type === "dropDevice" && action.more?.length) {
    const sheetIds = new Set<string>([action.sheetId]);
    for (const item of action.more) sheetIds.add(item.sheetId);
    let next = core;
    for (const sheetId of sheetIds) next = holdTouched(before, next, sheetId, "each");
    return next;
  }
  const mode = holdModeFor(action);
  return mode ? holdTouched(before, core, mode.sheetId, mode.mode) : core;
}

/** Every edit, then associative Dimensions follow whatever they are tied to. */
export function applyAction(input: { document: PlotDocument; action: PlotAction; now?: Date }): PlotDocument {
  const edited = withTagScope(input.document, () => applyActionCore(input));
  // A Device on a part of the plan that shows another floor takes that floor (floor-areas.ts, KAL-717).
  const core = edited === input.document ? edited : withTagScope(edited, () => settleFloorAreas(input.document, edited));
  const held = holdLockedMarks(input.document, holdTouchedForAction(input.document, core, input.action), input.action);
  // Outlines set By layer take their Layer's color, weight and dash after every step (layer-style.ts).
  const done = newKeysInStep(input.document, syncStep(input.document, syncByLayer(notesOffPlanInStep(input.document, held, input.action)), input.action));
  if (done !== input.document && bringsBigFile(input.action)) refuseTooBig(input.document, done);
  return done;
}

/**
 * Run a batch of independent core actions (e.g. walk import planning, #672) and run `syncStep` once at the end
 * rather than after every individual action.
 */
export function applyActionsInOneSync(document: PlotDocument, actions: readonly PlotAction[], now?: Date): PlotDocument {
  if (actions.length === 0) return document;
  let held = document;
  for (const action of actions) {
    const edited = withTagScope(held, () => applyActionCore({ document: held, action, now }));
    const core = edited === held ? edited : withTagScope(edited, () => settleFloorAreas(held, edited));
    const afterHold = holdTouchedForAction(held, core, action);
    held = syncByLayer(notesOffPlanInStep(held, afterHold, action));
  }
  return newKeysInStep(document, syncStep(document, held, actions[actions.length - 1]!));
}

/** A plan placed again, cropped, sized or moved under a hand-set Notes block gives the block back to Plot (notes-off-plan.ts). */
function notesOffPlanInStep(before: PlotDocument, after: PlotDocument, action: PlotAction): PlotDocument {
  if (after === before) return after;
  if (action.type !== "placeUnderlay" && action.type !== "setUnderlayClip" && action.type !== "clearUnderlayClip" && action.type !== "resizePlan" && action.type !== "movePlan" && action.type !== "nudgeUnderlay") return after;
  const now = findSheet(after, action.sheetId);
  if (!now) return after;
  const freed = notesFreedOffPlan(findSheet(before, action.sheetId), now);
  return freed === now ? after : updateSheetQuiet(after, action.sheetId, freed);
}

/**
 * One edit alone, with none of what follows it in the step (no schedules, no pages Plot draws): what
 * a frame of a drag paints from. The drag writes its one real step on release, with `applyAction`.
 */
export function previewAction(input: { document: PlotDocument; action: PlotAction; now?: Date }): PlotDocument {
  const core = syncByLayer(withTagScope(input.document, () => applyActionCore(input)));
  return holdLockedMarks(input.document, holdTouchedForAction(input.document, core, input.action), input.action);
}

/** Acts on the whole plan or Page carry locked marks along with everything else on it. */
const CARRIES_LOCKED: ReadonlySet<PlotAction["type"]> = new Set<PlotAction["type"]>([
  "setMarkFacts", "movePlan", "turnPlan", "levelPlan", "resizePlan", "nudgeUnderlay", "placeUnderlay", "resizeSheetByRatio", "calibrateDrawingScale", "setDrawingScale", "renameLayer",
]);

/** A mark locked by itself (mark-facts.ts) stays put while the rest of the edit goes on; an edit of locked marks alone is refused. */
function holdLockedMarks(before: PlotDocument, after: PlotDocument, action: PlotAction): PlotDocument {
  if (after === before || CARRIES_LOCKED.has(action.type)) return after;
  const { shapes, held } = heldMarks(allSheets(before), allSheets(after));
  if (held === 0) return after;
  const sections = after.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (shapes.has(sheet.id) ? { ...sheet, shapes: shapes.get(sheet.id)! } : sheet)) }));
  const next = { ...after, sections };
  const now = allSheets(next);
  const idle = after.devices === before.devices && allSheets(before).every((sheet, i) => {
    const one = now[i];
    return one?.id === sheet.id && one.shapes === sheet.shapes && one.pathways === sheet.pathways && one.notes === sheet.notes && one.markers === sheet.markers;
  });
  if (idle) throw new PlotDocumentError(LOCKED_WORDS);
  return next;
}

/** Everything that follows an edit in the same step, from the document before it to the edit's own result. */
function syncStep(before: PlotDocument, held: PlotDocument, action: PlotAction): PlotDocument {
  const synced = customPagesInStep(before, closetSpotsStep(before, pathwaysInStep(before, photosInStep(before, diagramInStep(before, risersInStep(before, wallsInStep(before, detailsInStep(before, setSchedulesInStep(before, runsInStep(before, linksInStep(before, countersInStep(before, patchingInStep(before, relinkDimensions(before, reglueLines(before, followWalls(before, held))))))))))))))));
  const kept = titlesFollowSystems(before, keptInStep(before, numberedInStep(before, patchingRideInStep(before, boardInStep(before, synced))), action));
  // Shapes on a riser or detail page follow the closet or Typical they were drawn over (recipes/anchors.ts).
  if (action.type === "moveSheet" || action.type === "renumberSheets") return kept;
  // Laying out a held edit's pages (`settleDragPages`): the issues follow them, and take the new ones, once at its end.
  const paged = issuesWait > 0 ? kept : newRiserPagesInIssue(before.sections, issuesFollowPages(before, kept));
  // Ends glued to a box the anchors just carried follow it (Visio: a glued connector stays on its shape).
  return conesWithFirstCamera(before, reglueLines(paged, followAnchors(before, paged), true));
}

/**
 * The first camera put on a plan Sheet turns its View cones Layer on (Noor-Ul-Iman 7: the Layer
 * starts hidden, so a camera job issued with no cones though its notes and the survey show them).
 * Only the first: a Sheet that already had cameras, or one he set the Layer on, keeps what it shows,
 * so no old drawing changes, and hiding the Layer stays his call.
 */
function conesWithFirstCamera(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (after === before || after.devices === before.devices) return after;
  const cameraBlocks = new Set(after.stencil.blocks.filter((block) => block.figure === "camera").map((block) => block.id));
  if (cameraBlocks.size === 0) return after;
  const camerasOn = (document: PlotDocument): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const device of document.devices) {
      if (device.placement.kind === "placed" && cameraBlocks.has(device.blockId)) counts.set(device.placement.sheetId, (counts.get(device.placement.sheetId) ?? 0) + 1);
    }
    return counts;
  };
  const was = camerasOn(before);
  const now = camerasOn(after);
  let next = after;
  for (const [sheetId, count] of now) {
    if (count === 0 || (was.get(sheetId) ?? 0) > 0) continue;
    const sheet = findSheet(next, sheetId);
    if (!sheet || sheet.kind !== "plan" || sheet.layerStates?.some((state) => state.layerId === LAYER_VIEW_CONES)) continue;
    next = updateSheetQuiet(next, sheetId, { ...sheet, layerStates: setLayerStateOn(sheet.layerStates, LAYER_VIEW_CONES, { hidden: false }) });
  }
  return next;
}

function updateSheetQuiet(document: PlotDocument, sheetId: string, next: Sheet): PlotDocument {
  return {
    ...document,
    sections: document.sections.map((section) => (section.sheets.some((sheet) => sheet.id === sheetId) ? { ...section, sheets: section.sheets.map((sheet) => (sheet.id === sheetId ? next : sheet)) } : section)),
  };
}

/**
 * Many actions as one step with the set's schedule and wall layout pages laid
 * out once, at the end, not after each action (Watchung: 40 Devices took 21 s,
 * each add laying every schedule and closet wall out again over 500 Devices). The steps in between
 * see those pages as they were; then they are laid out from the last
 * document's data, as one more sync after the last action.
 */
export function applyActionsHoldingSchedules(document: PlotDocument, run: (apply: (current: PlotDocument, action: PlotAction, now?: Date) => PlotDocument) => PlotDocument): PlotDocument {
  let ran = false;
  let after: PlotDocument;
  pagesHeld += 1;
  try {
    after = run((current, action, now) => {
      ran = true;
      return applyAction({ document: current, action, now });
    });
  } finally {
    pagesHeld -= 1;
  }
  if (!ran || after === document) return after;
  return settleHeldPages(after);
}

/**
 * Many actions as one step with every page Plot draws laid out once, at the end: the schedules and wall layouts, and
 * the riser, System Diagram and detail pages too. A bulk add laid the riser and every panel layout out again after each
 * Device: 78 to 90 rows took over 2 minutes (blind test 6, jobs 03 and 04). The actions in between see those pages as
 * they were, so only a run of edits that reads none of them (placing Devices) takes this.
 */
export function applyActionsHoldingAll(document: PlotDocument, run: (apply: (current: PlotDocument, action: PlotAction, now?: Date) => PlotDocument) => PlotDocument): PlotDocument {
  let ran = false;
  let after: PlotDocument;
  pagesHeld += 1;
  drawnHeld += 1;
  try {
    after = run((current, action, now) => {
      ran = true;
      return applyAction({ document: current, action, now });
    });
  } finally {
    pagesHeld -= 1;
    drawnHeld -= 1;
  }
  if (!ran || after === document) return after;
  return settleDragPages(after, document);
}

/**
 * One frame of a pointer drag, with the set's schedule and wall layout pages left as they were:
 * a Wall, a Text box or a Dimension under the pointer worked every schedule out again on each
 * frame, 40 ms a frame with 46 Devices (drag audit, 2026-11-09). The release calls
 * `settleHeldPages` once, before it writes the drag's one step.
 */
export function applyActionHoldingPages(input: { document: PlotDocument; action: PlotAction; now?: Date }): PlotDocument {
  pagesHeld += 1;
  drawnHeld += 1;
  try {
    return applyAction(input);
  } finally {
    pagesHeld -= 1;
    drawnHeld -= 1;
  }
}

/** Held by a drag's frames only: the riser, System Diagram and detail pages too (13 ms a frame more). */
let drawnHeld = 0;

/** Above zero while `settleDragPages` lays the pages out: the issues follow them once, at its end. */
let issuesWait = 0;

/**
 * Every page Plot draws, laid out from the document as it stands, after a drag's held frames or a
 * run of quick edits on the plan. `from` is the job before those edits, with its pages laid out:
 * the issues follow each page from where it stood there to where it stands now, in one go. Read
 * from the held job itself, what its pages showed is guessed from Devices that have already
 * changed, and a revision lost the Board Schedule's Sheet when 70 drops moved it (2026-11-10).
 */
export function settleDragPages(edited: PlotDocument, from?: PlotDocument): PlotDocument {
  const after = from ? rehomedLate(from, edited) : edited;
  let settled: PlotDocument;
  issuesWait += 1;
  try {
    const patched = withPatchingSheets(after);
    let next = patched.sections === after.sections ? after : patched;
    for (const lay of [withDetailSheets, withRiserSheets, withDiagramSheets]) {
      const sections = lay(next);
      if (sections !== next.sections) next = { ...next, sections: sections as PlotDocument["sections"] };
    }
    let drawn = after;
    if (next !== after) {
      // `settleHeldPages` right below lays out schedules and wall layouts once; skip laying them out a first time here.
      pagesHeld += 1;
      try {
        drawn = syncStep(after, next, { type: "clearSelection" });
      } finally {
        pagesHeld -= 1;
      }
    }
    settled = settleHeldPages(drawn);
  } finally {
    issuesWait -= 1;
  }
  // The issues follow the pages first and then take the new ones: taken first, against Sheet numbers the
  // pages had already left, a new cable page on G06 counted as "already in" the revision (#840).
  if (settled === edited) return edited;
  // Each page keeps the name other apps know it by, as in a full edit: here is where its number moves.
  return newKeysInStep(from ?? edited, newRiserPagesInIssue((from ?? after).sections, issuesFollowPages(from ?? after, settled)));
}

/**
 * Cables whose Device came to stand nearer another closet leave the old closet's switch and land on the new one's, once,
 * for all the held edits since `from`. Asked in the drop itself, every wired Device's closet was worked out before
 * anything was drawn: a sixth of the wait.
 */
function rehomedLate(from: PlotDocument, after: PlotDocument): PlotDocument {
  const same = after.devices === from.devices && after.closets === from.closets && after.closetFloorRules === from.closetFloorRules;
  if (same && !pathwaysChanged(from, after)) return after;
  const moved = rehomeLanded(from, after);
  if (moved === after) return after;
  const landed = adoptSwitchDevices(packOutdoorSwitches(moved));
  return { ...landed, ...linksStep(landed, landed.devices) };
}

/** The schedule and wall layout pages, laid out from the document as it stands, after a run of held steps. */
export function settleHeldPages(after: PlotDocument): PlotDocument {
  // The schedule pages catch up as their own sync: every pass that follows pages (numbers, issues,
  // hand work, anchors) sees only that change, so nothing the actions already moved moves twice.
  const scheduled = withSetScheduleSheets(after);
  const laid = { ...after, sections: scheduled as PlotDocument["sections"] };
  const walledOnce = withWallFieldSheets(laid);
  const walled = walledOnce === laid.sections ? walledOnce : withSetScheduleSheets({ ...laid, sections: walledOnce as PlotDocument["sections"] });
  const sections = walled === laid.sections ? scheduled : walled;
  if (sections === after.sections) return after;
  // Schedules and wall layouts are already laid out above; hold them so `syncStep` doesn't lay them out again.
  pagesHeld += 1;
  try {
    return syncStep(after, { ...after, sections: sections as PlotDocument["sections"] }, { type: "clearSelection" });
  } finally {
    pagesHeld -= 1;
  }
}

let pagesHeld = 0;

/**
 * An issue's Sheets follow Plot's pages when a new page pushes them to new numbers (bughunt 29):
 * a second floor's wall layout made the Cable Schedule G05, and revision 0's X stayed on G04, the
 * new wall layout, so its title block listed a submittal it never went out on and the Bill of
 * Materials lost its row. A page Plot no longer draws leaves the issue, as a deleted Sheet does.
 */
function issuesFollowPages(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (after === before || after.sections === before.sections || !after.issues?.length) return after;
  // Held (a drag's frame, a quick edit on the plan): no page Plot draws has moved, and the settle that
  // follows runs this with the pages laid out. It was 14 of a held nudge's 19 ms on Hillsdale.
  if (drawnHeld > 0 || issuesWait > 0) return after;
  // Only Notes or drawing-only Shapes changed (the notes finding their corner on a plan's first visit): no page
  // Plot draws moved, and asking which Sheet carries the Board Schedule worked every closet's wall out again,
  // 70 ms of opening a plan Sheet on Watchung (2026-11-15).
  if (sameExcept(before, after, "sections", "selection", "lastOpenSheetId", "viewportViews", "scheduleView", "activity", "project") && samePagesFor(before, after)) return after;
  const keyOf = (sheet: Sheet): string | null => (sheet.generated ? `${sheet.generated.recipe}|${sheet.generated.key}` : null);
  // What a Sheet shows, by key: its own page, and each short schedule that shares it (set-schedules/sheets.ts).
  // A schedule that moves onto a shared Sheet, or back onto its own, takes its revisions along: the Sheet it
  // prints on now is in every revision the schedule went out in.
  const keysOf = (sheet: Sheet): string[] => {
    const key = keyOf(sheet);
    return key ? [key, ...setScheduleRiders(sheet).map((kind) => `schedule|schedule:${kind}:1`)] : [];
  };
  // The Patching Schedule on a G schedule Sheet (`patchingRide`): its revisions are that Sheet's.
  const PATCHING_PAGE = "schedule|schedule:patching:1";
  const now = new Map<string, string>();
  for (const sheet of allSheets(after)) {
    for (const key of keysOf(sheet)) now.set(key, sheet.id);
    if (carriesPatching(after, sheet)) now.set(PATCHING_PAGE, sheet.id);
  }
  // The Board Schedule under the Enclosure Schedule (panel-sheets.ts): its revisions are that Sheet's now.
  const lead = boardRideOf(after) ? allSheets(after).find((sheet) => sheet.generated?.recipe === "enclosureSchedule") : undefined;
  if (lead) now.set("boardSchedule|boardSchedule:1", lead.id);
  const afterById = new Map(allSheets(after).map((sheet) => [sheet.id, sheet] as const));
  const ids = new Map<string, string[]>();
  // For each Sheet that showed something before: where each thing it showed is now. A null key is the Sheet itself, kept as his own.
  const via = new Map<string, (readonly [string | null, string])[]>();
  const gone = new Set<string>();
  let moved = false;
  const leadBefore = boardRideOf(before) ? allSheets(before).find((sheet) => sheet.generated?.recipe === "enclosureSchedule")?.id : undefined;
  for (const sheet of allSheets(before)) {
    const keys = [...keysOf(sheet), ...(sheet.id === leadBefore ? ["boardSchedule|boardSchedule:1"] : []), ...(carriesPatching(before, sheet) ? [PATCHING_PAGE] : [])];
    if (keys.length === 0) continue;
    const to = [...new Set(keys.flatMap((key) => now.get(key) ?? []))];
    const ways: (readonly [string | null, string])[] = keys.flatMap((key) => (now.has(key) ? [[key, now.get(key)!] as const] : []));
    // A dropped page he kept as his own keeps its id and its revisions (generated-keep.ts).
    if (now.get(keys[0]!) === undefined) {
      const holder = afterById.get(sheet.id);
      if (!holder || holder.generated) gone.add(sheet.id);
      else {
        to.unshift(sheet.id);
        ways.unshift([null, sheet.id]);
      }
    }
    ids.set(sheet.id, to);
    via.set(sheet.id, ways);
    if (to.length !== 1 || to[0] !== sheet.id) moved = true;
  }
  // What each issue's pages showed when it went out, read once from the set as it stood before this change.
  // The Hazlet walk (Nov 9): a Clock Schedule that began as a short table under K01's schedules, after
  // revision 0, took revision 0 along to its own new Sheet K02, which never went out in it.
  const beforeKeys = new Map<string, string[]>();
  for (const sheet of allSheets(before)) beforeKeys.set(sheet.id, sheet.id === leadBefore ? [...keysOf(sheet), "boardSchedule|boardSchedule:1"] : keysOf(sheet));
  let changed = false;
  const keyed = after.issues.map((issue) => {
    if (issue.pageKeys) return issue;
    changed = true;
    return { ...issue, pageKeys: [...new Set(issue.sheetIds.flatMap((id) => beforeKeys.get(id) ?? []))] };
  });
  if (!moved) return changed ? { ...after, issues: keyed } : after;
  const order = allSheets(after).map((sheet) => sheet.id);
  const issues = keyed.map((issue) => {
    const showed = new Set(issue.pageKeys);
    const next = [...new Set(issue.sheetIds.flatMap((id) => {
      const ways = via.get(id);
      if (!ways) return [id];
      return ways.filter(([key]) => key === null || showed.has(key)).map(([, to]) => to);
    }))];
    if (next.length === issue.sheetIds.length && next.every((id, index) => id === issue.sheetIds[index])) return issue;
    changed = true;
    // In the set's order, as a recorded revision lists its Sheets.
    const listed = new Set(next);
    return { ...issue, sheetIds: [...order.filter((id) => listed.has(id)), ...next.filter((id) => !order.includes(id))] };
  });
  return changed ? { ...after, issues } : after;
}

/**
 * A riser page Plot adds to a set that already has a recorded revision goes out in the newest one
 * (Nov 9 audit X2): a one-closet job's new C01 printed with no X on the Drawing List and no row in its
 * title block, in 5 of 6 sets. The riser draws the closets and runs the other pages already issued,
 * so it belongs with them. A page he took out of a revision himself is no new page, so it stays out.
 * So do the schedule and detail pages Plot adds by itself (Nov 12 rebuilds): a Typical set after
 * revision 0 added K02 with no X, and nothing said so. A Sheet he adds by hand still waits for him.
 */
const FOLLOWS_ISSUE: ReadonlySet<string> = new Set(["riser", DIAGRAM_RECIPE, "detail", "schedule"]);
export function newRiserPagesInIssue<D extends { readonly sections: PlotDocument["sections"]; readonly issues?: readonly SetIssue[] }>(beforeSections: PlotDocument["sections"], after: D): D {
  const issues = after.issues;
  if (!issues?.length || after.sections === beforeSections) return after;
  const was = new Set(beforeSections.flatMap((section) => section.sheets.flatMap((sheet) => (sheet.generated ? [sheet.generated.key] : []))));
  // Already in a revision by what it shows, not by its number: a new page can take a number the revision
  // lists for another page (a third cable page on G06, the old Bill of Materials' number), and then it never
  // joined the revision's pages and fell out of it when that number's other page moved on (#840).
  const shown = (sheet: Sheet & { generated: NonNullable<Sheet["generated"]> }): boolean => issues.some((issue) => issue.sheetIds.includes(sheet.id) && (issue.pageKeys?.includes(`${sheet.generated.recipe}|${sheet.generated.key}`) ?? true));
  const fresh = after.sections.flatMap((section) => section.sheets).filter((sheet): sheet is Sheet & { generated: NonNullable<Sheet["generated"]> } => sheet.generated !== undefined && FOLLOWS_ISSUE.has(sheet.generated.recipe) && !was.has(sheet.generated.key) && !shown(sheet as Sheet & { generated: NonNullable<Sheet["generated"]> }));
  if (fresh.length === 0) return after;
  const order = after.sections.flatMap((section) => section.sheets.map((sheet) => sheet.id));
  const newest = issues[issues.length - 1]!;
  const wanted = new Set([...newest.sheetIds, ...fresh.map((sheet) => sheet.id)]);
  const sheetIds = [...order.filter((id) => wanted.has(id)), ...newest.sheetIds.filter((id) => !order.includes(id))];
  // In the set's order, so pages added one at a time and pages added at once read the same.
  const place = new Map<string, number>(after.sections.flatMap((section) => section.sheets).flatMap((sheet, index) => (sheet.generated ? [[`${sheet.generated.recipe}|${sheet.generated.key}`, index] as const] : [])));
  const pageKeys = newest.pageKeys ? { pageKeys: [...new Set([...newest.pageKeys, ...fresh.map((sheet) => `${sheet.generated!.recipe}|${sheet.generated!.key}`)])].map((key, index) => ({ key, index })).sort((a, b) => (place.get(a.key) ?? -1) - (place.get(b.key) ?? -1) || a.index - b.index).map((item) => item.key) } : {};
  return { ...after, issues: [...issues.slice(0, -1), { ...newest, sheetIds, ...pageKeys }] };
}

/**
 * A custom table's later pages follow its rows, its print columns and its
 * Sheet (tables/custom-pages.ts); an open table that is gone closes.
 */
function customPagesInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (after === before || (after.sections === before.sections && after.tableViews === before.tableViews)) return after;
  const sections = withCustomPages(after);
  const next = sections === after.sections ? after : { ...after, sections: sections as PlotDocument["sections"] };
  const open = next.scheduleView;
  return isCustomKind(open) && !customTableOf(next, customIdOf(open)) ? { ...next, scheduleView: null } : next;
}

/** Every Section's generated pages follow one numbering rule once all the syncs have run (recipes/reconcile.ts). */
function numberedInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (after === before || after.sections === before.sections) return after;
  const sections = numberSections(after.sections);
  return sections === after.sections ? after : { ...after, sections };
}

/**
 * A generated Sheet that the step dropped (by the wall, riser, schedule,
 * detail or Patching syncs above, or by the edit itself) and that holds his
 * Shapes, Notes, Markers or typed title stays as a plain Sheet (generated-keep.ts).
 * A Sheet he deleted himself goes; Move and Renumber Sheets only change ids.
 */
function keptInStep(before: PlotDocument, after: PlotDocument, action: PlotAction): PlotDocument {
  if (after === before || after.sections === before.sections) return after;
  if (action.type === "moveSheet" || action.type === "renumberSheets") return after;
  return keepHandWork(before, after, new Set(action.type === "deleteSheet" ? [action.sheetId] : []));
}

/**
 * A switch Land all named for its closet ("SW-IDF 1") follows the closet's new name ("SW-IDF 1A") in the
 * same step; it kept the old name on G02 and the Patching Schedule (bughunt 8). A name he typed stays.
 */
function renameClosetSwitch(before: PlotDocument, after: PlotDocument, closetId: string): PlotDocument {
  const was = closetsOf(before).find((closet) => closet.id === closetId);
  const now = closetsOf(after).find((closet) => closet.id === closetId);
  if (!was || !now || was.name === now.name) return after;
  const old = newSwitchName(was, closetsOf(before));
  const equipment = equipmentOf(after);
  if (!equipment.some((item) => item.kind === "switch" && item.closetId === closetId && item.name === old && !item.deviceId)) return after;
  return { ...after, equipment: equipment.map((item) => (item.kind === "switch" && item.closetId === closetId && item.name === old && !item.deviceId ? { ...item, name: newSwitchName(now, closetsOf(after)) } : item)) };
}

/** A closet's tag on the plan follows its name and room; a deleted tag lets go of the closet (closet-spot.ts). */
function closetSpotsStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (after === before || (after.closets === before.closets && after.sections === before.sections && after.tagSizePt === before.tagSizePt)) return after;
  return closetSpotsInStep(after, before);
}

/** Whether any plan Sheet's pathways changed in the step (a home run drawn, edited or deleted). */
function pathwaysChanged(before: PlotDocument, after: PlotDocument): boolean {
  if (after.sections === before.sections) return false;
  const was = new Map(before.sections.flatMap((section) => section.sheets).map((sheet) => [sheet.id, sheet.pathways]));
  const now = after.sections.flatMap((section) => section.sheets);
  return now.length !== was.size || now.some((sheet) => was.get(sheet.id) !== sheet.pathways);
}

/**
 * A Device's cable runs follow its cable list, patch text he typed lands on
 * the runs, and every Device's patch text reads back from them (links/step.ts).
 */
function runsInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (after === before) return after;
  const same = after.devices === before.devices && after.cableTypes === before.cableTypes && after.cableRuns === before.cableRuns && after.equipment === before.equipment && after.closets === before.closets && after.closetFloorRules === before.closetFloorRules;
  // A gear change (a hardened switch's model) repacks an outdoor enclosure's cables (outdoor-switches.ts).
  if (same) {
    // A home run drawn or edited to another closet moves its Devices' home (closet-homes.ts nearestShown, byRun): their
    // cables leave the old closet's switch and land on the new one's in the same step, as a Device sent there by hand
    // does (blind test set 6 job 01 bug 1: a home run to the MDF left four cameras on SW-IDF 1, 372 ft).
    if (drawnHeld === 0 && pathwaysChanged(before, after)) {
      const moved = rehomeLanded(before, after);
      if (moved !== after) return { ...moved, ...linksStep(moved, moved.devices) };
    }
    if (after.overrides === before.overrides) return after;
    const packed = packOutdoorSwitches(after);
    return packed === after ? after : { ...packed, ...linksStep(packed, packed.devices) };
  }
  const changed = linksStep(after, before.devices);
  const stepped = Object.keys(changed).length === 0 ? after : { ...after, ...changed };
  // A new camera or access point lands on its closet's switch by itself, one marked Existing or Remove lets go (land-all.ts), then its patch text reads back.
  // An outdoor enclosure's cables then pack onto its hardened switches, a switch's worth each (outdoor-switches.ts).
  // A drag's frames and a quick edit leave cables on the switch they had: they change closets with the late pages (rehomedLate).
  const freed = freeRetired(before, stepped);
  const landed = adoptSwitchDevices(packOutdoorSwitches(autoLandNew(before, drawnHeld > 0 ? freed : rehomeLanded(before, freed))));
  return landed === stepped ? stepped : { ...landed, ...linksStep(landed, landed.devices) };
}

/**
 * The Board Schedule sits under the Enclosure Schedule on G's Sheet or on its own H Sheet, never both
 * and never neither (panel-sheets.ts, `boardRide`). A step that changes which it is without touching
 * what the detail pass watches (a closet gets its enclosure) lays G, H and the set schedules out again.
 */
function boardInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (pagesHeld > 0 || after === before || onlyPlacesMoved(before, after)) return after;
  const generated = (letter: string, recipe: string): boolean => after.sections.some((section) => section.letter === letter && section.sheets.some((sheet) => sheet.generated?.recipe === recipe));
  const own = generated(PANEL_SECTION, "boardSchedule");
  if (!own && !generated(PANEL_SECTION, "panelType")) return after;
  const rides = boardRideOf(after) !== null;
  return rides === own ? withBoardPages(after) : after;
}

/**
 * The Patching Schedule prints on a Section G schedule Sheet or on its own D Sheet, never both and
 * never neither (set-schedules/sheets.ts, `patchingRide`). A step that changes which, or which Sheet
 * it rides, lays D, G and the set schedules out again, so each Sheet's name says what it carries.
 */
function patchingRideInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (pagesHeld > 0 || after === before || onlyPlacesMoved(before, after)) return after;
  // `patchingInStep` counted the rows before the step's cables were made, so they are counted again only when those changed.
  return patchingRideSettled(after, after.cableRuns !== before.cableRuns || after.cableTypes !== before.cableTypes || after.typicals !== before.typicals);
}

/** The Patching Schedule's own Sheets in the set, a page he detached counted with them (`reconcilePages` leaves it be). */
function patchingPageCount(document: PlotDocument): number {
  const own = (sheet: Sheet): boolean => isPatchingSheet(sheet) || (sheet.detachedFrom?.key ?? "").startsWith(PATCHING_KEY_PREFIX);
  return document.sections.reduce((sum, section) => sum + section.sheets.filter(own).length, 0);
}

function patchingRideSettled(after: PlotDocument, recount = true): PlotDocument {
  const ride = patchingRide(after);
  const own = hasPatchingSheets(after);
  const now = ride?.key ?? null;
  const marked = patchingMarkedKeys(after.sections);
  const moves = (ride !== null) === own && (own || patchingInSet(after));
  const named = marked.length === (now === null ? 0 : 1) && (marked[0] ?? null) === now;
  // A second jack's cable is a row of its own and is only there once the step's cables are (`runsInStep`), so its
  // D Sheets are counted again here. Counted before, an outlet job printed 81 of its 127 rows (KAL-973).
  const repage = moves || (recount && own && ride === null && patchingPageCount(after) !== patchingWants(after).length);
  if (!repage && named) return after;
  const next = repage ? { ...after, sections: patchingSectionsOf(after, ride === null) } : after;
  // The Sheet marked as carrying it is not the one it rides now: each Sheet's name and mark follow.
  return named ? next : settlingPatching(now, () => withPatchingHost(next, [...marked, now]));
}

/** Section G lays itself out again when the closets' Devices, cables or settings may have changed (wall-fields/sheets.ts). */
function wallsInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (pagesHeld > 0 || after === before || (after.devices === before.devices && after.typicals === before.typicals && samePagesFor(before, after) && after.closets === before.closets && after.closetFloorRules === before.closetFloorRules && after.riser === before.riser && after.cableTypes === before.cableTypes && after.equipment === before.equipment && after.wallPhotos === before.wallPhotos && sameButPlaces(after.overrides, before.overrides))) return after;
  return ridingAhead(after, () => {
    const walled = withWallFieldSheets(after);
    if (walled === after.sections) return after;
    // The Enclosure Schedule leads the short G schedules (set-schedules/sheets.ts): when it comes or goes, they follow in the same step.
    const next = { ...after, sections: walled as PlotDocument["sections"] };
    const sections = withSetScheduleSheets(next);
    return sections === next.sections ? next : { ...next, sections: sections as PlotDocument["sections"] };
  });
}

/**
 * Section G or the set schedules laid out with the Patching Schedule on the Sheet it will ride (`patchingRide`),
 * so the Sheet is named and marked in the pass that lays it out anyway. Laying them out a second time at the
 * end of the step, after every move, built each schedule's table over (a 16 door build moved it forty times).
 */
function ridingAhead(after: PlotDocument, lay: () => PlotDocument): PlotDocument {
  return settlingPatching(patchingRide(after)?.key ?? null, lay);
}

/**
 * The riser follows the Closets in the same step: a new IDF's backbone to the
 * MDF, a deleted Closet's backbones (closet-apply.ts), then the riser Sheets
 * (riser/riser-sheets.ts).
 */
function risersInStep(before: PlotDocument, input: PlotDocument): PlotDocument {
  if (input === before) return input;
  // A closet's wall changed: backbones still on Plot's pick follow the rule again (backbone-rule.ts).
  const after = backbonePicksInStep(before, riserInStep(before, input));
  if (drawnHeld > 0) return after;
  if (after.devices === before.devices && after.closets === before.closets && after.closetFloorRules === before.closetFloorRules && after.riser === before.riser && samePagesFor(before, after) && after.typicals === before.typicals && after.cableTypes === before.cableTypes) return after;
  const sections = withRiserSheets(after);
  return sections === after.sections ? after : { ...after, sections: sections as PlotDocument["sections"] };
}

/** The photo pages follow the job's photos and the Devices they show (photo-page/photo-sheets.ts). */
function photosInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (after === before || (!after.photos?.length && !before.photos?.length) || (after.photos === before.photos && after.devices === before.devices && after.stencil === before.stencil && after.sections === before.sections)) return after;
  const sections = withPhotoSheets(after);
  return sections === after.sections ? after : { ...after, sections: sections as PlotDocument["sections"] };
}

/** The System Diagram follows the Devices, their Typicals and cables, and the closets' switches (system-page/diagram-sheets.ts). */
function diagramInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (drawnHeld > 0 || after === before || (after.devices === before.devices && after.typicals === before.typicals && samePagesFor(before, after) && after.stencil === before.stencil && after.cableTypes === before.cableTypes && after.equipment === before.equipment && after.closets === before.closets)) return after;
  const sections = withDiagramSheets(after);
  return sections === after.sections ? after : { ...after, sections: sections as PlotDocument["sections"] };
}

/**
 * Shapes no schedule reads: a line, a cloud, a picture. A Zone names rooms, a
 * Wall or opening sits in a door's row, and a Text box can be a closet's tag
 * that cable lengths are measured from (route-estimate.ts), so those count.
 */
const DRAWING_ONLY = new Set(["line", "arrow", "polyline", "rectangle", "circle", "arc", "pen", "curve", "cloud", "callout", "image"]);

/**
 * True when the two section lists differ only in drawing-only Shapes or a
 * Sheet's Notes, which no schedule reads. Moving a line laid every schedule in
 * the set out again, 80 ms of the 250 ms Move took to show (2026-10-22); the
 * Notes settling into their corner did it twice on every return to a plan
 * Sheet, 290 ms on Hillsdale (gap S35). Nor does one read what a Sheet hides or
 * locks: a press on a Layer's eye laid them all out again, 65 of its 170 ms.
 */
function onlyDrawingShapesDiffer(a: PlotDocument["sections"], b: PlotDocument["sections"]): boolean {
  if (a.length !== b.length) return false;
  return a.every((sa, i) => {
    const sb = b[i]!;
    if (sa === sb) return true;
    if (sa.sheets.length !== sb.sheets.length || !sameExcept(sa, sb, "sheets")) return false;
    return sa.sheets.every((ha, j) => {
      const hb = sb.sheets[j]!;
      if (ha === hb) return true;
      if (!sameExcept(ha, hb, "shapes", "notes", "layerStates", "layerIsolation")) return false;
      const was = new Map(ha.shapes.map((shape) => [shape.id, shape]));
      const now = new Map(hb.shapes.map((shape) => [shape.id, shape]));
      const inert = (shape: Shape | undefined): boolean => !shape || DRAWING_ONLY.has(shape.geom.kind);
      for (const [id, shape] of was) if (now.get(id) !== shape && !(inert(shape) && inert(now.get(id)))) return false;
      for (const [id, shape] of now) if (!was.has(id) && !inert(shape)) return false;
      return true;
    });
  });
}

/**
 * True when no page Plot draws can have changed with the Sheets: they are the
 * same, or differ only in drawing-only Shapes and Notes. The wall layouts, the
 * risers, the System Diagram and the detail pages were each worked out again on
 * every frame a rectangle was dragged or resized: 40 ms a frame with 46
 * Devices, a drag at 15 to 25 frames a second (drag audit, 2026-11-09).
 */
function samePagesFor(before: PlotDocument, after: PlotDocument): boolean {
  return after.sections === before.sections || onlyDrawingShapesDiffer(before.sections, after.sections);
}

/**
 * True when the step only moved a thing on its page (overrides.ts `isPlaceKey`), a notes list too, or changed what is on screen.
 * No Sheet comes, goes or changes its name for that, so the steps that ask which Sheet carries which table rest.
 */
function onlyPlacesMoved(before: PlotDocument, after: PlotDocument): boolean {
  return sameExcept(before, after, "overrides", "selection", "lastOpenSheetId", "viewportViews", "scheduleView", "activity", "project", "sections") && sameButNotesPlaces(before.sections, after.sections) && sameExcept(before.project, after.project, "updatedAt") && sameButPlaces(before.overrides, after.overrides);
}

/** Every own field but the skipped ones is the same object. */
function sameExcept<T extends object>(a: T, b: T, ...skip: (keyof T)[]): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of skip) keys.delete(key as string);
  for (const key of keys) if ((a as Record<string, unknown>)[key] !== (b as Record<string, unknown>)[key]) return false;
  return true;
}

function withCellNotes(document: PlotDocument, notes: readonly CellNote[]): PlotDocument {
  const { cellNotes: _was, ...rest } = document;
  return notes.length > 0 ? { ...rest, cellNotes: notes } : rest;
}

/**
 * The set's schedule Sheets lay themselves out again whenever their rows may
 * have changed, before the detail Sheets take the numbers left in a Section
 * (set-schedules/sheets.ts).
 */
function setSchedulesInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (pagesHeld > 0 || after === before || (after.devices === before.devices && after.typicals === before.typicals && after.cableTypes === before.cableTypes && after.stencil === before.stencil && (after.sections === before.sections || onlyDrawingShapesDiffer(before.sections, after.sections)) && after.cableRuns === before.cableRuns && after.equipment === before.equipment && sameButPlaces(after.overrides, before.overrides) && after.bomItems === before.bomItems && after.demoItems === before.demoItems)) return after;
  return ridingAhead(after, () => {
    const sections = withSetScheduleSheets(after);
    return sections === after.sections ? after : { ...after, sections: sections as PlotDocument["sections"] };
  });
}

/**
 * A Device deleted, unplaced or moved to another Sheet drops off every
 * Pathway, and a Device moved on its Sheet takes its route points with it,
 * in the same step (pathways.ts). So does a closet's tag (closet-tag-runs.ts).
 */
function pathwaysInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (after === before || (after.devices === before.devices && after.sections === before.sections)) return after;
  // Most Sections draw no routes, and each one read every Device twice: 2 ms of a drag's release on a
  // 537 Device job, on Sections with nothing to follow.
  if (!after.sections.some((section) => section.sheets.some((sheet) => sheet.pathways?.length))) return after;
  let changed = false;
  const beforeSheets = new Map(before.sections.flatMap((section) => section.sheets.map((sheet) => [sheet.id, sheet] as const)));
  const sections = after.sections.map((section) => {
    if (!section.sheets.some((sheet) => sheet.pathways?.length)) return section;
    const tagged = followMovedClosetTags(section.sheets, before, after.closets ?? []);
    if (after.devices === before.devices) {
      if (!tagged) return section;
      changed = true;
      return { ...section, sheets: tagged };
    }
    const followed = followMovedDevices(tagged ?? section.sheets, beforeSheets, before.devices, after.devices) ?? tagged;
    const sheets = prunePathwayLinks(followed ?? section.sheets, after.devices) ?? followed;
    if (!sheets) return section;
    changed = true;
    return { ...section, sheets };
  });
  return changed ? { ...after, sections: sections as PlotDocument["sections"] } : after;
}

/**
 * Every Device follows its Block's default Typical and that Typical's cable
 * until he sets one by hand, in the same step as whatever changed them
 * (device-links.ts): a new Device, a new Block default, a Typical's new cable.
 */
/**
 * The Block and Typical sync, then an amplifier's 70 V lines follow its Zone field (paging-zones.ts). A Device
 * whose links come back the same keeps its object, so a step that changes nothing changes no Device.
 */
function syncDeviceCables(host: PlotDocument): readonly Device[] {
  const synced = syncAllDeviceLinks(host);
  const zoned = withAmpZoneLines({ ...host, devices: synced });
  if (zoned === host.devices) return host.devices;
  const same = (a: Device, b: Device): boolean => a === b || (JSON.stringify(a.cable ?? null) === JSON.stringify(b.cable ?? null) && JSON.stringify(a.typical ?? null) === JSON.stringify(b.typical ?? null));
  let changed = false;
  const devices = zoned.map((device, index) => {
    const was = host.devices[index]!;
    if (same(device, was)) return was;
    changed = true;
    return device;
  });
  return changed ? devices : host.devices;
}

/**
 * True when every Device is the one it was but for where it sits: the same Devices in the same order, each
 * the same object or the same in every field but `placement`. What a plain move, nudge or drag leaves.
 */
function onlyDevicePlacesDiffer(before: readonly Device[], after: readonly Device[]): boolean {
  if (before.length !== after.length) return false;
  for (let index = 0; index < after.length; index += 1) {
    const was = before[index]!;
    const now = after[index]!;
    if (was !== now && (was.id !== now.id || !sameExcept(was, now, "placement"))) return false;
  }
  return true;
}

function linksInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (after === before || (after.devices === before.devices && after.typicals === before.typicals && after.stencil === before.stencil)) return after;
  // A Device's Typical and cable follow its Block, its fields and the job's Typicals, never its place.
  if (after.typicals === before.typicals && after.stencil === before.stencil && after.cableTypes === before.cableTypes && onlyDevicePlacesDiffer(before.devices, after.devices)) return after;
  const devices = syncDeviceCables(after);
  return devices === after.devices ? after : { ...after, devices };
}

/** The detail Sheets lay themselves out again whenever what they show may have changed (detail-sheets.ts). */
function detailsInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (drawnHeld > 0 || after === before || (after.devices === before.devices && after.typicals === before.typicals && samePagesFor(before, after) && sameButPlaces(after.overrides, before.overrides))) return after;
  const sections = withDetailSheets(after);
  return sections === after.sections ? after : { ...after, sections: sections as PlotDocument["sections"] };
}

/** The high-water tag counters rise with every Device the step leaves; never fall (tag-counters.ts). */
function countersInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (after === before || (after.devices === before.devices && after.tagCounters !== undefined)) return after;
  // The counters already hold every Device the step began with, so only a Device the step made or changed
  // can raise one. Reading all 537 tags against every Series was 1.6 ms of each drag's release.
  const held = after.tagCounters !== undefined && after.tagCounters === before.tagCounters && after.stencil === before.stencil;
  const was = held ? new Set(before.devices) : null;
  const counters = raiseTagCounters(after.stencil, was ? after.devices.filter((device) => !was.has(device)) : after.devices, after.tagCounters ?? before.tagCounters, sheetBuildingsOf(after.sections));
  return counters === after.tagCounters ? after : { ...after, tagCounters: counters };
}

/**
 * Review 8: once the schedule is on Sheets, every edit that changes the
 * Devices keeps its Patching Sheets in step, in the same step. Duplicate
 * Sheet and an Excel import used to leave PS01 short until some unrelated
 * edit (a Sheet moved) added PS03 inside its own undo step.
 */
function patchingInStep(before: PlotDocument, after: PlotDocument): PlotDocument {
  // Closet headings are lines too: a new closet, rule or building can add a Patching Sheet.
  const regrouped =
    after.closets !== before.closets ||
    after.closetFloorRules !== before.closetFloorRules ||
    after.riser !== before.riser ||
    ((after.closets?.length ?? 0) > 1 && !samePagesFor(before, after));
  if (after === before || (after.devices === before.devices && !regrouped) || (!hasPatchingSheets(after) && !patchingInSet(after))) return after;
  const synced = withPatchingSheets(after);
  const shape = (doc: PlotDocument): string => JSON.stringify(doc.sections.map((section) => section.sheets.filter(isPatchingSheet).map((sheet) => [sheet.id, sheet.name, sheet.titleBlock.drawingTitle])));
  return shape(synced) === shape(after) ? after : synced;
}

const HELD_VERBS: ReadonlySet<string> = new Set(["move", "copy", "rotate", "scale", "mirror", "array", "polar", "pathArray", "paste", "align", "match"]);

/**
 * The edits that put a Device, Shape or Marker somewhere, and how the frame
 * holds them (frame-keep.ts). Move plan is not one: it carries the plan's
 * contents as they are, and what it pushes out shows in the Markups list.
 */
function holdModeFor(action: PlotAction): { sheetId: string; mode: HoldMode } | null {
  switch (action.type) {
    case "moveDevices":
    case "moveShapes":
    case "copyShape":
    case "arrayShape":
    case "rotateShape":
    case "scaleShape":
    case "mirrorShape":
    case "moveMarker":
    case "duplicateMarker":
      return { sheetId: action.sheetId, mode: "together" };
    case "editVerb":
      return HELD_VERBS.has(action.edit.verb) ? { sheetId: action.sheetId, mode: "together" } : null;
    case "dropDevice":
    case "placeUnplacedDevice":
    case "moveDevicesToSheet":
    case "addMarker":
    case "placeSymbol":
    case "resizeBlockOnSheet":
    case "resizeSheetByRatio":
      return { sheetId: action.sheetId, mode: "each" };
    default:
      return null;
  }
}

/** Zones take the new inside faces of Walls the edit moved. */
function followWalls(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (after.sections === before.sections) {
    return after;
  }
  const old = new Map(before.sections.flatMap((section) => section.sheets.map((sheet) => [sheet.id, sheet] as const)));
  let changed = false;
  const sections = after.sections.map((section) => {
    let touched = false;
    const sheets = section.sheets.map((sheet) => {
      const was = old.get(sheet.id);
      const next = was === sheet ? sheet : refitZones(was, sheet);
      touched ||= next !== sheet;
      return next;
    });
    changed ||= touched;
    return touched ? { ...section, sheets } : section;
  });
  return changed ? { ...after, sections } : after;
}

function applyActionCore(input: {
  document: PlotDocument;
  action: PlotAction;
  now?: Date;
}): PlotDocument {
  const { document, action } = input;
  if (isFrontAction(action)) {
    try {
      const changed = applyFrontAction(document, action, input.now);
      return Object.keys(changed).length === 0 ? document : { ...document, ...changed, project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof FrontActionError ? error.message : "That change to the front Pages could not be made");
    }
  }
  if (isLinkAction(action)) {
    try {
      const changed = applyLinkAction(document, prepareClosetLinkAction(document, action));
      if (Object.keys(changed).length === 0) return document;
      const merged = { ...document, ...changed, project: { ...document.project, updatedAt: nowIso(input.now) } };
      // The Inside words and the closet card's "by others" are one setting (closet-network.ts).
      const synced = action.type === "editCloset" && action.patch.contents !== undefined ? syncSettingToContents(merged, action.closetId) : merged;
      if (action.type === "addCloset") return retargetStockRuns(document, synced);
      return action.type === "editCloset" ? renameClosetWords(document, renameClosetSwitch(document, synced, action.closetId), action.closetId) : synced;
    } catch (error) {
      throw new PlotDocumentError(error instanceof LinkError || error instanceof ClosetError ? error.message : "That link edit could not be made");
    }
  }
  if (isMountingHeightAction(action)) {
    try {
      const { mountingHeights: _old, ...rest } = document;
      const mountingHeights = applyMountingHeightAction(document.mountingHeights, action);
      return { ...rest, ...(mountingHeights ? { mountingHeights } : {}), project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof MountingHeightError ? error.message : "Plot can't change that mounting height.");
    }
  }
  if (isClosetSettingAction(action)) {
    // His four closet choices live in the one store (wall-fields/closet-choices.ts).
    const changed = applyClosetSettingAction(document, action);
    const synced = action.network ? syncContentsToSetting(changed, action.closetKey, action.network) : changed;
    return synced === document ? document : { ...synced, project: { ...document.project, updatedAt: nowIso(input.now) } };
  }
  if (isClosetAction(action)) {
    try {
      const changed = applyClosetAction(document, action, input.now);
      return { ...changed, project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof ClosetError ? error.message : "That closet edit could not be made");
    }
  }
  if (isPageStateAction(action) || isDetachAction(action)) {
    try {
      const changed = isDetachAction(action) ? pruneSources(applyDetach(document, action)) : applyPageStateAction(document, action, input.now);
      return changed === document ? document : { ...changed, project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof PageStateError ? error.message : "Plot can't lock that page");
    }
  }
  if (isOverrideAction(action)) {
    try {
      const changed = applyOverrideAction(document, action);
      // "Use Plot's choice" on a closet's network gear puts the riser's SW words back too (closet-network.ts).
      const keys = action.type === "resetOverride" ? [action.key] : action.type === "resetOverrides" ? action.keys : action.value === undefined ? [action.key] : [];
      return { ...syncContentsAfterReset(changed, keys), project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof OverrideError ? error.message : "Plot can't reset that change");
    }
  }
  if (isPanelHandAction(action)) {
    try {
      const changed = applyPanelHandAction(document, action);
      return changed === document ? document : { ...changed, project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof PanelHandError ? error.message : "Plot can't make that panel change");
    }
  }
  if (isHandGearAction(action)) {
    try {
      const changed = applyHandGearAction(document, action);
      return changed === document ? document : { ...changed, project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof HandGearError ? error.message : "Plot can't change that layout");
    }
  }
  if (isCustomTableAction(action)) {
    try {
      const table = applyCustomTableAction(document, action);
      // A custom table's notes ride with their rows when rows go out or come in.
      const notes = action.type === "editCustomTable" && document.cellNotes ? shiftCustomNotes(document.cellNotes, `custom:${action.table}`, action) : document.cellNotes;
      const changed = notes === document.cellNotes ? table : withCellNotes(table, notes ?? []);
      return changed === document ? document : { ...changed, project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof CustomTableError ? error.message : "Plot can't change that table");
    }
  }
  if (isCellNoteAction(action)) {
    const notes = applyCellNoteAction(document.cellNotes ?? [], action);
    if (notes === (document.cellNotes ?? [])) return document;
    return { ...withCellNotes(document, notes), project: { ...document.project, updatedAt: nowIso(input.now) } };
  }
  if (isPurgeAction(action)) {
    try {
      const changed = purgeOn(document, action.items);
      if (Object.keys(changed).length === 0) return document;
      return { ...document, ...changed, project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof PurgeError ? error.message : "Plot can't clean up the job");
    }
  }
  if (action.type === "setLabor") {
    try {
      const labor = applyLaborAction(document.labor, action);
      const { labor: _was, ...rest } = document;
      return { ...rest, ...(labor ? { labor } : {}), project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof LaborError ? error.message : "Plot can't change the labor");
    }
  }
  if (isDemoItemAction(action)) {
    try {
      const items = applyDemoItemAction(document.demoItems ?? [], action);
      if (items === (document.demoItems ?? [])) return document;
      const { demoItems: _was, ...rest } = document;
      return { ...rest, ...(items.length > 0 ? { demoItems: items } : {}), project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof DemoItemError ? error.message : "Plot can't change the Demolition List");
    }
  }
  if (isBomItemAction(action)) {
    try {
      const items = applyBomItemAction(document.bomItems ?? [], action);
      if (items === (document.bomItems ?? [])) return document;
      const { bomItems: _was, ...rest } = document;
      return { ...rest, ...(items.length > 0 ? { bomItems: items } : {}), project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof BomItemError ? error.message : "Plot can't change that item");
    }
  }
  if (isTypicalAction(action)) {
    try {
      const changed = applyTypicalAction(document, action);
      if (Object.keys(changed).length === 0) return document;
      // A Typical with a new code takes its live note references along (Camden gap 8).
      const codes = changed.typicals ? changedCodes(document.typicals, changed.typicals) : new Map<string, string>();
      const sections = codes.size ? sectionsWithTypicalRefs(document.sections, codes) : document.sections;
      return { ...document, ...changed, ...(sections !== document.sections ? { sections } : {}), project: { ...document.project, updatedAt: nowIso(input.now) } };
    } catch (error) {
      throw new PlotDocumentError(error instanceof TypicalActionError ? error.message : "Plot can't make that Typical edit");
    }
  }
  switch (action.type) {
    case "setPrintPaper": {
      if (action.paper !== "archD" && action.paper !== "ansiB") throw new PlotDocumentError("Pick Arch D or 11x17");
      if ((document.printPaper ?? "archD") === action.paper) return document;
      const { printPaper: _was, ...rest } = document;
      return { ...rest, ...(action.paper === "ansiB" ? { printPaper: "ansiB" as const } : {}), project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "setLicenseYears": {
      const years = action.years ?? licenseYearsOf(document);
      if (!LICENSE_YEARS.includes(years)) throw new PlotDocumentError("Pick a 1, 3, 5 or 10 year license term");
      const off = action.off ?? Boolean(document.licensesOff);
      for (const term of [action.door, action.intercom]) if (term != null && !LICENSE_YEARS.includes(term)) throw new PlotDocumentError("Pick a 1, 3, 5 or 10 year license term");
      const door = action.door === undefined ? document.doorLicenseYears : action.door ?? undefined;
      const intercom = action.intercom === undefined ? document.intercomLicenseYears : action.intercom ?? undefined;
      if (licenseYearsOf(document) === years && off === Boolean(document.licensesOff) && !action.edits && door === document.doorLicenseYears && intercom === document.intercomLicenseYears) return document;
      const { licenseYears: _was, licensesOff: _off, licenseEdits: had, doorLicenseYears: _door, intercomLicenseYears: _intercom, ...rest } = document;
      const edits: Record<string, { qty?: number; part?: string }> = { ...(had ?? {}) };
      for (const [part, edit] of Object.entries(action.edits ?? {})) {
        if (edit === null) delete edits[part];
        else {
          if (edit.qty !== undefined && (!Number.isInteger(edit.qty) || edit.qty < 0)) throw new PlotDocumentError("A license count is a whole number, 0 or more");
          edits[part] = { ...(edits[part] ?? {}), ...(edit.qty !== undefined ? { qty: edit.qty } : {}), ...(edit.part?.trim() ? { part: edit.part.trim() } : {}) };
        }
      }
      return { ...rest, ...(years === defaultLicenseYears(document) ? {} : { licenseYears: years }), ...(door ? { doorLicenseYears: door } : {}), ...(intercom ? { intercomLicenseYears: intercom } : {}), ...(off ? { licensesOff: true as const } : {}), ...(Object.keys(edits).length ? { licenseEdits: edits } : {}), project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "setExistingCables": {
      if (!["each", "device", "off"].includes(action.rows)) throw new PlotDocumentError("Existing cable rows are each, device or off");
      if ((document.existingCables ?? "each") === action.rows) return document;
      const { existingCables: _was, ...rest } = document;
      return { ...rest, ...(action.rows === "each" ? {} : { existingCables: action.rows }), project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "setDeskStations": {
      if (!["auto", "on", "off"].includes(action.mode)) throw new PlotDocumentError("Desk stations are auto, on or off");
      if ((document.deskStations ?? "auto") === action.mode) return document;
      const { deskStations: _was, ...rest } = document;
      return { ...rest, ...(action.mode === "auto" ? {} : { deskStations: action.mode }), project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "setFireAlarmTieIn": {
      if (!["yes", "no", ""].includes(action.tie)) throw new PlotDocumentError("The fire alarm tie-in is yes, no or blank (the doors decide)");
      if ((document.fireAlarmTieIn ?? "") === action.tie) return document;
      const { fireAlarmTieIn: _was, ...rest } = document;
      return { ...rest, ...(action.tie ? { fireAlarmTieIn: action.tie } : {}), project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "setCableRounding": {
      if (!CABLE_ROUNDINGS.includes(action.rounding)) throw new PlotDocumentError("Pick up, up past a tenth, or nearest");
      if ((document.cableRounding ?? "up") === action.rounding) return document;
      const { cableRounding: _was, ...rest } = document;
      return { ...rest, ...(action.rounding === "up" ? {} : { cableRounding: action.rounding }), project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "setCableAllowance": {
      if (!ALLOWANCE_KEYS.includes(action.key)) throw new PlotDocumentError("That is not a cable allowance");
      const value = action.value === null ? null : checkAllowance(action.key, action.value);
      if (action.value !== null && value === null) {
        const { min, max } = ALLOWANCE_LIMITS[action.key];
        throw new PlotDocumentError(`Type a number from ${min} to ${max}`);
      }
      const next = withAllowance(document.cableAllowances, action.key, value);
      if (JSON.stringify(next ?? null) === JSON.stringify(document.cableAllowances ?? null)) return document;
      const { cableAllowances: _was, ...rest } = document;
      return { ...rest, ...(next ? { cableAllowances: next } : {}), project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "setSymbolStyle": {
      const symbolSizeIn = action.symbolSizeIn === undefined ? projectSymbolSizeIn(document) : wrapDeviceError(() => requireSymbolSize(action.symbolSizeIn!));
      const tagSizePt = action.tagSizePt === undefined ? projectTagPt(document) : wrapDeviceError(() => requireTagSize(action.tagSizePt!));
      const { blackSymbols: _was, lineSymbols: _wasLine, ...rest } = document;
      const black = action.blackSymbols ?? document.blackSymbols === true;
      const lines = action.lineSymbols ?? document.lineSymbols === true;
      return withDevices(
        { ...rest, symbolSizeIn, tagSizePt, ...(black ? { blackSymbols: true as const } : {}), ...(lines ? { lineSymbols: true as const } : {}) },
        withProjectSymbolSize(document.stencil, document.devices, symbolSizeIn),
        input.now,
      );
    }
    case "setDevicePhoto": {
      const device = document.devices.find((item) => item.id === action.deviceId);
      if (!device) throw new PlotDocumentError("That Block is not on this job");
      const had = photoOf(document, device.id);
      if (action.image === null && !had) return document;
      const turn = action.turn ?? (action.image && had && action.image.bytesBase64 === had.image.bytesBase64 ? had.turn : undefined);
      const next = action.image === null ? null : photoFrom(device.id, { kind: "image", ...action.image }, action.note ?? had?.note ?? "", turn);
      if (action.image !== null && !next) throw new PlotDocumentError("Plot can't read that picture. Use a JPEG or a PNG.");
      const photos = withPhoto(document.photos, device.id, next);
      const { photos: _old, ...rest } = document;
      return { ...rest, ...(photos.length ? { photos } : {}), project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "setWallPhoto": {
      // Kept under the key the closet's choices use: a closet of the job by its id, else its room words lowercased.
      const closetKey = choiceClosetKey(document, action.closetKey).key;
      const had = wallPhotoOf(document, closetKey);
      if (action.photo === null && !had) return document;
      const next = action.photo === null ? null : wallPhotoFrom({ ...action.photo, closetKey, image: { kind: "image", ...action.photo.image } });
      if (action.photo !== null && !next) throw new PlotDocumentError("Plot can't read that picture. Use a JPEG or a PNG.");
      const wallPhotos = withWallPhoto(document.wallPhotos, closetKey, next);
      const { wallPhotos: _old, ...rest } = document;
      return { ...rest, ...(wallPhotos.length ? { wallPhotos } : {}), project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "setDevicePhotoNote": {
      const had = photoOf(document, action.deviceId);
      if (!had) throw new PlotDocumentError("That Block has no photo yet");
      const note = cleanNote(action.note);
      if (note === had.note) return document;
      return { ...document, photos: withPhoto(document.photos, action.deviceId, { ...had, note }), project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "setBlockSymbolStyle": {
      if (!document.stencil.blocks.some((block) => block.id === action.blockId)) throw new PlotDocumentError("That symbol is not in this job");
      const { [action.blockId]: _was, ...others } = document.symbolStyles ?? {};
      // Matching the job's set is no choice of its own: it follows the job's set from then on.
      const own = action.style && action.style !== symbolStyleOf({ ...(document.lineSymbols ? { lineSymbols: true as const } : {}) }) ? { [action.blockId]: action.style } : {};
      const styles = { ...others, ...own };
      const { symbolStyles: _old, ...rest } = document;
      return { ...rest, ...(Object.keys(styles).length ? { symbolStyles: styles } : {}), project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "useProjectSymbolSize": {
      const ids = new Set(action.deviceIds);
      const freed = document.devices.map((device) => {
        if (!ids.has(device.id) || !device.sizeOverride) return device;
        const { sizeOverride: _drop, ...rest } = device;
        return rest as Device;
      });
      return withDevices(document, withProjectSymbolSize(document.stencil, freed, projectSymbolSizeIn(document)), input.now);
    }
    case "renameProject": {
      const name = requireProjectName(action.name);
      const was = document.project.name;
      // A title block that printed the old Project name follows the rename; one
      // he typed something else into keeps it (critique 5, finding 9).
      // A sheet named after the old name (a walk's plan comes in as "Walk,
      // page 2", KAL-960) follows it too; a name he chose stays.
      const sections = document.sections.map((section) => ({
        ...section,
        sheets: section.sheets.map((sheet) => {
          const projectName = sheet.titleBlock.projectName === was || sheet.titleBlock.projectName.trim() === "" ? name : sheet.titleBlock.projectName;
          const sheetName = renamedWithProject(sheet.name, was, name);
          const drawingTitle = renamedWithProject(sheet.titleBlock.drawingTitle, was, name);
          if (projectName === sheet.titleBlock.projectName && sheetName === sheet.name && drawingTitle === sheet.titleBlock.drawingTitle) return sheet;
          return { ...sheet, name: sheetName, titleBlock: { ...sheet.titleBlock, projectName, drawingTitle } };
        }),
      }));
      return {
        ...document,
        sections,
        project: {
          ...document.project,
          name: requireProjectName(action.name),
          updatedAt: nowIso(input.now),
        },
      };
    }
    case "createSheet":
      return createSheetOn({
        document,
        section: action.section,
        name: action.name,
        buildingFloor: action.buildingFloor,
        now: input.now,
      });
    case "duplicateSheet":
      return duplicateSheetOn({
        document,
        sheetId: action.sheetId,
        buildingFloor: action.buildingFloor,
        bringDevices: action.bringDevices,
        title: action.title,
        copyPatch: action.copyPatch,
        copyLocation: action.copyLocation,
        copyRevisions: action.copyRevisions,
        now: input.now,
      });
    case "setLastOpenSheet":
      return setLastOpenSheetOn({ document, sheetId: action.sheetId, now: input.now });
    case "setViewportViews":
      return setViewportViewsOn(document, action.views);
    case "setSheetBuildingFloor":
      return setSheetBuildingFloorOn({
        document,
        sheetId: action.sheetId,
        buildingFloor: action.buildingFloor,
        ...(action.floorAreas !== undefined ? { floorAreas: action.floorAreas } : {}),
        now: input.now,
      });
    case "dropDevice": {
      const items = action.more?.length ? [action, ...action.more] : [action];
      let ready = document;
      const readiedBlocks = new Set<string>();
      for (const item of items) {
        if (item.typicalId && !document.typicals.some((typical) => typical.id === item.typicalId)) throw new PlotDocumentError("That Typical is not in this Project");
        if (!item.ownTypical && !item.typicalId && !readiedBlocks.has(item.blockId)) {
          readiedBlocks.add(item.blockId);
          ready = readyBlockDefault(ready, item.blockId);
        }
      }
      const sheetsById = new Map(allSheets(ready).map((sheet) => [sheet.id, sheet]));
      const drops = items.map((item) => {
        const sheet = sheetsById.get(item.sheetId);
        if (!sheet) throw new PlotDocumentError(`Page ${item.sheetId} is not in this Project`);
        if (!holdsDevices(sheet)) throw new PlotDocumentError(notAFloorPlanMessage(ready, sheet, "Place"));
        return {
          sheet,
          blockId: item.blockId,
          xIn: item.xIn,
          yIn: item.yIn,
          tag: item.tag,
          suiteId: item.suiteId,
          wing: item.wing,
          location: item.location,
          walkCategory: item.walkCategory,
        };
      });
      const devices = wrapDeviceError(() =>
        dropDevicesOn({
          stencil: ready.stencil,
          devices: ready.devices,
          drops,
          symbolSizeIn: projectSymbolSizeIn(ready),
        }),
      );
      const linked = devices.map((device, index): Device => {
        const typicalId = items[index - ready.devices.length]?.typicalId;
        return typicalId ? { ...device, typical: { kind: "ref", typicalId, override: true } } : device;
      });
      const placed = withDroppedStrobeMatched(document, withDevices(ready, linked, input.now));
      // A speaker dropped on its Block's Typical buys EDC's (paging-speaker-default.ts); one on a Typical of his own keeps none.
      // On a job the owner furnishes (owner-furnish.ts), a new Device comes in owner furnished.
      const allOwnTypical = items.every((item) => item.ownTypical === true || item.typicalId !== undefined);
      return withOwnerFurnishedDrops(document, allOwnTypical ? placed : withDroppedSpeakerModel(document, placed));
    }
    case "unplaceDevices": {
      const ids = new Set(action.deviceIds);
      const missing = action.deviceIds.filter((id) => !document.devices.some((device) => device.id === id));
      if (missing.length > 0) throw new PlotDocumentError(`No Block ${missing[0]}.`);
      return withDevices(document, document.devices.map((device) => (ids.has(device.id) && device.placement.kind === "placed" ? { ...device, placement: { kind: "unplaced" as const } } : device)), input.now);
    }
    case "createUnplacedDevice": {
      const made = createUnplacedDeviceActionOn({
        document: action.ownTypical ? document : readyBlockDefault(document, action.blockId),
        blockId: action.blockId,
        buildingFloor: action.buildingFloor,
        now: input.now,
      });
      return withOwnerFurnishedDrops(document, action.ownTypical ? made : withDroppedSpeakerModel(document, made));
    }
    case "deleteDevice":
      return deleteDeviceActionOn({
        document,
        deviceId: action.deviceId,
        mode: action.mode,
        byField: action.byField,
        now: input.now,
      });
    case "restoreDevice":
      return restoreDeviceOn(document, action.deviceId, input.now);
    case "setNorthArrow":
      return setNorthArrowOn(document, action.sheetId, action.deg, action.hidden, action.corner, action.shift, input.now, action.unknown, action.onPlan);
    case "placeClosetSpot":
      return placeClosetSpotOn(document, action.closetId, action.sheetId, action.at, action.only === true, action.label, input.now, action.knee, action.aim, action.labelWidthIn, action.riser);
    case "addGeneralNotes":
      return updateSheet(document, action.sheetId, withGeneralNotes(document, requireSheet(document, action.sheetId)), input.now);
    case "setSuiteFields":
      return setSuiteFieldsOn(document, action, (doc, deviceId, value) => applyActionCore({ document: doc, action: { type: "editScheduleField", deviceId, field: "location", value }, now: input.now }), input.now);
    case "takeCategory": {
      const ready = action.blockId ? readyBlockDefault(document, action.blockId) : document;
      return action.blockId ? withDevices(ready, takeCategoryOn(ready, action, input.now).devices, input.now) : takeCategoryOn(ready, action, input.now);
    }
    case "keepWalk":
      return { ...document, walks: withWalk(document.walks, action.walk) };
    case "setSheetOwnSite":
      return setSheetOwnSiteOn(document, action.sheetId, action.own, input.now);
    case "placeAmps": {
      if (closetsOf(document).length === 0) throw new PlotDocumentError("Add a closet first. Plot runs each speaker to one.");
      const next = placeAmpsOn(document, (doc, step) => applyActionCore({ document: doc, action: step as PlotAction, now: input.now }));
      if (next === document) throw new PlotDocumentError("Every speaker has its zone, and every zone Plot can size has its amplifier.");
      return next;
    }
    case "placePanels": {
      if (closetsOf(document).length === 0) throw new PlotDocumentError("Add a closet first. Plot hangs each panel in one.");
      if (!panelBlock(document)) throw new PlotDocumentError("This job has no access panel Block. Add one from the Stencil first.");
      const next = placePanelsOn(document, (doc, step) => applyActionCore({ document: doc, action: step as PlotAction, now: input.now }), action.closetId);
      if (next !== document) return next;
      const closet = closetsOf(document).find((one) => one.id === action.closetId);
      const left = panelNeeds(document).filter((need) => !action.closetId || need.closet.id === action.closetId);
      if (left.length === 0) throw new PlotDocumentError(closet ? `No door in ${closet.name} is waiting for a panel. Nothing changed.` : "No door is waiting for a panel. A door with a Panel typed in keeps that one. Nothing changed.");
      throw new PlotDocumentError(`Another panel in ${left.map((need) => closetNameIn(need.closet, closetsOf(document))).join(" or ")} would not give its doors a port. Open Issue to see why. Nothing changed.`);
    }
    case "setPanelDoors": {
      const device = document.devices.find((one) => one.id === action.deviceId);
      if (!device || !isPanelDevice(document.stencil, device)) throw new PlotDocumentError("Pick an access panel first.");
      if (Boolean(device.closetDoors) === (action.from === "closet")) return document;
      const { closetDoors: _was, ...rest } = device;
      return withDevices(document, document.devices.map((one) => (one === device ? (action.from === "closet" ? { ...rest, closetDoors: true as const } : rest) : one)), input.now);
    }
    case "setSheetNotToScale": {
      const current = requireSheet(document, action.sheetId);
      if (current.kind !== "plan") throw new PlotDocumentError("Only a plan Page can be marked not to scale.");
      if (Boolean(current.notToScale) === action.on) return document;
      const { notToScale: _was, ...rest } = current;
      return updateSheet(document, action.sheetId, action.on ? { ...rest, notToScale: true } : rest, input.now);
    }
    case "setUnderlayPrinted": {
      // A plan placed off a wrong printed scale keeps its claim on the PDF, and Issue warned on it after a true measure
      // with no way to clear it short of placing the plan again (blind test set 7 job 03 gap 10).
      const current = requireSheet(document, action.sheetId);
      const underlay = current.viewport.underlay;
      if (!underlay || underlay.source.kind !== "pdf") throw new PlotDocumentError("Only a PDF floor plan says its own scale.");
      const { printed: _was, ...source } = underlay.source;
      if ((underlay.source.printed ?? null) === action.printed) return document;
      const next = action.printed !== null && Number.isFinite(action.printed) && action.printed > 0 ? { ...source, printed: action.printed } : source;
      return updateSheet(document, action.sheetId, { ...current, viewport: { ...current.viewport, underlay: { ...underlay, source: next } } }, input.now);
    }
    case "setSheetLineUp": {
      const current = requireSheet(document, action.sheetId);
      const { lineUp: _was, ...rest } = current;
      if (!action.lineUp) return current.lineUp ? updateSheet(document, action.sheetId, rest, input.now) : document;
      if (action.lineUp.sheetId === current.id) throw new PlotDocumentError("Pick another plan to line this one up with.");
      requireSheet(document, action.lineUp.sheetId);
      return updateSheet(document, action.sheetId, { ...rest, lineUp: action.lineUp }, input.now);
    }
    case "setSheetElevation": {
      const current = requireSheet(document, action.sheetId);
      if (current.kind !== "plan") throw new PlotDocumentError("Only a plan Page can show an elevation or photo.");
      if (Boolean(current.elevation) === action.on) return document;
      const { elevation: _was, ...rest } = current;
      return updateSheet(document, action.sheetId, action.on ? { ...rest, elevation: true } : rest, input.now);
    }
    case "setViewLocked": {
      const current = requireSheet(document, action.sheetId);
      if (Boolean(current.viewLocked) === action.on) return document;
      const { viewLocked: _was, ...rest } = current;
      return updateSheet(document, action.sheetId, action.on ? { ...rest, viewLocked: true } : rest, input.now);
    }
    case "setPlanView":
      return setPlanViewOn(document, action.sheetId, action, input.now);
    case "setOwnKeyPlan": {
      const current = requireSheet(document, action.sheetId);
      if (current.kind !== "plan") throw new PlotDocumentError("Only a plan Page has a key plan.");
      const size = action.size;
      if (size && !(size.widthIn >= 0.5 && size.widthIn <= 6 && size.heightIn >= 0.3 && size.heightIn <= 6)) throw new PlotDocumentError("A key plan is 0.5 to 6 inches wide and 0.3 to 6 tall.");
      const { keyPlanOwn: _was, ...rest } = current;
      return updateSheet(document, action.sheetId, size ? { ...rest, keyPlanOwn: { widthIn: size.widthIn, heightIn: size.heightIn, ...(size.shapeId ? { shapeId: size.shapeId } : {}) } } : rest, input.now);
    }
    case "setSheetInSet":
      return setSheetInSetOn(document, action.sheetId, action.inSet, input.now);
    case "editTitleBlockField":
      return editTitleBlockOn({
        document,
        sheetId: action.sheetId,
        edit: action.edit,
        now: input.now,
      });
    case "placeUnderlay": {
      const { type: _type, sheetId, ...source } = action;
      return placeUnderlayOn({
        document,
        sheetId,
        source,
        now: input.now,
      });
    }
    case "setUnderlayDisplay": {
      const current = requireSheet(document, action.sheetId);
      if (!current.viewport.underlay) {
        throw new PlotDocumentError(`Page ${action.sheetId} has no floor plan`);
      }
      const underlay = withUnderlayDisplay(current.viewport.underlay, action.display);
      return updateSheet(document, action.sheetId, { ...current, viewport: { ...current.viewport, underlay } }, input.now);
    }
    case "setPlanLayers": {
      const current = requireSheet(document, action.sheetId);
      const was = current.viewport.underlay;
      if (!was || was.source.kind !== "pdf") throw new PlotDocumentError("Plan layers are for a PDF, DXF or DWG floor plan. This Page has none.");
      const underlay = withLayersOff(was, action.off);
      return updateSheet(document, action.sheetId, { ...current, viewport: { ...current.viewport, underlay } }, input.now);
    }
    case "cleanUnderlayScan": {
      const current = requireSheet(document, action.sheetId);
      const was = current.viewport.underlay;
      if (!was || was.source.kind !== "image") throw new PlotDocumentError("Clean scan is for a picture plan (a scan or a photo). This Page has none.");
      if (!action.bytesBase64) throw new PlotDocumentError("The cleaned picture is empty.");
      const asScanned = was.source.asScanned ?? { mimeType: was.source.mimeType, bytesBase64: was.source.bytesBase64 };
      const clean = normalizeClean(action.clean as unknown as Record<string, unknown>);
      const underlay = { ...was, source: { ...was.source, mimeType: action.mimeType, bytesBase64: action.bytesBase64, asScanned, clean } };
      return updateSheet(document, action.sheetId, { ...current, viewport: { ...current.viewport, underlay } }, input.now);
    }
    case "swapUnderlayPicture": {
      const current = requireSheet(document, action.sheetId);
      const was = current.viewport.underlay;
      if (!was || (was.source.kind !== "image" && !(action.fromPdfScan && was.source.kind === "pdf"))) throw new PlotDocumentError("Swap picture is for a picture plan (PNG or JPEG). This Page has none.");
      if (classifyUnderlay({ fileName: action.fileName, mimeType: action.mimeType }) !== "image") throw new PlotDocumentError("Swap picture takes a PNG or JPEG.");
      if (!action.bytesBase64 || !(action.sourceWidth > 0) || !(action.sourceHeight > 0)) throw new PlotDocumentError("The new picture is empty.");
      const shapeOld = was.source.width / was.source.height;
      const shapeNew = action.sourceWidth / action.sourceHeight;
      if (Math.abs(shapeNew / shapeOld - 1) > SWAP_SHAPE_SLACK) {
        throw new PlotDocumentError(`The new picture is ${action.sourceWidth} x ${action.sourceHeight}, not the shape of the old one (${was.source.width} x ${was.source.height}), so it would not sit on the same spots. Crop it to the old shape first, or place it as a new plan.`);
      }
      const kx = action.sourceWidth / was.source.width;
      const ky = action.sourceHeight / was.source.height;
      const clip = was.clip ? { x0: was.clip.x0 * kx, y0: was.clip.y0 * ky, x1: was.clip.x1 * kx, y1: was.clip.y1 * ky } : undefined;
      // A clean scan was of the old picture: the new one comes in as it is.
      // The new picture stands as the plan on show does, whichever way up the old file was.
      const { asScanned: _scan, clean: _clean, printed: _printed, turned: _turned, levelled: _levelled, ...rest } = was.source;
      // From a PDF's scan the page's own words go: it is a picture of one page now, in pixels.
      const fromPdf = was.source.kind === "pdf" ? { kind: "image" as const, page: 1, pageCount: 1, unit: "px" as const } : {};
      const source = { ...rest, ...fromPdf, fileName: action.fileName, mimeType: action.mimeType, bytesBase64: action.bytesBase64, width: action.sourceWidth, height: action.sourceHeight, ...(was.source.kind === "image" && was.source.printed ? { printed: was.source.printed } : {}) };
      // A page of a many-page PDF kept its scale under its page number; the picture is page 1.
      const pageScales = was.source.kind === "pdf" ? was.pageScales.filter((scale) => scale.page === was.source.page).map((scale) => ({ ...scale, page: 1 })) : was.pageScales;
      const underlay: Underlay = { ...was, source, pageScales, ...(clip ? { clip } : {}) };
      return updateSheet(document, action.sheetId, { ...current, viewport: { ...current.viewport, underlay } }, input.now);
    }
    case "restoreUnderlayScan": {
      const current = requireSheet(document, action.sheetId);
      const was = current.viewport.underlay;
      if (!was?.source.asScanned || was.source.kind !== "image") throw new PlotDocumentError("This plan is as it was scanned: Clean scan is not on.");
      const { asScanned, clean: _clean, ...rest } = was.source;
      const underlay = { ...was, source: { ...rest, mimeType: asScanned.mimeType, bytesBase64: asScanned.bytesBase64 } };
      return updateSheet(document, action.sheetId, { ...current, viewport: { ...current.viewport, underlay } }, input.now);
    }
    case "placeImportedShapes": {
      const placed = wrapDrawError(() => placeImportedShapesOn({ sheet: requireSheet(document, action.sheetId), groups: document.groups, action }));
      return { ...updateSheet(document, action.sheetId, placed.sheet, input.now), groups: placed.groups, selection: placed.selection };
    }
    case "updateFieldMark": {
      const current = requireSheet(document, action.sheetId);
      const [replacement] = parseShapes([action.shape]);
      const existing = current.shapes.find((shape) => shape.id === replacement?.id);
      if (!replacement || !existing || existing.layerId !== replacement.layerId) throw new PlotDocumentError("That field mark is not on this Page.");
      wrapSelectError(() => assertUnlocked({ sheet: current, layers: document.layers, layerId: existing.layerId, verb: "edit" }));
      const shapes = current.shapes.map((shape) => shape.id === replacement.id ? replacement : shape);
      const next = { ...current, shapes };
      if (action.wordsOnly) return updateSheet(document, action.sheetId, withFieldWordsSeen(next, replacement, action.factsAt), input.now);
      const drawn = action.drawn?.id === replacement.id ? action.drawn : replacement;
      const seen = action.factsAt ? withMarkFacts(drawn, { note: replacement.note ?? "", subject: replacement.subject ?? "" }) : drawn;
      return updateSheet(document, action.sheetId, withFieldMarksSeen(next, [seen], action.taken, action.factsAt), input.now);
    }
    case "addFieldMarks": {
      const current = requireSheet(document, action.sheetId);
      // Each one read as a saved Shape is, so a damaged one is refused before it lands.
      const added = parseShapes(action.shapes);
      const taken = new Set(current.shapes.map((shape) => shape.id));
      if (added.some((shape) => taken.has(shape.id))) throw new PlotDocumentError("A field mark's id is taken on this Sheet.");
      const marked = updateSheet(document, action.sheetId, withFieldMarksSeen({ ...current, shapes: [...current.shapes, ...added] }, added, action.taken, action.factsAt), input.now);
      return action.groups?.length ? { ...marked, groups: withFieldGroups(marked.groups, action.sheetId, action.groups, added) } : marked;
    }
    case "restoreMarks": {
      const current = requireSheet(document, action.sheetId);
      const taken = new Set(current.shapes.map((shape) => shape.id));
      const back = parseShapes(action.shapes).filter((shape) => !taken.has(shape.id));
      if (back.length === 0) throw new PlotDocumentError("That annotation is on the Page already.");
      const layers = new Set(document.layers.map((layer) => layer.id));
      // Its Layer went after it did: it comes back on the Annotations Layer.
      const shapes = back.map((shape) => (layers.has(shape.layerId) ? shape : { ...shape, layerId: "layer-shapes" }));
      return updateSheet(document, action.sheetId, { ...current, shapes: [...current.shapes, ...shapes] }, input.now);
    }
    case "setMarkFacts":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => setMarkFactsOn(sheet, action.shapeIds, action.facts)),
      }));
    case "makeWipeout":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => makeWipeoutsOn(sheet, action.shapeIds, action.colors)),
      }));
    case "drawStamp":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({ sheet: wrapDrawError(() => drawStampOn(sheet, action)) }));
    case "drawNote":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({ sheet: wrapDrawError(() => drawNoteOn(sheet, action)) }));
    case "setNote":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({ sheet: wrapDrawError(() => setNoteOn(sheet, action)) }));
    case "drawLink":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({ sheet: wrapDrawError(() => drawLinkOn(sheet, action)) }));
    case "setLink":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({ sheet: wrapDrawError(() => setLinkOn(sheet, action)) }));
    case "drawPicture":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => drawPictureOn(sheet, action)),
      }));
    case "drawWipeout":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => {
          const drawn = action.points ? drawPolygonOn(sheet, { points: action.points }) : action.a && action.b ? drawRectangleOn(sheet, { a: action.a, b: action.b }) : null;
          if (!drawn) throw new Error("A Wipeout needs two corners or three points or more.");
          const added = drawn.shapes.at(-1)!;
          const named = action.id ? { ...drawn, shapes: [...drawn.shapes.slice(0, -1), { ...added, id: action.id }] } : drawn;
          return makeWipeoutsOn(named, [action.id ?? added.id], action.color);
        }),
      }));
    case "setShapeStyle": {
      const current = requireSheet(document, action.sheetId);
      const styled = withShapeStyle(current, action.shapeIds, action.style);
      // A border turned to cloud is tagged with the current revision, as a new cloud is.
      const revision = action.style.border === "cloud" ? currentRevision(current, document.issues) : undefined;
      const tagged = revision ? { ...styled, shapes: styled.shapes.map((shape) => (action.shapeIds.includes(shape.id) && shape.border === "cloud" && !isWords(shape) && !shape.revision ? { ...shape, revision } : shape)) } : styled;
      return updateSheet(document, action.sheetId, tagged, input.now);
    }
    case "setShapeFill": {
      const current = requireSheet(document, action.sheetId);
      return updateSheet(document, action.sheetId, withShapeFill(current, action.shapeIds, action.fill), input.now);
    }
    case "setUnderlayTrace": {
      const current = requireSheet(document, action.sheetId);
      if (!current.viewport.underlay) {
        throw new PlotDocumentError("Place a floor plan or photo first");
      }
      const underlay = withUnderlayTrace(current.viewport.underlay, action.trace);
      return updateSheet(document, action.sheetId, { ...current, viewport: { ...current.viewport, underlay } }, input.now);
    }
    case "setUnderlayClip":
    case "clearUnderlayClip": {
      const current = requireSheet(document, action.sheetId);
      const was = current.viewport.underlay;
      if (!was) throw new PlotDocumentError("Place a floor plan first");
      if (isLayerLocked(current.layerStates, was.layerId)) throw new PlotDocumentError("The floor plan is locked. Unlock it to crop it.");
      if (action.type === "clearUnderlayClip" && !was.clip) throw new PlotDocumentError("The floor plan has no crop");
      let underlay: Underlay;
      try {
        underlay = withUnderlayClip(was, action.type === "setUnderlayClip" ? action.clip : null);
      } catch (error) {
        throw new PlotDocumentError(error instanceof Error ? error.message : "Plot can't crop the floor plan");
      }
      return updateSheet(document, action.sheetId, { ...current, viewport: { ...current.viewport, underlay } }, input.now);
    }
    case "setTextSize": {
      const current = requireSheet(document, action.sheetId);
      return updateSheet(document, action.sheetId, wrapDrawError(() => withTextSize(current, action.shapeIds, action.sizePt)), input.now);
    }
    case "setTextLook": {
      const current = requireSheet(document, action.sheetId);
      const looked = wrapDrawError(() => withTextLook(current, action.shapeIds, action.look));
      return looked === current ? document : updateSheet(document, action.sheetId, looked, input.now);
    }
    case "deleteShapes": {
      let sheet = requireSheet(document, action.sheetId);
      if (action.shapeIds.length === 0) throw new PlotDocumentError("Say which Annotations to delete");
      for (const id of action.shapeIds) {
        const shape = sheet.shapes.find((item) => item.id === id);
        if (!shape) throw new PlotDocumentError("That Annotation is not on this Page");
        wrapSelectError(() => assertUnlocked({ sheet, layers: document.layers, layerId: shape.layerId, verb: "erase" }));
        sheet = deleteShapeOn(sheet, id);
      }
      if (action.byField) sheet = withoutFieldMarksSeen(sheet, action.shapeIds);
      return pruneDocument(updateSheet(document, action.sheetId, sheet, input.now));
    }
    case "setTextBackground": {
      const current = requireSheet(document, action.sheetId);

      return updateSheet(document, action.sheetId, withTextBackground(current, action.shapeIds, action.background), input.now);
    }
    case "nudgeUnderlay":
      return nudgeUnderlayOn({
        document,
        sheetId: action.sheetId,
        xIn: action.xIn,
        yIn: action.yIn,
        now: input.now,
      });
    case "movePlan":
      return movePlanOn(document, action.sheetId, action.dxIn, action.dyIn, input.now);
    case "resizePlan":
      return resizePlanOn(document, action.sheetId, { ...(action.k !== undefined ? { k: action.k } : {}), ...(action.fit ? { fit: true as const } : {}), ...(action.pivot ? { pivot: action.pivot } : {}) }, input.now);
    case "levelPlan": {
      const current = requireSheet(document, action.sheetId);
      const cameras = new Set(document.stencil.blocks.filter((block) => block.figure === "camera").map((block) => block.id));
      let turned: { sheet: Sheet; devices: Device[] };
      try {
        turned = levelPlanContents({ sheet: current, devices: document.devices, deg: action.deg, ...(action.baked ? { baked: action.baked } : {}), ...(action.keepRoutes ? { keepRoutes: true } : {}), isCamera: (device) => cameras.has(device.blockId) });
      } catch (error) {
        throw new PlotDocumentError(error instanceof Error ? error.message : "Plot can't turn the plan");
      }
      return withDevices(updateSheet(document, action.sheetId, turned.sheet, input.now), turned.devices, input.now);
    }
    case "turnPlan":
      return turnPlanOn(document, action.sheetId, action.deg, action, action.fit === true, input.now);
    case "pullIntoViewport": {
      let pulled: PlotDocument;
      try {
        pulled = pullInsideFrame(document, action.sheetId);
      } catch (error) {
        throw new PlotDocumentError(error instanceof Error ? error.message : "Plot can't pull anything inside");
      }
      return { ...pulled, project: { ...pulled.project, updatedAt: nowIso(input.now) } };
    }
    case "setDrawingScale": {
      const current = requireSheet(document, action.sheetId);
      // A plan scaled off a length that turned out wrong goes back to no scale ("not to scale", Saint James and
      // Varisco B04, Nov 10): this page's scale is dropped, so nothing measures off it until it is set again.
      const plan = current.viewport.underlay;
      if (plan && action.label === null) {
        const pageScales = plan.pageScales.filter((one) => one.page !== plan.source.page);
        if (pageScales.length === plan.pageScales.length && current.viewport.drawingScale === null) return document;
        return updateSheet(document, action.sheetId, { ...current, viewport: { ...current.viewport, drawingScale: null, underlay: { ...plan, pageScales } } }, input.now);
      }
      if (plan) throw new PlotDocumentError("This Page has a floor plan: set its Drawing Scale off two points on it");
      const label = action.label === null ? null : modernScaleLabel(action.label.trim());
      if (label !== null && !(scaleOfLabel(label) ?? 0)) throw new PlotDocumentError(`"${action.label}" is not a Drawing Scale, like 1" = 20'-0"`);
      if (label === current.viewport.drawingScale) return document;
      return updateSheet(document, action.sheetId, { ...current, viewport: { ...current.viewport, drawingScale: label } }, input.now);
    }
    case "calibrateDrawingScale": {
      const { type: _type, sheetId, ...calibration } = action;
      return calibrateDrawingScaleOn({
        document,
        sheetId,
        calibration,
        now: input.now,
      });
    }
    case "addNotes":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({ sheet: fitNotesFrame(addNotesOn(sheet, action.at)) }));
    case "placeSheetTable":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: placeSheetTable(sheet, action.kind),
      }));
    case "moveSheetTable":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: moveSheetTable(sheet, {
          xIn: action.xIn,
          yIn: action.yIn,
          widthIn: action.widthIn,
          heightIn: action.heightIn,
        }),
      }));
    case "drawView":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: addSheetView(sheet, action.a, action.b),
      }));
    case "moveSheetView":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: moveSheetView(sheet, action.viewId, action.xIn, action.yIn, { widthIn: action.widthIn, heightIn: action.heightIn }),
      }));
    case "setSheetViewZoom":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: setSheetViewZoom(sheet, action.viewId, action.zoom),
      }));
    case "addNoteItem":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: fitNotesFrame(addNoteItemOn(sheet, action.text ?? "")),
      }));
    case "makeNotesLive": {
      let next: PlotDocument = document.notesLive ? document : { ...document, notesLive: true };
      for (const edit of action.edits) {
        const sheet = requireSheet(next, edit.sheetId);
        if (!sheet.notes?.notes.some((note) => note.id === edit.noteId)) throw new PlotDocumentError(`${drawingNumber(sheet.id)} has no such note`);
        next = updateSheet(next, sheet.id, fitNotesFrame(editNoteOn(sheet, { noteId: edit.noteId, text: edit.text })), input.now);
      }
      return next;
    }
    case "editNote":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: fitNotesFrame(editNoteOn(sheet, { noteId: action.noteId, number: action.number, text: action.text })),
      }));
    case "deleteNote":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: fitNotesFrame(deleteNoteOn(sheet, action.noteId)),
      }));
    case "moveNotes":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => {
        if (sheet.notes && isLayerLocked(sheet.layerStates, sheet.notes.layerId)) {
          throw new PlotDocumentError("The Keynotes Layer is locked on this Page");
        }
        return { sheet: fitNotesFrame(moveNotesOn(sheet, action.xIn, action.yIn, action.auto === true)) };
      });
    case "resizeNotes":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => {
        if (sheet.notes && isLayerLocked(sheet.layerStates, sheet.notes.layerId)) {
          throw new PlotDocumentError("The Keynotes Layer is locked on this Page");
        }
        const at = action.xIn !== undefined && action.yIn !== undefined ? { xIn: action.xIn, yIn: action.yIn } : undefined;
        return { sheet: fitNotesFrame(resizeNotesOn(sheet, action.widthIn, action.heightIn, at, action.auto === true)) };
      });
    case "addMarker":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: addMarkerOn(sheet, {
          noteId: action.noteId,
          xIn: action.xIn,
          yIn: action.yIn,
          puff: action.puff,
        }),
      }));
    case "retargetMarker":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: retargetMarkerOn(sheet, action.markerId, action.noteId),
      }));
    case "setMarkerPuff":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: setMarkerPuffOn(sheet, action.markerId, action.puff),
      }));
    case "deleteMarker":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: deleteMarkerOn(sheet, action.markerId),
      }));
    case "selectNote":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) =>
        selectNoteOn(sheet, document.selection, action.noteId),
      );
    case "selectMarker":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) =>
        selectMarkerOn(sheet, document.selection, action.markerId),
      );
    case "selectItems":
      return selectItemsOn({ document, sheetId: action.sheetId, items: action.items, member: action.member, now: input.now });
    case "selectWindow":
      return selectGeometryOn({
        document,
        sheetId: action.sheetId,
        now: input.now,
        items: pickByWindow({
          sheet: requireSheet(document, action.sheetId),
          devices: document.devices,
          groups: document.groups,
          x0: action.x0,
          y0: action.y0,
          x1: action.x1,
          y1: action.y1,
        }),
      });
    case "selectCrossing":
      return selectGeometryOn({
        document,
        sheetId: action.sheetId,
        now: input.now,
        items: pickByCrossing({
          sheet: requireSheet(document, action.sheetId),
          devices: document.devices,
          groups: document.groups,
          x0: action.x0,
          y0: action.y0,
          x1: action.x1,
          y1: action.y1,
        }),
      });
    case "selectLasso":
      return selectGeometryOn({
        document,
        sheetId: action.sheetId,
        now: input.now,
        items: pickByLasso({
          sheet: requireSheet(document, action.sheetId),
          devices: document.devices,
          groups: document.groups,
          points: action.points,
        }),
      });
    case "clearSelection":
      return pruneDocument({
        ...document,
        project: { ...document.project, updatedAt: nowIso(input.now) },
        selection: emptySelection(),
      });
    case "groupSelection":
      return {
        ...document,
        project: { ...document.project, updatedAt: nowIso(input.now) },
        groups: wrapSelectError(() => groupSelectionOn({ selection: document.selection, groups: document.groups })),
      };
    case "ungroupSelection":
      return {
        ...document,
        project: { ...document.project, updatedAt: nowIso(input.now) },
        groups: wrapSelectError(() => ungroupSelectionOn({ selection: document.selection, groups: document.groups })),
      };
    case "eraseAt":
      return eraseAtOn({ document, sheetId: action.sheetId, xIn: action.xIn, yIn: action.yIn, now: input.now });
    case "deleteSelection":
      return action.cut
        ? { ...deleteSelectionOn({ document, mode: "gap", now: input.now }), deviceDeleteMode: document.deviceDeleteMode }
        : deleteSelectionOn({ document, mode: action.mode, now: input.now });
    case "offsetDeviceSymbol": {
      const sheet = requireSheet(document, action.sheetId);
      const ids = new Set(action.deviceIds);
      const said = action.to ?? action.by;
      if (!action.reset && action.mark === undefined && (!said || !Number.isFinite(said.dxIn) || !Number.isFinite(said.dyIn))) throw new PlotDocumentError("Say how far to move the symbol");
      for (const device of document.devices) if (ids.has(device.id)) wrapSelectError(() => assertUnlocked({ sheet, layers: document.layers, layerId: lockLayerOf(sheet.layerStates, device), verb: "move" }));
      let changed = false;
      const devices = document.devices.map((device) => {
        const place = device.placement;
        if (!ids.has(device.id) || place.kind !== "placed" || place.sheetId !== sheet.id) return device;
        const was = device.symbolAt ?? { dxIn: 0, dyIn: 0 };
        const next = action.reset ? { dxIn: 0, dyIn: 0 } : action.to ? { dxIn: action.to.dxIn, dyIn: action.to.dyIn } : action.by ? { dxIn: was.dxIn + action.by.dxIn, dyIn: was.dyIn + action.by.dyIn } : { dxIn: was.dxIn, dyIn: was.dyIn };
        const quiet = action.mark === undefined ? Boolean(device.symbolAt?.noMark) : !action.mark;
        if (Math.abs(next.dxIn) > SYMBOL_AT_MAX_IN || Math.abs(next.dyIn) > SYMBOL_AT_MAX_IN) throw new PlotDocumentError(`Keep ${device.name}'s symbol within ${SYMBOL_AT_MAX_IN} in of its real spot`);
        const move = { dxIn: next.dxIn - was.dxIn, dyIn: next.dyIn - was.dyIn };
        if (move.dxIn === 0 && move.dyIn === 0 && quiet === Boolean(device.symbolAt?.noMark)) return device;
        changed = true;
        const { symbolAt: _was, ...rest } = device;
        // A bubble he pinned stays where it is on the paper: its offset is from the symbol's middle, which moved.
        const pinned = { ...(device.tagAt ? { tagAt: { ...device.tagAt, dxIn: device.tagAt.dxIn - move.dxIn, dyIn: device.tagAt.dyIn - move.dyIn } } : {}) };
        return Math.hypot(next.dxIn, next.dyIn) < SYMBOL_AT_MIN_IN ? { ...rest, ...pinned } : { ...rest, ...pinned, symbolAt: quiet ? { ...next, noMark: true as const } : next };
      });
      return changed ? withDevices(document, devices, input.now) : document;
    }
    case "moveDevices": {
      const sheet = requireSheet(document, action.sheetId);
      // A Device on a locked Layer can be picked, to read its card, but not moved: Delete and Erase already
      // said so, while the arrow keys still nudged it (broken-feel audit, 2026-11-10).
      for (const id of action.deviceIds) {
        const device = document.devices.find((item) => item.id === id);
        if (device) wrapSelectError(() => assertUnlocked({ sheet, layers: document.layers, layerId: lockLayerOf(sheet.layerStates, device), verb: "move" }));
      }
      const devices = wrapSelectError(() =>
        moveDevicesOn({ devices: document.devices, sheet, deviceIds: action.deviceIds, dxIn: action.dxIn, dyIn: action.dyIn }),
      );
      // Picked routes ride the same move, so they are not bent a second time by the Devices they serve.
      const moved = withDevices(document, devices, input.now);
      if (!action.pathwayIds?.length) return moved;
      return updateSheet(moved, sheet.id, wrapDrawError(() => carryPathwaysOn(sheet, action.pathwayIds!, (p) => ({ xIn: p.xIn + action.dxIn, yIn: p.yIn + action.dyIn }))), input.now);
    }
    case "setDeviceView": {
      const at = document.devices.findIndex((device) => device.id === action.deviceId);
      if (at < 0) throw new Error("That Block is gone");
      const device = document.devices[at]!;
      const view = patchDeviceView(device.view, action.view);
      const { view: _old, ...rest } = device;
      const next: Device = view ? { ...rest, view } : rest;
      return withDevices(document, document.devices.map((item, i) => (i === at ? next : item)), input.now);
    }
    case "setDeviceRange":
      return withDevices(document, withDeviceRange(document.devices, action.deviceId, action.range), input.now);
    case "setDevicePartSpot":
      return withDevices(document, applyPartSpot(document, action.deviceId, action.partId, action.spot), input.now);
    case "aimRadios":
      return withDevices(document, aimRadioPair(document.devices, action.deviceId, action.targetId), input.now);
    case "setDeviceAlternate": {
      const next = withAlternate(document.devices, action.deviceIds, action.alternate);
      return next === document.devices ? document : withDevices(document, next, input.now);
    }
    case "setDeviceStatus": {
      if (!isDeviceStatus(action.status)) throw new PlotDocumentError("A Block's status is New, Existing to remain, Existing to relocate or Remove");
      // A relocated Device's new spot is on its own plan, like any drop (bughunt 15: --to 999,999 put it off the page).
      if (action.to) {
        for (const device of document.devices.filter((item) => action.deviceIds.includes(item.id))) {
          if (device.placement.kind !== "placed") continue;
          const sheet = requireSheet(document, device.placement.sheetId);
          try {
            requireViewportPoint(sheet, action.to.xIn, action.to.yIn);
          } catch {
            throw new PlotDocumentError(`Put ${device.name}'s new spot inside the Viewport.`);
          }
        }
      }
      // A reader door's contact, REX and motion follow its reader, since its cables carry theirs (bughunt 37): a
      // reader marked Remove took the door's cables off and left DC-1-04 printing as new work. Relocate moves the reader only.
      const parts = action.status === "relocate" ? [] : [...readerDoorParts(document)].filter(([, reader]) => action.deviceIds.includes(reader.id)).map(([id]) => id);
      // Existing takes it too: the owner's unit kept, moved here and its lines reconnected (device-status-apply.ts).
      if (action.from !== undefined && action.status !== "relocate" && action.status !== "replace" && action.status !== "existing") throw new PlotDocumentError("Where a Block came from goes with relocate, replace or existing.");
      // A tagged camera set to Existing gives its tag to the Removed box (EDC's Bellmawr set, KAL-685): a tag from the
      // plan or an old set (INT-26), or one an issued set printed. A tag Plot made for an untagged camera (C-1-45) that
      // never went out stays its own: EDC's box lists only plan tags (blind test round 2, Bellmawr B04).
      const cameraBlocks = new Set(document.stencil.blocks.filter((block) => block.categoryId === "cameras").map((block) => block.id));
      const seriesById = new Map(document.stencil.series.map((series) => [series.id, series]));
      const issued = new Set((document.issues ?? []).flatMap((issue) => issue.deviceIds ?? []));
      const dropsTag = (device: Device): boolean => cameraBlocks.has(device.blockId) && (issued.has(device.id) || !plotMadeTag(device, seriesById.get(device.seriesId)));
      const devices = withDeviceStatus(document.devices, [...action.deviceIds, ...parts], action.status, action.to, action.from, dropsTag);
      return devices === document.devices ? document : withDevices(document, devices, input.now);
    }
    case "setDeviceRotation": {
      const deg = normalRotation(action.rotationDeg);
      if (deg === null) throw new PlotDocumentError("Type the turn in degrees, like 90");
      const ids = new Set(action.deviceIds);
      let changed = false;
      const devices = document.devices.map((device) => {
        if (!ids.has(device.id) || (device.rotationDeg ?? 0) === deg) return device;
        changed = true;
        const { rotationDeg: _old, ...rest } = device;
        return deg ? { ...rest, rotationDeg: deg } : rest;
      });
      return changed ? withDevices(document, devices, input.now) : document;
    }
    case "setDevicePin": {
      const pin = action.pin === null ? null : parsePin(action.pin);
      if (action.pin !== null && !pin) throw new PlotDocumentError("Give the pin as two numbers, like 0.5 and 0.73");
      const ids = new Set(action.deviceIds);
      let changed = false;
      const devices = document.devices.map((device) => {
        if (!ids.has(device.id) || JSON.stringify(device.pin ?? null) === JSON.stringify(pin)) return device;
        changed = true;
        const { pin: _old, ...rest } = device;
        return pin ? { ...rest, pin } : rest;
      });
      return changed ? withDevices(document, devices, input.now) : document;
    }
    case "setBlockPin": {
      const pin = action.pin === null ? null : parsePin(action.pin);
      if (action.pin !== null && !pin) throw new PlotDocumentError("Give the pin as two numbers, like 0.5 and 0.73");
      if (!document.stencil.blocks.some((block) => block.id === action.blockId)) throw new PlotDocumentError("Plot can't find that Block");
      const blocks = document.stencil.blocks.map((block) => {
        if (block.id !== action.blockId) return block;
        const { pin: _old, ...rest } = block;
        return pin ? { ...rest, pin } : rest;
      });
      return { ...document, stencil: { ...document.stencil, blocks }, project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "setDeviceTag": {
      const ids = new Set(action.deviceIds);
      const at = action.at ? parseTagAt(action.at) : undefined;
      if (action.at && !at) throw new Error("Keep the tag within 6 in of its Block");
      let changed = false;
      const devices = document.devices.map((device) => {
        if (!ids.has(device.id)) return device;
        // Plot's kept spot goes too: a tag he sets is his, and Reset asks Plot to place it afresh.
        const { tagAt: _old, tagKept: _kept, ...rest } = device;
        if (!at && !device.tagAt && !device.tagKept) return device;
        changed = true;
        return at ? { ...rest, tagAt: at } : rest;
      });
      return changed ? withDevices(document, devices, input.now) : document;
    }
    case "resizeDevice":
      return resizeDeviceActionOn({
        document,
        deviceId: action.deviceId,
        widthIn: action.widthIn,
        heightIn: action.heightIn,
        ...(Number.isFinite(action.xIn) && Number.isFinite(action.yIn) ? { center: { xIn: action.xIn!, yIn: action.yIn! } } : {}),
        now: input.now,
      });
    case "resizeBlockOnSheet":
      return resizeBlockActionOn({
        document,
        sheetId: action.sheetId,
        blockId: action.blockId,
        widthIn: action.widthIn,
        heightIn: action.heightIn,
        now: input.now,
      });
    case "resizeSheetByRatio":
      return resizeRatioActionOn({ document, sheetId: action.sheetId, ratio: action.ratio, now: input.now });
    case "renameLayer": {
      // Rayon renames a layer in place (feel audit 19). A Layer is the whole
      // Project's, so every Sheet shows the new name.
      const name = action.name.trim().replace(/\s+/g, " ");
      if (!name) {
        throw new Error("A Layer needs a name");
      }
      if (name.length > 60) {
        throw new Error("Keep a Layer name under 60 letters");
      }
      if (!document.layers.some((layer) => layer.id === action.layerId)) {
        throw new Error("That Layer is not in this Project");
      }
      if (document.layers.some((layer) => layer.id !== action.layerId && layer.name.toLowerCase() === name.toLowerCase())) {
        throw new Error(`A Layer named ${name} already exists. Pick another name.`);
      }
      return {
        ...document,
        project: { ...document.project, updatedAt: nowIso(input.now) },
        layers: document.layers.map((layer) => (layer.id === action.layerId ? { ...layer, name } : layer)),
      };
    }
    case "setSheetLayerHidden":
      return setSheetLayerOn({
        document,
        sheetId: action.sheetId,
        layerId: action.layerId,
        hidden: action.hidden,
        now: input.now,
      });
    case "setSheetLayerLocked":
      return setSheetLayerOn({
        document,
        sheetId: action.sheetId,
        layerId: action.layerId,
        locked: action.locked,
        now: input.now,
      });
    case "dropTestShape":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapSelectError(() => dropTestShapeOn(sheet, action.xIn, action.yIn)),
      }));
    case "drawLine":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => drawLineOn(sheet, action)),
      }));
    case "drawWall":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => drawWallsOn(sheet, { points: [action.a, action.b], thicknessIn: action.thicknessIn, stroke: action.stroke })),
      }));
    case "drawWalls":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => drawWallsOn(sheet, action)),
      }));
    case "editWalls":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => applyWallEdit(sheet, action.edit)),
      }));
    case "drawZone":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => drawZoneOn(sheet, action)),
      }));
    case "outlineZone":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => outlineZoneOn(sheet, action)),
      }));
    case "drawHatch":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => drawHatchOn(sheet, { at: action.at, ...(action.id ? { id: action.id } : {}), ...(action.fillStyle ? { fill: action.fillStyle } : {}) })),
      }));
    case "drawZoneDivider": {
      const sheet = requireSheet(document, action.sheetId);
      const out = wrapDrawError(() => drawZoneDividerOn(sheet, document.devices, action));
      const next = updateSheet(document, action.sheetId, out.sheet, input.now);
      return out.devices === document.devices ? next : withDevices(next, out.devices, input.now);
    }
    case "drawMatchLine": {
      const drawn = withSheetSelection(document, action.sheetId, input.now, (sheet) => ({ sheet: wrapDrawError(() => drawMatchLineOn(sheet, action)) }));
      return withPartnerOf(drawn, action.sheetId, requireSheet(drawn, action.sheetId).shapes.at(-1)?.id ?? "", input.now);
    }
    case "setMatchLineTarget": {
      if (action.targetSheetId && !findSheet(document, action.targetSheetId)) {
        throw new PlotDocumentError("That Page is not in this Project");
      }
      const pointed = withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => setMatchLineTargetOn(sheet, action.shapeId, action.targetSheetId)),
      }));
      return withPartnerOf(pointed, action.sheetId, action.shapeId, input.now);
    }
    case "placeSymbol":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({ sheet: wrapDrawError(() => placeSymbolOn(sheet, action)) }));
    case "editSymbol":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({ sheet: wrapDrawError(() => editSymbolOn(sheet, action)) }));
    case "offsetLine":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => offsetShapeOn(sheet, action).sheet),
      }));
    case "filletLines":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => filletLinesOn(sheet, action)),
      }));
    case "chamferLines":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => chamferLinesOn(sheet, action)),
      }));
    case "drawArrow":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => drawArrowOn(sheet, action)),
      }));
    case "drawPolyline":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => drawPolylineOn(sheet, action)),
      }));
    case "drawPolygon":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => withNewShapesBorder(sheet, withNewShapesFill(sheet, drawPolygonOn(sheet, action), action.fillStyle), action.border, currentRevision(sheet, document.issues))),
      }));
    case "drawRectangle":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => withNewShapesBorder(sheet, withNewShapesFill(sheet, drawRectangleOn(sheet, action), action.fillStyle), action.border, currentRevision(sheet, document.issues))),
      }));
    case "drawCircle":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => withNewShapesBorder(sheet, withNewShapesFill(sheet, drawCircleOn(sheet, action), action.fillStyle), action.border, currentRevision(sheet, document.issues))),
      }));
    case "drawArc":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => drawArcOn(sheet, action)),
      }));
    case "bendShape":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => bendShapeOn(sheet, action)),
      }));
    case "moveShapes": {
      // A closet's tag on a leader, dragged alone: its words move and its tip stays on the closet's spot, as the
      // text grip of AutoCAD's multileader leaves the arrowhead where it is. The tip's own grip moves the spot.
      // Any Callout dragged by its words does the same, as in Survey.
      const leaders = action.holdTips ? new Set(action.shapeIds) : action.shapeIds.length === 1 ? closetLeaderIds(document, action.sheetId) : new Set<string>();
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() =>
          carryPathwaysOn(stretchJoinedWalls(sheet, action.shapeIds.length ? holdLeaderTips(sheet, moveShapesOn(sheet, action.shapeIds, action.dxIn, action.dyIn), action.shapeIds, leaders) : sheet, action.shapeIds), action.pathwayIds ?? [], (p) => ({ xIn: p.xIn + action.dxIn, yIn: p.yIn + action.dyIn })),
        ),
      }));
    }
    case "copyShape":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => copyShapeOn(sheet, action.shapeId, action.dxIn, action.dyIn)),
      }));
    case "arrayShape":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => arrayShapeOn(sheet, action.shapeId, action.dxIn, action.dyIn, action.count)),
      }));
    case "scaleShape":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => scaleShapeOn(sheet, action.shapeId, action.ratio, action.origin)),
      }));
    case "mirrorShape":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => mirrorShapeOn(sheet, action.shapeId, action.a, action.b)),
      }));
    case "resizeShape":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => resizeShapeOn(sheet, action.shapeId, action.box, action.words)),
      }));
    case "rotateShape":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => rotateShapeOn(sheet, action.shapeId, action.deg, action.center)),
      }));
    case "setShapePin": {
      const pin = action.pin === null ? null : parseShapePin(action.pin).pin ?? null;
      if (action.pin !== null && !pin && !(Math.abs(action.pin.fx - 0.5) < 1e-6 && Math.abs(action.pin.fy - 0.5) < 1e-6)) {
        throw new PlotDocumentError("Give the pin as two numbers, like 0.5 and 0.73");
      }
      const shape = requireSheet(document, action.sheetId).shapes.find((item) => item.id === action.shapeId);
      if (!shape) throw new PlotDocumentError("Plot can't find that Annotation");
      if (JSON.stringify(shape.pin ?? null) === JSON.stringify(pin)) return document;
      return withSheetSelection(document, action.sheetId, input.now, (current) => ({
        sheet: { ...current, shapes: current.shapes.map((item) => (item.id === action.shapeId ? withShapePin(item, pin) : item)) },
      }));
    }
    case "editShapeVertex":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => stretchJoinedWalls(sheet, editShapeVertexOn(sheet, action.shapeId, action.op), [action.shapeId])),
      }));
    case "setShapeEnd":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => stretchJoinedWalls(sheet, setShapeEndOn(sheet, action.shapeId, action.end, action.point), [action.shapeId])),
      }));
    case "setShapeStroke":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => {
          const next = setShapeStrokeOn(sheet, action);
          // Turning a border to cloud tags it with the current revision, as a new cloud is.
          const shape = next.shapes.find((s) => s.id === action.shapeId);
          const revision = currentRevision(sheet, document.issues);
          return action.border === "cloud" && shape && !isWords(shape) && !shape.revision && revision
            ? setCloudRevisionOn(next, { shapeId: action.shapeId, revision })
            : next;
        }),
      }));
    case "drawPen":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => drawPenOn(sheet, action)),
      }));
    case "drawFreehand":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => drawFreehandOn(sheet, action)),
      }));
    case "drawSpline":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => drawSplineOn(sheet, action)),
      }));
    case "drawCloud":
      // A new cloud marks the Sheet's current revision unless the action names one.
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => withNewShapesFill(sheet, drawCloudOn(sheet, { ...action, revision: action.revision ?? currentRevision(sheet, document.issues) }), action.fillStyle)),
      }));
    case "setCloudRevision":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => setCloudRevisionOn(sheet, action)),
      }));
    case "drawText":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => withNewShapesBorder(sheet, drawTextOn(sheet, action), action.border, undefined)),
      }));
    case "drawCallout":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => withNewShapesBorder(sheet, drawCalloutOn(sheet, action), action.border, undefined)),
      }));
    case "editShapeText":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => editShapeTextOn(sheet, action)),
      }));
    case "replaceText": {
      const result = wrapDrawError(() => replaceTextOn(document, action, action.hitIds));
      if (result.done.length === 0) return document;
      const touched: PlotDocument = { ...document, sections: result.sections, project: { ...document.project, updatedAt: nowIso(input.now) } };
      return result.devices === document.devices ? pruneDocument(touched) : withDevices(touched, result.devices, input.now);
    }
    case "partialErase":
      return pruneDocument(
        withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
          sheet: wrapDrawError(() => partialEraseOn(sheet, action)),
        })),
      );
    case "trimAt":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => trimAtOn({ document, sheet, xIn: action.xIn, yIn: action.yIn, zoom: action.zoom })),
      }));
    case "trimShape":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => trimShapeOn(sheet, { shapeId: action.shapeId, point: action.point })),
      }));
    case "editVerb": {
      const sheet = requireSheet(document, action.sheetId);
      // Shapes paste anywhere; Devices only on a floor plan, as a drop does.
      if (action.edit.verb === "paste" && action.edit.clip.devices.length > 0 && !holdsDevices(sheet)) {
        throw new PlotDocumentError(notAFloorPlanMessage(document, sheet, "Paste"));
      }
      const done = wrapDrawError(() =>
        applyEditVerb({ sheet, devices: document.devices, stencil: document.stencil, layers: document.layers }, action.edit),
      );
      const cut = action.edit.verb === "paste" ? action.edit.clip : null;
      const back = cut?.held ? devicesPutBack(cut, document.devices).map((device) => device.id).filter((id) => done.devices.some((device) => device.id === id)) : [];
      const linked = cut?.held && back.length > 0 ? withLinksBack(document, cut.held, back) : document;
      const shifted = done.devices === document.devices ? document : withDevices(linked, done.devices, input.now);
      // Speakers a path array drops from the SPK Block buy EDC's speaker, as a single drop does (paging-speaker-default.ts;
      // blind test set 11 job 03 bug 1: `device along --block SPK` left them with no Model, so the BOM split one Typical in two).
      const moved = action.edit.verb === "pathArray" && action.edit.blockId ? withDroppedSpeakerModel(document, shifted) : shifted;
      return withSheetSelection(moved, action.sheetId, input.now, () => ({
        sheet: done.sheet,
        selection: selectionOfItems(action.sheetId, done.items),
      }));
    }
    case "openSchedule":
      if (!isOpenScheduleKind(action.kind)) {
        throw new PlotDocumentError("Open Camera Schedule, Door Schedule, or Patching Schedule");
      }
      // Looking is not building: no schedule opens a Sheet of its own.
      return {
        ...document,
        project: { ...document.project, updatedAt: nowIso(input.now) },
        scheduleView: action.kind,
      };
    case "closeSchedule":
      return {
        ...document,
        project: { ...document.project, updatedAt: nowIso(input.now) },
        scheduleView: null,
      };
    case "exportSchedule":
      if (!isOpenScheduleKind(action.kind)) {
        throw new PlotDocumentError("Export a Camera Schedule, Door Schedule, or Patching Schedule");
      }
      // A table read off the model keeps the white cells it wrote, the base for its import (tables/excel.ts).
      if (isReadOnlyScheduleKind(action.kind)) {
        return { ...document, scheduleCopies: markTableCopiedOn(document, action.kind, autoRoomsFor(document, action.rooms), action.fileCopy) };
      }
      if (action.kind === "patching") {
        return {
          ...document,
          project: { ...document.project, updatedAt: nowIso(input.now) },
          scheduleCopies: {
            ...document.scheduleCopies,
            patching: snapshotPatching(document, autoRoomsFor(document, action.rooms)),
          },
        };
      }
      return {
        ...document,
        project: { ...document.project, updatedAt: nowIso(input.now) },
        scheduleCopies: markScheduleCopiedOn(document, action.kind, autoRoomsFor(document, action.rooms)),
      };
    case "buildPatchingSchedule":
      return {
        ...patchingRideSettled(buildPatchingOn({ ...document, schedulesOff: (document.schedulesOff ?? []).filter((kind) => kind !== "patching") }, input.now)),
        scheduleView: "patching",
      };
    case "setScheduleInSet":
    case "setTableView": {
      const next = wrapDeviceError(() => (action.type === "setScheduleInSet" ? scheduleInSetOn(document, action.kind, action.on) : tableViewOn(document, action.kind, action.view)));
      return pruneDocument({ ...next, project: { ...document.project, updatedAt: nowIso(input.now) } });
    }
    case "setScheduleAlone": {
      const next = wrapDeviceError(() => scheduleAloneOn(document, action.kind, action.alone));
      return next === document ? document : pruneDocument({ ...next, project: { ...document.project, updatedAt: nowIso(input.now) } });
    }
    case "putScheduleOnSheets": {
      if (!isSetScheduleKind(action.kind)) {
        throw new PlotDocumentError("Put the access, camera, cable, AV or materials schedule on Pages");
      }
      return { ...scheduleInSetOn(document, action.kind, true), project: { ...document.project, updatedAt: nowIso(input.now) } };
    }
    case "applyPatchingExcel": {
      try {
        const result = applyPatchingExcelOn({
          document,
          rows: action.rows,
          resolutions: action.resolutions,
          blocks: action.blocks,
          rooms: autoRoomsFor(document, action.rooms),
          ...(action.baseline ? { baseline: action.baseline } : {}),
        });
        const next = pruneDocument({
          ...document,
          project: { ...document.project, updatedAt: nowIso(input.now) },
          devices: result.devices,
          scheduleCopies: {
            ...document.scheduleCopies,
            patching: result.copies,
          },
          scheduleView: "patching",
        });
        return withPatchingSheets(next);
      } catch (error) {
        if (error instanceof PatchingClashError) {
          throw error;
        }
        throw new PlotDocumentError(error instanceof Error ? error.message : "Excel can't update that Patching Schedule");
      }
    }
    case "setPatchingTableStyle":
      return {
        ...document,
        project: { ...document.project, updatedAt: nowIso(input.now) },
        patchingTableStyle: clampPatchingTableStyle({ ...document.patchingTableStyle, ...action.style }),
      };
    case "issueSet": {
      try {
        validateIssueSet(document, action.scope);
      } catch (error) {
        if (error instanceof IssueError) {
          throw new PlotDocumentError(error.message);
        }
        throw error;
      }
      return {
        ...document,
        project: { ...document.project, updatedAt: nowIso(input.now) },
      };
    }
    case "editPatchingField": {
      const devices = wrapDeviceError(() =>
        editPatchingFieldOn({
          document,
          deviceId: action.deviceId,
          field: action.field,
          value: action.value,
        }),
      );
      return withDevices(document, devices, input.now);
    }
    case "applyScheduleExcel": {
      if (!isScheduleKind(action.kind)) {
        throw new PlotDocumentError("Apply a Camera Schedule or Door Schedule");
      }
      try {
        const result = applyScheduleExcelOn({
          document,
          kind: action.kind,
          rows: action.rows,
          resolutions: action.resolutions,
          blocks: action.blocks,
          rooms: autoRoomsFor(document, action.rooms),
        });
        return pruneDocument({
          ...document,
          project: { ...document.project, updatedAt: nowIso(input.now) },
          devices: result.devices,
          scheduleCopies: result.copies,
          scheduleView: action.kind,
        });
      } catch (error) {
        if (error instanceof ScheduleClashError) {
          throw error;
        }
        throw new PlotDocumentError(error instanceof Error ? error.message : "Excel can't update that Schedule");
      }
    }
    case "keepJobItemData": {
      const gone = new Set(action.takeOff ?? []);
      let photos = document.photos;
      const devices = document.devices.map((device) => {
        if ((action.bySuite ? deviceSuiteId(device) : device.id) !== action.key) return device;
        const shown = gone.size ? photoOf(document, device.id) : null;
        // One he wrote his own note on stays in the Photo field.
        if (shown && device.jobAttachments?.some((entry) => gone.has(entry.mediaId) && entry.bytesBase64 === shown.image.bytesBase64 && cleanNote(entry.caption) === shown.note)) photos = withPhoto(photos, device.id, null);
        const given = new Set((action.attachments ?? []).map((entry) => entry.mediaId));
        const { fieldMediaOff = [], ...rest } = device;
        const offByField = [...new Set([...fieldMediaOff, ...(action.byField ? gone : [])])].filter((id) => !given.has(id));
        return {
          ...rest,
          ...(offByField.length ? { fieldMediaOff: offByField } : {}),
          ...(gone.size && device.jobAttachments ? { jobAttachments: device.jobAttachments.filter((entry) => !gone.has(entry.mediaId)) } : {}),
          ...(action.evidence ? { fieldEvidence: action.evidence, description: action.description ?? device.description } : {}),
          ...(action.attachments ? { jobAttachments: [...new Map([...(device.jobAttachments ?? []), ...action.attachments].map((entry) => [entry.mediaId, entry])).values()] } : {}),
        };
      });
      const kept = withDevices(photos === document.photos ? document : { ...document, photos }, devices, input.now);
      // The walk's photo shows in the Device's Photo field and prints on the photo page. A photo he
      // already gave the Device stays (#810).
      const owner = action.photo ? kept.devices.find((device) => (action.bySuite ? deviceSuiteId(device) : device.id) === action.key) : undefined;
      if (!owner || !action.photo || photoOf(kept, owner.id)) return kept;
      const { note, ...image } = action.photo;
      const photo = photoFrom(owner.id, { kind: "image", ...image }, note ?? "");
      return photo ? { ...kept, photos: withPhoto(kept.photos, owner.id, photo) } : kept;
    }
    case "editScheduleField": {
      if (action.field === "tag" && action.batch?.length) {
        const devices = wrapDeviceError(() => renameDevicesOn(document.devices, action.batch!, document.sections));
        return withDevices(document, devices, input.now);
      }
      // A Device changed to another Block brings that Block's library Typical into the job, as a drop does (mark-up
      // day walk, 2026-11-09: a CD53 changed to a CD63 was left with no Typical, no cable and six blank schedule facts).
      const typed = action.field === "type" ? scheduleTypeBlock(document, action.deviceId, action.value) : undefined;
      const ready = typed ? readyBlockDefault(document, typed.id) : document;
      const devices = wrapDeviceError(() =>
        editScheduleFieldOn({
          document: ready,
          deviceId: action.deviceId,
          field: action.field,
          value: action.value,
        }),
      );
      // An MC typed as EDC's bell controller leaves the master clock Typical (systems/bell-controller.ts).
      return withDevices(ready, action.field === "model" ? withBellControllerLinks(ready, devices, action.deviceId) : devices, input.now);
    }
    case "setDevicesBlock": {
      if (action.deviceIds.length === 0) throw new PlotDocumentError("Pick the Blocks to change");
      const named = scheduleTypeBlock(document, action.deviceIds[0]!, action.value);
      const ready = named ? readyBlockDefault(document, named.id) : document;
      const swapped = wrapDeviceError(() =>
        action.deviceIds.reduce<Device[]>(
          (list, deviceId) => editScheduleFieldOn({ document: { ...ready, devices: list }, deviceId, field: "type", value: action.value }),
          [...ready.devices],
        ),
      );
      // A Typical set by hand was chosen for the old model. Where the new Block brings its own, the Device follows it.
      const ids = new Set(action.deviceIds);
      const devices = swapped.map((device) => {
        if (!ids.has(device.id) || device.typical?.override !== true) return device;
        const block = ready.stencil.blocks.find((item) => item.id === device.blockId);
        // Only a default that is a Typical of this job: one still waiting in the library would leave the Device with none, and no cable.
        const has = block?.defaultTypicalId && ready.typicals.some((item) => item.id === block.defaultTypicalId);
        return has ? { ...device, typical: null, cable: device.cable?.override ? device.cable : null } : device;
      });
      return withDevices(ready, devices, input.now);
    }
    case "setDevicesField": {
      if (action.deviceIds.length === 0) throw new PlotDocumentError("Pick the Blocks to change");
      if (!isDeviceFieldKey(action.field)) throw new PlotDocumentError("That is not a field a Block keeps");
      const devices = wrapDeviceError(() =>
        action.deviceIds.reduce<Device[]>(
          (list, deviceId) => editScheduleFieldOn({ document: { ...document, devices: list }, deviceId, field: action.field, value: action.value }),
          [...document.devices],
        ),
      );
      return withDevices(document, devices, input.now);
    }
    case "drawDimension":
    case "setDimensionStyle":
    case "unlinkDimension":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => applyDimensionAction(sheet, action)),
      }));
    case "filletPolyline":
    case "chamferPolyline":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => applyCurveAction(sheet, action)),
      }));
    case "drawTangentCircle":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => withNewShapesBorder(sheet, withNewShapesFill(sheet, applyCurveAction(sheet, action), action.fillStyle), action.border, currentRevision(sheet, document.issues))),
      }));
    case "drawPathway":
    case "editPathway":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        sheet: wrapDrawError(() => withHomeRunCloset(document, sheet, applyPathwayAction(sheet, document.devices, action), action)),
      }));
    case "enlargedPlan":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({
        // A new view with no spot given lands in clear paper (view-spot.ts), not over the plan notes.
        sheet: wrapDrawError(() =>
          applyEnlargedPlanAction(
            sheet,
            action.op === "add" && !action.at && action.crop.widthIn > 0.05 && action.crop.heightIn > 0.05
              ? { ...action, at: modelViewSpot(document, sheet, newViewSize(sheet, action.crop, action.paperInPerWorldIn)) }
              : action,
          ),
        ),
      }));
    case "addLayer":
    case "deleteLayer":
    case "mergeLayer":
    case "moveLayer":
    case "setLayerColor":
    case "setLayerPrint":
    case "setLayerOpacity":
    case "setLayerLine":
    case "isolateLayers":
    case "unisolateLayers":
    case "saveLayerSet":
    case "applyLayerSet":
    case "renameLayerSet":
    case "deleteLayerSet":
    case "keepLayerWalk":
    case "moveItemsToLayer": {
      const changed = wrapSelectError(() => applyLayerAction(document, action));
      // Isolate from the Layers panel, or a move to a hidden Layer, can hide what is picked: the pick goes with it.
      const next = dropHiddenPicks({ ...document, ...changed } as PlotDocument, input.now);
      return changed.devices || changed.sections ? withDevices(next, next.devices, input.now) : { ...next, project: { ...next.project, updatedAt: nowIso(input.now) } };
    }
    case "addSystemDiagram": {
      const section = action.section ?? SYSTEM_DIAGRAM_SECTION;
      const id = autoSheetId(document, section);
      // A school system's riser (LENS, paging, clocks) seeds from that system's Devices instead (systems/risers.ts).
      if (action.system && isRiserSystem(action.system)) {
        const title = action.name?.trim() || systemRiserOf(document, action.system).title;
        return withSystemRiser(createSheetOn({ document, section, id, name: title, now: input.now }), id, action.system);
      }
      // His own diagram takes the place of the one Plot draws (system-page/diagram-sheets.ts): that page goes first, so his takes its number.
      const own = withoutDiagramPage(document);
      const ownId = autoSheetId(own, section);
      return withSystemDiagram(createSheetOn({ document: own, section, id: ownId, name: action.name?.trim() || SYSTEM_DIAGRAM_TITLE, now: input.now }), ownId);
    }
    case "deleteSheet":
    case "moveSheet":
    case "renumberSheets": {
      const changed = wrapDeviceError(() => applySheetAction(document, action));
      return changed === document ? document : withDevices(changed, changed.devices, input.now);
    }
    case "renumberDevices": {
      // "Across the job" sets the Series first, so the pick numbers as one run (KAL-692).
      const onto = action.toSeries ? devicesOntoSeries(document.devices, action.deviceIds, action.toSeries) : { devices: document.devices, moved: new Set<string>() };
      const stencil = stencilAcross(document.stencil, onto.devices, action.deviceIds, action.across);
      return withDevices(
        stencil === document.stencil ? document : { ...document, stencil },
        wrapDeviceError(() => renumberDevicesOn({ stencil, devices: onto.devices, deviceIds: action.deviceIds, sheetFloors: sheetFloorsOf(document.sections), moved: onto.moved })),
        input.now,
      );
    }
    case "removeUnderlay":
    case "deleteView":
    case "removeSheetTable":
    case "removeNotes":
    case "moveMarker":
    case "duplicateMarker":
    case "deleteRevisionRow":
      return withSheetSelection(document, action.sheetId, input.now, (sheet) => ({ sheet: applyManageSheetAction(sheet, action) }));
    case "moveDevicesToSheet": {
      const sheet = requireSheet(document, action.sheetId);
      // Only a floor plan: the desk lists plan Sheets alone, and a Device moved to the cover or a riser was lost there.
      if (!holdsDevices(sheet)) throw new PlotDocumentError(notAFloorPlanMessage(document, sheet, "Move"));
      const devices = wrapDeviceError(() =>
        moveDevicesToSheetOn({ stencil: document.stencil, devices: document.devices, sheet, deviceIds: action.deviceIds, at: action.at, symbolSizeIn: projectSymbolSizeIn(document) }),
      );
      return withDevices(document, devices, input.now);
    }
    case "placeUnplacedDevice": {
      const sheet = requireSheet(document, action.sheetId);
      if (!holdsDevices(sheet)) throw new PlotDocumentError(notAFloorPlanMessage(document, sheet, "Place"));
      const devices = wrapDeviceError(() =>
        placeUnplacedDeviceOn({ stencil: document.stencil, devices: document.devices, sheet, deviceId: action.deviceId, xIn: action.xIn, yIn: action.yIn, symbolSizeIn: projectSymbolSizeIn(document) }),
      );
      return withDevices(document, devices, input.now);
    }
    default: {
      const _exhaustive: never = action;
      throw new PlotDocumentError(`Unknown action: ${String(_exhaustive)}`);
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseDuplicateBringDevices(value: unknown): boolean {
  if (value === undefined) {
    return true;
  }
  if (value !== true && value !== false) {
    throw new PlotDocumentError("The Duplicate Page setting is damaged.");
  }
  return value;
}

function parseLastOpenSheetId(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== "string") {
    throw new PlotDocumentError("The last-open Page setting is damaged.");
  }
  return value;
}

function isSectionLetter(value: unknown): value is SectionLetter {
  return typeof value === "string" && (SECTION_LETTERS as readonly string[]).includes(value);
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new PlotDocumentError(`${label} is damaged.`);
  }
  return value;
}

function parseRevisionRow(value: unknown): RevisionRow {
  if (!isRecord(value)) {
    throw new PlotDocumentError("A revision row in the title block is damaged.");
  }
  return {
    number: requireString(value.number, "A revision number"),
    date: requireString(value.date, "A revision date"),
    description: requireString(value.description, "A revision description"),
    by: requireString(value.by, "A revision's By field"),
  };
}

/**
 * A sheet title that carries the Project name, with the new name in its place:
 * the old name alone, "Old, page 2" (a walk's multi-page plan) or
 * "Old — Second Floor" (a walk page with its floor words). Any other title is
 * his own and stays as it is (KAL-960).
 */
export function renamedWithProject(title: string, was: string, name: string): string {
  const old = was.trim();
  if (!old || old === name.trim()) return title;
  const trimmed = title.trim();
  if (trimmed === old) return name;
  if (!trimmed.startsWith(old)) return title;
  const rest = trimmed.slice(old.length);
  return /^, page \d+$/.test(rest) || /^ — \S/.test(rest) ? `${name}${rest}` : title;
}

function parseTitleBlock(value: unknown, fallback: { projectName: string; drawingTitle: string }): TitleBlock {
  if (!isRecord(value)) {
    return emptyTitleBlock(fallback);
  }
  return {
    systemsDescription: requireString(value.systemsDescription, "The title block's Systems Description"),
    projectName: requireString(value.projectName, "The title block's project name"),
    site: requireString(value.site, "The title block's site"),
    address: requireString(value.address, "The title block's address"),
    drawingTitle: requireString(value.drawingTitle, "The title block's drawing title"),
    // A PLT from before the field was Eastern DataComm's set.
    companyName: typeof value.companyName === "string" ? value.companyName : DEFAULT_COMPANY_NAME,
    companyAddress: requireString(value.companyAddress, "The title block's company address"),
    companyPhone: requireString(value.companyPhone, "The title block's company phone"),
    companySite: requireString(value.companySite, "The title block's company website"),
    legalLine: requireString(value.legalLine, "The title block's legal line"),
    forRecord: typeof value.forRecord === "boolean" ? value.forRecord : false,
    ...(typeof value.stamp === "string" && value.stamp.trim() ? { stamp: value.stamp.trim().slice(0, 40) } : {}),
    // Slice 14: absent means a PLT from before, whose rows the open step matches to the set's issues.
    ...(value.revisionsFrom === "set" || value.revisionsFrom === "hand" ? { revisionsFrom: value.revisionsFrom } : {}),
    revisions: Array.isArray(value.revisions) ? value.revisions.map(parseRevisionRow) : emptyTitleBlock(fallback).revisions,
  };
}

function parseUnderlaySource(value: unknown): UnderlaySource {
  if (!isRecord(value)) {
    throw new PlotDocumentError("The floor plan file on one Page is damaged.");
  }
  const kind = value.kind;
  if (kind !== "pdf" && kind !== "image") {
    throw new PlotDocumentError("The floor plan's file type is damaged.");
  }
  const unit = value.unit;
  if (unit !== "px" && unit !== "pdfUser") {
    throw new PlotDocumentError("The floor plan's units are damaged.");
  }
  const page = value.page;
  if (typeof page !== "number" || !Number.isInteger(page) || page < 1) {
    throw new PlotDocumentError("The floor plan's page number is damaged.");
  }
  const pageCount = value.pageCount === undefined ? 1 : value.pageCount;
  if (typeof pageCount !== "number" || !Number.isInteger(pageCount) || pageCount < 1) {
    throw new PlotDocumentError("The floor plan's page count is damaged.");
  }
  const width = value.width;
  const height = value.height;
  if (typeof width !== "number" || !Number.isFinite(width) || width <= 0) {
    throw new PlotDocumentError("The floor plan file's width is damaged.");
  }
  if (typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
    throw new PlotDocumentError("The floor plan file's height is damaged.");
  }
  return {
    kind,
    fileName: requireString(value.fileName, "The floor plan's file name"),
    mimeType: requireString(value.mimeType, "The floor plan's file type"),
    bytesBase64: requireString(value.bytesBase64, "The floor plan's file"),
    page,
    pageCount,
    width,
    height,
    unit,
    ...(typeof value.printed === "number" && Number.isFinite(value.printed) && value.printed > 0 ? { printed: value.printed } : {}),
    ...parseScanKept(kind, value),
    ...planTurnedOf(value.turned),
    ...planLevelledOf(value.levelled),
  };
}

/** Clean scan's kept picture and settings; dropped whole when either is damaged, which leaves the cleaned plan as the plan. */
function parseScanKept(kind: string, value: Record<string, unknown>): Pick<UnderlaySource, "asScanned" | "clean"> {
  const kept = value.asScanned;
  const clean = value.clean;
  if (kind !== "image" || !isRecord(kept) || typeof kept.mimeType !== "string" || typeof kept.bytesBase64 !== "string" || !kept.bytesBase64 || !isRecord(clean)) return {};
  return { asScanned: { mimeType: kept.mimeType, bytesBase64: kept.bytesBase64 }, clean: normalizeClean(clean) };
}

function parseUnderlayPlacement(value: unknown): UnderlayPlacement {
  if (!isRecord(value)) {
    throw new PlotDocumentError("The floor plan's place on the Page is damaged.");
  }
  const xIn = value.xIn;
  const yIn = value.yIn;
  const widthIn = value.widthIn;
  const heightIn = value.heightIn;
  if (typeof xIn !== "number" || !Number.isFinite(xIn)) {
    throw new PlotDocumentError("The floor plan's place on the Page is damaged.");
  }
  if (typeof yIn !== "number" || !Number.isFinite(yIn)) {
    throw new PlotDocumentError("The floor plan's place on the Page is damaged.");
  }
  if (typeof widthIn !== "number" || !Number.isFinite(widthIn) || widthIn <= 0) {
    throw new PlotDocumentError("The floor plan's size on the Page is damaged.");
  }
  if (typeof heightIn !== "number" || !Number.isFinite(heightIn) || heightIn <= 0) {
    throw new PlotDocumentError("The floor plan's size on the Page is damaged.");
  }
  return { xIn, yIn, widthIn, heightIn };
}

function parseScaleUv(value: unknown, label: string): { u: number; v: number } {
  if (!isRecord(value)) {
    throw new PlotDocumentError(`${label} is damaged.`);
  }
  const u = value.u;
  const v = value.v;
  if (typeof u !== "number" || !Number.isFinite(u) || typeof v !== "number" || !Number.isFinite(v)) {
    throw new PlotDocumentError(`${label} is damaged.`);
  }
  return { u, v };
}

function parsePageScale(value: unknown): UnderlayPageScale {
  if (!isRecord(value)) {
    throw new PlotDocumentError("A Drawing Scale on the floor plan is damaged.");
  }
  const page = value.page;
  const paperInPerWorldIn = value.paperInPerWorldIn;
  const worldInches = value.worldInches;
  if (typeof page !== "number" || !Number.isInteger(page) || page < 1) {
    throw new PlotDocumentError("A Drawing Scale on the floor plan is damaged.");
  }
  if (typeof paperInPerWorldIn !== "number" || !Number.isFinite(paperInPerWorldIn) || paperInPerWorldIn <= 0) {
    throw new PlotDocumentError("A Drawing Scale's ratio is damaged.");
  }
  if (typeof worldInches !== "number" || !Number.isFinite(worldInches) || worldInches <= 0) {
    throw new PlotDocumentError("A Drawing Scale's length is damaged.");
  }
  return {
    page,
    label: modernScaleLabel(requireString(value.label, "A Drawing Scale's name")),
    paperInPerWorldIn,
    worldInches,
    a: parseScaleUv(value.a, "A Drawing Scale's first point"),
    b: parseScaleUv(value.b, "A Drawing Scale's second point"),
    ...(value.own === true ? { own: true as const } : {}),
  };
}

function parseUnderlay(value: unknown): Underlay | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (!isRecord(value)) {
    throw new PlotDocumentError("The floor plan on one Page is damaged.");
  }
  const pageScales = Array.isArray(value.pageScales) ? value.pageScales.map(parsePageScale) : [];
  const display = parseUnderlayDisplay(value.display);
  const trace = parseUnderlayTrace(value.trace);
  const source = parseUnderlaySource(value.source);
  const clip = parseUnderlayClip(value.clip, source);
  const layersOff = parseLayersOff(value.layersOff);
  return {
    source,
    placement: parseUnderlayPlacement(value.placement),
    pageScales,
    layerId: typeof value.layerId === "string" ? value.layerId : LAYER_UNDERLAY,
    ...(display ? { display } : {}),
    ...(trace ? { trace } : {}),
    ...(clip ? { clip } : {}),
    ...(layersOff ? { layersOff } : {}),
  };
}

function parseViewport(value: unknown): Viewport {
  if (!isRecord(value)) {
    return emptyViewport();
  }
  let drawingScale: string | null = null;
  if (value.drawingScale !== null && value.drawingScale !== undefined) {
    if (typeof value.drawingScale !== "string") {
      throw new PlotDocumentError("The Drawing Scale on one Page is damaged.");
    }
    drawingScale = modernScaleLabel(value.drawingScale);
  }
  return { drawingScale, underlay: parseUnderlay(value.underlay) };
}

function parseNote(value: unknown): Note {
  if (!isRecord(value) || typeof value.id !== "string") {
    throw new PlotDocumentError("A Keynote is damaged.");
  }
  try {
    return {
      id: value.id,
      number: requireNoteNumber(value.number as number),
      text: requireNoteText(typeof value.text === "string" ? value.text : ""),
    };
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "A Keynote is damaged.");
  }
}

function parseNotesFrame(value: unknown): NotesFrame | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (!isRecord(value)) {
    throw new PlotDocumentError("The Keynotes on one Page are damaged.");
  }
  const xIn = value.xIn;
  const yIn = value.yIn;
  const widthIn = value.widthIn;
  const heightIn = value.heightIn;
  if (
    typeof xIn !== "number" ||
    !Number.isFinite(xIn) ||
    typeof yIn !== "number" ||
    !Number.isFinite(yIn) ||
    typeof widthIn !== "number" ||
    !Number.isFinite(widthIn) ||
    widthIn <= 0 ||
    typeof heightIn !== "number" ||
    !Number.isFinite(heightIn) ||
    heightIn <= 0
  ) {
    throw new PlotDocumentError("The Keynotes box on one Page is damaged.");
  }
  if (!Array.isArray(value.notes)) {
    throw new PlotDocumentError("The Keynotes list on one Page is damaged.");
  }
  return {
    xIn,
    yIn,
    widthIn,
    heightIn,
    layerId: typeof value.layerId === "string" ? value.layerId : LAYER_NOTES,
    notes: value.notes.map(parseNote),
    // A height he dragged is kept. A frame from before fitting with a height
    // Plot picked (7.6 in and the like) is fitted to its notes (notes-fit.ts).
    manualHeight: typeof value.manualHeight === "boolean" ? value.manualHeight : !wasAutoHeight(heightIn),
    // Absent in a file from before: parseSheet reads it off where the frame sits (legacyNotesPlaced).
    ...(typeof value.placed === "boolean" ? { placed: value.placed } : {}),
  };
}

/** What a Sheet's `alsoSchedules` may name: a set schedule, the Patching Schedule that rides it (`patchingRide`), or the unsurveyed walls (`wallRide`). */
function isRiderMark(value: unknown): value is string {
  return isSetScheduleKind(value) || value === "patching" || value === "walls";
}

function parseMarker(value: unknown): Marker {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.noteId !== "string") {
    throw new PlotDocumentError("A Keynote symbol is damaged.");
  }
  const xIn = value.xIn;
  const yIn = value.yIn;
  if (typeof xIn !== "number" || !Number.isFinite(xIn) || typeof yIn !== "number" || !Number.isFinite(yIn)) {
    throw new PlotDocumentError("A Keynote symbol's place is damaged.");
  }
  return {
    id: value.id,
    noteId: value.noteId,
    layerId: typeof value.layerId === "string" ? value.layerId : LAYER_MARKERS,
    xIn,
    yIn,
    puff: value.puff === true,
  };
}

function parseSelection(value: unknown): PlotSelection {
  if (value === null || value === undefined) {
    return emptySelection();
  }
  if (!isRecord(value) || typeof value.kind !== "string") {
    throw new PlotDocumentError("The saved selection is damaged.");
  }
  if (value.kind === "none") {
    return emptySelection();
  }
  if (value.kind === "note" && typeof value.sheetId === "string" && typeof value.noteId === "string") {
    return { kind: "note", sheetId: value.sheetId, noteId: value.noteId };
  }
  if (value.kind === "marker" && typeof value.sheetId === "string" && typeof value.markerId === "string") {
    return { kind: "marker", sheetId: value.sheetId, markerId: value.markerId };
  }
  if (value.kind === "pick" && typeof value.sheetId === "string") {
    try {
      return { kind: "pick", sheetId: value.sheetId, items: parsePickItems(value.items) };
    } catch (error) {
      throw new PlotDocumentError(error instanceof Error ? error.message : "The saved selection is damaged.");
    }
  }
  throw new PlotDocumentError("The saved selection is damaged.");
}

function northField(value: unknown): { north?: Sheet["north"] } {
  if (!isRecord(value) || typeof value.deg !== "number" || !Number.isFinite(value.deg)) return {};
  const corner = FURNITURE_CORNERS.find((one) => one === value.corner);
  return { north: { deg: value.deg, ...(value.hidden === true ? { hidden: true as const } : {}), ...(value.hidden === true && value.unknown === true ? { unknown: true as const } : {}), ...(value.hidden === true && value.onPlan === true ? { onPlan: true as const } : {}), ...(corner ? { corner } : {}), ...(isRecord(value.shift) && typeof value.shift.xIn === "number" && typeof value.shift.yIn === "number" && Number.isFinite(value.shift.xIn) && Number.isFinite(value.shift.yIn) ? { shift: { xIn: value.shift.xIn, yIn: value.shift.yIn } } : {}) } };
}

function parseSheet(value: unknown, projectName: string): Sheet {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string") {
    throw new PlotDocumentError("A Page is damaged.");
  }
  const kind = isSheetKind(value.kind) ? value.kind : "plan";
  const templateRecord = isRecord(value.template) ? value.template : null;
  const paperRecord = templateRecord && isRecord(templateRecord.paper) ? templateRecord.paper : null;
  const template = {
    id: typeof templateRecord?.id === "string" ? templateRecord.id : EDC_ARCH_D_TEMPLATE_ID,
    paper: {
      name: "Arch D" as const,
      widthIn: paperRecord?.widthIn === 36 ? (36 as const) : ARCH_D_PAPER.widthIn,
      heightIn: paperRecord?.heightIn === 24 ? (24 as const) : ARCH_D_PAPER.heightIn,
    },
  };
  let buildingFloor = 1;
  if (value.buildingFloor !== undefined) {
    if (!isBuildingFloor(value.buildingFloor)) {
      throw new PlotDocumentError("A Page's floor is damaged.");
    }
    buildingFloor = value.buildingFloor;
  }
  return legacyNotesPlaced(fitNotesFrame({
    id: value.id,
    name: value.name,
    kind,
    template,
    titleBlock: parseTitleBlock(value.titleBlock, { projectName, drawingTitle: value.name }),
    viewport: parseViewport(value.viewport),
    buildingFloor,
    ...(typeof value.building === "string" && value.building.trim() ? { building: value.building.trim() } : {}),
    ...keptText(value, "wing"),
    ...keptText(value, "suitePage"),
    ...keptText(value, "suiteKey"),
    ...parseFieldMarksSeen(value.fieldMarks),
    ...keptText(value, "fieldSentAt"),
    ...keptText(value, "importedFloorLabel"),
    ...floorAreasField(value.floorAreas),
    ...(value.ownSite === true ? { ownSite: true as const } : {}),
    ...(value.notToScale === true ? { notToScale: true as const } : {}),
    ...lineUpField(value.lineUp),
    ...(value.elevation === true ? { elevation: true as const } : {}),
    ...(value.viewLocked === true ? { viewLocked: true as const } : {}),
    ...(isRecord(value.keyPlanOwn) && typeof value.keyPlanOwn.widthIn === "number" && typeof value.keyPlanOwn.heightIn === "number" && value.keyPlanOwn.widthIn > 0 && value.keyPlanOwn.heightIn > 0
      ? { keyPlanOwn: { widthIn: value.keyPlanOwn.widthIn, heightIn: value.keyPlanOwn.heightIn, ...(typeof value.keyPlanOwn.shapeId === "string" ? { shapeId: value.keyPlanOwn.shapeId } : {}) } }
      : {}),
    ...northField(value.north),
    notes: parseNotesFrame(value.notes),
    sheetTable: parseSheetTable(value.sheetTable),
    ...(Array.isArray(value.alsoSchedules) && value.alsoSchedules.some(isRiderMark) ? { alsoSchedules: [...new Set(value.alsoSchedules.filter(isRiderMark))] } : {}),
    views: parseSheetViews(value.views),
    markers: Array.isArray(value.markers) ? value.markers.map(parseMarker) : [],
    shapes: parseShapes(value.shapes),
    layerStates: parseSheetLayerStates(value.layerStates),
    ...parseLayerIsolation(value.layerIsolation),
    ...pathwaysField(value.pathways),
    ...enlargedPlansField(value.enlargedPlans),
    ...parseGenerated(value.generated),
    ...parseDetachedFrom(value.detachedFrom),
    ...(value.oldFrame === true ? { oldFrame: true as const } : {}),
    ...(value.inSet === false ? { inSet: false as const } : {}),
    ...customSheetFields(value),
    ...handLayoutField(value),
  }));
}

function parseSection(value: unknown, projectName: string): Section {
  if (!isRecord(value) || !isSectionLetter(value.letter) || typeof value.title !== "string") {
    throw new PlotDocumentError("A Section is damaged.");
  }
  if (!Array.isArray(value.sheets)) {
    throw new PlotDocumentError(`Section ${value.letter} is damaged: its Pages are missing.`);
  }
  return {
    letter: value.letter,
    title: value.title,
    sheets: value.sheets.map((sheet) => parseSheet(sheet, projectName)),
  };
}

function withEmptySlots(sections: readonly Section[]): Section[] {
  const byLetter = new Map(sections.map((section) => [section.letter, section]));
  if (byLetter.size !== sections.length) {
    throw new PlotDocumentError("The Sections are damaged: two share one letter.");
  }
  return emptySections().map((slot) => byLetter.get(slot.letter) ?? slot);
}

/** The store with an old PLT's closet choices moved in; a saved entry wins. */
function withOldClosetChoices(store: Overrides | undefined, raw: Record<string, unknown>, closetIds: readonly string[]): Overrides | undefined {
  const old = closetChoicesFromOld(raw.closetSettings, closetIds);
  if (old.length === 0) return store;
  const stamp = (raw.project as { updatedAt?: unknown } | undefined)?.updatedAt;
  const at = typeof stamp === "string" ? stamp.slice(0, 40) : new Date(0).toISOString();
  const out: Record<string, Overrides[string]> = {};
  for (const { key, value } of old) out[key] = { value, by: "desk", at };
  return { ...out, ...store };
}

export function parsePlot(text: string, asLockCopy = false): PlotDocument {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new PlotDocumentError("The file is damaged: its text is garbled or cut short.");
  }
  return parsePlotValue(raw, asLockCopy);
}

/**
 * Validate and normalize an already-parsed Plot object without a redundant JSON stringify/parse round-trip.
 * `pages` says what to do with the schedule, detail and riser pages. Every field is read and checked all the same.
 * - `work-out`: lay them out by today's rules, as opening a job does.
 * - `as-they-are`: a job straight off a desk, which laid them out itself. It was most of a save's 117 ms, on the
 *   page's own thread (KAL-1016).
 * - `not-yet`: a job Home lists. It passes through here again, in full, before anyone sees its pages.
 */
export function parsePlotValue(input: unknown, asLockCopy = false, pages: "work-out" | "as-they-are" | "not-yet" = "work-out"): PlotDocument {
  if (!isRecord(input)) {
    throw new PlotDocumentError("The file is damaged: it holds no job.");
  }
  if (input.kind !== PLOT_KIND) {
    throw new PlotDocumentError("This is not a Plot job file.");
  }
  let raw: Record<string, unknown> = input;
  if (raw.version === PLOT_SHARED_FILES_VERSION) {
    raw = withSharedFiles(raw);
  } else if (raw.version !== PLOT_VERSION) {
    throw new PlotDocumentError(`A newer Plot saved this file (file version ${String(raw.version)}).`);
  }
  const watched = watchFields(raw);
  raw = watched.raw;
  if (!isRecord(raw.project)) {
    throw new PlotDocumentError("The file is damaged: its Project is missing.");
  }
  const { id, name, createdAt, updatedAt } = raw.project;
  if (
    typeof id !== "string" ||
    typeof name !== "string" ||
    typeof createdAt !== "string" ||
    typeof updatedAt !== "string"
  ) {
    throw new PlotDocumentError("The Project details are damaged.");
  }
  if (!Array.isArray(raw.sections)) {
    throw new PlotDocumentError("The file is damaged: its Sections are missing.");
  }
  let catalog;
  try {
    catalog = parseDeviceCatalog(raw);
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "The Blocks are damaged.");
  }
  let layers: Layer[];
  let groups: Group[];
  try {
    layers = parseLayers(raw.layers);
    groups = parseGroups(raw.groups);
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "The Layers are damaged.");
  }
  const sections = withEmptySlots(raw.sections.map((section) => parseSection(section, name)));
  const parsed: PlotDocument = {
    kind: PLOT_KIND,
    version: PLOT_VERSION,
    project: (() => {
      const suite = parseSuiteLink(raw.project.suite);
      return suite ? { id, name, createdAt, updatedAt, suite } : { id, name, createdAt, updatedAt };
    })(),
    sections,
    stencil: catalog.stencil,
    deviceDeleteMode: catalog.deviceDeleteMode,
    layers,
    groups,
    selection: emptySelection(),
    duplicateBringDevices: parseDuplicateBringDevices(raw.duplicateBringDevices),
    scheduleView: (() => {
      try {
        return parseScheduleView(raw.scheduleView);
      } catch (error) {
        throw new PlotDocumentError(error instanceof Error ? error.message : "A Schedule view is damaged.");
      }
    })(),
    scheduleCopies: (() => {
      try {
        return parseScheduleCopies(raw.scheduleCopies);
      } catch (error) {
        throw new PlotDocumentError(error instanceof Error ? error.message : "The saved Schedule rows are damaged.");
      }
    })(),
    patchingTableStyle: (() => {
      try {
        return parsePatchingTableStyle(raw.patchingTableStyle);
      } catch (error) {
        throw new PlotDocumentError(error instanceof Error ? error.message : "The Patching Schedule's table style is damaged.");
      }
    })(),
    lastOpenSheetId: parseLastOpenSheetId(raw.lastOpenSheetId),
    ...parseViewportViews(raw.viewportViews),
    ...parseActivity(raw.activity),
    ...parseSymbolStyle(raw, catalog.stencil, catalog.devices),
    ...parsePhotos(raw.photos),
    ...parseWallPhotos(raw.wallPhotos),
    ...(raw.printPaper === "ansiB" ? { printPaper: "ansiB" as const } : {}),
    ...(raw.cableRounding === "upTenth" || raw.cableRounding === "nearest" ? { cableRounding: raw.cableRounding } : {}),
    ...parseCableAllowances(raw.cableAllowances),
    ...(raw.fireAlarmTieIn === "yes" || raw.fireAlarmTieIn === "no" ? { fireAlarmTieIn: raw.fireAlarmTieIn } : {}),
    ...(raw.existingCables === "device" || raw.existingCables === "off" ? { existingCables: raw.existingCables } : {}),
    ...(raw.deskStations === "on" || raw.deskStations === "off" ? { deskStations: raw.deskStations } : {}),
    ...((years) => (years ? { licenseYears: years } : {}))(savedLicenseYears(raw.licenseYears)),
    ...((years) => (years ? { doorLicenseYears: years } : {}))(savedLicenseYears(raw.doorLicenseYears)),
    ...((years) => (years ? { intercomLicenseYears: years } : {}))(savedLicenseYears(raw.intercomLicenseYears)),
    ...(raw.licensesOff === true ? { licensesOff: true as const } : {}),
    ...(isRecord(raw.licenseEdits) ? { licenseEdits: Object.fromEntries(Object.entries(raw.licenseEdits).flatMap(([part, edit]) => (isRecord(edit) ? [[part, { ...(typeof edit.qty === "number" && Number.isInteger(edit.qty) && edit.qty >= 0 ? { qty: edit.qty } : {}), ...(typeof edit.part === "string" && edit.part.trim() ? { part: edit.part.trim() } : {}) }]] : []))) } : {}),
    ...(raw.notesLive === true ? { notesLive: true as const } : {}),
    ...((sets) => (sets.length > 0 ? { layerSets: sets } : {}))(parseLayerSets(raw.layerSets)),
    ...((items) => (items ? { bomItems: items } : {}))(parseBomItems(raw.bomItems)),
    ...((items) => (items ? { demoItems: items } : {}))(parseDemoItems(raw.demoItems)),
    ...((labor) => (labor ? { labor } : {}))(parseJobLabor(raw.labor)),
    ...((notes) => (notes ? { cellNotes: notes } : {}))(parseCellNotes(raw.cellNotes)),
    // A PLT from before the counter seeds it from its highest tag; a saved one is never lowered.
    tagCounters: raiseTagCounters(catalog.stencil, catalog.devices, parseTagCounters(raw.tagCounters), sheetBuildingsOf(sections)),
    // A PLT from before Typicals: the EDC cable list, no Typicals, tags in auto style.
    ...parseTypicalParts(raw),
    // A PLT from before the front Sheets: default cover facts, no issues recorded.
    ...frontParts(raw),
    ...(() => {
      try {
        const mountingHeights = parseMountingHeights(raw.mountingHeights);
        return mountingHeights ? { mountingHeights } : {};
      } catch (error) {
        throw new PlotDocumentError(error instanceof Error ? error.message : "This job's mounting heights are not readable.");
      }
    })(),
  };
  // Revisions in one place (slice 14): a PLT from before keeps a row copy per Sheet; read them from the set's issues.
  (parsed as { sections: PlotDocument["sections"] }).sections = withRevisionsRead(parsed.sections, parsed.issues);
  const linked = syncDeviceCables(parsed);
  if (linked !== parsed.devices) (parsed as { devices: readonly Device[] }).devices = linked;
  // Data outlets, solar, radios and sensors had no Layer of their own and sat on Annotations (layers-gap.md).
  (parsed as { devices: readonly Device[] }).devices = withCategoryLayers(parsed.devices, parsed.stencil.blocks);
  // Closets, equipment and cable runs: a PLT from before has none, so its patch text builds them.
  let links;
  try {
    links = parseLinkLists(raw);
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "The cables are damaged.");
  }
  Object.assign(parsed, links);
  const riser = parseRiserData(raw.riser, new Set((links.closets ?? []).map((closet) => closet.id)), new Set(parsed.cableTypes.map((type) => type.id)));
  if (riser) (parsed as { riser?: RiserData }).riser = riser;
  // One store for his hand changes (overrides.ts); a PLT from before kept riser label offsets and Legend lists apart.
  // A PLT from before kept the closet's four choices in closetSettings; they move into the store too.
  const overrides = withOldClosetChoices(parseOverrides(raw), raw, (links.closets ?? []).map((closet) => closet.id));
  if (overrides) (parsed as { overrides?: Overrides }).overrides = overrides;
  Object.assign(parsed, linksStep(parsed, links.cableRuns ? parsed.devices : null));
  // One switch, one name: closet switch equipment ties to the Switch Device homed there (land-all.ts).
  const adopted = adoptSwitchDevices(parsed);
  if (adopted !== parsed) Object.assign(parsed, { equipment: adopted.equipment }, linksStep({ ...parsed, equipment: adopted.equipment }, parsed.devices));
  // A phone link saved on a switch port comes off it (Mt Vernon gap 7): it lands on the 66 block, which Plot does not draw.
  const unvoiced = voiceLinksOffSwitches(parsed);
  if (unvoiced) Object.assign(parsed, { cableRuns: unvoiced });
  // A door's Panel field naming no panel prints an empty panel and loses the door's board: clear it (control sweep 3).
  // Opening does it. A save that did it too worked out every home in the job: 0.7 s with 1,500 Devices (KAL-1016).
  const named = pages === "work-out" ? withoutDanglingPanelNames(parsed as never) : parsed.devices;
  if (named !== parsed.devices) (parsed as { devices: readonly Device[] }).devices = named;
  // A PLT from before pages carried their key: each page is marked with what its place shows (recipes/stamp.ts).
  Object.assign(parsed, { sections: stampPageKeys(parsed) });
  // The cover, Legend and Drawing List carry their key too, so they lock and detach (recipes/front-marks.ts).
  Object.assign(parsed, { sections: markFrontPages(parsed.sections, frontOf(parsed).combineLegendAndList) });
  // Slice 12: print views, schedules off the set (an old job opens unchanged), old PS Sheets as D pages.
  Object.assign(parsed, openSchedules(parsed, raw));
  // Short schedules of one Section share a Sheet by today's rule (set-schedules/sheets.ts), as the detail and riser
  // pages below lay out by today's. A lock's copy stays as it was kept, so its locked page still finds its own Sheet.
  const unpacked: PlotDocument = { ...parsed };
  if (!asLockCopy && pages === "work-out") {
    Object.assign(parsed, { sections: withSetScheduleSheets(parsed) });
    // G's Enclosure Schedule leads them, so its Sheet takes its new title and the schedules under it.
    Object.assign(parsed, { sections: withWallFieldSheets(parsed) });
    // A short Patching Schedule rides one of those Sheets and gives up D01 (`patchingRide`).
    Object.assign(parsed, { sections: patchingRideSettled({ ...parsed }).sections });
  }
  let unrisen = parsed.sections;
  if (pages === "work-out") {
    // A saved job lays its detail Sheets out by today's rules, so a wide Typical (V17) still gets its own Sheet.
    Object.assign(parsed, { sections: withDetailSheets(parsed) });
    // And its riser pages: a page whose place shifted under it (the campus page gone) shows its own building again (S36).
    unrisen = parsed.sections;
    Object.assign(parsed, { sections: withRiserSheets(parsed) });
    // And its System Diagram (SE-011 SEC-D01): a job saved before Plot drew one gets it on opening, after the risers.
    Object.assign(parsed, { sections: withDiagramSheets(parsed) });
    // And its photo pages, from the photos saved on the job.
    if (parsed.photos?.length) Object.assign(parsed, { sections: withPhotoSheets(parsed) });
  }
  // A page today's rules drop (an existing wall's page with nothing to list) leaves no gap in its Section's numbers.
  if (!asLockCopy && parsed.sections !== unpacked.sections) Object.assign(parsed, { sections: numberSections(parsed.sections) });
  // A revision already recorded follows each schedule to the Sheet it shares now, and each page to its new number.
  if (!asLockCopy && parsed.issues?.length && parsed.sections !== unpacked.sections) Object.assign(parsed, { issues: issuesFollowPages(unpacked, { ...parsed }).issues });
  // A riser page today's rules add to a job already issued goes out in its newest revision (Nov 9 audit X2).
  if (parsed.issues?.length) Object.assign(parsed, { issues: newRiserPagesInIssue(unrisen, parsed).issues });
  const incoming = parseSelection(raw.selection);
  const selectedSheet = incoming.kind === "none" ? undefined : findSheet(parsed, incoming.sheetId);
  const lastOpenSheetId =
    parsed.lastOpenSheetId && findSheet(parsed, parsed.lastOpenSheetId) ? parsed.lastOpenSheetId : null;
  // A job saved before the 11x17 layout comes onto it once (old-frame.ts). A job made on it the day it
  // landed, before this mark, already carries 11x17 paper and 13.5 pt tags and is left alone.
  const onLayout = raw.layout === "11x17" || (raw.printPaper === "ansiB" && raw.tagSizePt === DEFAULT_TAG_PT);
  const laidOut = withLockedSources(onLayout ? { ...parsed, layout: "11x17" as const } : onto11x17Layout(parsed), raw.lockedSources);
  const viewed = laidOut.viewportViews ? setViewportViewsOn(laidOut, laidOut.viewportViews) : laidOut;
  const walks = parseWalks(raw.walks, allSheets(parsed), parsed.devices);
  const fieldRemoved = parseFieldRemoved(raw.fieldRemoved);
  const fieldGone = parseFieldGone(raw.fieldGone);
  const pastSheetKeys = parseFieldGone(raw.pastSheetKeys);
  const keptFields = watched.kept();
  return pruneDocument({ ...viewed, lastOpenSheetId, selection: pruneSelection(incoming, selectedSheet), ...(walks ? { walks } : {}), ...(fieldRemoved ? { fieldRemoved } : {}), ...(fieldGone ? { fieldGone } : {}), ...(pastSheetKeys ? { pastSheetKeys } : {}), ...(keptFields ? { keptFields } : {}) });
}

/**
 * Slice 13: each lock's copy of the job reads through parsePlot too. A damaged
 * copy is dropped, and its pages read as live (page-state.ts drawSource).
 */
function withLockedSources(document: PlotDocument, raw: unknown): PlotDocument {
  if (!isRecord(raw)) return document;
  const out: Record<string, PlotDocument> = {};
  for (const [id, value] of Object.entries(raw)) {
    if (!isRecord(value)) continue;
    try {
      const { lockedSources: _inner, ...copy } = parsePlotValue({ ...value, lockedSources: undefined }, true);
      out[id] = copy as PlotDocument;
    } catch {
      // A copy that can't be read is left out; its pages draw live.
    }
  }
  return pruneSources(Object.keys(out).length > 0 ? { ...document, lockedSources: out } : document);
}

/** An old job onto the 11x17 layout: each plan whole inside its frame, each typed scale as it was meant (old-frame.ts). */
function onto11x17Layout(document: PlotDocument): PlotDocument {
  let devices = document.devices;
  const sections = document.sections.map((section) => ({
    ...section,
    sheets: section.sheets.map((sheet) => {
      const words = scaleWordsFor11x17(sheet.viewport.drawingScale);
      let next: Sheet = words === sheet.viewport.drawingScale ? sheet : { ...sheet, viewport: { ...sheet.viewport, drawingScale: words } };
      const box = viewportBoxInches(next);
      const fit = fitIntoFrame(next, devices, box);
      // Only a plan keeps the old frame; a page Plot draws is laid out for the new one.
      if (fit === "keep") return next.kind === "plan" ? { ...next, oldFrame: true as const } : next;
      if (fit.dxIn !== 0 || fit.dyIn !== 0) {
        const slid = slideSheet(next, devices, fit.dxIn, fit.dyIn);
        next = slid.sheet;
        devices = slid.devices;
      }
      return next;
    }),
  }));
  return { ...document, sections, devices, layout: "11x17" };
}

/**
 * The Project's symbol and tag size. A PLT from before symbols were annotative
 * has neither, and its Devices carry sizes off each plan's scale: they all take
 * the Project size, so every Sheet agrees.
 */
function parseSymbolStyle(
  raw: Record<string, unknown>,
  stencil: Stencil,
  devices: readonly Device[],
): { symbolSizeIn: number; symbolSizeEdition: 2; tagSizePt: number; devices: readonly Device[]; blackSymbols?: true; lineSymbols?: true; symbolStyles?: BlockSymbolStyles } {
  const size = raw.symbolSizeIn;
  const tag = raw.tagSizePt;
  let symbolSizeIn = DEFAULT_SYMBOL_SIZE_IN;
  // A PLT from before the Tags size had 9 pt tags, now the floor; only a new Project starts at DEFAULT_TAG_PT (11x17 sizes, 2026-10-04).
  let tagSizePt = MIN_TAG_PT;
  try {
    if (size !== undefined) symbolSizeIn = requireSymbolSize(size as number);
    // The old default printed a symbol's ink at 1.5 to 2 mm, under Schneider's 2.8 mm (SE-011). A job saved
    // at it takes the new default once; a size he chose himself, then or since, stays.
    if (raw.symbolSizeEdition !== 2 && symbolSizeIn === OLD_DEFAULT_SYMBOL_SIZE_IN) symbolSizeIn = DEFAULT_SYMBOL_SIZE_IN;
    if (tag !== undefined) tagSizePt = savedTagSize(tag as number);
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "The symbol size is damaged.");
  }
  return { symbolSizeIn, symbolSizeEdition: 2, tagSizePt, devices: withProjectSymbolSize(stencil, devices, symbolSizeIn), ...(raw.blackSymbols === true ? { blackSymbols: true as const } : {}), ...(raw.lineSymbols === true ? { lineSymbols: true as const } : {}), ...parseSymbolStyles(raw.symbolStyles) };
}

function parseSymbolStyles(value: unknown): { symbolStyles?: BlockSymbolStyles } {
  if (!isRecord(value)) return {};
  const styles = Object.fromEntries(Object.entries(value).filter(([, style]) => style === "edc" || style === "line")) as Record<string, "edc" | "line">;
  return Object.keys(styles).length ? { symbolStyles: styles } : {};
}

function parseTypicalParts(raw: Record<string, unknown>): { cableTypes: CableType[]; typicals: Typical[]; tagStyle: TagStyle; tagFit?: TagFitPick } {
  try {
    const tagStyle = raw.tagStyle === "name" || raw.tagStyle === "bubble" ? raw.tagStyle : "auto";
    const tagFit = raw.tagFit === "regular" || raw.tagFit === "compact" ? { tagFit: raw.tagFit as TagFitPick } : {};
    return { cableTypes: parseCableTypes(raw.cableTypes), typicals: parseTypicals(raw.typicals), tagStyle, ...tagFit };
  } catch (error) {
    throw new PlotDocumentError(error instanceof Error ? error.message : "The Typicals are damaged.");
  }
}

function frontParts(raw: Record<string, unknown>): { front?: FrontMatter; issues?: SetIssue[] } {
  const front = parseFrontMatter(raw.front);
  const issues = parseSetIssues(raw.issues);
  return { ...(front ? { front } : {}), ...(issues ? { issues } : {}) };
}

/**
 * A file that keeps each plan or picture once (Kent Place: one 5.4 MB plan PDF
 * was stored again on every Sheet that showed a page of it). Its bytes sit in
 * the top-level `files` table and each use names one as `plot-file:<id>`.
 * Older Plots refuse version 2 as "newer" instead of reading the names as bytes.
 */
export const PLOT_SHARED_FILES_VERSION = 2 as const;
const SHARED_FILE_REF = "plot-file:";
const SHARED_FILE_MIN = 1024;

/** The job file's text up to its `files`, and each file once with its id. */
function plotFileParts(document: PlotDocument): { text: string; ids: ReadonlyMap<string, string> } {
  const ids = new Map<string, string>();
  const text = JSON.stringify(
    withKeptFields(document),
    (key, value: unknown) => {
      if (key !== "bytesBase64" || typeof value !== "string" || value.length < SHARED_FILE_MIN) return value;
      let id = ids.get(value);
      if (id === undefined) {
        id = `f${ids.size + 1}`;
        ids.set(value, id);
      }
      return `${SHARED_FILE_REF}${id}`;
    },
    2,
  );
  if (ids.size === 0) return { text, ids };
  // Top-level keys are the only ones indented by exactly two spaces.
  const versioned = text.replace(/\n {2}"version": 1,\n/, `\n  "version": ${PLOT_SHARED_FILES_VERSION},\n`);
  return { text: versioned.slice(0, versioned.lastIndexOf("}")).trimEnd(), ids };
}

const withFiles = (text: string, files: string): string => `${text},\n  "files": ${files}\n}\n`;

export function serializePlot(document: PlotDocument): string {
  const { text, ids } = plotFileParts(document);
  if (ids.size === 0) return `${text}\n`;
  const files: Record<string, string> = {};
  for (const [bytes, id] of ids) files[id] = bytes;
  return withFiles(text, JSON.stringify(files));
}

/** How many bytes `serializePlot` writes, without writing the plans out: a job can hold more than one text can. */
export function plotFileSize(document: PlotDocument): number {
  const { text, ids } = plotFileParts(document);
  const utf8 = (part: string): number => new TextEncoder().encode(part).length;
  if (ids.size === 0) return utf8(text) + 1;
  // {"f1":"...","f2":"..."}: base64 is one byte a letter, with nothing to escape.
  let size = utf8(withFiles(text, "{}")) + ids.size - 1;
  for (const [bytes, id] of ids) size += id.length + 5 + bytes.length;
  return size;
}

/** The most plan and picture text one job file holds: 375 MB of files. One text ends at 512 MB, and the rest of the job is in it too. */
export const JOB_FILES_MAX_CHARS = 500_000_000;

/** A file that would make the job too big to write is refused as it comes in. Taken in, it could never be saved. */
function refuseTooBig(before: PlotDocument, after: PlotDocument, limit = JOB_FILES_MAX_CHARS): void {
  const total = (document: PlotDocument): number => {
    let sum = 0;
    for (const bytes of plotFileParts(document).ids.keys()) sum += bytes.length;
    return sum;
  };
  const now = total(after);
  if (now > limit && now > total(before)) {
    throw new PlotDocumentError("With this file the job would be too big to save. Save only the pages you need as a smaller file, then use that one.");
  }
}

/** Text in an action from this size on is a file worth weighing against the job's limit. */
const WEIGHED_CHARS = 1_000_000;

const bringsBigFile = (action: PlotAction): boolean => {
  const seen = (item: unknown): boolean => typeof item === "string"
    ? item.length >= WEIGHED_CHARS
    : typeof item === "object" && item !== null && Object.values(item).some(seen);
  return seen(action);
};

/** Put each `plot-file:<id>` name back as the bytes it names (one shared string per file), without mutating `raw`. */
function withSharedFiles(raw: Record<string, unknown>): Record<string, unknown> {
  const files = raw.files;
  if (!isRecord(files)) throw new PlotDocumentError("The file is damaged: its plan files are missing.");
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      let changed = false;
      const next = new Array<unknown>(value.length);
      for (let i = 0; i < value.length; i += 1) {
        const before = value[i];
        const after = walk(before);
        next[i] = after;
        if (after !== before) changed = true;
      }
      return changed ? next : value;
    }
    if (!isRecord(value)) return value;
    let changed = false;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      const item = value[key];
      if (key === "bytesBase64" && typeof item === "string" && item.startsWith(SHARED_FILE_REF)) {
        const bytes = files[item.slice(SHARED_FILE_REF.length)];
        if (typeof bytes !== "string") throw new PlotDocumentError("The file is damaged: a plan file it names is missing.");
        out[key] = bytes;
        changed = true;
      } else if (typeof item === "object" && item !== null) {
        const after = walk(item);
        out[key] = after;
        if (after !== item) changed = true;
      } else {
        out[key] = item;
      }
    }
    return changed ? out : value;
  };
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(raw)) {
    if (key === "files") continue;
    out[key] = walk(raw[key]);
  }
  return out;
}

export function sectionLettersOf(document: PlotDocument): SectionLetter[] {
  return document.sections.map((section) => section.letter);
}

export function drawingScaleOf(sheet: Sheet): string {
  return drawingScaleLabel(sheet);
}
