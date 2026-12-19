import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { dinSupplyFor, takesDinSupply } from "../src/document/wall-fields/enclosure-power.ts";

/**
 * Blind test set 6 round 6 (KAL-612), fixes 109.
 * - The elevator controller's own CAT 6 row names the plan it hangs on, not its panel's (job 04, rough 3).
 * - A bank of turnstile lanes lists each master pedestal's desk control cable, power cable and the maker's pedestal
 *   interconnect on the Cable Schedule, as Schneider's SEC-T01 does; a lone lane keeps its own cables (job 04, gap 10).
 * - Each Cisco IE 4000 in an outdoor enclosure takes its own DIN-rail supply (job 01, bug 4).
 */

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
type Group = { heading?: string; rows: { cells: Record<string, string> }[] };
async function groupsOf(job: string): Promise<{ heading?: string; cells: Record<string, string>[] }[]> {
  const shown = (await ok("schedule", "show", job, "cable")) as Group & { groups?: Group[] };
  return (shown.groups ?? [shown]).map((g) => ({ heading: g.heading, cells: g.rows.map((r) => r.cells) }));
}
const at = (...spots: string[]) => spots.flatMap((spot) => ["--at", spot]);

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f109-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

describe("the elevator controller's page", { timeout: 300_000 }, () => {
  const JOB = "Cabs";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Roof", "--floor", "R");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await ok("closet", "add", JOB, "--floor", "R", "--name", "IDF", "--room", "EMR");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...at("3,4", "4,4"), "--typical", "G1");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AMAG");
  }, 300_000);

  it("beside its panel, it keeps its panel's page", async () => {
    const elev = (await groupsOf(JOB)).find((g) => g.heading === "Elevator Controllers")?.cells ?? [];
    expect(elev.map((r) => r.Page)).toEqual(["B01"]);
  });

  it("in the room he names, it names that room's plan", async () => {
    await ok("panel", "set", JOB, "ACP-1-01", "--elevator-room", "IDF");
    const elev = (await groupsOf(JOB)).find((g) => g.heading === "Elevator Controllers")?.cells ?? [];
    expect(elev).toEqual([expect.objectContaining({ "Termination Location": "IDF (EMR)", Page: "B02" })]);
  });
});

describe("a bank of turnstile lanes on the Cable Schedule", { timeout: 300_000 }, () => {
  const JOB = "Lobby";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Security");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Security");
    await ok("block", "add", JOB, "--name", "Turnstile", "--figure", "cardReader", "--category", "Doors", "--prefix", "TS", "--typical", "T1");
    await ok("device", "add", JOB, "--block", "Turnstile", "--sheet", "B01", ...at("6,8", "6.5,8", "7,8"), "--location", "Lobby");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor", "--floor", "2");
    await ok("device", "add", JOB, "--block", "Turnstile", "--sheet", "B02", "--at", "6,8", "--location", "Garage");
  }, 300_000);

  it("lists a control cable, a power cable and an interconnect for each master pedestal", async () => {
    const rows = (await groupsOf(JOB)).find((g) => g.heading === "Turnstile Bank")?.cells ?? [];
    expect(rows.map((r) => [r["Cable Tag"], r.From, r.To])).toEqual([
      ["TSC-01-01", "TS-1-01", "Turnstile Push Button Controller"],
      ["TSP-01-01", "TS-1-01", "Turnstile Power Supply 1"],
      ["TSI-01-01", "TS-1-01", "TS-1-02 pedestal"],
      ["TSC-01-02", "TS-1-02", "Turnstile Push Button Controller"],
      ["TSP-01-02", "TS-1-02", "Turnstile Power Supply 1"],
      ["TSI-01-02", "TS-1-02", "TS-1-03 pedestal"],
      ["TSC-01-03", "TS-1-03", "Turnstile Push Button Controller"],
      ["TSP-01-03", "TS-1-03", "Turnstile Power Supply 2"],
      ["TSI-01-03", "TS-1-03", "End pedestal"],
    ]);
    expect(rows.filter((r) => /^TSC/.test(r["Cable Tag"]!)).every((r) => /16 conductor 22 AWG/.test(r["Cable Type"]!))).toBe(true);
    expect(rows.filter((r) => /^TSP/.test(r["Cable Tag"]!)).every((r) => /3 conductor 12 AWG, 75 ft at most/.test(r["Cable Type"]!))).toBe(true);
    expect(rows.filter((r) => /^TSI/.test(r["Cable Tag"]!)).every((r) => /\(by turnstile maker\)/.test(r["Cable Type"]!))).toBe(true);
    expect(rows.every((r) => r.Page === "B01")).toBe(true);
    // No desk station on the plan: the controller's desk is the field's to find.
    expect(rows.filter((r) => /^TSC/.test(r["Cable Tag"]!)).map((r) => [r["Termination Location"], r.Length])).toEqual(Array(3).fill(["Desk, verify in field", "TBD"]));
  });

  it("puts the power supply in the panel's closet only when the lane is within the maker's 75 ft", async () => {
    const rows = (await groupsOf(JOB)).find((g) => g.heading === "Turnstile Bank")?.cells ?? [];
    const power = rows.filter((r) => /^TSP/.test(r["Cable Tag"]!));
    for (const row of power) {
      const feet = Number(/(\d+) ft/.exec(row.Length ?? "")?.[1] ?? NaN);
      if (row.Length === "TBD") expect(row["Termination Location"]).toBe("Within 75 ft of the pedestal, verify in field");
      else expect(feet).toBeLessThanOrEqual(75);
    }
  });

  it("leaves a lone lane with its own cables", async () => {
    const rows = (await groupsOf(JOB)).find((g) => g.heading === "Turnstile Bank")?.cells ?? [];
    expect(rows.some((r) => r.From === "TS-2-01")).toBe(false);
  });
});

