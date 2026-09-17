import { activeTool, armTool, cameraApi, statusFacts } from "./contracts.ts";
import { applyBreakpointClasses, regionElement, type BreakpointName } from "./layout.ts";
import { chromeState, closeTopChromeLayer, rememberToolFace, setChromeState, type FlyoutName, type PhoneStop, type RailTab } from "./chrome-state.ts";
import { adoptHistoryFromEntry, historyFacts } from "./history-slot.ts";
import { applyZoomChoice, refreshZoomReadout } from "./zoom-control.ts";
import { refreshStatusStrip } from "./status-strip.ts";

/**
 * Everything the chrome listens to, plus the one function that puts W1's own
 * state back on the DOM after `main.ts` repaints `#app`.
 *
 * `main.ts` binds its own `data-*` verbs and then calls `layoutSheetChrome`,
 * which calls `bindAppFrame`. Nothing here duplicates a listener `main.ts`,
 * `desk.ts` or `stencil.ts` already owns: where a verb needs a second address,
 * the visible control carries `data-forward` and clicks the one bound element.
 */

let bound: WeakSet<Element> = new WeakSet();

function once(node: Element): boolean {
  if (bound.has(node)) {
    return false;
  }
  bound.add(node);
  return true;
}

function forwardClicks(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>("[data-forward]").forEach((node) => {
    if (!once(node)) {
      return;
    }
    node.addEventListener("click", (event) => {
      const selector = node.dataset.forward;
      const target = selector ? document.querySelector<HTMLElement>(selector) : null;
      if (!target || (target as HTMLButtonElement).disabled) {
        return;
      }
      event.preventDefault();
      target.click();
    });
  });
}

function bindRails(root: ParentNode): void {
  root.querySelectorAll<HTMLButtonElement>("[data-toggle-rail]").forEach((button) => {
    if (!once(button)) {
      return;
    }
    button.addEventListener("click", () => {
      const side = button.dataset.toggleRail;
      setChromeState(side === "left" ? { leftRailOpen: !chromeState().leftRailOpen } : { rightRailOpen: !chromeState().rightRailOpen });
      applyChromeState();
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-rail-tab], [data-rail-strip]").forEach((button) => {
    if (!once(button)) {
      return;
    }
    button.addEventListener("click", () => {
      const tab = (button.dataset.railTab ?? button.dataset.railStrip) as RailTab | undefined;
      if (!tab) {
        return;
      }
      setChromeState({ railTab: tab, rightRailOpen: true });
      applyChromeState();
    });
  });
}

function bindFlyouts(root: ParentNode): void {
  root.querySelectorAll<HTMLButtonElement>("[data-flyout]").forEach((button) => {
    if (!once(button)) {
      return;
    }
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const name = button.dataset.flyout as FlyoutName | undefined;
      setChromeState({ flyout: chromeState().flyout === name ? null : (name ?? null) });
      applyChromeState();
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-face]").forEach((button) => {
    if (!once(button)) {
      return;
    }
    button.addEventListener("click", () => {
      rememberToolFace(button.dataset.deskTool ?? "");
      setChromeState({ flyout: null });
      applyChromeState();
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-sheet-tab]").forEach((button) => {
    if (!once(button)) {
      return;
    }
    button.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      setChromeState({ tabMenuSheetId: button.dataset.sheetTab ?? null });
      applyChromeState();
    });
  });
}

