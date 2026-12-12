import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 47 (blind test 3 job 03, Simon & Schuster warehouse paging), on a warehouse:
 * - A horn whose Location reads warehouse takes V19, Bogen's BDT30A, on its 30 W tap (EDC p.1: "70V dual directional 30W Horns").
 * - Horns in one long line get a coverage hint, and `paging coverage` measures an area.
 * - A head end in the owner's existing rack bills EDC's head end replacement and maintenance; a warehouse bills logistics.
 * - No school words on a warehouse: the paging riser says Network, labor's horn row names warehouses.
 * - The owner's CAT 6 backbone past a copper run warns.
 */

const JOB = "Shipping";
let root = "";
const plot = async (...argv: string[]): Promise<any> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};

beforeAll(async () => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f47-"));
  mkdirSync(path.join(root, JOB));
  await plot("job", "new", JOB, "--name", "Acme Distribution Warehouse Paging", "--systems", "Paging");
  await plot("sheet", "scale", JOB, "B01", "--scale", "1\" = 100'-0\"");
  await plot("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  await plot("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "2,2");
  await plot("closet", "wall", JOB, "MDF", "--rack", "existing", "--network", "others");
  await plot("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "2.2,2.2", "--location", "MDF");
  await plot("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "2.4,2.2", "--zone", "1", "--location", "MDF");
  const at = ["4,6", "6,6", "8,6", "10,6", "12,6", "14,6"].flatMap((spot) => ["--at", spot]);
  await plot("device", "add", JOB, "--block", "HRN", "--sheet", "B01", ...at, "--zone", "1", "--location", "Warehouse 2, Rack Aisles");
}, 120_000);

afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

type Cells = Record<string, string>;
const rows = async (table: string): Promise<Cells[]> => ((await plot("schedule", "show", JOB, table)).groups as { rows: { cells: Cells }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));

describe("a horn in a warehouse", () => {
  it("takes the BDT30A two-way horn at 30 W", async () => {
    const list = (await plot("device", "list", JOB)) as { device: string; typical: string }[];
    const horn = list.find((row) => row.device === "HRN-1-01")!;
    const av = (await rows("av")).find((row) => Object.values(row).includes("HRN-1-01"))!;
    expect(JSON.stringify(av)).toMatch(/BDT30A/);
    expect(JSON.stringify(av)).toMatch(/30 W/);
    expect(horn.typical).toMatch(/^V\d+$/);
  });
});

describe("horn coverage", () => {
  it("measures an area and the grid it takes", async () => {
    const result = await plot("paging", "coverage", JOB, "B01", "--area", "3,3 15,9");
    expect(result.horns).toHaveLength(6);
    expect(result.horns[0].reachFt).toBe(81);
    expect(result.area.coveredPercent).toBeLessThan(100);
    expect(result.gridToCover.spacingFt).toBe(114);
  });

  it("hints at horns in one long line on job check, never as a fault", async () => {
    const checks = (await plot("job", "check", JOB)).checks as Record<string, { ok: boolean; hint?: string }>;
    expect(checks.hornCoverage?.ok).toBe(true);
    expect(checks.hornCoverage?.hint).toMatch(/^Warehouse 2 on B01: its 6 horns hang in one line/);
  }, 120_000);
});

describe("labor for a warehouse head end in the owner's rack", () => {
  it("bills head end replacement, maintenance and warehouse logistics", async () => {
    const lines = (await plot("labor", "show", JOB)).lines as { rate: string; qty: number }[];
    const by = Object.fromEntries(lines.map((line) => [line.rate, line.qty]));
    expect(by["nq.replace"]).toBe(1);
    expect(by["nq.maintenance"]).toBe(1);
    expect(by["nq.logistics"]).toBe(1);
  });
});

describe("words on a warehouse", () => {
  it("says Network, not School network, on the paging riser", async () => {
    const riser = JSON.stringify(await plot("riser", "show", JOB));
    expect(riser).not.toMatch(/School network|school's/);
  });

  it("warns of the owner's CAT 6 backbone past a copper run", async () => {
    await plot("closet", "add", JOB, "--floor", "1", "--name", "IDF 1");
    await plot("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "30,20");
    await plot("closet", "edit", JOB, "IDF 1", "--backbone", "existing");
    const warned = ((await plot("job", "issue", JOB)).warnings ?? []) as string[];
    expect(warned.some((line) => /^The owner's backbone from IDF 1 to MDF is A1, copper, and about \d+ ft/.test(line))).toBe(true);
  }, 120_000);
});
