import { typicalCode } from "./typicals.ts";
import { closetSpotOn, closetSpotsOf, closetTagPoint } from "./links/types.ts";
import { applyAction, applyActionsInOneSync, type PlotAction, type PlotDocument, type PlotSelection } from "./model.ts";
import { MANAGE_ACTION_LABELS } from "./manage-actions.ts";
import { PATHWAY_ACTION_LABELS } from "./pathway-actions.ts";
import { ENLARGED_PLAN_ACTION_LABELS } from "./enlarged-plan-actions.ts";
import { OVERRIDE_ACTION_LABELS } from "./overrides.ts";
import { PANEL_HAND_ACTION_LABELS } from "./panel-layout/hand-actions.ts";
import { allSheets, drawingNumber } from "./sheet.ts";
import { usedRevisions } from "./revisions.ts";
import { STATUS_WORDS } from "./device-status.ts";
import { revisionStepName } from "./revision-actions.ts";
import { wiringStepName } from "./typical-wiring.ts";
import { layerStepName } from "./layer-step-names.ts";
import { plainStepName } from "./plain-step-names.ts";
import { printedTitle } from "./schedule-actions.ts";
import { findReplaceHits, hitsToReplace, replaceCount, replaceStepName } from "./text-replace.ts";
import { matchesShortcut } from "../shell/keymap.ts";

/**
 * Undo/redo over `PlotDocument` snapshots.
 *
 * The model is Survey's, described in `docs/research/survey-draw-and-scroll.md`
 * §9: one field on the write call decides whether that write is a checkpoint.
 *
 * - `"skip"`   — write the document, create no checkpoint. Live drag frames use
 *                this, so a 400-frame resize does not fill the stack.
 * - `"normal"` — write the document and push one checkpoint. The pointerup
 *                commit uses this.
 *
 * The past stack holds documents *at checkpoint boundaries*, which is what
 * makes `"skip"` correct rather than merely cheap: undoing after a drag returns
 * the last checkpoint, and that is the pre-gesture document even though the
 * skipped frames wrote over the live one in between. One gesture, one Ctrl+Z.
 */
export type CheckpointPolicy = "normal" | "skip";

/** docs/ui/design-spec-v2.md §8. Documents are small; 50 is plenty. */
export const HISTORY_LIMIT = 50;

/** The label the toolbar reads out: *Undo Move Device C-1-04*. */
export type Checkpoint = {
  label: string;
  document: PlotDocument;
  /** When the step was taken, in ms since the epoch. The History panel shows it. */
  at?: number;
  /** What was picked just before the step. Undo gives it back when the step's own pick is gone (a Duplicate, a Paste). */
  pickBefore?: PlotSelection;
  /** The Sheet open when the step was taken. Undo of a step that made the open Sheet (a Duplicate) goes back there. */
  sheetBefore?: string | null;
};

/** One row of the History panel: a step he can go back to, or forward to. */
export type HistoryEntry = {
  readonly label: string;
  readonly at: number | null;
  /** Steps from now: 0 is the current state, negative is undone-to, positive is redo. */
  readonly offset: number;
  /** The document as it stood after this step. */
  readonly document: PlotDocument;
};

export type HistoryDepth = { past: number; future: number };

export type PlotHistory = {
  /** Start a fresh timeline. Called on open, create, and close. */
  reset(document: PlotDocument | null): void;
  /** Record a checkpoint for a document that has already been written. */
  checkpoint(input: { document: PlotDocument; label: string; policy?: CheckpointPolicy; pickBefore?: PlotSelection }): void;
  /** The state the desk shows now, with no step of its own (null with nothing open). */
  current(): PlotDocument | null;
  /** Writes `document` over the current state without a step: facts Plot keeps for itself, never his edits. */
  amendCurrent(document: PlotDocument): void;
  undo(): Checkpoint | null;
  redo(): Checkpoint | null;
  canUndo(): boolean;
  canRedo(): boolean;
  /** The label of the step `undo()` would take back, for the tooltip. */
  undoLabel(): string | null;
  /** The label of the step `redo()` would put back, for the tooltip. */
  redoLabel(): string | null;
  depth(): HistoryDepth;
  /**
   * Every step, oldest first: the opening state, each undoable step, then the
   * steps he undid (still redoable). The current one has offset 0.
   */
  timeline(): HistoryEntry[];
  /** Fires whenever `canUndo`, `canRedo` or either label changes. */
  onChange(listener: () => void): () => void;
};

/** One step taken, undone or redone, for the job's own History (activity.ts). */
export type HistoryStep = { readonly before: PlotDocument; readonly after: PlotDocument; readonly label: string; readonly did: "step" | "undo" | "redo" };

