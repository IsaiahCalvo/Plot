import { uncoverPanels } from "./table-cover.ts";
import { workAreaOf } from "./work-area.ts";
import { DEFAULT_SNAP_KINDS_OFF } from "../document/snap-curves.ts";
import { modalShown } from "./modal-trap.ts";
import { isHeadChoice } from "../document/line-ends.ts";
import { camera, cameraApi, fillSlot, historyFacts, placeBars, placePanes, repaintApp, repaintDock, selection, setArrowheads, setPlainScale, setSnap, statusFacts, type HeadChoice } from "./contracts.ts";
import { applyBreakpointClasses, isPhoneWindow, windowBreakpoint, type BreakpointName } from "./layout.ts";
import { fitRail } from "./rail-fit.ts";
import { propsBodyShown, propsFold, roomForBothPanels, shutPropsForRoom, toggleProps } from "./props-fold.ts";
import { BARS_SIZES, barsNow, barsSize, pageBarsInset, setBarsRoom, syncBarsButton, toggleBarsCompact, type BarsSize } from "./bottom-bars.ts";
import { glideRailFoot, installToolbarsCard, syncToolbarsCard } from "./rail-foot.ts";
import {
  chromeState,
  closeTopChromeLayer,
  openLeftPanel,
  setChromeState,
  toggleLeftPanel,
  type FlyoutName,
  type LeftPane,
  type PhoneStop,
} from "./chrome-state.ts";
import { applyZoomChoice, refreshZoomReadout } from "./zoom-control.ts";
import { refreshStatusStrip } from "./status-strip.ts";
import { placeFlyouts } from "./flyouts.ts";
import { watchLightMenu } from "./menu-away.ts";
import { openPaneList, phoneLayerPane } from "./left-panel.ts";
import { syncRailSeats } from "./pane-families.ts";
import { slidePaneTab } from "./pane-tab-slide.ts";
import { seatLeftPanels } from "./left-seat.ts";
import { focusDeskForKeys, landKeys } from "./tab-start.ts";
import { untilHeActs } from "./keep-keys.ts";
import { LIST_ROWS } from "./own-keys.ts";
import { armed } from "./armed.ts";
import { matchesShortcut, type ShortcutId } from "./keymap.ts";
import { bindTooltips, hideTooltip } from "./tooltip.ts";
import { bindFieldGuard } from "./field-guard.ts";
import { bindLeftPanelResize, HOLD_FITS_EVENT, syncLibraryRoom } from "./panel-resize.ts";
import { ghostOf, reducedMotion } from "./dialog-fade.ts";
import { motionMs } from "./motion-time.ts";
import { glideFrom, laidOutBox } from "./flip-glide.ts";
import { fitDockNow } from "./dock-fit.ts";
import { animateCommandLine, bindCommandLine, focusCommandLine, setCommandLineRepaint } from "./command-line.ts";
import { animateModeStrip } from "./mode-strip-motion.ts";
import { syncTitleBlockExpand } from "../sheet/title-block-expand.ts";
import { pickDevicesNow, placeAmpsNow, placePanelsNow, showTitleField } from "../sheet/print-ui.ts";
import { CARRY_MARKS } from "./drag-cursor.ts";
import { setToolSettings, toolSettings } from "../sheet/tool-settings-client.ts";
import { setPolarSnapStep, setPolarStep, toggleObjectTrack, togglePolarSnap, togglePolarTrack, toggleOrtho, toggleRelativePolar } from "./tracking-toggles.ts";

/**
 * Everything the chrome listens to, plus the one function that puts W1's own
 * state back on the DOM after `main.ts` repaints `#app`.
 *
 * One delegated listener per event type, installed once on the document, so a
 * repaint between press and click can never lose a click. Where a verb needs a
 * second address, the visible control carries `data-forward` and clicks the one
 * bound element.
 */
function bindChromeVerbs(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotChromeVerbs) {
    return;
  }
  marks.__plotChromeVerbs = true;
  document.addEventListener("click", onChromeClick);
  document.addEventListener("pointerdown", onDeskDismissDrawer, true);
  document.addEventListener("change", onChromeChange);
  document.addEventListener("contextmenu", onChromeContextMenu);
}

/** Tap the sheet above a phone drawer to put the drawer down. */
function onDeskDismissDrawer(event: PointerEvent): void {
  if (chromeState().phoneStop === null) {
    return;
  }
  const from = event.target instanceof Element ? event.target : null;
  if (!from?.closest("[data-desk]") || from.closest(".phone-drawer, .left-panel, .props-panel, .phone-bottom")) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  closePhoneDrawer();
}

/** The two arrowhead choosers in the properties panel. */
function onChromeChange(event: Event): void {
  const field = event.target;
  if (!(field instanceof HTMLSelectElement)) {
    return;
  }
  const end = field.dataset.arrowhead;
  const shapeId = field.dataset.arrowheadShape;
  if ((end !== "start" && end !== "end") || !shapeId) {
    return;
  }
  const scope = field.closest(".props-panel, .phone-drawer") ?? document;
  const other = scope.querySelector<HTMLSelectElement>(`[data-arrowhead="${end === "start" ? "end" : "start"}"]`);
  const pick = (value: string | undefined): HeadChoice => {
    const head: unknown = value;
    return isHeadChoice(head) ? head : "none";
  };
  const mine = pick(field.value);
  const theirs = pick(other?.value);
  setArrowheads.peek()?.(shapeId, end === "start" ? mine : theirs, end === "end" ? mine : theirs);
}

function toggleSnap(): void {
  const next = !statusFacts.get().snapOn;
  const snap = setSnap.peek();
  if (snap) {
    snap(next);
  } else {
    statusFacts.set({ ...statusFacts.get(), snapOn: next });
  }
  refreshStatusStrip();
}

function onChromeClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (!from) {
    return;
  }
  const hit = <T extends HTMLElement>(selector: string): T | null => from.closest<T>(selector);

  // The card names its next step the moment this one is done, so the second click of a double click would do that one too.
  if (hit(".pp-next-btn") && event.detail > 1) {
    event.preventDefault();
    return;
  }

  // The Next card's "Type the site address": opens the title block with that field ready to type in.
  const titleField = hit("[data-next-title-field]");
  if (titleField && !(titleField as HTMLButtonElement).disabled) {
    event.preventDefault();
    showTitleField.peek()?.(titleField.dataset.sheetId ?? "", titleField.dataset.nextTitleField ?? "");
    return;
  }

  // The Next card's "Pick a Typical for 10 doors": the Devices are picked, and the panel shows their Typical row.
  const nextGo = hit("[data-next-go]");
  if (nextGo && !(nextGo as HTMLButtonElement).disabled) {
    event.preventDefault();
    const id = nextGo.dataset.nextGo ?? "";
    document.querySelector<HTMLElement>(`[data-sheet-tabs] [data-open-sheet="${CSS.escape(id)}"], [data-open-sheet="${CSS.escape(id)}"]`)?.click();
    return;
  }

  const nextPick = hit("[data-next-pick]");
  if (nextPick && !(nextPick as HTMLButtonElement).disabled) {
    event.preventDefault();
    pickDevicesNow.peek()?.(nextPick.dataset.sheetId ?? "", (nextPick.dataset.nextPick ?? "").split(",").filter(Boolean), nextPick.dataset.nextRow === "zone" || nextPick.dataset.nextRow === "tap" ? nextPick.dataset.nextRow : undefined);
    return;
  }

  const placeAmps = hit("[data-next-place-amps]");
  if (placeAmps && !(placeAmps as HTMLButtonElement).disabled) {
    event.preventDefault();
    placeAmpsNow.peek()?.();
    return;
  }

  const placePanels = hit("[data-next-place-panels]");
  if (placePanels && !(placePanels as HTMLButtonElement).disabled) {
    event.preventDefault();
    placePanelsNow.peek()?.();
    return;
  }

  const forward = hit("[data-forward]");
  if (forward) {
    const target = forward.dataset.forward ? document.querySelector<HTMLElement>(forward.dataset.forward) : null;
    const inFileDrawer = Boolean(forward.closest('[data-phone-drawer="file"]'));
    setChromeState({ flyout: null, ...(inFileDrawer && target && !(target as HTMLButtonElement).disabled ? { phoneStop: null } : {}) });
    if (target && !(target as HTMLButtonElement).disabled) {
      event.preventDefault();
      // A click does not put the caret in a box: "Place Blocks" pressed the Blocks search and nothing showed (KAL-614).
      if (target.matches('input:not([type="file"]), textarea')) target.focus();
      else target.click();
    }
    applyChromeState();
    // The Next card names one step, so one press does it: when the first press only opened the step's panel,
    // the step's own control is pressed too ("Land 1 cable" took two presses with Closets shut, hard walk 2026-11-10).
    const verb = forward.closest(".pp-next") ? forward.dataset.forward?.split(", ")[1] : undefined;
    if (verb && target?.matches("[data-left-panel]")) {
      const second = document.querySelector<HTMLElement>(verb);
      if (second && !(second as HTMLButtonElement).disabled && !second.matches("input")) second.click();
      else if (second?.matches("input")) requestAnimationFrame(() => document.querySelector<HTMLElement>(verb)?.focus());
    }
    return;
  }

  if (hit("[data-left-close]")) {
    closeLeftPane();
    return;
  }

  // A tab in a shared panel's head goes to its panel and never shuts it (pane-families.ts).
  const paneTab = hit("[data-pane-tab]");
  if (paneTab) {
    const to = paneTab.dataset.leftPanel as LeftPane;
    slidePaneTab(() => {
      // The Blocks panel is on its other tab, or he asked for that one: set it before the panel shows, so it opens at its own width.
      if (to === "stencil") document.querySelector<HTMLElement>(`[data-stencil-tab="${paneTab.dataset.paneTab === "libraries" ? "libraries" : "blocks"}"]`)?.click();
      openLeftPanel(to);
      applyChromeState();
    });
    // The tab he pressed went with its panel: the keys go to the same tab in the one that came, or to the Blocks panel's search, as its own tabs do.
    const search = paneTab.dataset.paneTab === "libraries" ? "[data-library-search]" : "[data-stencil-search]";
    const fine = !window.matchMedia?.("(pointer: coarse)").matches;
    document.querySelector<HTMLElement>(to === "stencil" && fine ? search : `[data-left-pane="${to}"] :is([data-pane-tab][aria-pressed="true"], [data-stencil-tab][aria-selected="true"])`)?.focus({ preventScroll: true });
    return;
  }

  const pane = hit("[data-left-panel]");
  if (pane) {
    toggleLeftPanel(pane.dataset.leftPanel as LeftPane);
    applyChromeState();
    return;
  }

  const phonePane = hit("[data-phone-pane]");
  if (phonePane) {
    const id = phonePane.dataset.phonePane;
    if (id === "props") {
      setChromeState({ phoneStop: "props" });
    } else {
      setChromeState({ phoneStop: "layers", leftPanel: id as LeftPane });
    }
    applyChromeState();
    return;
  }

  const flyout = hit("[data-flyout]");
  if (flyout) {
    event.stopPropagation();
    hideTooltip();
    const name = flyout.dataset.flyout as FlyoutName | undefined;
    setChromeState({ flyout: chromeState().flyout === name ? null : (name ?? null), tabMenuSheetId: null });
    applyChromeState();
    // Opened with keys: they go on from the card's first switch. The menus do this themselves.
    if (name === "bars" && (event as MouseEvent).detail === 0) document.querySelector<HTMLElement>("[data-toolbars-card]:not([hidden]) button:not([hidden])")?.focus({ preventScroll: true });
    if (name === "g-sets" && (event as MouseEvent).detail === 0) document.querySelector<HTMLElement>(".dock-sets:not([hidden]) :is(button, select, input):not(:disabled)")?.focus({ preventScroll: true });
    return;
  }

  const stop = hit("[data-phone-stop]");
  if (stop) {
    openPhoneStop(stop.dataset.phoneStop as PhoneStop | undefined);
    return;
  }

  const zoomStep = hit("[data-zoom-step]");
  if (zoomStep) {
    cameraApi.peek()?.step(zoomStep.dataset.zoomStep === "1" ? 1 : -1);
    refreshZoomReadout();
    return;
  }

  const zoomChoice = hit("[data-zoom-choice]");
  if (zoomChoice) {
    setChromeState({ flyout: null, phoneStop: null });
    applyChromeState();
    applyZoomChoice(zoomChoice.dataset.zoomChoice ?? "");
    refreshZoomReadout();
    return;
  }

  const plainScale = hit("[data-plain-scale]");
  if (plainScale) {
    setChromeState({ flyout: null, phoneStop: null });
    applyChromeState();
    setPlainScale.peek()?.(plainScale.dataset.plainScale || null);
    return;
  }

  const history = hit("[data-history]");
  if (history) {
    if (historyFacts.peek()) {
      const redo = history.dataset.history === "redo";
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, shiftKey: redo, bubbles: true }));
    }
    return;
  }

  if (hit("[data-snap-toggle]")) {
    toggleSnap();
    return;
  }

  if (hit("[data-object-track-toggle]")) {
    toggleObjectTrack();
    return;
  }

  if (hit("[data-polar-track-toggle]")) {
    togglePolarTrack();
    return;
  }

  if (hit("[data-ortho-toggle]")) {
    toggleOrtho();
    return;
  }

  if (hit("[data-polar-relative-toggle]")) {
    toggleRelativePolar();
    return;
  }

  if (hit("[data-polar-snap-toggle]")) {
    togglePolarSnap();
    return;
  }

  const snapStep = hit("[data-polar-snap-step]");
  if (snapStep) {
    setPolarSnapStep(Number(snapStep.dataset.polarSnapStep));
    return;
  }

  const step = hit("[data-polar-step]");
  if (step) {
    setPolarStep(Number(step.dataset.polarStep));
    return;
  }

  // Each snap mark is his setting too, kept the same way (snap-curves.ts reads it).
  const snapKind = hit("[data-snap-kind]");
  if (snapKind) {
    const kind = snapKind.dataset.snapKind ?? "";
    const settings = toolSettings();
    const off = new Set(settings.snapKindsOff ?? DEFAULT_SNAP_KINDS_OFF);
    if (off.has(kind)) off.delete(kind);
    else off.add(kind);
    setToolSettings({ ...settings, snapKindsOff: [...off] });
    return;
  }

  // Lock to 45° is his setting, kept with his tool paint (main.ts applies it).
  if (hit("[data-polar-toggle]")) {
    const settings = toolSettings();
    setToolSettings({ ...settings, polarLock: !settings.polarLock });
    return;
  }

  if (hit("[data-toast-close]")) {
    const toast = hit<HTMLElement>(".toast");
    const stack = toast?.parentElement;
    toast?.remove();
    if (stack?.classList.contains("toast-stack") && stack.childElementCount === 0) {
      stack.remove();
    }
    return;
  }

  if (hit("[data-focus-stencil]")) {
    openLeftPanel("stencil");
    setChromeState({ flyout: null });
    applyChromeState();
    document.querySelector<HTMLInputElement>("[data-stencil-search]")?.focus();
    return;
  }

  if (hit("[data-face]")) {
    setChromeState({ flyout: null });
    applyChromeState();
  }

  // On a phone the tools are a drawer standing on the desk. Once he has a tool
  // in his hand the desk is where he needs to be, so the drawer gets out of the
  // way. `desk.ts` arms the tool from its own listener on the button.
  if ((hit("[data-desk-tool]") || hit("[data-toolset-use]")) && chromeState().phoneStop !== null) {
    closePhoneDrawer();
  }

  // Picking a Sheet is the drawer's whole job: it closes on the choice, as iOS
  // Files and Bluebeam's page picker do (critique 3, finding 4).
  if (hit("[data-open-sheet]") && chromeState().phoneStop !== null) {
    closePhoneDrawer();
  }
}

/** Shut the left pane and give the keyboard to its rail icon, so a second Tab or Enter finds it. */
function closeLeftPane(): void {
  const open = chromeState().leftPanel;
  setChromeState({ leftPanel: null, leftPanelChosen: true });
  applyChromeState();
  if (open) document.querySelector<HTMLElement>(`[data-left-panel="${open}"]`)?.focus({ preventScroll: true });
}

/**
 * Esc with the keyboard in the left pane: the pane's own inner page closes
 * first (an open Typical goes back to the list), then the pane, one layer a
 * press like the rest of Esc. A text field keeps Esc for itself, and a menu or the
 * command line over the pane closes before it (closeTopChromeLayer).
 */
function escapeLeftPane(): boolean {
  const state = chromeState();
  if (state.commandLine.open || state.flyout !== null || state.tabMenuSheetId !== null || state.leftPanel === null) return false;
  // A tile or a closet tag rides the pointer: Esc stops that first, wherever the keys are. With them
  // still on the tile he had clicked, Esc (and the right-click, which sends it) shut the Stencil and
  // left the tile riding (seen on a slow machine, where the keys reach the plan later).
  if (armed.placing() || armed.closetTag()) return false;
  // A Block dragged off this panel: Esc puts it back, and the panel stays (suite drag rule 7).
  if (document.querySelector(CARRY_MARKS)) return false;
  const active = document.activeElement;
  const host = active?.closest("[data-left-panel-host]");
  if (!host || isPhoneWindow()) return false;
  if (active instanceof HTMLTextAreaElement || active instanceof HTMLSelectElement || (active instanceof HTMLElement && active.isContentEditable)) return false;
  // A menu or card opened from a row closes on its own Esc first.
  const over = [...document.querySelectorAll<HTMLElement>('[role="menu"], [role="dialog"], .popover')].some((el) => !el.hidden && el.getClientRects().length > 0 && !host.contains(el));
  if (over) return false;
  if (active instanceof HTMLInputElement && !["button", "checkbox", "radio", "range", "file"].includes(active.type)) return false;
  const back = host.querySelector<HTMLElement>(`[data-left-pane="${state.leftPanel}"] [data-pane-back]`);
  if (back) {
    back.click();
    return true;
  }
  closeLeftPane();
  return true;
}

/**
 * Hand the desk back. A Block off the Stencil or a Marker is placed by pressing
 * the paper, so the drawer he took it from has to stand down first -- on a phone
 * it covers the paper. `main.ts` calls this when something goes on the pointer.
 */
export function closePhoneDrawer(): void {
  if (chromeState().phoneStop === null && chromeState().flyout === null) {
    return;
  }
  setChromeState({ phoneStop: null, flyout: null });
  applyChromeState();
}

