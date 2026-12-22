import { applyChromeState } from "../shell/bind-chrome.ts";
import { openLeftPanel, setChromeState } from "../shell/chrome-state.ts";
import { sayAtField } from "../shell/field-guard.ts";
import { openRailWindow } from "../shell/rail-more.ts";

/**
 * A double-click on a title block cell Plot works out (walk of the test site,
 * 2026-11-10: the Sheet count, drawing number, size and scale "do nothing on
 * a double-click", though the menu says a double-click edits the title
 * block). None can be typed: each says in a tip where its value comes from,
 * and the place that sets it opens.
 */

/** `opened` is what the jump put on screen: the tip keeps clear of it (field-guard.ts). */
type Computed = { readonly words: (cell: HTMLElement) => string; readonly go: () => void; readonly opened: () => Element | null };

/** The zoom and Drawing Scale menu on the status strip (zoom-control.ts). */
function scaleMenu(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-zoom] .zoom-menu");
}

const sheetsPane = (): Element | null => document.querySelector("[data-sheets-list]")?.closest(".left-panel") ?? null;

const sheetsList = (): void => {
  openLeftPanel("sheets");
  applyChromeState();
};

const COMPUTED: Readonly<Record<string, Computed>> = {
  sheetInSet: { words: () => "Plot counts the Pages in the set: add or take out Pages in the Pages list", go: sheetsList, opened: sheetsPane },
  drawingNumber: { words: () => "Plot numbers a Page when you add it: see them all in the Pages list", go: sheetsList, opened: sheetsPane },
  drawingSize: {
    words: () => "The paper is set for the whole job: change it in Project settings",
    go: () => {
      openRailWindow("project");
      // After the window's own first focus (rail-more.ts), which lands on its first field.
      requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-pp-paper]")?.focus({ preventScroll: true })));
    },
    opened: () => document.querySelector('[data-rail-window-pop="project"]:not([hidden]) .rw-window'),
  },
  drawingScale: {
    words: () => {
      const menu = scaleMenu();
      if (menu?.querySelector("[data-plain-scale]")) return "No floor plan here: pick the scale it prints at in the zoom menu";
      const calibrate = menu?.querySelector<HTMLButtonElement>('[data-forward="[data-calibrate-start]"]');
      return calibrate && !calibrate.disabled ? "The floor plan's calibration sets the scale: calibrate it from the zoom menu" : "This Page has no drawing to scale";
    },
    go: () => {
      const menu = scaleMenu();
      const calibrate = menu?.querySelector<HTMLButtonElement>('[data-forward="[data-calibrate-start]"]');
      if (menu?.querySelector("[data-plain-scale]") || (calibrate && !calibrate.disabled)) {
        if (menu) menu.dataset.fromScaleCell = "";
        setChromeState({ flyout: "zoom" });
        applyChromeState();
      }
    },
    opened: () => {
      const menu = scaleMenu();
      return menu && !menu.hidden ? menu : null;
    },
  },
};

/** True for a cell Plot works out. */
export function isComputedCell(name: string | undefined): boolean {
  return name !== undefined && name in COMPUTED;
}

/** Say where the cell's value comes from, and open the place that sets it. */
export function explainComputedCell(cell: HTMLElement): boolean {
  const name = cell.dataset.field ?? "";
  const entry = COMPUTED[name];
  if (!entry) return false;
  const words = entry.words(cell);
  entry.go();
  // The Sheet may be drawn again meanwhile (a floor plan that finishes loading): the tip then goes to the new cell.
  const now = (): HTMLElement | null => (cell.isConnected ? cell : document.querySelector<HTMLElement>(`.title-strip.is-editing:not(.tb-float-strip) [data-field="${name}"]`));
  whenStill(now, (at) => sayAtField(at, words, entry.opened));
  return true;
}

/**
 * Run once the cell has stopped moving: a panel that opens beside the desk
 * moves the Sheet over, and a tip placed before that points at nothing.
 */
function whenStill(find: () => HTMLElement | null, run: (cell: HTMLElement) => void): void {
  let last = "";
  let same = 0;
  let left = 45;
  const look = (): void => {
    const cell = find();
    if (!cell) return;
    const box = cell.getBoundingClientRect();
    const now = `${box.left.toFixed(1)},${box.top.toFixed(1)}`;
    same = now === last ? same + 1 : 0;
    last = now;
    left -= 1;
    if (same >= 3 || left <= 0) run(cell);
    else requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

/** For Record is a stamp, on or off: the tip for a double-click that only entered the mode. */
export function forRecordWords(on: boolean): string {
  return on ? "Double-click again to take the For Record stamp off" : "Double-click again to stamp this Page For Record";
}
