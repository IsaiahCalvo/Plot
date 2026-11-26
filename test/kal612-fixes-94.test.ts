import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";

/**
 * Blind test set 6 round 2 (KAL-612), fixes 94: access control panels.
 * - AMAG carries a job (job 04 bugs 1 to 3): the plain door Typicals land on M2150 boards, contact-only doors land on
 *   AC8/4 and AC24/4 inputs, and a plug-in AC8/4 takes no cabinet slot (550 Madison SEC-G01 to G04, SEC-I01, SEC-J01 to J05).
 * - A subpanel enclosure is its controller's make (job 02 bug 2), the BOM calls it a subpanel (bug 4), and a Lenel
 *   panel's enclosure key names LenelS2 (bug 5).
 * - A new ACP with a maker word alone joins its closet's controller, and the hint says to leave the Model blank (job 03 bug 3).
 * - In one closet the controller's enclosure fills first, and its subpanels take the doors past eight boards, named
 *   ones too (job 02 bug 3, job 03 bug 3).
 */

let root = "";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
const buildOf = (job: string, tag: string) => panelJob(docOf(job)).builds.find((b) => b.panel.tag === tag)!;
const models = (job: string, tag: string) => buildOf(job, tag).boards.map((b) => b.product.model);
const findingsOf = (job: string) => panelJob(docOf(job)).findings.map((f) => f.text).join("\n");
/** n spots in rows of ten from (x0, y0), on Viewport inches. */
const spots = (n: number, x0 = 3, y0 = 4): string[] => Array.from({ length: n }, (_, i) => `${x0 + (i % 10) * 0.8},${y0 + Math.floor(i / 10) * 0.8}`);
const at = (list: readonly string[]) => list.flatMap((spot) => ["--at", spot]);
type Rows = { rows: { cells: Record<string, string> }[] };
async function bomRows(job: string): Promise<Record<string, string>[]> {
  const shown = (await ok("schedule", "show", job, "bom")) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f94-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("AMAG carries a job of plain doors and contacts", { timeout: 240_000 }, () => {
  const JOB = "Amag";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...at(spots(6)), "--typical", "A1");
    await ok("device", "add", JOB, "--block", "DC", "--sheet", "B01", ...at(spots(12, 3, 9)), "--typical", "E1");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AMAG");
  }, 240_000);

  it("raises no Two systems for the plain door Typicals (550 Madison SEC-J01 lands the same cables)", () => {
    expect(findingsOf(JOB)).not.toMatch(/Two systems|No port|Too many boards|No free input/);
  });

  it("lands the contacts on AC8/4 inputs, then an AC24/4, and moves to the CAB4A for the second slot", () => {
    const build = buildOf(JOB, "ACP-1-01");
    expect(models(JOB, "ACP-1-01")).toEqual(["M2150-8DBC", "M2150-AC8/4", "M2150-AC24/4"]);
    expect(build.enclosure!.model).toBe("MN-CAB4A");
    const inputs = build.landings.filter((l) => l.input).map((l) => `${l.board!.product.model} ${l.port}`);
    expect(inputs).toHaveLength(12);
    expect(inputs.slice(0, 2)).toEqual(["M2150-AC8/4 1", "M2150-AC8/4 2"]);
    expect(inputs.at(-1)).toBe("M2150-AC24/4 4");
    expect(build.landings.filter((l) => !l.input).every((l) => l.board?.product.model === "M2150-8DBC")).toBe(true);
  });

  it("takes an AMAG cabinet by hand, with its own supply", async () => {
    await ok("panel", "set", JOB, "ACP-1-01", "--enclosure", "MN-CAB5");
    const build = buildOf(JOB, "ACP-1-01");
    expect(build.enclosure!.model).toBe("MN-CAB5");
    expect(build.supplies[0]!.product.model).toBe("MN-PSU-6");
    await ok("panel", "set", JOB, "ACP-1-01", "--enclosure", "");
  });

  it("puts a second AC8/4 on a 4DC before an AC24/4, and the modules take no slot", async () => {
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...at(spots(4, 3, 6)), "--typical", "A1");
    expect(models(JOB, "ACP-1-01")).toEqual(["M2150-8DBC", "M2150-AC8/4", "M2150-4DC", "M2150-AC8/4"]);
    const build = buildOf(JOB, "ACP-1-01");
    expect(build.boards.map((b) => b.position)).toEqual(["A", "A", "B", "B"]);
    expect(checkPanel(build).map((f) => f.text).join("\n")).not.toMatch(/Too many boards/);
    expect(findingsOf(JOB)).not.toMatch(/Two systems|No port|No free input/);
  });

  it("still says Two systems for a Verkada door on an AMAG panel", async () => {
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "12,12", "--typical", "A6");
    expect(findingsOf(JOB)).toMatch(/Two systems: ACP-1-01 is an AMAG panel, and door .* uses a Verkada Typical\. Give it a panel of its own, or an AMAG Typical\./);
    await ok("undo", JOB);
  });
});

