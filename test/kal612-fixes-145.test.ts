// KAL-612 fixes 145: blind test set 9, replacement jobs, cameras and sites (job 04 Anchorage support sites; job 03
// item 3; job 01 item 11).
import { writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { printedScalesIn } from "../src/document/printed-scale.ts";
import { withoutStatusWord } from "../src/document/tables/excel.ts";
import { CAMERAS } from "../src/document/typical-gen/camera-catalog.ts";
import { lensForModel } from "../src/document/typical-gen/camera-lens.ts";
import { edcCameraColor } from "../src/sheet/figures-edc.ts";

type Cells = Record<string, string>;
type Group = { heading: string; rows: { devices?: string[]; cells: Cells }[] };
const groupsOf = (table: { groups: Group[] }) => table.groups;
const rowsOf = (table: { groups: Group[] }) => table.groups.flatMap((group) => group.rows.map((row) => row.cells));

const CAMERA = ["block", "add", JOB, "--name", "Axis P3247-LVE", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "N53"];

describe("item 3: a schedule import matches an existing Device by its bare tag (job 03 bug 5)", () => {
  const cli = useJob(async ({ ok }) => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
    await ok("device", "add", JOB, "--block", "BP", "--sheet", "B01", "--at", "2,2");
    await ok("device", "add", JOB, "--block", "DPC", "--sheet", "B01", "--at", "5,5");
    await ok("device", "status", JOB, "DPC-1-01", "existing");
  });

  it("takes the status word off a tag only at its end", () => {
    expect(withoutStatusWord("DPC-1-01 (Existing)")).toBe("DPC-1-01");
    expect(withoutStatusWord(" C-1-04 (Relocated from Room 104) ")).toBe("C-1-04");
    expect(withoutStatusWord("C-1-04 (Existing) spare")).toBe("C-1-04 (Existing) spare");
  });

  it("imports DPC-1-01 into the row Plot prints as DPC-1-01 (Existing)", async () => {
    const file = path.join(cli.root(), "points.csv");
    writeFileSync(file, "Point Name,Location\nDPC-1-01,Lobby 9\n");
    const result = await cli.ok("schedule", "import", JOB, "intrusion", "--file", file);
    expect(result.cells).toBe(1);
    const shown = rowsOf(await cli.ok("schedule", "show", JOB, "intrusion"));
    expect(shown.find((row) => row["Point Name"] === "DPC-1-01 (Existing)")?.Location).toBe("Lobby 9");
  });
});

describe("item 10: a view number before its scale note (job 04 FM-E001)", () => {
  it("reads FIRST FLOOR 1 1/16\"=1'-0\" as 1/16 in., and keeps 1 1/2\" = 1'-0\"", () => {
    expect(printedScalesIn("ZONE PLAN - FIRST FLOOR 1 1/16\"=1'-0\"")).toEqual([1 / 16 / 12]);
    expect(printedScalesIn("DETAIL 1 1/2\" = 1'-0\"")).toEqual([1.5 / 12]);
  });
});

describe("item 11: the Axis P3267-LVE on an outside wall (job 01)", () => {
  const cli = useJob();

  it("knows the camera from its datasheet and finds N47 for it", async () => {
    expect(CAMERAS["P3267-LVE"]).toMatchObject({ maker: "Axis", form: "dome", power: "PoE Class 3", exterior: true });
    expect(lensForModel("Axis P3267-LVE")).toMatchObject({ hfovDeg: [104, 40], hPixels: 2592 });
    const found = await cli.ok("block", "find", JOB, "P3267");
    expect(found.library.map((one: { code: string }) => one.code)).toContain("N47");
    await cli.ok("block", "add", JOB, "--name", "Axis P3267-LVE", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "N47");
    expect(JSON.stringify(await cli.ok("typical", "show", JOB, "N47"))).toContain("Axis, Fixed Camera, P3267-LVE");
  });

  it("gives it a cone color no other Axis camera has", () => {
    const axis = Object.values(CAMERAS).filter((camera) => camera.maker === "Axis" && camera.model !== "P3267-LVE" && ["dome", "miniDome"].includes(camera.form ?? ""));
    const mine = edcCameraColor("P3267-LVE", true);
    for (const camera of axis) expect(edcCameraColor(camera.model, camera.exterior === true)).not.toBe(mine);
  });
});

