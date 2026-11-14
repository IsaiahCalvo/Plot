import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { landingWords, panelJob } from "../src/document/panel-layout/index.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";
import { gatewayProductOf, lockLineOf } from "../src/document/panel-layout/wireless.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";

/**
 * Schlage ENGAGE wireless locks (Manchester HS, ClickUp job 10, gaps 1-5): LE locks (C3) on ENGAGE GWE
 * gateways (M10), the gateways multi-dropped on one Mercury RS-485 port, an MP1502 when the Model says so,
 * and a Trove1 kit for a panel with no wired locks.
 */

type Drop = readonly [blockId: string, x: number, typical?: string];

function doorJob(model: string, drops: readonly Drop[]): PlotDocument {
  const lib = builtinTypicalsLibrary();
  let doc = newProjectDocument({ name: "Locker Rooms" });
  const sheet = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: sheet, blockId: "block-acp", xIn: 8, yIn: 4 } });
  for (const [blockId, x, typical] of drops) {
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: sheet, blockId, xIn: x, yIn: 4 } });
    if (!typical) continue;
    const source = lib.typicals.find((t) => typicalCode(t) === typical)!;
    const id = `job-${typical}`;
    if (!doc.typicals.some((t) => t.id === id)) doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: source, cableTypes: lib.cableTypes, id } });
    doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: id } } });
  }
  return applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === "ACP-1-01")!.id, field: "model" as never, value: model } });
}

/** Four GWEs, each with two LE locks beside it: Manchester's shape, smaller. */
const manchester = (model: string): PlotDocument =>
  doorJob(model, [0, 1, 2, 3].flatMap((i): Drop[] => [["block-cr", 1 + i * 3.5, "M10"], ["block-cr", 2 + i * 3.5, "C3"], ["block-cr", 3 + i * 3.5, "C3"]]));

const texts = (doc: PlotDocument): string => panelJob(doc as never).findings.map((f) => f.text).join("\n");

describe("the library knows ENGAGE", () => {
  it("ships C3 (Schlage LE) and M10 (Schlage GWE), and both draw", () => {
    const lib = builtinTypicalsLibrary();
    const c3 = lib.typicals.find((t) => typicalCode(t) === "C3")!;
    const m10 = lib.typicals.find((t) => typicalCode(t) === "M10")!;
    expect(lockLineOf(c3.wiring!)).toBe("engage");
    expect(gatewayProductOf(m10.wiring!)).toMatchObject({ model: "GWE", locks: 5, reachFt: 30 });
    expect(m10.parts.map((p) => [p.maker, p.partNumber])).toContainEqual(["Schlage", "GWE"]);
    for (const spec of [c3.wiring!, m10.wiring!]) {
      const out = generateTypical(spec);
      expect(out.drawing.prims.length).toBeGreaterThan(0);
      expect(out.report.conflicts).toEqual([]);
      expect(out.report.undrawn).toEqual([]);
    }
  });

  it("an AD-400 is an AD lock, and the PIM still serves 16 locks at 200 ft", () => {
    const lib = builtinTypicalsLibrary();
    expect(lockLineOf(lib.typicals.find((t) => typicalCode(t) === "C1")!.wiring!)).toBe("ad");
    expect(gatewayProductOf(lib.typicals.find((t) => typicalCode(t) === "M4")!.wiring!)).toMatchObject({ model: "PIM400-485", locks: 16, reachFt: 200 });
  });
});