describe("a subpanel in its controller's closet", { timeout: 300_000 }, () => {
  const JOB = "Sub";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "East TR", "--room", "Office");
    await ok("closet", "spot", JOB, "East TR", "--sheet", "B01", "--at", "20,13");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "22,12", "--location", "Office");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "LNL-X4420");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...at(spots(20)), "--typical", "A1");
    // Every door named to the controller, as Plot's own Panel fields leave them (job 02: 27 doors on ACP-P1-02).
    await ok("panel", "assign", JOB, ...Array.from({ length: 20 }, (_, i) => `CR-1-${String(i + 1).padStart(2, "0")}`), "--panel", "ACP-1-01");
  }, 300_000);

  it("takes its controller's Lenel boards, and the doors named past the first enclosure", async () => {
    const added = await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,12", "--location", "Office");
    expect(added.subpanels?.[0]).toContain("ACP-1-02 holds LNL-1320 boards on ACP-1-01's controller");
    expect(buildOf(JOB, "ACP-1-01").landings).toHaveLength(16);
    expect(buildOf(JOB, "ACP-1-02").landings).toHaveLength(4);
    expect(models(JOB, "ACP-1-02")).toEqual(["LNL-1320", "LNL-1320"]);
    expect((await ok("panel", "show", JOB, "ACP-1-02")).family).toMatch(/^Lenel OnGuard/);
    expect(findingsOf(JOB)).not.toMatch(/Too many boards/);
  });

  it("names the subpanels on the BOM and the LenelS2 backplate on the enclosure", async () => {
    const rows = await bomRows(JOB);
    const sub = rows.find((r) => r.Item === "ACP" && r["Part Number"] === "LNL-1320-S3");
    expect(sub?.Description).toBe("ACP subpanel (one enclosure, 2 boards, on ACP-1-01's controller), see Head End and the Panel Layouts");
    expect(rows.find((r) => r["Part Number"] === "Trove2M2")?.Description).toBe("Enclosure with LenelS2 Backplate");
  });

  it("fills the controller's enclosure before a subpanel nearer the doors", async () => {
    await ok("panel", "assign", JOB, ...Array.from({ length: 20 }, (_, i) => `CR-1-${String(i + 1).padStart(2, "0")}`), "--panel", "none");
    expect(buildOf(JOB, "ACP-1-01").landings).toHaveLength(16);
    expect(buildOf(JOB, "ACP-1-02").landings).toHaveLength(4);
  });

  it("joins the closet's controller with a maker word alone, and keeps its own with a controller's name", async () => {
    const lenel = await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "19,12", "--location", "Office", "--model", "Lenel");
    expect(lenel.subpanels?.[0]).toContain("ACP-1-03 holds LNL-1320 boards on ACP-1-01's controller");
    await ok("undo", JOB);
    const own = await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "19,12", "--location", "Office", "--model", "LNL-X3300");
    expect(own.subpanels).toBeUndefined();
    await ok("undo", JOB);
  });
});

describe("the same-closet hint", { timeout: 180_000 }, () => {
  const JOB = "Hint";
  it("says to leave the new ACP's Model blank", async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage", "--model", "LP1502");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...at(spots(18)), "--typical", "A1");
    expect(findingsOf(JOB)).toMatch(/one enclosure holds 8\. Add an ACP in the same closet and leave its Model blank: it runs on ACP-1-01's controller/);
  });
});
