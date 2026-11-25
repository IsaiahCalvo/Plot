import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { campusControllerHint } from "../src/document/systems/campus-controller.ts";
import { ampsOnExistingWiring } from "../src/document/systems/paging-amp-sizing.ts";

/**
 * KAL-612 fixes 65, blind test set 4 job 04 round 2 (Brigantine paging: Nyquist in a middle and an elementary school on
 * one campus), /mnt/project-files/blind-test-4/04-brigantine-paging/plot-result-2/gaps.md:
 * - Item 1: the building that gives up its controller keeps a pre-amp with its amplifiers (EDC p.1: 2 amps, 1 pre-amp).
 * - Item 2: deleting a head end takes its own switch with it.
 * - Item 3: the EverAlert integrator drawn beside LENS buys no display; each sign buys one.
 * - Item 4: the paging rooms hint counts the school's existing speakers as covering.
 * - Item 5: `paging group --zones all --building` keeps the zones on existing wiring and only that building's speakers;
 *   a library Typical a batch copied in and no Device kept goes again, so printed numbers do not skip.
 */

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

const MS = "Middle School";
const ES = "Elementary School";

const { ok, root } = useJob(async (cli) => {
  await cli.ok("sheet", "floor", JOB, "B02", "--floor", "1");
  await cli.ok("sheet", "building", JOB, "B01", "--building", MS);
  await cli.ok("sheet", "building", JOB, "B02", "--building", ES);
  await cli.ok("sheet", "scale", JOB, "B01", "--scale", "1\" = 20'-0\"");
  await cli.ok("sheet", "scale", JOB, "B02", "--scale", "1\" = 20'-0\"");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--building", ES);
  await cli.ok("closet", "spot", JOB, "MDF", "--sheet", "B02", "--at", "1,2");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1", "--building", MS);
  await cli.ok("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "1,2");
});

const doc = () => readPlot(path.join(root(), FILE)).document as PlotDocument;
type Cells = Record<string, string>;
const rows = async (table: string): Promise<{ heading: string; cells: Cells }[]> => ((await ok("schedule", "show", JOB, table)).groups as { heading: string; rows: { cells: Cells }[] }[]).flatMap((group) => group.rows.map((row) => ({ heading: group.heading, cells: row.cells })));
const add = (block: string, sheet: string, at: string, ...rest: string[]) => ok("device", "add", JOB, "--block", block, "--sheet", sheet, "--at", at, ...rest);
const qtyOf = async (part: string) => (await rows("bom")).filter((row) => row.cells["Part Number"] === part).reduce((sum, row) => sum + Number(row.cells.Qty), 0);
const refOf = (building: string, tag: string) => `${building}/${tag}`;

/** A head end and two amplifiers in each building, each on two zones, and a horn on Zone 4 in each. */
async function headEndInEach() {
  await add("PA", "B02", "1.5,1");
  await add("PA", "B01", "1.5,1");
  for (const sheet of ["B01", "B02"]) {
    await add("AMP", sheet, "1.5,1.5", "--model", "NQ-A4060-G2", "--zone", "1 Classrooms, 2 Offices");
    await add("AMP", sheet, "1.8,1.5", "--model", "NQ-A4060-G2", "--zone", "3 Gym, 4 Exterior");
    await add("HRN", sheet, "6,12", "--zone", "4 Exterior", "--location", "Exterior");
    await add("HRN", sheet, "8,12", "--zone", "4 Exterior", "--location", "Exterior");
  }
  // The school keeps one horn in each building, so Zones 1 to 3 run on its existing wiring.
  await ok("device", "status", JOB, refOf(MS, "HRN-1-01"), refOf(ES, "HRN-1-01"), "existing");
}

describe("the building that gives up its controller keeps a pre-amp (item 1)", () => {
  it("buys one NQ-P0100 with the amplifiers of a building paged from another building's head end", async () => {
    await headEndInEach();
    expect(await qtyOf("NQ-P0100")).toBe(2);
    const hint = campusControllerHint(doc())!;
    expect(hint).toContain(`delete ${refOf(MS, "PA-1-01")} and keep its amplifiers`);
    expect(hint).toContain("one pre-amp for a local mic or input");
    await ok("device", "delete", JOB, refOf(MS, "PA-1-01"));
    expect(campusControllerHint(doc())).toBeNull();
    // Still two: the head end's own in the elementary school, and one kept with the middle school's amplifiers.
    expect(await qtyOf("NQ-P0100")).toBe(2);
    const kept = (await rows("bom")).find((row) => row.cells["Part Number"] === "NQ-P0100" && row.cells.Item === "Pre-Amp")!;
    expect(kept.cells.Qty).toBe("1");
    expect(kept.cells[Object.keys(kept.cells).at(-1)!]).toContain("IDF 1, with AMP-1-01, AMP-1-02");
  });

  it("buys none for amplifiers in the head end's own building, or a building with its own head end", async () => {
    await add("PA", "B02", "1.5,1");
    await add("AMP", "B02", "1.5,1.5", "--model", "NQ-A4060-G2", "--zone", "1 Classrooms, 2 Offices", "--closet", "MDF");
    expect(await qtyOf("NQ-P0100")).toBe(1);
    await add("PA", "B01", "1.5,1");
    await add("AMP", "B01", "1.5,1.5", "--model", "NQ-A4060-G2", "--zone", "1 Classrooms, 2 Offices");
    expect(await qtyOf("NQ-P0100")).toBe(2);
  });
});

describe("deleting a head end (item 2)", () => {
  it("takes its own switch, so job check finds nothing tied to a Block that is gone", async () => {
    await headEndInEach();
    await ok("closet", "land-all", JOB);
    const before = (doc().equipment ?? []).filter((item) => item.deviceId);
    const head = doc().devices.find((d) => d.name === "PA-1-01" && before.some((item) => item.deviceId === d.id))!;
    expect(head).toBeTruthy();
    await ok("device", "delete", JOB, refOf(MS, "PA-1-01"));
    expect((doc().equipment ?? []).some((item) => item.deviceId && !doc().devices.some((d) => d.id === item.deviceId))).toBe(false);
    const check = await ok("job", "check", JOB);
    expect(JSON.stringify(check)).not.toContain("is tied to a Block that is gone");
  });
});

describe("the EverAlert integrator beside LENS (item 3)", () => {
  it("buys the integrator and no display there, so each sign buys one display", async () => {
    await add("LENS IP", "B01", "2,4");
    // 0.3 in at 1" = 20'-0" is 6 ft from the LENS head end: where X8's note 1 mounts the integrator.
    await add("ATS", "B01", "2.3,4", "--location", "Beside the LENS cabinet");
    await ok("device", "add", JOB, "--block", "ATS", "--sheet", "B01", "--at", "8,4", "--at", "10,4", "--at", "12,4");
    await ok("device", "set", JOB, "ATS-1-01", "--typical", "X8");
    expect(await qtyOf("LENSEAIV3")).toBe(1);
    expect(await qtyOf("LENSEADV3")).toBe(3);
    const labor = await ok("labor", "show", JOB);
    const line = (id: string) => (labor.lines as { rate: string; qty: number }[]).filter((l) => l.rate === id).reduce((sum, l) => sum + l.qty, 0);
    expect([line("lens.sign"), line("lens.integrator")]).toEqual([3, 1]);
  });

  it("still buys a display with X8 on a sign mark away from LENS, or alone in its system", async () => {
    await add("LENS IP", "B01", "2,4");
    await add("ATS", "B01", "8,4");
    expect(await qtyOf("LENSEADV3")).toBe(1);
    await add("ATS", "B01", "2.3,4");
    // Two now: the first sign keeps X8 and its display, and the second, beside LENS, is a sign on X15.
    expect(await qtyOf("LENSEADV3")).toBe(2);
  });
});

describe("existing speakers cover their rooms in the paging rooms hint (item 4)", () => {
  it("drops a room an existing speaker sits in, and every room of a building whose amplifiers keep zones on the existing wiring", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { roomsWithNoSpeaker } = await import("../src/agent/paging-rooms-hint.ts");
    const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const spk = school.stencil.blocks.find((block) => block.figure === "speaker")!;
    const amp = school.stencil.blocks.find((block) => block.name === "AMP")!;
    const plan = school.sections.flatMap((s) => s.sheets).find((sheet) => sheet.viewport.underlay?.source.kind === "pdf")!;
    const seed = school.devices.find((device) => device.placement.kind === "placed" && (device.placement as { sheetId: string }).sheetId === plan.id)!;
    const corner = plan.viewport.underlay!.placement;
    const at = { ...(seed.placement as object), sheetId: plan.id, xIn: corner.xIn, yIn: corner.yIn };
    const speaker = (id: string, location: string, status?: "existing") => ({ ...seed, id, name: id, blockId: spk.id, seriesId: spk.seriesId, typical: null, fields: { ...seed.fields, zone: "1 Offices", location }, placement: at, ...(status ? { status } : {}) }) as typeof seed;
    const base = [...school.devices, speaker("SPK-A", "Lobby")];
    expect((await roomsWithNoSpeaker({ ...school, devices: base })).map((one) => one.room.toUpperCase())).toContain("OFFICE 102");
    const kept = (await roomsWithNoSpeaker({ ...school, devices: [...base, speaker("SPK-B", "102 Office", "existing")] })).map((one) => one.room.toUpperCase());
    expect(kept).not.toContain("OFFICE 102");
    expect(kept).toContain("OFFICE 101");
    // An amplifier that lists a zone with no speaker drawn, on a job that keeps a speaker: that zone is existing wiring.
    const feeder = { ...seed, id: "AMP-A", name: "AMP-A", blockId: amp.id, seriesId: amp.seriesId, typical: null, fields: { ...seed.fields, model: "NQ-A4060-G2", zone: "1 Offices, 2 Classrooms" }, placement: at } as typeof seed;
    const onWiring = { ...school, devices: [...school.devices, speaker("SPK-B", "102 Office", "existing"), feeder, { ...speaker("SPK-C", "Lobby"), placement: { ...at, sheetId: "elsewhere" } } as typeof seed] };
    expect(ampsOnExistingWiring(onWiring as never).map((device) => device.name)).toEqual(["AMP-A"]);
    expect(await roomsWithNoSpeaker(onWiring)).toEqual([]);
  }, 120_000);
});