export function createHistory(options: { limit?: number; openSheet?: () => string | null; onStep?: (step: HistoryStep) => void } = {}): PlotHistory {
  const limit = Math.max(1, options.limit ?? HISTORY_LIMIT);
  let past: Checkpoint[] = [];
  let future: Checkpoint[] = [];
  const listeners = new Set<() => void>();

  const announce = (): void => {
    for (const listener of listeners) {
      listener();
    }
  };

  return {
    reset(document) {
      past = document ? [{ label: "Open", document, at: Date.now() }] : [];
      future = [];
      announce();
    },

    checkpoint({ document, label, policy = "normal", pickBefore }) {
      if (policy === "skip") {
        return;
      }
      // The value picked again, or a thing dropped where it was: nothing to undo, so no step.
      const top = past[past.length - 1];
      if (top && sameWork(top.document, document)) return;
      future = [];
      past.push({ label, document, at: Date.now(), pickBefore, sheetBefore: options.openSheet?.() ?? null });
      // The stack holds `limit` undoable steps plus the state they rewind to,
      // so the floor walks forward once he is past the cap.
      while (past.length > limit + 1) {
        past.shift();
      }
      if (top) options.onStep?.({ before: top.document, after: document, label, did: "step" });
      announce();
    },

    current() {
      return past[past.length - 1]?.document ?? null;
    },

    amendCurrent(document) {
      const top = past[past.length - 1];
      if (top) past[past.length - 1] = { ...top, document };
    },

    undo() {
      if (past.length < 2) {
        return null;
      }
      const undone = past.pop()!;
      future.unshift(undone);
      options.onStep?.({ before: past[past.length - 1]!.document, after: undone.document, label: undone.label, did: "undo" });
      announce();
      return { label: undone.label, document: past[past.length - 1]!.document, pickBefore: undone.pickBefore, sheetBefore: undone.sheetBefore };
    },

    redo() {
      const redone = future.shift();
      if (!redone) {
        return null;
      }
      if (past.length > 0) options.onStep?.({ before: past[past.length - 1]!.document, after: redone.document, label: redone.label, did: "redo" });
      past.push(redone);
      announce();
      return redone;
    },

    canUndo() {
      return past.length >= 2;
    },

    canRedo() {
      return future.length > 0;
    },

    undoLabel() {
      return past.length >= 2 ? past[past.length - 1]!.label : null;
    },

    redoLabel() {
      return future[0]?.label ?? null;
    },

    depth() {
      return { past: Math.max(0, past.length - 1), future: future.length };
    },

    timeline() {
      const done = past.map((step, index) => ({ label: step.label, at: step.at ?? null, offset: index - (past.length - 1), document: step.document }));
      const undone = future.map((step, index) => ({ label: step.label, at: step.at ?? null, offset: index + 1, document: step.document }));
      return [...done, ...undone];
    },

    onChange(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Whether two documents hold the same work: all but what is picked, the Project it is shared in and the time of the write. Parts no edit
 * touched are the same objects, so only the rebuilt ones are read, and the first difference ends it. */
export function sameWork(a: PlotDocument, b: PlotDocument): boolean {
  if (a === b) return true;
  const work = (document: PlotDocument) => ({ ...document, activity: null, selection: null, project: { ...document.project, suite: null, updatedAt: "" } });
  return sameValue(work(a), work(b));
}

function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((key) => key in right && sameValue(left[key], right[key]));
}

/**
 * Apply an action and record it in one call, so no call site can write the
 * document and forget the checkpoint.
 */
export function applyWithHistory(input: {
  history: PlotHistory;
  document: PlotDocument;
  action: PlotAction;
  label: string;
  policy?: CheckpointPolicy;
  now?: Date;
}): PlotDocument {
  const next = applyAction({ document: input.document, action: input.action, now: input.now });
  input.history.checkpoint({ document: next, label: input.label, policy: input.policy, pickBefore: input.document.selection });
  return next;
}

/**
 * Run several actions as one checkpoint, so a mixed-kind delete is one Ctrl+Z
 * rather than one per kind. §8.
 */
export function applyBatchWithHistory(input: {
  history: PlotHistory;
  document: PlotDocument;
  actions: readonly PlotAction[];
  label: string;
  policy?: CheckpointPolicy;
  now?: Date;
  holdPages?: boolean;
}): PlotDocument {
  let next = input.document;
  if (input.holdPages && input.actions.length > 1) {
    next = applyActionsInOneSync(input.document, input.actions, input.now);
  } else {
    for (const action of input.actions) {
      next = applyAction({ document: next, action, now: input.now });
    }
  }
  input.history.checkpoint({ document: next, label: input.label, policy: input.policy, pickBefore: input.document.selection });
  return next;
}

/**
 * What each action is called when the toolbar reads the step back to him:
 * *Undo Move Notes frame*. §8 — he should never have to guess what Ctrl+Z will
 * take back.
 *
 * An action mapped to `null` is not a step in the timeline: it changes what is
 * selected, what is on screen, or what has been written to disk, and none of
 * those are things a contractor means when he presses Ctrl+Z.
 */
const LABELS: Record<string, string | null> = {
  ...MANAGE_ACTION_LABELS,
  ...PATHWAY_ACTION_LABELS,
  ...ENLARGED_PLAN_ACTION_LABELS,
  ...OVERRIDE_ACTION_LABELS,
  ...PANEL_HAND_ACTION_LABELS,
  // Not steps: selection, view state, and IO.
  clearSelection: null,
  selectItems: null,
  selectWindow: null,
  selectCrossing: null,
  selectLasso: null,
  selectMarker: null,
  selectNote: null,
  openSchedule: null,
  closeSchedule: null,
  setLastOpenSheet: null,
  setViewportViews: null,
  exportSchedule: null,
  issueSet: null,
  setPatchingTableStyle: null,

  // Sheets and the Project.
  renameProject: "Rename Project",
  setSymbolStyle: "Change symbol size",
  setBlockSymbolStyle: "Change a symbol's set",
  setPrintPaper: "Change paper size",
  setBomItems: "Change an item on the Bill of Materials",
  setLabor: "Change the labor",
  deleteBomItems: "Take items off the Bill of Materials",
  addDemoItems: "Add closet gear to the Demolition List",
  setDeviceAlternate: "Change the add alternate",
  deleteDemoItems: "Take closet gear off the Demolition List",
  setCellNote: "Edit a note",
  useProjectSymbolSize: "Use Project symbol size",
  renameLayer: "Rename Layer",
  createSheet: "Add Page",
  deleteSheet: "Delete Page",
  moveSheet: "Move Page",
  renumberSheets: "Renumber Pages",
  duplicateSheet: "Duplicate Page",
  setSheetBuildingFloor: "Change floor",
  setSheetOwnSite: "Change site and address",
  setSuiteFields: "Set Wing and Location",
  takeCategory: "Change the Block to the new Category",
  keepWalk: "Remember what was sent",
  placePanels: "Place panels",
  placeAmps: "Set up paging",
  setPanelDoors: "Change which doors a panel takes",
  setSheetNotToScale: "Mark plan not to scale",
  setUnderlayPrinted: "Change the scale the plan says",
  setOwnKeyPlan: "Key plan",
  offsetDeviceSymbol: "Move symbol off its spot",
  setSheetInSet: "Put Page in or out of the set",
  setNorthArrow: "Turn north arrow",
  placeClosetSpot: "Show closet on plan",
  setRunLength: "Type cable length",
  setRunLabel: "Type cable tag",
  addGeneralNotes: "Add general notes",
  resizeSheetByRatio: "Resize everything by ratio",
  buildPatchingSchedule: "Build the Patching Schedule",
  createFrontSheets: "Add the front Pages",
  setFrontCombine: "Change the Drawing List Page",
  addListSheet: "Add a Drawing List Page",
  editFront: "Change the front Pages",
  recordIssue: "Record issue",
  editSheetRevision: "Edit revision",
  deleteSheetRevision: "Take a revision off this Page",
  addSheetRevision: "Add revision",
  editIssue: "Edit revision",
  setIssueSheet: "Change a revision's Pages",
  useSetRevisions: "Use the set's revisions",
  deleteIssue: "Delete revision",

  // Devices and the Stencil.
  dropDevice: "Place Block",
  createUnplacedDevice: "Add Unplaced Block",
  deleteDevice: "Delete Block",
  resizeDevice: "Resize Block",
  setDeviceView: "Change camera view",
  setDeviceRange: "Change coverage",
  setDevicePartSpot: "Place part on plan",
  aimRadios: "Aim radios",
  setDeviceTag: "Move tag",
  setDeviceRotation: "Turn Block",
  setDevicePin: "Move pin",
  setBlockPin: "Set Block pin",
  setDeviceStatus: "Set Block status",
  moveDevices: "Move Blocks",
  moveDevicesToSheet: "Move to Page",
  resizeBlockOnSheet: "Resize Block on this Page",

  // Shapes.
  drawView: "Draw View",
  moveSheetView: "Move View",
  setSheetViewZoom: "Zoom View",
  drawLine: "Draw Line",
  drawWall: "Draw Wall",
  drawWalls: "Draw Walls",
  editWalls: "Change Wall or opening",
  drawZone: "Add Location",
  outlineZone: "Outline room",
  drawHatch: "Hatch",
  drawZoneDivider: "Location divider",
  drawMatchLine: "Draw match line",
  setMatchLineTarget: "Change match line Page",
  offsetLine: "Offset",
  filletLines: "Fillet",
  chamferLines: "Chamfer",
  filletPolyline: "Fillet Polyline",
  chamferPolyline: "Chamfer Polyline",
  drawTangentCircle: "Draw tangent Circle",
  copyShape: "Copy",
  arrayShape: "Array",
  scaleShape: "Scale",
  mirrorShape: "Mirror",
  drawArrow: "Draw Arrow",
  drawPolyline: "Draw Polyline",
  drawArc: "Draw Arc",
  drawRectangle: "Draw Rectangle",
  drawCircle: "Draw Ellipse",
  drawPolygon: "Draw Polygon",
  drawCloud: "Draw Cloud",
  updateFieldMark: "Accept field red line edit",
  addFieldMarks: "Accept field red lines",
  restoreMarks: "Restore Annotation",
  placeImportedShapes: "Import SVG",
  drawPen: "Draw Pen",
  drawFreehand: "Draw Freehand",
  drawSpline: "Draw Spline",
  drawText: "Add Text box",
  drawCallout: "Add Callout",
  dropTestShape: "Add Annotation",
  editShapeText: "Edit text",
  replaceText: "Replace text",
  setShapeStroke: "Change Stroke",
  setCloudRevision: "Change cloud revision",
  bendShape: "Bend Annotation",
  moveShapes: "Move Annotation",
  resizeShape: "Resize Annotation",
  rotateShape: "Rotate Annotation",
  setShapePin: "Move pin",
  setShapeEnd: "Drag Annotation end",
  editShapeVertex: "Edit a point",
  eraseAt: "Erase",
  partialErase: "Erase",
  trimAt: "Trim",
  trimShape: "Trim",
  groupSelection: "Group",
  ungroupSelection: "Ungroup",
  deleteSelection: "Delete the selection",

  // Notes and Markers.
  addNotes: "Place Keynotes frame",
  addNoteItem: "Add keynote",
  editNote: "Edit keynote",
  deleteNote: "Delete keynote",
  makeNotesLive: "Make page numbers live",
  moveNotes: "Move Keynotes frame",
  resizeNotes: "Resize Keynotes frame",
  addMarker: "Place Keynote",
  deleteMarker: "Delete Keynote",
  retargetMarker: "Retarget Keynote",
  setMarkerPuff: "Puff Keynote",

  // Layers.
  setSheetLayerHidden: "Show or hide a Layer",
  setSheetLayerLocked: "Lock or unlock a Layer",
  setLayerPrint: "Print or don't print a Layer",
  setLayerOpacity: "Change a Layer's opacity",
  setLayerLine: "Change a Layer's line",
  setLayerColor: "Change a Layer's color",
  moveItemsToLayer: "Move to another Layer",
  isolateLayers: "Isolate Layers",
  unisolateLayers: "Unisolate Layers",
  saveLayerSet: "Save a Layer set",
  applyLayerSet: "Apply a Layer set",
  renameLayerSet: "Rename a Layer set",
  deleteLayerSet: "Delete a Layer set",
  mergeLayer: "Merge Layers",
  keepLayerWalk: "Keep the Layer Walk",

  // Underlay and scale.
  placeUnderlay: "Place floor plan",
  nudgeUnderlay: "Move plan",
  movePlan: "Move plan",
  resizePlan: "Resize plan",
  turnPlan: "Rotate plan",
  levelPlan: "Turn plan",
  pullIntoViewport: "Pull inside the Viewport",
  setUnderlayDisplay: "Change floor plan display",
  setPlanLayers: "Plan layers",
  cleanUnderlayScan: "Clean scan",
  swapUnderlayPicture: "Swap plan picture",
  restoreUnderlayScan: "Clean scan off",
  setUnderlayTrace: "Change Trace",
  setUnderlayClip: "Crop floor plan",
  clearUnderlayClip: "Remove floor plan crop",
  setShapeFill: "Change Fill",
  setShapeStyle: "Change Style",
  drawStamp: "Stamp",
  drawNote: "Note",
  setNote: "Edit note",
  drawLink: "Hyperlink",
  setLink: "Edit hyperlink",
  setTextBackground: "Change text background",
  setTextSize: "Change text size",
  setTextLook: "Change text",
  deleteShapes: "Delete",
  calibrateDrawingScale: "Set Drawing Scale",
  setDrawingScale: "Set Drawing Scale",

  // Title block.
  editTitleBlockField: "Edit the title block",
  revision: "Edit a revision row",
  forRecord: "Turn For Record on or off",

  // Schedules.
  applyScheduleExcel: "Import schedule rows",
  applyPatchingExcel: "Import Patching rows",
  editScheduleField: "Edit a schedule cell",
  setDevicesBlock: "Change Block",
  setDevicesField: "Edit a field on Blocks",
  editPatchingField: "Edit a Patching cell",

  // Typicals and Cable Types.
  addCableType: "Add Cable Type",
  editCableType: "Edit Cable Type",
  deleteCableType: "Delete Cable Type",
  addTypical: "Add Typical",
  copyLibraryTypical: "Add Typical from the library",
  copyLibraryTypicals: "Add Typicals from the library",
  duplicateTypical: "Duplicate Typical",
  editTypical: "Edit Typical",
  editTypicalWiring: "Edit terminals",
  setTypicalWiring: "Replace the wiring",
  setTypicalCode: "Renumber Typical",
  renumberTypicals: "Renumber Typicals",
  deleteTypical: "Delete Typical",
  setDeviceTypical: "Set Typical",
  setDeviceCable: "Set Cable",
  setDeviceLinkText: "Set Typical or Cable",
  setBlockDefaultTypical: "Set Block default Typical",
  addBlock: "Add Block",
  editBlock: "Edit Block",
  deleteBlock: "Delete Block",
  setDeviceBlock: "Move to Block",
  setTagStyle: "Change tag style",
  setTagFit: "Change bubble size",
};

/** The undo names of the edit verbs (`src/document/edit-verbs.ts`). */
const EDIT_VERB_LABEL: Record<Extract<PlotAction, { type: "editVerb" }>["edit"]["verb"], string> = {
  move: "Move", copy: "Copy", stretch: "Stretch", lengthen: "Lengthen", matchProps: "Match properties", pasteFormat: "Paste format", overkill: "Delete duplicates", rotate: "Rotate", scale: "Scale", mirror: "Mirror", array: "Array", polar: "Polar array",
  align: "Align", match: "Line up", arrange: "Arrange", drawOrder: "Arrange", extend: "Extend", join: "Join", explode: "Explode", break: "Break", divide: "Divide", paste: "Paste", pathArray: "Path array",
  textCase: "Change case", textCount: "Number text",
};

/** A plain-English name for the step, or `null` when it is not a step at all. */
export function historyLabel(action: PlotAction): string | null {
  if (action.type === "editVerb") {
    // Ctrl+D pastes a copy of the pick beside it; History calls it what he did.
    if (action.edit.verb === "drawOrder") return action.edit.to === "words-front" ? "Words to front" : "Hatches to back";
    return action.edit.verb === "paste" && action.edit.duplicate ? "Duplicate" : EDIT_VERB_LABEL[action.edit.verb];
  }
  // Slice 17: a custom table's step says what it did ("Paste 300 rows into Owner Equipment").
  if (action.type === "editCustomTable") return action.what ?? "Edit a table";
  if (action.type === "addCustomTable") return `Add ${action.title?.trim() || "a table"}`;
  // Slice 18: a layout he draws himself.
  if (action.type === "addHandLayout") return `Add ${action.title?.trim() || (action.kind === "wall" ? "a wall layout" : "a panel layout")}`;
  if (action.type === "moveSheetView" && (action.widthIn !== undefined || action.heightIn !== undefined)) return "Resize View";
  // KAL-719: a floor area drawn, changed or taken off on the desk is one step with the Sheet's list of areas.
  if (action.type === "setSheetBuildingFloor" && action.floorAreas !== undefined) return "Change floor areas";
  if (action.type === "addHandBox") return "Add a box";
  if (action.type === "moveHandBox") return action.toSheet ? `Move a box to ${action.toSheet}` : "Move a box";
  if (action.type === "editHandBox") return action.tag !== undefined ? "Change a box's tag" : "Change who furnishes a box";
  if (action.type === "deleteHandBox") return "Delete a box";
  if (action.type === "setHandScale") return "Change the layout's scale";
  if (action.type === "setHandCloset") return action.closetId ? "Tie the layout to a closet" : "Untie the layout from its closet";
  // Slice 15: the Notes pane's Undo puts typed numbers back as its own step.
  if (action.type === "makeNotesLive" && action.undo) return "Put back typed page numbers";
  // Slice 12: the Print control's steps name their schedule.
  if (action.type === "setScheduleInSet") return `${action.on ? "Put" : "Take"} ${printedTitle(action.kind)} ${action.on ? "in" : "off"} the set`;
  if (action.type === "setScheduleAlone") return action.alone ? `Give the ${printedTitle(action.kind)} its own Page` : `Let the ${printedTitle(action.kind)} share a Page`;
  if (action.type === "setTableView") return `Change what the ${printedTitle(action.kind)} prints`;
  // A Highlighter's stroke is a Pen stroke in its ink, and a highlight to him (KAL-791).
  if ((action.type === "drawPen" || action.type === "drawLine") && action.stroke?.blend === "multiply") return "Highlight";
  if (action.type === "setMarkFacts") return action.facts.locked === true ? "Lock" : action.facts.locked === false ? "Unlock" : action.facts.note !== undefined ? "Edit note" : "Edit subject";
  const known = LABELS[action.type];
  if (known !== undefined) {
    return known;
  }
  // A new action is undoable by default, named from its own type, so adding one
  // cannot silently fall out of the timeline.
  return action.type.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (first) => first.toUpperCase());
}

/** The title block fields as the Title block panel names them. */
const TITLE_FIELD_WORD: Record<string, string> = {
  systemsDescription: "Systems", projectName: "Project", site: "Site", address: "Address", drawingTitle: "Title",
  companyName: "our company", companyAddress: "our address", companyPhone: "phone", companySite: "website", forRecord: "For Record", revision: "revisions",
};

const REVISION_WORD: Record<string, string> = { number: "#", date: "Date", description: "Description", by: "By" };

/** "Add revision 2", "Delete revision 1", "Move revision 3", "Edit revision 2: Date". */
function revisionStep(sheetId: string, edit: Extract<PlotAction, { type: "editTitleBlockField" }>["edit"], before: PlotDocument, next: PlotDocument): string | null {
  const rowsOf = (document: PlotDocument) => allSheets(document).find((sheet) => sheet.id === sheetId)?.titleBlock.revisions ?? [];
  const name = (row: { number: string } | undefined, index: number): string => `revision ${row?.number.trim() || index + 1}`;
  if (edit.field === "revision") {
    return `Edit ${name(rowsOf(before)[edit.row], edit.row)}: ${REVISION_WORD[edit.column]}`;
  }
  if (edit.field !== "revisions") return null;
  const key = (row: { number: string; date: string; description: string; by: string }): string => JSON.stringify([row.number, row.date, row.description, row.by]);
  const was = usedRevisions(rowsOf(before)).map((item) => item.row);
  const now = usedRevisions(rowsOf(next)).map((item) => item.row);
  if (now.length > was.length) {
    const added = now.findIndex((row) => !was.some((old) => key(old) === key(row)));
    return `Add ${name(now[added], added)}`;
  }
  if (now.length < was.length) {
    const gone = was.findIndex((row) => !now.some((kept) => key(kept) === key(row)));
    return `Delete ${name(was[gone], gone)}`;
  }
  // Two neighbors changing places cannot say which one he moved: name both.
  const changed = was.flatMap((row, index) => (key(row) !== key(now[index]!) ? [index] : []));
  if (changed.length === 2 && changed[1] === changed[0]! + 1) {
    return `Swap ${name(was[changed[0]!], changed[0]!)} and ${was[changed[1]!]!.number.trim() || changed[1]! + 1}`;
  }
  // Otherwise the row that traveled furthest is the one he moved.
  let moved = -1;
  let far = 0;
  was.forEach((row, index) => {
    const to = now.findIndex((other) => key(other) === key(row));
    const distance = to < 0 ? 0 : Math.abs(to - index);
    if (distance > far) {
      far = distance;
      moved = index;
    }
  });
  return moved >= 0 ? `Move ${name(was[moved], moved)}` : "Reorder revisions";
}

const OPENING_WORD: Record<string, string> = { door: "Door", double: "Double door", sliding: "Sliding door", window: "Window" };

/**
 * Critique 6: History read "Place Device" five times, "Add Sheet" twice and
 * "Edit the title block" five times. A step names what it made or changed
 * when that is one thing: "Place Device C-1-03", "Add Sheet B02",
 * "Edit the title block: Site", "Delete C-1-02".
 */
/** The Patching grid's words for its network columns (review 8: "Edit a Patching cell"), and the Wi-Fi Schedule's radio plan. */
const PATCH_FIELD_WORD: Readonly<Record<string, string>> = {
  ip: "IP",
  channel24: "2.4 GHz channel",
  channel5: "5 GHz channel",
  channel6: "6 GHz channel",
  txPower: "Transmit power",
  mac: "MAC",
  vlan: "VLAN",
  subnetMask: "Subnet mask",
  switchPort: "Switch port",
  patchPanelPort: "Patch-panel port",
  slcRun: "BSLC run",
};

export function nameTheStep(label: string, action: PlotAction, before: PlotDocument, next: PlotDocument): string {
  if (action.type === "replaceText") {
    return replaceStepName(action.find, action.with, replaceCount(hitsToReplace(findReplaceHits(before, action), action.hitIds)));
  }
  const revision = revisionStepName(action, before, next);
  if (revision) return revision;
  const layer = layerStepName(action, before, next);
  if (layer) return layer;
  const plain = plainStepName(action, before, next);
  if (plain) return plain;
  if (action.type === "editTitleBlockField" && (action.edit.field === "revisions" || action.edit.field === "revision")) {
    return revisionStep(action.sheetId, action.edit, before, next) ?? label;
  }
  if (action.type === "editTitleBlockField") {
    const word = TITLE_FIELD_WORD[action.edit.field];
    return word ? `${label}: ${word}` : label;
  }
  // A wireless lock gateway takes a port too, and it is no door (blind test 3 job 02 round 3: "Move door to a port"
  // for GW-1-03): the step names the Device it moves.
  if (action.type === "setPanelPort") {
    const device = before.devices.find((item) => item.id === action.doorId);
    if (!device) return label;
    return action.board === null ? `Give ${device.name} back to Plot's port` : `Move ${device.name} to a port`;
  }
  if (action.type === "dropDevice" || action.type === "deleteSelection") {
    const had = new Set(before.devices.map((device) => device.id));
    const kept = new Set(next.devices.map((device) => device.id));
    const added = next.devices.filter((device) => !had.has(device.id));
    const gone = before.devices.filter((device) => !kept.has(device.id));
    if (action.type === "dropDevice" && added.length === 1) return `${label} ${added[0]!.name}`;
    const shapesBefore = allSheets(before).reduce((sum, sheet) => sum + sheet.shapes.length, 0);
    const shapesAfter = allSheets(next).reduce((sum, sheet) => sum + sheet.shapes.length, 0);
    if (action.type === "deleteSelection" && gone.length === 1 && added.length === 0 && shapesBefore === shapesAfter) return `${action.cut ? "Cut" : "Delete"} ${gone[0]!.name}`;
    if (action.type === "deleteSelection" && action.cut) return "Cut the selection";
    return label;
  }
  // Round 7 review: a Description typed in the right panel read "Edit a
  // schedule cell", and a Door put in a Wall read "Change Wall or opening".
  // A library Typical picked in a Device's Typical row is one step: it read "Add Typical from the library A7".
  if (action.type === "copyLibraryTypical" && action.deviceIds && action.deviceIds.length > 0) {
    const names = before.devices.filter((item) => action.deviceIds!.includes(item.id)).map((item) => item.name);
    return `Set Typical ${typicalCode(action.typical)} on ${names.length === 1 ? names[0] : `${action.deviceIds.length} Blocks`}`;
  }
  if (action.type === "setDeviceLinkText") {
    const device = before.devices.find((item) => item.id === action.deviceId);
    return device ? `Edit ${device.name}: ${action.field === "cable" ? "Cable" : "Typical"}` : label;
  }
  if (action.type === "editTypicalWiring") {
    const wiring = before.typicals.find((item) => item.id === action.typicalId)?.wiring;
    return wiring ? wiringStepName(wiring, action.edit) : label;
  }
  if (action.type === "addTypical" || action.type === "copyLibraryTypical" || action.type === "duplicateTypical" || action.type === "setTypicalCode" || action.type === "editTypical") {
    const id = action.type === "addTypical" || action.type === "copyLibraryTypical" || action.type === "duplicateTypical"
      ? next.typicals.find((item) => !before.typicals.some((old) => old.id === item.id))?.id
      : action.typicalId;
    const typical = next.typicals.find((item) => item.id === id);
    return typical ? `${label} ${typical.family}${typical.number}` : label;
  }
  if (action.type === "editScheduleField" || action.type === "editPatchingField") {
    if (action.type === "editScheduleField" && action.field === "tag" && action.batch && action.batch.length > 1) {
      return `Retag ${action.batch.length} Blocks`;
    }
    const device = before.devices.find((item) => item.id === action.deviceId);
    const word = PATCH_FIELD_WORD[action.field] ?? action.field.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/^./, (first) => first.toUpperCase());
    return device ? `Edit ${device.name}: ${word}` : label;
  }
  // The vertex menu (critique 7): each row is its own named step, as in draw.io.
  if (action.type === "editShapeVertex") {
    if (action.op.op === "insert") return "Add point";
    if (action.op.op === "remove") return "Delete point";
    if (action.op.op === "clear") return "Straighten";
    if (action.op.op === "addArrow") return "Add arrow";
    if (action.op.op === "removeArrow") return "Remove arrow";
    if (action.op.op === "bend") return "Bend into arc";
    if (action.op.op === "bulge") return action.op.bulge === 0 ? "Make straight" : "Make arc";
    return label;
  }
  if (action.type === "editWalls") {
    const edit = action.edit;
    if (edit.op === "addOpening") return `Place ${OPENING_WORD[edit.kind]}`;
    if (edit.op === "deleteOpening") return "Delete opening";
    if (edit.op === "moveOpening") return "Move opening";
    if (edit.op === "setOpening") return "Change opening";
    // Review 8: eight "Rename Zone" rows in a row said nothing about which.
    if (edit.op === "zoneName") return edit.name.trim() ? `Rename Location: ${edit.name.trim()}` : "Rename Location";
    return "Change Wall";
  }
  // Bughunt 7: `plot device delete` and `sheet delete` read "Delete Device" and "Delete Sheet" alike.
  if (action.type === "deleteDevice") {
    const device = before.devices.find((item) => item.id === action.deviceId);
    return device ? `Delete ${device.name}` : label;
  }
  if (action.type === "restoreDevice") {
    const device = before.fieldRemoved?.find((item) => item.id === action.deviceId);
    return device ? `Bring back ${device.name}` : label;
  }
  if (action.type === "setHomeCloset") {
    const names = before.devices.filter((item) => action.deviceIds.includes(item.id)).map((item) => item.name);
    const closet = action.closetId ? (before.closets ?? []).find((item) => item.id === action.closetId)?.name : null;
    if (names.length !== 1 || (action.closetId && !closet)) return label;
    return closet ? `Send ${names[0]} to ${closet}` : `Send ${names[0]} back to its floor's closet`;
  }
  if (action.type === "placeClosetSpot") {
    // A closet already on this plan moves; "Show closet on plan" named a step that showed nothing new (Hazlet walk).
    const closet = (before.closets ?? []).find((item) => item.id === action.closetId);
    if (!closet) return label;
    // On a Sheet of several floors a riser tag stands beside the closet's own tag: the reply says it added one, not
    // that the closet moved (Bellmawr B01, blind test 02 round 4: "Move MDF on B01" for a new riser tag).
    const after = (next.closets ?? []).find((item) => item.id === action.closetId);
    const was = closetSpotsOf(closet).filter((one) => one.sheetId === action.sheetId);
    const now = after ? closetSpotsOf(after).filter((one) => one.sheetId === action.sheetId) : [];
    const sheetName = drawingNumber(action.sheetId);
    const added = now.find((one) => !was.some((old) => old.shapeId === one.shapeId));
    if (added?.riser && now.length > was.length) return `Add riser tag for ${closet.name} on ${sheetName}`;
    if (was.length === 0) return label;
    const tagIn = (doc: PlotDocument, id: string) => allSheets(doc).find((sheet) => sheet.id === action.sheetId)?.shapes.find((shape) => shape.id === id);
    // The tag this step changed: the one kept by id whose drawing differs, else the first on this Sheet.
    const changed = now.find((one) => was.some((old) => old.shapeId === one.shapeId) && JSON.stringify(tagIn(before, one.shapeId) ?? null) !== JSON.stringify(tagIn(next, one.shapeId) ?? null));
    const spot = was.find((old) => old.shapeId === changed?.shapeId) ?? closetSpotOn(closet, action.sheetId)!;
    if (changed?.riser && spot.riser !== true) return `Make ${closet.name}'s tag on ${sheetName} a riser tag`;
    // Its words pulled off the spot on a leader, or put back: named as the desk's buttons name them, so Undo and
    // the toast say the same thing ("Leader added" was undone as "Move MDF on B01").
    const onLeader = tagIn(before, spot.shapeId)?.geom.kind === "callout";
    // Only when the spot stays put: a spot moved onto a Device's symbol stands its words on a leader by itself, and
    // "Add leader" read as if the tag had not moved (blind test set 7 job 02 bug 4, KAL-612 fixes 114).
    const from = closetTagPoint(tagIn(before, spot.shapeId));
    const to = closetTagPoint(tagIn(next, (changed ?? spot).shapeId));
    const moved = Boolean(from && to && Math.hypot(from.xIn - to.xIn, from.yIn - to.yIn) > 0.01);
    if (!moved && action.label && !onLeader) return "Add leader";
    if (!moved && !action.label && onLeader) return "Remove leader";
    // A riser tag moved is still a riser tag: the closet's own tag stays where it was.
    return (changed ?? spot).riser || (!changed && action.riser === true) ? `Move riser tag for ${closet.name} on ${sheetName}` : `Move ${closet.name} on ${sheetName}`;
  }
  if (action.type === "setDevicesField") {
    const names = before.devices.filter((item) => action.deviceIds.includes(item.id)).map((item) => item.name);
    const who = names.length === 1 ? names[0]! : `${names.length} Blocks`;
    const what = action.field === "zone" ? "Zone" : action.field === "tap" ? "Tap" : action.field;
    return action.value.trim() ? `Set ${what} on ${who}` : `Clear ${what} on ${who}`;
  }
  if (action.type === "setDevicesBlock") {
    return `Change ${action.deviceIds.length} ${action.deviceIds.length === 1 ? "Block" : "Blocks"} to ${action.value}`;
  }
  if (action.type === "setDeviceStatus") {
    const names = before.devices.filter((item) => action.deviceIds.includes(item.id)).map((item) => item.name);
    const who = names.length === 1 ? names[0]! : `${names.length} Blocks`;
    return `Mark ${who} ${STATUS_WORDS[action.status] ?? action.status}`;
  }
  if (action.type === "moveDevicesToSheet") {
    const names = before.devices.filter((item) => action.deviceIds.includes(item.id)).map((item) => item.name);
    const to = drawingNumber(action.sheetId);
    return names.length === 1 ? `Move ${names[0]} to ${to}` : `Move ${names.length} Blocks to ${to}`;
  }
  if (action.type === "deleteSheet") {
    return allSheets(before).some((sheet) => sheet.id === action.sheetId) ? `${label} ${drawingNumber(action.sheetId)}` : label;
  }
  if (action.type === "createSheet") {
    const had = new Set(allSheets(before).map((sheet) => sheet.id));
    const made = allSheets(next).filter((sheet) => !had.has(sheet.id));
    return made.length === 1 ? `${label} ${drawingNumber(made[0]!.id)}` : label;
  }
  return label;
}

