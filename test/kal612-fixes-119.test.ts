import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { isRoomNumber } from "../src/agent/door-tag-spots.ts";
import { openJob } from "../src/agent/session.ts";

/**
 * KAL-612 fixes 119 (blind test set 7, round 2): line-up and placement.
 * - A plan that stacks on the closet's floor by its page measures by that page, not through an unrelated pin
 *   (job 02 bug 1: the main first floor's runs went through the community wing's pin, about 157 ft too long).
 * - Door tags are told from room numbers (job 01 bug 3: 9 of 28 readers landed on a room's name and number).
 * - `device aim --deg` lists what it aimed, as `--at` and `--along` do (job 03 bug 4).
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const HALF_INCH_SCALE = `1/16" = 1'-0"`;
let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f119-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const reply = (...a: string[]): Promise<any> => runCommand(root, a) as Promise<any>;
const run = async (...a: string[]): Promise<any> => {
  const r = await reply(...a);
  if (!r.ok) throw new Error(`${a.join(" ")}: ${r.error}`);
  return r.result;
};
type Cells = Record<string, string>;
async function cable(job: string): Promise<Cells[]> {
  const shown = (await run("schedule", "show", job, "cable")) as { groups?: { rows: { cells: Cells }[] }[]; rows?: { cells: Cells }[] };
  return (shown.groups ?? [{ rows: shown.rows ?? [] }]).flatMap((group) => group.rows.map((row) => row.cells));
}
const feetOf = (row: Cells | undefined): number => Number((row?.Length ?? "").replace(/[^0-9.]/g, "") || NaN);
const deviceAt = (job: string, door: string) => {
  const device = openJob(root, job).document.devices.find((one) => one.fields?.door === door);
  return device && device.placement.kind === "placed" ? { x: device.placement.xIn, y: device.placement.yIn } : null;
};

describe("a plan that stacks on its page skips an unrelated pin (item 1)", { timeout: 240_000 }, () => {
  it("measures the main first floor by its page, though the wing's two plans are pinned (job 02 bug 1)", async () => {
    await run("job", "new", "M", "--name", "M");
    await run("sheet", "floor", "M", "B01", "--floor", "1");
    await run("sheet", "add", "M", "--section", "B", "--name", "Main 2", "--floor", "2");
    await run("sheet", "add", "M", "--section", "B", "--name", "Wing 1", "--floor", "1");
    await run("sheet", "add", "M", "--section", "B", "--name", "Wing 2", "--floor", "2");
    // The main floors are one page each that stack; the wing's two floors are drawn side by side on one page.
    for (const sheet of ["B01", "B02"]) await run("sheet", "plan", "M", sheet, "--file", PLAN, "--page", "1", "--crop", "100,100,2900,2060", "--printed", HALF_INCH_SCALE);
    await run("sheet", "plan", "M", "B03", "--file", PLAN, "--page", "1", "--crop", "1600,100,2900,2060", "--printed", HALF_INCH_SCALE);
    await run("sheet", "plan", "M", "B04", "--file", PLAN, "--page", "1", "--crop", "100,100,1400,2060", "--printed", HALF_INCH_SCALE);
    await run("closet", "add", "M", "--floor", "1", "--name", "MDF");
    await run("closet", "spot", "M", "MDF", "--sheet", "B01", "--at", "12,10");
    await run("closet", "spot", "M", "MDF", "--sheet", "B02", "--riser", "--at", "12,10");
    await run("closet", "floor-rule", "M", "--floor", "2", "--closet", "MDF");
    await run("device", "add", "M", "--block", "C", "--sheet", "B02", "--at", "14,10", "--location", "Corridor");
    await run("pathway", "add", "M", "--sheet", "B02", "--kind", "homeRun", "--to", "MDF", "--points", "14,10 12,10", "--devices", "C-2-01");
    const before = feetOf((await cable("M")).find((one) => one.From === "C-2-01"));
    // His pin between the wing's two plans: it has nothing to do with the main floors.
    await run("sheet", "line-up", "M", "B04", "--at", "14,10", "--to", "B03", "--to-at", "16,10");
    const row = (await cable("M")).find((one) => one.From === "C-2-01");
    expect(row?.Pathway).toBe("Home run to MDF, down 1 floor");
    // 2 in at about 23 ft an inch, 14 ft down, no leg on floor 1 (the riser lands on the MDF), 10 ft slack. Through the
    // wing's pin the riser landed 16 in off on floor 1: 449 ft.
    expect(feetOf(row)).toBe(before);
    expect(feetOf(row)).toBe(70);
  });
});

/**
 * A 36 x 24 in plan at 1/8" = 1'-0": room tags print the name over the number, door tags the number alone. 205 has a
 * room tag and a door tag; 206 only a room tag; 207 a room tag on one line ("OFFICE 207") and a door tag; 208 a door tag
 * with a name three lines above it, too far to be its room's.
 */
