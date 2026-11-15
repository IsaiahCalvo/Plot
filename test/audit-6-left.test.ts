import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { backupFolderFor, patchingExcelHoldsEdits, readPlot } from "../src/document/plot-store.ts";
import { parsePatchingXlsx, patchingTableOf, patchingXlsxPathFor } from "../src/document/patching.ts";
import { writeXlsxSheet } from "../src/document/xlsx.ts";
import { headEnds } from "../src/document/gear-model/head-ends.ts";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { pagingRiser } from "../src/document/systems/paging-riser.ts";
import type { SystemHost } from "../src/document/systems/host.ts";
import type { WallFieldHost } from "../src/document/wall-fields/closets.ts";
import type { PlotDocument } from "../src/document/model.ts";
import type { Device } from "../src/document/device.ts";

/**
 * The two items DECISIONS-AUDIT-6 left: (a) a zone past an amplifier's channels drops off that amplifier on
 * the wall layout and the paging riser, and the wall layout's stand-in amplifier never takes a real AMP's
 * tag; (b) `plot patching apply <job>` applies the job's Excel from the command line, as the desk's Apply.
 */

const JOB = "Audit Six";
const FILE = "Audit Six/Audit Six.plt";
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  expect(reply.ok).toBe(false);
  return reply.ok ? "" : reply.error;
}
const doc = (): PlotDocument => readPlot(path.join(root, FILE)).document;
const plt = () => path.join(root, FILE);
const wallOf = () => wallFieldSet(doc() as unknown as WallFieldHost);

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-audit6-left-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

async function threeZones(): Promise<void> {
  await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "8,16", "--location", "MDF", "--zone", "1, 2, 3");
  for (const [x, zone] of [["6", "1"], ["9", "2"], ["12", "3"]]) await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", `${x},11`, "--zone", zone!);
}

describe("(a) a zone past the channels drops off its amplifier", () => {
  it("lists only the zones on a channel under the AMP, and says the zone 3 speaker has no channel", async () => {
    await threeZones();
    const set = wallOf();
    const wall = set.gear.flatMap((g) => g.wall);
    const amp = wall.find((g) => g.tag === "AMP-1-01")!;
    expect(amp.lands.map((l) => l.tag)).toEqual(["SPK-1-01", "SPK-1-02"]);
    // No stand-in amplifier for it, and no second box tagged AMP-1-01.
    expect(wall.filter((g) => g.tag === "AMP-1-01")).toHaveLength(1);
    expect(wall.some((g) => g.partNumber === "TPU60B")).toBe(false);
    const gear = set.gear.find((g) => g.noChannel?.length)!;
    expect(gear.noChannel!.map((s) => s.tag)).toEqual(["SPK-1-03"]);
    // The drawn column says it in a plain row.
    expect(JSON.stringify(set.columns.map((c) => c.column.drawing.prims))).toContain("No amplifier channel: SPK-1-03");
  });

  it("gives the paging riser's zone 3 a plain note and no line to the amplifier", async () => {
    await threeZones();
    const riser = pagingRiser(doc() as unknown as SystemHost);
    const z3 = riser.boxes.find((b) => b.text.startsWith("Zone 3"))!;
    expect(z3.text).toContain("no amplifier channel");
    expect(riser.links.some((l) => l.from === z3.id)).toBe(false);
    expect(riser.boxes.find((b) => b.text.startsWith("Zone 2"))!.text).toContain("AMP-1-01 Ch 2");
  });

  it("gives a stand-in amplifier the next free tag, never a real AMP's", () => {
    const speaker = { id: "s1", name: "SPK-1-05" } as unknown as Device;
    const boxes = headEnds({ floor: 1, speakers: [{ device: speaker, typical: undefined }], taken: new Set(["AMP-1-01", "AMP-1-02"]) }, []);
    expect(boxes.filter((b) => b.equipment.partNumber === "TPU60B").map((b) => b.tag)).toEqual(["AMP-1-03"]);
  });

  it("tags the wall layout's stand-in for unfed speakers apart from the AMP on the plan", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "8,16", "--location", "MDF", "--zone", "1");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "6,11", "--zone", "1");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "9,11", "--zone", "7");
    const wall = wallOf().gear.flatMap((g) => g.wall);
    const tags = wall.filter((g) => /^AMP-/.test(g.tag)).map((g) => g.tag);
    expect(new Set(tags).size).toBe(tags.length);
    const standIn = wall.find((g) => g.partNumber === "TPU60B")!;
    expect(standIn.tag).toBe("AMP-1-02");
    expect(standIn.lands.map((l) => l.tag)).toEqual(["SPK-1-02"]);
  });
});

