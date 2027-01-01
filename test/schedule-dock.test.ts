import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  clampDockHeight,
  defaultDockHeight,
  DOCK_HEIGHT_KEY,
  DOCK_MIN,
  dockHeightFor,
  dockSpan,
  PLAN_MIN,
  readDockHeight,
  scheduleDockEdgeHtml,
  writeDockHeight,
  bindScheduleDock,
  syncScheduleDock,
} from "../src/sheet/schedule-dock.ts";

function memory(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const blocked: Storage = {
  length: 0,
  clear() {},
  key: () => null,
  getItem() {
    throw new Error("blocked");
  },
  setItem() {
    throw new Error("blocked");
  },
  removeItem() {
    throw new Error("blocked");
  },
};

describe("the schedule dock's height", () => {
  it("opens at min(420px, 55%) of the area under the tabs", () => {
    expect(defaultDockHeight(900)).toBe(420);
    expect(defaultDockHeight(600)).toBe(330);
  });

  it("never goes under a few rows, and always leaves the plan room", () => {
    expect(clampDockHeight(20, 900)).toBe(DOCK_MIN);
    expect(clampDockHeight(5000, 900)).toBe(900 - PLAN_MIN);
    expect(clampDockHeight(318.4, 900)).toBe(318);
    // A short window still shows the header and a few rows.
    expect(clampDockHeight(300, 300)).toBe(DOCK_MIN);
  });

  it("uses his height when this browser kept one, else the default", () => {
    expect(dockHeightFor(900, null)).toBe(420);
    expect(dockHeightFor(900, 250)).toBe(250);
    expect(dockHeightFor(500, 450)).toBe(300);
  });

  it("keeps the height per browser and reads it back", () => {
    const store = memory();
    expect(readDockHeight(store)).toBeNull();
    writeDockHeight(512.6, store);
    expect(store.getItem(DOCK_HEIGHT_KEY)).toBe("513");
    expect(readDockHeight(store)).toBe(513);
    writeDockHeight(null, store);
    expect(readDockHeight(store)).toBeNull();
  });

  it("ignores junk and never throws when storage is blocked", () => {
    const store = memory();
    store.setItem(DOCK_HEIGHT_KEY, "tall");
    expect(readDockHeight(store)).toBeNull();
    store.setItem(DOCK_HEIGHT_KEY, "-40");
    expect(readDockHeight(store)).toBeNull();
    expect(() => writeDockHeight(300, blocked)).not.toThrow();
    expect(readDockHeight(blocked)).toBeNull();
    expect(readDockHeight(null)).toBeNull();
  });
});

describe("where the dock sits", () => {
  it("spans the canvas, between the left panel and the properties panel", () => {
    expect(dockSpan({ canvasLeft: 308, canvasRight: 1176, railRight: 44, windowWidth: 1440, wide: false })).toEqual({ left: 308, right: 264 });
  });

  it("runs under the side panels at Full width", () => {
    expect(dockSpan({ canvasLeft: 308, canvasRight: 1176, railRight: 44, windowWidth: 1440, wide: true })).toEqual({ left: 44, right: 0 });
  });

  it("has an edge he can drag or move with the arrow keys", () => {
    const html = scheduleDockEdgeHtml();
    expect(html).toContain('role="separator"');
    expect(html).toContain('aria-orientation="horizontal"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain("data-schedule-dock-edge");
  });

  it("does nothing outside a browser", () => {
    expect(() => bindScheduleDock()).not.toThrow();
    expect(() => syncScheduleDock()).not.toThrow();
  });
});

describe("the dock's frame", () => {
  const css = readFileSync(new URL("../src/styles/panels.css", import.meta.url), "utf8");
  const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");

  it("mounts the edge in the dock", () => {
    expect(main).toContain('<aside class="schedule-dock">${scheduleDockEdgeHtml()}');
  });

  it("shrinks the canvas by the dock's height on a desk, not on a phone", () => {
    const desk = css.slice(css.indexOf("@media (min-width: 768px) and (min-device-width: 600px) and (min-device-height: 600px), (min-width: 768px) and (not (pointer: coarse)) {\n  .app.has-schedule"));
    expect(desk).toMatch(/\.app\.has-schedule \.region-desk,[\s\S]*?margin-bottom: var\(--sc-dock-h/);
  });

  it("keeps the tool dock at the window's bottom over the band's footer, not on the plan (first-use walk, 2026-11-16)", () => {
    const desk = css.slice(css.indexOf("@media (min-width: 768px) and (min-device-width: 600px) and (min-device-height: 600px), (min-width: 768px) and (not (pointer: coarse)) {\n  .app.has-schedule"));
    const toolBar = desk.slice(desk.indexOf(".app.has-schedule .region-tool-bar {"), desk.indexOf("}", desk.indexOf(".app.has-schedule .region-tool-bar {")));
    expect(toolBar).not.toContain("--sc-dock-h");
    expect(toolBar).toContain("z-index: calc(var(--z-drawer) + 1)");
    expect(desk).toMatch(/\.app\.has-schedule \.schedule-dock \{\s*padding-bottom: calc\(var\(--h-dock\) \+ 2 \* var\(--dock-gap\)\);/);
    expect(css).not.toContain("sc-tool-ride");
  });

  it("sits at the bottom of the window, under the canvas", () => {
    const rule = css.slice(css.indexOf(".schedule-dock {"), css.indexOf("}", css.indexOf(".schedule-dock {")));
    expect(rule).toContain("bottom: 0;");
    expect(rule).toContain("height: var(--sc-dock-h");
    expect(rule).toContain("border-top: 1px solid var(--hairline-strong)");
  });

  it("keeps today's full-screen sheet on a phone, with no edge", () => {
    const phone = css.slice(css.indexOf("@media (max-width: 767px), (max-device-width: 599px) and (pointer: coarse), (max-device-height: 599px) and (pointer: coarse) {\n  .schedule-dock {"));
    expect(phone).toMatch(/\.sc-dock-edge \{\s*display: none;/);
    expect(phone).toMatch(/\.schedule-card \{[\s\S]*?box-shadow: var\(--shadow-float\)/);
  });
});
