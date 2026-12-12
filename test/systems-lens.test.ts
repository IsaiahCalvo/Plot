import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { lensChecks } from "../src/document/systems/lens-check.ts";
import { lensPower } from "../src/document/systems/lens-power.ts";
import { lensDevices } from "../src/document/systems/lens-roles.ts";
import { lensWiringProblems } from "../src/document/systems/lens-wiring-check.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { LENS_TYPICALS, LENS_X3, LENS_X9 } from "../src/document/typical-gen/presets/lens-index.ts";
import { cableTypeByCode, defaultCableTypes } from "../src/document/cable-types.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { lensRiser } from "../src/document/systems/lens-riser.ts";

/**
 * LENS lockdown (docs/reference/lens-design.md): the X typicals, the job
 * checks and the power model. Each broken job below is a mistake a designer
 * could make; the comment names it.
 */

function job(drops: readonly [blockId: string, n: number][]): PlotDocument {
  let doc = newProjectDocument({ name: "School" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  let x = 2;
  for (const [blockId, n] of drops) for (let i = 0; i < n; i += 1) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId, xIn: (x += 1.5), yIn: 5 } });
  return doc;
}
const field = (doc: PlotDocument, tag: string, key: string, value: string): PlotDocument =>
  applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: key as never, value } });
const texts = (doc: PlotDocument) => lensChecks(doc).map((f) => `${f.level}: ${f.text}`);

