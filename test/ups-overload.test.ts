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
    expect(swapsFor({ kind: "networkSwitch", units: 1 }).map((eq) => eq.id)).toContain("SW48U");
    expect(addableGear().map((eq) => eq.id)).toContain("SW48U");
  });
});

describe("a gateway goes on the wall (Davion gap 12)", () => {
  it("plot gear add takes GW or UXG-Lite, tags it GW-1, and the wall layout draws and lists it", async () => {
    const { mkdirSync, mkdtempSync, readFileSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { saveNewPlot } = await import("../src/document/files.ts");
    const { runCommand } = await import("../src/agent/commands.ts");
    const { parsePlot } = await import("../src/document/model.ts");
    const { wallFieldPlan, wallFieldSet } = await import("../src/document/wall-fields/columns.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-gw-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: path.join(root, "School", "School.plt") });
      const reply = await runCommand(root, ["gear", "add", "School", "MDF", "uxg-lite"]);
      expect(reply.ok).toBe(true);
      const doc = parsePlot(readFileSync(path.join(root, "School", "School.plt"), "utf8"));
      const mdf = wallFieldPlan(doc).gear.find((g) => g.closet.key === "closet-mdf")!;
      const gw = mdf.wall.find((g) => g.kind === "gateway")!;
      expect([gw.tag, gw.partNumber, gw.label]).toEqual(["GW-1", "UXG-Lite", "Gateway"]);
      const words = wallFieldSet(doc).columns.filter((c) => c.closetKey === "closet-mdf").flatMap((c) => c.column.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : [])));
      expect(words.some((s) => s.includes("UXG-Lite"))).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
