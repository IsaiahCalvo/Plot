import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { lensChecks } from "../src/document/systems/lens-check.ts";
import { lensPlan } from "../src/document/systems/lens-power.ts";
import { lensDevices } from "../src/document/systems/lens-roles.ts";
import { lensRiser } from "../src/document/systems/lens-riser.ts";
import { lensWall } from "../src/document/gear-model/lens-head.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { landingWords, panelJob } from "../src/document/panel-layout/index.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { withClosets } from "./riser-helpers.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { NQ_RACK } from "../src/document/typical-gen/presets/av-nyquist-parts.ts";
import { NET_W2 } from "../src/document/typical-gen/presets/net-ap.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";
import { modelFindings } from "../src/document/links/document.ts";

/**
 * The coordinator's rulings on decisions audit 3 (2026-10-03,
 * docs/spec/v2/typicals-decisions.md). Each job below is one an estimator
 * could really build: a LENS head end with more strobes than it holds.
 */

export function job(drops: readonly (readonly [blockId: string, n: number])[]): PlotDocument {
  let doc = newProjectDocument({ name: "School" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  let x = 2;
  for (const [blockId, n] of drops) for (let i = 0; i < n; i += 1) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId, xIn: (x += 1.5), yIn: 5 } });
  return doc;
}
export const field = (doc: PlotDocument, tag: string, key: string, value: string): PlotDocument =>
  applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: key as never, value } });

describe("C6: one LENS expansion count", () => {
  const nine = () => job([["block-lens-ip", 1], ["block-bb", 1], ["block-st-e", 9]]);

  it("the checker, the LENS schedule, the riser and the wall layout name the same EXP for the same strobes", () => {
    const doc = nine();
    const plan = lensPlan(lensDevices(doc));
    expect(plan.added.map((d) => d.name)).toEqual(["EXP-1-01"]);
    const onExp = plan.loads.find((l) => l.supply.device.name === "EXP-1-01")!.strobes.map((d) => d.name);
    expect(onExp).toHaveLength(7);
    // Schedule: the strobes land on EXP-1-01, and the EXP has its own row.
    const table = setScheduleOf(doc as never, "lens");
    const strobes = table.groups.find((g) => g.heading === "Strobes")!.rows;
    expect(strobes.filter((r) => r.cells[7] === "EXP-1-01 (auto)").map((r) => r.cells[0])).toEqual(onExp);
    expect(table.groups[0]!.rows.map((r) => r.cells[0])).toEqual(["LENS-1-01", "EXP-1-01"]);
    // Riser: an EXP box with the same strobes.
    const riser = lensRiser(doc);
    expect(riser.boxes.some((b) => /^EXP-1-01 LENS Expansion/.test(b.text))).toBe(true);
    expect(riser.boxes.find((b) => /^Strobes on EXP-1-01 \(7\)/.test(b.text))).toBeDefined();
    // Wall layout: the same EXP with the same strobes.
    const wall = lensWall(doc as never, closetsOf(doc as never))!;
    expect(wall.boxes.find((b) => b.tag === "EXP-1-01")!.lands.map((l) => l.tag)).toEqual(onExp);
  });

  it("an EXP Plot adds is a note, not a must-fix", () => {
    const found = lensChecks(nine());
    expect(found.filter((f) => f.level === "fail")).toEqual([]);
    const note = found.find((f) => f.key.startsWith("lens:auto-exp"))!;
    expect(note.level).toBe("info");
    expect(note.text).toBe("Plot adds EXP-1-01 beside LENS-1-01 for 7 strobes: the head end holds only so many at 80%. To place it yourself, put an EXP on the plan.");
    expect(note.deviceIds.some((id) => id.startsWith("virtual:"))).toBe(false);
  });

  it("No EXP on the head end keeps the overload a must-fix", () => {
    const doc = field(nine(), "LENS-1-01", "model", "LENS IP, no EXP");
    expect(lensPlan(lensDevices(doc)).added).toEqual([]);
    const fails = lensChecks(doc).filter((f) => f.level === "fail").map((f) => f.text);
    expect(fails.join("\n")).toMatch(/LENS-1-01 carries .* Move strobes off it, or take "No EXP" out of its Model/);
  });

  it("strobes pinned by Panel past an output's limit stay a must-fix: no EXP Plot adds can take them", () => {
    let doc = job([["block-lens-ip", 1], ["block-st-e", 9]]);
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) doc = field(doc, `ST-E-1-0${n}`, "panel", "LENS-1-01");
    const plan = lensPlan(lensDevices(doc));
    expect(plan.added).toEqual([]);
    expect(lensChecks(doc).filter((f) => f.level === "fail").map((f) => f.text).join("\n")).toMatch(/LENS-1-01 output \d carries .* over its 3 A limit/);
  });

  it("an EXP on the plan is used first, and Plot's own EXP takes the next number", () => {
    // With an EXP on the plan, past 80% is a warning (hub job 127 gap 2: EDC's one EXP per school ran 13 strobes);
    // past 100% Plot still adds its own, numbered after the placed one.
    expect(lensPlan(lensDevices(job([["block-lens-ip", 1], ["block-exp", 1], ["block-st-e", 14]]))).added).toEqual([]);
    const doc = job([["block-lens-ip", 1], ["block-exp", 1], ["block-st-e", 20]]);
    expect(lensPlan(lensDevices(doc)).added.map((d) => d.name)).toEqual(["EXP-1-02"]);
  });
});

