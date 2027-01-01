import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { terminationTable } from "../src/document/panel-layout/draw-tables.ts";
import { distributionRows } from "../src/document/panel-layout/schedules.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * KAL-612 blind test 7, fixes 123: access control and power.
 * - An iSTAR door's in and out readers stay on one kit (School 35 SE-300 p12, SE-702A p18).
 * - The second M8 an FPO250-M8's locks 9 to 16 land on is bought as its own part (LifeSafety's model number decoder:
 *   FPO250-M8 is the supply and one M8; Galaxy H01 to H08 p14 to p21 hang two).
 * - A door station Typical prints the cable its stations ride (School 35 SE-000 p1: cable I, CAT 5e, for intercoms).
 * - A spare blank ACP in an iSTAR closet buys no kit while no door lands on it.
 */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f123-"));
  setNightlyForRun(true);
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

const run = async (...argv: string[]): Promise<Record<string, unknown>> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return (reply as unknown as { result: Record<string, unknown> }).result;
};
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
const jobOf = (job: string) => panelJob(docOf(job));
const buildOf = (job: string, tag: string) => jobOf(job).builds.find((b) => b.panel.tag === tag)!;
const spots = (n: number, x0 = 3, y0 = 4): string[] => Array.from({ length: n }, (_, i) => ["--at", `${x0 + (i % 10) * 0.8},${y0 + Math.floor(i / 10) * 0.8}`]).flat();
const doorsOn = (job: string, tag: string) => buildOf(job, tag).landings.map((l) => l.door.name);
type BomRow = { cells: Record<string, string> };
const bomRows = async (job: string): Promise<BomRow[]> => ((await run("schedule", "show", job, "bom")) as unknown as { groups: { rows: BomRow[] }[] }).groups.flatMap((g) => g.rows);

