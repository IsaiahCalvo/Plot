// ClickUp rebuild gaps, Nov 14: Livingston BOE (45), Washington Twp Library (46), Luxfer (47), PIK Rockaway (48).
import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { aimOptics } from "../src/document/view-cone-resolve.ts";
import { symbolWords } from "../src/document/plan-symbols.ts";
import { closetSpotText } from "../src/document/closet-spot.ts";
import { BUILTIN_HANWHA_CAMERAS } from "../src/document/typicals-builtin-cameras.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { alarmChecks, intrusionPoints } from "../src/document/systems/intrusion-points.ts";

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

describe("rebuild gaps 45 to 47", () => {
  it("ships Hanwha N11 and R4 in the library (job 47 gap 1)", () => {
    expect(BUILTIN_HANWHA_CAMERAS.map((t) => [t.id, t.parts[0]?.maker, t.parts[0]?.partNumber])).toEqual([
      ["lib-camera-hw-n11", "Hanwha", "XND-C6083RV"],
      // Lake Parsippany FD (job 80) and Luxfer's other models, each with its own Block.
      ["lib-camera-hw-n27", "Hanwha", "QNV-C8011R"],
      ["lib-camera-hw-n28", "Hanwha", "QNV-C9011R"],
      ["lib-camera-hw-n29", "Hanwha", "QNV-6082R1"],
      ["lib-camera-hw-n30", "Hanwha", "QNV-C8083R"],
      ["lib-camera-hw-p6", "Hanwha", "QNF-C9010"],
      ["lib-camera-hw-r4", "Hanwha", "PNM-7000VD"],
    ]);
    const ids = builtinTypicalsLibrary().typicals.map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(["lib-camera-hw-n11", "lib-camera-hw-r4"]));
  });

  it("draws an aimed camera of a model Plot has no lens for on the stand-in lens (job 47 gap 2)", () => {
    let doc = act(newProjectDocument({ name: "Hw" }), { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3, yIn: 5 } as PlotAction);
    doc = act(doc, { type: "editScheduleField", deviceId: doc.devices[0]!.id, field: "model", value: "QNV-C8083R" } as PlotAction);
    const optics = aimOptics(doc, doc.devices[0]!);
    expect(optics.kind).toBe("lens");
  });

  it("names a lockdown figure marked P a panic button (job 46 gap 1)", () => {
    expect(symbolWords("lockdown~P/" as never)).not.toMatch(/lockdown/i);
  });

  it("prints a closet named for its room once (job 46 gap 4)", () => {
    expect(closetSpotText({ name: "MDF", room: "MDF" })).toBe("MDF");
    expect(closetSpotText({ name: "MDF", room: "120" })).toBe("MDF (120)");
  });
  it("pairs a QM11-W motion sensor on the MS Block with the BP32, wanting no wired zone (job 48 gaps 1, 3)", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-wms-"));
    try {
      const ok = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      };
      await ok("job", "new", "W", "--name", "W");
      await ok("device", "add", "W", "--block", "BP", "--sheet", "B01", "--at", "5,5", "--typical", "I12");
      await ok("device", "add", "W", "--block", "MS", "--sheet", "B01", "--at", "9,5", "--typical", "I15");
      const doc = parsePlot(readFileSync(path.join(root, "W", "W.plt"), "utf8"));
      const ms = intrusionPoints(doc as never).find((p) => p.device.name.startsWith("MS"))!;
      expect([ms.role, ms.input, ms.board]).toEqual(["wms", "Wireless", "BP-1-01"]);
      expect(alarmChecks(doc as never).filter((f) => /No free zone/.test(f.text))).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
