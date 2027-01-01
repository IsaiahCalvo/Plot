import type { HistoryEntry } from "../document/history.ts";
import type { PlotDocument, Sheet } from "../document/model.ts";
import type { PlotSelection } from "../document/notes.ts";
import type { PickItem } from "../document/select.ts";
import type { HeadStyle } from "../document/shapes.ts";
import type { DeskTool } from "../sheet/draw-ui.ts";
import type { DeskFocus } from "../sheet/title-block.ts";
import { keepsNothing } from "./keeps-nothing.ts";
import { createSlot, createStore, type Slot, type Store } from "./store.ts";

/**
 * The contracts that cross a workstream boundary. Everything here is defined
 * once, in the foundation, so four builders call the same names instead of
 * inventing four of them.
 *
 * A `Store` is state one side owns and the others watch. A `Slot` is behavior
 * one side implements and the others call.
 */

// --- armed tool ---------------------------------------------------------------
// W3 owns what a tool does. W1 owns the button that arms it and the word in the
// status strip. Both read this. §4.2 — the armed tool is shown in three places.

export const activeTool: Store<DeskTool> = createStore<DeskTool>("select");

/** W3 provides this; W1's tool bar and the phone Tools drawer call it. */
export const armTool: Slot<(tool: DeskTool) => void> = createSlot("armTool");

// --- mode --------------------------------------------------------------------
// §2.7 — the status strip's first item is the mode word: Sheet, Viewport, or
// Title block. It replaces version 1's floating HUD pill.

export const deskFocus: Store<DeskFocus> = createStore<DeskFocus>("sheet");

export const MODE_WORD: Record<DeskFocus, string> = {
  sheet: "Page",
  viewport: "Viewport",
  titleBlock: "Title block",
};

// --- selection ---------------------------------------------------------------
// W3 owns the selection and its handles. W1's right rail reads it to draw the
// Selection section. §2.5.

export const selection: Store<PlotSelection | null> = createStore<PlotSelection | null>(null);

/** Paint annotation styles in place during a drag without changing the document. */
export const paintAnnotationStyles = createSlot<(sheet: Sheet, selection: PlotSelection, root: ParentNode) => void>("paintAnnotationStyles");

/** W1's right rail calls this when he edits a property or clicks a row. */
export const selectItems: Slot<(items: readonly PickItem[]) => void> = createSlot("selectItems");

/** W1's Snap toggle in the tool bar and the status strip calls this. */
export const setSnap: Slot<(on: boolean) => void> = createSlot("setSnap");

/** W1's right rail calls this when he edits a Device tag. */
export const renameDevice: Slot<(deviceId: string, name: string) => void> = createSlot("renameDevice");

/** W1's Shape properties call this for an arrowhead per end. */
/** Each end: "none", or the head style drawn there. */
export type { HeadChoice } from "../document/line-ends.ts";
import type { HeadChoice } from "../document/line-ends.ts";
export const setArrowheads: Slot<(shapeId: string, start: HeadChoice, end: HeadChoice) => void> =
  createSlot("setArrowheads");

// --- camera and zoom ---------------------------------------------------------
// W2 owns the camera. W1's zoom stepper, W3's screen-pixel thresholds and W4's
// zero-shift acceptance all read it, and none of them touch `desk.ts`. §7.5.

export type ZoomChoice = "fit-sheet" | "fit-width" | "fit-height" | "actual" | number;

/** §7.5 — the readout menu, in the order it lists them. */
export const ZOOM_CHOICES: readonly ZoomChoice[] = ["fit-sheet", "fit-width", "fit-height", "actual", 0.5, 0.75, 1.5, 2, 4];

/** §7.5 — range and step, Survey's (docs/research/handles-rotate-anchor.md section 7): 4000% at 72 to the inch is 3000% at Plot's 96, and Ctrl + and Ctrl - step by 1.2 (viewerShared.js TOOLBAR_ZOOM_STEP_FACTOR; was 1.25 before 2026-10-02). */
export const ZOOM_MIN = 0.04;
export const ZOOM_MAX = 30;
export const ZOOM_STEP = 1.2;

export type CameraReading = {
  zoom: number;
  scrollLeft: number;
  scrollTop: number;
  /** True while the camera is at Fit sheet, so a drawer can re-fit. §2.8. */
  fitted: boolean;
};

export const camera: Store<CameraReading> = createStore<CameraReading>(
  { zoom: 1, scrollLeft: 0, scrollTop: 0, fitted: false },
  (a, b) => a.zoom === b.zoom && a.scrollLeft === b.scrollLeft && a.scrollTop === b.scrollTop && a.fitted === b.fitted,
);

