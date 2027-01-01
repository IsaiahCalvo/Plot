import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { issueWarnings } from "../src/agent/issue-warnings.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import type { WallFieldHost } from "../src/document/wall-fields/closets.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { closetsOf, equipmentOf } from "../src/document/links/types.ts";
import { pathwayScene } from "../src/document/pathway-scene.ts";
import { allSheets } from "../src/document/sheet.ts";
import { actionsForEdits, gridViewOf } from "../src/sheet/schedule-grid-map.ts";
import { deviceField } from "../src/document/device.ts";
import { layersInView } from "../src/sheet/viewport-card.ts";
import { mainViewport } from "../src/document/viewports.ts";

/** UI audit 17: round 16's Left list and control sweep 3's three (docs/ui/audit-ui/ROUND-17.md). */

let root = "";
const LOT = "Lot";
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const lot = (): PlotDocument => parsePlot(readFileSync(path.join(root, LOT, `${LOT}.plt`), "utf8"));
const named = (doc: PlotDocument, name: string) => doc.devices.find((device) => device.name === name)!;

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-audit-17-"));
  await ok("job", "new", LOT, "--name", LOT, "--systems", "Video Surveillance");
  await ok("sheet", "plan", LOT, "B01", "--file", AERIAL);
  await ok("sheet", "scale", LOT, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
  await ok("closet", "add", LOT, "--floor", "1", "--room", "101");
  await ok("closet", "add", LOT, "--floor", "1", "--name", "ENC-1", "--room", "Pole P6", "--building", "Parking Lot", "--kind", "pole");
  for (const at of ["17.4,8.2", "19.4,8.2", "21.4,8.2"]) await ok("device", "add", LOT, "--block", "CD63", "--sheet", "B01", "--at", at, "--typical", "N12", "--closet", "ENC-1, Parking Lot");
  sample();
}, 240000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("UI audit 17: the pole's NetWay", { timeout: 120000 }, () => {
  it("lands a pole camera on the NetWay by itself, a four-port switch with its model", () => {
    const doc = lot();
    const [sw, ...more] = equipmentOf(doc).filter((item) => item.name.startsWith("SW-ENC-1"));
    expect(more).toEqual([]);
    expect(sw).toMatchObject({ kind: "switch", portCount: 4, maker: "Altronix", model: "NetWaySP4BTWPX" });
    const runs = cableRunsOf(doc as never);
    expect(["C-1-01", "C-1-02", "C-1-03"].map((tag) => runs.find((run) => run.device === tag)!.to)).toEqual(["SW-ENC-1 port 1", "SW-ENC-1 port 2", "SW-ENC-1 port 3"]);
    expect(issueWarnings(doc as never).join("\n")).not.toMatch(/Not landed/);
    const netway = wallFieldPlan(doc as unknown as WallFieldHost).gear.find((gear) => gear.closet.enclosure === "pole")!.wall.filter((item) => item.kind === "networkSwitch");
    expect(netway.map((item) => [item.tag, item.lands.map((land) => `${land.tag} ${land.at}`)])).toEqual([["SW-ENC-1", ["C-1-01 PoE 1", "C-1-02 PoE 2", "C-1-03 PoE 3"]]]);
  });

  it("takes a second NetWay for a fifth camera, and Section G draws it with that camera", async () => {
    for (const at of ["23.4,8.2", "25.4,8.2"]) await ok("device", "add", LOT, "--block", "CD63", "--sheet", "B01", "--at", at, "--typical", "N12", "--closet", "ENC-1, Parking Lot");
    const doc = lot();
    const switches = equipmentOf(doc).filter((item) => item.name.startsWith("SW-ENC-1")).map((item) => [item.name, item.portCount]);
    expect(switches).toEqual([["SW-ENC-1", 4], ["SW-ENC-1-2", 4]]);
    expect(cableRunsOf(doc as never).find((run) => run.device === "C-1-05")!.to).toBe("SW-ENC-1-2 port 1");
    const netway = wallFieldPlan(doc as unknown as WallFieldHost).gear.find((gear) => gear.closet.enclosure === "pole")!.wall.filter((item) => item.kind === "networkSwitch");
    expect(netway.map((item) => [item.tag, item.lands.length])).toEqual([["SW-ENC-1", 4], ["SW-ENC-1-2", 1]]);
  });

  it("lands a camera sent to the pole from another closet on the NetWay", async () => {
    await ok("device", "add", LOT, "--block", "CD63", "--sheet", "B01", "--at", "29.6,8.2", "--typical", "N12");
    await ok("closet", "land-all", LOT);
    expect(cableRunsOf(lot() as never).find((run) => run.device === "C-1-06")!.to).toBe("SW-MDF port 1");
    await ok("device", "set", LOT, "C-1-06", "--closet", "ENC-1, Parking Lot");
    expect(cableRunsOf(lot() as never).find((run) => run.device === "C-1-06")!.to).toBe("SW-ENC-1-2 port 2");
  });

  it("puts pole cameras on the pole's riser page, not the main building's", () => {
    const doc = sample();
    const pole = { id: "enc-1", name: "ENC-1", room: "Pole P1", buildingFloor: 1, building: "Parking Lot", kind: "pole" as const };
    const ids = ["C-1-21", "C-1-22"].map((tag) => named(doc, tag).id);
    const moved = { ...doc, closets: [...closetsOf(doc), pole], devices: doc.devices.map((device) => (ids.includes(device.id) ? { ...device, homeClosetId: "enc-1" } : device)) };
    const groups = buildRiserModel(moved as never).groups.filter((group) => group.deviceIds.some((id) => ids.includes(id)));
    expect(groups.map((group) => [group.building, group.closetId, group.deviceIds.length])).toEqual([["Parking Lot", "enc-1", 2]]);
  });
});

