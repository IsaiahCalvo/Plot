import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { pagingChecks } from "../src/document/systems/paging-check.ts";
import { pagingZones } from "../src/document/systems/paging-zones.ts";
import { maxRunFt } from "../src/document/systems/paging-products.ts";
import { pagingRiser } from "../src/document/systems/paging-riser.ts";
import { poeChecks } from "../src/document/systems/poe-check.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { AV_TYPICALS } from "../src/document/typical-gen/presets/av-index.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { cableTypeByCode, defaultCableTypes, gaugeText } from "../src/document/cable-types.ts";

/**
 * School paging (docs/reference/paging-design.md): V11–V17, zones, the
 * amplifier and station schedules, Bogen's wire loss chart and the paging
 * checks. Each broken job is a mistake a designer could make.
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
const zoneAll = (doc: PlotDocument, prefix: string, zone: string) => doc.devices.filter((d) => d.name.startsWith(prefix)).reduce((acc, d) => set(acc, d.name, "zone", zone), doc);

describe("paging typicals V11 to V26", () => {
  const added = AV_TYPICALS.filter((t) => Number(t.code.slice(1)) >= 11);
  it("adds the school paging typicals and the amplifier on its own", () => expect(added.map((t) => t.code)).toEqual(["V11", "V12", "V13", "V14", "V15", "V16", "V17", "V18", "V19", "V20", "V21", "V22", "V23", "V24", "V25", "V26"]));
  it.each(added.map((t) => [t.code, t] as const))("%s passes the circuit checker and draws every conductor", (_, spec) => {
    expect(checkCircuit(spec).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    const t = generateTypical(spec);
    expect(t.report.undrawn).toEqual([]);
    expect(t.drawing.width).toBeGreaterThan(0);
  });
});

describe("paging cables and the wire loss chart", () => {
  it("speaker line is 18/2 by default, 16/2 for long runs; station cable is shielded", () => {
    const types = defaultCableTypes();
    expect(gaugeText(cableTypeByCode(types, "U1")!)).toBe("18/2");
    expect(gaugeText(cableTypeByCode(types, "U1H")!)).toBe("16/2");
    expect(gaugeText(cableTypeByCode(types, "U4")!)).toBe("22/2 twisted pair, shielded");
    expect(gaugeText(cableTypeByCode(types, "U5")!)).toBe("22/4, 2 twisted pairs, shielded");
  });
  it("reads Bogen's chart: 10 W on 18 AWG reaches 4,500 ft, 30 W 1,400 ft, a 25 V line an eighth", () => {
    expect(maxRunFt(10, 18)).toBe(4500);
    expect(maxRunFt(24, 18)).toBe(1400);
    expect(maxRunFt(96, 18)).toBe(415);
    expect(maxRunFt(96, 16)).toBe(700);
    expect(maxRunFt(10, 18, 25)).toBe(562);
  });
});

describe("paging zones and checks", () => {
  const school = () => {
    let doc = job([["block-pa", 1], ["block-amp", 1], ["block-spk", 4]]);
    doc = set(doc, "AMP-1-01", "model", "NQ-A4060-G2");
    doc = set(doc, "AMP-1-01", "zone", "1, 2");
    return zoneAll(doc, "SPK", "1 Halls");
  };

  it("new speakers take V11, the PA the Nyquist head end V17 and the AMP V18", () => {
    const doc = school();
    expect(doc.typicals.map((t) => `${t.family}${t.number}`).sort()).toEqual(["V11", "V17", "V18"]);
    const [z] = pagingZones(doc);
    expect(z).toMatchObject({ number: "1", name: "Halls", watts: 4, lineVs: [70], code: "U1", gauge: 18 });
    expect(z!.amp!.channel).toBe(1);
    expect(pagingChecks(doc)).toEqual([]);
  });

  it("schedules zones, amplifier channels and the riser's zone bubbles", () => {
    const doc = school();
    expect(setScheduleOf(doc as never, "zones").groups[0]!.rows[0]!.cells.slice(0, 9)).toEqual(["1", "Halls", "Paging", "AMP-1-01, Ch 1", "70 V", "4", "4", "120", "3%"]);
    const amps = setScheduleOf(doc as never, "amps").groups[0]!.rows.map((r) => r.cells[5]);
    expect(amps).toEqual(["1 Halls", "Spare"]);
    expect(pagingRiser(doc).boxes.find((b) => b.id.startsWith("z-"))!.text).toBe("Zone 1 Halls: 4 speakers, 4 W @ 70 V, AMP-1-01 Ch 1");
  });

  it("a speaker with no zone and a zone with no amplifier are named", () => {
    let doc = job([["block-spk", 2]]);
    doc = set(doc, "SPK-1-01", "zone", "3 Gym");
    const texts = pagingChecks(doc).map((f) => f.text).join("\n");
    expect(texts).toMatch(/Give SPK-1-02 a Zone/);
    expect(texts).toMatch(/Feed Zone 3 Gym from an amplifier/);
  });

  it("LENS with paging and no emergency tie-in fails; the Nyquist head end ties it in", () => {
    const bare = job([["block-lens-ip", 1], ["block-spk", 1]]);
    expect(pagingChecks(bare).some((f) => f.level === "fail" && /emergency all-call/.test(f.text))).toBe(true);
    const tied = job([["block-lens-ip", 1], ["block-pa", 1], ["block-spk", 1]]);
    expect(pagingChecks(tied).some((f) => /emergency all-call/.test(f.text))).toBe(false);
  });

  it("PoE over a switch's budget fails", () => {
    let doc = job([["block-ldb", 8]]);
    for (const d of doc.devices) doc = applyAction({ document: doc, action: { type: "editPatchingField", deviceId: d.id, field: "switch", value: "SW-1" } });
    const found = poeChecks(doc);
    expect(found.map((f) => f.level)).toEqual(["fail"]);
    expect(found[0]!.text).toMatch(/Switch SW-1 feeds 123\.2 W of PoE/);
  });
});

describe("the paging riser draws the job's own head end (Specialty Steel, S13)", () => {
  it("an Algo 8301 into a TPU600-G2 in one Typical: that is the head end, no Nyquist, no switch, SIP to the phones", () => {
    let doc = job([["block-amp", 1], ["block-spk", 2]]);
    doc = zoneAll(doc, "SPK", "1");
    doc = set(doc, "AMP-1-01", "zone", "1");
    const amp = doc.devices.find((d) => d.name === "AMP-1-01")!;
    const typicalId = (amp.typical as { typicalId: string }).typicalId;
    const part = (id: string, kind: string, productId: string) => ({ id, kind, label: productId, productId, size: { w: 17, h: 3.5, d: 13 }, mount: { heightIn: 54, ref: "floor" }, slot: "backboard", face: "both", terminals: [] });
    doc = {
      ...doc,
      typicals: doc.typicals.map((t) => (t.id === typicalId ? { ...t, wiring: { ...t.wiring!, parts: [part("ALG", "pagingInterface", "Algo 8301"), part("AMP", "amplifier", "Bogen TPU600-G2"), part("RACK", "mountKit", "19 in wall-mount equipment rack")] } } : t)) as never,
    };
    const riser = pagingRiser(doc);
    const text = riser.boxes.map((b) => b.text).join("\n");
    expect(riser.boxes.find((b) => b.id === "head")!.text).toBe("AMP-1-01: Algo 8301, Bogen TPU600-G2 (19 in wall-mount equipment rack)");
    expect(text).not.toMatch(/Nyquist|TL-SG1016PE|All Call|HT813/);
    expect(riser.boxes.find((b) => b.id === "phone")!.text).toBe("Phone system (by others): SIP page extension");
    expect(riser.links.find((l) => l.from.startsWith("z-"))!.to).toBe("head");
  });
});

describe("an existing PA head end feeds the zones its Zone field lists (Hazlet 1)", () => {
  it("no 'Feed Zone' warning, no stand-in amplifier, nothing made up for it", async () => {
    let doc = job([["block-pa", 1], ["block-spk", 2]]);
    doc = zoneAll(doc, "SPK", "BS");
    doc = set(doc, "PA-1-01", "zone", "BS");
    const pa = doc.devices.find((d) => d.name === "PA-1-01")!;
    doc = { ...doc, devices: doc.devices.map((d) => (d.id === pa.id ? { ...d, status: "existing", typical: null } : d)) as never };
    const [z] = pagingZones(doc);
    expect(z!.amp!.device.name).toBe("PA-1-01");
    expect(pagingChecks(doc).filter((f) => /Feed Zone/.test(f.text))).toEqual([]);
    const amps = setScheduleOf(doc as never, "amps").groups[0]!.rows[0]!.cells;
    expect(amps[0]).toBe("PA-1-01 (Existing)");
  });
});

describe("a paging-only job's riser title (Watchung 4, Hazlet 4)", () => {
  it("reads Paging Riser; a security job keeps Security Systems Riser", async () => {
    const { riserKindTitle } = await import("../src/document/riser/riser-pages.ts");
    const g = (system: string) => ({ system }) as never;
    expect(riserKindTitle({ hidden: [], groups: [g("paging"), g("paging")] })).toBe("Paging Riser");
    expect(riserKindTitle({ hidden: [], groups: [g("paging"), g("video")] })).toBe("Security Systems Riser");
    expect(riserKindTitle({ hidden: [], groups: [g("video")] })).toBe("Security Systems Riser");
  });
});

describe("a tap typed on one speaker (Saddle River 6)", () => {
  it("counts in the zone's watts and the AV schedule, and a tap the speaker lacks is named", () => {
    let doc = job([["block-amp", 1], ["block-spk", 2]]);
    doc = zoneAll(doc, "SPK", "1");
    doc = set(doc, "AMP-1-01", "zone", "1");
    const before = pagingZones(doc)[0]!.watts;
    doc = set(doc, "SPK-1-01", "tap", "4");
    expect(pagingZones(doc)[0]!.watts).toBe(before - 1 + 4);
    const av = setScheduleOf(doc as never, "av");
    const header = av.columns.findIndex((c) => c.header === "Tap");
    const row = av.groups.flatMap((g) => g.rows).find((r) => r.cells.includes("SPK-1-01"))!;
    expect(row.cells[header]).toBe("4 W @ 70 V");
    doc = set(doc, "SPK-1-02", "tap", "3");
    expect(pagingChecks(doc).map((f) => f.text)).toContain("SPK-1-02's tap 3 W is not one its speaker has (4 W, 2 W, 1 W, 1/2 W, 1/4 W, 1/8 W).");
  });
});
