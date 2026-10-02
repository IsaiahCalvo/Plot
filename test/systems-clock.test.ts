import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { clockChecks } from "../src/document/systems/clock-check.ts";
import { clockDevices } from "../src/document/systems/clock-roles.ts";
import { clockRiser } from "../src/document/systems/clock-riser.ts";
import { parseHeightIn } from "../src/document/systems/clock-heights.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { findCollisions } from "../src/document/typical-gen/index.ts";
import { CLOCK_TYPICALS } from "../src/document/typical-gen/presets/clock.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { cableTypeByCode, defaultCableTypes } from "../src/document/cable-types.ts";

/**
 * Clocks (docs/reference/clock-design.md): the Z typicals, the clock
 * schedule with its totals, the riser and the checks. Each broken job is a
 * mistake a designer could make.
 */

function job(drops: readonly [blockId: string, n: number][]): PlotDocument {
  let doc = newProjectDocument({ name: "School" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  let x = 2;
  for (const [blockId, n] of drops) for (let i = 0; i < n; i += 1) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId, xIn: (x += 0.8), yIn: 5 } });
  return doc;
}
const set = (doc: PlotDocument, tag: string, field: string, value: string): PlotDocument =>
  applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: field as never, value } });

describe("clock typicals Z1 to Z8", () => {
  it.each(CLOCK_TYPICALS.map((t) => [t.code, t] as const))("%s passes the circuit checker and draws clean", (_, spec) => {
    expect(checkCircuit(spec).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    const t = generateTypical(spec);
    expect(t.report.undrawn).toEqual([]);
    expect(findCollisions(t.drawing)).toEqual([]);
    for (const c of spec.cables) if (c.code) expect(cableTypeByCode(defaultCableTypes(), c.code), `${spec.code} ${c.code}`).toBeDefined();
  });

  it("puts classroom clocks at 8'-0\", gym clocks at 10'-0\" with a guard, and a pole clock's bottom at 7'-0\"", () => {
    const at = (code: string, id: string) => generateTypical(CLOCK_TYPICALS.find((t) => t.code === code)!).aff[id];
    expect(at("Z2", "CLK")).toBe(96);
    expect(at("Z3", "CLK")).toBe(120);
    expect(CLOCK_TYPICALS.find((t) => t.code === "Z3")!.parts.some((p) => p.productId === "Sapling SAG-1200")).toBe(true);
    expect(at("Z4", "DBL")! - 10).toBe(84);
  });
});

describe("clock jobs", () => {
  it("new clock Blocks carry the tags and default typicals", () => {
    const doc = job([["block-mc", 1], ["block-cw", 2], ["block-cwg", 1], ["block-cw2", 1], ["block-cp", 1]]);
    expect(doc.devices.map((d) => d.name)).toEqual(["MC-1-01", "CW-1-01", "CW-1-02", "CWG-1-01", "CW-2-1-01", "CP-1-01"]);
    expect(clockDevices(doc).map((x) => x.role)).toEqual(["mc", "cw", "cw", "cwg", "cw2", "cp"]);
    expect(doc.typicals.map((t) => `${t.family}${t.number}`).sort()).toEqual(["Z1", "Z2", "Z3", "Z4", "Z5"]);
    expect(clockChecks(doc).filter((f) => f.level !== "info")).toEqual([]);
  });

  it("wireless clocks with no master, a gym clock with no guard and a low pole clock all fail", () => {
    let doc = job([["block-cw", 2], ["block-cw2", 1]]);
    doc = set(doc, "CW-1-01", "location", "Gym");
    doc = set(doc, "CW-2-1-01", "mountHeight", "7'-2\"");
    const texts = clockChecks(doc).filter((f) => f.level === "fail").map((f) => f.text).join("\n");
    expect(texts).toMatch(/Add a master clock \(MC\)/);
    expect(texts).toMatch(/Put a wire guard on CW-1-01 in Gym/);
    expect(texts).toMatch(/Raise CW-2-1-01: its lowest edge sits 76 in/);
  });

  it("two masters, and 2-wire clocks with no converter box, fail", () => {
    const texts = clockChecks(job([["block-mc", 2], ["block-cl", 1]])).map((f) => f.text).join("\n");
    expect(texts).toMatch(/Keep one master clock per system/);
    expect(texts).toMatch(/Add a 2-wire converter box \(CB\) for CL-1-01/);
  });

  it("schedules every clock with totals for the bill of materials", () => {
    const table = setScheduleOf(job([["block-mc", 1], ["block-cw", 3], ["block-cwg", 1], ["block-cp", 2]]) as never, "clocks");
    const cw = table.groups[0]!.rows.find((r) => r.cells[0] === "CW-1-01")!.cells;
    expect(cw.slice(2, 12)).toEqual(["Wireless Clock, Analog", "SAL-4BS-16R-0", "16 in", "1", "Wall", "8'-0\"", "N", "2 D cells", "--", "MC-1-01"]);
    const totals = Object.fromEntries(table.groups[1]!.rows.map((r) => [r.cells[1], r.cells[2]]));
    expect(totals).toMatchObject({ "16 in clock faces": "4", "12 in clock faces": "2", "Wire guards": "1", "Master clocks": "1", "CAT6 drops": "3", "PoE watts": "8" });
  });

  it("draws the clock riser: master, radio link per floor, IP clocks with their PoE watts", () => {
    const riser = clockRiser(job([["block-mc", 1], ["block-cw", 3], ["block-cp", 2]]));
    const words = riser.boxes.map((b) => b.text);
    expect(words).toContain("Wireless clocks, floor 1: 3");
    expect(words).toContain("IP clocks on IDF switch: 2, 8 W PoE");
    expect(riser.links.some((l) => l.label === "900 MHz radio" && l.dashed)).toBe(true);
  });

  it("reads heights the way schedules type them", () => {
    expect(parseHeightIn("8'-0\"")).toBe(96);
    expect(parseHeightIn("7' 6\"")).toBe(90);
    expect(parseHeightIn("96")).toBe(96);
    expect(parseHeightIn("")).toBeNull();
  });
});
