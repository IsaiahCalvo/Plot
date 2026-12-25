// KAL-606 gap 159-1: the i-PRO models Randolph (hub job 159) named are Blocks with their own Typicals.
import { describe, expect, it } from "vitest";
import { catalogProduct } from "../src/document/typical-gen/presets/camera-swap.ts";
import { lensForModel } from "../src/document/typical-gen/camera-lens.ts";
import { IPRO_CAMERA_BLOCK_IDS } from "../src/document/device.ts";
import { IPRO_CAMERA_BLOCKS } from "../src/document/typicals-builtin-cameras.ts";

const MODELS = ["WV-S2236LA", "WV-S2536LNA", "WV-S4556LA", "WV-X66700-Z3S"];

describe("gap 159-1: i-PRO S2236LA, S2536LNA, S4556LA and X66700-Z3S", () => {
  it("knows each in the catalog with its datasheet power and lens", () => {
    expect(catalogProduct("WV-S2236LA")?.power).toBe("802.3af Class 0, 8.7 W");
    expect(catalogProduct("i-PRO WV-S2536LNA")?.exterior).toBe(true);
    expect(catalogProduct("WV-S4556LA")?.form).toBe("fisheye");
    expect(catalogProduct("WV-X66700-Z3S")?.power).toContain("802.3bt");
    for (const model of MODELS) expect(lensForModel(`i-PRO ${model}`)).toBeTruthy();
  });

  it("gives each a Block whose Typical draws that camera", () => {
    for (const model of MODELS) {
      const block = IPRO_CAMERA_BLOCK_IDS.find(([, m]) => m === model);
      expect(block, model).toBeTruthy();
      const typical = IPRO_CAMERA_BLOCKS.find((b) => b.model === model)!;
      expect(typical.blockId).toBe(block![0]);
      expect(typical.spec.parts.find((p) => p.id === "CAM")?.keyText ?? "").toContain(model);
    }
  });

  it("keeps the PTZ's PoE++ note", () => {
    const spec = IPRO_CAMERA_BLOCKS.find((b) => b.model === "WV-X66700-Z3S")!.spec;
    expect(spec.code).toBe("S6");
    expect(spec.notes?.paragraphs.join(" ")).toContain("802.3bt");
  });
});