describe("a DIN-rail supply for each Cisco IE 4000", { timeout: 300_000 }, () => {
  const JOB = "Garage";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB, "--systems", "Video Surveillance");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--kind", "outdoor");
    const spots = Array.from({ length: 10 }, (_, k) => `${4 + k},10`);
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", ...at(...spots), "--closet", "IDF 1");
    await ok("gear", "set", JOB, "IDF 1", "SW-IDF 1", "--model", "IE4000");
  }, 300_000);

  it("knows the IE 4000 and sizes its supply to its load", () => {
    expect(takesDinSupply("IE-4000-8GT8GP4G-E")).toBe(true);
    expect(takesDinSupply("NETWAYSP8WP")).toBe(false);
    expect(dinSupplyFor(200).partNumber).toBe("PWR-IE240W-PCAC-L");
    expect(dinSupplyFor(280).partNumber).toBe("PWR-IE480W-PCAC-L");
  });

  it("gives the second switch its own supply, and says which switch each one powers", async () => {
    const boxes = (await ok("gear", "list", JOB, "IDF 1")).closets[0].boxes as { slot: string; tag: string; kind: string; maker: string; model: string; why: string }[];
    const switches = boxes.filter((b) => b.kind === "networkSwitch");
    const supplies = boxes.filter((b) => b.kind === "dcSupply");
    expect(switches.map((b) => b.model)).toEqual(["IE-4000-8GT8GP4G-E", "IE-4000-8GT8GP4G-E"]);
    expect(supplies.map((b) => [b.maker, b.why])).toEqual([
      ["Cisco", `Powers ${switches[0]!.tag}`],
      ["Cisco", `Powers ${switches[1]!.tag}`],
    ]);
  });

  it("takes his model on the first supply for the others too", async () => {
    await ok("gear", "set", JOB, "IDF 1", "PS-IDF 1", "--model", "PWR-IE170W-PC-AC", "--maker", "Cisco", "--description", "DIN rail supply");
    const boxes = (await ok("gear", "list", JOB, "IDF 1")).closets[0].boxes as { kind: string; model: string }[];
    expect(boxes.filter((b) => b.kind === "dcSupply").map((b) => b.model)).toEqual(["PWR-IE170W-PC-AC", "PWR-IE170W-PC-AC"]);
  });
});
