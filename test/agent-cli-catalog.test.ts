import { describe, expect, it } from "vitest";
import { actionCatalog } from "../src/agent/actions-catalog.ts";
import { COMMANDS, runCommand } from "../src/agent/commands.ts";
import type { PlotAction } from "../src/document/model.ts";
import type { LinkAction } from "../src/document/links/actions.ts";
import type { ClosetAction } from "../src/document/closet-actions.ts";
import type { ClosetSettingAction } from "../src/document/wall-fields/actions.ts";
import type { FrontAction } from "../src/document/front-actions.ts";
import type { PathwayAction } from "../src/document/pathway-actions.ts";

/**
 * `plot actions` and `plot act` read the action list from source
 * (src/agent/actions-catalog.ts). Two checks keep it whole:
 *
 * - ALL is every PlotAction type. `tsc` fails (below, `noneMissing`) when
 *   the union gains a type ALL lacks, and `satisfies` fails on a stale one.
 *   Vitest then fails if the catalog misses any type in ALL.
 * - FIRST_WAVE says how an agent reaches each action the first v4 wave
 *   added: a named command, or `plot act` with the JSON.
 */

// prettier-ignore
const ALL = [
  "addBackbone", "addBlock", "editBlock", "deleteBlock", "setDeviceBlock", "addCableType", "addCloset", "addEquipment", "addLayer", "addMarker", "addNoteItem", "addNotes", "addRun", "addTypical",
  "applyPatchingExcel", "applyScheduleExcel", "arrayShape", "bendShape", "buildPatchingSchedule", "calibrateDrawingScale", "chamferLines",
  "clearSelection", "closeSchedule", "copyLibraryTypical", "copyShape", "createFrontSheets", "createSheet", "createUnplacedDevice", "deleteBackbone",
  "deleteCableType", "deleteCloset", "deleteDevice", "deleteEquipment", "deleteLayer", "deleteMarker", "deleteNote", "deleteRevisionRow",
  "deleteRun", "deleteSelection", "deleteSheet", "deleteTypical", "deleteView", "drawArc", "drawArrow", "drawCallout", "drawCircle", "drawCloud",
  "drawDimension", "drawFreehand", "drawLine", "drawMatchLine", "drawPathway", "drawPen", "drawPolygon", "drawPolyline", "drawRectangle", "drawText",
  "drawHatch", "drawView", "drawWall", "drawWalls", "drawZone", "drawZoneDivider", "dropDevice", "dropTestShape", "duplicateMarker", "duplicateSheet",
  "editBackbone", "editCableType", "editCloset", "editEquipment", "editFront", "editNote", "editPatchingField", "editPathway", "editScheduleField",
  "editShapeText", "editShapeVertex", "editSymbol", "editTitleBlockField", "editTypical", "editTypicalWiring", "editVerb", "editWalls", "eraseAt",
  "exportSchedule", "filletLines", "groupSelection", "issueSet", "landRun", "landRuns", "mirrorShape", "moveDevices", "moveItemsToLayer", "moveLayer",
  "moveMarker", "moveNotes", "movePlan", "turnPlan", "moveShapes", "moveSheet", "moveSheetTable", "moveSheetView", "nudgeUnderlay", "offsetLine", "openSchedule",
  "partialErase", "placeSheetTable", "placeSymbol", "placeUnderlay", "placeUnplacedDevice", "pullIntoViewport", "putScheduleOnSheets", "recordIssue",
  "removeNotes", "removeSheetTable", "removeUnderlay", "renameLayer", "renameProject", "renumberDevices", "renumberSheets", "renumberTypicals",
  "resizeBlockOnSheet", "resizeDevice", "resizeNotes", "resizeShape", "resizeSheetByRatio", "retargetMarker", "rotateShape", "scaleShape",
  "selectCrossing", "selectItems", "selectLasso", "selectMarker", "selectNote", "selectWindow", "setBlockDefaultTypical", "setClosetSetting",
  "setDeviceCable", "setDeviceLinkText", "setDeviceTag", "setDeviceTypical", "setDeviceView", "setDimensionStyle", "setFloorRule", "setFrontCombine",
  "setHomeCloset", "setRiserStatuses", "setLastOpenSheet", "setLayerColor", "setMainCloset", "setMarkerPuff", "setMatchLineTarget", "setPatchingTableStyle",
  "setRiserSystems", "setSeparateSites", "setRunEnd", "setRunLabel", "setRunLength", "setRunPathway", "setShapeEnd", "setShapeStroke", "setSheetBuilding", "setSheetBuildingFloor",
  "setSheetLayerHidden", "setSheetLayerLocked", "setSheetViewZoom", "setSymbolStyle", "setTagStyle", "setTagFit", "setTextBackground", "levelPlan", "setTextLook", "deleteShapes", "setTextSize", "setTypicalCode",
  "setTypicalWiring", "setUnderlayDisplay", "trimAt", "trimShape", "ungroupSelection", "unlinkDimension", "useProjectSymbolSize",
  // Wave 2 and 2b: front list sheet, riser labels, system diagram, enlarged plans, job mounting heights.
  "addListSheet", "addSystemDiagram", "enlargedPlan", "moveRiserLabel", "resetMountingHeight", "resetRiserLabels", "setMountingHeight", "setSheetOwnSite",
  // Round 2: set-wide paper, Device rotation.
  "setPrintPaper", "setDeviceRotation",
  // Handles 2: Visio's pin on a Device and its Block.
  "setDevicePin", "setBlockPin",
  // Tools 2: coverage circles and radio beams.
  "setDeviceRange", "aimRadios",
  // Trace: the building axis, the photo kept off the print, and fill on a traced outline.
  "setUnderlayTrace", "setShapeFill", "setShapeStyle",
  // Schneider fidelity 2: plan furniture.
  "setNorthArrow", "addGeneralNotes",
  // First use: a closet's tag on the plan.
  "placeClosetSpot",
  // Bughunt 8 left: Move to Sheet.
  "moveDevicesToSheet",
  // Bughunt 10 left: the revision number in a cloud's delta.
  "setCloudRevision",
  // Revisions in one place (slice 14): title blocks read the set's issues.
  "editSheetRevision", "deleteSheetRevision", "addSheetRevision", "editIssue", "setIssueSheet", "useSetRevisions", "deleteIssue",
  // Schedules automatic, one placement, print columns (slice 12).
  "setScheduleInSet", "setScheduleAlone", "setTableView",
  // One overrides store (slice 8): Reset on the page card, plot override clear.
  "resetOverride", "resetOverrides",
  // Panel port and supply overrides (slice 11): plot panel port|supply|board, the door and ACP panels.
  "setPanelPort", "setPanelSupply", "setPanelBoard", "addPanelBoard", "setPanelEnclosure", "setPanelBattery",
  // Wall layout gear overrides (slice 10): plot gear set|add|hide.
  "setOverride",
  // In the set (slice 19): a draft stays in the job, out of the issued set.
  "setSheetInSet",
  // Custom tables (slice 17): plot table add|columns|rows|import.
  "addCustomTable", "editCustomTable",
  // Layouts you draw yourself (slice 18): plot hand-gear new|add|move|edit|delete|scale.
  "addHandLayout", "addHandBox", "moveHandBox", "editHandBox", "deleteHandBox", "setHandScale", "setHandCloset",
  // Lock, Update, Detach (slice 13): the page card and plot page lock|update|detach.
  "lockPages", "updatePages", "detachPage",
  // Duplicate a page Plot draws as a plain copy beside it (Visio's page Duplicate). plot sheet duplicate.
  "duplicatePage",
  // Live page numbers in notes (slice 15 leftover): the Notes pane and plot sheet notes --make-live.
  "makeNotesLive",
  // Cable lengths rounded the old set's way (UI audit 13): the Cable Schedule's page card and plot schedule rounding.
  "setCableRounding",
  // The job's Verkada license term (Camden gap 5): plot schedule licenses.
  "setLicenseYears",
  // Bughunt 14 left: a Device's renovation status (plot device status).
  "setDeviceStatus",
  // Layers 2 (cadcraft's layer model): Don't print, Isolate and Unisolate.
  "setLayerPrint", "isolateLayers", "unisolateLayers",
  // Rayon's layer opacity and layer styles, from the Layers panel's row menu: plot sheet layer --opacity, --weight, --dash.
  "setLayerOpacity", "setLayerLine",
  // Saved Layer sets (AutoCAD's Layer States), from the Layers panel's Layer sets menu. plot act only.
  "saveLayerSet", "applyLayerSet", "renameLayerSet", "deleteLayerSet", "keepLayerWalk",
  // AutoCAD's LAYMRG from the Layers panel's row menu. plot act only.
  "mergeLayer",
  // Curve fillet: every corner of a Polyline, and a Circle tangent to two or three Shapes.
  "filletPolyline", "chamferPolyline", "drawTangentCircle",
  // Legend symbols panel: one Block in the Line set or EDC colors (Isaiah, 2026-10-20). plot act only.
  "setBlockSymbolStyle",
  // Riser labels retyped in place (Visio: double-click edits a shape's text). plot act only.
  "setRiserLabelWords",
  // Several picked riser labels moved, nudged, aligned or spread in one step (Visio). plot act only.
  "moveRiserLabels",
  // Closets reordered on their floor by drag (Visio: drag a list member). plot act only.
  "moveRiserCloset",
  // A closet dragged anywhere on its riser (Visio: drag a shape). plot act only.
  "placeRiserCloset",
  // The main Viewport's view kept in the job (AutoCAD keeps a viewport's view). plot act only.
  "setViewportViews",
  // Duplicate a job Typical to change it for one job (Revit's Duplicate type). plot act only.
  "duplicateTypical",
  // Where a Shape turns about (Visio's pin), saved on it. plot act only.
  "setShapePin",
  // AutoCAD's SPLINE: fit points or control vertices, kept as a curve. plot act only.
  "drawSpline",
  // Crop plan (AutoCAD XCLIP): plot sheet plan --crop and --uncrop.
  "setUnderlayClip", "clearUnderlayClip",
  // Plan layers: the floor plan's own CAD layers off on a Page (PLANLAYERS): plot sheet plan-layers.
  "setPlanLayers",
  // Loose items on the Bill of Materials: plot bom add, set and remove.
  "setBomItems", "deleteBomItems",
  "setCellNote",
  // AutoCAD's WIPEOUT over a picture plan: plot shape wipeout.
  "makeWipeout", "drawWipeout", "drawPicture",
  // Survey's Stamp, Note and Hyperlink (KAL-1001). plot act only.
  "drawStamp", "drawNote", "setNote", "drawLink", "setLink",
  // A mark's Subject, Note and lock, as Survey's marks have (KAL-1001). plot act only.
  "setMarkFacts",
  // A Drawing Scale typed for a Sheet with no floor plan (Camden gap 12): plot sheet scale --scale.
  "setDrawingScale",
  // A model swapped on a pick or across the job in one step (the panel's Block and Whole job fields). plot act only.
  "setDevicesBlock",
  // Zone or Tap typed once for a pick of speakers (the panel's Paging rows). plot act only.
  "setDevicesField",
  // A Device's site photo and its note: plot device photo.
  "setDevicePhoto", "setDevicePhotoNote",
  // A picture plan made larger with its Devices (Hazlet B02): plot sheet resize-plan.
  "resizePlan",
  // A plan not drawn to scale keeps its working scale and prints NTS: plot sheet scale --nts.
  "setSheetNotToScale",
  // AutoCAD's Display Locked on a floor plan's Viewport, and the view he left it at kept as what prints. plot act only.
  "setViewLocked", "setPlanView",
  "setOwnKeyPlan",
  // A symbol moved off its Device's real spot (AutoCAD: an attribute apart from its insertion point): plot device symbol.
  "offsetDeviceSymbol",
  // A scan's gray ground and specks cleaned, the scan kept beside it: plot sheet clean-scan.
  "cleanUnderlayScan", "restoreUnderlayScan",
  // The same view's picture put in place of the old one, nothing moved: plot sheet plan --swap.
  "swapUnderlayPicture",
  // Every library Typical a dropped file names, copied in one step (the New Typical window's Add all). plot act only.
  "copyLibraryTypicals",
  // Reused cable listed a row a cable, one row per Device, or not at all: plot schedule existing.
  "setExistingCables",
  // A placed Device taken back to the Schedule (a spot the owner designates later): plot device unplace.
  "unplaceDevices",
  // A plan Sheet whose picture is an elevation or photo: plot sheet elevation.
  "setSheetElevation",
  // An existing closet wall traced from its photo (KAL-499): plot closet photo.
  "setWallPhoto",
  // A part of a Device's Typical placed on a plan (a booster's donor antenna on the roof, KAL-698): plot device part.
  "setDevicePartSpot",
  // The access control's fire alarm tie-in, for the whole job (KAL-699): plot job fire-alarm.
  "setFireAlarmTieIn",
  // Red lines the field drew in Survey, accepted onto the Field marks Layer (KAL-619): plot job field-changes --accept.
  "addFieldMarks",
  // Deleted annotations brought back from History (KAL-1001).
  "restoreMarks",
  "updateFieldMark",
  "keepJobItemData",
  // Find and replace words across the job (AutoCAD's FIND with Replace, KAL-749): plot text replace.
  "replaceText",
  // Take out what nothing in the job uses (AutoCAD's PURGE, KAL-749): plot job purge.
  "purgeUnused",
  // A walk's Wing, Location and source page, set on its Sheets and Devices (KAL-616): plot job import-kvjob.
  "setSuiteFields",
  "restoreDevice",
  // What the walk sent, kept so the next send can tell what changed (KAL-1005): plot job import-kvjob.
  "keepWalk",
  "takeCategory",
  // An SVG drawing placed as grouped Annotations in one step (Rayon's Import SVG): plot shape svg.
  "placeImportedShapes",
  // Plot Nightly: the job's labor calculators and rates (KAL-612): plot labor calculators, plot labor set.
  "setLabor",
  // A room traced by its corners on a scanned plan, for the paging rooms hint (KAL-612): plot paging room.
  "outlineZone",
  // The intercom desk stations Plot buys for a site with none drawn (blind test set 4 job 01): plot schedule desk-stations.
  "setDeskStations",
  // The job's cable allowances: slack per end, ceiling drop, floor height, waste (KAL-856): plot schedule allowances.
  "setCableAllowance",
  // How two floor plans of one building line up, a spot on each, each at its own scale (KAL-612 fixes 102): plot sheet line-up.
  "setSheetLineUp",
  // The scale a plan's PDF says it is, fixed without placing the plan again (KAL-612 fixes 115): plot sheet scale --printed.
  "setUnderlayPrinted",
  // Old closet gear with no Block on the Demolition List (KAL-612 fixes 145): plot demo add, plot demo remove.
  "addDemoItems",
  // An ACP in each closet whose doors have no port, and which doors an ACP takes (KAL-1008): plot panel place, plot panel set --doors.
  "placePanels",
  // The speakers' zones and the amplifiers those take (KAL-1013): plot paging place.
  "placeAmps",
  "setPanelDoors",
  "deleteDemoItems",
  // A Device priced as an add alternate (KAL-612 fixes 145): plot device set --alternate.
  "setDeviceAlternate",
] as const satisfies readonly PlotAction["type"][];

