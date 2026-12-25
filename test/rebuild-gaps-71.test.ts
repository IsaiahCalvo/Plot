// ClickUp rebuild gaps, Nov 14: Wildwood Elementary (hub job 71), i-PRO cameras; Gamer's Choice (76).
import { describe, expect, it } from "vitest";
import { catalogProduct, withProduct } from "../src/document/typical-gen/presets/camera-swap.ts";
import { lensForModel } from "../src/document/typical-gen/camera-lens.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { IPRO_CAMERA_BLOCK_IDS } from "../src/document/device.ts";
import { typicalCamera } from "../src/document/view-cone-resolve.ts";
import { followProducts, keyedParts } from "../src/agent/commands-typical.ts";
import { EDC_N8, EDC_N26, EDC_R16, EDC_P4, EDC_R11 } from "../src/document/typical-gen/presets/camera-library.ts";

describe("Wildwood: i-PRO parts and Typicals", () => {
  it("finds a catalog camera or mount by model, with or without the maker", () => {
    expect(catalogProduct("WV-S8544L")?.maker).toBe("i-PRO");
    expect(catalogProduct("i-pro wv-s8544l")?.model).toBe("WV-S8544L");
    expect(catalogProduct("PWM40W")?.form).toBeUndefined();
    expect(catalogProduct("no such camera")).toBeUndefined();
  });

  it("draws a swapped camera with the new product's words and art, keeping its place and terminals", () => {
    const cam = EDC_R11.parts.find((p) => p.id === "CAM")!;
    const next = withProduct(cam, catalogProduct("WV-S8544L")!);
    expect(next.productId).toBe("i-PRO WV-S8544L");
    expect(next.keyText).toBe("i-PRO, Multi-Sensor Camera, WV-S8544L");
    expect(next.terminals).toEqual(cam.terminals);
    expect(next.mount).toEqual(cam.mount);
  });

  it("knows the S4576L fisheye and the S25500-F3L dome, so their cones draw without aiming", () => {
    expect(lensForModel("WV-S4576L")?.layout).toBe("fisheye");
    expect(lensForModel("WV-S25500-F3L")?.hfovDeg).toBe(95);
  });

  it("ships R16 (S8544L corner), N26 (S25500-F3L on the PWM485W arm) and P4 (S4576L), and a Block for the S4576L", () => {
    const parts = (spec: typeof EDC_R16) => Object.fromEntries(spec.parts.map((p) => [p.id, p.productId]));
    expect(parts(EDC_R16)).toMatchObject({ CAM: "i-PRO WV-S8544L", MK1: "i-PRO WV-QSR503-W", MK2: "i-PRO PWM40W", MK3: "i-PRO PACA4W" });
    expect(parts(EDC_N26)).toMatchObject({ CAM: "i-PRO WV-S25500-F3L", MK1: "i-PRO PWM485W" });
    expect(EDC_N26.parts.find((p) => p.id === "MK2")!.keyText).toContain("included with PWM485W");
    expect(parts(EDC_P4).CAM).toBe("i-PRO WV-S4576L");
    const ids = builtinTypicalsLibrary().typicals.map((t) => t.library?.id);
    for (const id of ["lib-camera-ip-r16", "lib-camera-ip-n26", "lib-camera-ip-p4"]) expect(ids).toContain(id);
    expect(IPRO_CAMERA_BLOCK_IDS.find(([block]) => block === "block-ip-s4576")?.[2]).toBe("lib-camera-ip-p4");
  });
});

describe("Gamer's Choice: a door and window sensor is no camera", () => {
  it("asks no cone of I11's QC11-W, and still finds a multi-sensor camera by its words", () => {
    const lib = builtinTypicalsLibrary().typicals;
    const i11 = lib.find((t) => t.parts.some((row) => row.partNumber.includes("QC11")));
    expect(i11).toBeDefined();
    expect(typicalCamera(i11!)).toBeNull();
    const words = { ...i11!, kind: "camera" as const, wiring: undefined, parts: [{ ...i11!.parts[0]!, maker: "Acme", partNumber: "X9", description: "Multi-Sensor Camera" }] };
    expect(typicalCamera(words)?.product).toBe("Acme X9");
  });
});

