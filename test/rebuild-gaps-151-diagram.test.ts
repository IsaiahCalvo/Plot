import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { buildDiagramModel, type DiagramHost, type DiagramNode } from "../src/document/system-page/diagram-model.ts";
import { diagramItems } from "../src/document/system-page/diagram-layout.ts";
import type { PlotDocument } from "../src/document/model.ts";

/**
 * Hub job 151 (Perth Amboy Housing): the System Diagram draws a camera that reaches its closet over a point-to-point
 * radio link the way the riser does (test/rebuild-gaps-151-riser.test.ts): across the link, never on its own cable
 * to the LAN. The radio at the DVR's building hangs on the bar; the far radio hangs from it by a dotted radio link;
 * a camera landed on the far radio (`--switch PTP-1-02`) hangs from that radio on its own cable.
 */

const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");
const { ok, root } = useJob(async (cli) => {
  await cli.ok("sheet", "plan", JOB, "B01", "--file", PLAN, "--printed", `1" = 20'-0"`, "--scale", `1" = 60'-0"`);
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "DVR-1");
  await cli.ok("closet", "spot", JOB, "DVR-1", "--sheet", "B01", "--at", "3,3");
  // A radio at the DVR's building and its mate at the far building, a camera out there and one at the DVR's building.
  await cli.ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "4,3", "--at", "25,18");
  await cli.ok("device", "add", JOB, "--block", "Verkada CD43", "--sheet", "B01", "--at", "27,19");
  await cli.ok("device", "add", JOB, "--block", "Verkada CD43", "--sheet", "B01", "--at", "5,4");
});

const doc = (): PlotDocument => readPlot(path.join(root(), FILE)).document as PlotDocument;
const idOf = (name: string) => doc().devices.find((device) => device.name === name)!.id;
const flat = (nodes: readonly DiagramNode[]): DiagramNode[] => nodes.flatMap((node) => [node, ...flat(node.children)]);
const holding = (nodes: readonly DiagramNode[], name: string): DiagramNode => flat(nodes).find((node) => node.deviceIds.includes(idOf(name)))!;

describe("the System Diagram draws a camera on a radio across the link (hub job 151)", () => {
  it("hangs the far radio from the near one by a radio link, both named as radios", () => {
    const model = buildDiagramModel(doc() as unknown as DiagramHost);
    const near = holding(model.below, "PTP-1-01");
    const far = holding(model.below, "PTP-1-02");
    expect(model.below).toContain(near);
    expect(near.name).toBe("Point-to-Point Radio");
    expect(near.children).toContain(far);
    expect(far.name).toBe("Point-to-Point Radio");
    expect(far.link).toBe("wireless");
  });

  it("hangs a camera landed on the far radio from that radio, off the bar and out of the DVR's count", async () => {
    await ok("device", "set", JOB, "C-1-01", "--switch", "PTP-1-02");
    const model = buildDiagramModel(doc() as unknown as DiagramHost);
    const far = holding(model.below, "PTP-1-02");
    const camera = holding(model.below, "C-1-01");
    expect(far.children).toContain(camera);
    expect(camera.link).toBe("cable");
    expect(camera.deviceIds).toEqual([idOf("C-1-01")]);
    // #707 gave fixed domes their own symbol and name (#843).
    expect(camera.name).toBe("Fixed Dome Camera");
    // The camera at the DVR's building still hangs on the bar by itself.
    const wired = holding(model.below, "C-1-02");
    expect(model.below).toContain(wired);
    expect(wired.deviceIds).toEqual([idOf("C-1-02")]);
    // Every Device once; the DVR closet counts the near radio and the wired camera, as its patch panel does.
    const ids = flat([...model.above, ...model.below, ...model.apart]).flatMap((node) => node.deviceIds);
    expect(new Set(ids).size).toBe(ids.length);
    expect(model.above.find((node) => node.key === "lan|head")!.lines).toEqual(["DVR-1 (2 ports)"]);
  });

  it("draws the radio link dotted and the legend names it", async () => {
    await ok("device", "set", JOB, "C-1-01", "--switch", "PTP-1-02");
    const model = buildDiagramModel(doc() as unknown as DiagramHost);
    const items = diagramItems(model, "edc", 32, 23);
    const words = items.flatMap((item) => ("text" in item && typeof item.text === "string" ? [item.text] : []));
    expect(words.join(" ")).toContain("Wireless Connection");
    expect(items.some((item) => item.kind === "line" && "dash" in item && item.dash)).toBe(true);
  });
});
