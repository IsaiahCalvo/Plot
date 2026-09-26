/**
 * The chrome's own state: which rails are collapsed, which right-rail tab is
 * open, which split-button flyout is showing, which phone drawer is up.
 *
 * None of it belongs in the document, and none of it belongs in `main.ts`.
 * It lives here at module scope, so it survives `main.ts` repainting `#app`,
 * and `applyChromeState` puts it back on the fresh DOM after every paint.
 */

export type RailTab = "layers" | "notes" | "schedules";
export type FlyoutName = "file" | "line" | "shape" | "ink" | "text" | "underlay" | "modify" | "zoom" | "sheet-tab";
export type PhoneStop = "sheets" | "stencil" | "tools" | "layers" | "file";

export type ChromeState = {
  leftRailOpen: boolean;
  rightRailOpen: boolean;
  railTab: RailTab;
  /** The last-used member of each split-button family; the face shows it. §2.3. */
  lineFace: "line" | "wall" | "arrow" | "polyline" | "arc";
  shapeFace: "rectangle" | "circle" | "polygon" | "cloud";
  inkFace: "pen" | "freehand";
  textFace: "text" | "callout";
  flyout: FlyoutName | null;
  /** Which sheet tab the tab context menu belongs to. */
  tabMenuSheetId: string | null;
  phoneStop: PhoneStop | null;
};

const state: ChromeState = {
  leftRailOpen: true,
  rightRailOpen: true,
  railTab: "layers",
  lineFace: "line",
  shapeFace: "rectangle",
  inkFace: "pen",
  textFace: "text",
  flyout: null,
  tabMenuSheetId: null,
  phoneStop: null,
};

export function chromeState(): Readonly<ChromeState> {
  return state;
}

export function setChromeState(patch: Partial<ChromeState>): void {
  Object.assign(state, patch);
}

/** For tests, and for the one place a fresh Project should start clean. */
export function resetChromeState(): void {
  setChromeState({
    leftRailOpen: true,
    rightRailOpen: true,
    railTab: "layers",
    lineFace: "line",
    shapeFace: "rectangle",
    inkFace: "pen",
    textFace: "text",
    flyout: null,
    tabMenuSheetId: null,
    phoneStop: null,
  });
}

/**
 * Remembers the face of whichever family a tool belongs to, so arming Arrow
 * from the flyout leaves Arrow on the button. §2.3.
 */
export function rememberToolFace(tool: string): void {
  if (tool === "line" || tool === "wall" || tool === "arrow" || tool === "polyline" || tool === "arc") {
    setChromeState({ lineFace: tool });
  } else if (tool === "rectangle" || tool === "circle" || tool === "polygon" || tool === "cloud") {
    setChromeState({ shapeFace: tool });
  } else if (tool === "pen" || tool === "freehand") {
    setChromeState({ inkFace: tool });
  } else if (tool === "text" || tool === "callout") {
    setChromeState({ textFace: tool });
  }
}

/** Closing one layer at a time is what `Esc` unwinds. §11. */
export function closeTopChromeLayer(): boolean {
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