export type CameraApi = {
  /** Zoom about a client point when one exists, else about the desk center. */
  setZoom(zoom: number, about?: { clientX: number; clientY: number }): void;
  /** Zoom to selection: fill the view with a client-space box, centered. */
  zoomToClientBox(box: { left: number; top: number; right: number; bottom: number }, how?: { fill?: number; window?: boolean }): void;
  step(direction: 1 | -1): void;
  apply(choice: ZoomChoice): void;
  /** Page Down and Page Up, as in Survey: one screen on, gliding. False when the page has no more that way. */
  pageBy?(direction: 1 | -1): boolean;
  /** Survey's Ctrl+M: keep this zoom, so a panel or a window size no longer fits the page again. */
  keepZoom?(): void;
  /** Re-fit because the visible desk changed — a drawer, a dock, a resize. */
  refit(): void;
  /** Bring a sheet-space box into view by the minimum scroll. §6.2, §2.9. */
  reveal(box: { xIn: number; yIn: number; wIn: number; hIn: number }): void;
  /** True once the desk has a size and its first camera: a camera written before then is lost. */
  ready?(): boolean;
  /** Put the paper's top left at a client point at a zoom (a split pane handing its view to the desk). */
  placePaper?(at: { zoom: number; left: number; top: number }): void;
  /** AutoCAD's ZOOM Previous: back to the view before the last one, up to 10. False when there is none. */
  previous?(): boolean;
  /** AutoCAD's ZOOM Extents: everything drawn fills the view. False when there is nothing. */
  extents?(): boolean;
};

export const cameraApi: Slot<CameraApi> = createSlot("cameraApi");

// --- save state --------------------------------------------------------------
// §2.2 — the save state lives in the properties panel header, never in a toast.
// Its face and words are Survey's sync chip (SUITE-RULES "Menu text and save
// status", owner 2026-11-25; Survey src/utils/syncStatusViewModel.js).

/**
 * `unsaved`: an edit waits a moment for its write (saveSoon), as Survey's
 * `pending` does, so it reads "Saving..." too.
 * `failed`: the write did not reach the file; changes are kept and retried.
 * `conflict`: the file changed elsewhere; saving stopped until he chooses.
 * `readonly`: another tab holds this job (critique 5, findings 1 and 2).
 */
export type SaveState = "saved" | "saving" | "unsaved" | "failed" | "conflict" | "readonly";

export const saveState: Store<SaveState> = createStore<SaveState>("saved");

/** Survey's words where the meaning is the same: every change is in the .plt, so it is up to date. */
export const SAVE_WORD: Record<SaveState, string> = {
  saved: "Up to date",
  saving: "Saving...",
  unsaved: "Saving...",
  failed: "Not saved",
  conflict: "Not saved",
  readonly: "Read-only",
};

/** A job that is on this computer alone: no Project, signed out, or its Project is gone for this person. */
export const SAVED_HERE = "Saved on this device";

let hostedSaveWord: () => string | undefined = () => undefined;
let hostedSaveWhy: () => string | null = () => null;

/** `why`: what keeps a shared job on this computer alone, when that is known. */
export function setHostedSaveWord(source: () => string | undefined, why: () => string | null = () => null): void {
  hostedSaveWord = source;
  hostedSaveWhy = why;
}

/** True while a shared job's newest save isn't online: on its way, or held up. Green means it got there. */
export function notYetOnline(word: string): boolean {
  return word === "Syncing" || (word === SAVED_HERE && Boolean(hostedSaveWhy()));
}

/** The save dot's sentence for `SAVED_HERE`. */
export function savedHereWhy(): string {
  const why = hostedSaveWhy();
  return `Plot saves every change on this device only.${why ? ` ${why}` : ""}`;
}

/** A shared job's word once it is saved here. With no signal nothing goes up or comes in, so it says Offline, as Survey does. */
export function sharedSaveWord(synced: boolean, online = globalThis.navigator?.onLine): string | undefined {
  if (online === false) return "Offline";
  return synced ? "Synced" : "Syncing";
}

export function saveWord(value: SaveState, online = globalThis.navigator?.onLine): string {
  if (value === "saved" && keepsNothing()) return SAVE_WORD.failed;
  return (value === "saved" && hostedSaveWord()) || (value === "saved" && online === false ? "Offline" : SAVE_WORD[value]);
}

/**
 * The dot beside the word, Survey's colours: green up to date, amber saving
 * (or offline or read-only), red not saved.
 */
