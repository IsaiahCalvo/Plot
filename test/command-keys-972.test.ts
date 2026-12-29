import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { findSheet } from "../src/document/sheet.ts";
import { animateModeStrip } from "../src/shell/mode-strip-motion.ts";
import { enterFromAngle } from "../src/sheet/canvas-feedback.ts";
import { paintDrawOverlay } from "../src/sheet/draw-ui.ts";

class Field extends EventTarget {
  focus = vi.fn();
  value: string;
  constructor(value: string) {
    super();
    this.value = value;
  }
}

class Key extends Event {
  key: string;
  constructor(type: string, init: { key: string; cancelable?: boolean }) {
    super(type, { cancelable: init.cancelable });
    this.key = init.key;
  }
}

describe("typing a length and an angle while drawing (KAL-972)", () => {
  function press(length: string): { fields: [Field, Field]; entered: number } {
    vi.stubGlobal("KeyboardEvent", Key);
    const angle = new Field("90");
    const distance = new Field(length);
    let entered = 0;
    distance.addEventListener("keydown", (event) => {
      if ((event as Key).key === "Enter") entered += 1;
    });
    try {
      enterFromAngle(angle as unknown as HTMLInputElement, distance as unknown as HTMLInputElement);
      const enter = new Key("keydown", { key: "Enter", cancelable: true });
      angle.dispatchEvent(enter);
      expect(enter.defaultPrevented).toBe(true);
      return { fields: [angle, distance], entered };
    } finally {
      vi.unstubAllGlobals();
    }
  }

  it("Enter in the Angle field places the point the Distance field would", () => {
    expect(press("2").entered).toBe(1);
  });

  it("an angle with no length asks for the length first", () => {
    const run = press("");
    expect(run.entered).toBe(0);
    expect(run.fields[1].focus).toHaveBeenCalledOnce();
  });

  it("Tab from the plan goes to the running command's field, not to the Keynotes on the paper", async () => {
    const { installTabStart } = await import("../src/shell/tab-start.ts");
    const control = () => ({ tabIndex: 0, closest: () => null, getBoundingClientRect: () => ({ width: 90, height: 28 }), focus: vi.fn() });
    const field = control();
    const done = control();
    const stack = { querySelectorAll: (selector: string) => (selector.startsWith("[data-command-fields]") ? [field] : [field, done]) };
    const desk = { dataset: { tool: "line" } };
    const addEventListener = vi.fn();
    vi.stubGlobal("window", { addEventListener });
    vi.stubGlobal("HTMLInputElement", class {});
    vi.stubGlobal("getComputedStyle", () => ({ visibility: "visible" }));
    vi.stubGlobal("document", { querySelector: (selector: string) => (selector === "[data-command-stack]" ? stack : desk), addEventListener: vi.fn(), body: {} });
    try {
      installTabStart();
      const key = addEventListener.mock.calls.find(([name]) => name === "keydown")?.[1];
      const preventDefault = vi.fn();
      key({ key: "Tab", target: desk, preventDefault });
      expect(preventDefault).toHaveBeenCalledOnce();
      expect(field.focus).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("what shows while drawing (KAL-972)", () => {
  function overlayFor(tool: "pen" | "polyline"): string {
    const doc = applyAction({ document: createProject({ name: "Ink" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    let html = "";
    const overlay = { style: {}, setAttribute: () => undefined, replaceChildren: () => undefined, insertAdjacentHTML: (_: string, more: string) => (html += more) };
    paintDrawOverlay(overlay as unknown as SVGSVGElement, findSheet(doc, "B1")!, {
      sheetId: "B1", tool, circle: "radius", arc: "3point", stroke: { color: "#ff0000", weightIn: 0.04, dash: [] },
      points: [{ xIn: 1, yIn: 1 }, { xIn: 1.1, yIn: 1.2 }, { xIn: 1.2, yIn: 1.1 }], cursor: { xIn: 1.3, yIn: 1.3 }, snap: null, drag: null, shift: false,
    }, 1);
    return html;
  }

  it("Pen ink shows bare, with no cross on every point the drag passed", () => {
    expect(overlayFor("pen")).not.toContain("draft-cross");
    expect(overlayFor("polyline")).toContain("draft-cross");
  });

  it("the Viewport bar keeps its width, and Done, after a paint of the tabs drops it", () => {
    const props = new Map<string, string>();
    const host = { style: { setProperty: (name: string, value: string) => props.set(name, value), getPropertyValue: (name: string) => props.get(name) ?? "" } };
    const box = (width: number) => ({ getBoundingClientRect: () => ({ width }), scrollWidth: width });
    const strip = {
      children: [box(300), box(80)], outerHTML: "<div>Viewport</div>", closest: () => host,
      parentElement: { querySelector: (selector: string) => (selector.includes("rail") ? { ...box(207), textContent: "B01" } : null) },
    };
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
    vi.stubGlobal("getComputedStyle", () => ({ columnGap: "10px", paddingLeft: "5px", paddingRight: "5px" }));
    try {
      const frame = { querySelector: () => strip } as unknown as HTMLElement;
      animateModeStrip(frame);
      expect(props.get("--strip-need")).toBe("400px");
      props.clear();
      animateModeStrip(frame);
      expect(props.get("--strip-need")).toBe("400px");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("a press on empty plan with nothing picked (KAL-972)", () => {
  // The paint it asked for rebound the desk under the press, and the first window drag after going
  // into the plan drew no box and picked nothing.
  it("paints nothing", () => {
    const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    expect(main).toMatch(/async function selectMarker[\s\S]{0,700}markerId === null && state\.document\.selection\.kind === "none"\) \{\n {4}return;/);
    expect(main).toMatch(/async function selectItems[\s\S]{0,1200}items\.length === 0 && !placing && before\.selection\.kind === "none" && !state\.selectedDeviceId\) return;/);
  });
});

describe("the pick box carries every kind picked (KAL-972)", () => {
  it("scales and turns cable routes and Markers, not only Shapes and Devices", () => {
    const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    const body = main.slice(main.indexOf("function transformPick("), main.indexOf("function saveSoon("));
    expect(body).toContain('selectionItems(base.selection).filter((item) => item.kind !== "note")');
  });
});

it("a command's choices take a second row on a narrow canvas instead of sliding under the left panel", () => {
  const css = readFileSync("src/styles/chrome.css", "utf8");
  const rule = /\.desk-stack:not\(\.is-phone\) \.command-modes \{([^}]*)\}/.exec(css)?.[1] ?? "";
  expect(rule).toContain("flex-wrap: wrap");
  expect(rule).toContain("max-width: 100%");
  expect(rule).toContain("height: auto");
});

it("a tangent Circle draws in the color and weight Circle drew in last", () => {
  const pointer = readFileSync("src/sheet/edit-pointer.ts", "utf8");
  expect(pointer).toMatch(/const \{ stroke \} = paintForTool\(toolSettings\(\), "circle"\);\s*send\(\{ type: "drawTangentCircle"[^}]*stroke/);
});
