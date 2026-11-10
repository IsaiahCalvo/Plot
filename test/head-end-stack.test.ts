// Look pass 4 (Nov 10): many like panels at one closet printed as a solid strip with no tag (Cape May
// PD's 23 ACPs). They draw as one symbol, as Schneider's SE-011 does, with their run of tags under it.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { abbreviationsInSet } from "../src/document/abbreviations.ts";
import { legendSymbolRows } from "../src/document/front-data.ts";
import { applyAction } from "../src/document/index.ts";
import { headEndStacks, stackLabel } from "../src/document/head-end-stack.ts";
import { taggedDevices } from "../src/document/print-devices.ts";
import { allSheets } from "../src/document/sheet.ts";
import { ASSUMED_CAMERA, cameraOptics, deviceViewCone } from "../src/document/view-cone-resolve.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { renderDeviceLayerHtml } from "../src/sheet/device-layer.ts";
import { lineArt } from "../src/sheet/figures-line.ts";

let root = "";
const JOB = "Stacks";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Placed = Parameters<typeof headEndStacks>[1][number];
const placedOn = (doc: PlotDocument): Placed[] => doc.devices.filter((device): device is Placed => device.placement.kind === "placed");

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-stack-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
  // Five panels side by side at one closet, one far off, and two cameras side by side.
  await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "10,8", "--at", "10.3,8", "--at", "10.6,8", "--at", "10.9,8", "--at", "11.2,8", "--at", "20,14");
  await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "14,8", "--at", "14.3,8", "--at", "14.6,8");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("many panels at one closet", { timeout: 120000 }, () => {
  it("names a run of tags by its ends, and a broken run by its first and a count", () => {
    expect(stackLabel(["ACP-1-02", "ACP-1-01", "ACP-1-03"])).toBe("ACP-1-01 to ACP-1-03");
    expect(stackLabel(["ACP-1-09", "ACP-1-10", "ACP-1-11"])).toBe("ACP-1-09 to ACP-1-11");
    expect(stackLabel(["ACP-1-01", "ACP-1-02", "ACP-1-07"])).toBe("ACP-1-01 and 2 more");
  });

  it("folds touching, untagged panels into one stack and leaves the far panel and the cameras alone", () => {
    const doc = docOf();
    const stacks = headEndStacks(doc, placedOn(doc));
    expect(stacks).toHaveLength(1);
    const stack = stacks[0]!;
    expect(stack.rest).toHaveLength(4);
    expect(stack.label).toBe("ACP-1-01 to ACP-1-05");
    // The one that draws sits in the middle of the row.
    expect(stack.lead.placement.xIn).toBeCloseTo(10.6, 6);
  });

  it("prints one ACP box with the run under it", async () => {
    const out = path.join(root, "b01.pdf");
    await ok("page", "render", JOB, "B01", "--pdf", out, "--png", path.join(root, "b01.png"), "--dpi", "40");
    const pdf = readFileSync(out, "latin1");
    expect(pdf).toContain("ACP-1-01 to ACP-1-05");
  });

  it("draws one mark on the desk, and opens the stack while one of its panels is picked", () => {
    const doc = docOf();
    const sheetId = placedOn(doc)[0]!.placement.sheetId;
    const panels = placedOn(doc).filter((device) => device.name.startsWith("ACP"));
    const count = (html: string): number => panels.filter((device) => html.includes(`data-device-id="${device.id}"`)).length;
    const closed = renderDeviceLayerHtml({ document: doc, sheetId, selectedDeviceId: null, pxPerIn: 96 });
    expect(count(closed)).toBe(2);
    expect(closed).toContain("ACP-1-01 to ACP-1-05");
    const open = renderDeviceLayerHtml({ document: doc, sheetId, selectedDeviceId: panels[0]!.id, pxPerIn: 96 });
    expect(count(open)).toBe(6);
    expect(open).not.toContain("device-stack-label");
  });

  it("stacks hand-tagged gear too, and prints the run in place of a bubble each (Kent Place's amplifiers)", async () => {
    const before = taggedDevices(docOf(), placedOn(docOf())).filter((device) => device.name.startsWith("ACP")).map((device) => device.name);
    // The far panel alone may carry a tag; the five at the closet never do.
    expect(before.every((name) => name === "ACP-1-06")).toBe(true);
    await ok("device", "tag", JOB, "ACP-1-01", "ACP-1-02", "ACP-1-03", "--at", "0,-0.8");
    const doc = docOf();
    expect(headEndStacks(doc, placedOn(doc))[0]!.label).toBe("ACP-1-01 to ACP-1-05");
    const tagged = taggedDevices(doc, placedOn(doc)).map((device) => device.name);
    expect(tagged.filter((name) => /^ACP-1-0[1-5]$/.test(name))).toEqual([]);
  });

  it("gives an aimed camera with no model a cone, and leaves the schedules alone", async () => {
    await ok("block", "add", JOB, "--name", "XC", "--figure", "camera", "--category", "Cameras");
    await ok("device", "add", JOB, "--block", "XC", "--sheet", "B01", "--at", "22,6");
    const name = docOf().devices.at(-1)!.name;
    const cones = (doc: PlotDocument): number => {
      const sheet = allSheets(doc).find((item) => item.kind === "plan")!;
      return doc.devices.filter((device) => device.name === name && deviceViewCone(doc, sheet, device)).length;
    };
    const old = docOf();
    expect(cameraOptics(old, old.devices.at(-1)!).kind).toBe("none");
    expect(cones(old)).toBe(0);
    const view = await ok("device", "view", JOB, name, "--heading", "210", "--reach", "10");
    expect(view.camera).toBe(ASSUMED_CAMERA);
    expect(view.angleDeg).toBe(90);
    const doc = docOf();
    expect(cones(doc)).toBe(1);
    expect(cameraOptics(doc, doc.devices.at(-1)!).kind).toBe("none");
  });

  it("keeps AC/DC, storage sizes and Verkada's CR cameras out of the Abbreviations", () => {
    const codes = (text: string): string[] => abbreviationsInSet({ abbreviations: [], abbreviationsHidden: [] } as never, [text], [text]).map((item) => item.code);
    expect(codes("AC/DC 7-Pin Power Tap, 512 GB, Battery for CR Camera, Verkada CR63-E")).toEqual([]);
    expect(codes("CR-1-01 and DC-1-01 at the door; GB-1-02 at the window")).toEqual(["CR", "DC", "GB"]);
  });

  it("counts schedule Devices in the Legend while nothing is on a plan, and folds an empty same-named row in", async () => {
    const NAME = "NoPlan";
    await ok("job", "new", NAME, "--name", NAME);
    await ok("device", "add", NAME, "--block", "C");
    const file = path.join(root, NAME, `${NAME}.plt`);
    let doc = parsePlot(readFileSync(file, "utf8"));
    const rows = legendSymbolRows(doc).rows.filter((row) => /camera/i.test(row.name));
    expect(rows.map((row) => row.placed)).toEqual([1]);
    // A second camera Block shown by hand, with no Device, says the same words: still one row, with the count.
    const other = doc.stencil.blocks.find((block) => block.figure === "camera" && block.id !== doc.devices[0]!.blockId)!;
    doc = applyAction({ document: doc, action: { type: "editFront", edit: { field: "legendRow", blockId: other.id, shown: true } } });
    doc = applyAction({ document: doc, action: { type: "editFront", edit: { field: "legendWords", blockId: other.id, words: rows[0]!.name } } });
    const merged = legendSymbolRows(doc).rows.filter((row) => row.name === rows[0]!.name);
    expect(merged.map((row) => row.placed)).toEqual([1]);
  });

  it("draws the gateway as heavy arcs in a white ring, so it reads at print size", () => {
    const art = lineArt("gateway", false)!;
    expect(art).toContain("#ffffff");
    expect(art).not.toContain("#bfbfbf");
  });
});