export function saveDotClass(value: SaveState, online = globalThis.navigator?.onLine): string {
  if (value === "saved" && keepsNothing()) return "is-failed";
  if (value === "saved" && online !== false) return "is-saved";
  return value === "failed" || value === "conflict" ? "is-failed" : "is-unsaved";
}

// --- status strip facts ------------------------------------------------------
// §2.7. Every one of these is a fact, not a message. The strip never toasts.

export type StatusFacts = {
  scaleLabel: string;
  snapOn: boolean;
  paperSize: string | null;
  sheetInSet: string | null;
  /** §6.5 — the one place the strip says something other than a fact. */
  warning: string | null;
  /** Several Devices under one click: which of them is picked ("2 of 9 here"). */
  pickNote?: string | null;
};

export const statusFacts: Store<StatusFacts> = createStore<StatusFacts>(
  { scaleLabel: "None", snapOn: true, paperSize: null, sheetInSet: null, warning: null },
  (a, b) =>
    a.scaleLabel === b.scaleLabel &&
    a.snapOn === b.snapOn &&
    a.paperSize === b.paperSize &&
    a.sheetInSet === b.sheetInSet &&
    a.warning === b.warning &&
    (a.pickNote ?? null) === (b.pickNote ?? null),
);

// --- undo and redo -----------------------------------------------------------
// §8 — the tool bar's two buttons read the one history `main.ts` builds with
// `createHistory`. W1 does not invent a second stack.

export type HistoryFacts = {
  canUndo(): boolean;
  canRedo(): boolean;
  undoLabel(): string | null;
  redoLabel(): string | null;
  /** Every step, for the History panel. */
  timeline(): HistoryEntry[];
  onChange(listener: () => void): () => void;
};

export const historyFacts: Slot<HistoryFacts> = createSlot<HistoryFacts>("historyFacts");

/** Undo or redo one step of the one history, for surfaces that own their keys (the terminal editor). */
export const historyStep: Slot<(direction: "undo" | "redo") => void> = createSlot("historyStep");

/** Work out again where the tool dock stands beside the bottom strip: a split's active pane can change with no size changing. */
export const placeBars: Slot<() => void> = createSlot("placeBars");

/** Line a split's panes up with the desk now, not on the next frame: a side panel's glide reads the chrome in between. */
export const placePanes: Slot<() => void> = createSlot("placePanes");

/** Copy or Delete on the pick, as the keys do: a row picked on a schedule page copies its Device or asks to delete it. True when it acted. */
export const pickVerb: Slot<(verb: "copy" | "delete") => boolean> = createSlot("pickVerb");

/** The open job as it is now, for a modal that outlives the app's repaints. */
export const currentDocument: Slot<() => PlotDocument | null> = createSlot("currentDocument");

// --- overlay scrollbars ------------------------------------------------------
// §7.2 — W2 owns the bars. Anything that moves the desk calls this so they flash.

export const showScrollbars: Slot<() => void> = createSlot("showScrollbars");

// --- repaint -------------------------------------------------------------------
// The command line swaps what the dock slot shows. The dock's buttons are bound
// at paint by `desk.ts`, so the swap asks `main.ts` for a full repaint.

export const repaintApp: Slot<() => void> = createSlot("repaintApp");

/** Search opened, closed or its tab switched: `main.ts` draws only the tool bar when nothing else changed. */
export const repaintDock: Slot<() => void> = createSlot("repaintDock");

/** How many times `main.ts` has painted the app: a caller can tell whether a step already painted. */
export const paintsSoFar: Slot<() => number> = createSlot("paintsSoFar");

/** Swap one slot's markup in place and keep the last paint in step (`main.ts`). False sends the caller to a repaint. */
export const fillSlot: Slot<(name: string, html: string) => boolean> = createSlot("fillSlot");

/** A typed Drawing Scale for the open plan Sheet with no floor plan (Camden gap 12); null clears it (`main.ts`). */
export const setPlainScale: Slot<(label: string | null) => void> = createSlot("setPlainScale");

/** A message in the app's toast from outside main.ts (the Map background dialog). */
export const showStatus: Slot<(message: string, kind?: "ok" | "error") => void> = createSlot("showStatus");

/** Cells typed on a printed schedule Page, as the grid types them: one undo step (`main.ts` commitGridCells). */
export const editTableCells: Slot<(kind: import("../document/schedule.ts").OpenScheduleKind, edits: readonly import("../sheet/schedule-grid-map.ts").GridEdit[]) => void> = createSlot("editTableCells");
