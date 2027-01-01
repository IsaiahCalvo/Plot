import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { deviceSymbol, symbolWords } from "../src/document/plan-symbols.ts";
import { edcArt } from "../src/sheet/figures-edc.ts";
import { lineArt } from "../src/sheet/figures-line.ts";
import type { PlotDocument } from "../src/document/model.ts";

/**
 * KAL-612 fixes 151 (blind test set 9 round 3, jobs 02 and 03: intrusion).
 * - Item 1: `block find` reads the job's alarm pick (`job alarm bosch|dsc`) before any alarm Device is placed.
 * - Item 2: an added alarm module's bus run across to the panel's closet takes a typed length (`schedule set`, `device
 *   set`), and `job check` flags one still blank.
 * - Item 3: the riser runs one bus from a closet's modules on to the panel's closet, as the Cable Schedule chains them.
 * - Item 4: a glass break draws its own figure, a boxed GB (Begich MS legend p2) or a round detector on its base
 *   (Galaxy office floors, Package 2 Rev 4 p4), not the motion sensor's.
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} should fail`);
  return reply.error;
}

type Cells = Record<"Location" | "Pathway" | "Cable Tag" | "From" | "Length", string> & { [header: string]: string };
async function rows(job: string, table: string): Promise<{ heading: string; cells: Cells }[]> {
  const shown = (await ok("schedule", "show", job, table)) as { groups?: { heading: string; rows: { cells: Cells }[] }[] };
  return (shown.groups ?? []).flatMap((group) => group.rows.map((row) => ({ heading: group.heading, cells: row.cells })));
}
const doc = (job: string): PlotDocument => readPlot(path.join(root, job, `${job}.plt`)).document as PlotDocument;

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f151-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("item 1: block find reads the alarm pick", { timeout: 120_000 }, () => {
  it("lists the picked maker's glass break first with no alarm Device placed", async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("job", "alarm", "B", "bosch");
    const bosch = await ok("block", "find", "B", "glass");
    expect(bosch.library[0].code).toBe("I34");
    expect(bosch.hint).toContain("--category Intrusion --prefix GB --typical I34");
    await ok("job", "new", "D", "--name", "D");
    await ok("job", "alarm", "D", "dsc");
    expect((await ok("block", "find", "D", "glass")).library[0].code).toBe("I35");
  });
});

/** A Bosch panel in the MDF on B01, and IDF-1 on the same floor's other area plan, B02: no plan shows both. */
async function twoPlans(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("sheet", "add", job, "--section", "B", "--name", "First Floor Area B", "--floor", "1");
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF", "--backbone", "none");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
  await ok("closet", "add", job, "--floor", "1", "--name", "IDF-1", "--backbone", "none");
  await ok("closet", "spot", job, "IDF-1", "--sheet", "B02", "--at", "2,2");
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await ok("job", "alarm", job, "bosch");
  // 20 motions by IDF-1: past the panel's own 8, so Plot adds B208s, and those in IDF-1 run their bus to the MDF.
  const spots = Array.from({ length: 20 }, (_, i) => ["--at", `${2.5 + (i % 5) * 0.1},${2.5 + Math.floor(i / 5) * 0.1}`]).flat();
  await ok("device", "add", job, "--block", "MS", "--sheet", "B02", ...spots, "--location", "Rm 1");
}