describe("Plumsted: Verkada AL54 wireless locks on a WH32 hub", () => {
  it("ships C4 and M16, pairs the AL54 with the WH32, and knows the hub's reach", async () => {
    const { DOOR_WIRELESS_C4, GATEWAY_M16 } = await import("../src/document/typical-gen/presets/door-wireless-al54.ts");
    const { gatewayForLine, gatewayProductOf, isWirelessDoor, lockLineOf } = await import("../src/document/panel-layout/wireless.ts");
    const { reachForProduct } = await import("../src/document/radio-range.ts");
    expect(lockLineOf(DOOR_WIRELESS_C4)).toBe("vlink");
    expect(isWirelessDoor({ wiring: DOOR_WIRELESS_C4 })).toBe(true);
    expect(gatewayProductOf(GATEWAY_M16)).toMatchObject({ model: "WH32", locks: 16, reachFt: 150 });
    expect(gatewayForLine("vlink")?.type).toBe("M16");
    expect(reachForProduct("Verkada WH32")?.reachFt).toBe(150);
    const ids = builtinTypicalsLibrary().typicals.map((t) => t.library?.id);
    expect(ids).toEqual(expect.arrayContaining(["lib-door-c4", "lib-misc-m16"]));
  });
});

describe("Covenant House gap 6: a wiring file's changed camera model carries into its rows", () => {
  const n8 = (productId: string) => ({ ...EDC_N8, parts: EDC_N8.parts.map((p) => (p.id === "CAM" ? { ...p, productId } : p)) });

  it("a catalog model takes its own words, art and rows", () => {
    const spec = followProducts(n8("i-PRO WV-S8544L"));
    const cam = spec.parts.find((p) => p.id === "CAM")!;
    expect(cam.keyText).toContain("WV-S8544L");
    expect(keyedParts(spec).find((row) => row.partNumber === "WV-S8544L")).toBeTruthy();
    expect(keyedParts(spec).some((row) => row.partNumber === "WV-S22500-V3L")).toBe(false);
  });

  it("a model Plot does not know still replaces the old model in the key text", () => {
    const cam = followProducts(n8("i-PRO WV-X9999L")).parts.find((p) => p.id === "CAM")!;
    expect(cam.keyText).toBe("i-PRO, Indoor Dome Camera, WV-X9999L");
  });

  it("leaves order codes and unchanged parts alone", () => {
    expect(followProducts(EDC_N8)).toBe(EDC_N8);
    for (const entry of builtinTypicalsLibrary().typicals) {
      const spec = entry.wiring;
      if (spec) expect(followProducts(spec)).toBe(spec);
    }
  });
});

describe("Covenant House gap 5: the i-PRO models the job named are in the catalog", () => {
  it("knows the S4576LA, S8563L and S85702-F3L with their power and heads", () => {
    expect(catalogProduct("WV-S4576LA")?.form).toBe("fisheye");
    expect(catalogProduct("i-PRO WV-S8563L")?.power).toContain("25.4 W");
    expect(catalogProduct("WV-S85702-F3L")?.form).toBe("dualLens");
    expect(lensForModel("i-PRO WV-S8563L")?.sensors).toBe(3);
    expect(lensForModel("i-PRO WV-S85702-F3L")?.sensors).toBe(2);
  });
});

describe("Job check sweep, Nov 14: lens figures for models the rebuilt jobs use", () => {
  it("knows Kent Place's CF81-E and OneKey's three Hanwha models", () => {
    expect(lensForModel("CF81-E")?.layout).toBe("fisheye");
    expect(lensForModel("Hanwha QNV-C9011R")?.hfovDeg).toBe(108);
    expect(lensForModel("XNP-C9253R")?.hfovDeg).toEqual([57.42, 2.71]);
    expect(lensForModel("PNO-A9081RLP")?.hfovDeg).toEqual([101.4, 45.5]);
  });
});