async function roomsPlan(file: string): Promise<string> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([36 * 72, 24 * 72]);
  const text = (words: string, x: number, y: number) => page.drawText(words, { x, y, size: 14, font });
  text(`SECOND FLOOR PLAN   SCALE: 1/8" = 1'-0"`, 216, 1600);
  page.drawRectangle({ x: 216, y: 216, width: 240 * 9, height: 120 * 9, borderWidth: 4 });
  text("STORAGE", 600, 900);
  text("205", 615, 883);
  text("205", 900, 700);
  text("CLOSET", 1200, 900);
  text("206", 1210, 883);
  text("OFFICE 207", 1600, 900);
  text("207", 1900, 700);
  text("LOUNGE", 600, 500);
  text("208", 610, 450);
  writeFileSync(file, await pdf.save());
  return file;
}

describe("door tags, not room numbers (item 2)", { timeout: 240_000 }, () => {
  beforeAll(async () => {
    await run("job", "new", "R", "--name", "R");
    await run("sheet", "plan", "R", "B01", "--file", await roomsPlan(path.join(root, "rooms.pdf")));
  }, 120_000);

  it("puts each door on its door tag, and names a door that prints only as a room's number", async () => {
    const out = await run("device", "add", "R", "--block", "CR", "--sheet", "B01", "--doors", "205,206,207,208");
    expect(out.roomNumberOnly).toEqual(["206"]);
    expect(out.roomNumberOnlyNote).toBe("The plan prints 206 only as a room's number, under the room's name, with no door tag, so that door gets no Device. Give each spot with --at x,y.");
    expect(out.printedTwice).toBeUndefined();
    expect(out.notOnPlan).toBeUndefined();
    expect(deviceAt("R", "206")).toBeNull();
    // Each door sits on the number printed alone, not on the room tag 200 pt above and to its left.
    const words = await run("plan", "text", path.join(root, "rooms.pdf"), "--find", "205|207|208", "--job", "R", "--sheet", "B01");
    const lines = words.lines as { text: string; x: number; at: { x: number; y: number } }[];
    for (const [door, x] of [["205", 900], ["207", 1900], ["208", 610]] as const) {
      const tag = lines.find((line) => line.text === door && Math.abs(line.x - x) < 1)!;
      const at = deviceAt("R", door)!;
      expect(Math.hypot(at.x - tag.at.x, at.y - tag.at.y), door).toBeLessThan(0.1);
    }
  });

  it("refuses with the reason when every door prints only as a room's number", async () => {
    const r = await reply("device", "add", "R", "--block", "CR", "--sheet", "B01", "--doors", "206");
    expect(r.ok).toBe(false);
    expect(String(r.error)).toContain("only as a room's number");
  });

  it("tells a room's number by a name on its run or right above it", () => {
    const word = (text: string, x0: number, y0: number, x1: number) => ({ text, x0, y0, x1, y1: y0 + 0.2 });
    const number = word("10N18", 11, 11.8, 11.3);
    expect(isRoomNumber(number, "10N18", [word("AV CLOSET", 10.8, 11.56, 11.5), number])).toBe(true);
    expect(isRoomNumber(word("CLASSROOM 103", 5, 5, 7), "103", [])).toBe(true);
    // Another door tag above is no name; a name off to the side or three lines up is not this number's room.
    expect(isRoomNumber(number, "10N18", [word("10M16", 11, 11.56, 11.3), number])).toBe(false);
    expect(isRoomNumber(number, "10N18", [word("STORAGE", 12, 11.56, 12.5), number])).toBe(false);
    expect(isRoomNumber(number, "10N18", [word("LIGHT LOCK", 10.8, 11.2, 11.5), number])).toBe(false);
  });
});

describe("device aim --deg lists what it aimed (item 3)", { timeout: 240_000 }, () => {
  it("replies with each tag and its degrees, as --at does (job 03 bug 4)", async () => {
    await run("job", "new", "A", "--name", "A");
    await run("device", "add", "A", "--block", "C", "--sheet", "B01", "--at", "5,5", "--at", "8,5");
    const out = await run("device", "aim", "A", "C-1-01,C-1-02", "--deg", "450");
    expect(out.aimed).toEqual([
      { tag: "C-1-01", deg: 90 },
      { tag: "C-1-02", deg: 90 },
    ]);
    const dry = await run("device", "aim", "A", "C-1-01", "--deg", "180", "--dry-run");
    expect(dry.aimed).toEqual([{ tag: "C-1-01", deg: 180 }]);
  });
});
