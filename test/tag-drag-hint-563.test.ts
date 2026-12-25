import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { historyLabel } from "../src/document/history.ts";
import type { PlotSelection } from "../src/document/model.ts";
import { bindDeviceDrag } from "../src/sheet/device-drag.ts";
import {
  noteFromToastHtml,
  removeToastNoteElement,
  renderToastHtml,
  TAG_ONLY_MOVE_HINT,
  TAG_ONLY_MOVE_HINT_MS,
} from "../src/shell/status-strip.ts";

class FakeTarget {
  private listeners = new Map<string, Set<{ fn: (event: unknown) => void; capture: boolean }>>();

  addEventListener(type: string, fn: (event: unknown) => void, opts?: boolean | AddEventListenerOptions): void {
    const capture = typeof opts === "boolean" ? opts : Boolean(opts?.capture);
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add({ fn, capture });
  }

  removeEventListener(type: string, fn: (event: unknown) => void, opts?: boolean | EventListenerOptions): void {
    const capture = typeof opts === "boolean" ? opts : Boolean(opts?.capture);
    const set = this.listeners.get(type);
    if (!set) return;
    for (const entry of [...set]) {
      if (entry.fn === fn && entry.capture === capture) set.delete(entry);
    }
  }

  dispatch(type: string, event: Record<string, unknown>): void {
    const set = this.listeners.get(type);
    if (!set) return;
    for (const entry of [...set]) entry.fn(event);
  }
}

class FakeEl extends FakeTarget {
  readonly dataset: Record<string, string> = {};
  readonly style: Record<string, string> = {};
  readonly classList: {
    contains: (cls: string) => boolean;
    add: (cls: string) => void;
    remove: (cls: string) => void;
    toggle: (cls: string, force?: boolean) => boolean;
  };
  private classes: Set<string>;
  private attrs = new Map<string, string>();
  parentElement: FakeEl | null = null;
  children: FakeEl[] = [];

  constructor(opts: { classes?: string[]; attrs?: Record<string, string>; dataset?: Record<string, string> } = {}) {
    super();
    this.classes = new Set(opts.classes ?? []);
    this.classList = {
      contains: (cls) => this.classes.has(cls),
      add: (cls) => { this.classes.add(cls); },
      remove: (cls) => { this.classes.delete(cls); },
      toggle: (cls, force) => {
        const on = force ?? !this.classes.has(cls);
        if (on) this.classes.add(cls);
        else this.classes.delete(cls);
        return on;
      },
    };
    for (const [k, v] of Object.entries(opts.attrs ?? {})) this.attrs.set(k, v);
    Object.assign(this.dataset, opts.dataset ?? {});
  }

  get childElementCount(): number {
    return this.children.length;
  }

  get isConnected(): boolean {
    return true;
  }

  getAttributeNames(): string[] {
    return [...this.attrs.keys()];
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }

  cloneNode(): FakeEl {
    return new FakeEl({
      classes: [...this.classes],
      attrs: Object.fromEntries(this.attrs),
      dataset: { ...this.dataset },
    });
  }

