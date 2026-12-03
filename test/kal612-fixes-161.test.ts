import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { buildDiagramModel, type DiagramNode } from "../src/document/system-page/diagram-model.ts";

/**
 * KAL-612 fixes 161 (blind test set 10 jobs 03 Ravenwood and 04 Ptarmigan; set 9 job 03 Begich).
 * - Item 1: a NAPCO Gemini C-Series line beside Bosch and DSC (`job alarm napco`, I43 to I52): the GEMC-BURG256KT panel
 *   with its dialer and GEMC-NL-MOD, GEMC-BK1 keypads, GEMC-EZM8, and each point on its own GEMC-BSLC-1PT on the BSLC
 *   loop (Ptarmigan E401 notes 1 to 8; Ravenwood E505).
 * - Item 2: relay outputs to the building controls (DDC): Bosch B308 and NAPCO GEMC-RM3008 Typicals (Ptarmigan E401
 *   note 6; Ravenwood E505 note 5).
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Cells = Record<string, string>;
async function rows(job: string, table: string): Promise<{ heading: string; cells: Cells }[]> {
  const shown = (await ok("schedule", "show", job, table)) as { groups?: { heading: string; rows: { cells: Cells }[] }[] };
  return (shown.groups ?? []).flatMap((group) => group.rows.map((row) => ({ heading: group.heading, cells: row.cells })));
}
const bomOf = async (job: string, part: string): Promise<Cells | undefined> => (await rows(job, "bom")).find((row) => row.cells["Part Number"] === part)?.cells;
const zoneOf = async (job: string, name: string): Promise<Cells> => (await rows(job, "intrusion")).find((row) => row.cells["Point Name"] === name)!.cells;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f161-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A wired alarm panel in the MDF on the maker given. */
async function alarmJob(job: string, maker: "dsc" | "bosch" | "napco"): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await ok("job", "alarm", job, maker);
}

/** Each Typical copies into a job and passes the circuit and wiring checks. */
async function cleanTypicals(codes: readonly string[]): Promise<void> {
  await ok("job", "new", "L", "--name", "L");
  for (const code of codes) {
    const made = await ok("typical", "new", "L", "--from-library", code);
    const job = (await ok("check", "L", made.code ?? made.typical ?? code)) as { results?: { circuit: unknown[]; wiring: unknown[] }[] };
    for (const one of job.results ?? []) {
      expect(one.circuit, code).toEqual([]);
      expect(one.wiring, code).toEqual([]);
    }
  }
}

