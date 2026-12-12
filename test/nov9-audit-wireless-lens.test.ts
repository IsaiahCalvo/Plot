import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import type { Device } from "../src/document/device.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";
import { gatewayProductOf } from "../src/document/panel-layout/wireless.ts";
import { panelAtDoor } from "../src/document/panel-at-door.ts";
import { partRole } from "../src/document/radio-range.ts";
import { lensPower } from "../src/document/systems/lens-power.ts";
import type { LensDevice, LensRole } from "../src/document/systems/lens-roles.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";

/** Code gaps from the Nov 9 ClickUp audit: CPC High Point, South Amboy and Avon. */

const fake = (name: string, fields: Record<string, string> = {}, placed = true): Device =>
  ({ id: name, name, fields, placement: placed ? { kind: "placed", sheetId: "s", xIn: 0, yIn: 0 } : { kind: "unplaced" } }) as unknown as Device;
const lens = (name: string, role: LensRole, building: string, fields: Record<string, string> = {}): LensDevice => ({ device: fake(name, fields), role, building });

describe("LENS strobes land in their own building (CPC High Point)", () => {
  it("a blank Panel lands on a supply in the strobe's building; a building with none goes to the head end's", () => {
    const power = lensPower([
      lens("LENS-1-01", "headIp", "Admin"),
      lens("EXP-1-01", "exp", "Admin"),
      lens("EXP-1-02", "exp", "Health Services"),
      lens("EXP-1-03", "exp", "Girls Residence"),
      ...[1, 2, 3, 4].map((n) => lens(`ST-E-1-0${n}`, "strobeExt", "Admin")),
      ...[5, 6, 7, 8].map((n) => lens(`ST-E-1-0${n}`, "strobeExt", "Health Services")),
      lens("ST-E-1-09", "strobeExt", "Girls Residence"),
      lens("ST-I-1-01", "strobeInt", "Annex"),
    ]);
    const on = (supply: string) => power.loads.find((l) => l.supply.device.name === supply)!.strobes.map((s) => s.name);
    expect(on("EXP-1-02")).toEqual(["ST-E-1-05", "ST-E-1-06", "ST-E-1-07", "ST-E-1-08"]);
    expect(on("EXP-1-03")).toEqual(["ST-E-1-09"]);
    expect([...on("LENS-1-01"), ...on("EXP-1-01")].sort()).toEqual(["ST-E-1-01", "ST-E-1-02", "ST-E-1-03", "ST-E-1-04", "ST-I-1-01"]);
  });

  it("a typed Panel still wins over the building", () => {
    const power = lensPower([lens("LENS-1-01", "headIp", "Admin"), lens("EXP-1-02", "exp", "Health Services"), lens("ST-E-1-01", "strobeExt", "Health Services", { panel: "LENS-1-01" })]);
    expect(power.loads.find((l) => l.supply.device.name === "LENS-1-01")!.strobes.map((s) => s.name)).toEqual(["ST-E-1-01"]);
  });
});

describe("a GWE whose key text says PIM400 mode (South Amboy M1)", () => {
  const spec = (productId: string, keyText: string) => ({ parts: [{ kind: "other", label: "Gateway", productId, keyText }], cables: [] }) as unknown as TypicalSpec;
  it("reads as a GWE by its part number, or by its words with the mode cut out", () => {
    expect(gatewayProductOf(spec("i-PRO MC-GWE", "Wired Wireless Gateway, RS-485 (PIM400 mode)"))?.model).toBe("GWE");
    expect(gatewayProductOf(spec("", "Schlage GWE, Wired Wireless Gateway, RS-485 (PIM400 mode)"))?.model).toBe("GWE");
    expect(gatewayProductOf(spec("Schlage PIM400-485", "Panel Interface Module"))?.model).toBe("PIM400-485");
    expect(gatewayProductOf(spec("Schlage PIM400-1501", "PIM400 Wireless Hub with Mercury LP1501 Controller"))?.model).toBe("PIM400-1501");
  });
});

describe("wireless locks draw no reach circle (Avon C1)", () => {
  it("a lock on its gateway is a lock; a lock gateway is a gateway", () => {
    expect(partRole("Wireless Mortise Lock on its ENGAGE Gateway")).toBe("lock");
    expect(partRole("Wireless Lock")).toBe("lock");
    expect(partRole("Wireless Lock Gateway")).toBe("gateway");
    expect(partRole("ENGAGE Gateway")).toBe("gateway");
  });
});

