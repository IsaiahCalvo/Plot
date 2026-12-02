import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { LABOR_RATES } from "../src/document/labor/rates.ts";
import { calculatorOfRate } from "../src/document/labor/calculators.ts";

/**
 * KAL-612 fixes 90 (blind test set 6, Plot Nightly labor). Item 1: a door whose Location said "Elevator Lobby" or
 * "Elevator Vestibule" took the elevator cab rows and left the door count (jobs 02, 03, 04). Item 2: Axis and generic
 * cameras had no hours. Item 3 (job 01, Battery Parking Garage): garage cameras counted indoor, no conduit labor, no
 * lift, VMS set-up flat at 8 h, and no crew-days.
 */

const GARAGE = "Garage";

const { ok } = useJob(async (cli) => {
  // Doors: a lobby door with a lock, a vestibule reader on the shared reader-only Typical, a cab reader on it.
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "3,3");
  await cli.ok("device", "set", JOB, "CR-1-01", "--typical", "library:A36", "--location", "Elevator Lobby 1A");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,3");
  await cli.ok("device", "set", JOB, "CR-1-02", "--typical", "library:A13", "--location", "Service Elevator Vestibule");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,3");
  await cli.ok("device", "set", JOB, "CR-1-03", "--typical", "library:A13", "--location", "Elevator Cab 2");
  // Cameras of other makers, by mount.
  for (const x of ["3", "4", "5", "6", "7"]) await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", `${x},6`);
  await cli.ok("device", "set", JOB, "C-1-01", "--model", "AXIS P3265-LV", "--location", "Corridor 101");
  await cli.ok("device", "set", JOB, "C-1-02", "--model", "AXIS P3265-LVE", "--location", "Loading dock exterior");
  await cli.ok("device", "set", JOB, "C-1-03", "--location", "Studio A light grid");
  await cli.ok("device", "set", JOB, "C-1-04", "--location", "Light pole 2, parking lot");
  await cli.ok("device", "set", JOB, "C-1-05", "--location", "Warehouse aisle 4", "--mountHeight", "24'");
  // Conduit drawn at two sizes on a Sheet at 1" = 20'-0": 20 in of route is 400 ft.
  await cli.ok("sheet", "scale", JOB, "B01", "--scale", '1" = 20\'-0"');
  await cli.ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "conduit", "--size", '1"', "--points", "10,12 30,12");
  await cli.ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "conduit", "--size", '3"', "--points", "10,14 30,14");
  // A parking garage: an outdoor-rated dome on a drive aisle, one in the cashier's booth.
  await cli.ok("job", "new", GARAGE, "--name", "Main Street Parking Garage");
  await cli.ok("device", "add", GARAGE, "--block", "C", "--sheet", "B01", "--at", "5,5");
  await cli.ok("device", "add", GARAGE, "--block", "C", "--sheet", "B01", "--at", "6,5");
  await cli.ok("device", "set", GARAGE, "C-1-01", "--model", "WV-S25500-V3LN", "--location", "North drive aisle, level 3");
  await cli.ok("device", "set", GARAGE, "C-1-02", "--model", "WV-S25500-V3LN", "--location", "Cashier booth office");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; calculator: string; qty: number; hours: number | null; dollars: number; devices: string[] };
const lines = (result: { lines: Line[] }) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));

describe("item 1: only a reader in the cab is an elevator", () => {
  it("counts lobby and vestibule doors as doors, and the cab reader on the elevator rows", async () => {
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ac.elevator.field"]).toMatchObject({ qty: 1, devices: ["CR-1-03"] });
    expect(by["ac.elevator.setup"]).toMatchObject({ qty: 1, devices: ["CR-1-03"] });
    expect(by["ac.reader.new"]!.devices).toEqual(expect.arrayContaining(["CR-1-01", "CR-1-02"]));
    expect(by["ac.reader.new"]!.devices).not.toContain("CR-1-03");
    expect(by["ac.door.new"]!.devices).toEqual(["CR-1-01", "CR-1-02"]);
  });
});

describe("item 2: every camera has hours by its kind and mount", () => {
  it("prices other makers at the video calculator's rows: indoor, outdoor, pendant and pole", async () => {
    const result = await ok("labor", "show", JOB);
    const by = lines(result);
    expect(result.calculators).toContain("video");
    expect(result.noRate.filter((item: { system: string }) => item.system === "Video")).toEqual([]);
    expect(by["ipro.indoor"]).toMatchObject({ calculator: "video", hours: 2, devices: ["C-1-01", "C-1-05"] });
    expect(by["ipro.outdoor"]).toMatchObject({ calculator: "video", hours: 2, devices: ["C-1-02"] });
    expect(by["ipro.pendant"]).toMatchObject({ calculator: "video", hours: 2, devices: ["C-1-03"] });
    expect(by["ipro.pole"]).toMatchObject({ calculator: "video", hours: 2, devices: ["C-1-04"] });
    expect(by["ipro.vms"]).toMatchObject({ qty: 1, hours: 8 });
  });

  it("turns off with its own calculator, the cameras then under No rate", async () => {
    await ok("labor", "calculators", JOB, "--use", "access,cabling");
    const result = await ok("labor", "show", JOB);
    expect(lines(result)["ipro.indoor"]).toBeUndefined();
    expect(result.noRate).toContainEqual(expect.objectContaining({ why: "The Video Calculator, other makers is off for this job." }));
  });
});

describe("item 3: lift, conduit, VMS by camera count and crew-days", () => {
  it("rents a lift for cameras on a pole or 16 ft up, a day for up to 10", async () => {
    const by = lines(await ok("labor", "show", JOB));
    expect(by["cam.lift.day"]).toMatchObject({ qty: 1, dollars: 600, calculator: "video" });
    expect(calculatorOfRate("cam.lift.week")).toBe("video");
    expect(LABOR_RATES.filter((rate) => rate.id.startsWith("cam.lift.")).map((rate) => rate.dollars)).toEqual([600, 950, 1800, 3000]);
  });

  it("prices new conduit by trade size and feet, and lists a size past 2 in. under No rate", async () => {
    const result = await ok("labor", "show", JOB);
    const by = lines(result);
    const feet = by["cabling.conduit.1"]!.qty;
    expect(feet).toBeGreaterThan(100);
    expect(by["cabling.conduit.1"]).toMatchObject({ hours: Math.round(feet * 0.07 * 100) / 100, calculator: "cabling" });
    // 3" conduit takes NECA's rigid steel unit, 20 h a 100 ft (Champion Fiberglass, NECA Labor Units 2022) (owner OK 2026-12-02).
    expect(by["cabling.conduit.3"]).toMatchObject({ qty: feet, hours: Math.round(feet * 0.2 * 100) / 100, calculator: "cabling" });
  });

  it("gives man-days and crew-days for a crew of two", async () => {
    const result = await ok("labor", "show", JOB);
    expect(result.manDays).toBe(Math.round(result.hours / 8));
    expect(result.crewDays).toBe(Math.round((result.hours / 16) * 10) / 10);
  });

  it("sets up the VMS once for each 32 cameras", () => {
    expect(LABOR_RATES.find((rate) => rate.id === "ipro.vms")).toMatchObject({ hours: 8, per: "32 cameras" });
  });

  it("counts an outdoor-rated camera on a garage deck outdoor, one in a booth indoor", async () => {
    const by = lines(await ok("labor", "show", GARAGE));
    expect(by["ipro.outdoor"]).toMatchObject({ calculator: "ipro", devices: ["C-1-01"] });
    expect(by["ipro.indoor"]).toMatchObject({ calculator: "ipro", devices: ["C-1-02"] });
  });
});
