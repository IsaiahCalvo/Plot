// Wireless gateway reach on the plan (Isaiah, 2026-11-09): a gateway on the PIM400-485 (M4) or the
// ENGAGE GWE (M10) gets its reach circle from the Schlage data sheet.
import { describe, expect, it } from "vitest";
import { defaultStencil } from "../src/document/device.ts";
import { withEdcBlockDefaults } from "../src/document/block-defaults.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { deviceCoverage } from "../src/document/range-resolve.ts";
import type { Device } from "../src/document/device.ts";

describe("a gateway's reach", () => {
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