describe("LENS typicals X1 to X12", () => {
  it.each(LENS_TYPICALS.map((t) => [t.code, t] as const))("%s passes the circuit checker and the LENS wiring rules, and draws every conductor", (_, spec) => {
    expect(checkCircuit(spec).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    expect(lensWiringProblems(spec)).toEqual([]);
    const t = generateTypical(spec);
    expect(t.report.undrawn).toEqual([]);
    for (const c of spec.cables) if (c.code) expect(cableTypeByCode(defaultCableTypes(), c.code), `${spec.code} ${c.code}`).toBeDefined();
  });

  it("finds a button box wired with no wetting voltage (Red left off Vout)", () => {
    const broken: TypicalSpec = { ...LENS_X3, cables: LENS_X3.cables.map((c) => (c.id === "BOXin1" ? { ...c, conductors: c.conductors.map((k) => (k.color === "Red" ? { ...k, to: k.to.filter((t) => t.terminal !== "Vout") } : k)) } : c)) };
    expect(lensWiringProblems(broken).join(" ")).toMatch(/No wetting voltage/);
  });

  it("finds supervision inputs with In− left open (no Gnd jumper)", () => {
    const broken: TypicalSpec = { ...LENS_X9, jumpers: [] };
    expect(lensWiringProblems(broken).join(" ")).toMatch(/Open input/);
  });
});

describe("LENS job checks", () => {
  it("new LENS Blocks carry EDC's tags and default typicals", () => {
    const doc = job([["block-lens-ip", 1], ["block-ldb", 1], ["block-st-e", 1]]);
    expect(doc.devices.map((d) => d.name)).toEqual(["LENS-1-01", "LDB-1-01", "ST-E-1-01"]);
    expect(lensDevices(doc).map((x) => x.role)).toEqual(["headIp", "ldbIp", "strobeExt"]);
    // The one strobe lands on the head end's relay, so it takes X13, not the Block's X6 (job 163 gap 4).
    expect(doc.typicals.map((t) => `${t.family}${t.number}`).sort()).toEqual(["X1", "X13"]);
  });

  it("a lockdown button with no head end has no police path (Alyssa's Law)", () => {
    expect(texts(job([["block-ldb", 2]])).join("\n")).toMatch(/fail: Add a LENS head end: LDB-1-01 and LDB-1-02 reach no police call/);
  });

  it("six strobes on one LENS IP head end: Plot adds the expansion as a note; with No EXP the overload is a must-fix", () => {
    // Ruling 2026-10-03 (decisions audit 3 C6): Plot adds the EXP the power rules need, and says so.
    const one = texts(job([["block-lens-ip", 1], ["block-ldb", 3], ["block-st-i", 6], ["block-bb", 1]]));
    expect(one.join("\n")).toMatch(/info: Plot adds EXP-1-01 beside LENS-1-01 for 4 strobes/);
    expect(one.filter((t) => t.startsWith("fail"))).toEqual([]);
    const forbid = texts(field(job([["block-lens-ip", 1], ["block-ldb", 3], ["block-st-i", 6], ["block-bb", 1]]), "LENS-1-01", "model", "LENS IP, No EXP"));
    expect(forbid.join("\n")).toMatch(/fail: LENS-1-01 carries 5\.7 A on its 4 A Altronix AL400ULXB2 \(143%\)\. Move strobes off it, or take "No EXP" out of its Model/);
    expect(forbid.join("\n")).not.toMatch(/estimate/);
    const two = lensChecks(job([["block-lens-ip", 1], ["block-exp", 1], ["block-ldb", 3], ["block-st-i", 6], ["block-bb", 1]]));
    expect(two.filter((f) => f.level === "fail").map((f) => f.text)).toEqual([]);
  });

  it("Tomar's figures: the head end takes two RECT-37 at 80%, its battery holds, and the Fusion server is on the UPS", () => {
    const loads = (n: number) => lensPower(lensDevices(job([["block-lens-ip", 1], ["block-exp", 1], ["block-ldb", 3], ["block-st-e", n]]))).loads;
    const head = loads(6).find((l) => l.supply.role === "headIp")!;
    expect(head.strobes).toHaveLength(2);
    expect(head.model.base.map((b) => b.what).join(" ")).not.toMatch(/Fusion/);
    expect(head.model.ups.join(" ")).toMatch(/Fusion server/);
    expect(head.baseA).toBeCloseTo(0.966, 3);
    expect(loads(6).find((l) => l.supply.role === "exp")!.strobes).toHaveLength(4);
    expect(loads(12).find((l) => l.supply.role === "exp")!.strobes).toHaveLength(10);
    const all = texts(job([["block-lens-ip", 1], ["block-exp", 1], ["block-ldb", 3], ["block-st-e", 6], ["block-bb", 1]])).join("\n");
    expect(all).not.toMatch(/battery/);
    const three = job([["block-lens-ip", 1], ["block-ldb", 1], ["block-st-e", 3], ["block-bb", 1]]);
    expect(texts(three).join("\n")).toMatch(/info: Plot adds EXP-1-01 beside LENS-1-01 for 1 strobe/);
    expect(texts(field(three, "LENS-1-01", "model", "No EXP")).join("\n")).toMatch(/warn: LENS-1-01 carries 3\.3 A .*\(83%\)\. Keep it at 80% or less/);
  });

  it("lands a strobe on the supply its Panel names, and calls a strobe-to-strobe Panel a daisy chain", () => {
    let doc = job([["block-lens-ip", 1], ["block-exp", 1], ["block-st-e", 2]]);
    doc = field(doc, "ST-E-1-01", "panel", "EXP-1-01");
    doc = field(doc, "ST-E-1-02", "panel", "ST-E-1-01");
    const power = lensPower(lensDevices(doc));
    expect(power.loads.find((l) => l.supply.role === "exp")!.strobes.map((d) => d.name)).toContain("ST-E-1-01");
    expect(texts(doc).join("\n")).toMatch(/fail: Give ST-E-1-02 its own home run/);
  });

  it("warns about a clear lens; an IP-only job with no reset box gets a note", () => {
    let doc = job([["block-lens-ip", 1], ["block-ldb", 1], ["block-st-i", 1]]);
    doc = field(doc, "ST-I-1-01", "model", "RECT-37 clear");
    const all = texts(doc).join("\n");
    expect(all).toMatch(/warn: Use a blue lens on ST-I-1-01/);
    // A LENS IP head end resets from InformaCast (job 127 gap 3): a note, not a warning.
    expect(all).toMatch(/info: IP lockdown buttons have no reset key: InformaCast resets/);
    expect(all).not.toMatch(/warn: Add a button box with Reset/);
  });

  it("a strobes-only job, set off from another system, gets a note on reset, not a warning (Rutgers gap 15)", () => {
    const all = texts(job([["block-lens-ip", 1], ["block-st-i", 1]])).join("\n");
    expect(all).not.toMatch(/warn: Add a button box with Reset/);
    expect(all).toMatch(/info: No lockdown button on the plan/);
  });

  it("the library has the other two strobe pairings, X13 and X14 (Rutgers gap 8)", async () => {
    const { checkTypicalSpec } = await import("../src/agent/check.ts");
    const x13 = LENS_TYPICALS.find((spec) => spec.code === "X13")!;
    const x14 = LENS_TYPICALS.find((spec) => spec.code === "X14")!;
    expect((x13.context as { views?: { caption?: string }[] }).views?.[0]?.caption).toMatch(/Exterior/);
    expect((x14.context as { views?: { caption?: string }[] }).views?.[0]?.caption).toMatch(/Interior/);
    for (const spec of [x13, x14]) expect(checkTypicalSpec(spec as never).pass).toBe(true);
  });

  it("says when the mounting picture and the parts disagree (Rutgers gap 5)", async () => {
    const { pictureAdvice } = await import("../src/agent/lint.ts");
    const x5 = LENS_TYPICALS.find((spec) => spec.code === "X5")!;
    const x6 = LENS_TYPICALS.find((spec) => spec.code === "X6")!;
    expect(pictureAdvice(x5)).toEqual([]);
    expect(pictureAdvice(x6)).toEqual([]);
    expect(pictureAdvice({ ...x5, parts: x6.parts }).join(" ")).toMatch(/says interior but a part is exterior/);
    expect(pictureAdvice({ ...x6, parts: x5.parts }).join(" ")).toMatch(/outdoor mount but the parts are interior/);
  });

  it("two LENS-2 controllers need a TDR each way", () => {
    expect(texts(job([["block-lens-2", 2]])).join("\n")).toMatch(/fail: Add a TDR/);
  });

  it("the LENS Block Schedule shows each strobe's supply and each supply's load", () => {
    const table = setScheduleOf(job([["block-lens-ip", 1], ["block-exp", 1], ["block-st-e", 3]]) as never, "lens");
    expect(table.groups.map((g) => g.heading)).toEqual(["Head Ends and Expansions", "Strobes"]);
    const strobe = table.groups[1]!.rows[0]!.cells;
    expect(strobe[0]).toBe("ST-E-1-01");
    expect(strobe[6]).toBe("LENSRECT37B");
    expect(strobe[7]).toMatch(/\(auto\)$/);
    const supplies = Object.fromEntries(table.groups[0]!.rows.map((r) => [r.cells[0], r.cells[8]]));
    expect(supplies).toEqual({ "EXP-1-01": "0.8 A of 10 A", "LENS-1-01": "2.5 A of 4 A" });
  });

  it("seeds a LENS IP riser Sheet with the field, the head end and police", () => {
    let doc = job([["block-lens-ip", 1], ["block-ldb", 3], ["block-st-i", 2], ["block-ats", 1]]);
    doc = applyAction({ document: doc, action: { type: "addSystemDiagram", section: "C", system: "lens" } });
    const sheet = doc.sections.find((s) => s.letter === "C")!.sheets.at(-1)!;
    expect(sheet.name).toBe("LENS IP Riser");
    const words = sheet.shapes.flatMap((s) => (s.geom.kind === "text" ? [s.geom.text] : []));
    expect(words.some((w) => /Floor 1: Lockdown buttons \(3\)/.test(w))).toBe(true);
    expect(words.some((w) => /Police: InformaCast 911/.test(w))).toBe(true);
    expect(words).toContain("A1 (CAT6, PoE)");
    expect(lensRiser(doc).links.some((l) => l.label === "E2 (18/2), 15 ft max")).toBe(true);
  });

  it("Issue lists the LENS findings in plain words", () => {
    const lines = setWarnings(job([["block-ldb", 1]])).map(setWarningText);
    expect(lines.some((l) => l.startsWith("LENS (must fix): Add a LENS head end"))).toBe(true);
  });
});