describe("item 1: the NAPCO Gemini line", { timeout: 300_000 }, () => {
  it("copies I43 to I52 with no circuit or wiring findings", async () => {
    await cleanTypicals(["I43", "I44", "I45", "I46", "I47", "I48", "I49", "I50", "I51", "I52"]);
  });

  it("job alarm napco moves the panel, keypad, motion and contact, and says the job's maker", async () => {
    await alarmJob("N", "bosch");
    await ok("device", "add", "N", "--block", "KP", "--sheet", "B01", "--at", "7,6");
    await ok("device", "add", "N", "--block", "MS", "--sheet", "B01", "--at", "5,6");
    await ok("device", "add", "N", "--block", "DPC", "--sheet", "B01", "--at", "4,4");
    const moved = await ok("job", "alarm", "N", "napco");
    expect(moved.devices).toEqual(expect.arrayContaining(["BP-1-01", "KP-1-01", "MS-1-01", "DPC-1-01"]));
    expect((await ok("job", "alarm", "N")).alarm).toBe("napco");
    expect((await zoneOf("N", "BP-1-01"))["Block Type"]).toBe("Control Panel (NAPCO GEMC-BURG256KT)");
    expect((await zoneOf("N", "BP-1-01"))["Panel/Expander and Input"]).toBe("Network (WAN) and Phone Line");
    expect((await zoneOf("N", "KP-1-01"))["Panel/Expander and Input"]).toBe("BP-1-01 Burg bus (auto)");
    // Each point rides the BSLC loop on its own single-point module, numbered from zone 1 in floor and tag order.
    expect((await zoneOf("N", "MS-1-01"))).toMatchObject({ Zone: "2", "Panel/Expander and Input": "BP-1-01 BSLC 1 (auto)", Cable: expect.stringContaining("D4") });
    expect((await zoneOf("N", "DPC-1-01"))).toMatchObject({ Zone: "1", "Panel/Expander and Input": "BP-1-01 BSLC 1 (auto)", Cable: expect.stringContaining("G1") });
    // Back to Bosch: the B208 points come back.
    await ok("job", "alarm", "N", "bosch");
    expect((await zoneOf("N", "DPC-1-01"))["Panel/Expander and Input"]).toContain("BP-1-01 P");
  });

  it("buys the panel, network module, keypad and one single-point module a point", async () => {
    await alarmJob("B", "napco");
    await ok("device", "add", "B", "--block", "KP", "--sheet", "B01", "--at", "7,6");
    for (const x of ["4", "4.5", "5"]) await ok("device", "add", "B", "--block", "DPC", "--sheet", "B01", "--at", `${x},4`);
    await ok("device", "add", "B", "--block", "MS", "--sheet", "B01", "--at", "6,6", "--typical", "I48");
    for (const part of ["GEMC-BURG256KT", "GEMC-NL-MOD", "GEMC-BK1"]) expect(await bomOf("B", part), part).toMatchObject({ Manufacturer: "NAPCO", Qty: "1" });
    expect(await bomOf("B", "GEMC-BSLC-1PT")).toMatchObject({ Qty: "4" });
    expect(await bomOf("B", "DS1101i")).toMatchObject({ Qty: "1" });
    // No Bosch or DSC board is added for them.
    expect(await bomOf("B", "B208")).toBeUndefined();
    expect(await bomOf("B", "GEMC-EZM8")).toBeUndefined();
  });

  it("puts the fire alarm input in the panel on four zones, and lists NAPCO first in block find", async () => {
    await alarmJob("F", "napco");
    const found = (await ok("block", "find", "F", "glass")) as { library?: { code: string }[] };
    expect(found.library?.[0]?.code).toBe("I48");
    const napco = (await ok("block", "find", "F", "napco")) as { library?: { code: string }[]; found?: { defaultTypical: string }[] };
    expect([...(napco.library ?? []).map((one) => one.code), ...(napco.found ?? []).map((one) => one.defaultTypical)]).toEqual(expect.arrayContaining(["I43", "I44", "I52"]));
    await ok("device", "add", "F", "--block", "BE", "--sheet", "B01", "--at", "9,8", "--typical", "I52", "--location", "MDF");
    await ok("device", "add", "F", "--block", "DPC", "--sheet", "B01", "--at", "4,4");
    expect((await zoneOf("F", "BE-1-01"))["Block Type"]).toBe("Fire Alarm Input Module (NAPCO GEMC-F8ZCPIM): Alarm, Trouble, Waterflow, Supervisory on zones 1 to 4");
    expect((await zoneOf("F", "DPC-1-01")).Zone).toBe("5");
    expect(await bomOf("F", "GEMC-FK1")).toMatchObject({ Qty: "1" });
  });

  it("buys a second GEMC-BSLC past 126 points", async () => {
    await alarmJob("M", "napco");
    const many = Array.from({ length: 127 }, (_, i) => ({ block: "DPC", sheet: "B01", at: `${1 + (i % 20) * 0.4},${1 + Math.floor(i / 20) * 0.5}` }));
    const file = path.join(root, "many.json");
    (await import("node:fs")).writeFileSync(file, JSON.stringify(many));
    await ok("device", "add", "M", "--from", file);
    const last = (await rows("M", "intrusion")).filter((row) => row.cells["Point Name"]?.startsWith("DPC-"));
    expect(last.filter((row) => row.cells["Panel/Expander and Input"]?.includes("BSLC 2"))).toHaveLength(1);
    expect(await bomOf("M", "GEMC-BSLC")).toMatchObject({ Manufacturer: "NAPCO", Qty: "1" });
  });

  it("draws the GEMC panel box in its closet on the riser", async () => {
    await alarmJob("R", "napco");
    await ok("device", "add", "R", "--block", "DPC", "--sheet", "B01", "--at", "4,4");
    const doc = readPlot(path.join(root, "R", "R.plt")).document as PlotDocument;
    const model = buildRiserModel(doc as never);
    expect(model.groups.map((group) => group.head)).toContain("To Door Contact (Typ. of 1):");
    const diagram = buildDiagramModel(doc as never);
    const nodes: DiagramNode[] = [];
    const walk = (list: readonly DiagramNode[]) => list.forEach((one) => { nodes.push(one); walk(one.children); });
    walk([...diagram.above, ...diagram.below, ...diagram.apart]);
    expect(nodes.find((one) => /Alarm Panel/.test(one.name))!.lines).toContain("NAPCO GEMC-BURG256KT (1)");
    const wall = (await ok("gear", "list", "R", "MDF")) as { closets: { boxes: { tag: string; model: string }[] }[] };
    expect(wall.closets[0]!.boxes.find((box) => box.tag === "BP-1-01")?.model).toBe("GEMC-BURG256KT");
  });
});

