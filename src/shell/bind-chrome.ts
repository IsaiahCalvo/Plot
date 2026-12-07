import { DEFAULT_SNAP_KINDS_OFF } from "../document/snap-curves.ts";
import { camera, cameraApi, deskFocus, fillSlot, historyFacts, repaintApp, repaintDock, selection, setArrowheads, setPlainScale, setSnap, statusFacts, type HeadChoice } from "./contracts.ts";
import { applyBreakpointClasses, breakpointFor, type BreakpointName } from "./layout.ts";
import { fitRail } from "./rail-fit.ts";
import { collapseProps, expandProps, pickEnded, propsBodyShown, propsFold, setPropsPinned, type PropsReason } from "./props-fold.ts";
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
import { openPaneList, phoneLayerPane } from "./left-panel.ts";
import { focusDeskForKeys } from "./tab-start.ts";
import { untilHeActs } from "./keep-keys.ts";
import { LIST_ROWS } from "./own-keys.ts";
import { armed } from "./armed.ts";
import { matchesShortcut, type ShortcutId } from "./keymap.ts";
import { bindTooltips, hideTooltip } from "./tooltip.ts";
import { bindFieldGuard } from "./field-guard.ts";
import { bindLeftPanelResize } from "./panel-resize.ts";
import { animateCommandLine, bindCommandLine, focusCommandLine, setCommandLineRepaint } from "./command-line.ts";
import { animateModeStrip } from "./mode-strip-motion.ts";
import { syncTitleBlockExpand } from "../sheet/title-block-expand.ts";
import { pickDevicesNow, showTitleField } from "../sheet/print-ui.ts";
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
  const pick = (value: string | undefined): HeadChoice =>
    value === "solid" || value === "openTriangle" || value === "openCircle" ? value : "none";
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
    pickDevicesNow.peek()?.(nextPick.dataset.sheetId ?? "", (nextPick.dataset.nextPick ?? "").split(",").filter(Boolean), nextPick.dataset.nextRow === "zone" ? "zone" : undefined);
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
      if (target.matches("input, textarea")) target.focus();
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
    setChromeState({ flyout: chromeState().flyout === name ? null : (name ?? null) });
    applyChromeState();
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
  const active = document.activeElement;
  const host = active?.closest("[data-left-panel-host]");
  if (!host || breakpointFor(window.innerWidth) === "phone") return false;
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
  const breakpoint = breakpointFor(window.innerWidth);
  if ((breakpoint !== "medium" && breakpoint !== "narrow") || chromeState().leftPanel === null) {
    return;
  }
  setChromeState({ leftPanel: null, leftPanelChosen: true });
  applyChromeState();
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
  setChromeState({ tabMenuSheetId: id });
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
      (el) => !(el as HTMLButtonElement).disabled && el.tabIndex >= 0 && el.getClientRects().length > 0 && !el.matches(".pane-close, [data-pane-close], .panel-resize"),
    );
    // A panel builds its list a few frames after it opens, later on a slow machine.
    if (first) first.focus({ preventScroll: true });
    if (tries > 0) landKeysInPane(pane, tries - 1, 0, token);
  });
}