describe("Cable schedule: strobe runs name their LENS cabinet and output", () => {
  it("fills To and Terminations for each S1 run", () => {
    const table = setScheduleOf(job([["block-lens-ip", 1], ["block-bb", 1], ["block-st-e", 5]]) as never, "cable");
    const headers = table.columns.map((c) => c.header);
    const rows = table.groups.flatMap((g) => g.rows).filter((r) => r.cells[1] === "S1");
    const to = rows.map((r) => r.cells[headers.indexOf("To")]);
    const term = rows.map((r) => r.cells[headers.indexOf("Terminations")]);
    expect(to).toEqual(["LENS-1-01", "LENS-1-01", "EXP-1-01", "EXP-1-01", "EXP-1-01"]);
    expect(term[0]).toMatch(/^Strobe output 1/);
    expect(term[2]).toBe("ACM8 output 1");
    expect(term.every((t) => t !== "")).toBe(true);
  });
});

/** A door job: wired doors (A5 by default on a card reader), one C1 wireless lock and its M4 gateway, one ACP of the given Model. */
function lockJob(model: string): PlotDocument {
  const lib = builtinTypicalsLibrary();
  let doc = newProjectDocument({ name: "Doors" });
  const sheet = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  const place = (blockId: string, x: number, typical?: string) => {
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: sheet, blockId, xIn: x, yIn: 4 } });
    if (!typical) return;
    const source = lib.typicals.find((t) => typicalCode(t) === typical)!;
    const id = `job-${typical}`;
    if (!doc.typicals.some((t) => t.id === id)) doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: source, cableTypes: lib.cableTypes, id } });
    doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: id } } });
  };
  place("block-acp", 8);
  place("block-cr", 2);
  place("block-cr", 3, "C1");
  // The gateway on a card reader Block: an access Device that is not a door (its Typical is M4).
  place("block-cr", 5, "M4");
  doc = field(doc, "ACP-1-01", "model", model);
  return doc;
}

