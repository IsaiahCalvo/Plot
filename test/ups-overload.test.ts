import { describe, expect, it } from "vitest";
import { upsOverload } from "../src/document/wall-fields/gear.ts";
import type { GearItem } from "../src/document/wall-fields/gear.ts";

/** Davion gap 18: the rack's load past its UPS's output rating warns. */
const item = (kind: string, partNumber: string, amps?: number, more: Partial<GearItem> = {}) => ({ kind, partNumber, ...(amps !== undefined ? { amps } : {}), ...more }) as unknown as GearItem;

describe("a UPS carrying more than it gives", () => {
  it("warns at three 5.5 A switches on an SMT1500RM2U (1440 VA, 12 A)", () => {
    const rack = [item("ups", "SMT1500RM2U"), item("networkSwitch", "USW-PRO-48-POE", 5.5), item("networkSwitch", "USW-PRO-48-POE", 5.5), item("networkSwitch", "USW-PRO-48-POE", 5.5)];
    expect(upsOverload("IDF", rack)).toBe("IDF's rack draws 16.50 A, more than its SMT1500RM2U UPS gives (1440 VA, 12.0 A at 120 VAC). Pick a larger UPS, or move some gear off it.");
  });

  it("stays quiet under the rating, on a UPS Plot has no rating for, and with no UPS", () => {
    expect(upsOverload("IDF", [item("ups", "SMT3000RM2U"), item("networkSwitch", "x", 5.5), item("networkSwitch", "x", 5.5), item("networkSwitch", "x", 5.5)])).toBeNull();
    expect(upsOverload("IDF", [item("ups", "TYPED-UPS"), item("networkSwitch", "x", 50)])).toBeNull();
    expect(upsOverload("IDF", [item("networkSwitch", "x", 50)])).toBeNull();
  });
});

describe("the Ubiquiti 48-port PoE switch is in the catalog", () => {
  it("adds by id or part number, swaps for a switch, and draws 5.5 A", async () => {
    const { findGear, swapsFor, addableGear } = await import("../src/document/wall-fields/catalog.ts");
    expect(findGear("usw-pro-48-poe")?.id).toBe("SW48U");
    expect(findGear("SW48U")?.amps).toBe(5.5);
    expect(swapsFor("networkSwitch").map((eq) => eq.id)).toContain("SW48U");
    expect(addableGear().map((eq) => eq.id)).toContain("SW48U");
  });
});