describe("UI audit 17: Issue, print and the desk", { timeout: 120000 }, () => {
  it("names the cables that print no length, with the closet to tag", () => {
    // The closet is on no plan at all: the cells read TBD, and one line for the job says why and what to do.
    const text = issueWarnings(lot() as never).find((line) => line.includes("TBD for length"))!;
    expect(text).toMatch(/^Cables C-01-01, C-01-02, C-01-03, C-01-04, C-01-05 and \d+ more on B01 print TBD for length on the Cable Schedule: ENC-1 \(Pole P6\) is on no plan yet\./);
    expect(text).toMatch(/draw a home run to it or place its tag on the plan that shows it, and the lengths fill in\.$/);
    expect(issueWarnings(lot() as never).join("\n")).not.toMatch(/print(s)? no length/);
    expect(issueWarnings(sample() as never).join("\n")).not.toMatch(/print(s)? no length/);
  });

  it("edges a home run white on a photo, and not on a drawn floor plan", () => {
    const sheets = allSheets(sample()).filter((sheet) => sheet.pathways?.some((p) => p.kind === "homeRun"));
    const photo = sheets.find((sheet) => sheet.viewport.underlay?.source.kind === "image")!;
    const drawn = sheets.find((sheet) => sheet.viewport.underlay?.source.kind === "pdf")!;
    expect(pathwayScene(photo).filter((d) => d.haloIn).length).toBeGreaterThan(0);
    expect(pathwayScene(drawn).every((d) => !d.haloIn)).toBe(true);
  });

  it("refuses a Termination Enclosure no panel has, and keeps a real one", () => {
    const doc = sample();
    const view = gridViewOf(doc, "access");
    const col = view.columns.find((item) => item.title === "Termination Enclosure")!;
    const at = view.cells.findIndex((cells, n) => view.targets?.has(view.ids[n]!) && cells.some((cell) => /^ACP-/.test(cell)));
    const row = view.ids[at]!;
    const real = view.panelTags![0]!;
    expect(() => actionsForEdits(view, [{ deviceId: row, key: col.key, value: `${real} 2` }])).toThrow(`No panel has the tag ${real} 2. Type a panel's tag, or clear the cell to use the nearest panel.`);
    expect(actionsForEdits(view, [{ deviceId: row, key: col.key, value: real.toLowerCase() }]).length).toBeGreaterThan(0);
  });

  it("clears a dangling panel name on open, so the door keeps its board", () => {
    const doc = sample();
    const door = doc.devices.find((device) => /^CR-/.test(device.name))!;
    const broken = { ...doc, devices: doc.devices.map((device) => (device.id === door.id ? { ...device, fields: { ...device.fields, panel: "ACP-1-01 2" } } : device)) };
    const opened = parsePlot(serializePlot(broken as PlotDocument));
    expect(deviceField(opened.devices.find((device) => device.id === door.id)!, "panel")).toBe("");
  });

  it("lists only the Layers with something in a view, the rest under Show all", () => {
    const doc = sample();
    const sheet = allSheets(doc).find((one) => one.kind === "plan" && doc.devices.some((d) => d.placement.kind === "placed" && d.placement.sheetId === one.id))!;
    const used = layersInView(doc as never, sheet, mainViewport(sheet));
    expect(used.size).toBeGreaterThan(0);
    expect(used.size).toBeLessThan((doc.layers ?? []).length);
  });
});
