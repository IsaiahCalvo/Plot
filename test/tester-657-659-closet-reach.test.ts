import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * Tester reports from Codex and Grok, round 2 (Dec 1).
 * - #657: the closet pick held a run to 295 ft by a padded estimate with a fixed 10 ft of slack. It now holds the cable
 *   as installed, with the job's own slack: 30 ft of closet slack takes a 270 ft route past 295 ft, and 0 ft keeps a
 *   288 ft route on its floor's closet.
 * - #659: a backbone length he typed beats the stacked plan's straight-line guess.
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
type Cells = Record<string, string>;
async function cable(job: string): Promise<Cells[]> {
  const shown = (await ok("schedule", "show", job, "cable")) as { groups?: { rows: { cells: Cells }[] }[]; rows?: { cells: Cells }[] };
  return (shown.groups ?? [{ rows: shown.rows ?? [] }]).flatMap((group) => group.rows.map((row) => row.cells));
}
const closetOf = async (job: string, tag: string): Promise<string> => (await ok("device", "list", job)).find((one: { device: string }) => one.device === tag)?.closet;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "t657-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A plan Sheet on that floor at 1 in to 10 ft; B01 is the job's first Sheet. */
async function plan(job: string, sheet: string, floor: number): Promise<void> {
  if (sheet !== "B01") await ok("sheet", "add", job, "--section", "B", "--name", `Plan ${sheet}`, "--floor", String(floor));
  else await ok("sheet", "floor", job, "B01", "--floor", String(floor));
  await ok("sheet", "plan", job, sheet, "--file", PLAN, "--page", "1");
  await ok("sheet", "scale", job, sheet, "--from", "10,10", "--to", "11,10", "--length", "10'", "--snap", "off");
}

/** Floor 2 (B01) with TC-F, floor 1 (B02) with TC-D, the two plans lined up. */
async function twoFloors(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await plan(job, "B01", 2);
  await plan(job, "B02", 1);
  await ok("closet", "add", job, "--floor", "2", "--name", "TC-F");
  await ok("closet", "spot", job, "TC-F", "--sheet", "B01", "--at", "3,3");
  await ok("closet", "add", job, "--floor", "1", "--name", "TC-D");
  await ok("closet", "spot", job, "TC-D", "--sheet", "B02", "--at", "27,15");
  await ok("sheet", "line-up", job, "B01", "--at", "10,10", "--to", "B02", "--to-at", "10,10");
}

describe("the closet pick holds the cable as installed to 295 ft (#657)", { timeout: 240_000 }, () => {
  it("moves a camera to the closet a floor down once the job's slack takes its run past 295 ft", async () => {
    await twoFloors("S");
    await ok("device", "add", "S", "--block", "C", "--sheet", "B01", "--at", "20,13", "--location", "Hall");
    expect(await closetOf("S", "C-2-01")).toBe("TC-F");
    const before = Number(((await cable("S")).find((row) => row.From === "C-2-01")?.Length ?? "").replace(/[^0-9.]/g, ""));
    expect(before).toBeLessThanOrEqual(295);
    await ok("schedule", "allowances", "S", "--closet-slack", "30");
    expect(await closetOf("S", "C-2-01")).toBe("TC-D");
    const row = (await cable("S")).find((one) => one.From === "C-2-01");
    expect(Number((row?.Length ?? "").replace(/[^0-9.]/g, ""))).toBeLessThanOrEqual(295);
  });

  it("keeps a camera on its floor's closet when the job's smaller slack keeps it within 295 ft", async () => {
    await twoFloors("Z");
    await ok("device", "add", "Z", "--block", "C", "--sheet", "B01", "--at", "21.8,13", "--location", "Hall");
    // Plot's 10 ft of slack takes the 288 ft route to 298 ft: past the limit.
    expect(await closetOf("Z", "C-2-01")).toBe("TC-D");
    await ok("schedule", "allowances", "Z", "--closet-slack", "0");
    expect(await closetOf("Z", "C-2-01")).toBe("TC-F");
  });

  it("keeps a 285 ft route with no settings on its floor's closet at 295 ft, as before", async () => {
    // Codex on PR 663: 285.05 ft of route and 10 ft of slack print 295 ft, within the limit; the unrounded 295.05 moved it.
    await twoFloors("P");
    await ok("device", "add", "P", "--block", "C", "--sheet", "B01", "--at", "21.505,13", "--location", "Hall");
    expect(await closetOf("P", "C-2-01")).toBe("TC-F");
    expect((await cable("P")).find((row) => row.From === "C-2-01")?.Length).toBe("295 ft");
  });
});

describe("a typed backbone length beats the stacked plan's guess (#659)", { timeout: 240_000 }, () => {
  it("runs a floor-ruled camera across to its floor's closet and down the typed backbone", async () => {
    await twoFloors("T");
    await ok("closet", "floor-rule", "T", "--floor", "2", "--closet", "TC-D");
    await ok("device", "add", "T", "--block", "C", "--sheet", "B01", "--at", "5,4", "--location", "Hall");
    const guessed = (await cable("T")).find((one) => one.From === "C-2-01");
    expect(guessed?.Pathway).toMatch(/down 1 floor to TC-D/);
    await ok("riser", "backbone", "edit", "T", "--from", "TC-F", "--to", "TC-D", "--length", "400");
    const row = (await cable("T")).find((one) => one.From === "C-2-01");
    expect(row?.Pathway).toBe("Estimate: no route drawn, backbone to TC-D");
    expect(Number((row?.Length ?? "").replace(/[^0-9.]/g, ""))).toBeGreaterThan(400);
  });

  it("keeps the typed backbone when a nearer closet on the floor has none", async () => {
    // Codex on PR 663: TC-X on floor 2 with no backbone took the camera back to the floor-rule guess, 355 ft.
    await twoFloors("X");
    await ok("closet", "floor-rule", "X", "--floor", "2", "--closet", "TC-D");
    await ok("device", "add", "X", "--block", "C", "--sheet", "B01", "--at", "5,4", "--location", "Hall");
    await ok("riser", "backbone", "edit", "X", "--from", "TC-F", "--to", "TC-D", "--length", "400");
    await ok("closet", "add", "X", "--floor", "2", "--name", "TC-X", "--backbone", "none");
    await ok("closet", "spot", "X", "TC-X", "--sheet", "B01", "--at", "10,7");
    const row = (await cable("X")).find((one) => one.From === "C-2-01");
    expect(row?.Pathway).toBe("Estimate: no route drawn, backbone to TC-D");
    expect(Number((row?.Length ?? "").replace(/[^0-9.]/g, ""))).toBeGreaterThan(400);
  });
});
