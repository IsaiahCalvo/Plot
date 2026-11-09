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

describe("an intercom door that is its own controller", () => {
  // Verkada: "You do not need a separate door license when configuring the intercom as a 1-door controller.
  // It is included with the intercom license." St Leo's calculators buy 9 door + 4 intercom licenses for 13 openings.
  it("takes its intercom license and no door license, with a Verkada panel on the job", async () => {
    const JOB = "OwnController";
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "12,12");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "12,11", "--closet", "MDF");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,8", "--door", "100");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "8,8", "--door", "102", "--typical", "A9");
    await ok("closet", "land-all", JOB);
    const doc = docOf(JOB);
    const licenses = rows(doc, "Licenses").map((row) => row.split(" | ").slice(4, 6).join(" x"));
    expect(licenses).toEqual(["LIC-AC-3Y-CAP x1", "LIC-TD-3Y-CAP x1"]);
  });
});

describe("loose items on the Bill of Materials (Other Items)", () => {
  it("adds, changes and takes off an item from the command line, each one undo step, and prints it under Other Items", async () => {
    const JOB = "Loose";
    await ok("job", "new", JOB, "--name", "Loose");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,8", "--door", "100");
    await ok("bom", "add", JOB, "--description", "Card pack, 50 cards", "--maker", "Verkada", "--part", "EV3", "--qty", "2", "--system", "Access Control");
    await ok("bom", "add", JOB, "--description", "Reader back plate", "--maker", "Verkada", "--part", "ACC-AD-BP", "--qty", "1");
    await expect(ok("bom", "add", JOB, "--description", "Hood", "--qty", "4x")).rejects.toThrow(/whole number/);
    await ok("bom", "set", JOB, "--ref", "ACC-AD-BP", "--qty", "4", "--where", "Each AD34");
    expect(rows(docOf(JOB), "Other Items")).toEqual([
      " | Access Control | Card pack, 50 cards | Verkada | EV3 | 2 | ",
      " |  | Reader back plate | Verkada | ACC-AD-BP | 4 | Each AD34",
    ]);
    // The Device total counts Devices only.
    expect(bomSchedule(docOf(JOB) as never).total?.[5]).toBe("1");
    await ok("bom", "remove", JOB, "--ref", "EV3");
    expect(rows(docOf(JOB), "Other Items")).toEqual([" |  | Reader back plate | Verkada | ACC-AD-BP | 4 | Each AD34"]);
  });

  it("types into the grid's blank Other Items row as Excel's next empty row; counted rows take no typing", async () => {
    const { gridViewOf, actionsForEdits } = await import("../src/sheet/schedule-grid-map.ts");
    const { applyAction } = await import("../src/document/model.ts");
    let doc = docOf("Loose");
    const view = gridViewOf(doc, "bom");
    const blank = view.ids.indexOf("bom-item:new");
    expect(blank).toBe(view.ids.length - 2);
    expect(view.ids[view.ids.length - 1]).toBe("#total");
    const key = (header: string) => view.columns.find((column) => column.title === header)!.key;
    const actions = actionsForEdits(view, [
      { deviceId: "bom-item:new", key: key("Description"), value: "Intercom hood" },
      { deviceId: "bom-item:new", key: key("Part Number"), value: "ACC-INT-HOOD-1" },
      { deviceId: "bom-item:new", key: key("Qty"), value: "1" },
    ]);
    expect(actions).toHaveLength(1);
    for (const action of actions) doc = applyAction({ document: doc, action: action as never });
    expect(rows(doc, "Other Items").at(-1)).toBe(" |  | Intercom hood |  | ACC-INT-HOOD-1 | 1 | ");
    // A counted row writes nothing.
    const counted = view.ids.find((id) => !id.startsWith("bom-item:") && id !== "#total")!;
    expect(actionsForEdits(view, [{ deviceId: counted, key: key("Description"), value: "x" }])).toEqual([]);
  });
});