/**
 * Under 1280 the left panel stands over the canvas, so a Schedule card opened
 * from it would be squeezed into what is left. The card takes the canvas and
 * the panel steps down; the rail icon brings the list back.
 */
export function closeOverlaidLeftPanel(): void {
  const breakpoint = windowBreakpoint();
  if ((breakpoint !== "medium" && breakpoint !== "narrow") || chromeState().leftPanel === null) {
    return;
  }
  setChromeState({ leftPanel: null, leftPanelChosen: true });
  applyChromeState();
}

/** Both side panels are open and leave the page a strip (props-fold.ts `PAGE_ROOM_MIN`). */
function panelsCrowdThePage(): boolean {
  if (typeof window === "undefined" || windowBreakpoint() === "phone") return false;
  if (chromeState().leftPanel === null || !propsFold.get().open) return false;
  const px = (name: string): number => Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
  return !roomForBothPanels(window.innerWidth, px("--w-left-rail"), px("--w-right-rail"), 2 * px("--w-rail-strip"));
}

function openPhoneStop(stop: PhoneStop | undefined): void {
  if (!stop) {
    return;
  }
  const current = chromeState().phoneStop;
  const same = current === stop || (stop === "layers" && current === "props");
  if (same) {
    setChromeState({ phoneStop: null });
  } else if (stop === "sheets" || stop === "stencil") {
    setChromeState({ phoneStop: stop, leftPanel: stop });
  } else if (stop === "layers") {
    const pane = chromeState().leftPanel;
    const picked = (selection.get()?.kind ?? "none") !== "none";
    if (picked) {
      setChromeState({ phoneStop: "props" });
    } else {
      setChromeState({ phoneStop: "layers", leftPanel: phoneLayerPane(pane) });
    }
  } else {
    setChromeState({ phoneStop: stop });
  }
  // A drawer from the bottom bar opened under the Device card, so Tools
  // seemed to do nothing (round 7 review): the card makes way for it.
  if (chromeState().phoneStop) window.dispatchEvent(new CustomEvent("plot:phone-drawer"));
  applyChromeState();
}

function onChromeContextMenu(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  const tab = from?.closest<HTMLElement>("[data-sheet-tab]");
  if (!tab) {
    return;
  }
  event.preventDefault();
  const id = tab.dataset.sheetTab ?? null;
  setChromeState({ tabMenuSheetId: id, flyout: null });
  // The menu is rendered for the open Sheet, and Duplicate and Floor act on it.
  // So right-clicking another tab opens that Sheet first, then its menu.
  if (id !== null && tab.getAttribute("aria-current") !== "true") {
    tab.click();
  }
  applyChromeState();
}

/** The rows of a left panel list: Sheets, table cards, Typicals, revisions. */
const PANEL_ROWS = LIST_ROWS;

/**
 * On a Layer's eye, lock, print or More button, Up and Down go to the same button on the next Layer, as in
 * AutoCAD's Layer list: the keys sat on Lock Cameras and the arrows did nothing (round four, fault 83).
 */
function walkLayerColumn(event: KeyboardEvent): boolean {
  const toggle = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>("[data-left-panel-host] .layer-row .layer-toggle") : null;
  const row = toggle?.closest<HTMLElement>(".layer-row");
  const list = row?.parentElement;
  if (!toggle || !row || !list) return false;
  const column = [...toggle.attributes].find((attr) => attr.name.startsWith("data-layer-"))?.name;
  const rows = [...list.querySelectorAll<HTMLElement>(":scope > .layer-row")].filter((el) => el.getClientRects().length > 0);
  const next = rows[rows.indexOf(row) + (event.key === "ArrowDown" ? 1 : -1)];
  event.preventDefault();
  event.stopPropagation();
  (column ? next?.querySelector<HTMLElement>(`[${column}]`) : null)?.focus();
  return true;
}

/**
 * Up and Down step through the rows of a left panel list, as they do in a file list. The keys sat on
 * a row and the arrows did nothing, so a list of forty Typicals took forty Tabs (keys-only walk, fault 45).
 */
function walkPanelRows(event: KeyboardEvent): boolean {
  if ((event.key !== "ArrowDown" && event.key !== "ArrowUp") || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  if (walkLayerColumn(event)) return true;
  const row = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>(PANEL_ROWS) : null;
  const pane = row?.closest<HTMLElement>("[data-left-panel-host] [data-left-pane]");
  if (!row || !pane) return false;
  const rows = [...pane.querySelectorAll<HTMLElement>(PANEL_ROWS)].filter((el) => el.getClientRects().length > 0);
  const next = rows[rows.indexOf(row) + (event.key === "ArrowDown" ? 1 : -1)];
  event.preventDefault();
  event.stopPropagation();
  next?.focus();
  return true;
}

/**
 * A panel shut by its key while it held the keys: they go to the desk. They fell to nothing, so the
 * next arrow, Delete or Esc did nothing at all until a click (keys-only walk, fault 50).
 */
function keysBackToDesk(): void {
  requestAnimationFrame(() => {
    const active = document.activeElement;
    // The panel may still be sliding shut, with the field he was in drawn for a few frames more.
    const lost = !active || active === document.body || (chromeState().leftPanel === null && active.closest("[data-left-panel-host]") !== null) || (active instanceof HTMLElement && active.getClientRects().length === 0);
    if (lost) focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)"));
  });
}

function landKeysInPane(pane: LeftPane, tries: number, held = 0, token = untilHeActs()): void {
  requestAnimationFrame(() => {
    // His next key or press ends the watch: Esc in the field it landed on must be able to leave it.
    if (!token.on || chromeState().leftPanel !== pane) return;
    const host = document.querySelector<HTMLElement>(`[data-left-panel-host] [data-left-pane="${pane}"]`);
    const active = document.activeElement;
    // The keys are in the panel: watch a few frames more, for a paint that hands them back to the desk.
    if (host && active && host.contains(active)) {
      if (held < 4 && tries > 0) landKeysInPane(pane, tries - 1, held + 1, token);
      return;
    }
    // He moved the keys somewhere else himself: leave them there.
    const elsewhere = active instanceof HTMLElement && active !== document.body && !active.matches("[data-desk]") && !active.closest("[data-left-panel-host]") && active.getClientRects().length > 0;
    if (elsewhere) return;
    const first = [...(host?.querySelectorAll<HTMLElement>("input, select, textarea, button, summary, [tabindex]") ?? [])].find(
      (el) => !(el as HTMLButtonElement).disabled && el.tabIndex >= 0 && el.getClientRects().length > 0 && !el.matches(".pane-close, [data-pane-close], [data-pane-tab], .panel-resize"),
    );
    // A panel builds its list a few frames after it opens, later on a slow machine.
    if (first) landKeys(first);
    if (tries > 0) landKeysInPane(pane, tries - 1, 0, token);
  });
}

const PANEL_KEYS: readonly (readonly [ShortcutId, LeftPane])[] = [
  ["panel-layers", "layers"],
  // Alt+1 to Alt+9 open the left panels in the icon column's order (left-panel.ts). Search text has Ctrl+F.
  ["pane-1", "sheets"],
  ["pane-2", "layers"],
  ["pane-3", "stencil"],
  ["pane-4", "schedules"],
  ["pane-5", "typicals"],
  ["pane-6", "closets"],
  ["pane-7", "links"],
  ["pane-8", "notes"],
  ["pane-9", "markups"],
];

