import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { LABOR_RATES } from "../src/document/labor/rates.ts";

/**
 * KAL-612 fix 176 (blind test set 11, structured cabling). Job 01: the cabling calculator gave 0 h for 99 jacks. Job 03:
 * 66 data outlets and 15 WAPs under No rate, J-hooks and tray never on the BOM or labor, no ground bar, ladder rack or
 * sleeve in the gear catalog, "the owner's existing PoE switch" in a new building, and AMP-1-01 tags for amplifiers
 * added to a floor 2 MDF. Job 02: owner-programmed Nyquist devices priced at the set-up rate, and a line's words kept
 * "1 hour set-up and 1 hour install" after its hours changed. Job 04: exterior cameras counted indoor for "gym".
 */

const CABLING = "Cabling";
const STATION = "Station";
const PAGING = "Paging";
const CAMS = "Cams";

const { ok, fails } = useJob(async (c) => {
  // Three wall outlets (1, 2 and 4 jacks) and two WAPs, J-hooks and tray on a scaled plan.
  await c.ok("job", "new", CABLING, "--name", "Cabling School");
  await c.ok("sheet", "scale", CABLING, "B01", "--scale", `1" = 20'-0"`);
  await c.ok("closet", "add", CABLING, "--floor", "1", "--name", "MDF");
  for (const [typical, at] of [["library:J2", "3,3"], ["library:J1", "5,3"], ["library:J4", "7,3"]] as const) await c.ok("device", "add", CABLING, "--block", "Data outlet", "--sheet", "B01", "--typical", typical, "--at", at);
  for (const at of ["3,6", "5,6"]) await c.ok("device", "add", CABLING, "--block", "WAP", "--sheet", "B01", "--typical", "library:W1", "--at", at);
  await c.ok("pathway", "add", CABLING, "--sheet", "B01", "--kind", "jHooks", "--points", "2,2 12,2", "--spacing", "5");
  await c.ok("pathway", "add", CABLING, "--sheet", "B01", "--kind", "tray", "--points", "2,8 7,8", "--size", "12x4");
  await c.ok("pathway", "add", CABLING, "--sheet", "B01", "--kind", "jHooks", "--points", "2,9 6,9", "--by", "others");
  // A new building's MDF on floor 2: a 42U rack you buy, the owner's network.
  await c.ok("job", "new", STATION, "--name", "New Station");
  await c.ok("sheet", "add", STATION, "--section", "B", "--floor", "2");
  await c.ok("closet", "add", STATION, "--floor", "2", "--name", "MDF");
  await c.ok("device", "add", STATION, "--block", "WAP", "--sheet", "B02", "--typical", "library:W1", "--at", "4,4");
  await c.ok("closet", "wall", STATION, "MDF", "--network", "others", "--rack", "42");
  await c.ok("gear", "set", STATION, "MDF", "RACK-2-01", "--by", "contractor");
  // Nyquist devices on an install-only job.
  await c.ok("job", "new", PAGING, "--name", "Paging School");
  await c.ok("closet", "add", PAGING, "--floor", "1", "--name", "MDF");
  for (const at of ["3,3", "5,3"]) await c.ok("device", "add", PAGING, "--block", "SPK", "--model", "NQ-S1810CT-G2", "--zone", "Rooms", "--sheet", "B01", "--at", at, "--location", "Classroom 101");
  // Cameras on an exterior Typical, one in a gym nook.
  await c.ok("job", "new", CAMS, "--name", "Camera School");
  await c.ok("closet", "add", CAMS, "--floor", "1", "--name", "MDF");
  await c.ok("device", "add", CAMS, "--block", "C", "--sheet", "B01", "--typical", "library:P4", "--at", "3,3", "--location", "A Wing north corner, playground and gym nook");
  await c.ok("device", "add", CAMS, "--block", "C", "--sheet", "B01", "--typical", "library:P4", "--at", "5,3", "--location", "Gym 120, inside by the bleachers");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; qty: number; hours: number | null; dollars: number; dollarsPerHour: number | null; devices: string[]; task: string };
type Result = { lines: Line[]; noRate: { item: string; qty: number; devices: string[]; why: string }[]; notes: string[] };
const lines = (result: Result) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));
type Bom = { groups: { heading: string; rows: { cells: Record<string, string> }[] }[] };
const bomRows = async (job: string) => ((await ok("schedule", "show", job, "bom")) as Bom).groups.flatMap((group) => group.rows.map((row) => row.cells));
const routeFeet = async (job: string) => (await ok("pathway", "list", job)) as { pathway: string; kind: string; lengthFt: number; spacingFt?: number }[];

