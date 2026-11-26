import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { cliWord } from "../src/document/cli-word.ts";
import { networkCableHint } from "../src/document/network-cable-hint.ts";

/**
 * KAL-612 fixes 101 (blind test set 6, round 3, small and new):
 * - A hint's pasted command keeps a job name with a space in quotes (job 03 bug 3).
 * - A reader typed "HID Signo 40" on a Typical whose reader row names no maker buys from HID, not TBD (job 02 bug 4).
 * - A wall page whose closets he set to the owner's network, so it draws no rack, is titled Wall Layouts (job 02 bug 5).
 * - Patch panels follow the cable, not the closet: bought while the contractor pulls the CAT6, none once it is by others
 *   (job 04 bug 6; Schneider 550 Madison p.27, Galaxy SEC-G01/G02; set 1 Bellmawr keeps its panels).
 * - The Intercom Schedule lists each door's own door station beside the masters (job 04 gap 3; 550 Madison p.53).
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

const doc = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));

type Row = Record<string, string>;
async function rows(job: string, schedule: string): Promise<Row[]> {
  const table = await ok("schedule", "show", job, schedule);
  return table.groups.flatMap((group: { rows: { cells: Row }[] }) => group.rows.map((row) => row.cells));
}

async function floor(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("sheet", "plan", job, "B01", "--file", PLAN);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF", "--room", "120");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f101-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("a printed command keeps a job name with a space in one word (job 03 bug 3)", () => {
  it("quotes a name with a space or shell sign and leaves a plain one bare", () => {
    expect(cliWord("Galaxy L345")).toBe('"Galaxy L345"');
    expect(cliWord("MDF (Utility)")).toBe('"MDF (Utility)"');
    expect(cliWord("N")).toBe("N");
    expect(cliWord("IDF-2")).toBe("IDF-2");
  });

  it("prints the network cable hint's command with the job name quoted", { timeout: 180_000 }, async () => {
    const job = "Galaxy L345";
    await floor(job);
    await ok("device", "add", job, "--block", "C", "--sheet", "B01", "--at", "10,10", "--at", "12,10");
    await ok("sheet", "notes", job, "B01", "--add", "Network switches, patch panels and network cable are by others.");
    const hint = networkCableHint(doc(job) as never, job);
    expect(hint?.hint).toContain('plot cable edit "Galaxy L345" A1 --by others');
    const check = await ok("job", "check", job);
    expect(check.checks.networkCable.hint).toContain('plot cable edit "Galaxy L345" A1 --by others');
  });
});

describe("a reader typed by its HID model (job 02 bug 4)", { timeout: 180_000 }, () => {
  it("buys from HID, with the part after the maker, where its Typical's reader row names no maker", async () => {
    await floor("R");
    await ok("device", "add", "R", "--block", "CR", "--sheet", "B01", "--at", "10,10", "--at", "12,10", "--typical", "library:A5", "--model", "HID Signo 40");
    await ok("device", "add", "R", "--block", "CR", "--sheet", "B01", "--at", "14,10", "--typical", "library:A5", "--model", "Signo 20");
    const doors = (await rows("R", "bom")).filter((row) => /Signo/.test(row["Part Number"] ?? ""));
    expect(doors.map((row) => [row.Manufacturer, row["Part Number"], row.Qty]).sort((a, b) => a[1]!.localeCompare(b[1]!))).toEqual([
      ["HID", "Signo 20", "1"],
      ["HID", "Signo 40", "2"],
    ]);
  });
});

describe("a closet he set to the owner's network (job 02 bug 5, job 04 bug 6)", { timeout: 180_000 }, () => {
  async function closet(job: string): Promise<void> {
    await floor(job);
    await ok("gear", "add", job, "MDF", "AL600");
    for (const x of [6, 8, 10, 12, 14, 16]) await ok("device", "add", job, "--block", "C", "--sheet", "B01", "--at", `${x},10`);
    await ok("cable", "edit", job, "A1", "--by", "others");
    await ok("gear", "set", job, "MDF", "NVR-1", "--by", "others");
  }
  const gTitles = (job: string): string[] =>
    doc(job).sections.filter((section) => section.letter === "G").flatMap((section) => section.sheets.map((sheet) => sheet.titleBlock.drawingTitle));
  async function drops(job: string): Promise<void> {
    await floor(job);
    await ok("device", "add", job, "--block", "C", "--sheet", "B01", "--at", "6,10", "--at", "8,10", "--at", "10,10", "--at", "12,10", "--at", "14,10", "--at", "16,10");
    await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "6,14", "--at", "8,14");
  }
  const network = async (job: string) => (await rows(job, "bom")).filter((row) => /Patch Panel|Cable Manager/.test(`${row.Item} ${row.Description}`));

  it("titles the wall page Wall Layouts once its rack is off, and keeps the old title on Plot's default", async () => {
    await closet("W");
    expect(gTitles("W")).toContain("Wall Layouts and Rack Elevations");
    await ok("closet", "wall", "W", "MDF", "--network", "others");
    expect(gTitles("W")).toContain("Wall Layouts");
    expect(gTitles("W")).not.toContain("Wall Layouts and Rack Elevations");
    await ok("closet", "wall", "W", "MDF", "--plot", "network");
    expect(gTitles("W")).toContain("Wall Layouts and Rack Elevations");
  });

  it("buys patch panels where the contractor pulls the CAT6, on the owner's network too, and none once the cable is by others", async () => {
    // The patch panel follows the cable, not the closet: set 1 Bellmawr buys them in the owner's closets because EDC runs
    // the CAT6; 550 Madison's and Galaxy's racks hold none, as their network cable is by others.
    await drops("E");
    await ok("closet", "wall", "E", "MDF", "--wall", "existing", "--network", "others");
    expect((await network("E")).length).toBeGreaterThan(0);
    await ok("cable", "edit", "E", "A1", "--by", "others");
    expect(await network("E")).toEqual([]);
  });
});

describe("the Intercom Schedule lists each door's own door station (job 04 gap 3)", { timeout: 180_000 }, () => {
  it("adds a row for a door whose Typical draws a door station, beside the master", async () => {
    await floor("I");
    await ok("device", "add", "I", "--block", "CR", "--sheet", "B01", "--at", "10,10", "--typical", "library:B12");
    expect((await rows("I", "av")).length).toBe(0);
    await ok("device", "add", "I", "--block", "DS", "--sheet", "B01", "--at", "12,8", "--model", "IX-MV7-W");
    const table = await ok("schedule", "show", "I", "av");
    expect(table.title).toBe("Intercom Schedule");
    const door = (await rows("I", "av")).find((row) => row.Notes === "Door station");
    expect(door?.["Block Name"]).toBe("CR-1-01");
    expect([door?.Manufacturer, door?.["Model Number"], door?.Cable, door?.Type]).toEqual(["Aiphone", "IX-DA", "A1", "B12"]);
    expect(door?.["Termination Location"]).toContain("MDF");
    expect(table.sync.line).toBe("Matches the plan.");
  });
});