// A new PlotAction type that ALL lacks makes this line a type error: add the type to ALL.
type Missing = Exclude<PlotAction["type"], (typeof ALL)[number]>;
const noneMissing: [Missing] extends [never] ? true : { addToAll: Missing } = true;

type FirstWave = LinkAction["type"] | ClosetAction["type"] | ClosetSettingAction["type"] | FrontAction["type"] | PathwayAction["type"] | "setDeviceTag" | "drawMatchLine" | "setMatchLineTarget" | "putScheduleOnSheets";

/** Each first-wave action and the command that applies it ("act" is `plot act --action '{...}'`). */
export const FIRST_WAVE = {
  addCloset: "closet add", editCloset: "closet edit", deleteCloset: "closet delete", setFloorRule: "closet floor-rule", setHomeCloset: "device set",
  setClosetSetting: "closet wall", setSheetBuilding: "sheet building",
  setMainCloset: "riser main", addBackbone: "riser backbone add", editBackbone: "riser backbone edit", deleteBackbone: "riser backbone remove", setRiserSystems: "riser systems", setRiserStatuses: "riser statuses", setSeparateSites: "riser sites",
  addEquipment: "act", editEquipment: "act", deleteEquipment: "act", addRun: "act", deleteRun: "act", setRunEnd: "act", landRun: "act", landRuns: "act", setRunPathway: "act", setRunLabel: "act", setRunLength: "device cable-length",
  createFrontSheets: "front add", setFrontCombine: "front combine", editFront: "front set", recordIssue: "front revision",
  drawPathway: "pathway add", editPathway: "pathway edit", setDeviceTag: "device tag", drawMatchLine: "matchline add", setMatchLineTarget: "matchline target",
  putScheduleOnSheets: "schedule sheets",
  addListSheet: "act", moveRiserLabel: "act", moveRiserLabels: "act", setRiserLabelWords: "act", moveRiserCloset: "act", placeRiserCloset: "act", resetRiserLabels: "act",
  editIssue: "front revision", setIssueSheet: "front revision", useSetRevisions: "front revision", deleteIssue: "front revision",
  editSheetRevision: "act", deleteSheetRevision: "act", addSheetRevision: "act",
} as const satisfies Record<FirstWave, string>;

describe("plot actions: every desk action is in the catalog", () => {
  it("lists every PlotAction type, and nothing else", async () => {
    expect(noneMissing).toBe(true);
    const catalog = actionCatalog().map((entry) => entry.type);
    expect([...ALL].filter((type) => !catalog.includes(type))).toEqual([]);
    expect(catalog.filter((type) => !(ALL as readonly string[]).includes(type))).toEqual([]);
    const listed = (await runCommand("/nowhere", ["actions"])) as { ok: true; result: { type: string }[] };
    expect(listed.result.map((entry) => entry.type)).toEqual(catalog);
  });

  it("reaches every first-wave action by a named command or by plot act", () => {
    const names = new Set(COMMANDS.map((command) => command.name));
    const catalog = new Set(actionCatalog().map((entry) => entry.type));
    for (const [type, command] of Object.entries(FIRST_WAVE)) {
      expect(catalog.has(type), type).toBe(true);
      expect(names.has(command), `${type} → ${command}`).toBe(true);
    }
  });
});