describe("GWE gateways on a Mercury panel", () => {
  it("multi-drop on the MP1502's Reader 1: one board, no MR52, every lock a door address", () => {
    const doc = manchester("MC-MP1502");
    const job = panelJob(doc as never);
    const build = job.builds[0]!;
    expect(build.family).toBe("ipro");
    expect(build.boards.map((b) => b.product.model)).toEqual(["MC-MP1502"]);
    const bus = build.landings.filter((l) => l.door.gateway);
    expect(bus).toHaveLength(4);
    expect(bus.map((l) => [l.board?.position, l.port, l.pimBus])).toEqual([["A", 1, 1], ["A", 1, 2], ["A", 1, 3], ["A", 1, 4]]);
    expect(build.wireless).toHaveLength(8);
    expect(texts(doc)).not.toMatch(/No port|No gateway|Too many/);
    expect(landingWords(job, bus[1]!.door.id)).toContain("(Gateway 2 on its chain)");
  });

  it("a wireless-only panel is one Trove1 kit with one 12 V 6 Ah battery, and the kit's supply is not bought twice", () => {
    const doc = manchester("MC-MP1502");
    const build = panelJob(doc as never).builds[0]!;
    expect(build.enclosure?.model).toBe("MC-T1MK1F4SMC");
    expect(build.supplies.map((s) => [s.tag, s.product.model, s.inKit])).toEqual([["DPS1-1-01", "eFlow4NB", true]]);
    expect(build.batteries.map((b) => b.ah)).toEqual([6]);
    const head = setScheduleOf(doc as never, "bom").groups.find((g) => g.heading === "Head End")!.rows.map((r) => r.cells.join(" | "));
    expect(head.some((r) => r.includes("MC-T1MK1F4SMC"))).toBe(true);
    expect(head.some((r) => r.includes("eFlow4NB") || r.includes("AL600ULACM") || r.includes("AL400ULPD8"))).toBe(false);
  });

  it("the data pair chains on Reader 1 and every gateway takes 12 VDC from the board supply", () => {
    const build = panelJob(manchester("MC-MP1502") as never).builds[0]!;
    const [first, second] = build.landings.filter((l) => l.door.gateway).map((l) => terminationRows(l).map((r) => `${r.color}: ${r.panel}`));
    expect(first).toEqual(["White: Reader 1 D0/DAT/TR−", "Green: Reader 1 D1/CLK/TR+", "Red: DPS1 + 12 VDC", "Black: DPS1 − 12 VDC"]);
    expect(second).toEqual(["White: Reader 1 D0/DAT/TR− (chained)", "Green: Reader 1 D1/CLK/TR+ (chained)", "Red: DPS1 + 12 VDC", "Black: DPS1 − 12 VDC"]);
  });

  it("a plain LP1502 Model keeps the LP1502", () => {
    expect(panelJob(manchester("LP1502") as never).builds[0]!.boards.map((b) => b.product.model)).toEqual(["LP1502"]);
    expect(panelJob(manchester("MP1502") as never).builds[0]!.boards.map((b) => b.product.model)).toEqual(["MP1502"]);
  });

  it("a panel with wired doors too keeps the Trove2M2 and its lock supply, the gateways still on one port", () => {
    const doc = doorJob("LP1502", [["block-cr", 2], ["block-cr", 3], ["block-cr", 10, "M10"], ["block-cr", 11, "C3"], ["block-cr", 13, "M10"], ["block-cr", 14, "C3"]]);
    const build = panelJob(doc as never).builds[0]!;
    expect(build.enclosure?.model).toBe("Trove2M2");
    expect(build.supplies.some((s) => s.role === "lock")).toBe(true);
    // Two wired doors and the gateway bus: three ports, so an LP1502 and an MR52.
    expect(build.boards.map((b) => b.product.model)).toEqual(["LP1502", "MR52"]);
    expect(build.landings.filter((l) => l.door.gateway).map((l) => [l.board?.position, l.port])).toEqual([["A", 1], ["A", 1]]);
    expect(build.landings.filter((l) => !l.door.gateway).every((l) => !(l.board?.position === "A" && l.port === 1))).toBe(true);
  });
});

describe("each gateway with its own count and reach", () => {
  it("six LE locks on one GWE are too many: a GWE serves 5", () => {
    const doc = doorJob("LP1502", [["block-cr", 3, "M10"], ...[1, 2, 3, 4, 5, 6].map((i): Drop => ["block-cr", 3 + i, "C3"])]);
    expect(texts(doc)).toMatch(/Too many locks: 6 wireless locks talk to .*, and a GWE serves 5 \(Schlage ENGAGE GWE data sheet 110842\)\. Add another Type M10 gateway/);
  });

  it("an LE lock never pairs with a PIM, and says it needs a GWE within 30 ft", () => {
    const doc = doorJob("LP1502", [["block-cr", 10, "M4"], ["block-cr", 11, "C3"], ["block-cr", 12, "C1"]]);
    const build = panelJob(doc as never).builds[0]!;
    expect(build.wireless.map((w) => w.door.typical?.number)).toEqual([1]);
    expect(texts(doc)).toMatch(/No gateway: .* has a wireless lock, and no GWE \(Type M10\) is on its floor\. Put a Type M10 gateway within 30 ft of the door/);
  });

  it("an AD lock with no PIM asks for an M4 within 200 ft", () => {
    const doc = doorJob("LP1502", [["block-cr", 10, "M10"], ["block-cr", 12, "C1"]]);
    expect(texts(doc)).toMatch(/no PIM400-485 \(Type M4\) is on its floor\. Put a Type M4 gateway within 200 ft/);
  });
});

