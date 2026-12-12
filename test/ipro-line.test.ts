import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { IPRO_CAMERA_BLOCK_IDS } from "../src/document/device.ts";
import { verkadaModelHint } from "../src/document/model-hint.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { CAMERAS, MOUNTS } from "../src/document/typical-gen/camera-catalog.ts";
import { lensForProduct } from "../src/document/typical-gen/camera-lens.ts";
import { GEAR } from "../src/document/wall-fields/catalog.ts";

/** ClickUp rebuilds, Calvary Old Bridge: a whole i-PRO job had only the stock C Block. */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (blockId: string, xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 5 }) as PlotAction;

describe("the i-PRO camera line", () => {
  it("ships a library Typical for every i-PRO Block, and R11 for the corner", () => {
    const library = builtinTypicalsLibrary().typicals;
    for (const [, , libraryId] of IPRO_CAMERA_BLOCK_IDS) expect(library.some((t) => t.library?.id === libraryId)).toBe(true);
    const r11 = library.find((t) => t.library?.id === "lib-camera-ip-r11")!;
    expect(r11.parts.map((p) => [p.maker, p.partNumber])).toEqual([
      ["i-PRO", "WV-S8543"], ["i-PRO", "WV-QSR503-W"], ["i-PRO", "WV-QWL501-W"], ["", ""], ["i-PRO", "WV-QCN500-W"],
    ]);
  });

  it("gives a dropped i-PRO camera its own Typical", () => {
    const doc = act(newProjectDocument({ name: "i-PRO" }), drop("block-ip-s8543", 3), drop("block-ip-s22500-f3l", 6), drop("block-ip-s4176a", 9));
    const codes = doc.devices.map((d) => {
      const link = d.typical;
      const typical = link?.kind === "ref" ? doc.typicals.find((t) => t.id === link.typicalId) : undefined;
      return typical ? typicalCode(typical) : "";
    });
    expect(codes).toEqual(["R10", "N17", "P3"]);
  });

  it("points a C camera typed WV-S8543 at the i-PRO Block", () => {
    let doc = act(newProjectDocument({ name: "Typed" }), drop("block-c", 3));
    doc = act(doc, { type: "editScheduleField", deviceId: doc.devices[0]!.id, field: "model", value: "WV-S8543" } as PlotAction);
    expect(verkadaModelHint(doc, doc.devices[0]!)).toMatch(/^Use the i-PRO WV-S8543 Block to give this camera its own Typical/);
  });

  it("knows the parts from i-PRO's sheets", () => {
    expect(CAMERAS["WV-S8543"]!.power).toBe("802.3at Class 4, 17.3 W");
    expect(lensForProduct("i-PRO WV-S8543")?.sensors).toBe(3);
    expect(lensForProduct("i-PRO WV-S22500-F3L")?.hfovDeg).toBe(95);
    expect(MOUNTS["WV-QSR503-W"]!.what).toBe("Shroud Mount Bracket");
    expect(lensForProduct("i-PRO WV-S4176A")).toMatchObject({ layout: "fisheye", hfovDeg: 183, hPixels: 2992 });
    expect(CAMERAS["WV-S4176A"]!.exterior).toBeFalsy();
    expect(GEAR.NVRSFL!.partNumber).toBe("NVR-SFL-1-20TB-V8");
  });
});

describe("i-PRO's tower NVR on a shelf", () => {
  it("is the closet's recorder: the rack keeps no second NVR, and it takes NVR-1", async () => {
    const { mkdtempSync, readFileSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { runCommand } = await import("../src/agent/commands.ts");
    const { parsePlot } = await import("../src/document/model.ts");
    const { closetsOf } = await import("../src/document/wall-fields/closets.ts");
    const { closetGear } = await import("../src/document/wall-fields/gear.ts");
    const root = mkdtempSync(path.join(tmpdir(), "ipro-"));
    try {
      const run = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      };
      await run("job", "new", "Ipro", "--name", "Ipro");
      await run("closet", "add", "Ipro", "--floor", "1", "--name", "MDF");
      await run("device", "add", "Ipro", "--block", "i-PRO WV-S8543", "--floor", "1");
      const gear = () => {
        const doc = parsePlot(readFileSync(path.join(root, "Ipro", "Ipro.plt"), "utf8"));
        const closets = closetsOf(doc as never);
        const g = closetGear(doc as never, closets[0]!, closets.length, closets);
        return [...g.wall, ...(g.rack?.items ?? [])].filter((item) => item.kind === "nvr").map((item) => [item.tag, item.partNumber]);
      };
      expect(gear()).toEqual([["NVR-1", ""]]);
      await run("gear", "add", "Ipro", "MDF", "NVR-SFL-1-20TB-V8");
      expect(gear()).toEqual([["NVR-1", "NVR-SFL-1-20TB-V8"]]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
