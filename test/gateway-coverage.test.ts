// Wireless gateway reach on the plan (Isaiah, 2026-11-09): a built-in GW Block on the PIM400-485 (M4),
// whose reach circle comes from the Schlage data sheet, and the sample school's GWE gateways.
import { describe, expect, it } from "vitest";
import { defaultStencil } from "../src/document/device.ts";
import { EDC_BLOCK_DEFAULTS, withEdcBlockDefaults } from "../src/document/block-defaults.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { deviceCoverage } from "../src/document/range-resolve.ts";
import type { Device } from "../src/document/device.ts";

describe("the GW Block", () => {
  it("ships as a door-system Block on the PIM400-485 Typical", () => {
    const block = defaultStencil().blocks.find((b) => b.id === "block-gw");
    expect(block?.name).toBe("GW");
    expect(block?.categoryId).toBe("doors");
    expect(EDC_BLOCK_DEFAULTS["block-gw"]).toBe("lib-misc-m4");
    expect(builtinTypicalsLibrary().typicals.some((t) => t.id === "lib-misc-m4")).toBe(true);
  });

  it("draws a 200 ft circle from the data sheet, and 30 ft on the ENGAGE GWE", () => {
    const lib = builtinTypicalsLibrary();
    const stencil = withEdcBlockDefaults(defaultStencil());
    const device = { id: "d1", blockId: "block-gw", typical: { kind: "ref", typicalId: "lib-misc-m4" }, placement: { kind: "unplaced" } } as unknown as Device;
    const pim = deviceCoverage({ typicals: lib.typicals, stencil }, device);
    expect(pim).toMatchObject({ role: "gateway", kind: "circle", reachFt: 200 });
    const gwe = deviceCoverage({ typicals: lib.typicals, stencil }, { ...device, typical: { kind: "ref", typicalId: "lib-misc-m10" } } as unknown as Device);
    expect(gwe).toMatchObject({ role: "gateway", kind: "circle", reachFt: 30 });
  });
});