describe("a building's page-all (item 5, bug 2)", () => {
  it("keeps the zones on existing wiring and counts only that building's speakers", async () => {
    await headEndInEach();
    const group = await ok("paging", "group", JOB, "--name", "All Call Middle School", "--zones", "all", "--building", MS);
    expect(group.groups).toEqual([{ name: "All Call Middle School", zones: ["1 Classrooms", "2 Offices", "3 Gym", "4 Exterior"], building: MS }]);
    const row = (await rows("zones")).find((one) => one.heading === "Zone groups")!;
    const cells = Object.values(row.cells);
    expect(cells).toContain("Zones 1 Classrooms, 2 Offices, 3 Gym, 4 Exterior");
    // Two horns in this building, not four across both.
    expect(cells).toContain("2");
    expect(cells.join(" ")).not.toContain("no speaker");
  });

  it("leaves a page-all with no --building as it was", async () => {
    await headEndInEach();
    const group = await ok("paging", "group", JOB, "--name", "Page All", "--zones", "4");
    expect(group.groups).toEqual([{ name: "Page All", zones: ["4"] }]);
  });
});

describe("a library Typical a batch copied in and no Device kept (item 5, bug 4)", () => {
  it("goes again, so a network repeater leaves no unused Z6 and the printed Z numbers do not skip", async () => {
    await add("MC", "B02", "1.5,1");
    await add("RPT", "B01", "1.5,1", "--model", "Sapling Network Repeater", "--cable", "A1");
    const codes = () => doc().typicals.filter((t) => t.family === "Z").map((t) => t.library?.id ?? t.id).sort();
    expect(codes()).toEqual(["lib-clock-z1", "lib-clock-z10"]);
    const block = doc().stencil.blocks.find((one) => one.name === "RPT")!;
    expect(block.defaultTypicalId).toBe("lib-clock-z6");
    await ok("typical", "renumber", JOB);
    expect(doc().typicals.filter((t) => t.family === "Z").map((t) => t.number).sort()).toEqual([1, 2]);
    // The next plain repeater copies Z6 in again.
    await add("RPT", "B02", "4,4");
    expect(codes()).toContain("lib-clock-z6");
  });
});
