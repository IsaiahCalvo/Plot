import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { outputPlace, outputWords } from "../src/document/panel-layout/names.ts";
import { distributionRows } from "../src/document/panel-layout/schedules.ts";

/**
 * KAL-612 blind test 7, fixes 116: panels and power. Galaxy levels 9 to 11 (Schneider SEC-H01 to H08, J04 p26): an
 * FPO250-M8 runs 16 locks on two M8 boards (PDB1, PDB2), and an E8M2 holds six boards on its main backplate and the
 * rest on its door. Yonkers School 35 (SE-300 to SE-302, SE-705 p24): iSTAR kits past 16 readers in one closet, and
 * each iLDA door alarm lands on I/8 inputs and an R/8 relay, never a reader port.
 */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f116-"));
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
const jobOf = (job: string) => panelJob(parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8")));
const buildOf = (job: string, tag: string) => jobOf(job).builds.find((b) => b.panel.tag === tag)!;
const spots = (n: number, x0 = 3, y0 = 4): string[] => Array.from({ length: n }, (_, i) => ["--at", `${x0 + (i % 10) * 0.8},${y0 + Math.floor(i / 10) * 0.8}`]).flat();
const findings = (job: string, tag: string) => checkPanel(buildOf(job, tag)).map((f) => f.text).join("\n");

describe("item 1: an FPO250-M8 runs 16 locks on two M8 boards (Galaxy J04 p26: PDB1 and PDB2)", () => {
  const JOB = "Galaxy";
  beforeAll(async () => {
    await run("job", "new", JOB, "--name", JOB);
    await run("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage", "--model", "LNL-X3300");
    await run("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...spots(12), "--typical", "A1");
    await run("panel", "set", JOB, "ACP-1-01", "--power", "lifesafety");
  }, 240_000);

  it("never puts a lock past output 8 of a board, and names the second board PDB2", () => {
    const build = buildOf(JOB, "ACP-1-01");
    const locks = build.landings.filter((l) => l.lockOutput && l.lockOutput.supply.product.model === "FPO250-M8");
    expect(locks.length).toBeGreaterThan(8);
    const places = locks.map((l) => outputPlace(l.lockOutput!.supply, l.lockOutput!.output));
    expect(places.every((p) => p.output >= 1 && p.output <= 8)).toBe(true);
    expect(new Set(places.map((p) => p.board))).toEqual(new Set([1, 2]));
    const ninth = locks.find((l) => l.lockOutput!.output === 9)!;
    expect(outputWords(ninth.lockOutput!.supply, 9)).toBe(`${ninth.lockOutput!.supply.tag}-PDB2 Output 1`);
    expect(findings(JOB, "ACP-1-01")).not.toMatch(/Output (9|1[0-6])\b/);
  });

  it("lists each M8 board as its own distribution row", () => {
    const rows = distributionRows([buildOf(JOB, "ACP-1-01")], () => "");
    const names = rows.filter((r) => /M8/.test(r[3] ?? "")).map((r) => r[2]);
    expect(names).toHaveLength(2);
    expect(names[0]).toMatch(/-PDB1$/);
    expect(names[1]).toMatch(/-PDB2$/);
  });
});

describe("item 2: an E8M2 holds six boards on its main backplate, the rest on its door (Galaxy SEC-H03, H05)", () => {
  const JOB = "Eight";
  beforeAll(async () => {
    await run("job", "new", JOB, "--name", JOB);
    await run("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage", "--model", "LNL-X3300");
    await run("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...spots(14), "--typical", "A1");
    await run("panel", "set", JOB, "ACP-1-01", "--power", "lifesafety");
  }, 240_000);

  it("puts boards past the sixth on the door view, so none sits on the Low Voltage band or the batteries", () => {
    const build = buildOf(JOB, "ACP-1-01");
    expect(build.enclosure?.model).toBe("E8M2");
    expect(build.boards.length).toBeGreaterThan(6);
    expect(build.boards.filter((b) => b.where === "main")).toHaveLength(6);
    expect(build.boards.filter((b) => b.where === "door").map((b) => b.position)).toEqual(build.boards.slice(6).map((b) => b.position));
    expect(findings(JOB, "ACP-1-01")).not.toMatch(/Too many boards/);
  });
});

describe("item 3: doors past an iSTAR kit's 16 readers go to a blank ACP in the same closet (School 35 SE-300)", () => {
  const JOB = "Kits";
  beforeAll(async () => {
    await run("job", "new", JOB, "--name", JOB);
    await run("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await run("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...spots(20), "--typical", "A1");
    await run("panel", "set", JOB, "ACP-1-01", "--model", "iSTAR Ultra SE");
  }, 240_000);

  it("says how to add a second kit when the first is full", () => {
    const text = findings(JOB, "ACP-1-01");
    expect(text).toMatch(/No port: 4 door/);
    expect(text).toMatch(/Add an ACP in the same closet and leave its Model blank/);
  });

  it("hangs a second iSTAR kit on the blank ACP and lands every door", async () => {
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18.6,6.6", "--location", "Storage");
    const job = jobOf(JOB);
    const tags = job.builds.map((b) => b.panel.tag).sort();
    expect(tags).toEqual(["ACP-1-01", "ACP-1-02"]);
    for (const b of job.builds) expect(b.family, b.panel.tag).toBe("istar");
    const landed = job.builds.flatMap((b) => b.landings.filter((l) => l.board));
    expect(landed).toHaveLength(20);
    expect(buildOf(JOB, "ACP-1-01").landings.filter((l) => l.board)).toHaveLength(16);
    for (const b of job.builds) expect(checkPanel(b).map((f) => f.text).join("\n"), b.panel.tag).not.toMatch(/No port|Two systems/);
  });
});

describe("item 4: an iSTAR door alarm lands on I/8 inputs and an R/8 relay, not a reader port (SE-705 p24)", () => {
  const JOB = "Alarms";
  beforeAll(async () => {
    await run("job", "new", JOB, "--name", JOB);
    await run("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await run("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await run("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...spots(4), "--typical", "A1");
    await run("device", "add", JOB, "--block", "DC", "--sheet", "B01", ...spots(3, 3, 9), "--typical", "E4");
    await run("panel", "set", JOB, "ACP-1-01", "--model", "iSTAR Ultra SE");
  }, 240_000);

  it("adds I/8 and R/8 modules in a box beside the kit, and lands each alarm's points on them", () => {
    const build = buildOf(JOB, "ACP-1-01");
    const box = build.boards.filter((b) => b.where === "box").map((b) => b.product.model);
    expect(box).toContain("I/8");
    expect(box).toContain("R/8");
    const alarms = build.landings.filter((l) => l.board?.where === "box");
    expect(alarms).toHaveLength(3);
    for (const l of alarms) {
      const models = new Set((l.points ?? []).map((p) => p.board.product.model));
      expect(models, l.door.name).toEqual(new Set(["I/8", "R/8"]));
    }
    const readers = build.landings.filter((l) => l.board?.where === "main");
    expect(readers).toHaveLength(4);
    expect(readers.every((l) => l.board!.product.model === "USTAR-ACM-SE")).toBe(true);
    expect(findings(JOB, "ACP-1-01")).not.toMatch(/Not landed|No port|No free input/);
  });

  it("prices iSTAR boards in Nightly: the kit on the Trove rows, each module on the I/O board row", async () => {
    const labor = (await run("labor", "show", JOB)) as unknown as { lines: { rate: string; qty: number }[]; noRate: { item: string }[] };
    expect(labor.noRate.filter((n) => /USTAR|GCM|I\/8|R\/8/.test(n.item))).toEqual([]);
    expect(labor.lines.some((l) => /^ac\.board\.mercury/.test(l.rate))).toBe(true);
    expect(labor.lines.find((l) => l.rate === "ac.board.io")?.qty).toBeGreaterThanOrEqual(2);
  });
});
