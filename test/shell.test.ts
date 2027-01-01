import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BREAKPOINTS, PHONE_DEVICE_QUERY, REGIONS, breakpointFor, isPhoneWindow, renderFrameHtml, windowBreakpoint } from "../src/shell/layout.ts";
import { createSlot, createStore } from "../src/shell/store.ts";
import { ZOOM_CHOICES, ZOOM_MAX, ZOOM_MIN } from "../src/shell/contracts.ts";

describe("the frame", () => {
  // Version 3 has no title bar or status strip (Rayon has neither); the dock,
  // tabs and toast float over the canvas in regions of their own.
  it("names all seven regions, the tab strip first", () => {
    expect(REGIONS).toEqual(["top-bar", "left-rail", "canvas-top", "desk", "tool-bar", "right-rail", "phone"]);
  });

  it("orders them for reading: rail, canvas, dock, properties, phone bar", () => {
    const html = renderFrameHtml({ "left-rail": "<b>rail</b>", desk: "<i>desk</i>", "right-rail": "<u>props</u>" });
    expect(html.indexOf("<b>rail</b>")).toBeLessThan(html.indexOf("<i>desk</i>"));
    expect(html.indexOf("<i>desk</i>")).toBeLessThan(html.indexOf("<u>props</u>"));
  });

  it("still emits an empty region nobody filled", () => {
    const html = renderFrameHtml({});
    for (const name of REGIONS) {
      expect(html).toContain(`data-region="${name}"`);
    }
  });
});

describe("breakpoints", () => {
  it("reads the four widths of the spec", () => {
    expect(BREAKPOINTS.map((stop) => stop.min)).toEqual([1280, 1024, 768, 0]);
  });

  it("picks the band a width falls in", () => {
    expect(breakpointFor(1440)).toBe("wide");
    expect(breakpointFor(1280)).toBe("wide");
    expect(breakpointFor(1279)).toBe("medium");
    expect(breakpointFor(1024)).toBe("medium");
    expect(breakpointFor(900)).toBe("narrow");
    expect(breakpointFor(767)).toBe("phone");
    expect(breakpointFor(390)).toBe("phone");
  });

  describe("on a real window", () => {
    afterEach(() => vi.unstubAllGlobals());
    const show = (innerWidth: number, screen: [number, number]): void => {
      vi.stubGlobal("window", { innerWidth, matchMedia: (query: string) => ({ matches: query === PHONE_DEVICE_QUERY && Math.min(...screen) < 600 }) });
    };

    it("keeps a phone held sideways on the phone layout (issue 889)", () => {
      show(390, [390, 844]);
      expect(windowBreakpoint()).toBe("phone");
      show(844, [844, 390]);
      expect(windowBreakpoint()).toBe("phone");
      expect(isPhoneWindow()).toBe(true);
    });

    it("goes by the window's width on a tablet and a desk", () => {
      show(820, [820, 1180]);
      expect(windowBreakpoint()).toBe("narrow");
      show(1440, [1440, 900]);
      expect(isPhoneWindow()).toBe(false);
      show(700, [1440, 900]);
      expect(isPhoneWindow()).toBe(true);
    });

    it("has no style that asks for the phone by width alone", () => {
      const bare = readdirSync("src/styles").filter((name) => name.endsWith(".css")).filter((name) => /@media \((max-width: 767px|min-width: 768px)\) \{/.test(readFileSync(`src/styles/${name}`, "utf8")));
      expect(bare).toEqual([]);
    });
  });
});

describe("a store", () => {
  it("tells its watchers when the value changes", () => {
    const store = createStore(1);
    const seen: number[] = [];
    store.onChange((value) => seen.push(value));
    store.set(2);
    store.set(2);
    store.set(3);
    expect(seen).toEqual([2, 3]);
    expect(store.get()).toBe(3);
  });

  it("stops telling a watcher who let go", () => {
    const store = createStore("a");
    const seen: string[] = [];
    const stop = store.onChange((value) => seen.push(value));
    store.set("b");
    stop();
    store.set("c");
    expect(seen).toEqual(["b"]);
  });
});

describe("a slot", () => {
  it("says so when nobody has filled it", () => {
    const slot = createSlot<() => void>("testSlot");
    expect(slot.peek()).toBeNull();
    expect(() => slot.require()).toThrow(/testSlot/);
  });

  it("hands back what was provided, and lets it go", () => {
    const slot = createSlot<number>("n");
    const release = slot.provide(7);
    expect(slot.require()).toBe(7);
    release();
    expect(slot.peek()).toBeNull();
  });
});

describe("the zoom contract", () => {
  it("groups the three fit actions before 100% and the fixed steps", () => {
    expect(ZOOM_CHOICES.slice(0, 4)).toEqual(["fit-sheet", "fit-width", "fit-height", "actual"]);
  });

  it("holds the spec's range", () => {
    expect(ZOOM_MIN).toBeCloseTo(0.04);
    // Survey's 4000% at 72 to the inch (handles v2, research section 7).
    expect(ZOOM_MAX).toBe(30);
  });
});
