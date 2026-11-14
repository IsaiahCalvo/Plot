import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { feetAcrossSheets } from "../src/document/plan-space.ts";
import { lensForProduct, modelOfStorageSku } from "../src/document/typical-gen/camera-lens.ts";

/** The code gaps the Nov 9 ClickUp audit left open (clickup-rebuilds/audit-nov9, reports A to E). */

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
  const shown = (await ok("schedule", "show", job, table)) as Rows & { groups?: (Rows & { heading?: string })[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r): Record<string, string> => ({ ...r.cells, group: (g as { heading?: string }).heading ?? "" })));
};
const devices = async (job: string) => (await ok("device", "list", job)) as { device: string; patch: Record<string, string>; typical: string | null }[];

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-nov9-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("MonitorCast panels (South Amboy)", () => {
  const JOB = "Amboy";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "17.4,6.8");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "MonitorCast MP1502");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "16.2,15.6", "--door", "100", "--typical", "A1");
  });

  it("takes a Mercury Typical with no Two systems warning: MC- boards are Mercury boards", async () => {
    const shown = await ok("panel", "show", JOB, "ACP-1-01");
    expect(shown.family).toBe("i-PRO MonitorCast");
    expect(shown.findings.join(" ")).not.toContain("Two systems");
  });

  it("still says so when a Verkada door lands on it", async () => {
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "20,15.6", "--door", "101", "--typical", "A6");
    const shown = await ok("panel", "show", JOB, "ACP-1-01");
    expect(shown.findings.join(" ")).toContain("Two systems");
    await ok("undo", JOB);
  });

  it("has library Typicals for the PIM400-1501 hub and the server, with every fact Issue asks for", async () => {
    await ok("block", "add", JOB, "--name", "PIM", "--figure", "gateway", "--category", "Wireless Locks", "--typical", "M12");
    await ok("device", "add", JOB, "--block", "PIM", "--sheet", "B01", "--at", "22,10");
    await ok("device", "add", JOB, "--block", "Data outlet", "--sheet", "B01", "--at", "18,7.5", "--typical", "M13", "--model", "NVR-SFL-1-4TB-V5");
    const check = await ok("check", JOB, "M12", "M13");
    expect(check.failing).toEqual([]);
    const facts = issueWarnings(docOf(JOB)).filter((line) => /^No (mounting height|back box|part number|voltage|cable|label)/.test(line));
    expect(facts.join(" ")).not.toMatch(/PIM-1-01|DO-1-01/);
    const bom = await cells(JOB, "bom");
    // The lead part is bought once, on the Devices row (Greenwich PD gap 2).
    expect(bom.find((row) => row.group === "Devices" && row["Part Number"] === "PIM400-1501")?.Qty).toBe("1");
    expect(bom.find((row) => row.group === "Devices" && row["Part Number"] === "NVR-SFL-1-4TB-V5")?.System).toBe("Access Control");
  });

  it("buys a MonitorCast door license for each door past the ones its boards and hubs carry", async () => {
    // One wired door on the MP1502 (2 included) and three AD-400 locks on the hub (its LP1501 carries 1): 4 doors, 3 included.
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "22.5,10.5", "--at", "23,11", "--at", "23.5,10", "--typical", "C1");
    const license = (await cells(JOB, "bom")).find((row) => row["Part Number"] === "IPMC-UL");
    expect(license?.Qty).toBe("1");
    expect(license?.Where).toBe("4 Devices");
  });
});

describe("Locks and gateways on two Sheets cut from one floor plan (South Amboy B01 and B02)", () => {
  const JOB = "Cut";
  it("measures a lock to a gateway just past the cut line, and keeps the reach warning off", async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "First Floor East", "--floor", "1");
    const first = ((await ok("sheet", "list", JOB)) as { sheet: string; plan?: { box: { x: number; y: number } } }[]).find((s) => s.sheet === "B01")!.plan!.box;
    // The same page, slid 10 in left: B02 shows the part of the floor east of B01's.
    await ok("sheet", "plan", JOB, "B02", "--file", PLAN, "--at", `${first.x - 10},${first.y}`);
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "20,10", "--typical", "C3");
    await ok("block", "add", JOB, "--name", "GWE", "--figure", "gateway", "--category", "Wireless Locks", "--typical", "M10");
    await ok("device", "add", JOB, "--block", "GWE", "--sheet", "B01", "--at", "4,10");
    await ok("device", "add", JOB, "--block", "GWE", "--sheet", "B02", "--at", "10.2,10");
    const doc = docOf(JOB);
    const sheets = doc.sections.flatMap((section) => section.sheets);
    const by = (name: string) => doc.devices.find((device) => device.name === name)!;
    const near = feetAcrossSheets(sheets, by("CR-1-01"), by("GWE-1-02"))!;
    const far = feetAcrossSheets(sheets, by("CR-1-01"), by("GWE-1-01"))!;
    expect(near).toBeGreaterThan(0);
    expect(near).toBeLessThan(far / 10);
    expect(near).toBeLessThan(30);
    expect(issueWarnings(doc).join(" ")).not.toContain("Lock CR-1-01");
    // The cuts overlap, so the MDF tagged on B01 shows on B02 too: B02's cables still measure to it.
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "15,10");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "12,12");
    expect(issueWarnings(docOf(JOB)).filter((line) => /print no length/.test(line))).toEqual([]);
    // With the near gateway gone the lock is out of reach again, and Issue says so.
    await ok("device", "delete", JOB, "GWE-1-02");
    expect(issueWarnings(docOf(JOB)).join(" ")).toContain("Lock CR-1-01");
  });
});

