// Nov 9 ClickUp audit: what the Bill of Materials bought that the calculators do not, and missed that they do.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { partLicense } from "../src/document/set-schedules/bom-licenses.ts";

let root = "";
async function ok(...argv: string[]): Promise<unknown> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const docOf = (job: string): PlotDocument => {
  const file = readdirSync(path.join(root, job)).find((name) => name.endsWith(".plt"))!;
  return parsePlot(readFileSync(path.join(root, job, file), "utf8"));
};
const rows = (job: string, heading: string): string[] =>
  bomSchedule(docOf(job) as never).groups.find((group) => group.heading === heading)?.rows.map((row) => row.cells.join(" | ")) ?? [];
const has = (job: string, heading: string, words: RegExp): string[] => rows(job, heading).filter((row) => words.test(row));

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-audit-nov9-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("Nov 9 audit: closet and BOM parts", { timeout: 240000 }, () => {
  it("buys a fiber enclosure only where EDC pulls new fiber, and no fiber for an existing backbone", async () => {
    const JOB = "Fiber";
    await ok("job", "new", JOB, "--name", "Fiber");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,8", "--door", "100", "--closet", "MDF");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "8,8", "--door", "101", "--typical", "A9", "--closet", "IDF 1");
    // Two closets tied by CAT6 in one building: no fiber, so no enclosure.
    expect(has(JOB, "Head End", /Fiber Enclosure/)).toEqual([]);
    await ok("riser", "backbone", "edit", JOB, "--from", "IDF 1", "--cables", "N1");
    expect(has(JOB, "Head End", /Fiber Enclosure/).length).toBe(1);
    expect(has(JOB, "Cables", /^N1 /).length).toBe(1);
    // The owner's fiber, already in: neither the fiber nor an enclosure to end it.
    await ok("riser", "backbone", "edit", JOB, "--from", "IDF 1", "--existing", "on");
    expect(has(JOB, "Head End", /Fiber Enclosure/)).toEqual([]);
    expect(has(JOB, "Cables", /^N1 /)).toEqual([]);
    // The same through the Cable Type.
    await ok("riser", "backbone", "edit", JOB, "--from", "IDF 1", "--existing", "off");
    expect(has(JOB, "Cables", /^N1 /).length).toBe(1);
    await ok("cable", "edit", JOB, "N1", "--existing", "yes");
    expect(has(JOB, "Head End", /Fiber Enclosure/)).toEqual([]);
    expect(has(JOB, "Cables", /^N1 /)).toEqual([]);
  });

  it("leaves the patch panel and cable manager to the owner in the owner's existing rack", async () => {
    const JOB = "Owners";
    await ok("job", "new", JOB, "--name", "Owners");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "8,8", "--door", "101", "--typical", "A9");
    await ok("closet", "wall", JOB, "MDF", "--network", "edc", "--rack", "existing");
    expect(has(JOB, "Head End", /Patch Panel|Cable Manager/).every((row) => !/by others/.test(row))).toBe(true);
    expect(has(JOB, "Head End", /Patch Panel/).length).toBe(1);
    await ok("closet", "wall", JOB, "MDF", "--network", "others", "--rack", "existing");
    // The owner's panel and manager in the owner's rack are nothing EDC buys: not listed (hub jobs 107, 111).
    expect(has(JOB, "Head End", /Patch Panel|Cable Manager/).length).toBe(0);
  });

  it("licenses the CR63-E, and buys one alarm-video license a site", async () => {
    expect(partLicense("CR63-512E-HW")?.part).toBe("LIC-CAM-3Y-CAP");
    const JOB = "Alarm";
    await ok("job", "new", JOB, "--name", "Alarm");
    await ok("device", "add", JOB, "--block", "BP", "--sheet", "B01", "--at", "4,8", "--typical", "I1");
    await ok("device", "add", JOB, "--block", "BP", "--sheet", "B01", "--at", "8,8", "--typical", "I1");
    const line = has(JOB, "Licenses", /LIC-BX-MA-5Y-CAP/);
    expect(line.length).toBe(1);
    expect(line[0]!.split(" | ").slice(5)).toEqual(["1", "2 Blocks"]);
  });

  it("buys no batteries for a lock supply typed over as a plug-in adapter", async () => {
    const JOB = "Adapter";
    await ok("job", "new", JOB, "--name", "Adapter");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,8", "--door", "100");
    const added = (await ok("gear", "add", JOB, "MDF", "AL600")) as { box?: { slot?: string; tag?: string } };
    expect(has(JOB, "Head End", /BT126/).length).toBe(1);
    const box = String((added as { tag?: string }).tag ?? added.box?.tag ?? "LPS-1");
    await ok("gear", "set", JOB, "MDF", box, "--model", "24 VDC Adapter", "--maker", "ButterflyMX", "--description", "Intercom adapter, 24 VDC");
    expect(has(JOB, "Head End", /24 VDC Adapter/).length).toBe(1);
    expect(has(JOB, "Head End", /BT126/)).toEqual([]);
  });

  it("buys Monitor Cast door licenses past the ones the boards carry, unless he typed the line himself", async () => {
    const JOB = "Cast";
    await ok("job", "new", JOB, "--name", "Cast");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "4,15", "--location", "MDF");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "MonitorCast MP1502");
    // A new job has its GW Block (jobs 79, 80); this one's gateway is Schlage's M10.
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B01", "--at", "6,10", "--typical", "M10");
    for (let n = 0; n < 5; n += 1) await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${8 + n},8`, "--door", String(100 + n), "--typical", "C3");
    // Five wireless doors on one MC-MP1502, which carries two door licenses.
    expect(rows(JOB, "Licenses")).toEqual(["C3 | Access Control | Monitor Cast License per Door, VI/Monitor Cast: 5 doors less 2 the boards include | i-PRO | IPMC-UL | 3 | 5 Blocks"]);
    await ok("bom", "add", JOB, "--description", "Monitor Cast door license", "--maker", "i-PRO", "--part", "IPMC-UL", "--qty", "3");
    expect(rows(JOB, "Licenses")).toEqual([]);
  });
});
