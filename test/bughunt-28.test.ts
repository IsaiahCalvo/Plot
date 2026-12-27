// Bughunt 28: bughunt 27's left list, then a two-building campus (docs/ui/build-v4/BUGHUNT-28.md).
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { accessSchedule } from "../src/document/set-schedules/access.ts";
import { cableSchedule } from "../src/document/set-schedules/cable.ts";
import { typicalsOnDetailSheet } from "../src/document/detail-sheets.ts";
import { allSheets } from "../src/document/sheet.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { nextDuplicateFloor } from "../src/sheet/duplicate-ui.ts";
import type { Typical } from "../src/document/typicals.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { boardRows } from "../src/document/panel-layout/schedules.ts";
import { panelNotes } from "../src/document/panel-layout/notes.ts";
import { cameraSchedule } from "../src/document/set-schedules/camera.ts";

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
/** The Typical as its detail page prints it. */
const printed = (doc: PlotDocument, lib: string): Typical =>
  allSheets(doc).flatMap((sheet) => typicalsOnDetailSheet(doc as never, sheet)).find((t) => t.library?.id === lib)!;
const words = (t: Typical): string => [...t.notes, JSON.stringify(t.wiring)].join("\n");
const warnings = (doc: PlotDocument): string[] => setWarnings(doc as never).map((w) => setWarningText(w as never));

/** A store's paging: four new speakers on one zone and a Nyquist amplifier in its IDF, with a PA head end when asked. */
async function paging(job: string, head: boolean): Promise<PlotDocument> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "IDF", "--room", "105");
  await ok("closet", "spot", job, "IDF", "--sheet", "B01", "--at", "10,10");
  for (const x of [3, 5, 7, 9]) await ok("device", "add", job, "--block", "SPK", "--sheet", "B01", "--at", `${x},8`, "--zone", "1");
  await ok("device", "add", job, "--block", "AMP", "--sheet", "B01", "--at", "10,11", "--location", "IDF 105", "--zone", "1");
  if (head) await ok("device", "add", job, "--block", "PA", "--sheet", "B01", "--at", "11,11", "--location", "IDF 105");
  await ok("closet", "land-all", job);
  return docOf(job);
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh28-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 28: bughunt 27's left list", () => {
  it("names only what the job has on a Nyquist amplifier with no head end, and warns (Left 2)", async () => {
    const doc = await paging("Store", false);
    const amp = words(printed(doc, "lib-av-v18"));
    expect(amp).not.toContain("V17");
    expect(amp).not.toContain("TL-SG1016PE");
    expect(amp).toContain("To Network Switch in Closet");
    expect(warnings(doc)).toContain("Paging: AMP-1-01 needs a Nyquist system controller to page, and the job has none. Add a PA head end (Type V17), or give it the Typical of the amplifier you use.");
    // New speakers on a new store: no existing-wire words.
    const spk = words(printed(doc, "lib-av-v11"));
    expect(spk).not.toMatch(/existing/i);
    expect(spk).toContain("1. Loop the speaker line in and out on each speaker's terminals.");
  });

  it("keeps the head-end swap's words where the job has its head end (Left 2)", async () => {
    const doc = await paging("School", true);
    expect(words(printed(doc, "lib-av-v18"))).toContain("(Type V17)");
    // A head end alone does not say the wire is old: Plot places one on a new building too (KAL-1016).
    const either = words(printed(doc, "lib-av-v11"));
    expect(either).not.toMatch(/Existing Zone|existing, toned|Head-end swap/);
    expect(either).toContain("Where a zone's wire is existing, tone and label its pair, and check its watts before you land it.");
    await ok("device", "status", "School", "SPK-1-01", "existing");
    expect(words(printed(docOf("School"), "lib-av-v11"))).toContain("Head-end swap on existing wire");
    expect(warnings(doc).filter((w) => w.includes("system controller"))).toEqual([]);
  });

  it("counts an amplifier's zone line once, on the wall layout and the Bill of Materials (Left 3)", async () => {
    const doc = await paging("Count", false);
    const closets = closetsOf(doc as never);
    // One line comes into the closet for the zone, as the Bill of Materials below and the riser count it (look pass 11,
    // Fort Lee G01). It read 5 before bughunt 28 (the amplifier's own line counted too), then 4, one per speaker.
    expect(closetGear(doc as never, closets[0]!, closets.length, closets).runs.find((r) => r.code === "U1")?.count).toBe(1);
    const rows = cableSchedule(doc as never).groups.flatMap((g) => g.rows).map((r) => r.cells);
    // The amplifier's row stays, naming its zone and sharing its speakers' tag (bughunt 7).
    expect(rows.filter((cells) => cells.includes("U1")).map((cells) => `${cells[0]} ${cells[3]}`)).toEqual(["ZN-01-01 AMP-1-01", "ZN-01-01 SPK-1-01", "ZN-01-01 SPK-1-02", "ZN-01-01 SPK-1-03", "ZN-01-01 SPK-1-04"]);
    const bom = bomSchedule(doc as never).groups.find((g) => g.heading === "Cables")!.rows.map((r) => r.cells.join(" | "));
    // One zone, one line home: its four speakers loop on it (Nov 9 audit; the amplifier's own line still adds none).
    expect(bom.find((row) => row.startsWith("U1 "))).toContain("| 1 | 1 run looped through 4 speakers");
  });

  it("offers a site plan's copy its own floor, and a floor plan's the next (Left 4)", () => {
    const sheet = (name: string, drawingTitle: string) => ({ name, buildingFloor: 1, titleBlock: { drawingTitle } }) as never;
    expect(nextDuplicateFloor(sheet("Site Plan", "Site Plan"))).toBe(1);
    expect(nextDuplicateFloor(sheet("B01", "Overall Site Plan"))).toBe(1);
    expect(nextDuplicateFloor(sheet("B01", "First Floor Plan"))).toBe(2);
    // Floors 2 and 3 are drawn already: the copy is offered the fourth.
    expect(nextDuplicateFloor(sheet("B01", "First Floor Plan"), [1, 2, 3])).toBe(4);
  });

  it("lists a wireless lock's own reader and REX on I01 (Left 5)", async () => {
    const JOB = "Wireless";
    await ok("job", "new", JOB, "--name", JOB);
    await ok("block", "add", JOB, "--name", "GW", "--figure", "gateway", "--category", "Wireless Locks", "--typical", "M4");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B01", "--at", "8,8");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "7,8", "--door", "100");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "9,8", "--door", "104", "--typical", "C1");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "10,8");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
    const table = accessSchedule(docOf(JOB) as never);
    const list = table.columns.findIndex((column) => column.key === "devices");
    const row = (door: string) => table.groups.flatMap((group) => group.rows).find((one) => one.cells.includes(door))!.cells[list];
    expect(row("100")).toBe("CR(T1),DC(T1),REX(T1),LU(T1)");
    expect(row("104")).toBe("CR(T2),DC(T2),REX(T2),LU(T2)");
  });
});