describe("item 2: relay outputs to the building controls", { timeout: 300_000 }, () => {
  it("copies I53 and I54 with no circuit or wiring findings", async () => {
    await cleanTypicals(["I53", "I54"]);
  });

  it("lands a Bosch B308 on SDI2, takes no point, and runs C1 to the controls", async () => {
    await alarmJob("D", "bosch");
    await ok("device", "add", "D", "--block", "BE", "--sheet", "B01", "--at", "3,3", "--typical", "I53", "--location", "Mechanical 120");
    await ok("device", "add", "D", "--block", "DPC", "--sheet", "B01", "--at", "4,4");
    expect(await zoneOf("D", "BE-1-01")).toMatchObject({
      "Block Type": "Relay Output Module (Bosch B308) to the Building Controls: 1 Armed, 2 Alarm, 3 Spare",
      "Panel/Expander and Input": "BP-1-01 SDI2 (auto)",
      Cable: expect.stringContaining("C1"),
    });
    expect((await zoneOf("D", "DPC-1-01"))["Panel/Expander and Input"]).toBe("BP-1-01 P1 (auto)");
    expect(await bomOf("D", "B308")).toMatchObject({ Manufacturer: "Bosch", Qty: "1" });
    expect(await bomOf("D", "B208")).toBeUndefined();
    const riser = buildRiserModel(readPlot(path.join(root, "D", "D.plt")).document as never);
    expect(riser.groups.map((group) => group.head)).toContain("To DDC Relay Output (Typ. of 1):");
    const found = (await ok("block", "find", "D", "relay output")) as { library?: { code: string }[] };
    expect(found.library?.[0]?.code).toBe("I53");
  });

  it("moves to the NAPCO GEMC-RM3008 on the burg bus with job alarm napco", async () => {
    await alarmJob("R", "bosch");
    await ok("device", "add", "R", "--block", "BE", "--sheet", "B01", "--at", "3,3", "--typical", "I53", "--location", "Mechanical 120");
    await ok("job", "alarm", "R", "napco");
    expect(await zoneOf("R", "BE-1-01")).toMatchObject({
      "Block Type": "Relay Output Module (NAPCO GEMC-RM3008) to the Building Controls: 1 Armed, 2 Alarm, 3 Spare",
      "Panel/Expander and Input": "BP-1-01 Burg bus (auto)",
    });
    expect(await bomOf("R", "GEMC-RM3008")).toMatchObject({ Manufacturer: "NAPCO", Qty: "1" });
    const found = (await ok("block", "find", "R", "DDC")) as { library?: { code: string }[] };
    expect(found.library?.[0]?.code).toBe("I54");
  });
});
