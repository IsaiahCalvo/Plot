import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { laborEstimate } from "../src/document/labor/estimate.ts";

/**
 * Blind test 3 job 02, East Rockaway HS/MS wireless locks (KAL-612 fixes 46): items 7 to 10 of
 * /mnt/project-files/blind-test-3/round-1-summary.md. Labor counted gateways as doors; Mercury PIM buses; the
 * chain's order and split; licenses; voltage drop down a PIM chain; the M4 notes on a Mercury panel.
 */

type Spot = readonly [number, number];

/** An ACP at `panel`, and Schlage PIM400-485 gateways (M4) each with the C1 locks given beside it. */
export function pimJob(opts: { model?: string; panel?: Spot; gateways: readonly { at: Spot; locks: number }[]; scale?: boolean }): PlotDocument {
  const lib = builtinTypicalsLibrary();
  let doc = newProjectDocument({ name: "Wireless" });
  const sheet = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  const copy = (code: string) => {
    const id = `job-${code}`;
    if (!doc.typicals.some((t) => t.id === id)) doc = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: lib.typicals.find((t) => typicalCode(t) === code)!, cableTypes: lib.cableTypes, id } });
    return id;
  };
  const drop = (block: string, [x, y]: Spot, code?: string) => {
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: sheet, blockId: block, xIn: x, yIn: y } });
    if (!code) return;
    const id = doc.devices.at(-1)!.id;
    const typicalId = copy(code);
    doc = applyAction({ document: doc, action: { type: "setDeviceTypical", deviceIds: [id], value: { kind: "ref", typicalId } } });
  };
  drop("block-acp", opts.panel ?? [1, 1]);
  for (const gateway of opts.gateways) {
    drop("block-gw", gateway.at, "M4");
    for (let i = 0; i < gateway.locks; i += 1) drop("block-cr", [gateway.at[0] + 0.6 * i - 0.6, gateway.at[1] + 1], "C1");
  }
  return applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === "ACP-1-01")!.id, field: "model" as never, value: opts.model ?? "LP1502" } });
}

describe("labor counts a wireless lock gateway as a gateway, not a door (item 7)", () => {
  const doc = pimJob({ gateways: [{ at: [4, 4], locks: 3 }, { at: [8, 4], locks: 2 }] });
  const labor = laborEstimate(doc);
  const line = (rate: string) => labor.lines.find((one) => one.rate === rate);

  it("gives each gateway EDC's C30 rows, install and wiring, and none of a door's", () => {
    expect([line("ac.gateway")?.qty, line("ac.gateway")?.hours, line("ac.gateway")?.dollarsPerHour]).toEqual([2, 5, 250]);
    expect([line("ac.gateway.wiring")?.qty, line("ac.gateway.wiring")?.hours, line("ac.gateway.wiring")?.dollarsPerHour]).toEqual([2, 5, 180]);
    expect(line("ac.gateway")?.source).toMatch(/East Rockaway.*C30/);
    for (const rate of ["ac.door.new", "ac.side.interior", "ac.lock.wireless"]) expect(line(rate)?.devices.some((tag) => /^GW-/.test(tag))).toBe(false);
    expect(line("ac.wire.new")).toBeUndefined();
  });

  it("counts each gateway's RS-485 run as a shielded run (C33)", () => {
    expect([line("ac.wire.shielded")?.qty, line("ac.wire.shielded")?.hours]).toEqual([2, 4]);
  });

  it("counts each wireless lock as an interior door with C32's 0.33 h and no reader rows", () => {
    expect(line("ac.door.new")?.qty).toBe(5);
    expect(line("ac.side.interior")?.qty).toBe(5);
    expect(line("ac.side.monitor")).toBeUndefined();
    expect(line("ac.lock.wireless")?.qty).toBe(5);
    expect([line("ac.wireless.door")?.qty, line("ac.wireless.door")?.hours]).toEqual([5, 1.65]);
    expect(line("ac.reader.new")).toBeUndefined();
    // Five doors on the head end (J2) and set-up: the two gateways are not doors.
    expect(line("ac.system.new")?.qty).toBe(5);
    expect(line("ac.setup.mercury.door")?.qty).toBe(5);
  });

  it("lands every lock on its gateway", () => {
    expect(panelJob(doc as never).builds[0]!.wireless).toHaveLength(5);
  });
});

