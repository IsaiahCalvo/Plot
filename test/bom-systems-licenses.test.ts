// The Bill of Materials' System column and Verkada license lines (Davion check against EDC's calculators, Nov 3).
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
const rows = (doc: PlotDocument, heading: string): string[] =>
  bomSchedule(doc as never).groups.find((group) => group.heading === heading)?.rows.map((row) => row.cells.join(" | ")) ?? [];

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bom-licenses-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("Verkada licenses on the Bill of Materials", () => {
  it("takes each license EDC's calculators buy, by part number", () => {
    expect(partLicense("CD43")?.part).toBe("LIC-CAM-3Y-CAP");
    expect(partLicense("CM42")?.part).toBe("LIC-CAM-3Y-CAP");
    expect(partLicense("CY53-E")?.part).toBe("LIC-CAM-MLT2-3Y-CAP");
    expect(partLicense("CH53-E")?.part).toBe("LIC-CAM-MLT4-3Y-CAP");
    expect(partLicense("TD53")?.part).toBe("LIC-TD-3Y-CAP");
    expect(partLicense("BP52-HW-NA")?.part).toBe("LIC-BX-MA-3Y-CAP");
    expect(partLicense("ACC-CEL-LTE-2")?.part).toBe("LIC-BX-CEL-3Y-CAP");
    // Mounts and door controllers take none of their own; a door takes the door license.
    expect(partLicense("ACC-MNT-ARM-1")).toBeNull();
    expect(partLicense("AD34")).toBeNull();
  });

  it("lists a door license a Verkada door, an intercom license (not a door license) for the TD53 door, and the System of each line", async () => {
    const JOB = "Licenses";
    await ok("job", "new", JOB, "--name", "Licenses");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,8", "--door", "100");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "6,8", "--door", "101");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "8,8", "--door", "102", "--typical", "A9");
    // A Schlage door buys no Verkada license.
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,8", "--door", "103", "--typical", "C1");
    const doc = docOf(JOB);
    expect(rows(doc, "Licenses")).toEqual([
      "A6 | Access Control | Verkada 3-Year Door License, Capacity Increase | Verkada | LIC-AC-3Y-CAP | 2 | 2 Devices",
      "A9 | Access Control | Verkada 3-Year Intercom License, Capacity Increase | Verkada | LIC-TD-3Y-CAP | 1 | 1 Device",
    ]);
    expect(rows(doc, "Devices").every((row) => row.split(" | ")[1] === "Access Control")).toBe(true);
    expect(bomSchedule(doc as never).columns.map((column) => column.header)).toEqual(["Item", "System", "Description", "Manufacturer", "Part Number", "Qty", "Where"]);
  });
});
