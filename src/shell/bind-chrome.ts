import { activeTool, armTool, camera, cameraApi, historyFacts, setArrowheads, setSnap, statusFacts } from "./contracts.ts";
import { applyBreakpointClasses, type BreakpointName } from "./layout.ts";
import { chromeState, closeTopChromeLayer, rememberToolFace, setChromeState, type FlyoutName, type PhoneStop, type RailTab } from "./chrome-state.ts";
import { applyZoomChoice, refreshZoomReadout } from "./zoom-control.ts";
import { refreshStatusStrip } from "./status-strip.ts";

/**
 * Everything the chrome listens to, plus the one function that puts W1's own
 * state back on the DOM after `main.ts` repaints `#app`.
 *
 * `main.ts` binds its own `data-*` verbs and then calls `bindAppFrame` by name
 * after every paint. Nothing here duplicates a listener `main.ts`,
 * `desk.ts` or `stencil.ts` already owns: where a verb needs a second address,
 * the visible control carries `data-forward` and clicks the one bound element.
 */

/**
 * One click listener for the whole chrome, installed once on the document.
 *
 * It used to be a listener per control, re-attached after every repaint, and
 * that lost a click: `main.ts` can repaint between the moment he presses and the
 * moment the browser dispatches, and the fresh button had no listener yet. A
 * delegated listener cannot miss, because it is bound to the document, not to a
 * button that gets thrown away.
 */
function bindChromeVerbs(): void {
  const flag = "__plotChromeVerbs";
  const marks = window as unknown as Record<string, boolean>;
  if (marks[flag]) {
    return;
  }
  marks[flag] = true;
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
  if (!from?.closest("[data-desk]")) {
    return;
  }
  if (from.closest(".phone-drawer, .region-tool-bar, .region-left-rail, .region-right-rail, .phone-bottom")) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  closePhoneDrawer();
}

/** §5.4 — the two arrowhead choosers in the right rail. */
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
  const rail = field.closest(".rail, .phone-drawer") ?? document;
  const other = rail.querySelector<HTMLSelectElement>(`[data-arrowhead="${end === "start" ? "end" : "start"}"]`);
  const on = field.value === "solid";
  const otherOn = other ? other.value === "solid" : false;
  setArrowheads.peek()?.(shapeId, end === "start" ? on : otherOn, end === "end" ? on : otherOn);
}

function onChromeClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (!from) {
    return;
  }
  const hit = <T extends HTMLElement>(selector: string): T | null => from.closest<T>(selector);

  const forward = hit("[data-forward]");
  if (forward) {
    const target = forward.dataset.forward ? document.querySelector<HTMLElement>(forward.dataset.forward) : null;
    if (target && !(target as HTMLButtonElement).disabled) {
      event.preventDefault();
      target.click();
    }
    return;
  }

  const rail = hit("[data-toggle-rail]");
  if (rail) {
    const side = rail.dataset.toggleRail;
    setChromeState(side === "left" ? { leftRailOpen: !chromeState().leftRailOpen } : { rightRailOpen: !chromeState().rightRailOpen });
    applyChromeState();
    return;
  }

  const tabButton = hit("[data-rail-tab], [data-rail-strip]");
  if (tabButton) {
    const tab = (tabButton.dataset.railTab ?? tabButton.dataset.railStrip) as RailTab | undefined;
    if (tab) {
      setChromeState({ railTab: tab, rightRailOpen: true });
      applyChromeState();
    }
    return;
  }

  const flyout = hit("[data-flyout]");
  if (flyout) {
    event.stopPropagation();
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
    applyZoomChoice(zoomChoice.dataset.zoomChoice ?? "");
    setChromeState({ flyout: null });
    applyChromeState();
    refreshZoomReadout();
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
    const next = !statusFacts.get().snapOn;
    const snap = setSnap.peek();
    if (snap) {
      snap(next);
    } else {
      statusFacts.set({ ...statusFacts.get(), snapOn: next });
    }
    refreshStatusStrip();
    document.querySelectorAll<HTMLElement>("[data-snap-toggle]").forEach((node) => {
      node.setAttribute("title", `Snap ${next ? "on" : "off"} · hold Shift to constrain to 15°`);
    });
    return;
  }

  if (hit("[data-lasso]")) {
    armTool.peek()?.("select");
    activeTool.set("select");
    return;
  }

  const category = hit("[data-strip-category]");
  if (category) {
    // §2.8 — at 768 the Stencil is a strip of initials. Pressing one opens the
    // rail on that category, which is the flyout the spec asks for made of the
    // rail itself rather than a second list to keep in step.
    setChromeState({ leftRailOpen: true });
    applyChromeState();
    const id = category.dataset.stripCategory ?? "";
    document
      .querySelector(`[data-category="${CSS.escape(id)}"]`)
      ?.scrollIntoView({ block: "start", behavior: "auto" });
    return;
  }

  if (hit("[data-focus-stencil]")) {
    setChromeState({ leftRailOpen: true });
    applyChromeState();
    document.querySelector<HTMLInputElement>("[data-stencil-search]")?.focus();
    return;
  }

  const face = hit("[data-face]");
  if (face) {
    rememberToolFace(face.dataset.deskTool ?? "");
    setChromeState({ flyout: null });
    applyChromeState();
  }

  // On a phone the tools are a drawer standing on the desk. Once he has a tool
  // in his hand the desk is where he needs to be, so the drawer gets out of the
  // way. `main.ts` arms the tool from its own listener on the button.
  if (hit("[data-desk-tool]") && chromeState().phoneStop !== null) {
    closePhoneDrawer();
  }
}