describe("item 1: an iSTAR door's in and out readers stay on one kit (School 35 round 3 bug 1)", () => {
  const JOB = "Pairs";
  beforeAll(async () => {
    await run("job", "new", JOB, "--name", JOB);
    await run("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await run("panel", "set", JOB, "ACP-1-01", "--model", "iSTAR Ultra SE");
    // Fifteen single doors and one in/out door, every one named to the first kit, as doors placed while the closet had one ACP.
    const rows = [
      ...Array.from({ length: 15 }, (_, i) => ({ block: "CR", sheet: "B01", at: `${3 + (i % 10) * 0.8},${4 + Math.floor(i / 10) * 0.8}`, door: `D${i + 1}`, panel: "ACP-1-01", typical: "A1", location: `Room ${i + 1}` })),
      { block: "CR", sheet: "B01", at: "10,9", door: "Z1", panel: "ACP-1-01", typical: "A1", location: "Main entry (outside)" },
      { block: "CR", sheet: "B01", at: "10,9.4", door: "Z1", panel: "ACP-1-01", typical: "A1", location: "Main entry (inside)", description: "Exit reader" },
    ];
    writeFileSync(path.join(root, "pairs.json"), JSON.stringify(rows));
    await run("device", "add", JOB, "--from", path.join(root, "pairs.json"));
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18.6,6.6", "--location", "Storage");
  }, 240_000);

  it("sends a door with one free reader port left to the next kit with its exit reader", () => {
    expect(doorsOn(JOB, "ACP-1-02")).toEqual(["Z1", "Z1 Exit"]);
    const first = doorsOn(JOB, "ACP-1-01");
    expect(first).toHaveLength(15);
    expect(first).not.toContain("Z1");
    expect(first).not.toContain("Z1 Exit");
  });
});

describe("item 2: an FPO250-M8 buys its second M8 once a lock lands on it (Galaxy round 3 gap 12)", () => {
  const BIG = "Sixteen";
  const SMALL = "Six";
  beforeAll(async () => {
    for (const [job, n] of [[BIG, 12], [SMALL, 6]] as const) {
      await run("job", "new", job, "--name", job);
      await run("closet", "add", job, "--floor", "1", "--name", "MDF", "--room", "Storage");
      await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage", "--model", "LNL-X3300");
      await run("device", "add", job, "--block", "CR", "--sheet", "B01", ...spots(n), "--typical", "A1");
      await run("panel", "set", job, "ACP-1-01", "--power", "lifesafety");
    }
  }, 240_000);

  it("buys one M8 beside each FPO250-M8 whose locks pass output 8", async () => {
    const m8 = (await bomRows(BIG)).filter((r) => r.cells["Part Number"] === "M8");
    expect(m8).toHaveLength(1);
    expect(m8[0]!.cells.Qty).toBe("1");
    expect(m8[0]!.cells.Manufacturer).toBe("LifeSafety Power");
    expect((await bomRows(BIG)).find((r) => r.cells["Part Number"] === "FPO250-M8")?.cells.Qty).toBe("1");
  });

  it("buys no second M8 and lists one board when eight locks or fewer land on the supply", async () => {
    expect((await bomRows(SMALL)).filter((r) => r.cells["Part Number"] === "M8")).toEqual([]);
    const names = distributionRows([buildOf(SMALL, "ACP-1-01")], () => "").filter((r) => /M8/.test(r[3] ?? "")).map((r) => r[2]);
    expect(names).toHaveLength(1);
    expect(names[0]).toMatch(/-PDB1$/);
  });
});

describe("item 4: a spare blank ACP in an iSTAR closet buys no kit", () => {
  const JOB = "Spare";
  beforeAll(async () => {
    await run("job", "new", JOB, "--name", JOB);
    await run("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await run("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...spots(4), "--typical", "A1");
    await run("panel", "set", JOB, "ACP-1-01", "--model", "iSTAR Ultra SE");
  }, 240_000);

  it("hangs no kit, no supply and no page on the spare, and says so when you place it", async () => {
    const added = await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18.6,6.6", "--location", "Storage");
    expect(String(added.note)).toMatch(/Plot buys no iSTAR kit for an ACP with no doors\./);
    const spare = buildOf(JOB, "ACP-1-02");
    expect(spare.spare).toBe(true);
    expect(spare.boards).toEqual([]);
    expect(spare.supplies).toEqual([]);
    expect(spare.enclosure).toBeNull();
    expect(jobOf(JOB).types.flatMap((t) => t.builds.map((b) => b.panel.tag))).toEqual(["ACP-1-01"]);
    const kits = (await bomRows(JOB)).filter((r) => /^USTAR0/.test(r.cells["Part Number"] ?? "") && r.cells.Item === "Enclosure");
    expect(kits.map((r) => r.cells.Qty)).toEqual(["1"]);
    expect((await bomRows(JOB)).some((r) => /spare: no doors land on it, so no kit is bought/.test(r.cells.Description ?? ""))).toBe(true);
  });

  it("hangs the kit again once a door lands on it", async () => {
    await run("panel", "assign", JOB, "CR-1-04", "--panel", "ACP-1-02");
    const kit = buildOf(JOB, "ACP-1-02");
    expect(kit.spare).toBeUndefined();
    expect(kit.boards.map((b) => b.product.model)).toContain("GCM");
  });
});

describe("item 3: the A52 detail prints the cable its IX-DA station rides (School 35 round 3 gap 14)", () => {
  const JOB = "Station";
  const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
  const a52 = () => docOf(JOB).typicals.find((t) => typicalCode(t) === "A52")!;
  beforeAll(async () => {
    await run("job", "new", JOB, "--name", JOB);
    await run("sheet", "plan", JOB, "B01", "--file", PLAN, "--page", "1");
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await run("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "8,6", "--typical", "A52", "--door", "100", "--location", "Vest 100");
    await run("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,10", "--location", "Hall");
    await run("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "12,10", "--location", "Hall");
    await run("cable", "add", JOB, "--code", "A5", "--description", "24AWG \u2013 4P (CAT 5e)", "--application", "IP cameras and intercoms");
  }, 240_000);

  it("starts on stock CAT 6, then the station, its detail and its note all take the cameras' CAT 5e", async () => {
    const run0 = a52().wiring!.cables.find((c) => c.plugTo === "IC")!;
    expect(run0.code).toBe("A1");
    await run("device", "set", JOB, "C-1-01", "C-1-02", "--cable", "A5");
    const cr = ((await run("device", "list", JOB)) as unknown as { device: string; cable: string }[]).find((d) => d.device === "CR-1-01")!;
    expect(cr.cable.split(",")).toContain("A5");
    const typical = a52();
    expect(typical.wiring!.cables.find((c) => c.plugTo === "IC")!.code).toBe("A5");
    const poe = [...typical.notes, ...(typical.wiring!.notes?.paragraphs ?? [])].filter((line) => /PoE/.test(line));
    expect(poe.length).toBeGreaterThan(0);
    for (const line of poe) expect(line).not.toMatch(/\bA1\b/);
    expect(poe.some((line) => /\(A5, 802\.3af\)/.test(line))).toBe(true);
  });

  it("leaves the station's PoE run off the access panel's Cables column", () => {
    const table = terminationTable(buildOf(JOB, "ACP-1-01"), () => "");
    const row = table.rows.find((r) => r[2] === "100")!;
    expect(row).toBeDefined();
    expect(row[5]).not.toMatch(/\bA[15]\b/);
    expect(row[5]).toMatch(/E1/);
  });

  it("goes back to CAT 6 when the cameras split", async () => {
    await run("device", "set", JOB, "C-1-01", "--cable", "A1");
    expect(a52().wiring!.cables.find((c) => c.plugTo === "IC")!.code).toBe("A1");
  });
});