const sheetOf = (doc: PlotDocument) => doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
const route = (doc: PlotDocument, points: readonly Spot[]): PlotDocument =>
  applyAction({ document: doc, action: { type: "drawPathway", sheetId: sheetOf(doc), kind: "homeRun", points: points.map(([xIn, yIn]) => ({ xIn, yIn })) } as never });
const busOf = (doc: PlotDocument) =>
  panelJob(doc as never).builds[0]!.landings.filter((l) => l.pimBus !== undefined).sort((a, b) => a.port - b.port || a.pimBus! - b.pimBus!).map((l) => `${l.door.lead.name}@${l.port}.${l.pimBus}`);

describe("the gateway chain follows the drawn route and can split over two reader ports (item 9)", () => {
  // Tag order is far, near, middle: GW-1-01 at 12 in, GW-1-02 at 4 in, GW-1-03 at 8 in from the panel.
  const plain = pimJob({ gateways: [{ at: [12, 1.2], locks: 1 }, { at: [4, 1.2], locks: 1 }, { at: [8, 1.2], locks: 1 }] });

  it("keeps the door order with no route drawn", () => {
    expect(busOf(plain)).toEqual(["GW-1-01@1.1", "GW-1-02@1.2", "GW-1-03@1.3"]);
  });

  it("runs the chain out along the drawn home run, near to far", () => {
    expect(busOf(route(plain, [[1, 1], [13, 1]]))).toEqual(["GW-1-02@1.1", "GW-1-03@1.2", "GW-1-01@1.3"]);
  });

  it("finishes the short branch first at a fork", () => {
    // A trunk east to 12 in, and a short branch north at 4 in to a fourth gateway.
    const doc = route(route(pimJob({ gateways: [{ at: [12, 1.2], locks: 1 }, { at: [4, 1.2], locks: 1 }, { at: [8, 1.2], locks: 1 }, { at: [4.2, 6], locks: 1 }] }), [[1, 1], [13, 1]]), [[4, 1], [4, 6]]);
    expect(busOf(doc)).toEqual(["GW-1-02@1.1", "GW-1-04@1.2", "GW-1-03@1.3", "GW-1-01@1.4"]);
  });

  it("measures a chained leg along the route", async () => {
    const { routeInchesBetween } = await import("../src/document/panel-layout/bus-route.ts");
    const doc = route(route(plain, [[1, 1], [13, 1]]), [[8, 1], [8, 5]]);
    const sheet = doc.sections.find((s) => s.letter === "B")!.sheets[0]!;
    const tag = (name: string) => doc.devices.find((d) => d.name === name)!;
    // 4 in along the trunk, plus the 0.2 in drop from each gateway to it.
    expect(routeInchesBetween(sheet, tag("GW-1-02"), tag("GW-1-03"))).toBeCloseTo(4.4, 5);
  });

  it("lands a gateway pinned to Reader 2 on its own bus there", () => {
    const doc = route(plain, [[1, 1], [13, 1]]);
    const far = doc.devices.find((d) => d.name === "GW-1-01")!;
    const pinned = applyAction({ document: doc, action: { type: "setPanelPort", doorId: far.id, board: "A", port: 2 } as never });
    expect(busOf(pinned)).toEqual(["GW-1-02@1.1", "GW-1-03@1.2", "GW-1-01@2.1"]);
  });

  it("prints one panel note for each bus, naming its reader port", async () => {
    const { panelNotes } = await import("../src/document/panel-layout/notes.ts");
    const doc = route(plain, [[1, 1], [13, 1]]);
    const far = doc.devices.find((d) => d.name === "GW-1-01")!;
    const build = panelJob(applyAction({ document: doc, action: { type: "setPanelPort", doorId: far.id, board: "A", port: 2 } as never }) as never).builds[0]!;
    const notes = panelNotes(build).filter((n) => /wireless lock gateways/.test(n));
    expect(notes.map((n) => n.replace(/ Each takes.*$/, ""))).toEqual([
      "The wireless lock gateways (GW-1-02, GW-1-03) share one RS-485 bus on board A's Reader 1, chained in that order, each at its own address.",
      "The wireless lock gateways (GW-1-01) share one RS-485 bus on board A's Reader 2, chained in that order, each at its own address.",
    ]);
  });

  it("warns past eight gateways on one Mercury reader port and names the other port", async () => {
    const { checkPanel } = await import("../src/document/panel-layout/check.ts");
    const doc = pimJob({ gateways: Array.from({ length: 9 }, (_, i) => ({ at: [2 + i * 1.5, 4] as Spot, locks: 1 })) });
    // Plot puts the ninth on a second controller's Reader 1 (Mercury LP1502: 8 PIMs on one RS-485 port).
    expect(panelJob(doc as never).builds[0]!.landings.filter((l) => l.pimBus !== undefined).map((l) => `${l.board?.position}${l.port}.${l.pimBus}`).at(-1)).toBe("B1.1");
    const ninth = doc.devices.find((d) => d.name === "GW-1-09")!;
    const crowded = applyAction({ document: doc, action: { type: "setPanelPort", doorId: ninth.id, board: "A", port: 1 } as never });
    const texts = checkPanel(panelJob(crowded as never).builds[0]!).map((f) => f.text);
    expect(texts.find((t) => /Too many gateways/.test(t))).toMatch(/9 gateways share Reader 1 .* Mercury multi-drops 8 on one RS-485 port\. Move GW-1-09 to the other reader port, or to another panel\./);
  });
});

