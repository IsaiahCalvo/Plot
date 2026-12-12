import { afterEach, describe, expect, it, vi } from "vitest";
import { createProject, type PlotAction } from "../src/document/index.ts";
import { chromeState, resetChromeState, setChromeState } from "../src/shell/chrome-state.ts";
import { runCommand, searchCommands } from "../src/shell/command-registry.ts";
import { projectWindowHtml } from "../src/shell/project-window.ts";
import { closeRailLayers } from "../src/shell/rail-more.ts";
import { panelAction, renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { settingCommands } from "../src/shell/setting-commands.ts";

vi.mock("../src/shell/float.ts", () => ({ placeFloating: async () => {} }));

class FakeClassList {
  private readonly set = new Set<string>();
  add(...names: string[]): void {
    for (const n of names) if (n) this.set.add(n);
  }
  remove(...names: string[]): void {
    for (const n of names) this.set.delete(n);
  }
  toggle(name: string, force?: boolean): boolean {
    const on = force === undefined ? !this.set.has(name) : force;
    if (on) this.set.add(name);
    else this.set.delete(name);
    return on;
  }
  contains(name: string): boolean {
    return this.set.has(name);
  }
}

class FakeElement {
  readonly tagName: string;
  id = "";
  className = "";
  hidden = false;
  textContent = "";
  isConnected = true;
  parentElement: FakeElement | null = null;
  children: FakeElement[] = [];
  readonly dataset: Record<string, string | undefined> = {};
  readonly attrs = new Map<string, string>();
  readonly classList = new FakeClassList();
  readonly style: Record<string, string> = {};
  private readonly listeners = new Map<string, { fn: (e: unknown) => void; once: boolean }[]>();

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  get nextElementSibling(): FakeElement | null {
    if (!this.parentElement) return null;
    const i = this.parentElement.children.indexOf(this);
    return i >= 0 ? (this.parentElement.children[i + 1] ?? null) : null;
  }

  append(...nodes: FakeElement[]): void {
    for (const node of nodes) {
      node.parentElement = this;
      node.isConnected = true;
      this.children.push(node);
    }
  }

  after(node: FakeElement): void {
    if (!this.parentElement) return;
    const i = this.parentElement.children.indexOf(this);
    if (i < 0) return;
    node.parentElement = this.parentElement;
    node.isConnected = true;
    this.parentElement.children.splice(i + 1, 0, node);
  }

  remove(): void {
    if (!this.parentElement) return;
    const i = this.parentElement.children.indexOf(this);
    if (i >= 0) this.parentElement.children.splice(i, 1);
    this.parentElement = null;
    this.isConnected = false;
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }
  toggleAttribute(name: string, force?: boolean): boolean {
    const on = force === undefined ? !this.attrs.has(name) : force;
    if (on) this.attrs.set(name, "");
    else this.attrs.delete(name);
    return on;
  }

  addEventListener(type: string, fn: (e: unknown) => void, opts?: boolean | { once?: boolean }): void {
    const once = typeof opts === "object" && Boolean(opts.once);
    const list = this.listeners.get(type) ?? [];
    list.push({ fn, once });
    this.listeners.set(type, list);
  }
  removeEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(type, list.filter((item) => item.fn !== fn));
  }
  dispatch(type: string, event: Record<string, unknown>): void {
    const list = [...(this.listeners.get(type) ?? [])];
    for (const item of list) {
      if (item.once) this.removeEventListener(type, item.fn);
      item.fn(event);
    }
  }

  matches(selector: string): boolean {
    for (const part of selector.split(",").map((s) => s.trim())) {
      if (part === ".pp-row" && (this.classList.contains("pp-row") || this.className.split(/\s+/).includes("pp-row"))) return true;
      if (part === ".pp-error" && (this.classList.contains("pp-error") || this.className.split(/\s+/).includes("pp-error"))) return true;
      if (part === '[aria-modal="true"]' && this.attrs.get("aria-modal") === "true") return true;
      if (part === '[role="dialog"]' && this.attrs.get("role") === "dialog") return true;
    }
    return false;
  }

  closest(selector: string): FakeElement | null {
    let cur: FakeElement | null = this;
    while (cur) {
      if (cur.matches(selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  querySelectorAll(selector: string): FakeElement[] {
    const out: FakeElement[] = [];
    const walk = (node: FakeElement): void => {
      for (const child of node.children) {
        if (child.matches(selector)) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }

  getBoundingClientRect(): { left: number; top: number; right: number; bottom: number; width: number; height: number } {
    return { left: 0, top: 0, right: 100, bottom: 24, width: 100, height: 24 };
  }

  focus(): void {}
  blur(): void {}
  select(): void {}
}

class FakeInput extends FakeElement {
  value = "";
  defaultValue = "";
  readOnly = false;
  disabled = false;
  constructor() {
    super("input");
  }
}

class FakeTextArea extends FakeElement {
  value = "";
  defaultValue = "";
  constructor() {
    super("textarea");
  }
}

class FakeSelect extends FakeElement {
  value = "";
  constructor() {
    super("select");
  }
}

function mountPanelHarness() {
  const prev = {
    document: (globalThis as Record<string, unknown>).document,
    window: (globalThis as Record<string, unknown>).window,
    Element: (globalThis as Record<string, unknown>).Element,
    HTMLElement: (globalThis as Record<string, unknown>).HTMLElement,
    HTMLInputElement: (globalThis as Record<string, unknown>).HTMLInputElement,
    HTMLTextAreaElement: (globalThis as Record<string, unknown>).HTMLTextAreaElement,
    HTMLSelectElement: (globalThis as Record<string, unknown>).HTMLSelectElement,
    MutationObserver: (globalThis as Record<string, unknown>).MutationObserver,
    ResizeObserver: (globalThis as Record<string, unknown>).ResizeObserver,
    CSS: (globalThis as Record<string, unknown>).CSS,
    requestAnimationFrame: (globalThis as Record<string, unknown>).requestAnimationFrame,
    getComputedStyle: (globalThis as Record<string, unknown>).getComputedStyle,
    panelMark: (globalThis as Record<string, unknown>).__plotPanelGrid,
  };

  const body = new FakeElement("body");
  const modal = new FakeElement("div");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("role", "dialog");
  const section = new FakeElement("div");
  body.append(modal);
  modal.append(section);

  const docListeners = new Map<string, ((e: unknown) => void)[]>();
  const inputs: FakeInput[] = [];
  const timers = new Map<number, () => void>();
  let nextTimer = 1;

  const fakeDoc = {
    body,
    activeElement: null as FakeElement | null,
    createElement: (tag: string) => new FakeElement(tag),
    addEventListener: (type: string, fn: (e: unknown) => void) => {
      const list = docListeners.get(type) ?? [];
      list.push(fn);
      docListeners.set(type, list);
    },
    querySelector: (selector: string) => {
      if (selector.includes("field-tip")) return body.children.find((c) => c.className.includes("field-tip")) ?? null;
      return null;
    },
    querySelectorAll: (selector: string) => {
      if (selector.includes("data-pp-edit")) return inputs;
      return body.querySelectorAll(selector);
    },
  };

  const fakeStyle = () => ({ position: "static", overflow: "visible", overflowX: "visible", overflowY: "visible", display: "block", transform: "none" });
  const fakeWin = {
    document: fakeDoc,
    addEventListener: () => {},
    removeEventListener: () => {},
    getComputedStyle: fakeStyle,
    setTimeout: (fn: () => void) => {
      const id = nextTimer++;
      timers.set(id, fn);
      return id;
    },
    clearTimeout: (id?: number) => {
      if (id !== undefined) timers.delete(id);
    },
    innerWidth: 1280,
    innerHeight: 800,
  };

  const fakeObserver = class {
    observe(): void {}
    disconnect(): void {}
    unobserve(): void {}
  };
  (globalThis as Record<string, unknown>).document = fakeDoc;
  (globalThis as Record<string, unknown>).window = fakeWin;
  (globalThis as Record<string, unknown>).Element = FakeElement;
  (globalThis as Record<string, unknown>).HTMLElement = FakeElement;
  (globalThis as Record<string, unknown>).HTMLInputElement = FakeInput;
  (globalThis as Record<string, unknown>).HTMLTextAreaElement = FakeTextArea;
  (globalThis as Record<string, unknown>).HTMLSelectElement = FakeSelect;
  (globalThis as Record<string, unknown>).MutationObserver = fakeObserver;
  (globalThis as Record<string, unknown>).ResizeObserver = fakeObserver;
  (globalThis as Record<string, unknown>).CSS = { escape: (s: string) => s };
  (globalThis as Record<string, unknown>).requestAnimationFrame = () => 0;
  (globalThis as Record<string, unknown>).getComputedStyle = fakeStyle;
  delete (globalThis as Record<string, unknown>).__plotPanelGrid;

  const sent: { action: PlotAction; done: string }[] = [];
  const stopAction = panelAction.provide((action, done) => {
    sent.push({ action, done });
    return undefined;
  });

  // Installs selection-panel's document listeners onto our fake document.
  renderSelectionSectionHtml({ document: createProject({ name: "Allowances" }), sheet: null, tool: "select" });

  const addAllowanceField = (key: string, initial = ""): { row: FakeElement; input: FakeInput } => {
    const row = new FakeElement("div");
    row.className = "pp-row";
    const input = new FakeInput();
    input.dataset.ppEdit = "cable-allowance";
    input.dataset.allowanceKey = key;
    input.dataset.ppWas = initial;
    input.dataset.ppSent = initial;
    input.value = initial;
    row.append(input);
    section.append(row);
    inputs.push(input);
    return { row, input };
  };

  const pressKey = (target: FakeInput, key: string): void => {
    const event = { key, target, isComposing: false, altKey: false, shiftKey: false, preventDefault() {}, stopPropagation() {} };
    for (const fn of docListeners.get("keydown") ?? []) fn(event);
  };

  const tipEl = (): FakeElement | null => body.children.find((c) => c.className.includes("field-tip")) ?? null;

  const cleanup = (): void => {
    tipEl()?.remove();
    stopAction();
    (globalThis as Record<string, unknown>).document = prev.document;
    (globalThis as Record<string, unknown>).window = prev.window;
    (globalThis as Record<string, unknown>).Element = prev.Element;
    (globalThis as Record<string, unknown>).HTMLElement = prev.HTMLElement;
    (globalThis as Record<string, unknown>).HTMLInputElement = prev.HTMLInputElement;
    (globalThis as Record<string, unknown>).HTMLTextAreaElement = prev.HTMLTextAreaElement;
    (globalThis as Record<string, unknown>).HTMLSelectElement = prev.HTMLSelectElement;
    (globalThis as Record<string, unknown>).MutationObserver = prev.MutationObserver;
    (globalThis as Record<string, unknown>).ResizeObserver = prev.ResizeObserver;
    (globalThis as Record<string, unknown>).CSS = prev.CSS;
    (globalThis as Record<string, unknown>).requestAnimationFrame = prev.requestAnimationFrame;
    (globalThis as Record<string, unknown>).getComputedStyle = prev.getComputedStyle;
    if (prev.panelMark === undefined) delete (globalThis as Record<string, unknown>).__plotPanelGrid;
    else (globalThis as Record<string, unknown>).__plotPanelGrid = prev.panelMark;
  };

  return { section, sent, addAllowanceField, pressKey, tipEl, cleanup };
}

let activeCleanup: (() => void) | null = null;
afterEach(() => {
  activeCleanup?.();
  activeCleanup = null;
});

describe("#650 and #651: cable-allowance refusal clearing and plain-English copy", () => {
  it("clears Ceiling height's invalid state and tip when Enter confirms blank after a refusal (#650)", () => {
    const h = mountPanelHarness();
    activeCleanup = h.cleanup;
    const { input } = h.addAllowanceField("ceilingFt", "");

    // Step 3-4: type 2 and press Enter -> field refuses, restores blank, turns red, shows tip.
    input.value = "2";
    h.pressKey(input, "Enter");

    expect(input.value).toBe("");
    expect(input.classList.contains("is-invalid")).toBe(true);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(h.section.querySelectorAll(".pp-error")).toHaveLength(1);
    expect(h.tipEl()?.hidden).toBe(false);
    expect(h.tipEl()?.textContent).toBe("Type a number from 6 to 60, or leave it blank for Plot's default");
    expect(h.sent).toHaveLength(0);

    // Step 5: field is blank; press Enter again -> red state, alert note, and tip all clear immediately.
    h.pressKey(input, "Enter");

    expect(input.classList.contains("is-invalid")).toBe(false);
    expect(input.getAttribute("aria-invalid")).toBeNull();
    expect(input.getAttribute("aria-describedby")).toBeNull();
    expect(h.section.querySelectorAll(".pp-error")).toHaveLength(0);
    expect(h.tipEl()?.hidden).toBe(true);
    expect(h.sent).toHaveLength(0);
  });

  it("uses 'Plot's default' in reset toasts and range refusal tips (#651)", () => {
    const h = mountPanelHarness();
    activeCleanup = h.cleanup;
    const { input: closet } = h.addAllowanceField("closetSlackFt", "");

    // Set Closet slack to 12 ft.
    closet.value = "12";
    h.pressKey(closet, "Enter");
    expect(h.sent[0]).toEqual({
      action: { type: "setCableAllowance", key: "closetSlackFt", value: 12 },
      done: "Closet slack set to 12 ft",
    });

    // Clear Closet slack back to Plot's default (after repaint updates data-pp-was to "12").
    closet.dataset.ppWas = "12";
    closet.value = "";
    h.pressKey(closet, "Enter");
    expect(h.sent[1]).toEqual({
      action: { type: "setCableAllowance", key: "closetSlackFt", value: null },
      done: "Closet slack is back to Plot's default",
    });

    // Out-of-range refusal tip ends with "Plot's default", not mid-phrase "Plot's".
    closet.value = "999";
    h.pressKey(closet, "Enter");
    expect(h.tipEl()?.textContent).toBe("Type a number from 0 to 50, or leave it blank for Plot's default");
    expect(h.section.querySelectorAll(".pp-error")[0]?.textContent).toContain("leave it blank for Plot's default");
  });
});

describe("#652: Search finds all five cable-allowance settings in Project settings", () => {
  const EXPECTED = [
    { query: "closet slack", id: "setting:project-closet-slack", label: "Closet slack", key: "closetSlackFt" },
    { query: "device slack", id: "setting:project-device-slack", label: "Device slack", key: "deviceSlackFt" },
    { query: "ceiling height", id: "setting:project-ceiling-height", label: "Ceiling height", key: "ceilingFt" },
    { query: "floor height", id: "setting:project-floor-height", label: "Floor height", key: "floorToFloorFt" },
    { query: "waste", id: "setting:project-cable-waste", label: "Extra for waste", key: "wastePct" },
  ] as const;

  it("registers a setting command for each allowance field and surfaces it in searchCommands", () => {
    const commands = settingCommands();
    for (const item of EXPECTED) {
      const cmd = commands.find((c) => c.id === item.id);
      expect(cmd, `missing setting command ${item.id}`).toBeDefined();
      expect(cmd!.label).toBe(item.label);

      const hits = searchCommands(item.query, 10);
      expect(hits.map((c) => c.id), `query "${item.query}" did not find ${item.id}`).toContain(item.id);
    }
  });

  it("targets the exact data-allowance-key inputs rendered in Project settings", () => {
    const html = projectWindowHtml(createProject({ name: "FindAllow" }));
    expect(html).toContain("data-project-window");
    for (const item of EXPECTED) {
      expect(html).toContain(`data-allowance-key="${item.key}"`);
    }
  });

  function mountSearchPhoneHarness(phone: boolean) {
    const prev = {
      document: (globalThis as Record<string, unknown>).document,
      window: (globalThis as Record<string, unknown>).window,
      CSS: (globalThis as Record<string, unknown>).CSS,
      requestAnimationFrame: (globalThis as Record<string, unknown>).requestAnimationFrame,
    };

    resetChromeState();
    closeRailLayers();

    class SearchNode {
      readonly tag: string;
      hidden = false;
      offsetTop = 0;
      parentElement: SearchNode | null = null;
      readonly children: SearchNode[] = [];
      readonly dataset: Record<string, string | undefined> = {};
      readonly attrs = new Map<string, string>();
      readonly classList = new FakeClassList();
      readonly style = {
        values: new Map<string, string>(),
        setProperty(k: string, v: string) {
          this.values.set(k, v);
        },
      };

      constructor(tag: string) {
        this.tag = tag.toLowerCase();
      }

      append(...nodes: SearchNode[]): void {
        for (const n of nodes) {
          n.parentElement = this;
          this.children.push(n);
        }
      }

      setAttribute(name: string, value: string): void {
        this.attrs.set(name, value);
      }
      getAttribute(name: string): string | null {
        return this.attrs.get(name) ?? null;
      }
      removeAttribute(name: string): void {
        this.attrs.delete(name);
      }

      matches(selector: string): boolean {
        const parts = selector.split(",").map((s) => s.trim());
        return parts.some((part) => this.matchesSingle(part));
      }

      private matchesSingle(sel: string): boolean {
        if (sel.startsWith(":is(") && sel.endsWith(")")) {
          return this.matches(sel.slice(4, -1));
        }
        if (sel === "input" || sel === "input:not([readonly])") return this.tag === "input";
        if (sel === "select") return this.tag === "select";
        if (sel === "textarea") return this.tag === "textarea";
        if (sel === "button") return this.tag === "button";
        if (sel === "button:not([data-rail-close])") return this.tag === "button" && !this.attrs.has("data-rail-close");
        if (sel === ".is-phone") return this.classList.contains("is-phone");
        if (sel === ".region-right-rail") return this.classList.contains("region-right-rail");
        if (sel === ".props-panel") return this.classList.contains("props-panel");
        if (sel === ".rw-window") return this.classList.contains("rw-window");
        if (sel === ".pp-row") return this.classList.contains("pp-row");
        if (sel === ".pp-sect") return this.classList.contains("pp-sect");
        if (sel === "[data-app-frame]") return this.attrs.has("data-app-frame");
        if (sel === "[data-left-panel-host]") return this.attrs.has("data-left-panel-host");
        if (sel === "[data-project-window]") return this.attrs.has("data-project-window");
        if (sel === "[data-pc-rounding]") return this.attrs.has("data-pc-rounding");
        if (sel === "[data-rail-window]") return this.attrs.has("data-rail-window");
        if (sel === "[data-rail-window-pop]") return this.dataset.railWindowPop !== undefined;
        if (sel === "[data-rail-more-pop]") return this.dataset.railMorePop !== undefined;
        if (sel === "[data-rail-more]") return this.dataset.railMore !== undefined;
        if (sel === "[data-autofocus]") return this.attrs.has("data-autofocus");
        const popMatch = /^\[data-rail-window-pop="([^"]+)"\]$/.exec(sel);
        if (popMatch) return this.dataset.railWindowPop === popMatch[1];
        const allowMatch = /^\[data-allowance-key="([^"]+)"\]$/.exec(sel);
        if (allowMatch) return this.dataset.allowanceKey === allowMatch[1];
        const editMatch = /^\[data-pp-edit="([^"]+)"\]$/.exec(sel);
        if (editMatch) return this.dataset.ppEdit === editMatch[1];
        return false;
      }

      closest(selector: string): SearchNode | null {
        let cur: SearchNode | null = this;
        while (cur) {
          if (cur.matches(selector)) return cur;
          cur = cur.parentElement;
        }
        return null;
      }

      querySelectorAll(selector: string): SearchNode[] {
        const tokens = selector.trim().split(/\s+/);
        if (tokens.length === 2) {
          const [ancestor, descendant] = tokens;
          if (!ancestor || !descendant) return [];
          const out: SearchNode[] = [];
          for (const parent of this.querySelectorAll(ancestor)) {
            out.push(...parent.querySelectorAll(descendant));
          }
          return out;
        }
        const out: SearchNode[] = [];
        const walk = (node: SearchNode): void => {
          for (const child of node.children) {
            if (child.matches(selector)) out.push(child);
            walk(child);
          }
        };
        walk(this);
        return out;
      }

      querySelector(selector: string): SearchNode | null {
        return this.querySelectorAll(selector)[0] ?? null;
      }

      focus(): void {
        // Mirror browser behavior: elements inside hidden ancestors or a closed phone right rail cannot take focus.
        let cur: SearchNode | null = this;
        while (cur) {
          if (cur.hidden) return;
          if (cur.classList.contains("region-right-rail") && frame.classList.contains("is-phone") && frame.dataset.phoneOpen !== "props") {
            return;
          }
          cur = cur.parentElement;
        }
        fakeDoc.activeElement = this;
      }
    }

    const root = new SearchNode("body");
    const frame = new SearchNode("div");
    frame.setAttribute("data-app-frame", "");
    frame.classList.add(phone ? "is-phone" : "is-wide");
    frame.dataset.breakpoint = phone ? "phone" : "wide";
    frame.dataset.phoneOpen = "";

    const leftHost = new SearchNode("div");
    leftHost.setAttribute("data-left-panel-host", "");
    leftHost.hidden = true;

    const rightRail = new SearchNode("div");
    rightRail.classList.add("region-right-rail");
    const propsPanel = new SearchNode("aside");
    propsPanel.classList.add("props-panel");

    const sheetRow = new SearchNode("div");
    sheetRow.classList.add("pp-row");
    const sheetName = new SearchNode("input");
    sheetName.dataset.ppEdit = "sheet-name";
    sheetRow.append(sheetName);

    const projectPop = new SearchNode("div");
    projectPop.dataset.railWindowPop = "project";
    projectPop.hidden = true;
    const projectWin = new SearchNode("div");
    projectWin.classList.add("rw-window");
    const projectBody = new SearchNode("div");
    projectBody.setAttribute("data-project-window", "");

    const projectNameRow = new SearchNode("div");
    projectNameRow.classList.add("pp-row");
    const projectName = new SearchNode("input");
    projectName.dataset.ppEdit = "project-name";
    projectNameRow.append(projectName);

    const roundingRow = new SearchNode("div");
    roundingRow.classList.add("pp-row");
    const rounding = new SearchNode("select");
    rounding.setAttribute("data-pc-rounding", "");
    roundingRow.append(rounding);

    projectBody.append(projectNameRow, roundingRow);

    const allowanceInputs = new Map<string, SearchNode>();
    for (const item of EXPECTED) {
      const row = new SearchNode("div");
      row.classList.add("pp-row");
      const input = new SearchNode("input");
      input.dataset.allowanceKey = item.key;
      row.append(input);
      projectBody.append(row);
      allowanceInputs.set(item.key, input);
    }

    projectWin.append(projectBody);
    projectPop.append(projectWin);
    propsPanel.append(sheetRow, projectPop);
    rightRail.append(propsPanel);
    frame.append(leftHost, rightRail);
    root.append(frame);

    const rafQueue: (() => void)[] = [];
    const dispatchedEvents: string[] = [];

    const fakeDoc = {
      activeElement: null as SearchNode | null,
      querySelector: (selector: string) => root.querySelector(selector),
      querySelectorAll: (selector: string) => root.querySelectorAll(selector),
    };
    const fakeWin = {
      innerWidth: phone ? 390 : 1280,
      innerHeight: phone ? 625 : 800,
      setTimeout: () => 0,
      clearTimeout: () => {},
      dispatchEvent: (event: { type?: string }) => {
        if (event?.type) dispatchedEvents.push(event.type);
        return true;
      },
    };

    (globalThis as Record<string, unknown>).document = fakeDoc;
    (globalThis as Record<string, unknown>).window = fakeWin;
    (globalThis as Record<string, unknown>).CSS = { escape: (s: string) => s };
    (globalThis as Record<string, unknown>).requestAnimationFrame = (cb: () => void) => {
      rafQueue.push(cb);
      return rafQueue.length;
    };

    const flushRaf = (): void => {
      while (rafQueue.length > 0) {
        rafQueue.shift()!();
      }
    };

    const cleanup = (): void => {
      closeRailLayers();
      resetChromeState();
      (globalThis as Record<string, unknown>).document = prev.document;
      (globalThis as Record<string, unknown>).window = prev.window;
      (globalThis as Record<string, unknown>).CSS = prev.CSS;
      (globalThis as Record<string, unknown>).requestAnimationFrame = prev.requestAnimationFrame;
    };

    return { frame, leftHost, projectPop, projectWin, sheetName, rounding, allowanceInputs, fakeDoc, dispatchedEvents, flushRaf, cleanup };
  }

  it("opens the Properties drawer and Project settings and focuses each allowance field on phone when the drawer is closed (#652)", () => {
    const h = mountSearchPhoneHarness(true);
    activeCleanup = h.cleanup;

    for (const item of EXPECTED) {
      closeRailLayers();
      setChromeState({ phoneStop: null });
      h.frame.dataset.phoneOpen = "";
      h.fakeDoc.activeElement = null;

      const hit = searchCommands(item.query, 10).find((c) => c.id === item.id);
      expect(hit, `expected search hit for ${item.query}`).toBeDefined();
      expect(runCommand(hit!)).toBe(true);
      h.flushRaf();

      expect(chromeState().phoneStop).toBe("props");
      expect(h.frame.dataset.phoneOpen).toBe("props");
      expect(h.projectPop.hidden).toBe(false);
      expect(h.projectWin.getAttribute("aria-modal")).toBe("true");
      expect(h.fakeDoc.activeElement).toBe(h.allowanceInputs.get(item.key));
    }
    expect(h.dispatchedEvents).toContain("plot:phone-drawer");
  });

  it("also reveals the Properties drawer on phone for existing Project settings and direct rail spots, and leaves desktop phoneStop untouched", () => {
    const phone = mountSearchPhoneHarness(true);
    activeCleanup = phone.cleanup;

    // Simulate Layers drawer open before Search picks an existing Project setting (Cable length rounding).
    setChromeState({ phoneStop: "layers" });
    phone.leftHost.hidden = false;
    phone.frame.dataset.phoneOpen = "layers";
    const roundingCmd = searchCommands("cable length rounding", 10).find((c) => c.id === "setting:project-rounding");
    expect(roundingCmd).toBeDefined();
    expect(runCommand(roundingCmd!)).toBe(true);
    phone.flushRaf();
    expect(chromeState().phoneStop).toBe("props");
    expect(phone.frame.dataset.phoneOpen).toBe("props");
    expect(phone.leftHost.hidden).toBe(true);
    expect(phone.projectPop.hidden).toBe(false);
    expect(phone.fakeDoc.activeElement).toBe(phone.rounding);

    // Direct right-rail spot (Page name) also opens the phone Properties drawer and focuses the input.
    closeRailLayers();
    setChromeState({ phoneStop: null });
    phone.frame.dataset.phoneOpen = "";
    phone.fakeDoc.activeElement = null;
    const sheetCmd = searchCommands("page name", 10).find((c) => c.id === "setting:sheet-name");
    expect(sheetCmd).toBeDefined();
    expect(runCommand(sheetCmd!)).toBe(true);
    phone.flushRaf();
    expect(chromeState().phoneStop).toBe("props");
    expect(phone.frame.dataset.phoneOpen).toBe("props");
    expect(phone.fakeDoc.activeElement).toBe(phone.sheetName);

    phone.cleanup();
    activeCleanup = null;

    // Desktop should open Project settings and focus Ceiling height without setting phoneStop.
    const desktop = mountSearchPhoneHarness(false);
    activeCleanup = desktop.cleanup;
    const ceilingCmd = searchCommands("ceiling height", 10).find((c) => c.id === "setting:project-ceiling-height");
    expect(ceilingCmd).toBeDefined();
    expect(runCommand(ceilingCmd!)).toBe(true);
    desktop.flushRaf();
    expect(chromeState().phoneStop).toBeNull();
    expect(desktop.frame.dataset.phoneOpen).toBe("");
    expect(desktop.projectPop.hidden).toBe(false);
    expect(desktop.fakeDoc.activeElement).toBe(desktop.allowanceInputs.get("ceilingFt"));
  });
});
