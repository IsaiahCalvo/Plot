import { describe, expect, it } from "vitest";
import { DOOR_MAGLOCK, findCollisions, generateTypical, type Prim } from "../src/document/typical-gen/index.ts";
import { fitsBox, planWiring, shownTerminals } from "../src/document/typical-gen/wiring-layout.ts";
import { drawingToSvg } from "../src/document/typical-gen/svg.ts";
import type { PartSpec } from "../src/document/typical-gen/types.ts";

/** Fixes from the Verkada A10 proof run's review (2026-10-02). */

const INTERCOM: PartSpec = {
  id: "IC", kind: "intercom", label: "Video Intercom", productId: "Verkada TD63",
  size: { w: 4.7, h: 10.4, d: 1.3 }, mount: { heightIn: 42.75, ref: "floor" }, slot: "wallLatch", face: "entry",
  terminalBlocks: true,
  boxLayout: { w: 63, pins: [45, 0, 0, 0, 9, 15.75] },
  terminals: [
    { name: "PoE", text: "RJ45", jack: "rj45", role: "data" },
    { name: "IN1", role: "signal" },
    { name: "IN2", role: "signal" },
    { name: "GND", role: "ground" },
    { name: "RS-485 B+", role: "signal" },
    { name: "RS-485 A-", role: "signal" },
  ],
};

describe("door review fixes", () => {
  it("draws a reader or intercom's whole terminal block in maker order, the jack aside", () => {
    const spec = { ...DOOR_MAGLOCK, parts: [...DOOR_MAGLOCK.parts, INTERCOM] };
    expect(shownTerminals(spec, INTERCOM).map((t) => t.name)).toEqual(["IN1", "IN2", "GND", "RS-485 B+", "RS-485 A-"]);
  });

  it("drops a hand-set box layout that puts a pin on the box edge or two pins together", () => {
    const shown = INTERCOM.terminals.slice(1);
    expect(fitsBox(INTERCOM, shown, INTERCOM.boxLayout!)).toBe(false);
    expect(fitsBox(INTERCOM, shown, { w: 63, pins: [45, 6.75, 13.5, 20.25, 27, 33.75] })).toBe(true);
  });

  it("gives a box with screw terminals and an RJ45 room for the plug, clear of the pins", () => {
    const spec = {
      ...DOOR_MAGLOCK,
      parts: [...DOOR_MAGLOCK.parts, INTERCOM],
      cables: [...DOOR_MAGLOCK.cables, { id: "A1", code: "A1", label: "IC-xx-yy", home: "To PoE Switch", plugTo: "IC", conductors: [] }],
    };
    const plan = planWiring(spec);
    const ic = plan.devices.find((d) => d.part.id === "IC")!;
    const x = plan.columns.get("A1")!;
    expect(ic.jackX).toBeDefined();
    expect(x).toBeCloseTo(ic.jackX!, 6);
    for (const px of ic.pins.values()) expect(Math.abs(px - x)).toBeGreaterThan(9 / 72);
  });

  it("sets the title in one text element so its space survives any renderer", () => {
    // Mixed faces (Galaxy's habit): "Door Type B4" in Calibri, " Layout and Wiring" in Arial.
    const d = generateTypical({ ...DOOR_MAGLOCK, titleFont: undefined }).drawing;
    const titles = d.prims.filter((p): p is Extract<Prim, { t: "text" }> => p.t === "text" && p.tag === "title");
    expect(titles).toHaveLength(1);
    const svg = drawingToSvg({ ...d, prims: titles });
    expect(svg).toMatch(/<text[^>]*xml:space="preserve"[^>]*>Door Type B4<tspan[^>]*> Layout and Wiring<\/tspan><\/text>/);
  });

  it("finds a callout leader that crosses a conduit", () => {
    const d = generateTypical(DOOR_MAGLOCK).drawing;
    expect(findCollisions(d).filter((c) => c.kind === "leader/conduit")).toEqual([]);
    const bad: Prim[] = [
      { t: "poly", pts: [[1, 0], [1, 2]], w: 0.5, tag: "conduit" },
      { t: "line", x1: 0, y1: 1, x2: 2, y2: 1.1, w: 0.25, tag: "conduitLeader" },
    ];
    expect(findCollisions({ width: 3, height: 3, prims: bad }).some((c) => c.kind === "leader/conduit")).toBe(true);
  });
});