/**
 * Hand the desk back. A Block off the Stencil or a Marker is placed by pressing
 * the paper, so the drawer he took it from has to stand down first -- on a phone
 * it covers the paper. The Stencil tile calls `preventDefault` on its own
 * `pointerdown` to start its drag, which eats the `click` this file listens for,
 * so `main.ts` says so out loud when something goes on the end of the pointer.
 */
export function closePhoneDrawer(): void {
  if (chromeState().phoneStop === null && chromeState().flyout === null) {
    return;
  }
  setChromeState({ phoneStop: null, flyout: null });
  applyChromeState();
}

function openPhoneStop(stop: PhoneStop | undefined): void {
  if (!stop) {
    return;
  }
  setChromeState({ phoneStop: chromeState().phoneStop === stop ? null : stop });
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

/** F7, F8 and Esc. §5's chrome rows, and nothing that `main.ts` already owns. */
function bindKeys(): void {
  const flag = "__plotChromeKeys";
  if ((window as unknown as Record<string, boolean>)[flag]) {
    return;
  }
  (window as unknown as Record<string, boolean>)[flag] = true;
  window.addEventListener(
    "keydown",
    (event) => {
      const inField = event.target instanceof HTMLElement && event.target.closest("input, textarea, select") !== null;
      if (event.key === "F7") {
        event.preventDefault();
        setChromeState({ leftRailOpen: !chromeState().leftRailOpen });
        applyChromeState();
        return;
      }
      if (event.key === "F8") {
        event.preventDefault();
        setChromeState({ rightRailOpen: !chromeState().rightRailOpen });
        applyChromeState();
        return;
      }
      if (event.key === "/" && !inField) {
        event.preventDefault();
        setChromeState({ leftRailOpen: true });
        applyChromeState();
        document.querySelector<HTMLInputElement>("[data-stencil-search]")?.focus();
        return;
      }
      if (event.key === "Escape" && (closeTopChromeLayer() || closeRailDrawer())) {
        event.stopPropagation();
        applyChromeState();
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
 * §2.8 — at 1024 and 768 a rail that is open is a drawer standing over the desk,
 * and `Esc` closes it. At 1280 and up a rail is part of the frame, so `Esc` there
 * leaves it alone: nothing is covering his paper.
 */
function closeRailDrawer(): boolean {
  const width = typeof window === "undefined" ? 1440 : window.innerWidth;
  if (width >= 1280) {
    return false;
  }
  const state = chromeState();
  if (state.rightRailOpen) {
    setChromeState({ rightRailOpen: false });
    return true;
  }
  if (width < 1024 && state.leftRailOpen) {
    setChromeState({ leftRailOpen: false });
    return true;
  }
  return false;
}

/**
 * The desk owns the camera and publishes every move on `camera`. The readout and
 * the status strip follow it from here, so a fit, a wheel zoom or a scroll shows
 * the truth without the desk knowing this chrome exists. W2's request 1.
 */
function followCamera(): void {
  const flag = "__plotChromeCamera";
  const marks = window as unknown as Record<string, boolean>;
  if (marks[flag]) {
    return;
  }
  marks[flag] = true;
  camera.onChange(() => {
    refreshZoomReadout();
    refreshStatusStrip();
  });
}

export function bindAppFrame(root: ParentNode = document): void {
  bindChromeVerbs();
  bindKeys();
  followCamera();
  applyChromeState(root);
}

/**
 * `main.ts` repaints all of `#app`, so the fresh DOM knows nothing about which
 * rail he collapsed or which tab he had open. This puts it back, and it is the
 * only place that writes those classes.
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
  applyBreakpointDefaults(breakpoint);
  const state = chromeState();

  adoptRenameForm(frame, breakpoint);
  frame.classList.toggle("is-left-closed", !state.leftRailOpen);
  frame.classList.toggle("is-right-closed", !state.rightRailOpen);
  frame.dataset.phoneOpen = state.phoneStop ?? "";

  frame.querySelectorAll<HTMLElement>("[data-flyout]").forEach((button) => {
    const name = button.dataset.flyout;
    const open = name !== undefined && name === state.flyout;
    button.setAttribute("aria-expanded", String(open));
    const popover = button.parentElement?.querySelector<HTMLElement>(":scope > .flyout");
    const drawGrid =
      breakpoint === "phone" &&
      state.phoneStop === "tools" &&
      (name === "line" || name === "shape" || name === "ink" || name === "text");
    if (popover) {
      popover.hidden = drawGrid ? false : !open;
    }
  });
  const tabMenu = frame.querySelector<HTMLElement>("[data-tab-menu]");
  if (tabMenu) {
    tabMenu.hidden = tabMenu.dataset.tabMenu !== state.tabMenuSheetId;
  }

  frame.querySelectorAll<HTMLElement>("[data-rail-pane]").forEach((pane) => {
    pane.hidden = pane.dataset.railPane !== state.railTab;
  });
  frame.querySelectorAll<HTMLElement>("[data-rail-tab]").forEach((tab) => {
    tab.setAttribute("aria-selected", String(tab.dataset.railTab === state.railTab));
  });
  frame.querySelectorAll<HTMLElement>("[data-rail-strip]").forEach((tab) => {
    tab.setAttribute("aria-pressed", String(tab.dataset.railStrip === state.railTab));
  });

  mirrorForwardedDisabled(frame);
  publishDeskInset(frame, breakpoint, state.leftRailOpen, state.rightRailOpen);
  refreshZoomReadout(frame);
  refreshStatusStrip(frame);
}

/**
 * §2.8 — a drawer covers graphite, never paper, and the camera re-fits to the
 * desk it can still see. W1 cannot fit the camera, so it publishes how much of
 * the desk a drawer is standing on: a CSS variable for anything that wants to
 * pad, and one event for W2's camera. Request 7 in the integration list.
 */
function publishDeskInset(
  frame: HTMLElement,
  breakpoint: BreakpointName,
  leftOpen: boolean,
  rightOpen: boolean,
): void {
  const drawer = 288;
  const right = (breakpoint === "medium" || breakpoint === "narrow") && rightOpen ? drawer : 0;
  const left = breakpoint === "narrow" && leftOpen ? drawer : 0;
  const bottom = breakpoint === "phone" ? phoneDrawerHeight(frame) : 0;
  const reading = `${left},${right},${bottom}`;
  const same = frame.dataset.deskInset === reading;
  frame.dataset.deskInset = reading;
  frame.style.setProperty("--desk-inset-left", `${left}px`);
  frame.style.setProperty("--desk-inset-right", `${right}px`);
  frame.style.setProperty("--desk-inset-bottom", `${bottom}px`);
  if (!same) {
    frame.dispatchEvent(new CustomEvent("plot:desk-inset", { detail: { left, right, bottom }, bubbles: true }));
  }
}

/**
 * A phone drawer rises over the bottom of the desk. How far up it reaches is the
 * inset, so Fit sheet puts the whole Sheet above it and every spot on the paper
 * stays reachable with the drawer standing open. §2.9.
 */
function phoneDrawerHeight(frame: HTMLElement): number {
  const stop = chromeState().phoneStop;
  if (stop === null) {
    return 0;
  }
  const surface =
    stop === "sheets" || stop === "file"
      ? frame.querySelector<HTMLElement>(`.phone-drawer[data-phone-drawer="${stop}"]`)
      : frame.querySelector<HTMLElement>(
          stop === "stencil" ? ".region-left-rail" : stop === "layers" ? ".region-right-rail" : ".region-tool-bar",
        );
  return surface ? Math.round(surface.getBoundingClientRect().height) : 0;
}

let lastBreakpoint: BreakpointName | null = null;

/**
 * §2.8 — the rails collapse before the desk does. Crossing a breakpoint sets
 * each rail to that width's default; inside a width, his own F7 and F8 stand.
 */
function applyBreakpointDefaults(breakpoint: BreakpointName): void {
  if (breakpoint === lastBreakpoint) {
    return;
  }
  lastBreakpoint = breakpoint;
  if (breakpoint === "wide") {
    setChromeState({ leftRailOpen: true, rightRailOpen: true });
    return;
  }
  if (breakpoint === "medium") {
    setChromeState({ leftRailOpen: true, rightRailOpen: false });
    return;
  }
  setChromeState({ leftRailOpen: false, rightRailOpen: false });
}

/**
 * Renaming needs a text field, and the phone has no File popover to hold one.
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

/**
 * A control that forwards to a disabled verb has to look disabled too, or the
 * tooltip is the only thing telling the truth. §4.4.
 */
function mirrorForwardedDisabled(frame: HTMLElement): void {
  frame.querySelectorAll<HTMLElement>("[data-forward]").forEach((node) => {
    const selector = node.dataset.forward;
    const target = selector ? frame.ownerDocument.querySelector<HTMLElement>(selector) : null;
    const off = target === null || (target as HTMLButtonElement).disabled === true;
    if (node instanceof HTMLButtonElement) {
      node.disabled = off;
    } else {
      node.setAttribute("aria-disabled", String(off));
    }
  });
}