/** F7, F9–F11, `/` and Esc. The chrome's keys, and nothing `main.ts` owns. */
function bindKeys(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotChromeKeys) {
    return;
  }
  marks.__plotChromeKeys = true;
  window.addEventListener(
    "keydown",
    (event) => {
      const inField = event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]") !== null;
      if (walkPanelRows(event)) return;
      // With a window open, no panel or snap key reaches the page behind it. Esc still steps back.
      if (event.key !== "Escape" && modalShown()) return;
      if (matchesShortcut(event, "left-panel")) {
        event.preventDefault();
        const state = chromeState();
        setChromeState({ leftPanel: state.leftPanel && !uncoverPanels() ? null : (state.leftPanel ?? state.lastLeftPanel), leftPanelChosen: true });
        if (chromeState().leftPanel) uncoverPanels();
        applyChromeState();
        return;
      }
      // AutoCAD's F3: object snap on and off.
      if (matchesShortcut(event, "snap")) {
        event.preventDefault();
        toggleSnap();
        return;
      }
      // AutoCAD's F11 and F10: snap tracking and polar tracking (F11 is no longer the browser's full screen here).
      if (matchesShortcut(event, "object-track")) {
        event.preventDefault();
        toggleObjectTrack();
        return;
      }
      if (matchesShortcut(event, "polar-track")) {
        event.preventDefault();
        togglePolarTrack();
        return;
      }
      // AutoCAD's F8: Ortho.
      if (matchesShortcut(event, "ortho")) {
        event.preventDefault();
        toggleOrtho();
        return;
      }
      // Alt+0 folds the left panel, as Rayon's does; Alt+1 again opens the last one.
      if (matchesShortcut(event, "pane-fold")) {
        event.preventDefault();
        setChromeState({ leftPanel: null, leftPanelChosen: true });
        applyChromeState();
        keysBackToDesk();
        return;
      }
      // Alt+Enter, Windows' key for Properties: the keys go to the card of what is picked, on its first
      // field. No key reached it: Tab from a picked Device went through the Notes on the page, which
      // changed the pick, and the card of the Device was gone before the keys got there (fault 54).
      if (matchesShortcut(event, "card")) {
        const card = document.querySelector<HTMLElement>(".props-panel [data-selection-section]");
        const stops = [...(card?.querySelectorAll<HTMLElement>("input, select, textarea, button, summary, [tabindex]") ?? [])].filter(
          (el) => !(el as HTMLButtonElement).disabled && el.tabIndex >= 0 && el.getClientRects().length > 0,
        );
        const first = stops.find((el) => el.matches("input:not([type=checkbox]):not([type=radio]), select, textarea")) ?? stops[0];
        if (first) {
          event.preventDefault();
          event.stopPropagation();
          first.focus({ preventScroll: true });
          if (first instanceof HTMLInputElement && typeof first.selectionStart === "number") first.select();
        }
        return;
      }
      const pane = PANEL_KEYS.find(([id]) => matchesShortcut(event, id))?.[1];
      if (pane) {
        event.preventDefault();
        toggleLeftPanel(pane);
        applyChromeState();
        // A panel opened with its key takes the keys, on its first control past Close, as a side bar
        // opened by key does in VS Code and Visio's task panes. They stayed on the plan, a dozen Tabs
        // away, so the key showed the panel but could not use it (keys-only walk, fault 44).
        if (chromeState().leftPanel === pane) landKeysInPane(pane, 60);
        else keysBackToDesk();
        return;
      }
      if (matchesShortcut(event, "panel-stencil") && !inField) {
        event.preventDefault();
        openLeftPanel("stencil");
        applyChromeState();
        document.querySelector<HTMLInputElement>("[data-stencil-search]")?.focus();
        return;
      }
      // Esc in a Schedule cell hands the keyboard back to the plan first; the
      // grid's own sink does that (schedule-grid-keys.ts). A second Esc closes.
      if (event.key === "Escape" && document.activeElement?.classList.contains("sc-grid-sink")) {
        return;
      }
      if (event.key === "Escape" && escapeLeftPane()) {
        event.stopPropagation();
        return;
      }
      if (event.key === "Escape") {
        const wasLine = chromeState().commandLine.open;
        const menu = document.activeElement?.closest(".flyout:not([hidden])");
        const opener = menu?.parentElement?.querySelector<HTMLElement>(":scope > [data-flyout]");
        if (closeTopChromeLayer()) {
          event.stopPropagation();
          if (wasLine) {
            repaintDockSlot();
          } else {
            applyChromeState();
            // Esc in a menu: back to the button that opened it, as a menu button does.
            if (opener?.isConnected) opener.focus({ preventScroll: true });
          }
        }
      }
    },
    true,
  );
  watchLightMenu({
    isOpen: () => chromeState().flyout !== null || chromeState().tabMenuSheetId !== null,
    holds: (target) => Boolean(target.closest(chromeState().flyout === null ? ".tab-menu, [data-sheet-tab]" : "[data-flyout], .flyout")),
    close: () => {
      setChromeState({ flyout: null, tabMenuSheetId: null });
      applyChromeState();
    },
  });
  window.addEventListener("click", (event) => {
    const node = event.target instanceof Element ? event.target : null;
    if (chromeState().flyout === null && chromeState().tabMenuSheetId === null) {
      return;
    }
    if (node?.closest("[data-flyout], .flyout, .tab-menu, [data-sheet-tab]")) {
      return;
    }
    setChromeState({ flyout: null, tabMenuSheetId: null });
    applyChromeState();
  });
}

/**
 * The desk owns the camera and publishes every move on `camera`. The readout
 * follows it from here, so a fit, a wheel zoom or a scroll shows the truth
 * without the desk knowing this chrome exists.
 */
function followCamera(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotChromeCamera) {
    return;
  }
  marks.__plotChromeCamera = true;
  camera.onChange(() => {
    refreshZoomReadout();
  });
  // The pointer readout changes on every move; the strip follows once a frame.
  let queued = false;
  statusFacts.onChange(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      refreshStatusStrip();
    });
  });
}

export function bindAppFrame(root: ParentNode = document): void {
  bindFieldGuard();
  bindChromeVerbs();
  bindKeys();
  bindTooltips();
  bindLeftPanelResize();
  bindCommandLine();
  setCommandLineRepaint(() => repaintDockSlot());
  followCamera();
  applyChromeState(root);
}

/**
 * Opening or closing the command line swaps what the dock slot shows. `desk.ts`
 * binds the dock's buttons at paint, so a patch that swaps the dock's slot binds
 * the desk again (main.ts, the "dock" slot binder): fresh buttons never go
 * without listeners.
 */
function repaintDockSlot(): void {
  const repaint = repaintDock.peek() ?? repaintApp.peek();
  if (repaint) {
    repaint();
  } else {
    applyChromeState();
  }
}

/**
 * `main.ts` repaints all of `#app`, so the fresh DOM knows nothing about which
 * panel is open or which menu is showing. This puts it back, and it is the only
 * place that writes those classes.
 */
export function applyChromeState(root: ParentNode = document): void {
  const frame = root.querySelector<HTMLElement>("[data-app-frame]");
  if (!frame) {
    return;
  }
  const breakpoint = applyBreakpointClasses(frame, windowBreakpoint());
  if (breakpoint !== "phone" && chromeState().phoneStop !== null) {
    setChromeState({ phoneStop: null });
  }
  const state = chromeState();

  const phone = breakpoint === "phone";
  const leftShown = phone ? state.phoneStop === "sheets" || state.phoneStop === "stencil" || state.phoneStop === "layers" : state.leftPanel !== null;
  // The left panel is about to open or shut: where the dock stands now, for its slide (holdBarsForPanelSlide).
  const turning = !phone && frame.classList.contains("is-left-open") !== leftShown;
  if (turning) noteDockShown(frame);
  const footGlide = turning ? glideRailFoot(frame) : null;
  // The panel he just opened stays; Properties makes room, once this paint is done.
  if (panelsCrowdThePage()) queueMicrotask(() => panelsCrowdThePage() && shutPropsForRoom());
  frame.classList.toggle("is-left-open", leftShown);
  frame.dataset.openPane = state.leftPanel ?? "";
  frame.dataset.phoneOpen = state.phoneStop ?? "";
  frame.dataset.slot = state.commandLine.open ? "command-line" : "";

  const host = frame.querySelector<HTMLElement>("[data-left-panel-host]");
  if (host) {
    host.hidden = !leftShown;
  }
  // Before the foot glides to its new place: the Libraries tab is wider than the other panels.
  if (leftShown && !phone) syncLibraryRoom(state.leftPanel === "stencil", turning);
  footGlide?.();
  frame.querySelectorAll<HTMLElement>("[data-left-pane]").forEach((pane) => {
    pane.hidden = pane.dataset.leftPane !== state.leftPanel;
  });
  syncRailSeats(frame);
  frame.querySelectorAll<HTMLElement>("[data-left-panel]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.leftPanel === state.leftPanel));
  });
  frame.querySelectorAll<HTMLElement>("[data-phone-pane]").forEach((tab) => {
    const id = tab.dataset.phonePane;
    const on = id === "props" ? state.phoneStop === "props" : state.phoneStop === "layers" && state.leftPanel === id;
    tab.setAttribute("aria-selected", String(on));
  });
  frame.querySelectorAll<HTMLElement>("[data-phone-stop]").forEach((button) => {
    const stop = button.dataset.phoneStop;
    const on = stop === state.phoneStop || (stop === "layers" && state.phoneStop === "props");
    if (button.closest(".phone-bottom")) button.setAttribute("aria-expanded", String(on));
  });

  // A menu shut while one of its rows held the keys (he chose Zoom extents, Fit width, Minimap...) drops them on the
  // page body: arrows, Esc and Delete did nothing until a click (round four, fault 81). They go to the desk the
  // row acted on; Esc gives them back to the menu's own button below.
  let shutOnKeys = false;
  frame.querySelectorAll<HTMLElement>("[data-flyout]").forEach((button) => {
    const name = button.dataset.flyout;
    const open = name !== undefined && name === state.flyout;
    button.setAttribute("aria-expanded", String(open));
    const popover = button.parentElement?.querySelector<HTMLElement>(":scope > .flyout");
    if (popover) {
      if (!open && !popover.hidden && popover.contains(document.activeElement)) shutOnKeys = true;
      popover.hidden = !open;
    }
  });
  if (shutOnKeys && !frame.querySelector(".flyout:not([hidden]) :focus")) focusDeskForKeys(frame.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)"));
  const tabMenu = frame.querySelector<HTMLElement>("[data-tab-menu]");
  if (tabMenu) {
    tabMenu.hidden = tabMenu.dataset.tabMenu !== state.tabMenuSheetId;
  }
  // A menu shown or hidden here is placed against its button, or let go.
  placeFlyouts(frame);

  mirrorForwardedDisabled(frame);
  slideComing = turning && !reducedMotion();
  publishDeskInset(frame, breakpoint, leftShown);
  slideComing = false;
  refreshZoomReadout(frame);
  refreshStatusStrip(frame);
  animateCommandLine(frame);
  animateModeStrip(frame);
  syncTitleBlockExpand();
  if (state.commandLine.open) {
    focusCommandLine(frame);
  }
  seatLeftPanels();
  // A pane opened in place was left empty by the last paint: its list is built
  // now, in this task, so its rows are in before the frame is drawn (left-panel.ts).
  const list = buildingPane ? null : openPaneList(frame);
  if (list) {
    buildingPane = true;
    try {
      if (!fillSlot.peek()?.(list[0], list[1])) repaintApp.peek()?.();
    } finally {
      buildingPane = false;
    }
  }
}

