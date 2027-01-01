import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { setWarnings } from "../src/document/issue-checks.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { familyOfModel } from "../src/document/panel-layout/doors.ts";
import { findCrossings } from "../src/document/typical-gen/check.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";
import { BUILTIN_AXIS_DOORS } from "../src/document/typicals-builtin-axis-doors.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/**
 * KAL-612 fixes 174 (blind test set 11 job 01, the Worcester NCC security and cabling bid): an AXIS A1210 door controller
 * Powered by Genetec at each door, the AXIS A8207 door station on it, licensing that follows the system, and bugs B1 to B5.
 */

let root = "";
const run = async (...argv: string[]): Promise<any> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};
type Rows = { rows: { cells: Record<string, string> }[] };
const cells = async (job: string, table: string) => {
  const shown = (await run("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};
const acps = async (job: string) => ((await run("device", "list", job, "--block", "ACP")) as { device: string; at: [number, number]; fields: Record<string, string> }[]);

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f174-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

/** A one-floor job with a closet in the middle and a row of cameras inside, the building's east wall at x 20. */
async function building(job: string, notes = ""): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("closet", "add", job, "--floor", "1", "--name", "MDF");
  await run("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "10,8");
  for (const x of [4, 8, 12, 16]) await run("device", "add", job, "--block", "C", "--sheet", "B01", "--at", `${x},6`, "--typical", "library:N50");
  if (notes) await run("sheet", "notes", job, "B01", "--add", notes);
}

const code = (t: { family: string; number: number }) => `${t.family}${t.number}`;

describe("the Axis door Typicals (items 1 and 2)", () => {
  it("adds A64 and A65 on codes no other library Typical takes", () => {
    expect(BUILTIN_AXIS_DOORS.map(code)).toEqual(["A64", "A65"]);
    const codes = builtinTypicalsLibrary().typicals.map(code);
    for (const one of BUILTIN_AXIS_DOORS) expect(codes.filter((c) => c === code(one))).toHaveLength(1);
  });

  it.each(BUILTIN_AXIS_DOORS.map((t) => [code(t), t] as const))("%s passes the circuit checker and draws its wiring with no crossing", (_, typical) => {
    const spec = typical.wiring!;
    expect(checkCircuit(spec).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    const out = generateTypical(spec);
    expect(out.report.conflicts).toEqual([]);
    expect(out.report.undrawn).toEqual([]);
    expect(findCrossings(out.wiring.segments)).toHaveLength(0);
  });

  it("buys the bid's parts: the HID Signo 40 and Resideo 950W, and on A65 the A8207 and the A9801 relay", () => {
    const [a64, a65] = BUILTIN_AXIS_DOORS;
    expect(a64!.parts.map((row) => row.partNumber)).toEqual(expect.arrayContaining(["40KTKS-00-000000", "950W"]));
    expect(a65!.parts.map((row) => row.partNumber).join(" ")).toMatch(/02026-001.*5801-141/);
    expect(a64!.parts.some((row) => /REX|request to exit/i.test(row.description))).toBe(false);
  });

  it("reads A1210 and Sy-A1210G as Axis panels", () => {
    expect(familyOfModel("A1210")).toBe("axis");
    expect(familyOfModel("Sy-A1210G")).toBe("axis");
    expect(familyOfModel("AC12")).toBe("verkada");
  });
});

describe("a Genetec job's doors take an A1210 at the door (items 1 to 3)", () => {
  const job = "AX";
  beforeAll(async () => {
    await building(job, "The district furnishes the network switches and the existing Genetec Security Center.");
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "19.8,8", "--typical", "library:A64", "--location", "East Exit");
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "6,10", "--typical", "library:A65", "--location", "Front Entry");
  }, 240_000);

  it("places a Sy-A1210G at each door, inside the building, with no finding", async () => {
    const placed = await run("panel", "at-door", job, "all");
    expect(placed.label).toMatch(/Sy-A1210G/);
    expect(placed.skipped).toBeUndefined();
    const list = await run("panel", "list", job);
    expect(list.panels.map((p: { model: string; family: string }) => `${p.model} ${p.family}`)).toEqual(["Sy-A1210G Axis", "Sy-A1210G Axis"]);
    expect(list.findings ?? []).toEqual([]);
    // B2: the east exit's controller hangs west of the door, toward the rooms, not past the wall at x 20.
    const east = (await acps(job)).find((one) => /East Exit/.test(one.fields.location ?? ""))!;
    expect(east.at[0]).toBeLessThan(19.8);
  }, 240_000);

  it("lands the door on the A1210's own terminals and the station's release on its input", async () => {
    const rows = await cells(job, "cable");
    const contact = rows.find((row) => row.From === "CR-1-01" && (row.Cable ?? "").startsWith("L3"))!;
    expect(contact.Terminations).toMatch(/DPS/);
    expect(contact.Pathway).toBe("Estimate: to the controller at the door");
    const release = rows.find((row) => row.From === "CR-1-02" && row.Cable === "E2")!;
    expect(release.Terminations).toMatch(/I\/O 1/);
    // The station's CAT6 runs to the switch in the closet, not to the controller over its door.
    const network = rows.find((row) => row.From === "CR-1-02" && row.Cable === "A1")!;
    expect(network.Pathway).not.toBe("Estimate: to the controller at the door");
    expect(network["Termination Location"]).toMatch(/MDF/);
  }, 240_000);

  it("buys the controllers and Genetec camera licenses, one more for the station, no base and nothing of Verkada's", async () => {
    const rows = await cells(job, "bom");
    const part = (number: string) => rows.find((row) => row["Part Number"] === number);
    expect(part("Sy-A1210G")?.Qty).toBe("2");
    expect(part("GSC-Om-E-1C")?.Qty).toBe("5");
    expect(part("GSC-Om-E")).toBeUndefined();
    expect(rows.filter((row) => /^LIC-|EV3/.test(row["Part Number"] ?? "")).map((row) => row["Part Number"])).toEqual([]);
  }, 240_000);

  it("prices each A1210 at its door as a one-door controller", async () => {
    const labor = await run("labor", "show", job);
    expect(JSON.stringify(labor)).toMatch(/ACP-1-01/);
  }, 240_000);

  it("raises no false cable warning for a controller at its door (B4)", async () => {
    const doc = openJob(root, job).document;
    expect(setWarnings(doc as never).filter((w) => w.kind === "doorPanelNoCable")).toEqual([]);
  }, 240_000);
});

describe("bugs B1, B3 and B5 on a Verkada job, and a Mercury panel at its door", () => {
  it("gives a door whose station releases through a panel its own controller, never another door's (B1)", async () => {
    const job = "B1";
    await building(job);
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "3,10", "--typical", "library:A6");
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "8,10", "--typical", "library:A41");
    const placed = await run("panel", "at-door", job, "all");
    expect(placed.skipped).toBeUndefined();
    const list = await run("panel", "list", job);
    expect(list.panels.map((p: { doors: string[] }) => p.doors)).toEqual([["D-1-01"], ["D-1-02"]]);
    expect((list.findings ?? []).filter((f: string) => /No port/.test(f))).toEqual([]);
  }, 240_000);

  it("lands no door on a controller at another door by itself (B1)", async () => {
    const job = "B1b";
    await building(job);
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "3,10", "--typical", "library:A6");
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "5,10", "--typical", "library:A6");
    await run("panel", "at-door", job, "CR-1-01");
    const list = await run("panel", "list", job);
    expect(list.panels.map((p: { doors: string[] }) => p.doors)).toEqual([["D-1-01"]]);
  }, 240_000);

  it("keeps a Verkada door with an HID reader on its AC12 with no Two systems finding (B3)", async () => {
    const job = "B3";
    await building(job);
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "3,10", "--typical", "library:A6");
    await run("panel", "at-door", job, "all");
    await run("typical", "swap-part", job, "A6", "2", "--as", "HID 20KNKS-00-000000");
    const list = await run("panel", "list", job);
    expect((list.findings ?? []).filter((f: string) => /Two systems/.test(f))).toEqual([]);
  }, 240_000);

  it("runs a self-run intercom door's lock home to the closet, not to another door's controller (B5)", async () => {
    const job = "B5";
    await building(job);
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "3,10", "--typical", "library:A6");
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "5,10", "--typical", "library:A14");
    await run("panel", "at-door", job, "all");
    const rows = (await cells(job, "cable")).filter((row) => row.From === "CR-1-02" && /^(L4|E1|E2)/.test(row.Cable ?? ""));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.Pathway).not.toBe("Estimate: to the controller at the door");
  }, 240_000);

  it("measures a Mercury panel hung at its door from where it hangs (item 1)", async () => {
    const job = "MD";
    await building(job);
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "19,12", "--typical", "library:A5");
    await run("panel", "at-door", job, "CR-1-01", "--model", "LP1502");
    const reader = (await cells(job, "cable")).find((row) => row.From === "CR-1-01" && (row.Cable ?? "").startsWith("L1"))!;
    expect(reader.Pathway).toBe("Estimate: to the controller at the door");
    expect(reader["Termination Location"]).toMatch(/^ACP-1-01, At door CR-1-01/);
  }, 240_000);
});

describe("a third-party door on an A1210 by name (items 1 and 2)", () => {
  it("lands an Aiphone station's release on I/O 1 and a REX's power on the reader block, never a board supply", async () => {
    const job = "TP";
    await building(job);
    await run("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "6,10", "--typical", "library:A41");
    await run("panel", "at-door", job, "all", "--model", "A1210");
    const list = await run("panel", "list", job);
    expect(list.findings ?? []).toEqual([]);
    const rows = (await cells(job, "cable")).filter((row) => row.From === "CR-1-01");
    expect(rows.find((row) => row["Cable Tag"]?.startsWith("IC-D"))?.Terminations).toMatch(/I\/O 1/);
    for (const row of rows) expect(row.Terminations ?? "").not.toMatch(/DPS1/);
  }, 240_000);

  it("refuses a controller it does not know", async () => {
    const reply = await runCommand(root, ["panel", "at-door", "TP", "all", "--model", "XYZ"]);
    expect(reply.ok).toBe(false);
  }, 60_000);
});
