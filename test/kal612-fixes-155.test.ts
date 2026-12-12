import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { buildDiagramModel, type DiagramNode } from "../src/document/system-page/diagram-model.ts";
import type { PlotDocument } from "../src/document/model.ts";

/**
 * KAL-612 fixes 155 (blind test set 9 job 03, Begich MS intrusion replacement; answer pages E203, E204, E401 p12).
 * - Item 1: a fire alarm input module Typical (I41 Bosch B208, I42 DSC HSM2108): the fire alarm panel's four relays land
 *   on one module beside it, not on four points run back to the closet (E401 note 2, F8ZCPIM).
 * - Item 2: wire guards on alarm sensors in a gym (E001 legend "MS WG", "GB WG"; E203, E204): a part the BOM buys and a
 *   job check question, as the clock check asks about a gym clock.
 * - Item 3: the riser and the System Diagram name the burglary areas typed on the points (E401 p12 lists AREA 1A to 2D).
 * - Item 4: an alarm-only closet draws no "SW (by others)" on the riser, and glass breaks and monitor points name what
 *   they are, not "To Intrusion" (C01).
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
type Finding = { level: string; message: string };
/** job check's issue lines: a failing line reads "warn", a noted one "info". */
async function findings(job: string): Promise<Finding[]> {
  const checked = (await ok("job", "check", job)) as { checks: { issue: { failing?: string[]; noted?: string[] } } };
  const issue = checked.checks.issue;
  return [...(issue.failing ?? []).map((message) => ({ level: "warn", message })), ...(issue.noted ?? []).map((message) => ({ level: "info", message }))];
}
const zoneOf = async (job: string, name: string): Promise<Cells> => (await rows(job, "intrusion")).find((row) => row.cells["Point Name"] === name)!.cells;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f155-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A wired alarm panel in the MDF on the maker given. */
async function alarmJob(job: string, maker: "dsc" | "bosch"): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await ok("job", "alarm", job, maker);
}

describe("item 1: the fire alarm input module", { timeout: 240_000 }, () => {
  it("copies I41 and I42 with no circuit or wiring findings", async () => {
    await ok("job", "new", "L", "--name", "L");
    for (const code of ["I41", "I42"]) {
      const made = await ok("typical", "new", "L", "--from-library", code);
      const job = (await ok("check", "L", made.code ?? made.typical ?? code)) as { results?: { circuit: unknown[]; wiring: unknown[] }[] } & { circuit?: unknown[]; wiring?: unknown[] };
      for (const one of job.results ?? [job]) {
        expect(one.circuit ?? []).toEqual([]);
        expect(one.wiring ?? []).toEqual([]);
      }
    }
  });

  it("takes a B208 address on SDI2, holds its points for the fire relays, and lists first on a Bosch job", async () => {
    await alarmJob("F", "bosch");
    const found = (await ok("block", "find", "F", "fire alarm input")) as { library?: { code: string; figure: string }[] };
    expect(found.library?.[0]).toMatchObject({ code: "I41", figure: "alarmPanel" });
    await ok("device", "add", "F", "--block", "BE", "--sheet", "B01", "--at", "9,8", "--typical", "I41", "--location", "MDF");
    for (let i = 0; i < 9; i += 1) await ok("device", "add", "F", "--block", "DPC", "--sheet", "B01", "--at", `${4 + i * 0.3},4`);
    const module = await zoneOf("F", "BE-1-01");
    expect(module["Block Type"]).toBe("Fire Alarm Input Module (Bosch B208): Alarm, Trouble, Waterflow, Supervisory on points 11 to 14");
    expect(module["Panel/Expander and Input"]).toContain("SDI2");
    // Eight contacts fill the panel's own board; the ninth takes a new B208, never the fire module's free points.
    const ninth = await zoneOf("F", "DPC-1-09");
    expect(ninth["Panel/Expander and Input"]).not.toContain("BE-1-01");
    expect(ninth.Zone).toBe("21");
  });

  it("moves to the DSC module with job alarm", async () => {
    await alarmJob("D", "bosch");
    await ok("device", "add", "D", "--block", "BE", "--sheet", "B01", "--at", "9,8", "--typical", "I41", "--location", "MDF");
    await ok("job", "alarm", "D", "dsc");
    expect((await zoneOf("D", "BE-1-01")).Typical).toMatch(/^I\d+$/);
    expect((await zoneOf("D", "BE-1-01"))["Block Type"]).toContain("Fire Alarm Input Module (DSC HSM2108)");
  });
});