describe("items 2 and 3: an added module's bus run between closets", { timeout: 300_000 }, () => {
  it("is flagged when blank, takes a typed length, and the riser runs one bus per closet", async () => {
    await twoPlans("M");
    const bus = (await rows("M", "cable")).filter((row) => row.heading === "Alarm Modules");
    const across = bus.filter((row) => row.cells.Location.includes("IDF-1") && /bus to MDF/.test(row.cells.Pathway));
    expect(across).toHaveLength(1);
    const tag = across[0]!.cells["Cable Tag"];
    const module = across[0]!.cells.From;
    expect(across[0]!.cells.Length).toBe("");
    const chained = bus.filter((row) => row.cells.Location.includes("IDF-1") && /bus from/.test(row.cells.Pathway));
    expect(chained.length).toBeGreaterThan(0);
    // job check names the blank run and how to type it.
    expect(JSON.stringify(await ok("job", "check", "M"))).toContain(`The alarm bus run ${tag} from IDF-1 to MDF has no length`);
    // Item 3: the riser draws one D3 from IDF-1 on to the MDF, not one a module.
    const onward = buildRiserModel(doc("M") as never).closets.find((one) => one.closet.name === "IDF-1")!.onward ?? [];
    expect(onward.map((one) => [one.closet.name, one.cables.map((item) => item.count)])).toEqual([["MDF", [1]]]);
    // Typed on the Cable Schedule.
    await ok("schedule", "set", "M", "cable", "--row", tag, "--col", "Length", "--value", "250 ft");
    const typed = (await rows("M", "cable")).find((row) => row.cells["Cable Tag"] === tag)!.cells;
    expect([typed.Length, typed.Pathway]).toEqual(["250 ft", "SDI2 bus to MDF, typed length"]);
    expect(JSON.stringify(await ok("job", "check", "M"))).not.toContain("alarm bus run");
    // The chained run inside the closet stays Plot's few feet.
    expect(await fails("schedule", "set", "M", "cable", "--row", chained[0]!.cells["Cable Tag"], "--col", "Length", "--value", "250 ft")).toContain("Plot's own value");
    // Typed on the module with device set, and cleared again.
    await ok("device", "set", "M", module, "--cableLength", "300");
    expect((await rows("M", "cable")).find((row) => row.cells["Cable Tag"] === tag)!.cells.Length).toBe("300 ft");
    expect(await fails("device", "set", "M", chained[0]!.cells.From, "--cableLength", "300")).toContain(`plot device set M ${module} --cableLength 250`);
    await ok("device", "set", "M", module, "--cableLength", "");
    expect((await rows("M", "cable")).find((row) => row.cells["Cable Tag"] === tag)!.cells.Length).toBe("");
    expect(doc("M").closets?.find((closet) => closet.name === "IDF-1")).not.toHaveProperty("alarmBusFt");
  });
});

describe("item 4: the glass break figure", { timeout: 120_000 }, () => {
  it("draws a glass break apart from a motion sensor, even on a Block made on the motion figure", async () => {
    await ok("job", "new", "G", "--name", "G");
    await ok("job", "alarm", "G", "bosch");
    await ok("block", "add", "G", "--name", "GB", "--figure", "alarmMotion", "--prefix", "GB", "--category", "Intrusion", "--typical", "I34");
    await ok("block", "add", "G", "--name", "GBX", "--figure", "alarmGlass", "--prefix", "GBX", "--category", "Intrusion", "--typical", "I34");
    await ok("device", "add", "G", "--block", "GB", "--sheet", "B01", "--at", "3,3");
    await ok("device", "add", "G", "--block", "GBX", "--sheet", "B01", "--at", "4,3");
    await ok("device", "add", "G", "--block", "MS", "--sheet", "B01", "--at", "5,3");
    const d = doc("G");
    const symbol = (name: string) => {
      const device = d.devices.find((one) => one.name.startsWith(name))!;
      return deviceSymbol(d as never, device, d.stencil.blocks.find((block) => block.id === device.blockId)!);
    };
    expect([symbol("GB-"), symbol("GBX-"), symbol("MS-")]).toEqual(["alarmGlass", "alarmGlass", "alarmMotion"]);
    expect(symbolWords("alarmGlass")).toBe("Glass break detector");
    // The Line set boxes its code as it boxes DPC: a box, then the letters.
    expect(lineArt("alarmGlass", false)).toMatch(/^<rect /);
    expect(lineArt("alarmGlass", false)).not.toBe(lineArt("alarmContact", false));
    expect(lineArt("alarmGlass", false)).not.toBe(lineArt("alarmMotion", false));
    expect(edcArt("alarmGlass", false, "")).not.toBe(edcArt("alarmMotion", false, ""));
  });
});