/** TR1 and TR2 on floor 1, two Axis cameras homed to TR1 and three to TR2. */
async function twoClosets({ ok }: { ok: (...argv: string[]) => Promise<any> }) {
  await ok("closet", "add", JOB, "--floor", "1", "--name", "TR1");
  await ok("closet", "add", JOB, "--floor", "1", "--name", "TR2");
  await ok(...CAMERA);
  for (const at of ["2,2", "3,3", "30,20", "31,20", "32,20"]) await ok("device", "add", JOB, "--block", "Axis P3247-LVE", "--sheet", "B01", "--at", at);
  await ok("device", "set", JOB, "C-1-01", "C-1-02", "--closet", "TR1");
  await ok("device", "set", JOB, "C-1-03", "C-1-04", "C-1-05", "--closet", "TR2");
}

type Box = { tag: string; kind: string; by: string; model: string };
const gearOf = async (ok: (...argv: string[]) => Promise<any>): Promise<Record<string, Box[]>> =>
  Object.fromEntries((await ok("gear", "list", JOB)).closets.map((closet: { closet: string; boxes: Box[] }) => [closet.closet, closet.boxes]));

describe("items 1, 2, 4, 5 and 9: alternates, closet gear and the head-end rooms (job 04)", () => {
  const cli = useJob(twoClosets);

  it("item 1: lists add-alternate cameras after the base bid on the Bill of Materials", async () => {
    await cli.ok("device", "set", JOB, "C-1-04", "C-1-05", "--alternate", "1");
    const bom = await cli.ok("schedule", "show", JOB, "bom");
    const headings = groupsOf(bom).map((group) => group.heading);
    expect(headings).toEqual(expect.arrayContaining(["Blocks", "Add Alternate 1 Blocks"]));
    expect(headings.indexOf("Add Alternate 1 Blocks")).toBeGreaterThan(headings.indexOf("Blocks"));
    const qty = (heading: string) => groupsOf(bom).find((group) => group.heading === heading)!.rows.find((row) => row.cells["Part Number"] === "P3247-LVE")?.cells.Qty;
    expect(qty("Blocks")).toBe("3");
    expect(qty("Add Alternate 1 Blocks")).toBe("2");
    expect(JSON.stringify(bom)).toContain("2 in add alternates");
    // 0 puts them back in the base bid.
    await cli.ok("device", "set", JOB, "C-1-04", "C-1-05", "--alternate", "0");
    expect(groupsOf(await cli.ok("schedule", "show", JOB, "bom")).map((group) => group.heading)).not.toContain("Add Alternate 1 Blocks");
  });

  it("item 2: puts old closet gear on the Demolition List, in every room closet or one", async () => {
    await cli.ok("demo", "add", JOB, "all", "--description", "Analog video recorder", "--model", "DVR-16");
    await cli.ok("demo", "add", JOB, "TR2", "--description", "Camera power supply", "--qty", "2");
    const items = (await cli.ok("demo", "list", JOB)).items;
    expect(items.map((item: { id: string; closet: string }) => `${item.id} ${item.closet}`)).toEqual(["dm1 TR1", "dm2 TR2", "dm3 TR2"]);
    const rows = rowsOf(await cli.ok("schedule", "show", JOB, "demo")).filter((row) => row.Block === "Closet Gear");
    expect(rows.map((row) => [row["Block Name"], row.Location, row["Block Description"]])).toEqual([
      ["--", "TR1", "Analog video recorder, DVR-16"],
      ["--", "TR2", "Analog video recorder, DVR-16"],
      ["(2)", "TR2", "Camera power supply"],
    ]);
    expect(rows[2]!.Work).toContain("Disconnect and remove them");
    expect((await cli.fails("demo", "remove", JOB, "dm9")).error).toContain("plot demo list gives the ids");
    await cli.ok("demo", "remove", JOB, "all");
    expect((await cli.ok("demo", "list", JOB)).items).toEqual([]);
  });

  it("item 4: keeps the recorder in the riser's main closet, not the one with the most cameras", async () => {
    const gear = await gearOf(cli.ok);
    expect(gear.TR1!.some((box) => box.kind === "nvr")).toBe(true);
    expect(gear.TR2!.some((box) => box.kind === "nvr")).toBe(false);
  });

  it("item 9: buys the patch panels in the owner's existing rack once you say they are yours", async () => {
    for (const closet of ["TR1", "TR2"]) await cli.ok("closet", "wall", JOB, closet, "--rack", "existing", "--network", "others");
    expect((await gearOf(cli.ok)).TR2!.find((box) => box.tag === "PP-1")?.by).toBe("others");
    await cli.ok("closet", "wall", JOB, "all", "--patch-panels", "edc");
    const gear = await gearOf(cli.ok);
    // gear list names the furnishing party "contractor", as Worcester TY-010 reads "BY SECURITY SYSTEM CONTRACTOR" (owner OK 2026-12-02).
    for (const closet of ["TR1", "TR2"]) expect(gear[closet]!.find((box) => box.tag === "PP-1")?.by).toBe("contractor");
  });

  it("item 5: changes one box in every closet with gear set all", async () => {
    for (const closet of ["TR1", "TR2"]) await cli.ok("closet", "wall", JOB, closet, "--rack", "existing", "--network", "others");
    await cli.ok("gear", "set", JOB, "all", "UPS-1", "--model", "SMT1500RM2U");
    const gear = await gearOf(cli.ok);
    for (const closet of ["TR1", "TR2"]) expect(gear[closet]!.find((box) => box.tag === "UPS-1")?.model).toBe("SMT1500RM2U");
    expect((await cli.fails("gear", "set", JOB, "all", "UPS-1", "--model", "SMT1500RM2U")).error).toContain("already reads that way in every closet");
    expect((await cli.fails("gear", "set", JOB, "all", "ZZ-9", "--model", "SMT1500RM2U")).error).toContain("No closet has a box");
  });
});

