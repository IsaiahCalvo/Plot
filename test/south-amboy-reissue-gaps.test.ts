import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { closetOfLabel } from "../src/document/set-schedules/route-estimate.ts";

/** Four code gaps South Amboy's re-issue met on Nov 9 (clickup-rebuilds/gaps/20-south-amboy.md, "Left for code"). */

let root = "";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
type Rows = { rows: { cells: Record<string, string> }[] };
const cells = async (job: string, table: string) => {
  const shown = (await ok("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r): Record<string, string> => r.cells));
};
const devices = async (job: string) => (await ok("device", "list", job)) as { device: string; sheet: string; closet: string }[];
const boards = async (job: string) => ((await ok("panel", "show", job, "ACP-1-01")).boards as { position: string; model: string }[]).map((b) => `${b.position} ${b.model}`);

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-sa-reissue-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("MonitorCast door licenses", () => {
  it("buys one for each lock on a gateway, and nets the boards' licenses against wired doors only", async () => {
    const JOB = "Lic";
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "17.4,6.8");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "MonitorCast MP1502");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "16.2,15.6", "--door", "100", "--typical", "A1");
    await ok("block", "add", JOB, "--name", "GWE", "--figure", "gateway", "--category", "Wireless Locks", "--typical", "M10");
    await ok("device", "add", JOB, "--block", "GWE", "--sheet", "B01", "--at", "20,10");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "20.5,10.5", "--at", "21,11", "--at", "21.5,10", "--typical", "C3");
    // One wired door on the MP1502 (2 included) buys none; the three locks on the GWE buy one each.
    const license = (await cells(JOB, "bom")).find((row) => row["Part Number"] === "IPMC-UL");
    expect(license?.Qty).toBe("3");
    expect(license?.Where).toBe("3 Devices");
  });
});

describe("a panel that gains a board after an issue", () => {
  it("keeps the issued MR16IN at its letter and adds the new MR52 after it, with nothing to rewire", async () => {
    const JOB = "Grow";
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "17.4,6.8");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "MonitorCast MP1502");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "16.2,15.6", "--door", "100", "--typical", "A1");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "18,15.6", "--door", "101", "--typical", "A1");
    await ok("device", "add", JOB, "--block", "DC", "--sheet", "B01", "--at", "20,15.6", "--door", "102", "--typical", "E1");
    expect(await boards(JOB)).toEqual(["A MC-MP1502", "B MC-MR16IN"]);
    await ok("front", "revision", JOB, "--description", "Issued for Construction", "--date", "11/01/26", "--by", "IC");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "22,15.6", "--door", "103", "--typical", "A1");
    expect(await boards(JOB)).toEqual(["A MC-MP1502", "B MC-MR16IN", "C MC-MR52"]);
    expect(issueWarnings(docOf(JOB)).filter((line) => /rewire|Too many boards/.test(line))).toEqual([]);
  });
});

describe("a second closet tagged on one cut of a floor", () => {
  it("takes the Devices near it, and leaves the rest on the closet tagged on the other cut", async () => {
    const JOB = "Two";
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "First Floor East", "--floor", "1");
    const first = ((await ok("sheet", "list", JOB)) as { sheet: string; plan?: { box: { x: number; y: number } } }[]).find((s) => s.sheet === "B01")!.plan!.box;
    await ok("sheet", "plan", JOB, "B02", "--file", PLAN, "--at", `${first.x - 10},${first.y}`);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "15,10");
    // On B02 the MDF sits at 5,10. One camera beside it, one far to the east.
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "6,11", "--at", "24,11");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1");
    await ok("closet", "spot", JOB, "IDF 1", "--sheet", "B02", "--at", "25,12");
    const home = new Map((await devices(JOB)).map((d) => [d.device, d.closet]));
    expect(home.get("C-1-01")).toBe("MDF");
    expect(home.get("C-1-02")).toBe("IDF 1");
  });
});

describe("two closets of one name (South Amboy's two MDFs)", () => {
  it("picks by the room in brackets, the building in the words, then the Sheet's building", async () => {
    const JOB = "Mdfs";
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "256", "--building", "Middle/High School");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "3", "--building", "Elementary School");
    const doc = docOf(JOB) as never;
    const room = (label: string, building?: string) => closetOfLabel(doc, label, building === undefined ? undefined : ({ building } as never))?.room;
    expect(room("MDF (3)")).toBe("3");
    expect(room("MDF (256)")).toBe("256");
    expect(room("MDF, Elementary School")).toBe("3");
    expect(room("MDF (3), Elementary School")).toBe("3");
    expect(room("MDF", "Elementary School")).toBe("3");
    expect(room("MDF", "Middle/High School")).toBe("256");
    expect(room("MDF")).toBe("256");
    expect(room("IDF 9")).toBeUndefined();
  });
});
