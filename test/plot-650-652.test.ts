import { afterEach, describe, expect, it, vi } from "vitest";
import { createProject, type PlotAction } from "../src/document/index.ts";
import { searchCommands } from "../src/shell/command-registry.ts";
import { projectWindowHtml } from "../src/shell/project-window.ts";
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
});