/** He types into the job's Excel: `edit` gets each row's cells by header and returns the new cells. */
function editExcel(edit: (cells: string[], headers: string[]) => string[], extra: string[][] = []): void {
  const table = patchingTableOf(doc()).map((r) => [...r]);
  const headers = table[0]!;
  const rows = [headers, ...table.slice(1).map((cells) => edit(cells, headers)), ...extra];
  writeFileSync(patchingXlsxPathFor(plt()), writeXlsxSheet({ sheetName: "Patching Schedule", rows }));
}
const col = (headers: string[], name: string) => headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());
const setCell = (cells: string[], headers: string[], tag: string, name: string, value: string) =>
  cells[0] === tag ? cells.map((c, i) => (i === col(headers, name) ? value : c)) : cells;
const ipOf = (tag: string) => doc().devices.find((d) => d.name === tag)!.patch.ip;
const appliedBackups = () => (existsSync(backupFolderFor(plt())) ? readdirSync(backupFolderFor(plt())).filter((f) => f.startsWith("applied-")) : []);

describe("(b) plot patching apply", () => {
  beforeEach(async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3", "--at", "9,3");
  });

  it("takes his Excel edits, says what the desk says, and puts the applied workbook in the backups", async () => {
    editExcel((cells, h) => setCell(cells, h, "C-1-01", "IP", "10.9.9.9"));
    // Any write now keeps his workbook and points at the command.
    const kept = await ok("device", "set", JOB, "C-1-02", "--description", "Lobby");
    expect(kept.excel).toContain("plot patching apply");
    const result = await ok("patching", "apply", JOB);
    expect(result.message).toBe("Imported from Excel. Updated 1 Block.");
    expect(result.changed).toBe(true);
    expect(ipOf("C-1-01")).toBe("10.9.9.9");
    expect(appliedBackups().some((f) => /Patching Schedule\.xlsx$/.test(f))).toBe(true);
    expect(result.backup).toBe("Plot put the workbook you applied in the job's backups folder.");
    // The job's Excel is Plot's again: the next edit reaches it.
    expect(patchingExcelHoldsEdits(plt(), doc())).toBe(false);
    await ok("device", "set", JOB, "C-1-02", "--description", "Hall");
    const rows = await parsePatchingXlsx(new Uint8Array(readFileSync(patchingXlsxPathFor(plt()))));
    expect(rows.find((r) => r.tag === "C-1-02")?.description).toBe("Hall");
  });

  it("stops on a cell changed in both until --keep says which", async () => {
    editExcel((cells, h) => setCell(cells, h, "C-1-01", "IP", "10.9.9.9"));
    await ok("device", "set", JOB, "C-1-01", "--ip", "10.1.1.1");
    const error = await fails("patching", "apply", JOB);
    expect(error).toContain("Plot and Excel disagree on 1 cell.");
    expect(error).toContain("--keep plot or --keep excel");
    expect(error).toContain("- C-1-01 IP: Plot 10.1.1.1, Excel 10.9.9.9");
    expect(ipOf("C-1-01")).toBe("10.1.1.1");
    expect(appliedBackups()).toEqual([]);
    expect(await fails("patching", "apply", JOB, "--keep", "theirs")).toContain("--keep takes plot or excel");
    await ok("patching", "apply", JOB, "--keep", "excel");
    expect(ipOf("C-1-01")).toBe("10.9.9.9");
  });

  it("lists a row it can't place, and adds it with --block", async () => {
    const headers = patchingTableOf(doc())[0]!;
    editExcel((cells) => cells, [headers.map((h, i) => (i === 0 ? "ZZ-1-01" : h.toLowerCase() === "ip" ? "10.2.2.2" : ""))]);
    const first = await ok("patching", "apply", JOB, "--dry-run");
    expect(first.review).toEqual([{ tag: "ZZ-1-01", why: "No Block has this tag, and Plot can't tell which Block it is from the prefix." }]);
    expect(first.next).toContain("--block TAG=Block");
    expect(appliedBackups()).toEqual([]);
    const added = await ok("patching", "apply", JOB, "--block", "ZZ-1-01=C");
    expect(added.message).toBe("Imported from Excel. No Block changed, added 1 Unplaced.");
    expect(doc().devices.find((d) => d.name === "ZZ-1-01")?.placement.kind).toBe("unplaced");
  });

  it("says where the job's Excel should be when it is missing", async () => {
    rmSync(patchingXlsxPathFor(plt()));
    expect(await fails("patching", "apply", JOB)).toContain("Audit Six Patching Schedule.xlsx is not in the job folder.");
  });
});
