// Bughunt 19: bughunt 18's left list, then a small hotel (docs/ui/build-v4/BUGHUNT-19.md).
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { applyAction, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { DOOR_VERKADA_MANTRAP } from "../src/document/typical-gen/presets/door-verkada-mantrap.ts";
import { manTrapPartners, withManTrapNote } from "../src/document/set-schedules/man-trap.ts";
import { builtinTypicalsLibrary as library } from "../src/document/typicals-builtin.ts";

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};
type Rows = { rows: { cells: Record<string, string> }[]; heading?: string };
const groups = async (job: string, table: string) => {
  const shown = (await ok("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return shown.groups ?? [shown];
};
const cells = async (job: string, table: string) => (await groups(job, table)).flatMap((g) => g.rows.map((r) => r.cells));
const codes = (job: string) => docOf(job).typicals.map((t) => `${t.family}${t.number}`).sort();

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh19-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 19: the man trap (Left 1)", { timeout: 180000 }, () => {
  const JOB = "Vest";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", "Vestibule Test");
    await ok("closet", "add", JOB, "--floor", "1", "--room", "105");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "5.6,15.6", "--location", "MDF");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,10", "--door", "100A", "--typical", "A10", "--location", "Vestibule");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "6,10", "--door", "100B", "--typical", "A10", "--location", "Vestibule");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "9,10", "--door", "101", "--location", "Office");
  }, 180000);

  it("A10 passes the circuit checker and draws with no clash", () => {
    expect(checkCircuit(DOOR_VERKADA_MANTRAP).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    const drawn = generateTypical(DOOR_VERKADA_MANTRAP);
    expect(drawn.report.undrawn).toEqual([]);
    expect(drawn.report.conflicts ?? []).toEqual([]);
    const lib = library().typicals.find((t) => t.library?.id === "lib-door-a10")!;
    expect(lib.subtitle).toContain("Man-Trap");
    // No invented part numbers: the reader and the motion sensor are the only parts with one.
    expect(lib.parts.filter((p) => p.partNumber).map((p) => p.partNumber).sort()).toEqual(["AD34", "DS160"]);
  });

  it("wires the lock through the paired door's interlock contact, as Verkada's man trap does", () => {
    const il = DOOR_VERKADA_MANTRAP.cables.find((c) => c.id === "IL")!;
    expect(il.conductors.flatMap((k) => k.to.map((t) => t.part))).toEqual(["DC2", "DC2"]);
    expect(Object.values(il.homeTerminals ?? {}).join(" ")).toContain("paired door");
    const words = DOOR_VERKADA_MANTRAP.notes!.paragraphs.join(" ");
    expect(words).toContain("voltage switch on the AC42 to None");
    expect(words).toContain("trigger input");
  });

  it("names each door's partner on I01 and lands the IL run on the partner's port", async () => {
    const rows = await cells(JOB, "access");
    const a = rows.find((r) => r["Point Name"] === "100A")!;
    const b = rows.find((r) => r["Point Name"] === "100B")!;
    expect(a.Notes).toBe("Man trap with door 100B: one opens only while the other is shut.");
    expect(b.Notes).toBe("Man trap with door 100A: one opens only while the other is shut.");
    expect(a["Access Control Board Terminations"]).toContain("IL(L3)-Door 2 COM, door 100B");
    expect(b["Access Control Board Terminations"]).toContain("IL(L3)-Door 1 COM, door 100A");
    expect(rows.find((r) => r["Point Name"] === "101")!.Notes).toBe("");
    const panel = await ok("panel", "show", JOB, "ACP-1-01");
    expect(JSON.stringify(panel)).not.toContain("Wrong landing");
  });

  it("pairs man-trap doors two by two and says when one has no partner", () => {
    const pairs = manTrapPartners([
      { key: "a", group: "p1", door: "100A" }, { key: "b", group: "p1", door: "100B" }, { key: "c", group: "p1", door: "200" }, { key: "d", group: "p2", door: "300" },
    ]);
    expect([pairs.get("a"), pairs.get("b"), pairs.get("c"), pairs.get("d")]).toEqual(["b", "a", null, null]);
    expect(withManTrapNote("", null)).toBe("Man trap with no paired door. Give one other door on this panel Type A10.");
    expect(withManTrapNote("Glass doors", "100B")).toBe("Glass doors Man trap with door 100B: one opens only while the other is shut.");
    // Typed back from Excel with the words: kept as typed, never twice.
    expect(withManTrapNote("Man trap with door 100B: one opens only while the other is shut.", "100B")).toBe("Man trap with door 100B: one opens only while the other is shut.");
  });

  it("brings in only A10 when a door drop names it (Left 4)", () => {
    expect(codes(JOB)).toEqual(["A10", "A6"]);
  });
});

describe("bughunt 19: left from bughunt 18", { timeout: 180000 }, () => {
  it("tags a new two-sided clock CWD-1-01 and an IP one CPD-1-01 (Left 2)", () => {
    let doc = newProjectDocument({ name: "School" });
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId: "block-cw2", xIn: 3, yIn: 5 } });
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId: "block-cp2", xIn: 4, yIn: 5 } });
    expect(doc.devices.map((d) => d.name)).toEqual(["CWD-1-01", "CPD-1-01"]);
  });

  it("keeps CW-2 tags in a job saved before", () => {
    const fresh = newProjectDocument({ name: "Old" });
    const old = serializePlot(fresh).replaceAll('"CWD"', '"CW-2"');
    let doc = parsePlot(old);
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId: "block-cw2", xIn: 3, yIn: 5 } });
    expect(doc.devices.map((d) => d.name)).toEqual(["CW-2-1-01"]);
  });

  it("still finds the two-sided clock by its old name on the command line", async () => {
    await ok("job", "new", "Clocks", "--name", "Clocks");
    await ok("device", "add", "Clocks", "--block", "CW-2", "--sheet", "B01", "--at", "4,4");
    expect(docOf("Clocks").devices.map((d) => d.name)).toEqual(["CWD-1-01"]);
  });

  it("brings in only N12 when a CD63 drop names it, not the Block's N15 (Left 4)", async () => {
    await ok("job", "new", "Poles", "--name", "Poles");
    await ok("device", "add", "Poles", "--block", "CD63", "--sheet", "B01", "--at", "4,4", "--at", "6,4", "--typical", "N12");
    const lib = docOf("Poles").typicals.map((t) => t.library?.id ?? "");
    expect(lib.some((id) => /n12/i.test(id))).toBe(true);
    expect(lib.some((id) => /n15/i.test(id))).toBe(false);
  });

  it("puts one amplifier in the head end's cabinet and buys one cabinet for two more (Left 3)", async () => {
    const JOB = "Paging";
    await ok("job", "new", JOB, "--name", "Paging");
    await ok("closet", "add", JOB, "--floor", "1", "--room", "120");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "18.9,6.8", "--location", "MDF");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "18.9,7.3", "--location", "MDF", "--zone", "1, 2");
    const cabinets = async () => (await groups(JOB, "bom")).find((g) => g.heading === "Parts")!.rows.find((r) => r.cells["Part Number"] === "MA-EWR-10-17SD")!.cells.Qty;
    expect(await cabinets()).toBe("1");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "19.4,7.3", "--location", "MDF", "--zone", "3, 4");
    expect(await cabinets()).toBe("2");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "19.9,7.3", "--location", "MDF", "--zone", "5, 6");
    expect(await cabinets()).toBe("2");
  });
});