describe("a PIM400-1501 is its own controller", () => {
  it("its AD locks pair with it, and it takes no panel port", () => {
    let doc = doorJob("LP1502", [["block-cr", 2], ["block-cr", 10, "M4"], ["block-cr", 12, "C1"]]);
    // South Amboy's M2: the PIM400-485 Typical with the PIM400-1501 named on it (an LP1501 inside, PoE).
    doc = {
      ...doc,
      typicals: doc.typicals.map((t) => (t.id !== "job-M4" ? t : { ...t, wiring: { ...t.wiring!, parts: t.wiring!.parts.map((p) => ({ ...p, productId: "Schlage PIM400-1501", keyText: "Schlage, Wireless Panel Interface Module with LP1501, PoE, PIM400-1501" })) } })),
    };
    const job = panelJob(doc as never);
    expect(job.builds[0]!.landings.some((l) => l.door.gateway)).toBe(false);
    expect(job.ownGateway?.map((w) => w.door.typical?.number)).toEqual([1]);
    expect(texts(doc)).not.toMatch(/No gateway|No port/);
    expect(landingWords(job, job.ownGateway![0]!.door.id)).toMatch(/a PIM400-1501 that is its own controller on the network/);
  });
});

describe("I01 lists a wireless door under its gateway's panel", () => {
  it("not under the ACP nearest the lock (Hillsdale GGW, gap 9)", () => {
    let doc = doorJob("LP1502", [["block-acp", 14], ["block-cr", 2, "M4"], ["block-cr", 3, "C1"]]);
    const set = (tag: string, key: string, value: string) => (doc = applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: key as never, value } }));
    const second = doc.devices.filter((d) => d.blockId === "block-acp")[1]!.name;
    const gateway = doc.devices.find((d) => d.typical?.kind === "ref" && d.typical.typicalId === "job-M4")!.name;
    const lock = doc.devices.find((d) => d.typical?.kind === "ref" && d.typical.typicalId === "job-C1")!.id;
    set(second, "model", "LP1502");
    set(gateway, "panel", second);
    const rows = setScheduleOf(doc as never, "access").groups.flatMap((g) => g.rows);
    const row = rows.find((r) => r.deviceIds.includes(lock))!;
    expect(row.cells[1]).toBe(second);
    expect(row.cells[5]).toBe(gateway);
  });
});

describe("every gateway shows its own reach", () => {
  it("library M4 (words only in its key row) reaches 200 ft, M10 30 ft", async () => {
    const { deviceCoverage } = await import("../src/document/range-resolve.ts");
    const doc = doorJob("LP1502", [["block-cr", 10, "M4"], ["block-cr", 12, "M10"]]);
    const of = (id: string) => deviceCoverage(doc as never, doc.devices.find((d) => d.typical?.kind === "ref" && d.typical.typicalId === id)!)!;
    expect([of("job-M4").reachFt, of("job-M4").base?.source]).toEqual([200, "Schlage data sheet 104447: 200 ft through normal walls"]);
    expect(of("job-M10").reachFt).toBe(30);
  });
});

describe("Schlage door parts in the library (St Leos, gap 5)", () => {
  it("M420P, SCAN II and 623RD-EX are library parts whose rows read Schlage and the model", async () => {
    const { builtinLibraryParts, BUILTIN_A5 } = await import("../src/document/typicals-builtin-wiring.ts");
    const { rowWords } = await import("../src/document/typical-actions.ts");
    const parts = builtinLibraryParts().filter((p) => p.id.startsWith("schlage-") && p.id !== "schlage-mt11");
    expect(parts.map((p) => rowWords(p.part)).map((r) => [r.maker, r.partNumber])).toEqual([["Schlage", "M420P"], ["Schlage", "SCAN-2W"], ["Schlage", "623RD-EX"]]);
    // Swapped in for A5's REX sensor, the Typical still draws clean.
    const lib = builtinTypicalsLibrary();
    let doc = applyAction({ document: newProjectDocument({ name: "Swap" }), action: { type: "copyLibraryTypical", typical: BUILTIN_A5, cableTypes: lib.cableTypes, id: "a5" } });
    const rex = doc.typicals.find((t) => t.id === "a5")!.wiring!.parts.find((p) => p.kind === "rex")!;
    doc = applyAction({ document: doc, action: { type: "editTypicalWiring", typicalId: "a5", edit: { op: "replacePart", part: rex.id, with: parts[1]!.part } } });
    const out = generateTypical(doc.typicals.find((t) => t.id === "a5")!.wiring!);
    expect(out.report.conflicts).toEqual([]);
  });
});