describe("a Mercury wireless lock job: power down the chain, licenses, and the M4 words (item 10)", () => {
  const chain = (model?: string) => {
    const doc = pimJob({ model, gateways: [{ at: [3, 4], locks: 2 }, { at: [11, 4], locks: 1 }, { at: [19, 4], locks: 1 }, { at: [27, 4], locks: 1 }] });
    return applyAction({ document: doc, action: { type: "setDrawingScale", sheetId: sheetOf(doc), label: '1" = 40\'-0"' } as never });
  };

  it("warns when the far PIMs on a reader port get under 9.5 V", async () => {
    const { systemChecks } = await import("../src/document/systems/index.ts");
    const drop = systemChecks(chain() as never).filter((f) => f.key.startsWith("access:gatewaydrop"));
    // Three 160 ft hops of 18 AWG carry 0.75, 0.5 and 0.25 A (250 mA a PIM, Schlage 104447): GW-1-03 sees 9.4 V.
    expect(drop.map((f) => f.text)).toEqual([
      "GW-1-03, GW-1-04 get too little power at the end of the gateway chain on ACP-1-01's Reader 1. 4 gateways draw 1 A over 480 ft, so GW-1-03 sees 9.4 V of 12 V. A PIM400-485 needs 9.5 V (Schlage data sheet 104447). Power the far gateways from a supply near them, or move some to another reader port.",
    ]);
  });

  it("says nothing on a short chain", async () => {
    const { systemChecks } = await import("../src/document/systems/index.ts");
    const short = pimJob({ gateways: [{ at: [3, 4], locks: 1 }, { at: [5, 4], locks: 1 }] });
    const scaled = applyAction({ document: short, action: { type: "setDrawingScale", sheetId: sheetOf(short), label: '1" = 40\'-0"' } as never });
    expect(systemChecks(scaled as never).filter((f) => f.key.startsWith("access:gatewaydrop"))).toEqual([]);
  });

  it("buys a software door license per door, the wireless locks, not the gateways", async () => {
    const { licenseLines } = await import("../src/document/set-schedules/bom-licenses.ts");
    const doc = chain();
    const lines = licenseLines(doc as never, doc.devices);
    expect(lines.map((l) => [l.part, l.qty, l.maker])).toEqual([["Door license", 5, "Per quote"]]);
    expect(lines[0]!.description).toMatch(/LenelS2 OnGuard.*part and term per its quote/);
  });

  it("leaves the license to a row he typed", async () => {
    const { licenseLines } = await import("../src/document/set-schedules/bom-licenses.ts");
    const doc = { ...chain(), bomItems: [{ description: "LenelS2 OnGuard reader license", partNumber: "SWG-1300", qty: 5 }] };
    expect(licenseLines(doc as never, doc.devices)).toEqual([]);
  });

  it("prints the M4 notes and home terminals in Mercury words on a Mercury panel", async () => {
    const { typicalAsPrinted } = await import("../src/document/detail-sheets.ts");
    const doc = chain();
    const printed = typicalAsPrinted(doc as never, doc.typicals.find((t) => t.id === "job-M4")!);
    expect(printed.notes[0]).toBe("1. LP1502 Controller Terminations (Reader 1 RS-485 port): L6 White TR−, Green TR+, Red VO, Black GND.");
    expect(printed.notes[4]).toBe("5. The PIM draws 250 mA at 12 or 24 VDC from the panel's reader port. Up to 8 PIMs share one reader port's RS-485 bus (Mercury LP1502 data sheet).");
    expect(printed.notes.join(" ")).not.toMatch(/Verkada|AC12|AC42/);
    expect(printed.wiring?.cables[0]?.homeTerminals).toEqual({ White: "D0/DAT/TR-", Green: "D1/CLK/TR+", Red: "VO", Black: "GND" });
  });

  it("keeps the Verkada words on a Verkada panel, and words he typed", async () => {
    const { typicalAsPrinted } = await import("../src/document/detail-sheets.ts");
    const verkada = chain("AC12");
    expect(typicalAsPrinted(verkada as never, verkada.typicals.find((t) => t.id === "job-M4")!).notes[0]).toMatch(/^1\. Verkada Controller Terminations \(AC12 Reader 1/);
    const doc = chain();
    const typed = doc.typicals.find((t) => t.id === "job-M4")!;
    const mine = { ...typed, notes: ["1. LenelS2 Controller Terminations (LNL-2220 reader port): L6 White TR−, Green TR+."] };
    expect(typicalAsPrinted({ ...doc, typicals: doc.typicals.map((t) => (t.id === mine.id ? mine : t)) } as never, mine).notes).toEqual(mine.notes);
  });
});

describe("plot gateway place puts a gateway where the wireless locks need one (item 8)", () => {
  const locksOnly = () => {
    const doc = pimJob({ gateways: [{ at: [3, 4], locks: 3 }, { at: [28, 4], locks: 2 }] });
    const scaled = applyAction({ document: doc, action: { type: "setDrawingScale", sheetId: sheetOf(doc), label: '1" = 40\'-0"' } as never });
    return { ...scaled, devices: scaled.devices.filter((d) => !d.name.startsWith("GW-")) };
  };

  it("gives each group of locks in reach one PIM, with the job's M4", async () => {
    const { planGateways } = await import("../src/document/gateway-plan.ts");
    const plan = planGateways(locksOnly());
    expect(plan.placed.map((g) => [g.typical, g.model, g.locks.length])).toEqual([["M4", "Schlage PIM400-485", 3], ["M4", "Schlage PIM400-485", 2]]);
    expect(plan.placed[0]!.locks).toEqual(["CR-1-01", "CR-1-02", "CR-1-03"]);
    expect(plan.panels).toEqual(["Mercury: each reader port takes 8 gateways (LP1502 data sheet), so 2 gateways need at least 1 reader port."]);
  });

  it("places none for locks a gateway already reaches", async () => {
    const { planGateways } = await import("../src/document/gateway-plan.ts");
    const doc = pimJob({ gateways: [{ at: [3, 4], locks: 3 }] });
    const scaled = applyAction({ document: doc, action: { type: "setDrawingScale", sheetId: sheetOf(doc), label: '1" = 40\'-0"' } as never });
    expect(planGateways(scaled).placed).toEqual([]);
  });

  it("splits more locks than one PIM serves", async () => {
    const { planGateways } = await import("../src/document/gateway-plan.ts");
    const doc = pimJob({ gateways: [{ at: [6, 4], locks: 18 }] });
    const scaled = applyAction({ document: doc, action: { type: "setDrawingScale", sheetId: sheetOf(doc), label: '1" = 40\'-0"' } as never });
    const plan = planGateways({ ...scaled, devices: scaled.devices.filter((d) => !d.name.startsWith("GW-")) });
    // A PIM400-485 serves up to 16 locks (Schlage data sheet 104447).
    expect(plan.placed.map((g) => g.locks.length)).toEqual([16, 2]);
  });

  it("asks for a scale first", async () => {
    const { planGateways } = await import("../src/document/gateway-plan.ts");
    const doc = pimJob({ gateways: [{ at: [3, 4], locks: 2 }] });
    const plan = planGateways({ ...doc, devices: doc.devices.filter((d) => !d.name.startsWith("GW-")) });
    expect(plan.placed).toEqual([]);
    expect(plan.notes[0]).toMatch(/has 2 wireless locks and no Drawing Scale.*Set its scale first\./);
  });
});