describe("C1: a wireless lock lands on its gateway, the gateway on the panel", () => {
  it("on a Mercury LP1502 the gateway takes one reader port and the lock is a door address", () => {
    const doc = lockJob("LP1502");
    const job = panelJob(doc as never);
    const build = job.builds[0]!;
    const lock = doc.devices.find((d) => d.typical?.kind === "ref" && d.typical.typicalId === "job-C1")!;
    const gateway = doc.devices.find((d) => d.typical?.kind === "ref" && d.typical.typicalId === "job-M4")!;
    expect(build.landings.map((l) => l.door.lead.id)).not.toContain(lock.id);
    const gw = build.landings.find((l) => l.door.lead.id === gateway.id)!;
    expect(gw.board?.product.model).toBe("LP1502");
    expect(gw.door.wiring!.cables[0]!.homeTerminals).toEqual({ White: "D0/DAT/TR-", Green: "D1/CLK/TR+", Red: "VO", Black: "GND" });
    expect(build.wireless.map((w) => [w.door.lead.id, w.gateway.name])).toEqual([[lock.id, gateway.name]]);
    expect(landingWords(job, build.wireless[0]!.door.id)).toBe(`ACP-1-01, by radio through gateway ${gateway.name}`);
    // The other door (a card reader on its default Typical) may say its own words; nothing names the gateway or lock.
    const said = job.findings.map((f) => f.text).join("\n");
    expect(said).not.toContain(gateway.name);
    expect(said).not.toMatch(/No gateway|PIM400/);
  });

  it("on a Verkada AC62 the gateway cannot land: a plain checker message names a controller that takes it", () => {
    const text = panelJob(lockJob("AC62") as never).findings.map((f) => f.text).join("\n");
    expect(text).toMatch(/No wireless locks on the AC62: Verkada's AC62 does not take a Schlage PIM400-485, so .* cannot land on ACP-1-01\. Land the PIM on a Verkada AC12 \(Reader 1\) or AC42 \(Door 1\)/);
  });

  it("on a Verkada AC42 the gateway lands on a door port, with no message", () => {
    const text = panelJob(lockJob("AC42") as never).findings.map((f) => f.text).join("\n");
    expect(text).not.toMatch(/wireless|PIM/i);
  });

  it("a wireless lock with no gateway says so", () => {
    let doc = lockJob("LP1502");
    doc = applyAction({ document: doc, action: { type: "deleteDevice", deviceId: doc.devices.find((d) => d.typical?.kind === "ref" && d.typical.typicalId === "job-M4")!.id } });
    expect(panelJob(doc as never).findings.map((f) => f.text).join("\n")).toMatch(/No gateway: .* has a wireless lock/);
  });

  it("the riser names the gateway, not the locks", () => {
    const words = buildRiserModel(withClosets(lockJob("LP1502"), [{ id: "mdf", name: "MDF", floor: 1 }]) as never).groups.map((g) => g.head);
    expect(words.some((w) => /^To Schlage PIM400-485 Gateway \(Typ\. of 1\):/.test(w))).toBe(true);
    expect(words.some((w) => /Wireless Locks/.test(w))).toBe(false);
  });

  it("the gateway's line says how many wireless locks it serves, and an existing gateway stays for them", () => {
    const job = withClosets(lockJob("LP1502"), [{ id: "mdf", name: "MDF", floor: 1 }]);
    const label = (doc: PlotDocument) => buildRiserModel(doc as never).groups.map((g) => g.label).find((text) => /Gateway/.test(text));
    expect(label(job)).toMatch(/^To Schlage PIM400-485 Gateway \(Typ\. of 1\): \S+; serving \(1\) wireless lock$/);
    // Manchester Phase 3: new locks on hubs already on the wall. The riser dropped the hubs with every existing Device.
    const gateway = job.devices.find((d) => d.typical?.kind === "ref" && d.typical.typicalId === "job-M4")!;
    const reused = { ...job, devices: job.devices.map((d) => (d.id === gateway.id ? { ...d, status: "existing" as const } : d)) };
    expect(label(reused)).toMatch(/^To Existing Schlage PIM400-485 Gateway \(Typ\. of 1\): \S+; serving \(1\) wireless lock$/);
    // An existing gateway no new lock talks to shows as existing by default, and leaves when he unticks Existing.
    const lock = job.devices.find((d) => d.typical?.kind === "ref" && d.typical.typicalId === "job-C1")!;
    const idle = { ...reused, devices: reused.devices.filter((d) => d.id !== lock.id) };
    expect(label(idle)).toMatch(/^To Existing Schlage PIM400-485 Gateway \(Typ\. of 1\): \S+$/);
    expect(label({ ...idle, riser: { ...(idle as { riser?: object }).riser, statuses: ["new"] } } as never)).toBeUndefined();
  });
});

describe("G02 hangs the paging head end and the master clock", () => {
  it("draws PA-1-01 in V17's 10U cabinet and MC-1-01, the Sapling master clock, on the MDF wall", () => {
    let doc = withClosets(job([["block-amp", 1], ["block-pa", 1], ["block-mc", 1]]), [{ id: "mdf", name: "MDF", floor: 1 }]);
    doc = field(doc, "AMP-1-01", "zone", "1");
    const wall = wallFieldPlan(doc).gear[0]!.wall;
    const pa = wall.find((i) => i.tag === "PA-1-01")!;
    expect(pa.partNumber).toBe("MA-EWR-10-17SD");
    expect(pa.description).toContain("Type V17");
    expect(pa.size).toEqual({ h: NQ_RACK.size.h, w: NQ_RACK.size.w, d: NQ_RACK.size.d ?? 0 });
    const mc = wall.find((i) => i.tag === "MC-1-01")!;
    expect(`${mc.maker} ${mc.partNumber}`).toBe("Sapling SMA-3S0-1004-1");
    expect(wall.filter((i) => i.tag === "PA-1-01" || i.tag === "MC-1-01")).toHaveLength(2);
  });
});

describe("W2's junction box callout ends in a word", () => {
  it("reads 4\" Junction Box / For / Access Point", () => {
    const words = generateTypical(NET_W2).drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : []));
    const at = words.indexOf("4\" Junction Box");
    expect(at).toBeGreaterThanOrEqual(0);
    expect(words).toContain("For");
    expect(words).toContain("Access Point");
  });
});

describe("a door whose own Device is its controller (Verkada TD33 intercom)", () => {
  const lib = builtinTypicalsLibrary();
  const own = lib.typicals.find((t) => t.kind === "door" && (t.wiring?.cables ?? []).some((c) => !!(c as { homePart?: string }).homePart && /intercom/i.test(c.home ?? "")))!;
  const plain = lib.typicals.find((t) => typicalCode(t) === "A1")!;
  const door = (typical: typeof own): PlotDocument => {
    let doc = newProjectDocument({ name: "Doors" });
    const sheet = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: sheet, blockId: "block-cr", xIn: 2, yIn: 4 } });
    doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical, cableTypes: lib.cableTypes, id: "job-door" } });
    return applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: "job-door" } } });
  };
  const open = (doc: PlotDocument): string[] => modelFindings(doc).filter((f) => /has no far end/.test(f.text)).map((f) => f.text);

  it("warns of no far end only for its data cable: the detail lands the rest", () => {
    expect(own).toBeDefined();
    // Clifton access: ten "Not landed" warnings for two TD33 doors whose Cable Schedule rows each read a To.
    expect(open(door(own)).every((text) => /\(A\d\)/.test(text))).toBe(true);
  });

  it("a plain reader door with no panel in the job still says so", () => {
    expect(open(door(plain)).some((text) => !/\(A\d\)/.test(text))).toBe(true);
  });
});