let buildingPane = false;

/** The left panel's slide starts as this task ends and fits the dock itself (holdBarsForPanelSlide): fitting it here too was a tenth of a second on a slow laptop. */
let slideComing = false;

/**
 * How much of the canvas a floating surface stands on, so Fit sheet puts the
 * paper where he can see it: above the dock on the desk, beside an overlaid
 * left panel under 1280, above an open drawer on the phone.
 */
function publishDeskInset(frame: HTMLElement, breakpoint: BreakpointName, leftShown: boolean): void {
  // Critique 4, finding 12: under 1280 the left panel stands over the Sheet
  // and no longer shrinks Fit. The properties panel is docked: its column
  // (strip and panel, props-fold.ts) is already left out of the canvas.
  const left = 0;
  const right = 0;
  syncPropsFold(frame);
  syncBarsSize(frame);
  void leftShown;
  sayDeskInset(frame, breakpoint, left, right);
}

/** Said again when a split opens or shuts: it changes the room the page keeps, in a window whose bars stay as they are. */
function sayDeskInset(frame: HTMLElement, breakpoint: string | undefined, left = 0, right = 0): void {
  // The tool bar and the strip beside it stand this tall above the bottom (bottom-bars.ts).
  const bottom = breakpoint === "phone" ? phoneDrawerHeight(frame) : pageBarsInset(window.innerWidth, document.documentElement.classList.contains("has-split"));
  // The strip under the Sheet tabs (Viewport, Title block) ends 26 px lower than Fit sheet's top margin.
  const down = breakpoint === "phone" ? 0 : 26;
  const reading = `${left},${right},${bottom},0,${down}`;
  // Written only on a change: the frame is above every Device, and a custom
  // property written on it restyles all of them (critique 5, finding 3).
  if (frame.style.getPropertyValue("--desk-inset-left") !== `${left}px`) frame.style.setProperty("--desk-inset-left", `${left}px`);
  if (frame.style.getPropertyValue("--desk-inset-bottom") !== `${bottom}px`) frame.style.setProperty("--desk-inset-bottom", `${bottom}px`);
  // Once per paint (a fresh frame has no reading yet) and whenever it changes:
  // the desk's camera re-fits on it when it is at Fit sheet, which is also how
  // a mode that zoomed in (Title block) lands back on the whole Sheet.
  if (frame.dataset.deskInset === reading) {
    return;
  }
  frame.dataset.deskInset = reading;
  frame.dispatchEvent(new CustomEvent("plot:desk-inset", { detail: { left, right, bottom, down }, bubbles: true }));
}

/**
 * The right panel is docked beside its strip and opens or shuts only when he says (props-fold.ts):
 * the frame's class sets its column, and the canvas re-fits to the room that is left, once.
 */
function syncPropsFold(frame: HTMLElement | null = typeof document === "undefined" ? null : document.querySelector<HTMLElement>("[data-app-frame]")): void {
  if (!frame) return;
  const fold = propsFold.get();
  const phone = frame.classList.contains("is-phone");
  const shown = phone || propsBodyShown(fold);
  const opening = shown && frame.classList.contains("is-props-shut");
  frame.classList.toggle("is-props-shut", !shown);
  // The schedule band sits outside the frame and ends at the same column (panels.css).
  document.documentElement.classList.toggle("plot-props-shut", !shown);
  if (opening && !phone) slideOpen(frame);
  // Opened, the rail fits itself again: rows that do not fit move into More.
  if (opening && typeof window !== "undefined") window.requestAnimationFrame(() => fitRail());
  frame.querySelectorAll<HTMLElement>("[data-props-toggle]").forEach((button) => {
    const words = shown ? "Hide properties" : "Show properties";
    button.setAttribute("aria-pressed", String(shown));
    button.setAttribute("aria-label", words);
    button.dataset.tip = words;
  });
  placeHeadActions(frame, phone);
}

/** The panel slides out from under the strip as it opens, Survey's surveyRailExpand: 200 ms, transforms only. */
function slideOpen(frame: HTMLElement): void {
  frame.classList.add("is-props-opening");
  window.setTimeout(() => frame.classList.remove("is-props-opening"), 220);
}

/**
 * Share, with Issue in it, sits at the right end of the tab strip on a desk, and your picture at the foot of the left
 * rail. The phone has neither, so its panel drawer carries them, as it always has: they move between the two.
 */
function placeHeadActions(frame: HTMLElement, phone: boolean): void {
  const actions = frame.querySelector<HTMLElement>("[data-head-actions]");
  const host = phone ? frame.querySelector<HTMLElement>("[data-head-actions-phone]") : frame.querySelector<HTMLElement>(".top-bar-end");
  if (actions && host && actions.parentElement !== host) host.append(actions);
  const face = frame.querySelector<HTMLElement>("[data-rail-face]");
  const seat = phone ? actions : frame.querySelector<HTMLElement>(".rail-account");
  if (face && seat && face.parentElement !== seat) seat.append(face);
}

/** The frame's size class for the bars along the bottom (bottom-bars.ts): chrome.css sizes both from it. */
function syncBarsSize(frame: HTMLElement): void {
  readBarsRoom(frame);
  const size = barsNow();
  for (const each of BARS_SIZES) frame.classList.toggle(`bars-${each}`, each === size);
  syncToolbarsCard(frame);
  syncBarsButton(frame);
  watchStripWidth(frame);
}

/** Whether the canvas has room for the full tool bar (bottom-bars.ts). True when the answer changed. */
function readBarsRoom(frame: HTMLElement): boolean {
  const room = frame.classList.contains("is-phone") ? null : frame.querySelector<HTMLElement>(".region-desk");
  if (!room || room.clientWidth === 0) return false;
  const box = workAreaOf(room);
  return setBarsRoom(box.width, box.height);
}

/** The folded dock's one row, its gaps at their least. */
const DOCK_ROW_PX = 482;

/**
 * The strip at the bottom right is as wide as what it holds (a longer scale, "View" in a Viewport). The
 * tool bar stays centred on the canvas while there is room, and slides left just enough to keep 8 px
 * clear of the strip when there is not (chrome.css "--strip-w", "--dock-shift"), so the two stand side
 * by side on one line and never overlap.
 */
let barsSizes: ResizeObserver | null = null;
/** The last frame's shift, written again once a column glide ends (glidePropsColumn). */
let writeBars: ((atEnd?: boolean) => void) | null = null;

/**
 * The shift on screen at the last frame, while a new one waits to be drawn. The paint that opens or
 * shuts the left panel writes the end's shift before the slide starts, in the same task, so the slide
 * reads the old one here (#854).
 */
let shiftShown: number | null = null;

/** The dock as it stands on screen, read as the left panel's state changes, before anything moves. */
// `copy` is taken here too: cloned after the dock refits, it kept the new rows inside the old box,
// so on a shut at 1280 the visible copy dropped from two rows to one on the first frame (#854).
let dockShown: { rect: DOMRect; rows: string; copy: HTMLElement } | null = null;

/** Which way the dock is laid out: one row, folded, or folded onto two rows. */
function dockRows(dock: Element): string {
  return `${dock.classList.contains("is-fold")}/${dock.classList.contains("is-wrap")}`;
}

/** The tool bar's box on screen at the same moment: its right end is where the slide starts it (#868). */
let barShown: DOMRect | null = null;
/** And how wide the strip beside it stands: its scale's words may go as the room narrows (dock-fit.ts). */
let stripShown = 0;
/** The strip's copy at the same moment, and the size both bars stood in: a panel can turn the full tool bar on or off. */
let stripWasShown: { rect: DOMRect; size: BarsSize; copy: HTMLElement } | null = null;

function noteDockShown(frame: HTMLElement): void {
  const bar = frame.querySelector<HTMLElement>(".region-tool-bar");
  if (bar && typeof requestAnimationFrame === "function") {
    barShown = bar.getBoundingClientRect();
    const strip = frame.querySelector<HTMLElement>("[data-bottom-strip]");
    stripShown = strip?.getBoundingClientRect().width ?? 0;
    // Only where the full tool bar was asked for can a panel change the size.
    stripWasShown = strip && barsSize.get() === "large" ? { rect: strip.getBoundingClientRect(), size: barsNow(), copy: stripGhost(strip) } : null;
    requestAnimationFrame(() => {
      barShown = null;
      stripShown = 0;
      stripWasShown = null;
    });
  }
  const dock = frame.querySelector<HTMLElement>("[data-dock]");
  if (!dock || typeof requestAnimationFrame !== "function") return;
  dockShown = { rect: dock.getBoundingClientRect(), rows: dockRows(dock), copy: ghostOf(dock) };
  requestAnimationFrame(() => {
    dockShown = null;
  });
}

/** A still copy of the strip. Its rows are laid out by the frame's class (chrome.css `.bars-large`), so the copy keeps its own. */
function stripGhost(strip: HTMLElement): HTMLElement {
  const ghost = ghostOf(strip);
  const keep = (from: Element, to: HTMLElement, names: string[]): void => {
    const style = getComputedStyle(from);
    for (const name of names) to.style.setProperty(name, style.getPropertyValue(name));
  };
  keep(strip, ghost, ["flex-direction", "align-items", "justify-content", "row-gap", "column-gap", "padding"]);
  const rows = strip.querySelectorAll(".strip-row");
  ghost.querySelectorAll<HTMLElement>(".strip-row").forEach((row, index) => {
    if (rows[index]) keep(rows[index]!, row, ["display", "align-items", "row-gap", "column-gap"]);
  });
  return ghost;
}

