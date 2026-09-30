import { describe, expect, it } from "vitest";
import {
  CAMERA_N1,
  CARD_READER_OSDP,
  CARD_READER_WIEGAND,
  DOOR_A1,
  drawingToSvg,
  generateTypical,
  wiringDiagram,
  type Prim,
  type TypicalSpec,
} from "../src/document/typical-gen/index.ts";
import { planWiring } from "../src/document/typical-gen/wiring-layout.ts";

/** Checks against Isaiah's SE-011 review list (docs/ui/build-v3/typical-gen/COMPARE.md). */

const withReader = (reader: typeof CARD_READER_OSDP): TypicalSpec => ({
  ...DOOR_A1,
  parts: DOOR_A1.parts.map((p) => (p.id === "CR" ? reader : p)),
});

function pathBox(p: Extract<Prim, { t: "path" }>) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const sg of p.segs) for (let i = 1; i + 1 < sg.length; i += 2) { xs.push(sg[i] as number); ys.push(sg[i + 1] as number); }
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

describe("card reader terminals", () => {
  it("the OSDP reader has four terminals: +12V, GND, A/485+, B/485-", () => {
    expect(CARD_READER_OSDP.terminals).toHaveLength(4);
    expect(CARD_READER_OSDP.terminals.map((t) => t.text).sort()).toEqual(["+12V", "A/485+", "B/485-", "GND"]);
    const cr = planWiring(DOOR_A1).devices.find((d) => d.part.id === "CR")!;
    expect(cr.terminals).toHaveLength(4);
    const names = wiringDiagram(DOOR_A1).prims.filter((p) => p.t === "text" && p.tag === "terminalName");
    expect(names).toHaveLength(4);
  });

  it("leaves unused screw terminals off, unless the part asks for all of them", () => {
    const trimmed = { ...CARD_READER_WIEGAND, showAllTerminals: false };
    const cr = planWiring(withReader(trimmed)).devices.find((d) => d.part.id === "CR")!;
    expect(cr.terminals.map((t) => t.name)).toEqual(["RS-485:A", "RS-485:B", "Power +", "Power -"]);
    const full = planWiring(withReader(CARD_READER_WIEGAND)).devices.find((d) => d.part.id === "CR")!;
    expect(full.terminals).toHaveLength(10);
  });

  it("keeps unused pigtails (the spare white contact lead)", () => {
    const dc = planWiring(DOOR_A1).devices.find((d) => d.part.id === "DC")!;
    expect(dc.terminals.map((t) => t.lead)).toEqual(["Red", "Brown", "White"]);
  });
});

describe("REX cable", () => {
  it("is drawn with four conductors, two used and two spares cut in the junction box", () => {
    const l2 = DOOR_A1.cables.find((c) => c.id === "L2")!;
    expect(l2.conductors.map((k) => k.color)).toEqual(["White", "Green", "Red", "Black"]);
    const w = wiringDiagram(DOOR_A1);
    const nets = new Set(w.segments.filter((s) => s.net.startsWith("L2#")).map((s) => s.net));
    expect(nets.size).toBe(4);
    const jb = w.junctionBox!;
    for (const i of [2, 3]) {
      const segs = w.segments.filter((s) => s.net === `L2#${i}`);
      expect(Math.max(...segs.flatMap((s) => [s.y1, s.y2]))).toBeLessThan(jb.y + jb.h);
    }
  });

  it("puts normally open on white and the common on black, the middle lead, as SE-011 does", () => {
    const lk = DOOR_A1.parts.find((p) => p.id === "LK")!;
    expect(lk.terminals.map((t) => [t.name, t.lead])).toEqual([
      ["Lock +", "Red"], ["Lock -", "Black"], ["REX NO", "White"], ["REX C", "Black"], ["REX NC", "Red"],
    ]);
    const w = wiringDiagram(DOOR_A1);
    const lkBox = w.deviceBoxes.find((d) => d.id === "LK")!.box;
    const inBox = (p: Prim) => p.t === "path" && pathBox(p).x0 >= lkBox.x && pathBox(p).x1 <= lkBox.x + lkBox.w;
    expect(w.prims.filter((p) => p.tag === "contactNO" && inBox(p)).length).toBeGreaterThan(0);
    expect(w.prims.filter((p) => p.tag === "contactNC" && inBox(p)).length).toBe(3); // two plates and the slash
  });
});

describe("drawing details", () => {
  it("writes the door contact note outside its box, on the left", () => {
    const w = wiringDiagram(DOOR_A1);
    const box = w.deviceBoxes.find((d) => d.id === "DC")!.box;
    const note = w.prims.find((p) => p.t === "text" && p.tag === "boxNote");
    expect(note && note.t === "text" && note.s).toBe("When the door is open");
    if (note?.t !== "text") throw new Error("note");
    expect(note.x).toBeLessThan(box.x);
  });

  it.each([["A1", DOOR_A1], ["N1", CAMERA_N1]] as const)("%s: every cable-code tag has its cable running through the ellipse", (_, spec) => {
    const w = wiringDiagram(spec);
    const ellipses = w.prims.filter((p): p is Extract<Prim, { t: "path" }> => p.t === "path" && p.tag === "cableTag" && p.segs.length === 5);
    expect(ellipses.length).toBeGreaterThan(0);
    for (const e of ellipses) {
      const b = pathBox(e);
      const cx = (b.x0 + b.x1) / 2;
      const cy = (b.y0 + b.y1) / 2;
      const through = w.segments.some((s) => !s.net.includes("#") && Math.abs(s.x1 - cx) < 0.002 && Math.abs(s.x2 - cx) < 0.002 && Math.min(s.y1, s.y2) < cy - 0.01 && Math.max(s.y1, s.y2) > cy + 0.01);
      expect(through, `tag at ${cx.toFixed(3)}, ${cy.toFixed(3)}`).toBe(true);
    }
    expect(drawingToSvg({ width: 1, height: 1, prims: w.prims })).not.toMatch(/<ellipse[^>]*fill="#fff"/);
  });

  it("N1 draws both mounting views, recessed and surface, each with its camera", () => {
    const t = generateTypical(CAMERA_N1);
    const p = t.drawing.prims;
    expect(p.some((q) => q.tag === "view:recessed")).toBe(true);
    expect(p.some((q) => q.tag === "view:surface")).toBe(true);
    expect(p.filter((q) => q.tag === "slab")).toHaveLength(2);
    expect(p.filter((q) => q.t === "image" && q.tag === "cameraArt")).toHaveLength(2);
    expect(p.filter((q) => q.tag === "surfaceBox").length).toBeGreaterThan(0);
  });

  it("centres key digits in their circles at SE-011's size", () => {
    const t = generateTypical(DOOR_A1);
    const digits = t.drawing.prims.filter((p) => p.t === "text" && p.tag === "keyDigit");
    expect(digits.length).toBeGreaterThan(5);
    for (const d of digits) if (d.t === "text") expect(d.size).toBeCloseTo(5.04, 6);
  });
});