describe("item 2: wire guards on alarm sensors", { timeout: 240_000 }, () => {
  it("warns on a bare gym motion, asks in a multipurpose room, and buys the guard once set", async () => {
    await alarmJob("G", "bosch");
    await ok("device", "add", "G", "--block", "MS", "--sheet", "B01", "--at", "5,5", "--location", "Gymnasium C101");
    await ok("device", "add", "G", "--block", "MS", "--sheet", "B01", "--at", "6,5", "--location", "Multipurpose Room 120");
    await ok("device", "add", "G", "--block", "MS", "--sheet", "B01", "--at", "7,5", "--location", "Gym Office 102");
    await ok("device", "add", "G", "--block", "MS", "--sheet", "B01", "--at", "7,6", "--location", "Gymnasium C101", "--typical", "I34");
    const before = (await findings("G")).filter((f) => /wire guard/.test(f.message));
    expect(before.find((f) => f.message.includes("MS-1-01"))).toMatchObject({ level: "warn" });
    expect(before.find((f) => f.message.includes("MS-1-01"))!.message).toContain("STI-9621");
    expect(before.find((f) => f.message.includes("MS-1-02"))).toMatchObject({ level: "info" });
    expect(before.some((f) => f.message.includes("MS-1-03"))).toBe(false);
    expect(before.find((f) => f.message.includes("MS-1-04"))!.message).toContain("STI-9604");
    expect(await bomOf("G", "STI-9621")).toBeUndefined();
    await ok("device", "set", "G", "MS-1-01", "--wireGuard", "yes");
    await ok("device", "set", "G", "MS-1-04", "--wireGuard", "yes");
    const after = (await findings("G")).filter((f) => /wire guard/.test(f.message));
    expect(after.some((f) => f.message.includes("MS-1-01") || f.message.includes("MS-1-04"))).toBe(false);
    expect(await bomOf("G", "STI-9621")).toMatchObject({ Manufacturer: "STI", Qty: "1" });
    expect(await bomOf("G", "STI-9604")).toMatchObject({ Manufacturer: "STI", Qty: "1" });
    expect((await zoneOf("G", "MS-1-01"))["Block Type"]).toContain("with wire guard");
  });

  it("refuses a value that is not yes or blank", async () => {
    await alarmJob("R", "bosch");
    await ok("device", "add", "R", "--block", "MS", "--sheet", "B01", "--at", "5,5");
    const reply = await runCommand(root, ["device", "set", "R", "MS-1-01", "--wireGuard", "maybe"]);
    expect(reply.ok).toBe(false);
  });
});

describe("item 4: alarm-only closets and group words on the riser", { timeout: 240_000 }, () => {
  it("drops the switch in a closet that holds only alarm modules, and names glass breaks and monitor points", async () => {
    await alarmJob("C", "bosch");
    await ok("closet", "add", "C", "--floor", "1", "--name", "IDF 1", "--backbone", "none");
    await ok("closet", "spot", "C", "IDF 1", "--sheet", "B01", "--at", "2,2");
    await ok("block", "add", "C", "--name", "GB", "--figure", "alarmMotion", "--prefix", "GB", "--category", "Intrusion", "--typical", "I34");
    await ok("block", "add", "C", "--name", "MP", "--figure", "alarmContact", "--prefix", "MP", "--category", "Intrusion", "--typical", "I36");
    await ok("device", "add", "C", "--block", "GB", "--sheet", "B01", "--at", "2.5,2.5");
    await ok("device", "add", "C", "--block", "GB", "--sheet", "B01", "--at", "2.6,2.5");
    await ok("device", "add", "C", "--block", "MP", "--sheet", "B01", "--at", "8.2,8.2");
    const doc = readPlot(path.join(root, "C", "C.plt")).document as PlotDocument;
    const model = buildRiserModel(doc as never);
    const idf = model.closets.find((one) => one.closet.name === "IDF 1")!;
    const mdf = model.closets.find((one) => one.closet.name === "MDF")!;
    expect(idf.closet.contents.some((item) => /^SW\b/.test(item))).toBe(false);
    // The panel's own CAT6 runs to the switch in its closet: the MDF keeps it.
    expect(mdf.closet.contents.some((item) => /^SW\b/.test(item))).toBe(true);
    const heads = model.groups.map((group) => group.head);
    expect(heads).toContain("To Glass Breaks (Typ. of 2):");
    expect(heads).toContain("To Monitor Point (Typ. of 1):");
    expect(heads.some((head) => head.includes("Intrusion"))).toBe(false);
  });
});