/**
 * The dock changes rows for where the slide ends (1280 wide: one row with the panel shut, two with it
 * open). Its new shape rides with the room from the first frame and fades in, while a still copy of
 * the old one fades out where it stood, so it never jumps 63px before the panel moves (#854).
 */
function crossFadeDock(frame: HTMLElement, dock: HTMLElement, was: DOMRect, ghost: HTMLElement, timing: KeyframeAnimationOptions, endWidth = 0): void {
  if (typeof dock.animate !== "function" || was.width <= 0) return;
  // The copy answers to none of the names the bars are found by.
  ghost.removeAttribute("data-dock");
  ghost.removeAttribute("data-bottom-strip");
  ghost.setAttribute("data-paint-kept", "");
  Object.assign(ghost.style, { position: "fixed", left: `${was.left}px`, top: `${was.top}px`, width: `${was.width}px`, height: `${was.height}px`, margin: "0", zIndex: "7", pointerEvents: "none" });
  frame.append(ghost);
  const out = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: timing.duration, easing: "cubic-bezier(0.32, 0, 0.67, 0)", fill: "forwards" });
  const done = (): void => ghost.remove();
  out.finished.then(done, done);
  window.setTimeout(done, Number(timing.duration ?? 200) + 200);
  // Folded onto two rows, its groups went from one row to the other as the room closed in: it holds its end width.
  const held = endWidth > 0 ? { width: `${endWidth}px`, maxWidth: "none" } : {};
  dock.animate([{ opacity: 0, ...held }, { opacity: 1, ...held }], timing);
}

/** The dock and the strip change width for the end: each eases there with the room, and what is in it goes along. */
function easeWidth(el: HTMLElement | null, was: number, timing: KeyframeAnimationOptions): Animation | null {
  const now = el?.getBoundingClientRect().width ?? 0;
  if (!el || typeof el.animate !== "function" || was <= 0 || now <= 0 || Math.abs(was - now) < 1) return null;
  return el.animate([{ width: `${was}px`, maxWidth: "none" }, { width: `${now}px`, maxWidth: "none" }], timing);
}

/**
 * How far the bar is moved off the strip. What the bars are placed by stands on the bar alone: a custom property on the
 * frame restyled all 4,300 parts of the page, twice as a side panel opened (300 ms on a slow laptop).
 */
function shiftOf(frame: HTMLElement): number {
  return Number.parseFloat(frame.querySelector<HTMLElement>(".region-tool-bar")?.style.getPropertyValue("--dock-shift") ?? "") || 0;
}

function noteShiftShown(frame: HTMLElement): void {
  if (shiftShown !== null || typeof requestAnimationFrame !== "function") return;
  shiftShown = shiftOf(frame);
  requestAnimationFrame(() => {
    shiftShown = null;
  });
}

/** What the bars were last placed for (`watchStripWidth`). */
let barsAs: { as: string; strip: HTMLElement | null; bar: HTMLElement | null; room: HTMLElement | null } | null = null;

/** The strip's width the bar was last placed by; another value on it is the dock's fit trying one. */
let barsClear = "";

/** The strip as the bars were last placed by it, and what else was so then: the window, the panels, the bars' size. */
let stripPlaced: { readonly strip: HTMLElement; readonly as: string; readonly width: number; readonly shift: number } | null = null;
/** The strip on its way to its new words' width. */
let stripEases: { readonly strip: HTMLElement } | null = null;

/**
 * The strip says more in a Viewport ("View 100%") than on a Page ("83%"), and the tools make room for it: both moved
 * 36px in one frame at each double-click into a plan. They glide there together. Only for the words: a panel, a new
 * window size and another size of the bars have glides of their own.
 */
function glideForWords(frame: HTMLElement, strip: HTMLElement, bar: HTMLElement, width: number, shift: number): void {
  const was = stripPlaced;
  const as = `${window.innerWidth}x${window.innerHeight} ${barsNow()} ${frame.className} ${frame.dataset.openPane ?? ""} ${strip.className} ${document.documentElement.className}`;
  stripPlaced = { strip, as, width, shift };
  if (!was || was.strip !== strip || was.as !== as || Math.abs(was.width - width) < 2 || reducedMotion()) return;
  const timing = { duration: motionMs("--motion-panel"), easing: "cubic-bezier(0.33, 1, 0.68, 1)" };
  const eased = easeWidth(strip, was.width, timing);
  if (!eased) return;
  // Its words are at their full length from the start: none of them stand outside the strip on the way.
  strip.animate([{ overflow: "clip" }, { overflow: "clip" }], timing);
  const mine = { strip };
  stripEases = mine;
  const done = (): void => {
    if (stripEases === mine) stripEases = null;
    writeBars?.();
  };
  eased.finished.then(done, done);
  if (was.shift !== shift) bar.animate([{ transform: `translateX(${was.shift - shift}px)` }, { transform: "translateX(0)" }], timing);
}

/** The dock the bars were last placed beside: a paint that builds a new one fits it at once. */
let dockPlaced: Element | null = null;

function watchStripWidth(frame: HTMLElement): void {
  const strip = frame.classList.contains("is-phone") ? null : frame.querySelector<HTMLElement>("[data-bottom-strip]");
  const bar = frame.querySelector<HTMLElement>(".region-tool-bar");
  const room = frame.querySelector<HTMLElement>(".region-desk");
  // `atEnd`: the chrome is laid out, for one read, where the panel's column glide ends (the propsFold handler).
  const write = (atEnd = false): void => {
    // The panel's column is gliding: the strip and the bar are read on different frames of it, and a
    // shift worked out from them jumped the dock 117px and back (KAL-864). The shift is set once, for
    // the end, as the glide starts, and checked again at its end.
    if (!atEnd && frame.classList.contains("is-props-gliding")) return;
    // The left panel's slide is the same (#854): it set a wrong shift mid-slide, and the dock lurched 95px the wrong way.
    if (!atEnd && frame.classList.contains("is-left-sliding")) return;
    // The strip is easing to its new words: the shift is set for where it ends.
    if (stripEases && strip && stripEases.strip === strip) return;
    const shown = Boolean(strip?.isConnected && bar && room && barsSize.get() !== "hidden");
    const stripBox = shown ? laidOutBox(strip!) : null;
    const width = stripBox ? Math.ceil(stripBox.width) : 0;
    let shift = 0;
    let clear = width;
    let lift = 0;
    if (stripBox && bar && room && width > 0) {
      const roomBox = workAreaOf(room);
      // In a split the strip keeps the work area's corner while the dock goes with the active pane: the dock gives
      // way only in the pane the strip is over, and stands above the strip where the two don't fit side by side.
      if (document.documentElement.classList.contains("has-split")) {
        const under = stripBox.left < roomBox.right && stripBox.top < roomBox.bottom;
        const beside = under && roomBox.width - width - 24 >= DOCK_ROW_PX;
        if (!beside) clear = 0;
        if (under && !beside) lift = Math.ceil(stripBox.height) + 8;
      }
      const now = shiftOf(frame);
      const barBox = laidOutBox(bar);
      // Where the bar's right edge would be, centred, and how far it must move to clear the strip.
      const right = barBox.right - now;
      const left = barBox.left - now;
      const overlap = clear > 0 ? right + 8 - stripBox.left : 0;
      if (overlap > 0) shift = -Math.min(Math.ceil(overlap), Math.max(0, Math.floor(left - roomBox.left - 8)));
      // The settings row stands above the strip, so it may run past the bar, to the canvas's edge (line-card.css).
      // Only with a tool's bar up: it is passed down, so each write styles every tool again.
      const rowRoom = `${Math.floor(roomBox.right - left - shift - 8)}px`;
      if (bar.querySelector(".command-stack") && bar.style.getPropertyValue("--row-room") !== rowRoom) bar.style.setProperty("--row-room", rowRoom);
    }
    if (!bar) return;
    if (strip && width > 0) glideForWords(frame, strip, bar, width, shift);
    // The dock's fit writes the room it tried here too (dock-fit.ts): this is the one in use.
    if (bar.style.getPropertyValue("--strip-w") !== `${clear}px`) bar.style.setProperty("--strip-w", `${clear}px`);
    barsClear = `${clear}px`;
    if (bar.style.getPropertyValue("--dock-lift") !== `${lift}px`) bar.style.setProperty("--dock-lift", `${lift}px`);
    if (bar.style.getPropertyValue("--dock-shift") !== `${shift}px`) {
      noteShiftShown(frame);
      bar.style.setProperty("--dock-shift", `${shift}px`);
    }
  };
  // A paint can bring the dock back unfolded, and it is as wide as all its tools until the next frame: the bar
  // was placed for that width and stood 91px to the left until something else moved it (KAL-1001).
  // One brought back folded may still be too wide for its room, and the strip beside it has its words back.
  const dock = strip && barsNow() !== "large" ? frame.querySelector("[data-dock]") : null;
  if (dock && !slideComing && (dock !== dockPlaced || !dock.classList.contains("is-fold")) && !frame.matches(".is-props-gliding, .is-left-sliding")) fitDockNow();
  dockPlaced = dock;
  writeBars = write;
  placeBars.provide(() => {
    writeBars?.();
    if (frame.isConnected) sayDeskInset(frame, frame.dataset.breakpoint);
  });
  // The same bars in the same window, from a paint that opened or shut nothing: the watcher below sees a strip or a bar
  // that comes out wider before the next picture. Read here, each edit laid the whole page out twice (8 ms).
  // A split's panes and the whole set move the room without changing its size.
  const root = document.documentElement.classList;
  const as = strip?.dataset.barsWatched && bar && room && !root.contains("has-split") && !root.contains("has-whole-set") && bar.style.getPropertyValue("--strip-w") === barsClear
    ? `${window.innerWidth}x${window.innerHeight} ${barsNow()} ${frame.className} ${frame.dataset.openPane ?? ""}`
    : "";
  if (as && as === barsAs?.as && barsAs.strip === strip && barsAs.bar === bar && barsAs.room === room) return;
  barsAs = { as, strip, bar, room };
  // A full paint brings new elements: watch those (a strip already watched carries the mark).
  if (!strip?.dataset.barsWatched) {
    barsSizes?.disconnect();
    barsSizes = null;
    if (strip && bar && room && typeof ResizeObserver === "function") {
      strip.dataset.barsWatched = "1";
      barsSizes = new ResizeObserver(() => {
        // The window grew or shrank, or a table opened under the plan: the full tool bar may fit now, or no longer.
        if (frame.isConnected && !frame.matches(".is-props-gliding, .is-left-sliding") && readBarsRoom(frame)) changeBars();
        else write();
      });
      barsSizes.observe(strip);
      barsSizes.observe(bar);
      barsSizes.observe(room);
    }
  }
  write();
}

