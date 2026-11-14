// ClickUp rebuild gaps, Nov 14: Haledon ALPR (hub job 88), LPR cameras on GC31-E cellular gateways.
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parsePlot } from "../src/document/model.ts";
import { runCommand } from "../src/agent/commands.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { buildDiagramModel, type DiagramNode } from "../src/document/system-page/diagram-model.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { EDC_Q10 } from "../src/document/typical-gen/presets/camera-pole-ptz-lpr.ts";

async function haledon(run: (doc: () => any) => void | Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-88-"));
  try {
    const ok = async (...argv: string[]) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "H", "--name", "H");
    await ok("closet", "add", "H", "--floor", "1");
    await ok("block", "add", "H", "--name", "CGW", "--figure", "equipment", "--category", "Network");
    await ok("device", "add", "H", "--block", "CGW", "--sheet", "B01", "--at", "30,30", "--model", "GC31-E", "--reach", "cell", "--closet", "none");
    await ok("device", "add", "H", "--block", "Verkada CB63-E", "--sheet", "B01", "--at", "32,30", "--at", "28,30", "--typical", "Q10", "--model", "CB63-512TE-HW", "--reach", "cell", "--closet", "none");
    await ok("device", "add", "H", "--block", "Verkada CD63", "--sheet", "B01", "--at", "10,10");
    await run(() => parsePlot(readFileSync(path.join(root, "H", "H.plt"), "utf8")) as never);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe("Haledon ALPR", () => {
  it("lists the cameras under the cell gateway they ride on, one cell run on the riser (gap 3)", async () => {
    await haledon((doc) => {
      const cellular = buildRiserModel(doc()).cellular ?? [];
      expect(cellular).toHaveLength(1);
      expect(cellular[0]!.tags).toBe("CGW-1-01");
      expect(cellular[0]!.riders?.map((rider) => [rider.head, rider.tags])).toEqual([["With Cameras (Typ. of 2):", "C-1-01, C-1-02"]]);
    });
  });

  it("hangs the cameras from the gateway on the System Diagram, not beside it (gap 3)", async () => {
    await haledon((doc) => {
      const model = buildDiagramModel(doc());
      const all = (nodes: readonly DiagramNode[]): DiagramNode[] => nodes.flatMap((node) => [node, ...all(node.children)]);
      const gateway = all([...model.above, ...model.below, ...model.apart]).find((node) => /GC31-E/.test(node.lines.join(" ")));
      expect(gateway?.children.map((child) => child.name)).toEqual(["Security Cameras"]);
    });
  });

  it("draws the LPR pole on its gateway: no copper, no NEMA box or surge, the bullet's own pole mount (gap 4)", () => {
    const keys = EDC_Q10.parts.map((part) => part.keyText ?? "").join("\n");
    expect(keys).toContain("ACC-CAM-MNT-CBPOLE-1");
    expect(keys).toContain("GC31-E");
    expect(keys).toContain("ACC-POE-90W-E");
    expect(keys).not.toMatch(/DTK-MRJPOE|NEMA/);
    const out = generateTypical(EDC_Q10);
    expect(out.report.crossings).toBe(0);
    expect(checkCircuit(EDC_Q10).problems.map((p) => p.text)).toEqual([]);
  });
});

describe("Precision Textiles (hub job 91)", () => {
  it("has a TD63 door with no REX and no door contact, A26, that passes the circuit checker (gap 1)", async () => {
    const { DOOR_VERKADA_TD63_NO_REX } = await import("../src/document/typical-gen/presets/door-verkada-intercom.ts");
    expect(DOOR_VERKADA_TD63_NO_REX.parts.map((part) => part.kind)).not.toContain("doorContact");
    expect(DOOR_VERKADA_TD63_NO_REX.parts.some((part) => part.id === "REX")).toBe(false);
    expect(DOOR_VERKADA_TD63_NO_REX.cables.map((cable) => cable.id).sort()).toEqual(["A1", "E1", "L4"]);
    expect(checkCircuit(DOOR_VERKADA_TD63_NO_REX).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
    expect(generateTypical(DOOR_VERKADA_TD63_NO_REX).report.crossings).toBe(0);
  });
});
