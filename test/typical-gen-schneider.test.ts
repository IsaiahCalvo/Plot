import { describe, expect, it } from "vitest";
import {
  CAMERA_N1,
  CARD_READER_OSDP,
  CARD_READER_WIEGAND,
  DOOR_A1,
  DOOR_A1_OSDP,
  drawingToSvg,
  generateTypical,
  wiringDiagram,
  withWiegandReader,
  type Prim,
} from "../src/document/typical-gen/index.ts";
import { planWiring } from "../src/document/typical-gen/wiring-layout.ts";

/** Checks against Isaiah's SE-011 review list (docs/ui/build-v3/typical-gen/COMPARE.md). */

function pathBox(p: Extract<Prim, { t: "path" }>) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const sg of p.segs) for (let i = 1; i + 1 < sg.length; i += 2) { xs.push(sg[i] as number); ys.push(sg[i + 1] as number); }
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

describe("card reader terminals", () => {
  it("the OSDP reader reads RS-485 A, RS-485 B, +12 VDC, GND (component primer), in EDC's A1-OSDP", () => {
    expect(CARD_READER_OSDP.terminals.map((t) => t.text)).toEqual(["RS-485 A", "RS-485 B", "+12 VDC", "GND"]);
    const cr = planWiring(DOOR_A1_OSDP).devices.find((d) => d.part.id === "CR")!;
    expect(cr.terminals).toHaveLength(4);
    const names = wiringDiagram(DOOR_A1_OSDP).prims.filter((p) => p.t === "text" && p.tag === "terminalName");
    expect(names.map((p) => (p.t === "text" ? p.s : ""))).toEqual(["RS-485 A", "RS-485 B", "+12 VDC", "GND"]);
  });

  it("A1 reproduces SE-011's ten-terminal reader word for word, typos and +24 VDC included", () => {
    const names = wiringDiagram(DOOR_A1).prims.filter((p) => p.t === "text" && p.tag === "terminalName");
    expect(names.map((p) => (p.t === "text" ? p.s : ""))).toEqual([
      "RS-485:A: 12", "RS:485: B: 11", "Exit Button: 10", "Exit Button (GND): 9", "Door Switch: 8",
      "Door Switch (GND): 7", "Relay 1: 6", "Relay 1: 5", "Power In +24DV: 2", "Power In -: 1",
    ]);
    const cr = planWiring(DOOR_A1).devices.find((d) => d.part.id === "CR")!;
    expect(cr.box.w * 72).toBeCloseTo(69.75, 6);
  });

  it("A1 keeps Schneider's door, frame and heights; A1-OSDP is the same typical with only the reader and EDC's door changed", () => {
    expect(DOOR_A1.context).toMatchObject({ widthIn: 42, heightIn: 96, frameIn: 3, ceilingIn: 120 });
    expect(DOOR_A1.parts.find((p) => p.id === "LK")!.mount.heightIn).toBe(42);
    expect(DOOR_A1.parts.find((p) => p.id === "PTH")!.mount.heightIn).toBe(42);
    expect(DOOR_A1_OSDP.context).toMatchObject({ widthIn: 36, heightIn: 84 });
    expect(DOOR_A1_OSDP.cables).toEqual(DOOR_A1.cables);
    expect(DOOR_A1_OSDP.parts.filter((p) => p.id !== "CR")).toEqual(DOOR_A1.parts.filter((p) => p.id !== "CR"));
  });

  it("leaves unused screw terminals off, unless the part asks for all of them", () => {
    const trimmed = withWiegandReader(DOOR_A1);
    trimmed.parts = trimmed.parts.map((p) => (p.id === "CR" ? { ...CARD_READER_WIEGAND, showAllTerminals: false } : p));
    const cr = planWiring(trimmed).devices.find((d) => d.part.id === "CR")!;
    expect(cr.terminals.map((t) => t.name)).toEqual(["+VDC", "Ground (RTN)", "Data 1", "Data 0", "LED (GRN)", "LED (RED)"]);
    const full = planWiring(withWiegandReader(DOOR_A1)).devices.find((d) => d.part.id === "CR")!;
    expect(full.terminals.map((t) => `${t.name}: ${t.pin}`)).toEqual([
      "+VDC: 1", "Ground (RTN): 2", "Data 1: 3", "Data 0: 4", "LED (GRN): 5", "Beeper: 6", "Hold: 7", "LED (RED): 8", "Tamper 2: 9", "Tamper 1: 10",
    ]);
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
      // Through the ellipse, within its middle third (SE-011 A1 sets the L4 tag under the hinge 0.84 pt right of its cable).
      const inside = (x: number) => Math.abs(x - cx) < (b.x1 - b.x0) / 6;
      const through = w.segments.some((s) => !s.net.includes("#") && inside(s.x1) && inside(s.x2) && Math.min(s.y1, s.y2) < cy - 0.01 && Math.max(s.y1, s.y2) > cy + 0.01);
      expect(through, `tag at ${cx.toFixed(3)}, ${cy.toFixed(3)}`).toBe(true);
    }
    expect(drawingToSvg({ width: 1, height: 1, prims: w.prims })).not.toMatch(/<ellipse[^>]*fill="#fff"/);
  });

  it("N1 is Schneider's SEC-O01 column lifted by construction: both views, slab hatch, Axis art in his boxes", () => {
    const p = generateTypical(CAMERA_N1).drawing.prims;
    const words = p.flatMap((q) => (q.t === "text" ? [q.s] : []));
    expect(words).toEqual(expect.arrayContaining(["Recessed Ceiling Mounted - Interior", "Surface Ceiling Mounted - Interior", "Ceiling Slab", "Finished Ceiling"]));
    expect(p.filter((q) => q.tag === "hatch").length).toBeGreaterThan(0);
    const art = p.filter((q) => q.tag === "cameraArt");
    expect(art.length).toBeGreaterThanOrEqual(2);
    expect(art.every((q) => q.t === "path" && (q.fill === undefined || q.fill === "none"))).toBe(true);
  });

  it("N1 through the generic generator draws both mounting views, recessed and surface, each with its camera", () => {
    const t = generateTypical({ ...CAMERA_N1, scene: undefined });
    const p = t.drawing.prims;
    expect(p.some((q) => q.tag === "view:recessed")).toBe(true);
    expect(p.some((q) => q.tag === "view:surface")).toBe(true);
    expect(p.filter((q) => q.tag === "slab")).toHaveLength(2);
    // Axis's vector art: the TP3202 mount in the recessed view, the P3265-LV in the surface view.
    const art = p.filter((q) => q.tag === "cameraArt");
    expect(art.length).toBeGreaterThan(2);
    expect(art.every((q) => q.t === "path" && (q.fill === undefined || q.fill === "none"))).toBe(true);
    expect(p.filter((q) => q.tag === "surfaceBox").length).toBeGreaterThan(0);
  });

  it("centres key digits in their circles at SE-011's size", () => {
    const t = generateTypical(DOOR_A1);
    const digits = t.drawing.prims.filter((p) => p.t === "text" && p.tag === "keyDigit");
    expect(digits.length).toBeGreaterThan(5);
    for (const d of digits) if (d.t === "text") expect(d.size).toBeCloseTo(5.04, 6);
  });
});

describe("set line breaks", () => {
  it("breaks the A1 lock name where SE-011 does", async () => {
    const { generateTypical } = await import("../src/document/typical-gen/index.ts");
    const { DOOR_A1 } = await import("../src/document/typical-gen/presets/door-a1.ts");
    const names = generateTypical(DOOR_A1).drawing.prims.filter((p) => p.t === "text" && p.tag === "deviceName").map((p) => (p as { s: string }).s);
    expect(names).toEqual(expect.arrayContaining(["Electric Lock w/", "Built-in REX Switch", "(by others)"]));
  });
});