describe("Typed Models and parts", () => {
  const JOB = "Typed";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  });

  it("prints the Model typed on an amplifier on the AV and Paging Schedule, with its own maker", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "10,8", "--model", "NQ-GA40P3");
    const row = (await cells(JOB, "av")).find((cell) => cell["Device Name"] === "AMP-1-01")!;
    expect(row["Model Number"]).toBe("NQ-GA40P3");
    expect(row.Manufacturer).toBe("Bogen");
  });

  it("buys the iPad typed on a desk station", async () => {
    await ok("device", "add", JOB, "--block", "DS", "--sheet", "B01", "--at", "12,8", "--model", "ACCX-TBL-2");
    await ok("device", "add", JOB, "--block", "DS", "--sheet", "B01", "--at", "13,8");
    const rows = (await cells(JOB, "bom")).filter((row) => row.group === "Devices" && row.Item === "DS");
    expect(rows.map((row) => [row["Part Number"], row.Qty]).sort()).toEqual([["ACCX-TBL-2", "1"], ["ACCX-TBL-3", "1"]]);
    expect(rows.find((row) => row["Part Number"] === "ACCX-TBL-2")!.Description).toContain("10.9-inch iPad, 64GB");
  });

  it("reads the camera out of a Verkada storage SKU for its lens", () => {
    expect(modelOfStorageSku("Verkada CD63-512E-HW")).toBe("Verkada CD63-E");
    expect(modelOfStorageSku("Verkada CM42-256-HW")).toBe("Verkada CM42");
    expect(modelOfStorageSku("CB62-2TBTE-HW")).toBe("CB62-TE");
    expect(modelOfStorageSku("Verkada CD63-E")).toBe("Verkada CD63-E");
    expect(modelOfStorageSku("Axis P3265-LV")).toBe("Axis P3265-LV");
    expect(lensForProduct("Verkada CD63-512E-HW")).toBe(lensForProduct("Verkada CD63-E"));
    expect(lensForProduct("Verkada CD43-256E-HW")).not.toBeNull();
  });

  it("takes EDC's LENSLD1 as the STI stopper its Typical draws", async () => {
    await ok("device", "add", JOB, "--block", "LDS", "--sheet", "B01", "--at", "15,8");
    const typical = (await devices(JOB)).find((device) => device.device.startsWith("LDS"))!.typical!;
    expect(typical).toMatch(/^X/);
    expect(issueWarnings(docOf(JOB)).join(" ")).not.toContain("LENSLD1");
  });
});

describe("Deleting a closet (Englewood's pole cameras)", () => {
  const JOB = "Pole";
  it("keeps the Switch and Port typed on its cameras, and clears the ones on its own switch", async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "120");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "Garrett Pole", "--room", "P1", "--kind", "pole");
    await ok("device", "add", JOB, "--block", "Verkada CD63-E", "--sheet", "B01", "--at", "17,8", "--at", "20,8", "--closet", "Garrett Pole");
    await ok("device", "add", JOB, "--block", "SOL", "--sheet", "B01", "--at", "18,9", "--typical", "M11");
    expect((await devices(JOB)).find((d) => d.device === "C-1-02")!.patch.switch).toBe("SW-Garrett Pole");
    await ok("device", "set", JOB, "C-1-01", "--closet", "none", "--switch", "SOL-1-01", "--switchPort", "PoE 1");
    await ok("closet", "delete", JOB, "Garrett Pole");
    const after = await devices(JOB);
    expect(after.find((d) => d.device === "C-1-01")!.patch).toMatchObject({ switch: "SOL-1-01", switchPort: "PoE 1" });
    expect(after.find((d) => d.device === "C-1-02")!.patch.switch ?? "").toBe("");
  });
});
