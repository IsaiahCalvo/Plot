// Look pass 4 (Nov 10): many like panels at one closet printed as a solid strip with no tag (Cape May
// PD's 23 ACPs). They draw as one symbol, as Schneider's SE-011 does, with their run of tags under it.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { headEndStacks, stackLabel } from "../src/document/head-end-stack.ts";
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

  it("draws the gateway as heavy arcs in a white ring, so it reads at print size", () => {
    const art = lineArt("gateway", false)!;
    expect(art).toContain("#ffffff");
    expect(art).not.toContain("#bfbfbf");
  });
});
