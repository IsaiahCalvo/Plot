import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { cameraOptics, deviceTypical } from "../src/document/view-cone-resolve.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";

const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const camera = (document: PlotDocument) => document.devices.find((device) => device.name === "C-1-01")!;

/** The camera Typical's key with its Axis camera row typed over, as he does in the Typicals pane. */
function retype(document: PlotDocument, maker: string, partNumber: string): PlotDocument {
  const typical = deviceTypical(document, camera(document))!;
  const parts = typical.parts.map((row) => (`${row.maker} ${row.partNumber}` === "Axis P3265-LV" ? { ...row, maker, partNumber } : row));
  return { ...document, typicals: document.typicals.map((item) => (item.id === typical.id ? { ...item, parts } : item)) };
}

const hasNvr = (document: PlotDocument): boolean =>
  closetsOf(document).some((closet) => closetGear(document, closet, closetsOf(document).length).rack?.items.some((item) => item.tag === "NVR-1") ?? false);

describe("bughunt 4: the camera a Typical's key names", () => {
  it("follows the key when he types a different camera over the wiring's", () => {
    const before = cameraOptics(demo(), camera(demo()));
    expect(before.kind === "lens" && before.product).toBe("Axis P3265-LV");
    const verkada = retype(demo(), "Verkada", "CD43");
    const after = cameraOptics(verkada, camera(verkada));
    expect(after.kind).toBe("lens");
    if (after.kind === "lens") {
      expect(after.product).toBe("Verkada CD43");
      expect(after.heightM).toBeGreaterThan(2);
    }
    const unknown = retype(demo(), "Verkada", "CD52");
    expect(cameraOptics(unknown, camera(unknown))).toEqual({ kind: "noLens", product: "Verkada CD52" });
  });

  it("drops the NVR once every camera's key names a Verkada camera", () => {
    expect(hasNvr(demo())).toBe(true);
    expect(hasNvr(retype(demo(), "Verkada", "CD52"))).toBe(false);
  });
});
