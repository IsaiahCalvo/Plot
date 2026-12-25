import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { LABOR_RATES } from "../src/document/labor/rates.ts";
import { VOLUME_LEG_PATHWAY } from "../src/document/set-schedules/cable.ts";
import { AXIS_CONSOLE_V49, AXIS_DISPLAY_V42 } from "../src/document/typical-gen/presets/av-axis.ts";
import { isVolumeLeg, volumeLegFeet } from "../src/document/volume-leg.ts";

/**
 * KAL-612 fix 180 (blind test set 11 job 02, Worcester's four schools, round 2). An AXIS C1710 display speaker with its
 * C8310 volume controller wired from the speaker (V42): the controller's lead was measured and bought as a home run
 * (B1), the speaker was priced as a LENS volume control with no run (B2), Issue asked an amplifier for a PoE zone (B4),
 * the outside horn hint missed the exterior strobe speakers (B5), the BOM bought no jack, plate or box at a paging device
 * (G2), and the console had no Axis Typical (G1).
 */

const AXIS = "Axis";
const INSIDE = "Inside";

const { ok } = useJob(async (c) => {
  await c.ok("job", "new", AXIS, "--name", "Axis Middle School");
  await c.ok("sheet", "building", AXIS, "B01", "--building", "Main Building");
  await c.ok("closet", "add", AXIS, "--floor", "1", "--name", "MDF");
  await c.ok("job", "furnish", AXIS, "owner");
  for (const [name, figure, typical] of [["DS", "speaker", "V42"], ["SPS", "strobe", "V44"], ["SPX", "strobe", "V44"], ["PC", "speaker", "V49"]]) await c.ok("block", "add", AXIS, "--name", name!, "--figure", figure!, "--prefix", name!, "--category", "Paging", "--typical", typical!);
  for (const at of ["3,3", "5,3"]) await c.ok("device", "add", AXIS, "--block", "DS", "--sheet", "B01", "--at", at, "--zone", "1", "--location", "Classroom 101");
  await c.ok("device", "add", AXIS, "--block", "SPS", "--sheet", "B01", "--at", "7,3", "--zone", "1", "--location", "Corridor 100");
  await c.ok("device", "add", AXIS, "--block", "SPX", "--sheet", "B01", "--at", "9,1", "--zone", "2", "--location", "Exterior, north of Room 101");
  await c.ok("device", "add", AXIS, "--block", "PC", "--sheet", "B01", "--at", "4,6", "--location", "Main Office");
  // The same speakers with nothing outside.
  await c.ok("job", "new", INSIDE, "--name", "Inside Middle School");
  await c.ok("sheet", "building", INSIDE, "B01", "--building", "Main Building");
  await c.ok("closet", "add", INSIDE, "--floor", "1", "--name", "MDF");
  await c.ok("block", "add", INSIDE, "--name", "SPS", "--figure", "strobe", "--prefix", "SPS", "--category", "Paging", "--typical", "V44");
  for (const at of ["3,3", "5,3", "7,3", "9,3"]) await c.ok("device", "add", INSIDE, "--block", "SPS", "--sheet", "B01", "--at", at, "--zone", "1", "--location", "Corridor 100");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Rows = { groups: { heading: string; rows: { cells: Record<string, string> }[] }[] };
const rowsOf = async (job: string, schedule: string) => ((await ok("schedule", "show", job, schedule)) as Rows).groups.flatMap((group) => group.rows.map((row) => row.cells));
type Line = { rate: string; qty: number; hours: number | null; devices: string[] };
type Labor = { calculators: string[]; lines: Line[]; noRate: { item: string }[]; notes: string[] };

describe("fix 180: Axis network audio", { timeout: 300_000 }, () => {
  it("runs the volume controller's lead from its speaker, down the wall, on its own cable code (B1)", async () => {
    const leg = AXIS_DISPLAY_V42.cables.find((cable) => cable.code === "U8")!;
    expect(leg.home).toBeUndefined();
    const cables = await rowsOf(AXIS, "cable");
    const legs = cables.filter((row) => row["Cable"] === "U8");
    expect(legs).toHaveLength(2);
    for (const row of legs) {
      expect(row["Pathway"]).toBe(VOLUME_LEG_PATHWAY);
      // 96 in to 48 in AFF, plus a foot at each box.
      expect(row["Length"]).toBe("6 ft");
      expect(row["To"]).toMatch(/^DS-1-0\d Volume Controller$/);
      expect(row["Termination Location"]).not.toMatch(/MDF/);
      expect(row["Cable Type"]).toMatch(/^Volume Controller Lead/);
    }
    expect(cables.some((row) => row["Cable"] === "U2")).toBe(false);
    const bom = await rowsOf(AXIS, "bom");
    const lead = bom.find((row) => Object.values(row).includes("U8"));
    expect(JSON.stringify(lead)).toMatch(/Volume Controller Lead/);
    expect(JSON.stringify(lead)).not.toMatch(/box/i);
    expect(JSON.stringify(bom)).not.toMatch(/Call Switch CAN Bus/);
    expect(JSON.stringify(await ok("riser", "show", AXIS))).not.toMatch(/U8|U2/);
  });

  it("prices each display speaker as a network speaker install with its run, and the controller as its own small line (B2)", async () => {
    const labor: Labor = await ok("labor", "show", AXIS);
    const by = Object.fromEntries(labor.lines.map((line) => [line.rate, line]));
    expect(by["lens.volume"]).toBeUndefined();
    expect(by["nq.device.install"]!.devices.filter((tag) => /^DS-/.test(tag))).toHaveLength(2);
    // One CAT 6 a device: two display speakers, two strobe speakers and the console.
    expect(by["nq.run"]!.qty).toBe(5);
    // The volume line sits with the other paging rows, so turning off the access calculator never drops it.
    expect(by["nq.volume"]).toMatchObject({ qty: 2, hours: 0.5, calculator: "nyquist" });
    expect(labor.calculators).not.toContain("access");
    expect(labor.notes.join(" ")).not.toMatch(/speaker wire run/);
    expect(labor.noRate.map((row) => row.item)).toEqual([]);
    expect(LABOR_RATES.find((rate) => rate.id === "nq.volume")).toMatchObject({ crew: "nq-cable", per: "volume controller" });
  });

  it("asks no amplifier for a zone of PoE speakers (B4)", async () => {
    expect(JSON.stringify(await ok("job", "check", AXIS))).not.toMatch(/from an amplifier/);
  });

  it("counts a speaker hung outside as paging the outside (B5)", async () => {
    expect(JSON.stringify((await ok("job", "check", AXIS)).checks?.exteriorHorns ?? null)).not.toMatch(/no horn outside/);
    expect(JSON.stringify((await ok("job", "check", INSIDE)).checks?.exteriorHorns)).toMatch(/Main Building has paging inside but no horn outside/);
  });

  it("buys a jack and plate at each network paging device, and the boxes on an install-only job (G2)", async () => {
    const bom = await rowsOf(AXIS, "bom");
    const qty = (pattern: RegExp) => bom.filter((row) => pattern.test(JSON.stringify(row))).map((row) => row["Qty"]);
    expect(qty(/61110-RW6/)).toEqual(["5"]);
    // None outside: the exterior strobe's cable ends in its weatherproof box.
    expect(qty(/41080-1WP/)).toEqual(["4"]);
    expect(qty(/4 in\. square box, 2-1\/8 in\. deep, with single gang mud ring/)).toEqual(["3"]);
    expect(qty(/Weatherproof box, IP66/)).toEqual(["1"]);
    // Two volume controllers (2-1/2 in. deep, V42), and the console's outlet under the desk.
    expect(qty(/Single gang box, 2-1\/2 in/)).toEqual(["2"]);
    expect(qty(/Single gang box, 2-1\/8 in/)).toEqual(["1"]);
  });

  it("has an Axis console Typical that block find names (G1)", async () => {
    expect(AXIS_CONSOLE_V49.parts.find((part) => part.id === "CON")).toMatchObject({ productId: "Axis C6110", poe: { class: 3, watts: 12.95 } });
    expect(JSON.stringify(await ok("block", "find", AXIS, "C6110"))).toMatch(/V49/);
  });

  it("reads the lead from the Typical alone", () => {
    const leg = AXIS_DISPLAY_V42.cables.find((cable) => cable.code === "U8")!;
    const typical = { wiring: AXIS_DISPLAY_V42 } as never;
    expect(isVolumeLeg(typical, leg)).toBe(true);
    expect(volumeLegFeet(typical, leg)).toBe(6);
    expect(isVolumeLeg(typical, AXIS_DISPLAY_V42.cables.find((cable) => cable.code === "A1")!)).toBe(false);
  });
});
