import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 179 (blind test set 11, round 2): job 01 (Worcester NCC) priced its AXIS A1210 door controllers on the
 * Verkada rows (B1), gave no hours for adding the Axis cameras to the district's existing Genetec Security Center (gap 7)
 * and bought a new NVR for it (B2); job 04 (Worcester DLMS) printed its Ditek surge protectors "owner furnished" (B5)
 * and the P3737-PLE corner detail "Wall Mounted - Exterior".
 */

let root = "";
const run = async (...argv: string[]): Promise<any> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};
type Line = { task: string; rate: string; qty: number; hours: number; devices: string[] };
const labor = async (job: string) => (await run("labor", "show", job)) as { lines: Line[]; notes: string[] };
const bomRows = async (job: string) => {
  const shown = (await run("schedule", "show", job, "bom")) as { rows?: { cells: Record<string, string> }[]; groups?: { rows: { cells: Record<string, string> }[] }[] };
  return (shown.groups ?? [shown as { rows: { cells: Record<string, string> }[] }]).flatMap((g) => g.rows.map((r) => r.cells));
};
/** The recorder box in a closet's gear list, wherever the list nests it. */
const recorder = async (job: string): Promise<Record<string, unknown> | undefined> => {
  let found: Record<string, unknown> | undefined;
  const walk = (o: unknown): void => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === "object") {
      if ((o as { kind?: string }).kind === "nvr") found ??= o as Record<string, unknown>;
      Object.values(o).forEach(walk);
    }
  };
  walk(await run("gear", "list", job, "MDF"));
  return found;
};

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f179-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

/** A one-floor job with a closet and four Axis domes inside, and an Axis door at the east exit. */
async function axisJob(job: string, note: string): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("closet", "add", job, "--floor", "1", "--name", "MDF");
  await run("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "10,8");
  for (const x of [4, 8, 12, 16]) await run("device", "add", job, "--block", "C", "--sheet", "B01", "--at", `${x},6`, "--typical", "library:N57");
  await run("sheet", "notes", job, "B01", "--add", note);
  await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "19.8,8", "--typical", "library:A64", "--location", "East Exit");
  await run("panel", "at-door", job, "all");
}

describe("an AXIS A1210 door on the owner's existing Genetec Security Center (job 01, B1, B2, gap 7)", () => {
  const job = "GEN";
  beforeAll(async () => {
    await axisJob(job, "The district furnishes the network switches and the existing Genetec Security Center.");
  }, 240_000);

  it("prices each A1210 on its own row, never a Verkada one", async () => {
    const { lines } = await labor(job);
    const controller = lines.find((line) => line.rate === "ac.board.axis")!;
    expect(controller.task).toBe("Controller, AXIS A1210 at its door");
    expect(controller.devices).toEqual(["ACP-1-01"]);
    // EDC's access calculator, row 26 in the column for every system but Verkada: 1.5 h (rates.ts ac.board.axis).
    expect(controller.hours).toBe(1.5);
    expect(lines.filter((line) => /verkada/i.test(line.task)).map((line) => line.task)).toEqual([]);
  }, 240_000);

  it("sets the doors up in hours on the Genetec rows, as every system but Verkada", async () => {
    const { lines } = await labor(job);
    const setup = lines.filter((line) => line.rate.startsWith("ac.setup."));
    expect(setup.map((line) => `${line.task} ${line.rate} ${line.hours}`)).toEqual(["System set-up, Genetec ac.setup.mercury.door 1.2", "System set-up, Genetec ac.setup.mercury.job 4.8"]);
    expect(lines.find((line) => line.rate === "ac.pm.mercury")?.hours).toBe(0.2);
  }, 240_000);

  it("counts adding the new cameras to the existing Security Center", async () => {
    const { lines, notes } = await labor(job);
    expect(lines.find((line) => line.rate === "ipro.vms.add")?.hours).toBe(8);
    expect(lines.find((line) => line.rate === "ipro.vms")).toBeUndefined();
    expect(notes.join(" ")).toMatch(/existing Genetec Security Center, so Plot counts adding them/);
  }, 240_000);

  it("buys no recorder: the cameras record on the owner's system", async () => {
    expect((await recorder(job))?.by).toBe("others");
    expect((await bomRows(job)).filter((row) => /recorder/i.test(row.Description ?? "") && !/by others/i.test(row.Description ?? ""))).toEqual([]);
  }, 240_000);
});

describe("a Genetec job whose Security Center is new", () => {
  const job = "NEWGEN";
  beforeAll(async () => {
    await axisJob(job, "The cameras and doors run on a new Genetec Security Center.");
  }, 240_000);

  it("keeps the recorder the contractor's and sets the VMS up", async () => {
    expect((await recorder(job))?.by).toBe("contractor");
    const { lines } = await labor(job);
    expect(lines.find((line) => line.rate === "ipro.vms.add")).toBeUndefined();
    expect(lines.find((line) => line.rate === "ac.board.axis")?.task).toBe("Controller, AXIS A1210 at its door");
  }, 240_000);
});

describe("an install-only camera job (job 04, B5 and the corner detail)", () => {
  const job = "OWN";
  beforeAll(async () => {
    await run("job", "new", job, "--name", job);
    await run("closet", "add", job, "--floor", "1", "--name", "MDF");
    await run("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "10,8");
    await run("device", "add", job, "--block", "C", "--sheet", "B01", "--at", "4,6", "--typical", "library:P23");
    await run("device", "add", job, "--block", "C", "--sheet", "B01", "--at", "8,6", "--typical", "library:R56");
    await run("job", "furnish", job, "owner");
  }, 240_000);

  it("buys the surge protector, and lists the camera's own Axis mounts as the owner's", async () => {
    const rows = await bomRows(job);
    const surge = rows.find((row) => row["Part Number"] === "DTK-MRJPOES")!;
    expect(surge.Description).not.toMatch(/owner furnished/);
    expect(surge.Qty).toBe("1");
    for (const mount of ["T91A64", "T91H61", "T94N01D"]) expect(rows.find((row) => row["Part Number"] === mount)?.Description).toMatch(/owner furnished, install only/);
  }, 240_000);

  it("captions the corner detail as corner mounted", async () => {
    const out = path.join(root, "r56.svg");
    await run("typical", "render", job, "R56", "--out", out);
    const svg = readFileSync(out, "utf8");
    expect(svg).toContain("Corner Mounted - Exterior");
    expect(svg).not.toContain("Wall Mounted - Exterior");
  }, 240_000);
});