/** The dock folds or unfolds for the size in use, the two bars fade in at it, and the canvas keeps a new height clear at Fit. */
function changeBars(): void {
  const page = document.querySelector<HTMLElement>("[data-app-frame] [data-desk='sheet'] .paper-slot");
  const pageWas = page?.getBoundingClientRect();
  repaintDock.peek()?.();
  applyChromeState();
  const frame = document.querySelector<HTMLElement>("[data-app-frame]:not(.is-phone)");
  if (!frame || barsNow() === "hidden" || reducedMotion()) return;
  fitDockNow();
  const duration = motionMs("--motion-panel");
  for (const bar of frame.querySelectorAll<HTMLElement>("[data-dock], [data-bottom-strip]")) {
    bar.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration, easing: "cubic-bezier(0.33, 1, 0.68, 1)" });
  }
  // At Fit the page takes a new size and place for the new bar: it glides there with it, never in one jump.
  if (!page || !pageWas || pageWas.width === 0) return;
  requestAnimationFrame(() => {
    const now = page.isConnected ? page.getBoundingClientRect() : null;
    // A split moves the page itself as its panes glide (desk.ts `heldFitFrame`).
    if (!now || now.width === 0 || page.style.transform) return;
    const from = [pageWas.left - now.left, pageWas.top - now.top, pageWas.width / now.width] as const;
    if (Math.abs(from[0]) < 1 && Math.abs(from[1]) < 1 && Math.abs(pageWas.width - now.width) < 1) return;
    page.animate(
      [
        { transformOrigin: "0 0", transform: `translate(${from[0]}px, ${from[1]}px) scale(${from[2]})` },
        { transformOrigin: "0 0", transform: "none" },
      ],
      { duration, easing: "cubic-bezier(0.33, 1, 0.68, 1)" },
    );
  });
}

if (typeof document !== "undefined") {
  installToolbarsCard(() => applyChromeState());
  barsSize.onChange(changeBars);
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-bars-toggle]") : null;
    if (button && button.getAttribute("aria-disabled") !== "true") toggleBarsCompact();
  });
  propsFold.onChange((fold) => {
    // He opened Properties in a window with no room for both: the left panel makes room, and its rail icon brings it back.
    if (fold.open && panelsCrowdThePage()) {
      setChromeState({ leftPanel: null, leftPanelChosen: true });
      applyChromeState();
    }
    // The panel's column changes: the whole chrome lays out again and the plan re-fits.
    const frame = document.querySelector<HTMLElement>("[data-app-frame]");
    const strip = frame?.querySelector<HTMLElement>(".bottom-strip");
    const was = strip?.getBoundingClientRect();
    const bar = frame?.querySelector<HTMLElement>(".region-tool-bar");
    const barWas = bar?.getBoundingClientRect();
    // What shows in the bar: a dock wider than a narrow room overflows it, so the bar's own edge is not where its tools are.
    const tools = bar?.querySelector<HTMLElement>("[data-dock] > *") ?? bar;
    const toolsWas = tools?.getBoundingClientRect();
    const column = frame ? getComputedStyle(frame).getPropertyValue("--w-right-col").trim() : "";
    // The dock and the strip as they stand, for the glide: a panel can fold the tools, or turn the full tool bar on or off.
    const sizeWas = barsNow();
    const dockEl = frame?.querySelector<HTMLElement>("[data-dock]");
    const fades = frame !== null && column !== "" && !reducedMotion() && !frame.classList.contains("is-phone");
    const dockWas = fades && dockEl ? { rect: dockEl.getBoundingClientRect(), rows: dockRows(dockEl), copy: ghostOf(dockEl) } : null;
    const stripCopy = fades && strip ? stripGhost(strip) : null;
    const desk = frame?.querySelector<HTMLElement>("[data-desk='sheet']");
    const gliding = glidePropsColumn(frame, fold.open);
    // Read once the hold is said: the whole set gives the desk its full room there (whole-set.ts `edgeMoves`).
    const deskFrom = desk?.clientWidth ?? 0;
    if (gliding && frame && column) {
      // The dock's shift off the strip is set for where the glide ends, read there: the chrome is laid
      // out at the end once with no transition. Then the column goes back to where it was and glides
      // from there, and the dock glides to its shift in the same motion, so it moves once and never
      // jumps (KAL-864). Guessed from the panel's width, it was wrong where the dock is held narrower
      // than the room (Cad Office at 1280) and took a second leg after the glide.
      frame.style.transition = "none";
      applyChromeState();
      placePanes.peek()?.();
      // The strip has another width in the other size, and the dock fits in what it leaves: fitted by the old one, the
      // dock stayed on one line and jumped to its two once the glide was over (KAL-1071).
      const resized = barsNow() !== sizeWas;
      if (resized) writeBars?.(true);
      // The dock folds or unfolds for the end now, once, not on whichever frame the room passes its width.
      fitDockNow();
      writeBars?.(true);
      // A room that narrows holds the bar in by its max width on each frame, and its left edge crept
      // back at the end (1100 wide). It takes its end width at once instead, which it fits in all the way.
      const endWidth = bar?.getBoundingClientRect().width ?? 0;
      const dockEnd = frame.querySelector<HTMLElement>("[data-dock]")?.getBoundingClientRect().width ?? 0;
      if (bar && barWas && endWidth > 0 && endWidth < barWas.width - 0.5) bar.style.width = `${endWidth}px`;
      // The desk's width at the end, read here too, so the page's size glides from one fit to the other
      // with the column (desk.ts `holdDeskFits`), not in the one frame the fit turns from width to height.
      const deskTo = desk?.isConnected ? desk.clientWidth : 0;
      if (deskFrom > 0 && deskTo > 0) window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: { from: deskFrom, to: deskTo } }));
      frame.style.setProperty("--w-right-col", column);
      void frame.offsetWidth;
      placePanes.peek()?.();
      frame.style.removeProperty("transition");
      const timing = { duration: motionMs("--motion-panel"), easing: "cubic-bezier(0.33, 1, 0.68, 1)" };
      const dock = frame.querySelector<HTMLElement>("[data-dock]");
      const refolded = Boolean(dock && dockWas && dockRows(dock) !== dockWas.rows);
      // Other rows fade in as the old ones fade out; the same row closes up or opens out with the room.
      if (dock && dockWas && refolded) crossFadeDock(frame, dock, dockWas.rect, dockWas.copy, timing, dockEnd);
      else if (dock && dockWas) easeWidth(dock, dockWas.rect.width, timing);
      if (strip && was && stripCopy && resized) crossFadeDock(frame, strip, was, stripCopy, timing);
      else if (strip && was) {
        // Part way, the scale's words are cut to the room there is (chrome.css `.is-easing`).
        const eased = easeWidth(strip, was.width, timing);
        if (eased) {
          strip.classList.add("is-easing");
          const done = (): void => strip.classList.remove("is-easing");
          eased.finished.then(done, done);
        }
      }
      if (bar && barWas && barWas.width > 0) {
        const barNow = bar.getBoundingClientRect();
        if (dock && dockWas && refolded) {
          // Its new rows start in the middle of where the old ones stood, on the same foot.
          const now = dock.getBoundingClientRect();
          const by = dockWas.rect.left + dockWas.rect.width / 2 - (now.left + now.width / 2);
          glideFrom(bar, { left: barNow.left + by, top: barNow.top });
        } else if (tools && toolsWas) {
          const toolsNow = tools.getBoundingClientRect();
          glideFrom(bar, { left: barNow.left + toolsWas.left - toolsNow.left, top: barNow.top + toolsWas.top - toolsNow.top });
        }
      }
      void getComputedStyle(frame).transitionDuration;
      frame.style.removeProperty("--w-right-col");
    } else {
      applyChromeState();
    }
    // The strip at the bottom right stands off the panel's column by a fixed right edge: it glides there too.
    if (gliding && strip?.isConnected && was && was.width > 0) {
      const now = strip.getBoundingClientRect();
      // In its other size it starts from the same right end, on the same foot.
      glideFrom(strip, barsNow() !== sizeWas ? { left: was.right - now.width, top: now.top } : was);
    }
  });
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest("[data-props-toggle]")) {
      event.preventDefault();
      toggleProps();
    }
  });
}

