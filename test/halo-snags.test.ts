import { describe, expect, it } from "vitest";
import { buildNetlist } from "../src/document/circuit/index.ts";
import { generateTypical, leaderCrossings } from "../src/document/typical-gen/index.ts";
import type { Prim } from "../src/document/typical-gen/geometry.ts";
import { SENSOR_VAPE_M5 } from "../src/document/typical-gen/presets/sensor-vape.ts";
import { numbered } from "../src/document/typical-gen/sensor-detail.ts";
import { parseWiring } from "../src/document/typical-wiring-parse.ts";
import type { PartSpec, TypicalSpec } from "../src/document/typical-gen/types.ts";
import { lintPart, lintSpec } from "../src/agent/lint.ts";

/** Snags from the HALO 3C proof run (docs/ui/build-v4/agent-native/proof-halo-3c.md). */

const HALO: PartSpec = {
  id: "SNS",
  kind: "other",
  label: "Vape and Air Quality Sensor",
  productId: "HALO HALO-V3.00C",
  size: { w: 5.8, h: 2.07, d: 5.8 },
  mount: { heightIn: 0, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminalBlocks: true,
  poe: { class: 3, watts: 11 },
  terminals: [
    { name: "IN", jack: "rj45", role: "data" },
    { name: "OUT", jack: "rj45", role: "data" },
    { name: "GROUND", role: "source-", blockStart: true },
    { name: "+5VDC OUT", role: "source+" },
    { name: "INPUT (B)", role: "signal" },
    { name: "INPUT (A)", role: "signal" },
    { name: "RELAY (B)", role: "relayNC", contact: "Relay" },
    { name: "RELAY (A)", role: "relayC", contact: "Relay" },
    { name: "RS-485 (B)", role: "signal" },
    { name: "RS-485 (A)", role: "signal" },
  ],
  internals: [{ kind: "jack", terminals: ["IN"] }],
};

function haloSpec(plugTo: unknown = "SNS:IN", extra: Partial<TypicalSpec["context"]> = {}): TypicalSpec {
  const raw = JSON.parse(JSON.stringify(SENSOR_VAPE_M5));
  raw.parts = [HALO, ...raw.parts.filter((p: PartSpec) => p.id !== "SNS" && p.id !== "SCR")];
  raw.context.views = raw.context.views.map((v: { parts: string[] }) => ({ ...v, parts: v.parts.filter((id) => id !== "SCR") }));
  raw.context = { ...raw.context, sensorCallout: ["Mounting Plate (with sensor)"], holeIn: 0.75, holeCallout: ['3/4" Hole in Tile'], ...extra };
  raw.cables.find((c: { id: string }) => c.id === "PC").plugTo = plugTo;
  return parseWiring(raw)!;
}

const texts = (spec: TypicalSpec) => generateTypical(spec).drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : []));