const cableTo = async (ok: (...argv: string[]) => Promise<any>): Promise<Record<string, string>> =>
  Object.fromEntries(rowsOf(await ok("schedule", "show", JOB, "cable")).map((row) => [row.From, row.To]));

describe("item 6: a camera landed on a far radio (job 04 bug 1)", () => {
  const cli = useJob(async ({ ok }) => {
    await ok("typical", "new", JOB, "--kind", "camera", "--from-library", "N1");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR1", "--room", "101");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR3", "--room", "103", "--backbone", "new");
    await ok("closet", "spot", JOB, "TR1", "--sheet", "B01", "--at", "3,3");
    await ok("closet", "spot", JOB, "TR3", "--sheet", "B01", "--at", "20,3");
  });

  it("item 6: a camera landed on the far radio leaves the closet's other cameras on the closet switch", async () => {
    for (const at of ["21,5", "22,5"]) await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", at, "--typical", "N1");
    for (const at of ["21,8", "30,15"]) await cli.ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", at);
    await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "30,16", "--typical", "N1");
    await cli.ok("device", "range", JOB, "PTP-1-01", "--aim", "PTP-1-02");
    await cli.ok("device", "set", JOB, "C-1-03", "--switch", "PTP-1-02");
    await cli.ok("closet", "wall", JOB, "TR3", "--network", "others", "--rack", "existing");
    await cli.ok("device", "set", JOB, "PTP-1-01", "PTP-1-02", "--closet", "TR3");
    const to = await cableTo(cli.ok);
    expect(to["C-1-03"]).toContain("PTP-1-02");
    for (const tag of ["C-1-01", "C-1-02", "PTP-1-01", "PTP-1-02"]) expect(to[tag], tag).not.toContain("PTP-1-02");
  });
});

