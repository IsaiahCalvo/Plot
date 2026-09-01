import { describe, expect, it } from "vitest";
import type { Underlay } from "../src/document/model.ts";
import { underlayPaintKey } from "../src/sheet/underlay-paint-key.ts";

function sampleUnderlay(overrides: Partial<Underlay> = {}): Underlay {
  return {
    id: "u1",
    layerId: "layer-underlay",
    placement: { xIn: 0.2, yIn: 0.3, widthIn: 10, heightIn: 8 },
    pageScales: [],
    source: {
      kind: "image",
      mimeType: "image/png",
      fileName: "plan.png",
      bytesBase64: "abcd",
    },
    ...overrides,
  } as Underlay;
}

describe("underlay paint key", () => {
  it("stays stable when the Underlay did not change", () => {
    const a = sampleUnderlay();
    const b = sampleUnderlay();
    expect(underlayPaintKey(a)).toBe(underlayPaintKey(b));
  });

  it("changes when the placement moves", () => {
    const a = sampleUnderlay();
    const b = sampleUnderlay({
      placement: { xIn: 1, yIn: 0.3, widthIn: 10, heightIn: 8 },
    });
    expect(underlayPaintKey(a)).not.toBe(underlayPaintKey(b));
  });
});