describe("HALO 3C snags", () => {
  it("plugTo names a jack: SNS:IN, an object, or plugJack", () => {
    for (const form of ["SNS:IN", { part: "SNS", terminal: "IN" }]) {
      const pc = haloSpec(form).cables.find((c) => c.id === "PC")!;
      expect([pc.plugTo, pc.plugJack]).toEqual(["SNS", "IN"]);
    }
    const net = buildNetlist(haloSpec("SNS:OUT"));
    expect(net.edges.find((e) => e.kind === "plug" && e.cable === "PC")?.b).toContain("OUT");
  });

  it("the cord's column lands on the IN jack, not the box middle", () => {
    const spec = haloSpec();
    const out = generateTypical(spec);
    const jackIn = out.drawing.prims.find((p) => p.tag === "jack:SNS:IN");
    const jackOut = out.drawing.prims.find((p) => p.tag === "jack:SNS:OUT");
    expect(jackIn && jackOut).toBeTruthy();
    const cx = (p: typeof jackIn) => (p && p.t === "rect" ? p.x + p.w / 2 : NaN);
    const cord = out.drawing.prims.filter((p) => p.t === "line" && p.tag === "net:PC").map((p) => (p.t === "line" ? p.x1 : 0));
    expect(cord.some((x) => Math.abs(x - cx(jackIn)) < 1e-6)).toBe(true);
    expect(cord.some((x) => Math.abs(x - cx(jackOut)) < 1e-6)).toBe(false);
  });

  it("prints both jacks and the 8-screw block as the maker prints them", () => {
    const words = texts(haloSpec());
    for (const t of HALO.terminals) expect(words, t.name).toContain(t.name);
    const blocks = generateTypical(haloSpec()).drawing.prims.filter((p) => p.tag === "terminalBlock");
    expect(blocks).toHaveLength(1);
  });

  it("a wrong jack name stops the wiring; a part with two jacks and no named jack gets advice", () => {
    expect(lintSpec(haloSpec("SNS:LAN")).errors.join(" ")).toMatch(/no terminal named LAN/);
    expect(lintSpec(haloSpec("SNS")).advice.join(" ")).toMatch(/2 jacks/);
  });

  it("part check asks for PoE on an RJ45 part with no power terminal, and checks class against watts", () => {
    const { poe: _poe, ...bare } = HALO;
    expect(lintPart(bare).advice.join(" ")).toMatch(/poe \{ class, watts \}/);
    expect(lintPart(HALO)).toEqual({ errors: [], advice: [] });
    expect(lintPart({ ...HALO, poe: { class: 3, watts: 20 } }).errors.join(" ")).toMatch(/more than PoE class 3/);
    expect(lintPart({ ...HALO, poe: { class: 9, watts: 5 } }).errors.join(" ")).toMatch(/0 to 8/);
  });

  it("checks PoE draw against the switch port a home run names", () => {
    const spec = haloSpec();
    spec.cables.find((c) => c.id === "A1")!.homePoeW = 4;
    expect(lintSpec(spec).errors.join(" ")).toMatch(/11 W of PoE, more than the 4 W/);
    spec.cables.find((c) => c.id === "A1")!.homePoeW = 15.4;
    expect(lintSpec(spec).errors).toEqual([]);
  });

  it("sensor words come from the wiring, not Verkada's layout", () => {
    const words = texts(haloSpec());
    expect(words).toContain("Mounting Plate (with sensor)");
    expect(words).toContain('3/4" Hole in Tile');
    expect(words).not.toContain("Mount Plate (with sensor)");
    expect(texts(SENSOR_VAPE_M5)).toContain("Mount Plate (with sensor)");
  });

  it("the grid view hangs the outlet box at its mount height, not on the tile", () => {
    const prims = generateTypical(haloSpec()).drawing.prims;
    const boxes = prims.filter((p) => p.t === "rect" && p.tag === "outletBox");
    const tiles = prims.filter((p) => p.t === "rect" && p.tag === "tile");
    const box = boxes[0]!;
    const tileTop = Math.min(...tiles.map((t) => (t.t === "rect" ? t.y : 0)));
    // 8 in above the tile at 1:12, less half the box: well clear of the tile.
    expect(box.t === "rect" && tileTop - (box.y + box.h)).toBeGreaterThan(5 / 12);
    expect(prims.some((p) => p.tag === "boxHanger")).toBe(true);
  });

  it("no line runs through words in the sensor views (hard lid framing clears Finished Ceiling)", () => {
    expect(generateTypical(haloSpec()).report.conflicts).toEqual([]);
    expect(generateTypical(SENSOR_VAPE_M5).report.conflicts).toEqual([]);
  });

  it("the overlap check reports a line through words", () => {
    // A 1 in plenum runs the cable along the ceiling, through "Finished Ceiling".
    const spec = haloSpec("SNS:IN", { plenumIn: 1.5 });
    const reasons = generateTypical(spec).report.conflicts.map((c) => c.reason).join(" ");
    expect(reasons).toMatch(/runs through the words "Finished Ceiling"/);
  });

  it("the grid box's centre sits at its mount height, 8 in over the tile at the view's scale", () => {
    const prims = generateTypical(haloSpec()).drawing.prims;
    const box = prims.find((p) => p.t === "rect" && p.tag === "outletBox")!;
    const tileTop = Math.min(...prims.flatMap((p) => (p.t === "rect" && p.tag === "tile" ? [p.y] : [])));
    expect(box.t === "rect" && (tileTop - (box.y + box.h / 2)) * 12).toBeCloseTo(8, 1);
  });

  it("jacks draw in the part's terminal order (HALO's back: OUT, then IN)", () => {
    const spec = haloSpec();
    const sns = spec.parts.find((p) => p.id === "SNS")!;
    sns.terminals = [sns.terminals[1]!, sns.terminals[0]!, ...sns.terminals.slice(2)];
    const prims = generateTypical(spec).drawing.prims;
    const x = (name: string) => {
      const p = prims.find((q) => q.tag === `jack:SNS:${name}`);
      return p && p.t === "rect" ? p.x : NaN;
    };
    expect(x("OUT")).toBeLessThan(x("IN"));
  });

  it("the overlap check catches callout leaders that cross, or run through an arrowhead or a tile", () => {
    const leader = (pts: [number, number][]): Prim => ({ t: "poly", pts, w: 0.25, tag: "leader" });
    expect(leaderCrossings([leader([[0, 0], [1, 1]]), leader([[0, 1], [1, 0]])])).toContain("two callout leaders cross");
    const arrow: Prim = { t: "poly", pts: [[0.48, 0.48], [0.52, 0.48], [0.5, 0.53]], closed: true, w: 0.25, tag: "arrow" };
    expect(leaderCrossings([leader([[0, 0.5], [1, 0.5]]), arrow])).toContain("a callout leader runs through another callout's arrowhead");
    const tile: Prim = { t: "rect", x: 0, y: 0.45, w: 1, h: 0.1, sw: 0.25, tag: "tile" };
    expect(leaderCrossings([leader([[0, 0.5], [1, 0.5]]), tile])).toContain("a callout leader runs inside the ceiling tile or board");
    // HALO review 2: the hole callout on the right crossed the ceiling callout's arrowhead; it now sits on the left, clear.
    expect(leaderCrossings(generateTypical(haloSpec()).drawing.prims)).toEqual([]);
  });

  it("notes print numbered", () => {
    expect(numbered(["Mount it.", "Plug it in."])).toEqual(["1. Mount it.", "2. Plug it in."]);
    expect(numbered(["1. Mount it.", "2. Plug it in."])).toEqual(["1. Mount it.", "2. Plug it in."]);
    expect(numbered(["Only one."])).toEqual(["Only one."]);
  });
});