describe("an AC12 whose Location names a closet is closet gear (Avon)", () => {
  it("hangs at its door only when its Location names no closet", () => {
    expect(panelAtDoor(fake("ACP-3-01", { model: "AC12", location: "MDF (201A)" }))).toBe(false);
    expect(panelAtDoor(fake("ACP-3-02", { model: "AC12", location: "IDF 2" }))).toBe(false);
    expect(panelAtDoor(fake("ACP-1-01", { model: "AC12", location: "Corridor 104" }))).toBe(true);
    expect(panelAtDoor(fake("ACP-1-02", { model: "AC12" }))).toBe(true);
    expect(panelAtDoor(fake("ACP-1-03", { model: "AC12" }, false))).toBe(false);
  });
});

describe("two MP1502s share one Trove1 (South Amboy MS/HS)", () => {
  // Each job is some 50 edits, each re-deriving the job: build each one once for the tests that read it.
  const built = new Map<string, PlotDocument>();
  function gweJob(model: string, n: number): PlotDocument {
    const key = `${model}|${n}`;
    if (!built.has(key)) built.set(key, Object.freeze(buildGweJob(model, n)));
    return built.get(key)!;
  }
  /** n GWEs (M10), each with one LE lock (C3) beside it, on one ACP. */
  function buildGweJob(model: string, n: number): PlotDocument {
    const lib = builtinTypicalsLibrary();
    let doc = newProjectDocument({ name: "Wireless" });
    const sheet = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: sheet, blockId: "block-acp", xIn: 8, yIn: 1 } });
    for (let i = 0; i < n; i += 1) {
      for (const [code, dx] of [["M10", 0], ["C3", 0.3]] as const) {
        doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: sheet, blockId: "block-cr", xIn: 1 + (i % 8) * 2.5 + dx, yIn: 3 + Math.floor(i / 8) * 4 } });
        const id = `job-${code}`;
        if (!doc.typicals.some((t) => t.id === id)) doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: lib.typicals.find((t) => typicalCode(t) === code)!, cableTypes: lib.cableTypes, id } });
        doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: id } } });
      }
    }
    return applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === "ACP-1-01")!.id, field: "model" as never, value: model } });
  }

  it("16 GWE: two MC-MP1502s, eight on each Reader 1, in the 4-door kit MC-T1MK1F4SQMC", () => {
    const build = panelJob(gweJob("MonitorCast MP1502", 16) as never).builds[0]!;
    expect(build.boards.map((b) => b.product.model)).toEqual(["MC-MP1502", "MC-MP1502"]);
    expect(build.enclosure?.model).toBe("MC-T1MK1F4SQMC");
    const bus = build.landings.filter((l) => l.door.gateway);
    expect(bus.filter((l) => l.board?.position === "A").map((l) => l.pimBus)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(bus.filter((l) => l.board?.position === "B").map((l) => l.pimBus)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(build.supplies.map((s) => s.product.model)).toEqual(["eFlow4NB"]);
    const texts = panelJob(gweJob("MonitorCast MP1502", 16) as never).findings.map((f) => f.text).join("\n");
    expect(texts).not.toMatch(/Too many gateways|Too many boards/);
    // Two full panel builds: over the 5 s default when the whole suite loads the machine, well under it alone.
  }, 30_000);

  it("16 GWE take 24 VDC (100 mA each) from the kit's one supply; 8 stay on 12 VDC", () => {
    const big = panelJob(gweJob("MonitorCast MP1502", 16) as never);
    const bus = big.builds[0]!.landings.filter((l) => l.door.gateway);
    expect(bus.every((l) => l.gatewayVolts === 24)).toBe(true);
    expect(terminationRows(bus[0]!).map((r) => r.panel).filter((t) => /VDC/.test(t))).toEqual(["DPS1 + 24 VDC", "DPS1 − 24 VDC"]);
    expect(big.builds[0]!.supplies[0]!.product.voltageSetting).toMatch(/^24 VDC/);
    expect(big.findings.map((f) => f.text).join("\n")).not.toMatch(/Over budget/);
    const small = panelJob(gweJob("MonitorCast MP1502", 8) as never).builds[0]!;
    expect(small.landings.some((l) => l.gatewayVolts)).toBe(false);
    expect(terminationRows(small.landings.find((l) => l.door.gateway)!).map((r) => r.panel)).toContain("DPS1 + 12 VDC");
  });

  it("8 GWE stay on one MC-MP1502 in the one-board kit MC-T1MK1F4SMC", () => {
    const build = panelJob(gweJob("MonitorCast MP1502", 8) as never).builds[0]!;
    expect(build.boards.map((b) => b.product.model)).toEqual(["MC-MP1502"]);
    expect(build.enclosure?.model).toBe("MC-T1MK1F4SMC");
  });
});
