import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { findCollisions } from "../src/document/typical-gen/index.ts";
import { VERKADA_ALARM_TYPICALS } from "../src/document/typical-gen/presets/verkada-alarm.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";
import { setScheduleOf, SET_SCHEDULE_INFO } from "../src/document/set-schedules/index.ts";
import { alarmChecks, expanderInCloset, intrusionPoints } from "../src/document/systems/intrusion-points.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { legendSymbolRows } from "../src/document/front-data.ts";
import { cableTypeByCode, defaultCableTypes } from "../src/document/cable-types.ts";
import { EDC_BLOCK_DEFAULTS } from "../src/document/block-defaults.ts";
import { bubbleWordsOf } from "../src/document/tag-bubble.ts";
import { missingFacts } from "../src/document/spec-facts.ts";

/**
 * The Verkada wired intrusion alarm (Davion, 2026-11-02;
 * docs/reference/products/verkada-alarms.md): Types I1 to I6, the Blocks
 * and their default Typicals, the Intrusion Zone Schedule and the Legend.
 */

function job(drops: readonly [blockId: string, n: number, x?: number][]): PlotDocument {
  let doc = newProjectDocument({ name: "Plant" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  let x = 2;
  for (const [blockId, n, at] of drops) for (let i = 0; i < n; i += 1) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId, xIn: at ?? (x += 0.8), yIn: 5 } });
  return doc;
}
const set = (doc: PlotDocument, tag: string, field: string, value: string): PlotDocument =>
  applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: field as never, value } });

const problems = (spec: TypicalSpec) => checkCircuit(spec).problems.filter((p) => !p.excepted).map((p) => p.text);

describe("intrusion typicals I1 to I6", () => {
  it.each(VERKADA_ALARM_TYPICALS.map((t) => [t.code, t] as const))("%s passes the circuit checker and draws clean", (_, spec) => {
    expect(problems(spec)).toEqual([]);
    const t = generateTypical(spec);
    expect(t.report.undrawn).toEqual([]);
    expect(findCollisions(t.drawing)).toEqual([]);
    for (const c of spec.cables) if (c.code) expect(cableTypeByCode(defaultCableTypes(), c.code), `${spec.code} ${c.code}`).toBeDefined();
  });

  it.each(["I4", "I6"])("%s fails with its end-of-line resistor taken out", (code) => {
    const spec = VERKADA_ALARM_TYPICALS.find((t) => t.code === code)!;
    const bare: TypicalSpec = { ...spec, cables: spec.cables.map((c) => ({ ...c, conductors: c.conductors.map(({ resistor: _r, ...rest }) => rest) })) };
    expect(problems(bare).length).toBeGreaterThan(0);
  });

  it("names the Verkada parts and lands the fire alarm relay on a panel zone", () => {
    const i1 = VERKADA_ALARM_TYPICALS.find((t) => t.code === "I1")!;
    expect(i1.parts.map((p) => p.productId).filter(Boolean)).toEqual(expect.arrayContaining(["Verkada BP52", "Verkada ACC-VBX-200WH", "Verkada ACC-CEL-LTE-2"]));
    expect(i1.cables.some((c) => c.code === "E2")).toBe(true);
  });
});