let propsGlideTimer: number | undefined;
let endPropsGlide: ((event: TransitionEvent) => void) | null = null;

/**
 * The left panel slides in or out (pane-slide.ts), and the room the dock is centred in grows or
 * shrinks with it. The dock's shift off the strip was worked out again on each frame of the slide,
 * from the strip and the bar read on different frames of it, so the dock went 95px the wrong way
 * and snapped back up to 147px in one frame (#854). Called while the chrome stands where the slide
 * ends, before it starts: the shift is set for the end, once, and the dock rides from its old shift
 * to the new one on the slide's own time and curve, so with the room it moves in one glide.
 * Returns the call that ends the hold, which checks the shift again once the slide is over.
 */
export function holdBarsForPanelSlide(frame: HTMLElement, opening: boolean, timing: KeyframeAnimationOptions): () => void {
  if (frame.classList.contains("is-phone")) return () => undefined;
  const bar = frame.querySelector<HTMLElement>(".region-tool-bar");
  const shiftNow = (): number => shiftOf(frame);
  const was = shiftShown ?? shiftNow();
  const dockWas = dockShown;
  const barWas = barShown;
  const stripWas = stripShown;
  const stripBefore = stripWasShown;
  const resized = stripBefore !== null && stripBefore.size !== barsNow();
  frame.classList.add("is-left-sliding");
  placePanes.peek()?.();
  // The strip has another width in the other size, and the dock fits in what it leaves.
  if (resized) writeBars?.(true);
  // The dock folds or unfolds for the end now, once, not on whichever frame the room passes its width.
  fitDockNow();
  const dock = frame.querySelector<HTMLElement>("[data-dock]");
  if (dock && dockWas && dockRows(dock) !== dockWas.rows) crossFadeDock(frame, dock, dockWas.rect, dockWas.copy, timing, dock.getBoundingClientRect().width);
  writeBars?.(true);
  let by = was - shiftNow();
  // Opening, the room narrows and held the bar in by its max width on each frame, so the tools moved
  // in fits and starts (a 44px step at 1280). It takes its end width at once, which fits all the way.
  const endWidth = opening ? (bar?.getBoundingClientRect().width ?? 0) : 0;
  if (bar && endWidth > 0) bar.style.width = `${endWidth}px`;
  // The bar stands by its right end for the slide, not centred in the room: the room's right edge
  // stays put while its left one slides. The command bar's width follows the room (chrome.css, issue
  // 859), and centred it drifted 26px out and back while the ride undid only the shift (#868). The dock
  // that changes rows at 1280 did the same: its new shape started 54px in and glided back out to where
  // it began. Held by its right end it fades into its new rows in place.
  const endBox = bar?.getBoundingClientRect();
  const pinned = Boolean(bar && endBox && endBox.width > 0);
  if (bar && endBox && pinned) {
    Object.assign(bar.style, { justifySelf: "end", left: "0px", marginRight: "0px" });
    bar.style.marginRight = `${bar.getBoundingClientRect().right - endBox.right}px`;
    // From its right end on screen, when it was read before anything moved.
    if (barWas && barWas.width > 0) by = barWas.right - endBox.right;
    // The tools stand in the middle of the bar, which is wider than they are where there is room: their own
    // middle is what must start where it stood, or they leapt 38px as a panel shut (2026-12-27).
    const tools = dock?.getBoundingClientRect();
    if (dock && tools && tools.width > 0 && dockWas && dockWas.rect.width > 0 && dockRows(dock) === dockWas.rows) {
      by = dockWas.rect.left + dockWas.rect.width / 2 - (tools.left + tools.width / 2);
      // And the bar keeps its end width all the way, or that middle moves again as the room lets it out.
      Object.assign(bar.style, { width: `${endBox.width}px`, minWidth: "0px", maxWidth: "none" });
    }
  }
  const ride = bar && Math.abs(by) >= 1 && typeof bar.animate === "function" ? bar.animate([{ transform: `translateX(${by}px)` }, { transform: "translateX(0)" }], timing) : null;
  const strip = frame.querySelector<HTMLElement>("[data-bottom-strip]");
  if (strip && stripBefore && resized) crossFadeDock(frame, strip, stripBefore.rect, stripBefore.copy, timing);
  const eased = [resized ? null : easeWidth(strip, stripWas, timing), dock && dockWas && dockRows(dock) === dockWas.rows ? easeWidth(dock, dockWas.rect.width, timing) : null];
  // Part way, the scale's words are cut to the room there is, both ways (chrome.css `.is-easing`).
  if (eased[0]) strip?.classList.add("is-easing");
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    ride?.cancel();
    eased.forEach((each) => each?.cancel());
    strip?.classList.remove("is-easing");
    frame.classList.remove("is-left-sliding");
    if (endWidth > 0) bar?.style.removeProperty("width");
    if (pinned) for (const name of ["justify-self", "left", "margin-right", "width", "min-width", "max-width"]) bar?.style.removeProperty(name);
    if (!frame.isConnected) return;
    const at = bar?.getBoundingClientRect();
    fitDockNow();
    writeBars?.();
    if (bar && at && at.width > 0) glideFrom(bar, at);
  };
}

/**
 * The panel opens or shuts beside its strip: its column eases between the strip's width and the
 * strip's plus the panel's on --motion-panel instead of in one frame (chrome.css
 * `.is-props-gliding`), and the desk holds its fits through it, so a fitted Sheet glides as a
 * picture and fits once at the end (desk.ts `holdDeskFits`). The canvas widened or gave back 264px
 * at once, and the plan snapped to its new fit or leapt 132px sideways (KAL-864). Shutting, the
 * panel stays on screen for the glide and slides back under the strip, as it slides out opening.
 * True when a glide started.
 */
function glidePropsColumn(frame: HTMLElement | null, open: boolean): boolean {
  if (!frame || frame.classList.contains("is-phone") || reducedMotion()) return false;
  const ms = motionMs("--motion-panel");
  if (ms <= 0) return false;
  window.clearTimeout(propsGlideTimer);
  frame.classList.add("is-props-gliding");
  frame.classList.toggle("is-props-closing", !open);
  window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: true }));
  const end = (): void => {
    window.clearTimeout(propsGlideTimer);
    if (endPropsGlide) frame.removeEventListener("transitionend", endPropsGlide);
    endPropsGlide = null;
    frame.classList.remove("is-props-gliding", "is-props-closing");
    window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: false }));
    // The shift held through the glide: worked out now, the dock glides to it if it moves.
    const bar = frame.querySelector<HTMLElement>(".region-tool-bar");
    bar?.style.removeProperty("width");
    const was = bar?.getBoundingClientRect();
    fitDockNow();
    writeBars?.();
    if (bar && was && was.width > 0) glideFrom(bar, was);
  };
  // The column says when it is there. On a slow frame it starts late, and a timer alone let go part way:
  // the page landed 39px short and jumped the rest (2026-12-27). The timer is for a column that never moves.
  if (endPropsGlide) frame.removeEventListener("transitionend", endPropsGlide);
  endPropsGlide = (event) => {
    if (event.target === frame && event.propertyName === "grid-template-columns") end();
  };
  frame.addEventListener("transitionend", endPropsGlide);
  propsGlideTimer = window.setTimeout(end, ms + 300);
  return true;
}

/** A phone drawer rises over the bottom of the desk; its height is the inset. */
function phoneDrawerHeight(frame: HTMLElement): number {
  const stop = chromeState().phoneStop;
  if (stop === null) {
    return 0;
  }
  const surface =
    stop === "file" || stop === "tools"
      ? frame.querySelector<HTMLElement>(`.phone-drawer[data-phone-drawer="${stop}"]`)
      : frame.querySelector<HTMLElement>(stop === "props" ? ".props-panel" : ".left-panel");
  return surface ? Math.round(surface.getBoundingClientRect().height) : 0;
}

/** A control that forwards to a disabled verb has to look disabled too. */
function mirrorForwardedDisabled(frame: HTMLElement): void {
  // Each selector is looked up once: on a 500-Device Sheet a document query walks 5,700 nodes.
  const found = new Map<string, HTMLElement | null>();
  frame.querySelectorAll<HTMLElement>("[data-forward]").forEach((node) => {
    const selector = node.dataset.forward;
    if (selector && !found.has(selector)) found.set(selector, frame.ownerDocument.querySelector<HTMLElement>(selector));
    const target = selector ? found.get(selector) ?? null : null;
    // A button a read-only tab switched off (`read-only.ts`) stays off.
    const off = target === null || (target as HTMLButtonElement).disabled === true || node.dataset.ro !== undefined;
    if (node instanceof HTMLButtonElement) {
      node.disabled = off;
    } else {
      node.setAttribute("aria-disabled", String(off));
    }
  });
}
