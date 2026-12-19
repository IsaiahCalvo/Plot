import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";

/**
 * Blind test set 6 round 3 (KAL-612), fixes 99: access control panels.
 * - `device set --closet` moves a door onto a panel in its new closet, or says why not (job 02 bug 1).
 * - A controller's subpanels fill in tag order, each to whole boards: 16, 16 and 6, not 15 and 7 with two LNL-1300s (job 02 bug 2).
 * - Library E1 names the AMAG input boards its contacts land on (job 04 bug 1).
 * - The AMAG "No subpanels" fix names the Model to type (job 04 rough edge 3).
 * - A "No port" finding names a panel in the doors' own closet, and the boards he hid (job 04 bug 2).
 * - AMAG G1 cabs take AMAG's elevator controller, one for up to four cabs (job 04 gap 6).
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
  root = mkdtempSync(path.join(tmpdir(), "plot-f99-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a controller's subpanels fill one at a time", { timeout: 300_000 }, () => {
  const JOB = "Split";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "East TR", "--room", "Office");
    await ok("closet", "spot", JOB, "East TR", "--sheet", "B01", "--at", "14,13");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "22,12", "--location", "Office");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "LNL-X4420");
    // Two subpanels in the same closet, each nearer half the doors (job 02 added two at once, then the doors spread).
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "2,10", "--at", "11,10", "--location", "Office", "--panel", "ACP-1-01");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...at(spots(38)), "--typical", "A1");
  }, 300_000);

  it("lands 16, 16 and 6, and buys no single-reader LNL-1300", () => {
    expect(buildOf(JOB, "ACP-1-01").landings).toHaveLength(16);
    expect(buildOf(JOB, "ACP-1-02").landings).toHaveLength(16);
    expect(buildOf(JOB, "ACP-1-03").landings).toHaveLength(6);
    expect([...models(JOB, "ACP-1-02"), ...models(JOB, "ACP-1-03")]).not.toContain("LNL-1300");
    expect(findingsOf(JOB)).not.toMatch(/Too many boards|No port/);
  });
});

describe("device set --closet moves a door onto a panel in its new closet", { timeout: 300_000 }, () => {
  const JOB = "Move";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "West TR", "--room", "Storage");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "East TR", "--room", "Office");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "North TR", "--room", "Lobby");
    await ok("closet", "spot", JOB, "West TR", "--sheet", "B01", "--at", "2,3");
    await ok("closet", "spot", JOB, "East TR", "--sheet", "B01", "--at", "20,13");
    await ok("closet", "spot", JOB, "North TR", "--sheet", "B01", "--at", "12,2");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "Storage");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,12", "--location", "Office");
    await ok("panel", "set", JOB, "ACP-1-02", "--controller", "none");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "18,11", "--at", "18,12", "--typical", "A1");
    // Named to the east panel, as Plot's own Panel fields leave a door when a subpanel takes its closet's area.
    await ok("panel", "assign", JOB, "CR-1-01", "CR-1-02", "--panel", "ACP-1-02");
  }, 300_000);

  it("moves the door to the new closet's panel, pins it there and says so", async () => {
    const reply = await ok("device", "set", JOB, "CR-1-01", "--closet", "West TR");
    expect(reply.doorsMoved?.[0]).toMatch(/now lands on ACP-1-01 in West TR \(was ACP-1-02\)$/);
    expect(docOf(JOB).devices.find((d) => d.name === "CR-1-01")!.fields?.panel).toBe("ACP-1-01");
    expect(buildOf(JOB, "ACP-1-01").landings.map((l) => l.door.lead.name)).toContain("CR-1-01");
  });

  it("leaves the door and says how when the new closet has no ACP", async () => {
    const reply = await ok("device", "set", JOB, "CR-1-02", "--closet", "North TR");
    expect(reply.doorsMoved).toBeUndefined();
    expect(reply.hints?.join("\n")).toMatch(/still lands on ACP-1-02 in East TR: North TR has no ACP\. Add one there, or land it by hand: plot panel assign Move CR-1-02 --panel <ACP>\./);
    expect(buildOf(JOB, "ACP-1-02").landings.map((l) => l.door.lead.name)).toContain("CR-1-02");
  });
});

describe("AMAG panels", { timeout: 300_000 }, () => {
  const JOB = "Amag";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...at(spots(4)), "--typical", "A1");
    await ok("device", "add", JOB, "--block", "DC", "--sheet", "B01", ...at(spots(3, 3, 9)), "--typical", "E1");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...at(spots(5, 3, 7)), "--typical", "G1");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AMAG");
  }, 300_000);

  it("names the AMAG input boards in E1's heading, note, cable home and BOM row", async () => {
    const shown = await ok("typical", "show", JOB, "E1");
    expect(shown.headingAsPrinted).toMatch(/Door Contact on an Input Monitor Module \(AMAG M2150-AC8\/4\)$/);
    expect(shown.notesAsPrinted.join("\n")).not.toMatch(/MR16IN|1K, 1%/);
    expect(JSON.stringify(shown.wiringAsPrinted)).toContain("To Input Monitor Module (M2150-AC8/4)");
    const rows = await bomRows(JOB);
    expect(rows.find((r) => /^E1 /.test(r.Description ?? ""))?.Description).toBe("E1 Door Monitor Point, Door Contact on an Input Monitor Module (AMAG M2150-AC8/4)");
  });

  it("buys AMAG's elevator controller for the G1 cabs, one for up to four", async () => {
    expect(buildOf(JOB, "ACP-1-01").elevators?.map((p) => p.model)).toEqual(["M2150-ELEV", "M2150-ELEV"]);
    const rows = await bomRows(JOB);
    expect(rows.find((r) => r["Part Number"] === "M2150-ELEV")?.Qty).toBe("2");
    expect((await ok("panel", "show", JOB, "ACP-1-01")).elevatorControllers).toHaveLength(2);
  });

  it("says to type the Model when a blank AMAG panel names another as its controller", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,8", "--location", "Storage");
    await ok("panel", "set", JOB, "ACP-1-02", "--controller", "ACP-1-01");
    const list = await ok("panel", "list", JOB);
    expect(list.findings.join("\n")).toMatch(/No subpanels: ACP-1-02's Panel field names ACP-1-01.* To keep it AMAG, give it the Model too: plot panel set "Amag" ACP-1-02 --model AMAG --controller none\./);
    await ok("panel", "set", JOB, "ACP-1-02", "--model", "AMAG", "--controller", "none");
    expect(buildOf(JOB, "ACP-1-02").family).toBe("amag");
  });
});

describe("a door on no port goes to its own closet", { timeout: 300_000 }, () => {
  const JOB = "Hidden";
  it("names the subpanel in the same closet and the board he hid", async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--room", "Office");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage", "--model", "LP1502");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "2,12", "--location", "Office", "--model", "LP1502");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,7.4", "--location", "Storage", "--panel", "ACP-1-01");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...at(spots(6, 14, 6)), "--typical", "A1");
    await ok("panel", "assign", JOB, "CR-1-01", "CR-1-02", "CR-1-03", "CR-1-04", "CR-1-05", "CR-1-06", "--panel", "ACP-1-01");
    await ok("panel", "board", JOB, "ACP-1-01", "--hide", "B");
    const text = (await ok("panel", "list", JOB)).findings.join("\n");
    expect(text).toMatch(/No port: \d doors? \(.*\) can't land on ACP-1-01\..* ACP-1-03 in the same closet takes up to \d+ more doors: set (the door's|their) Panel to ACP-1-03\. Or show a board you hid: plot panel board "Hidden" ACP-1-01 --show B\./);
  });
});