describe("item 3: burglary areas on the riser and the System Diagram", { timeout: 240_000 }, () => {
  it("lists each group's areas, and every area under the panel", async () => {
    await alarmJob("A", "bosch");
    await ok("device", "add", "A", "--block", "MS", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "A", "--block", "MS", "--sheet", "B01", "--at", "5.2,5");
    await ok("device", "add", "A", "--block", "DPC", "--sheet", "B01", "--at", "5.4,5");
    const plain = buildRiserModel(readPlot(path.join(root, "A", "A.plt")).document as never);
    expect(plain.groups.some((group) => /Area/.test(group.tags))).toBe(false);
    await ok("device", "set", "A", "MS-1-01", "--alarmArea", "1B");
    await ok("device", "set", "A", "MS-1-02", "--alarmArea", "1A");
    await ok("device", "set", "A", "DPC-1-01", "--alarmArea", "2A");
    const doc = readPlot(path.join(root, "A", "A.plt")).document as PlotDocument;
    const riser = buildRiserModel(doc as never);
    expect(riser.groups.find((group) => group.head.startsWith("To Motion Sensors"))!.tags).toBe("MS-1-01, MS-1-02; Areas 1A, 1B");
    expect(riser.groups.find((group) => group.head.startsWith("To Door Contact"))!.tags).toBe("DPC-1-01; Area 2A");
    const diagram = buildDiagramModel(doc as never);
    const nodes: DiagramNode[] = [];
    const walk = (list: readonly DiagramNode[]) => list.forEach((one) => { nodes.push(one); walk(one.children); });
    walk([...diagram.above, ...diagram.below, ...diagram.apart]);
    expect(nodes.find((one) => /Panel/.test(one.name))!.lines).toContain("Areas 1A, 1B, 2A");
    expect(nodes.find((one) => /Motion/.test(one.name))!.lines).toContain("Areas 1A, 1B");
  });
});

type Box = { tag: string; kind: string; model: string; why: string };
async function wallOf(job: string, closet: string): Promise<Box[]> {
  const listed = (await ok("gear", "list", job, closet)) as { closets: { boxes: Box[] }[] };
  return listed.closets[0]!.boxes;
}

describe("item 5: the B520 the power check buys hangs in the panel's closet", { timeout: 240_000 }, () => {
  it("draws APS-1 beside the panel, prints the panel's Typical on its rows, and names an added enclosure", async () => {
    await alarmJob("S", "bosch");
    for (const x of ["7", "6", "5", "4", "3"]) await ok("device", "add", "S", "--block", "KP", "--sheet", "B01", "--at", `${x},7`);
    const wall = await wallOf("S", "MDF");
    const supply = wall.find((box) => box.tag === "APS-1");
    expect(supply?.model).toBe("B520");
    expect(supply?.why).toMatch(/alarm panel's own supply is short/);
    // The BOM still buys it once, from the power check, and its rows carry the panel's Typical as their Item.
    const panelItem = (await bomOf("S", "B9512G"))?.Item;
    expect(panelItem).toBeTruthy();
    for (const part of ["B520", "TR1850"]) expect(await bomOf("S", part), part).toMatchObject({ Qty: "1", Item: panelItem, System: "Intrusion" });
    // A B520 he hangs himself stands for the drawn one: one box, one bought.
    await ok("gear", "add", "S", "MDF", "BP52", "--model", "B520", "--maker", "Bosch", "--description", "SDI2 Auxiliary Power Supply");
    expect((await wallOf("S", "MDF")).filter((box) => box.model === "B520")).toHaveLength(1);
    expect((await rows("S", "bom")).filter((row) => row.cells["Part Number"] === "B520").map((row) => row.cells.Qty)).toEqual(["1"]);
    // An enclosure he adds reads by what it is in the Item column, under Intrusion, not by its gear tag.
    await ok("gear", "add", "S", "MDF", "BP52", "--model", "B8103", "--maker", "Bosch", "--description", "Enclosure for the B208 Modules", "--size", "16x16");
    expect(await bomOf("S", "B8103")).toMatchObject({ Item: "Enclosure", System: "Intrusion" });
  });

  it("hangs a panel whose Location ends with its closet's room number on that closet's wall", async () => {
    await ok("job", "new", "R", "--name", "R");
    await ok("closet", "add", "R", "--floor", "1", "--name", "MDF", "--room", "203");
    await ok("closet", "spot", "R", "MDF", "--sheet", "B01", "--at", "8,8");
    await ok("device", "add", "R", "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "Communications Room 203");
    await ok("job", "alarm", "R", "bosch");
    expect((await wallOf("R", "MDF")).some((box) => box.model === "B9512G")).toBe(true);
  });
});

describe("item 6: alarm-only labor reads as alarm work", { timeout: 240_000 }, () => {
  it("words the keypad's type row and the panel's CAT 6 as the alarm's, hours unchanged", async () => {
    await alarmJob("L", "bosch");
    await ok("device", "add", "L", "--block", "KP", "--sheet", "B01", "--at", "7,7");
    const labor = (await ok("labor", "show", "L")) as { lines: { rate: string; task: string; hours: number; system: string }[] };
    const line = (rate: string) => labor.lines.find((one) => one.rate === rate);
    expect(line("ac.type.reader")).toMatchObject({ task: "Keypad type: alarm keypad", hours: 0.25, system: "Intrusion" });
    expect(line("ac.board.run")).toMatchObject({ task: "CAT 6 run to the alarm panel", hours: 1.5, system: "Intrusion" });
    expect(JSON.stringify(labor.lines)).not.toMatch(/reader or keypad|run to a controller/);
  });
});