  after(...nodes: FakeEl[]): void {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx < 0) return;
    for (const n of nodes) n.parentElement = this.parentElement;
    this.parentElement.children.splice(idx + 1, 0, ...nodes);
  }

  append(...nodes: FakeEl[]): void {
    for (const n of nodes) {
      n.parentElement = this;
      this.children.push(n);
    }
  }

  prepend(...nodes: FakeEl[]): void {
    for (const n of nodes.reverse()) {
      n.parentElement = this;
      this.children.unshift(n);
    }
  }

  remove(): void {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx >= 0) this.parentElement.children.splice(idx, 1);
    this.parentElement = null;
  }

  toggleAttribute(name: string, force?: boolean): boolean {
    const on = force ?? !this.attrs.has(name);
    if (on) this.attrs.set(name, "");
    else this.attrs.delete(name);
    return on;
  }

  matches(selector: string): boolean {
    return selector.split(",").some((part) => {
      const s = part.trim();
      if (s === ".device-mark[data-device-id]") return this.classes.has("device-mark") && Boolean(this.dataset.deviceId);
      if (s === ".device-label") return this.classes.has("device-label");
      if (s === ".figure-svg") return this.classes.has("figure-svg");
      if (s === ".handle-pad") return this.classes.has("handle-pad");
      if (s === "[data-status-note]") return this.attrs.has("data-status-note");
      if (s === "[data-status-warning]") return this.attrs.has("data-status-warning");
      const attrMatch = s.match(/^\[([a-z0-9-]+)\]$/i);
      if (attrMatch) return this.attrs.has(attrMatch[1]!);
      if (s.startsWith(".")) return this.classes.has(s.slice(1));
      return false;
    });
  }

  closest(selector: string): FakeEl | null {
    let cur: FakeEl | null = this;
    while (cur) {
      if (cur.matches(selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  querySelector(selector: string): FakeEl | null {
    for (const child of this.children) {
      if (child.matches(selector)) return child;
      const deep = child.querySelector(selector);
      if (deep) return deep;
    }
    return null;
  }

  querySelectorAll(selector: string): FakeEl[] {
    const out: FakeEl[] = [];
    for (const child of this.children) {
      if (child.matches(selector)) out.push(child);
      out.push(...child.querySelectorAll(selector));
    }
    return out;
  }
}

/** Evaluates `toastWorthy` directly from `src/main.ts` so changes to its rules are tested live. */
function loadToastWorthy(): (message: string, kind: "ok" | "error") => boolean {
  const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
  const start = main.indexOf("function toastWorthy(");
  const end = main.indexOf("function selectedSheet(", start);
  const fnSrc = main.slice(start, end).replace(/:\s*(?:string|boolean|"ok"\s*\|\s*"error")/g, "");
  return new Function(`${fnSrc}; return toastWorthy;`)() as (message: string, kind: "ok" | "error") => boolean;
}

describe("Plot #563: dragging a device tag shows a visible hint that only the tag moved", () => {
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  const origElement = globalThis.Element;
  const origHTMLElement = globalThis.HTMLElement;
  const pendingTimers = new Set<ReturnType<typeof setTimeout>>();

  afterEach(() => {
    for (const id of pendingTimers) clearTimeout(id);
    pendingTimers.clear();
    vi.restoreAllMocks();
    if (origWindow === undefined) delete (globalThis as Record<string, unknown>).window;
    else (globalThis as Record<string, unknown>).window = origWindow;
    if (origDocument === undefined) delete (globalThis as Record<string, unknown>).document;
    else (globalThis as Record<string, unknown>).document = origDocument;
    if (origElement === undefined) delete (globalThis as Record<string, unknown>).Element;
    else (globalThis as Record<string, unknown>).Element = origElement;
    if (origHTMLElement === undefined) delete (globalThis as Record<string, unknown>).HTMLElement;
    else (globalThis as Record<string, unknown>).HTMLElement = origHTMLElement;
  });

  function setupDom() {
    const fakeWindow = new FakeTarget() as FakeTarget & {
      setTimeout: (fn: () => void, ms?: number) => ReturnType<typeof setTimeout>;
      clearTimeout: (id?: ReturnType<typeof setTimeout>) => void;
      dispatchEvent: () => boolean;
    };
    fakeWindow.setTimeout = (fn, ms) => {
      const id = setTimeout(() => {
        pendingTimers.delete(id);
        fn();
      }, ms);
      pendingTimers.add(id);
      return id;
    };
    fakeWindow.clearTimeout = (id) => {
      if (id !== undefined) pendingTimers.delete(id);
      clearTimeout(id);
    };
    fakeWindow.dispatchEvent = () => true;

    const viewport = new FakeEl({ classes: ["sheet-viewport"] });
    const deviceLayer = new FakeEl({ classes: ["device-layer"], attrs: { "data-device-layer": "" } });
    const mark = new FakeEl({ classes: ["device-mark"], dataset: { deviceId: "dev-c1" } });
    const figure = new FakeEl({ classes: ["figure-svg"] });
    const label = new FakeEl({ classes: ["device-label"] });
    mark.append(figure, label);
    deviceLayer.append(mark);
    viewport.append(deviceLayer);

    const fakeDocument = {
      documentElement: new FakeEl(),
      querySelector: (sel: string) => viewport.querySelector(sel),
      querySelectorAll: (sel: string) => viewport.querySelectorAll(sel),
      elementsFromPoint: () => [] as FakeEl[],
      createElement: () => new FakeEl(),
    };

    (globalThis as Record<string, unknown>).window = fakeWindow;
    (globalThis as Record<string, unknown>).document = fakeDocument;
    (globalThis as Record<string, unknown>).Element = FakeEl;
    (globalThis as Record<string, unknown>).HTMLElement = FakeEl;

    return { fakeWindow, viewport, mark, figure, label };
  }

  it("passes toastWorthy and stays visible for a comfortable 5-6s duration", () => {
    const toastWorthy = loadToastWorthy();
    expect(TAG_ONLY_MOVE_HINT_MS).toBeGreaterThanOrEqual(5000);
    expect(TAG_ONLY_MOVE_HINT_MS).toBeLessThanOrEqual(8000);
    expect(toastWorthy(TAG_ONLY_MOVE_HINT, "ok")).toBe(true);
    // Regression guard: the old PR #576 message started with "Moved" and was silently dropped.
    expect(toastWorthy("Moved tag only — device stayed at its spot", "ok")).toBe(false);
    expect(TAG_ONLY_MOVE_HINT.toLowerCase()).toContain("only");
    expect(TAG_ONLY_MOVE_HINT.toLowerCase()).toContain("moved");
    expect(TAG_ONLY_MOVE_HINT.toLowerCase()).toContain("symbol");
    expect(TAG_ONLY_MOVE_HINT.toLowerCase()).toContain("position x and y");
    // Ensure statusCopy's path-stripping regex leaves every word of TAG_ONLY_MOVE_HINT intact.
    expect(/\s+(?:\S*\\\S*|\/\S*|\S*[A-Za-z]\/\S*)/.test(TAG_ONLY_MOVE_HINT)).toBe(false);
  });

  it("triggers the tag-only hint on tag drag, and does NOT trigger it when moving the actual device", () => {
    const { fakeWindow, viewport, figure, label } = setupDom();
    const shownToasts: Array<{ message: string; durationMs: number }> = [];
    const movedDevices: string[][] = [];
    const selection: PlotSelection = { kind: "pick", sheetId: "B1", items: [{ kind: "device", id: "dev-c1" }] };

    const unbind = bindDeviceDrag({
      viewport: viewport as unknown as HTMLElement,
      selection,
      sheetId: "B1",
      zoom: () => 1,
      enabled: () => true,
      onMoveTag: () => {
        shownToasts.push({ message: TAG_ONLY_MOVE_HINT, durationMs: TAG_ONLY_MOVE_HINT_MS });
      },
      onMoveDevices: (ids) => {
        movedDevices.push([...ids]);
      },
    });

    // 1) Drag the device tag (.device-label): fires onMoveTag -> shows TAG_ONLY_MOVE_HINT.
    viewport.dispatch("pointerdown", {
      button: 0,
      shiftKey: false,
      pointerId: 1,
      pointerType: "mouse",
      clientX: 100,
      clientY: 100,
      target: label,
      preventDefault: () => {},
    });
    fakeWindow.dispatch("pointermove", {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 160,
      clientY: 70,
      shiftKey: false,
      preventDefault: () => {},
    });
    fakeWindow.dispatch("pointerup", {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 160,
      clientY: 70,
      shiftKey: false,
      preventDefault: () => {},
    });

    expect(shownToasts).toEqual([{ message: TAG_ONLY_MOVE_HINT, durationMs: TAG_ONLY_MOVE_HINT_MS }]);
    expect(movedDevices).toEqual([]);

    // 2) Drag the device symbol body (.figure-svg): fires onMoveDevices -> does NOT show tag-only hint.
    shownToasts.length = 0;
    viewport.dispatch("pointerdown", {
      button: 0,
      shiftKey: false,
      pointerId: 2,
      pointerType: "mouse",
      clientX: 200,
      clientY: 200,
      target: figure,
      preventDefault: () => {},
    });
    fakeWindow.dispatch("pointermove", {
      pointerId: 2,
      pointerType: "mouse",
      clientX: 260,
      clientY: 240,
      shiftKey: false,
      preventDefault: () => {},
    });
    fakeWindow.dispatch("pointerup", {
      pointerId: 2,
      pointerType: "mouse",
      clientX: 260,
      clientY: 240,
      shiftKey: false,
      preventDefault: () => {},
    });

    expect(movedDevices).toEqual([["dev-c1"]]);
    expect(shownToasts).toEqual([]);
    unbind();
  });

  it("renders the hint toast and cleans up empty .toast-stack on dismiss without touching sticky warnings", () => {
    const raw = `<p class="toast" data-kind="ok" role="status">${TAG_ONLY_MOVE_HINT}</p>`;
    const parsed = noteFromToastHtml(raw);
    expect(parsed).toEqual({ text: TAG_ONLY_MOVE_HINT, kind: "ok" });

    const html = renderToastHtml(parsed);
    expect(html).toContain('class="toast-stack"');
    expect(html).toContain("data-status-note");
    expect(html).toContain("data-toast-close");
    expect(html).toContain(TAG_ONLY_MOVE_HINT);

    // Dismissing the sole toast removes both [data-status-note] and the now-empty .toast-stack.
    const root = new FakeEl();
    const stack = new FakeEl({ classes: ["toast-stack"] });
    const note = new FakeEl({ classes: ["toast"], attrs: { "data-status-note": "" } });
    stack.append(note);
    root.append(stack);
    removeToastNoteElement(root as unknown as ParentNode);
    expect(root.querySelector("[data-status-note]")).toBeNull();
    expect(root.querySelector(".toast-stack")).toBeNull();

    // When a sticky warning is also present, only the transient note is removed and the warning stays.
    const stack2 = new FakeEl({ classes: ["toast-stack"] });
    const warn = new FakeEl({ classes: ["toast", "is-sticky"], attrs: { "data-status-warning": "" } });
    const note2 = new FakeEl({ classes: ["toast"], attrs: { "data-status-note": "" } });
    stack2.append(warn, note2);
    root.append(stack2);
    removeToastNoteElement(root as unknown as ParentNode);
    expect(root.querySelector("[data-status-note]")).toBeNull();
    expect(root.querySelector("[data-status-warning]")).toBe(warn);
    expect(root.querySelector(".toast-stack")).toBe(stack2);
  });

  it("wires moveTag to setStatus before render, keeps Undo Move tag, and preserves active toasts across background save", () => {
    const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    const moveTagSrc = main.slice(main.indexOf("function moveTag("), main.indexOf("function setShapePin("));
    const setStatusIdx = moveTagSrc.indexOf("setStatus(TAG_ONLY_MOVE_HINT, \"ok\", null, null, TAG_ONLY_MOVE_HINT_MS)");
    const renderIdx = moveTagSrc.indexOf("render();");
    expect(setStatusIdx).toBeGreaterThan(0);
    expect(renderIdx).toBeGreaterThan(setStatusIdx);
    expect(moveTagSrc).not.toContain("Moved tag only");

    const moveDevicesSrc = main.slice(main.indexOf("function moveDevices("), main.indexOf("function tagDropPreview("));
    expect(moveDevicesSrc).not.toContain("TAG_ONLY_MOVE_HINT");

    const writeOpenSrc = main.slice(main.indexOf("async function writeOpen("), main.indexOf("function openPrintPrompt("));
    expect(writeOpenSrc).toContain('okPrefix === "Saved" && (toastAction || (state.status && toastWorthy(state.status, state.statusKind)))');

    expect(historyLabel({ type: "setDeviceTag", deviceIds: ["dev-1"], at: { dxIn: 1, dyIn: 0 } })).toBe("Move tag");
  });

  it("moves nothing for a Device on a locked Layer, or a tag on a locked Tags Layer (KAL-972)", () => {
    const run = (locked: boolean, tagsLocked: boolean, on: "label" | "figure") => {
      const { fakeWindow, viewport, figure, label } = setupDom();
      const moved: string[] = [];
      const unbind = bindDeviceDrag({
        viewport: viewport as unknown as HTMLElement,
        selection: { kind: "pick", sheetId: "B1", items: [{ kind: "device", id: "dev-c1" }] },
        sheetId: "B1",
        zoom: () => 1,
        enabled: () => true,
        locked: () => locked,
        tagsLocked: () => tagsLocked,
        onMoveTag: () => { moved.push("tag"); },
        onMoveDevices: () => { moved.push("device"); },
      });
      const at = (clientX: number, clientY: number) => ({ button: 0, shiftKey: false, pointerId: 1, pointerType: "mouse", clientX, clientY, target: on === "label" ? label : figure, preventDefault: () => {} });
      viewport.dispatch("pointerdown", at(100, 100));
      fakeWindow.dispatch("pointermove", at(160, 70));
      fakeWindow.dispatch("pointerup", at(160, 70));
      unbind();
      return moved;
    };
    expect(run(true, false, "figure")).toEqual([]);
    expect(run(true, false, "label")).toEqual([]);
    expect(run(false, true, "label")).toEqual(["device"]);
    expect(run(false, false, "label")).toEqual(["tag"]);
  });
});