describe("intrusion jobs", () => {
  it("new Blocks carry the tags and default Types I1 to I6", () => {
    const doc = job([["block-bp", 1], ["block-be", 1], ["block-kp", 1], ["block-ms", 1], ["block-ss", 1], ["block-dpc", 1]]);
    expect(doc.devices.map((d) => d.name)).toEqual(["BP-1-01", "BE-1-01", "KP-1-01", "MS-1-01", "SS-1-01", "DPC-1-01"]);
    expect(doc.typicals.map((t) => `${t.family}${t.number}`).sort()).toEqual(["I1", "I2", "I3", "I4", "I5", "I6"]);
    for (const id of ["block-bp", "block-be", "block-kp", "block-ms", "block-ss", "block-dpc"]) expect(EDC_BLOCK_DEFAULTS[id as keyof typeof EDC_BLOCK_DEFAULTS]).toBeDefined();
  });

  it("schedules each point on a zone or RS-485 port, nearest expander first", () => {
    const doc = job([["block-bp", 1, 2], ["block-be", 1, 2.2], ["block-be", 1, 20], ["block-dpc", 1, 3], ["block-ms", 1, 19], ["block-kp", 2], ["block-ss", 1]]);
    const at = (tag: string) => intrusionPoints(doc).find((p) => p.device.name === tag)!;
    expect([at("DPC-1-01").board, at("DPC-1-01").input, at("DPC-1-01").zone]).toEqual(["BE-1-01", "Z1", 33]);
    expect([at("MS-1-01").board, at("MS-1-01").input, at("MS-1-01").zone]).toEqual(["BE-1-02", "Z1", 41]);
    expect(at("BE-1-02").input).toBe("RS-485 1");
    expect([at("KP-1-01").input, at("KP-1-02").input, at("SS-1-01").input]).toEqual(["RS-485 2", "RS-485 4", "RS-485 2"]);
    const table = setScheduleOf(doc as never, "intrusion");
    expect(table.title).toBe("Intrusion Zone Schedule");
    expect(table.columns.map((c) => c.header)).toEqual(["Zone", "Point Name", "Device Tag", "Device Type", "Location", "Panel/Expander and Input", "Cable", "Typical", "Sheet"]);
    const first = table.groups[0]!.rows[0]!.cells;
    expect([first[0], first[1], first[5], first[6], first[7]]).toEqual(["33", "DPC-1-01", "BE-1-01 Z1 (auto)", "L3", "I6"]);
    expect(SET_SCHEDULE_INFO.intrusion.section).toBe("S");
  });

  it("takes a typed Panel over Plot's pick", () => {
    let doc = job([["block-bp", 1], ["block-be", 1], ["block-dpc", 1]]);
    doc = set(doc, "DPC-1-01", "panel", "BP-1-01");
    const p = intrusionPoints(doc).find((x) => x.device.name === "DPC-1-01")!;
    // Z1 is the fire alarm tie-in Type I1 draws (Mountainside gap 17).
    expect([p.board, p.input, p.zone, p.auto]).toEqual(["BP-1-01", "Z2", 2, false]);
  });

  it("gives each of two panels its own expanders, keypads and zones, numbered from 1 (Mountainside gaps 1, 3)", () => {
    let doc = job([["block-bp", 1, 2], ["block-be", 1, 3], ["block-dpc", 1, 4], ["block-kp", 1, 4.5], ["block-bp", 1, 20], ["block-be", 1, 21], ["block-dpc", 1, 22], ["block-kp", 1, 22.5]]);
    const at = (tag: string) => intrusionPoints(doc).find((p) => p.device.name === tag)!;
    expect([at("BE-1-01").panel, at("BE-1-01").input]).toEqual(["BP-1-01", "RS-485 1"]);
    expect([at("BE-1-02").panel, at("BE-1-02").input]).toEqual(["BP-1-02", "RS-485 1"]);
    expect([at("DPC-1-02").board, at("DPC-1-02").zone]).toEqual(["BE-1-02", 33]);
    expect([at("KP-1-02").board, at("KP-1-02").input]).toEqual(["BP-1-02", "RS-485 2"]);
    doc = set(doc, "DPC-1-02", "panel", "BE-1-01");
    expect(intrusionPoints(doc).find((p) => p.device.name === "DPC-1-02")!.panel).toBe("BP-1-01");
    const headings = setScheduleOf(doc as never, "intrusion").groups.map((g) => g.heading);
    expect(headings[0]).toBe("BP-1-01: Zones (Door Contacts and Motion Sensors)");
  });

  it("spreads expanders over the four ports, four to a chain, and warns past sixteen (Mountainside gap 2)", () => {
    const doc = job([["block-bp", 1, 2], ["block-be", 18]]);
    const points = intrusionPoints(doc).filter((p) => p.role === "be");
    const ports = points.map((p) => p.input);
    expect(ports.slice(0, 16)).toEqual([..."1111", ..."3333", ..."2222", ..."4444"].map((n) => `RS-485 ${n}`));
    expect(ports.slice(16)).toEqual(["", ""]);
    expect(points[1]!.from).toMatchObject({ terminal: "RS-485 OUT", panel: false });
    expect(points[1]!.from!.device.name).toBe(points[0]!.device.name);
    expect(points[0]!.from).toMatchObject({ terminal: "RS-485 1", panel: true });
    expect(alarmChecks(doc).map((f) => f.text)[0]).toMatch(/^BP-1-01 has 18 expanders, and a BP52 takes 16/);
  });

  it("runs a zone's cable to its expander and an expander's to the one before it (Mountainside gap 4)", () => {
    const doc = job([["block-bp", 1, 2], ["block-be", 2], ["block-dpc", 1]]);
    const runs = cableRunsOf(doc as never);
    const of = (tag: string) => runs.find((r) => r.device === tag)!;
    expect(of("BE-1-02").to).toBe("BE-1-01 RS-485 OUT");
    expect(of("BE-1-01").to).toBe("BP-1-01 RS-485 1");
    expect(of("DPC-1-01").to).toMatch(/^BE-1-0\d Z1$/);
    expect(of("DPC-1-01").closet).toMatch(/^BE-1-0\d/);
  });

  it("buys one BE32 per expander on the plan, none extra for the panel's head end", () => {
    const bom = setScheduleOf(job([["block-bp", 1], ["block-be", 2]]) as never, "bom");
    // Bought once, on the expanders' Devices row; Parts does not list the lead part again (Greenwich PD gap 2).
    const be = bom.groups.flatMap((g) => g.rows.filter((r) => r.cells[4] === "BE32-HW").map((r) => [g.heading, r.cells[5]]));
    expect(be).toEqual([["Devices", "2"]]);
  });

  it("has no schedule rows on a job with no alarm Devices", () => {
    expect(setScheduleOf(job([["block-cw", 1]]) as never, "intrusion").groups).toEqual([]);
  });

  it("puts each alarm symbol in the Legend", () => {
    const names = legendSymbolRows(job([["block-bp", 1], ["block-be", 1], ["block-kp", 1], ["block-ms", 1], ["block-ss", 1], ["block-dpc", 1]])).rows.map((r) => r.name);
    expect(names).toEqual(expect.arrayContaining(["Alarm Panel", "Alarm Expander", "Alarm Keypad", "Alarm Motion Sensor", "Siren Strobe", "Alarm Door Contact"]));
  });

  it("gives the wireless hub and panic button their Typicals, bubbles and no false Issue facts (Cape May gap 8)", () => {
    const doc = job([["block-bp", 1, 2], ["block-wh", 1, 4], ["block-wh", 1, 30], ["block-db", 1, 5], ["block-db", 1, 29]]);
    const dev = (tag: string) => doc.devices.find((d) => d.name === tag)!;
    expect(doc.devices.map((d) => d.name)).toEqual(["BP-1-01", "WH-1-01", "WH-1-02", "DB-1-01", "DB-1-02"]);
    const words = (tag: string) => { const w = bubbleWordsOf(doc, dev(tag)); return `${w.name} | ${w.cable} | ${w.typical}`; };
    expect([words("WH-1-01"), words("DB-1-01")]).toEqual(["WH-1-01 | A1 | I7", "DB-1-01 |  | I8"]);
    // The wireless button takes no cable: its Typical stands alone under the name, with no "--" (third look pass).
    expect(bubbleWordsOf(doc, dev("DB-1-01")).lone).toBe("typical");
    for (const tag of ["WH-1-01", "DB-1-01"]) expect([tag, missingFacts(doc as never, dev(tag))]).toEqual([tag, []]);
    const at = (tag: string) => intrusionPoints(doc).find((p) => p.device.name === tag)!;
    expect([at("DB-1-01").board, at("DB-1-01").input, at("DB-1-02").board]).toEqual(["WH-1-01", "Wireless", "WH-1-02"]);
    const table = setScheduleOf(doc as never, "intrusion");
    const wireless = table.groups.find((g) => g.heading === "Wireless Devices (Panic Buttons)")!;
    expect(wireless.rows.map((r) => [r.cells[1], r.cells[5]])).toEqual([["DB-1-01", "WH-1-01, wireless (auto)"], ["DB-1-02", "WH-1-02, wireless (auto)"]]);
    expect(alarmChecks(doc)).toEqual([]);
    expect(cableRunsOf(doc as never).some((r) => r.device.startsWith("DB"))).toBe(false);
  });

  it("warns when a panic button has no wireless hub", () => {
    const doc = job([["block-bp", 1], ["block-db", 1]]);
    expect(alarmChecks(doc).map((f) => f.text)).toEqual(["No wireless hub: DB-1-01 pairs with nothing. Place a WH52 (Type I7) within 300 ft."]);
  });

  it("keeps an expander in its closet only when its Location is blank or names the closet (Mountainside gaps 13, 16)", () => {
    let doc = job([["block-be", 1]]);
    const be = () => doc.devices.find((d) => d.name === "BE-1-01")!;
    const mdf = { name: "MDF", room: "West Office" };
    expect(expanderInCloset(be(), mdf)).toBe(true);
    for (const [where, inside] of [["MDF", true], ["In the MDF", true], ["West Office", true], ["Corridor near West Offices", false], ["Gym", false]] as const) {
      doc = set(doc, "BE-1-01", "location", where);
      expect([where, expanderInCloset(be(), mdf)]).toEqual([where, inside]);
    }
  });
});
