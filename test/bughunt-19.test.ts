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
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";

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
    // No invented part numbers: the contact (EDC's GRI 4460A, Frankford gap 6), the reader and the motion sensor.
    // The interlock contact is a second contact on the door, wired into the paired door's lock, so it buys its own 4460A (KAL-621).
    expect(lib.parts.filter((p) => p.partNumber).map((p) => p.partNumber).sort()).toEqual(["4460A", "4460A", "AD34", "DS160"]);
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

  it("puts one amplifier in the head end's cabinet and hangs the rest on the backboard (Left 3)", async () => {
    const JOB = "Paging";
    await ok("job", "new", JOB, "--name", "Paging");
    await ok("closet", "add", JOB, "--floor", "1", "--room", "120");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "18.9,6.8", "--location", "MDF");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "18.9,7.3", "--location", "MDF", "--zone", "1, 2");
    const cabinets = async () => (await groups(JOB, "bom")).find((g) => g.heading === "Parts")!.rows.find((r) => r.cells["Part Number"] === "MA-EWR-10-17SD")!.cells.Qty;
    expect(await cabinets()).toBe("1");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "19.4,7.3", "--location", "MDF", "--zone", "3, 4");
    // The head end's own amplifier is not bought beside the AMPs (hub job 99 gap 1), so its cabinet holds two of them.
    expect(await cabinets()).toBe("1");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "19.9,7.3", "--location", "MDF", "--zone", "5, 6");
    // EDC's OWNCS p.1 wall-mounts the amplifiers past the head end cabinet on the backboard: no second cabinet (owner OK 2026-12-02). Was 2.
    expect(await cabinets()).toBe("1");
  });
});

describe("bughunt 19: a small hotel", { timeout: 240000 }, () => {
  const JOB = "Hotel";
  const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", "Small Hotel", "--job-number", "26-190");
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Parking Level P1", "--floor", "P1");
    await ok("sheet", "plan", JOB, "B02", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "110");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18.4,7.6", "--location", "MDF");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18.4,8.2", "--location", "MDF");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
    await ok("panel", "set", JOB, "ACP-1-02", "--model", "AC42");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,14", "--door", "100A", "--typical", "A10");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,14", "--door", "100B", "--typical", "A10");
    for (const [x, door] of [[9, "102"], [14, "120"], [15, "121"], [21, "130"]] as const) {
      await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${x},12`, "--door", door);
    }
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B02", "--at", "6,10", "--location", "Parking Garage");
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B01", "--at", "6,10", "--location", "Lobby");
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "18.9,6.8", "--location", "MDF", "--zone", "1 Back of House, 2 Pool");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "14,10", "--zone", "1 Back of House");
    await ok("closet", "land-all", JOB);
  }, 240000);

  it("hands a door to the next AC42 with a free port, not No free port", async () => {
    const rows = await cells(JOB, "access");
    expect(rows.map((r) => r["Access Control Board"])).not.toContain("No free port");
    const on = (panel: string) => rows.filter((r) => r["Termination Enclosure"] === panel).length;
    expect(on("ACP-1-01") + on("ACP-1-02")).toBe(6);
    expect(Math.max(on("ACP-1-01"), on("ACP-1-02"))).toBe(4);
  });

  it("surface-mounts a garage dome: no tile mount on its row or the Bill of Materials", async () => {
    const cams = await cells(JOB, "camera");
    const garage = cams.find((r) => r.Location === "Parking Garage")!;
    const lobby = cams.find((r) => r.Location === "Lobby")!;
    expect(Object.values(garage)).toContain("Surface");
    expect(Object.values(garage)).not.toContain("ACC-MNT-REC-2");
    expect(Object.values(lobby)).toContain("ACC-MNT-REC-2");
    const parts = (await groups(JOB, "bom")).find((g) => g.heading === "Parts")!.rows.map((r) => r.cells);
    expect(parts.find((r) => r["Part Number"] === "ACC-MNT-REC-2")!.Qty).toBe("1");
  });

  it("names the paging head end by its controller on the Bill of Materials", async () => {
    const devices = (await groups(JOB, "bom")).find((g) => g.heading === "Blocks")!.rows.map((r) => r.cells);
    const head = devices.find((r) => r.Item === "V17")!;
    expect(head.Description).toBe("V17 Nyquist Paging Head End");
    expect(head["Part Number"]).toBe("NQ-SYSCTRL");
  });

  it("prints the man trap's IL run under its own tag and landing, not the door contact again", async () => {
    const rows = (await cells(JOB, "cable")).filter((r) => r.From === "CR-1-01");
    const tags = rows.map((r) => r["Cable Tag"]);
    expect(new Set(tags).size).toBe(tags.length);
    const il = rows.find((r) => r["Cable Tag"] === "IL-D-01-01")!;
    expect(Object.values(il).join(" ")).toContain("COM (paired door)");
  });

  it("draws the speakers into the head end that feeds them, with no AMP box", () => {
    const model = buildRiserModel(docOf(JOB) as unknown as RiserHost);
    const mdf = model.closets.find((info) => info.closet.name === "MDF")!;
    const paging = mdf.direct?.find((run) => run.code.includes("U1"));
    expect(paging?.lines).toEqual(["PA-1-01"]);
  });

  it("hangs the head end's speakers on its own cabinet, with no second amplifier cabinet, and counts each line once", () => {
    const doc = docOf(JOB);
    const closets = closetsOf(doc as never);
    const gear = closetGear(doc as never, closets.find((c) => c.name.startsWith("MDF"))!, closets.length, closets);
    const pa = gear.wall.filter((g) => g.tag === "PA-1-01");
    expect(pa.map((g) => g.partNumber)).toEqual(["MA-EWR-10-17SD"]);
    expect(pa[0]!.lands.map((l) => l.tag)).toEqual(["SPK-1-01"]);
    expect(gear.runs.find((r) => r.code === "U1")?.count).toBe(1);
  });
});