const PANEL_KEYS: readonly (readonly [ShortcutId, LeftPane])[] = [
  ["panel-layers", "layers"],
  // Alt+1 to Alt+9 open the left panels in the icon column's order (left-panel.ts).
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
      if (matchesShortcut(event, "left-panel")) {
        event.preventDefault();
        const state = chromeState();
        setChromeState({ leftPanel: state.leftPanel ? null : state.lastLeftPanel, leftPanelChosen: true });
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
  const width = typeof window === "undefined" ? 1440 : window.innerWidth;
  const breakpoint = applyBreakpointClasses(frame, width);
  if (breakpoint !== "phone" && chromeState().phoneStop !== null) {
    setChromeState({ phoneStop: null });
  }
  const state = chromeState();

  adoptRenameForm(frame, breakpoint);
  const phone = breakpoint === "phone";
  const leftShown = phone ? state.phoneStop === "sheets" || state.phoneStop === "stencil" || state.phoneStop === "layers" : state.leftPanel !== null;
  frame.classList.toggle("is-left-open", leftShown);
  frame.dataset.openPane = state.leftPanel ?? "";
  frame.dataset.phoneOpen = state.phoneStop ?? "";
  frame.dataset.slot = state.commandLine.open ? "command-line" : "";

  const host = frame.querySelector<HTMLElement>("[data-left-panel-host]");
  if (host) {
    host.hidden = !leftShown;
  }
  frame.querySelectorAll<HTMLElement>("[data-left-pane]").forEach((pane) => {
    pane.hidden = pane.dataset.leftPane !== state.leftPanel;
  });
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
  publishDeskInset(frame, breakpoint, leftShown, propsIdle(breakpoint));
  refreshZoomReadout(frame);
  refreshStatusStrip(frame);
  animateCommandLine(frame);
  animateModeStrip(frame);
  syncTitleBlockExpand();
  if (state.commandLine.open) {
    focusCommandLine(frame);
  }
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

/**
 * How much of the canvas a floating surface stands on, so Fit sheet puts the
 * paper where he can see it: above the dock on the desk, beside an overlaid
 * left panel under 1280, above an open drawer on the phone.
 */
function publishDeskInset(frame: HTMLElement, breakpoint: BreakpointName, leftShown: boolean, idle = false): void {
  // Critique 4, finding 12: under 1280 the left panel stands over the Sheet
  // and no longer shrinks Fit. The properties panel takes its column only
  // while pinned; floating, it folds and opens over the plan.
  const left = 0;
  const right = 0;
  frame.classList.toggle("is-props-idle", idle);
  syncPropsFold(frame);
  void leftShown;
  const bottom = breakpoint === "phone" ? phoneDrawerHeight(frame) : 84;
  // The strip under the Sheet tabs (Viewport, Title block) ends 26 px lower than Fit sheet's top margin.
  const foldedInset = breakpoint === "wide" ? 48 : 88;
  const down = breakpoint === "phone" ? 0 : idle ? foldedInset : 26;
  const reading = `${left},${right},${bottom},${idle ? 1 : 0},${down}`;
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
 * The right panel floats unless he pins it (props-fold.ts, Survey's panel). Floating, it takes no
 * column and moves no inset, so a pick that opens or folds it never re-fits the plan: an earlier fold
 * opened and shut on every click and the Sheet jumped each time (artifact comment).
 */
function propsIdle(breakpoint: BreakpointName): boolean {
  return !propsFold.get().pinned && breakpoint !== "phone";
}

let lastPicked = false;

/** Whether a pick or Title block mode is up: what opens the floating panel. */
function propsReason(): PropsReason {
  const pick = selection.get();
  return { picked: pick !== null && pick.kind !== "none" && (pick.kind !== "pick" || pick.items.length > 0), titleBlock: deskFocus.get() === "titleBlock" };
}

/** The body shows or folds by the frame's class; the plan does not move (it floats). */
function syncPropsFold(frame: HTMLElement | null = typeof document === "undefined" ? null : document.querySelector<HTMLElement>("[data-app-frame]")): void {
  if (!frame) return;
  const fold = propsFold.get();
  const phone = frame.classList.contains("is-phone");
  const shown = phone || propsBodyShown(fold, propsReason());
  const opening = shown && frame.classList.contains("is-props-shut");
  frame.classList.toggle("is-props-shut", !shown);
  // Opened with the same rows in it (Expand menu), the rail fits itself again: rows that do not fit move into More.
  if (opening && typeof window !== "undefined") window.requestAnimationFrame(() => fitRail());
  frame.classList.toggle("is-props-pinned", fold.pinned);
  frame.querySelectorAll<HTMLElement>("[data-props-pin]").forEach((button) => {
    const words = fold.pinned ? "Unpin side panel" : "Pin to side panel";
    button.setAttribute("aria-pressed", String(fold.pinned));
    button.setAttribute("aria-label", words);
    button.dataset.tip = words;
  });
}

if (typeof document !== "undefined") {
  selection.onChange(() => {
    const picked = propsReason().picked;
    // A panel he opened by hand folds once a pick he made ends.
    if (lastPicked && !picked) pickEnded();
    lastPicked = picked;
    syncPropsFold();
  });
  deskFocus.onChange(() => syncPropsFold());
  propsFold.onChange((fold) => {
    // Pinning moves the plan's column: the whole chrome lays out again.
    if (document.querySelector("[data-app-frame]")?.classList.contains("is-props-idle") === fold.pinned) applyChromeState();
    else syncPropsFold();
  });
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest("[data-props-pin]")) {
      event.preventDefault();
      setPropsPinned(!propsFold.get().pinned);
    } else if (target.closest("[data-props-expand-menu]")) {
      event.preventDefault();
      expandProps(propsReason().picked);
    } else if (target.closest("[data-props-collapse]")) {
      event.preventDefault();
      collapseProps();
    }
  });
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

/**
 * Renaming needs a text field, and the phone has no Menu popover to hold one.
 * The form moves into the File drawer rather than being rendered twice, so there
 * is still one `#rename` input and `main.ts` still binds it.
 */
function adoptRenameForm(frame: HTMLElement, breakpoint: BreakpointName): void {
  if (breakpoint !== "phone") {
    return;
  }
  const slot = frame.querySelector<HTMLElement>("[data-rename-slot]");
  const form = frame.ownerDocument.querySelector<HTMLElement>("#rename-form");
  if (!slot || !form || form.parentElement === slot) {
    return;
  }
  slot.append(form);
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