describe("item 7: radios aimed across a site (job 04 bug 2)", () => {
  const radios = useJob(async ({ ok }) => {
    for (const [name, room, at] of [["TR1", "101", "3,3"], ["TR2", "102", "10,10"], ["TR3", "103", "10,3"]] as const) {
      await ok("closet", "add", JOB, "--floor", "1", "--name", name, "--room", room, ...(name === "TR1" ? [] : ["--backbone", "new"]));
      await ok("closet", "spot", JOB, name, "--sheet", "B01", "--at", at);
    }
  });

  it("item 7: the riser pairs each radio with the one it is aimed at, not the nearest", async () => {
    await radios.ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "12,6", "--closet", "TR3");
    await radios.ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "12,7", "--closet", "TR2");
    for (const at of ["30,2", "30,16"]) await radios.ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", at);
    await radios.ok("device", "range", JOB, "PTP-1-01", "--aim", "PTP-1-03");
    await radios.ok("device", "range", JOB, "PTP-1-02", "--aim", "PTP-1-04");
    const riser = JSON.stringify(await radios.ok("riser", "show", JOB));
    expect(riser).toContain("Wireless Link PTP-1-03 to PTP-1-01");
    expect(riser).toContain("Wireless Link PTP-1-04 to PTP-1-02");
    expect(riser).not.toMatch(/Wireless Link PTP-1-0[12] to PTP-1-0[12]/);
  });
});

describe("item 8: an outdoor enclosure on the owner's network (job 04 bug 3)", () => {
  const cli = useJob(async ({ ok }) => {
    await ok("typical", "new", JOB, "--kind", "camera", "--from-library", "N1");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR1", "--room", "101");
    await ok("closet", "spot", JOB, "TR1", "--sheet", "B01", "--at", "3,3");
    await ok("closet", "wall", JOB, "TR1", "--network", "others");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "GATE", "--kind", "outdoor", "--backbone", "none");
    await ok("closet", "spot", JOB, "GATE", "--sheet", "B01", "--at", "31,17");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "N1");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "32,18", "--typical", "N1", "--closet", "GATE");
  });

  it("prints the enclosure's own switch as the To end, and the building camera's switch by others", async () => {
    const to = await cableTo(cli.ok);
    expect(to["C-1-01"]).toBe("PoE Switch (By Others)");
    expect(to["C-1-02"]).toBe("SW-GATE");
  });
});

describe("item 10: sites and buildings (job 04 bugs 5 and 6)", () => {
  const cli = useJob(async ({ ok }) => {
    await ok("sheet", "building", JOB, "B01", "--building", "North");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Site", "--floor", "1");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "South", "--floor", "1");
    await ok("sheet", "building", JOB, "B04", "--building", "South");
  });

  it("names the Sheet with no building when its tag stops a renumber in another building", async () => {
    for (const at of ["2,2", "3,3"]) await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", at);
    await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B03", "--at", "5,5");
    for (const at of ["2,2", "3,3", "4,4"]) await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B04", "--at", at);
    const error = (await cli.fails("device", "renumber", JOB, "South/C-1-04", "South/C-1-05", "South/C-1-06")).error;
    expect(error).toContain("The C-1-03 on B03 has no building");
    expect(error).toContain("plot sheet building");
  });

  it("gives every Sheet of a building its own site at once", async () => {
    await cli.ok("sheet", "building", JOB, "B02", "--building", "North");
    await cli.ok("sheet", "own-site", JOB, "B01");
    const sheets = readPlot(path.join(cli.root(), FILE)).document.sections.flatMap((section) => section.sheets);
    const own = (id: string) => Boolean(sheets.find((sheet) => sheet.id === id)?.ownSite);
    expect([own("B1"), own("B2"), own("B4")]).toEqual([true, true, false]);
  });
});