/**
 * The parts of a keyboard event these predicates read. A real `KeyboardEvent`
 * satisfies it, and the tests can build one without a DOM.
 */
export type ModifierKeyEvent = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
};

/** Ctrl/Cmd+Z, from the one keymap (`shell/keymap.ts`). */
export function isUndoKeyEvent(event: ModifierKeyEvent): boolean {
  return matchesShortcut(event, "undo");
}

/** Ctrl/Cmd+Y because that is Visio's, and Ctrl/Cmd+Shift+Z. */
export function isRedoKeyEvent(event: ModifierKeyEvent): boolean {
  return matchesShortcut(event, "redo");
}

const CONTENTEDITABLE = "[contenteditable]:not([contenteditable='false'])";

/**
 * Inside a field, Ctrl+Z is the browser's text undo until he leaves it. §8.
 * A title-block field is `contenteditable`, not an `<input>`, so the tag check
 * alone is not enough. Duck-typed so it runs under the `node` test environment.
 */
export function isTextEntryTarget(target: unknown): boolean {
  if (!target || typeof target !== "object") {
    return false;
  }
  const element = target as { tagName?: unknown; closest?: unknown };
  const tag = typeof element.tagName === "string" ? element.tagName.toUpperCase() : "";
  // A slider holds no text, so Ctrl+Z on it is the Project's undo.
  const type = typeof (element as { type?: unknown }).type === "string" ? String((element as { type?: unknown }).type).toLowerCase() : "";
  if (tag === "INPUT" && type === "range") {
    return false;
  }
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  if (typeof element.closest !== "function") {
    return false;
  }
  return (element.closest as (selector: string) => unknown).call(target, CONTENTEDITABLE) !== null;
}