describe("fix 176: structured cabling", { timeout: 300_000 }, () => {
  it("prices each wallplate by its cables, the APs, testing and tray, from the Copper Calculator", async () => {
    const result: Result = await ok("labor", "show", CABLING);
    const by = lines(result);
    expect(by["cabling.copper.setup"]).toMatchObject({ qty: 1, hours: 4 });
    expect(by["cabling.drop.1"]).toMatchObject({ qty: 3 }); // J2 and the two WAPs
    expect(by["cabling.drop.2"]).toMatchObject({ qty: 1 });
    expect(by["cabling.drop.4"]).toMatchObject({ qty: 1 });
    expect(by["cabling.wap"]).toMatchObject({ qty: 2 });
    // 9 jacks at 7.5 an hour, rounded up.
    expect(by["cabling.test"]).toMatchObject({ qty: 2, hours: 2 });
    const tray = (await routeFeet(CABLING)).find((route) => route.kind === "tray")!;
    expect(by["cabling.tray"]!.qty).toBe(Math.ceil(tray.lengthFt));
    expect(result.noRate.map((row) => row.item)).not.toContain("Data outlet");
    expect(result.noRate.map((row) => row.item)).not.toContain("WAP");
    // The copper total ends on a whole hour (C23).
    const copper = result.lines.filter((line) => line.rate.startsWith("cabling.") && line.rate !== "cabling.conduit.075").reduce((sum, line) => sum + (line.hours ?? 0), 0);
    expect(Math.abs(copper - Math.round(copper))).toBeLessThan(0.02);
    expect(LABOR_RATES.find((rate) => rate.id === "cabling.drop.4")).toMatchObject({ crew: "cabling", per: "wallplate" });
  });

  it("buys J-hooks and tray for your own routes, and a jack and surface box at each AP", async () => {
    const rows = await bomRows(CABLING);
    const routes = await routeFeet(CABLING);
    const ours = routes.find((route) => route.pathway === "B01/1")!;
    const tray = routes.find((route) => route.kind === "tray")!;
    // A hook every 5 ft and one at the start; the route by others (B01/3) buys none.
    expect(rows.find((row) => row.Item === "J-hook")).toMatchObject({ Description: "J-hook, 2 in., with fastener", Qty: String(Math.ceil(ours.lengthFt / 5) + 1) });
    expect(rows.find((row) => row.Item === "Cable tray")).toMatchObject({ Description: "Wire basket cable tray, 12 x 4 in., 10 ft section", Qty: String(Math.ceil(Math.ceil(tray.lengthFt) / 10)) });
    expect(rows.find((row) => row["Part Number"] === "41089-1WP")).toMatchObject({ Qty: "2" });
    const jacks = rows.find((row) => row["Part Number"] === "61110-RW6")!;
    expect(jacks.Item).toContain("W1");
    expect(Number(jacks.Qty)).toBe(1 + 2 + 4 + 2);
  });

  it("offers a ground bar, ladder rack and sleeves for a closet, and prices the ladder rack", async () => {
    for (const box of ["TMGB", "LADDER18", "SLEEVE", "SLEEVE"]) await ok("gear", "add", CABLING, "MDF", box);
    const rows = await bomRows(CABLING);
    expect(rows.find((row) => row["Part Number"] === "GBI14412TMGB")).toMatchObject({ Item: "TMGB-1", System: "Network" });
    expect(rows.find((row) => row["Part Number"] === "10250-718")).toMatchObject({ Item: "LR-1" });
    expect(rows.find((row) => row["Part Number"] === "EZDP44S2")).toMatchObject({ Item: "Sleeve", Qty: "2" });
    const result: Result = await ok("labor", "show", CABLING);
    expect(lines(result)["cabling.ladder"]).toMatchObject({ qty: 1, hours: 0.6 });
    expect(result.noRate.find((row) => row.item === "Main Ground Bar")?.why).toBe("No EDC calculator gives hours for this.");
  });

  it("calls the owner's switch new in a new building with a rack you buy", async () => {
    const rows = await bomRows(STATION);
    expect(rows.find((row) => /owner's .*PoE switch/.test(row.Description ?? ""))?.Description).toBe("Network Switch, the owner's PoE switch (by others)");
  });

  it("tags a Device added with no Sheet on its closet's floor", async () => {
    await ok("device", "add", STATION, "--block", "AMP", "--closet", "MDF");
    const devices = (await ok("device", "list", STATION)) as { device: string }[];
    expect(devices.map((one) => one.device)).toContain("AMP-2-01");
  });

  it("keeps a by-others switch by others when you type its model", async () => {
    const gear = (await ok("gear", "list", STATION, "MDF")) as { closets: { boxes: { tag: string; by: string }[] }[] };
    const sw = gear.closets[0]!.boxes.find((box) => box.tag.startsWith("SW"))!;
    expect(sw.by).toMatch(/others/i);
    await ok("gear", "set", STATION, "MDF", sw.tag, "--model", "SW48BT");
    const after = (await ok("gear", "list", STATION, "MDF")) as { closets: { boxes: { tag: string; by: string }[] }[] };
    expect(after.closets[0]!.boxes.find((box) => box.tag === sw.tag)!.by).toMatch(/others/i);
  });

  it("prices an owner-furnished Nyquist device as install only, and a line's words follow its hours", async () => {
    const before = lines(await ok("labor", "show", PAGING));
    expect(before["nq.device"]!.task).toBe("Nyquist device, 1 hour set-up and 1 hour install");
    await ok("labor", "set", PAGING, "--rate", "nq.device", "--hours", "1");
    expect(lines(await ok("labor", "show", PAGING))["nq.device"]!.task).toBe("Nyquist device, set-up and install, 1 hour");
    await ok("job", "furnish", PAGING, "owner");
    const by = lines(await ok("labor", "show", PAGING));
    expect(by["nq.device"]?.devices ?? []).not.toContain("SPK-1-01");
    expect(by["nq.device.install"]).toMatchObject({ qty: 2, hours: 2, dollarsPerHour: 160, devices: ["SPK-1-01", "SPK-1-02"] });
  });

  it("counts a camera on an exterior Typical outdoor unless its Location says inside", async () => {
    const by = lines(await ok("labor", "show", CAMS));
    const outdoor = Object.values(by).find((line) => /\.outdoor$/.test(line.rate))!;
    const indoor = Object.values(by).find((line) => /\.indoor$/.test(line.rate))!;
    expect(outdoor.devices).toEqual(["C-1-01"]);
    expect(indoor.devices).toEqual(["C-1-02"]);
  });

  it("rents the lift you pick in place of Plot's count", async () => {
    await ok("labor", "set", CAMS, "--lift", "week");
    const result: Result = await ok("labor", "show", CAMS);
    expect(lines(result)["cam.lift.week"]).toMatchObject({ qty: 1, dollars: 950 });
    await fails("labor", "set", CAMS, "--lift", "fortnight");
    await ok("labor", "set", CAMS, "--lift", "none");
    expect(Object.keys(lines(await ok("labor", "show", CAMS))).some((rate) => rate.startsWith("cam.lift"))).toBe(false);
  });
});