function bindHistoryAndZoom(root: ParentNode): void {
  root.querySelectorAll<HTMLButtonElement>("[data-history]").forEach((button) => {
    if (!once(button)) {
      return;
    }
    button.addEventListener("click", () => {
      const facts = historyFacts.peek();
      const key = button.dataset.history === "redo" ? "redo" : "undo";
      const chord = new KeyboardEvent("keydown", { key: "z", ctrlKey: true, shiftKey: key === "redo", bubbles: true });
      if (facts) {
        window.dispatchEvent(chord);
      }
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-zoom-step]").forEach((button) => {
    if (!once(button)) {
      return;
    }
    button.addEventListener("click", () => {
      cameraApi.peek()?.step(button.dataset.zoomStep === "1" ? 1 : -1);
      refreshZoomReadout();
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-zoom-choice]").forEach((button) => {
    if (!once(button)) {
      return;
    }
    button.addEventListener("click", () => {
      applyZoomChoice(button.dataset.zoomChoice ?? "");
      setChromeState({ flyout: null });
      applyChromeState();
      refreshZoomReadout();
    });
  });
}

function bindSnapAndTools(root: ParentNode): void {
  root.querySelectorAll<HTMLButtonElement>("[data-snap-toggle]").forEach((button) => {
    if (!once(button)) {
      return;
    }
    button.addEventListener("click", () => {
      const next = !statusFacts.get().snapOn;
      statusFacts.set({ ...statusFacts.get(), snapOn: next });
      document.querySelectorAll<HTMLElement>("[data-snap-toggle]").forEach((node) => {
        node.setAttribute("aria-pressed", String(next));
        node.setAttribute("title", `Snap ${next ? "on" : "off"} · hold Shift to constrain to 15°`);
        if (node.classList.contains("status-btn")) {
          node.textContent = `Snap ${next ? "on" : "off"}`;
        }
      });
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-lasso]").forEach((button) => {
    if (!once(button)) {
      return;
    }
    button.addEventListener("click", () => {
      armTool.peek()?.("select");
      activeTool.set("select");
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-focus-stencil]").forEach((button) => {
    if (!once(button)) {
      return;
    }
    button.addEventListener("click", () => {
      setChromeState({ leftRailOpen: true });
      applyChromeState();
      document.querySelector<HTMLInputElement>("[data-stencil-search]")?.focus();
    });
  });
}

function bindPhone(root: ParentNode): void {
  root.querySelectorAll<HTMLButtonElement>("[data-phone-stop]").forEach((button) => {
    if (!once(button)) {
      return;
    }
    button.addEventListener("click", () => {
      const stop = button.dataset.phoneStop as PhoneStop | undefined;
      if (!stop) {
        return;
      }
      if (stop === "file") {
        setChromeState({ phoneStop: null });
        applyChromeState();
        document.querySelector<HTMLButtonElement>("[data-toggle-chrome='file']")?.click();
        return;
      }
      setChromeState({ phoneStop: chromeState().phoneStop === stop ? null : stop });
      applyChromeState();
    });
  });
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
      if (event.key === "Escape" && closeTopChromeLayer()) {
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

export function bindAppFrame(root: ParentNode = document): void {
  adoptHistoryFromEntry();
  forwardClicks(root);
  bindRails(root);
  bindFlyouts(root);
  bindHistoryAndZoom(root);
  bindSnapAndTools(root);
  bindPhone(root);
  bindKeys();
  applyChromeState(root);
}

/** Forgets which nodes are bound. `main.ts` throws the old DOM away each paint. */
export function resetChromeBindings(): void {
  bound = new WeakSet();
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

  adoptStencilRail(frame);
  frame.classList.toggle("is-left-closed", !state.leftRailOpen);
  frame.classList.toggle("is-right-closed", !state.rightRailOpen);
  frame.dataset.phoneOpen = state.phoneStop ?? "";

  frame.querySelectorAll<HTMLElement>("[data-flyout]").forEach((button) => {
    const name = button.dataset.flyout;
    const open = name !== undefined && name === state.flyout;
    button.setAttribute("aria-expanded", String(open));
    const popover = button.parentElement?.querySelector<HTMLElement>(":scope > .flyout");
    if (popover) {
      popover.hidden = !open;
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
  const same = frame.dataset.deskInset === `${left},${right}`;
  frame.dataset.deskInset = `${left},${right}`;
  frame.style.setProperty("--desk-inset-left", `${left}px`);
  frame.style.setProperty("--desk-inset-right", `${right}px`);
  if (!same) {
    frame.dispatchEvent(new CustomEvent("plot:desk-inset", { detail: { left, right }, bubbles: true }));
  }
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
 * `main.ts` still emits the Stencil as a sibling of the frame. Moving the one
 * element keeps every listener `stencil.ts` bound a moment ago, where a second
 * render would have dropped them. See `docs/ui/integration-requests/w1.md`.
 */
function adoptStencilRail(frame: HTMLElement): void {
  const slot = regionElement("left-rail", frame);
  const rail = frame.ownerDocument.querySelector<HTMLElement>("[data-stencil]");
  if (!slot || !rail || rail.parentElement === slot) {
    return;
  }
  slot.append(rail);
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