describe("bughunt 28: a two-building campus with a guard booth and a gate", () => {
  /** A guard booth on a site plan: its door on its own AC12, its camera, the gate's intercom. */
  async function booth(job: string): Promise<void> {
    await ok("job", "new", job, "--name", job);
    await ok("sheet", "title", job, "B01", "--field", "drawingTitle", "--value", "Site Plan");
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "6,8", "--door", "G1");
    await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "4,8");
    await ok("panel", "set", job, "ACP-1-01", "--model", "AC12");
    await ok("panel", "assign", job, "CR-1-01", "--panel", "ACP-1-01");
    await ok("device", "add", job, "--block", "IC", "--sheet", "B01", "--at", "9,9", "--typical", "D2", "--door", "GATE");
  }

  it("says an AC12 runs on PoE, with no battery, on H01 and its Panel Type page", async () => {
    await booth("Booth");
    const job = panelJob(docOf("Booth") as never);
    const build = job.builds.find((b) => b.panel.tag === "ACP-1-01")!;
    expect(boardRows([build], () => "A1 (L01)")[0]![5]).toBe("PoE");
    expect(panelNotes(build)[0]).toBe("Each Verkada controller comes as one sealed box: its board and power supply are inside. Do not open it to add parts.");
  });

  it("points a copied site plan's door at the copied panel, not the source's", async () => {
    await booth("Copy");
    await ok("sheet", "duplicate", "Copy", "B01", "--floor", "1");
    const doc = docOf("Copy");
    const copy = doc.devices.find((d) => d.name === "CR-1-02")!;
    expect(copy.fields?.panel).toBe("ACP-1-02");
    // The source door keeps its own panel, and no panel's typed AC12 reads as unknown.
    expect(doc.devices.find((d) => d.name === "CR-1-01")!.fields?.panel).toBe("ACP-1-01");
    expect(panelJob(doc as never).findings.filter((f) => f.text.startsWith("Model unknown"))).toEqual([]);
  });

  it("knows a typed AC12 with only the gate's intercom on it", async () => {
    await booth("Gate");
    await ok("device", "delete", "Gate", "CR-1-01");
    const job = panelJob(docOf("Gate") as never);
    expect(job.findings.filter((f) => f.text.startsWith("Model unknown"))).toEqual([]);
  });

  it("prints Open to Structure for a fisheye in a warehouse, as for its domes", async () => {
    await ok("job", "new", "Deck", "--name", "Deck");
    await ok("device", "add", "Deck", "--block", "Verkada CF83-E", "--sheet", "B01", "--at", "6,8", "--location", "Warehouse 200");
    await ok("device", "add", "Deck", "--block", "Verkada CD43", "--sheet", "B01", "--at", "8,8", "--location", "Warehouse 200");
    const table = cameraSchedule(docOf("Deck") as never);
    const col = table.columns.findIndex((c) => c.header === "Ceiling Type");
    expect(table.groups.flatMap((g) => g.rows).map((r) => r.cells[col])).toEqual(["Open to Structure", "Open to Structure"]);
  });
});
