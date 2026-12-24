import { onThisPaper } from "../document/line-weight.ts";
/**
 * The chrome's own state: which left panel is open, which menu is showing,
 * which phone drawer is up, whether the command line is out and what he typed.
 *
 * None of it belongs in the document, and none of it belongs in `main.ts`.
 * It lives here at module scope, so it survives `main.ts` repainting `#app`,
 * and `applyChromeState` puts it back on the fresh DOM after every paint.
 */

/** One left panel at a time, chosen from the icon rail. Rayon's LeftSider. */
export type LeftPane = "sheets" | "search" | "layers" | "stencil" | "schedules" | "typicals" | "closets" | "links" | "notes" | "markups" | "history";

/** Kept for the phone drawer's tabs, which still say Layers / Notes / Schedules. */
export type RailTab = "layers" | "notes" | "schedules";

export type FlyoutName =
  | "file"
  | "g-select"
  | "g-draw"
  | "g-shapes"
  | "g-text"
  | "g-measure"
  | "g-insert"
  | "g-elements"
  | "g-modify"
  | "g-edit"
  | "g-sets"
  | "snap"
  | "zoom"
  | "bars"
  | "sheet-tab";

export type PhoneStop = "sheets" | "stencil" | "tools" | "layers" | "props" | "file";

export type ChromeState = {
  /** The open left panel, or null for none. Rayon opens with none. */
  leftPanel: LeftPane | null;
  /** The pane F7 brings back. */
  lastLeftPanel: LeftPane;
  /** Set once he opens or closes a panel himself, so the chrome stops choosing for him. */
  leftPanelChosen: boolean;
  /** The Sheet the Stencil last auto-opened for, so it opens once per new Sheet. */
  autoOpenedFor: string | null;
  flyout: FlyoutName | null;
  /** Which sheet tab the tab context menu belongs to. */
  tabMenuSheetId: string | null;
  phoneStop: PhoneStop | null;
  /** The command line in the dock slot: open, and what is typed into it. */
  commandLine: { open: boolean; query: string; active: number };
  /** Space with nothing typed runs this again. */
  lastCommand: string | null;
  /**
   * Loop (the default, as every tool in Survey) keeps the tool on after each Shape; Once puts it
   * down after one.
   */
  drawRepeat: DrawRepeat;
  /** Survey's two erasers: Full takes a whole Pen stroke, Partial cuts it where the drag passed. */
  eraseWhole: boolean;
  /** How wide the eraser is, in points of the Page, 1 to 100 (Survey). */
  erasePt: number;
};

export type DrawRepeat = "once" | "loop";

function initial(): ChromeState {
  return {
    leftPanel: null,
    lastLeftPanel: "stencil",
    leftPanelChosen: false,
    autoOpenedFor: null,
    flyout: null,
    tabMenuSheetId: null,
    phoneStop: null,
    commandLine: { open: false, query: "", active: 0 },
    lastCommand: null,
    drawRepeat: "loop",
    eraseWhole: false,
    erasePt: 20,
  };
}

const state: ChromeState = initial();

export function chromeState(): Readonly<ChromeState> {
  return state;
}

export function setChromeState(patch: Partial<ChromeState>): void {
  Object.assign(state, patch);
}

/** For tests, and for the one place a fresh Project should start clean. */
export function resetChromeState(): void {
  setChromeState(initial());
}
export function toggleDrawRepeat(): DrawRepeat {
  const next: DrawRepeat = state.drawRepeat === "once" ? "loop" : "once";
  setChromeState({ drawRepeat: next });
  return next;
}

/** Half the eraser's width, in inches of the Page. */
export function eraseRadiusIn(): number {
  return onThisPaper(state.erasePt / 2 / 72);
}

/** Survey keeps the eraser between 1 and 100 points wide. Words that are no number change nothing. */
export function setErasePt(words: string): number {
  const typed = Math.round(Number.parseFloat(words));
  if (Number.isFinite(typed)) setChromeState({ erasePt: Math.min(100, Math.max(1, typed)) });
  return state.erasePt;
}

/** Rayon: clicking the active rail icon closes the panel; another icon swaps it. */
export function toggleLeftPanel(pane: LeftPane): void {
  const open = state.leftPanel === pane ? null : pane;
  setChromeState({ leftPanel: open, lastLeftPanel: open ?? state.lastLeftPanel, leftPanelChosen: true });
}

export function openLeftPanel(pane: LeftPane): void {
  setChromeState({ leftPanel: pane, lastLeftPanel: pane, leftPanelChosen: true });
}

/**
 * Faces in the dock are fixed, as Rayon's are, so nothing is remembered per
 * family any more. Kept so older callers still compile.
 */
export function rememberToolFace(_tool: string): void {}

/** Closing one layer at a time is what `Esc` unwinds. */
export function closeTopChromeLayer(): boolean {
  if (state.commandLine.open) {
    setChromeState({ commandLine: { open: false, query: "", active: 0 } });
    return true;
  }
  if (state.flyout !== null || state.tabMenuSheetId !== null) {
    setChromeState({ flyout: null, tabMenuSheetId: null });
    return true;
  }
  if (state.phoneStop !== null) {
    setChromeState({ phoneStop: null });
    return true;
  }
  return false;
}
