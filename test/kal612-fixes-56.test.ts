import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * Blind test 3 job 02, East Rockaway HS/MS wireless locks, round 3 (KAL-612 fixes 56):
 * /mnt/project-files/blind-test-3/02-east-rockaway-door-locks/plot-result-3/gaps.md. A gateway on its own supply
 * (Lock Power "at door") powers the gateways after it everywhere, not only in the BOM and the drop check; the supply
 * gets its battery and its labor, the plan marks it, M01 says where the PIM's power lands, the drop hint leads with the
 * lowest gateway, and a closet nearer the gateways with no panel gets a hint.
 */

type Spot = readonly [number, number];

/** ACPs at `panels` (LP1502), and Schlage PIM400-485 gateways (M4) each with the C1 locks given beside it. */
function pimJob(opts: { panels?: readonly Spot[]; gateways: readonly { at: Spot; locks: number }[] }): PlotDocument {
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
  for (const at of opts.panels ?? [[1, 1]]) drop("block-acp", at);
  for (const gateway of opts.gateways) {
    drop("block-gw", gateway.at, "M4");
    for (let i = 0; i < gateway.locks; i += 1) drop("block-cr", [gateway.at[0] + 0.6 * i - 0.6, gateway.at[1] + 1], "C1");
  }
  for (const panel of doc.devices.filter((d) => d.name.startsWith("ACP-"))) doc = set(doc, panel.name, "model", "LP1502");
  return doc;
}

const set = (doc: PlotDocument, tag: string, field: string, value: string): PlotDocument =>
  applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: field as never, value } });
const sheetOf = (doc: PlotDocument) => doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
const scaled = (doc: PlotDocument): PlotDocument => applyAction({ document: doc, action: { type: "setDrawingScale", sheetId: sheetOf(doc), label: '1" = 40\'-0"' } as never });
const addCloset = (doc: PlotDocument, name: string, at: Spot): PlotDocument => {
  let out = applyAction({ document: doc, action: { type: "addCloset", closet: { buildingFloor: 1, name, room: name } } as never });
  const closet = out.closets!.at(-1)!;
  out = applyAction({ document: out, action: { type: "placeClosetSpot", closetId: closet.id, sheetId: sheetOf(out), at: { xIn: at[0], yIn: at[1] } } as never });
  return out;
};

// As fixes 46 and 50: four PIMs 160 ft apart on Reader 1. GW-1-03 gets its own supply, which also feeds GW-1-04.
const chain = () => scaled(pimJob({ gateways: [{ at: [3, 4], locks: 2 }, { at: [11, 4], locks: 1 }, { at: [19, 4], locks: 1 }, { at: [27, 4], locks: 1 }] }));
const supplied = () => set(chain(), "GW-1-03", "lockPower", "at door");
const cells = async (doc: PlotDocument, schedule: "cable" | "access", tag: string, column: string): Promise<string> => {
  const table = schedule === "cable" ? (await import("../src/document/set-schedules/cable.ts")).cableSchedule(doc as never) : (await import("../src/document/set-schedules/access.ts")).accessSchedule(doc as never);
  const at = table.columns.findIndex((c) => c.header === column);
  const id = doc.devices.find((d) => d.name === tag)!.id;
  const row = table.groups.flatMap((g) => g.rows).find((r) => r.deviceIds.includes(id))!;
  return row.cells[at]!;
};

describe("a gateway on its own supply powers the gateways after it everywhere (bug 1)", () => {
  it("marks each gateway on the bus with the supply it runs on", () => {
    const build = panelJob(supplied() as never).builds[0]!;
    expect(build.landings.filter((l) => l.pimBus !== undefined).map((l) => `${l.door.name}:${l.localPower ? `${l.localPower.tag}${l.localPower.here ? " here" : ""}` : "DPS1"}`)).toEqual([
      "GW-1-01:DPS1", "GW-1-02:DPS1", "GW-1-03:Supply at GW-1-03 here", "GW-1-04:Supply at GW-1-03",
    ]);
    expect(build.gatewaySupplies?.map((s) => [s.tag, s.product.model, s.feeds.map((d) => d.name), s.batteries.map((b) => `${b.volts} V ${b.ah} Ah`)])).toEqual([["Supply at GW-1-03", "AL175ULX", ["GW-1-03", "GW-1-04"], ["12 V 6 Ah"]]]);
  });

  it("leaves a job with no gateway supply as it was", () => {
    const build = panelJob(chain() as never).builds[0]!;
    expect(build.gatewaySupplies).toBeUndefined();
    expect(build.landings.some((l) => l.localPower)).toBe(false);
  });

  it("lands the power pair on that supply in the Cable Schedule, and cuts it back toward the panel", async () => {
    const doc = supplied();
    expect(await cells(doc, "cable", "GW-1-02", "Terminations")).toContain("Red: DPS1 + 12 VDC");
    expect(await cells(doc, "cable", "GW-1-03", "Terminations")).toContain("Red: Not landed: GW-1-03 runs on its own supply, Black: Not landed: GW-1-03 runs on its own supply");
    expect(await cells(doc, "cable", "GW-1-04", "Terminations")).toContain("Red: Supply at GW-1-03 + 12 VDC, Black: Supply at GW-1-03 − 12 VDC");
  });

  it("names the supply in the Point Schedule's Device Power Terminations", async () => {
    const doc = supplied();
    expect(await cells(doc, "access", "GW-1-02", "Device Power Terminations")).toMatch(/-DPS1$/);
    expect(await cells(doc, "access", "GW-1-03", "Device Power Terminations")).toMatch(/-Supply at GW-1-03$/);
    expect(await cells(doc, "access", "GW-1-04", "Device Power Terminations")).toMatch(/\(L6-RED\/BLA\)-Supply at GW-1-03$/);
    expect(await cells(doc, "access", "GW-1-03", "Access Control Board Terminations")).not.toMatch(/Not landed|DPS1/);
  });

  it("takes those gateways off DPS1 in H01's Power Budget and gives the supply its own row and standby", async () => {
    const { powerBudget } = await import("../src/document/panel-layout/budget.ts");
    const { standbyRows, batteriesText } = await import("../src/document/panel-layout/standby.ts");
    const build = panelJob(supplied() as never).builds[0]!;
    const rows = powerBudget(build);
    const board = rows.find((r) => r.supply.startsWith("DPS1"))!;
    expect(board.loads.filter((l) => l.hub).map((l) => l.door)).toEqual(["GW-1-01", "GW-1-02"]);
    expect(rows.find((r) => r.supply === "Supply at GW-1-03")).toMatchObject({ product: "Altronix AL175ULX", totalMa: 500, capacityMa: 1750 });
    const standby = standbyRows(build)!.find((r) => r.set.supplies.includes("Supply at GW-1-03"))!;
    expect([batteriesText(standby.set.batteries), standby.loadMa, Math.round(standby.hours!)]).toEqual(["12 V 6 Ah", 500, 12]);
  });

  it("says on H01 which gateways the supply feeds", async () => {
    const { panelNotes } = await import("../src/document/panel-layout/notes.ts");
    const notes = panelNotes(panelJob(supplied() as never).builds[0]!);
    expect(notes).toContain("Except: GW-1-03 takes 12 VDC from its own supply beside it (Altronix AL175ULX, 12 V 6 Ah battery), and so does GW-1-04 after it. Run only the RS-485 pair to GW-1-03; land its Red and Black on that supply. Give the supply a 120 VAC outlet.");
  });

  it("marks the gateway PS on the plan, and the Legend says so", async () => {
    const { deviceSymbol, parseSymbolKey, symbolWords } = await import("../src/document/plan-symbols.ts");
    const { findBlock } = await import("../src/document/device.ts");
    const doc = supplied();
    const key = (tag: string) => { const d = doc.devices.find((one) => one.name === tag)!; return deviceSymbol(doc as never, d, findBlock(doc.stencil, d.blockId)!); };
    expect(parseSymbolKey(key("GW-1-03")).marks?.t2).toBe("PS");
    expect(symbolWords(key("GW-1-03"))).toMatch(/own power supply/);
    expect(parseSymbolKey(key("GW-1-04")).marks?.t2 ?? "").toBe("");
  });
});

describe("the gateway supply gets its battery and its labor (bug 2)", () => {
  it("buys one 12 V 6 Ah battery with each gateway supply", async () => {
    const { bomSchedule } = await import("../src/document/set-schedules/bom.ts");
    const rows = (doc: PlotDocument) => bomSchedule(doc as never).groups.flatMap((g) => g.rows.map((r) => r.cells.join(" | ")));
    const battery = rows(supplied()).filter((row) => /12 V 6 Ah.*Wireless Lock Gateway's power supply/.test(row));
    expect(battery).toHaveLength(1);
    expect(battery[0]).toMatch(/\| 1 \|/);
    expect(rows(chain()).some((row) => /Wireless Lock Gateway's power supply/.test(row))).toBe(false);
  });

  it("gives each gateway supply the closet row's 1.75 h at the head-end rate", async () => {
    const { laborEstimate } = await import("../src/document/labor/estimate.ts");
    const line = laborEstimate(supplied()).lines.find((one) => one.rate === "ac.gateway.supply");
    expect([line?.qty, line?.hours, line?.dollarsPerHour, line?.devices]).toEqual([1, 1.75, 250, ["GW-1-03"]]);
    expect(line?.source).toMatch(/C25/);
    expect(laborEstimate(chain()).lines.some((one) => one.rate === "ac.gateway.supply")).toBe(false);
  });
});

describe("M01 says where the PIM's power lands, as the Cable Schedule does (bug 4)", () => {
  it("adds the board supply note, and the gateway supply note when there is one", async () => {
    const { typicalAsPrinted } = await import("../src/document/detail-sheets.ts");
    const notes = (doc: PlotDocument) => typicalAsPrinted(doc as never, doc.typicals.find((t) => t.id === "job-M4")!).notes;
    expect(notes(chain())[5]).toBe("6. Land each PIM's Red and Black on the panel's 12 VDC board supply (DPS1), not on the reader port's VO and GND: a reader port gives 300 mA at most (Mercury LP1502 data sheet), and each PIM draws 250 mA.");
    expect(notes(chain())).toHaveLength(6);
    expect(notes(supplied())[6]).toBe("7. GW-1-03 has its own 12 VDC supply beside it (Altronix AL175ULX with a 12 V battery, on a 120 VAC outlet). Land its Red and Black there, and run only White and Green on toward the panel. The gateways after it on the bus take 12 VDC from that supply.");
  });
});

describe("the drop hint leads with the lowest gateway and offers a nearer panel (bug 4, gap 1)", () => {
  const drops = async (doc: PlotDocument) => (await import("../src/document/systems/index.ts")).systemChecks(doc as never).filter((f) => f.key.startsWith("access:gatewaydrop"));

  it("says the first low gateway is only the first one under the limit", async () => {
    const [drop] = await drops(chain());
    expect(drop!.hint).toMatch(/^The lowest is GW-1-04, at 8\.93 V\. GW-1-03 is only the first one under 9\.5 V\. /);
  });

  it("ends with a panel in a nearer closet, naming one when the plan has it", async () => {
    expect((await drops(chain()))[0]!.hint).toMatch(/ Or put a panel in a closet nearer the far gateways, so they run a short bus from there\.$/);
    const [drop] = await drops(addCloset(chain(), "WC7", [27, 6]));
    expect(drop!.hint).toMatch(/so they run a short bus from there \(WC7 is nearer them and has none\)\.$/);
  });
});

describe("job check hints at a panel in a closet nearer the gateways (gap 1)", () => {
  const hint = async (doc: PlotDocument) => (await import("../src/document/gateway-closet-hint.ts")).gatewayClosetHint(doc);

  // The panel in WC1 at its spot, so every gateway homes there.
  const inWc1 = (doc: PlotDocument) => set(addCloset(doc, "WC1", [1, 1]), "ACP-1-01", "location", "WC1");

  it("names a closet with no panel much nearer a gateway than its panel", async () => {
    expect(await hint(addCloset(inWc1(supplied()), "WC7", [27, 6]))).toBe("WC7 has no panel, and GW-1-03 and GW-1-04 are about 160 ft from it, and at least 335 ft from ACP-1-01. Put an ACP in WC7 (plot device add <job> --block ACP --sheet B01 --location WC7 ...), so they run a short bus from there. A controller in each closet that serves locks keeps each bus short.");
  });

  it("asks for a nearer closet when a gateway runs far down the chain and none is known", async () => {
    // GW-1-01's run to WC1, then three 160 ft hops: about 570 ft down the chain to GW-1-04, past 500 ft.
    expect(await hint(inWc1(supplied()))).toBe("GW-1-04 is about 570 ft of cable down the gateway chain from ACP-1-01. If a closet is nearer it, add that closet (plot closet add) and put an ACP there, so its gateways run a short bus from there.");
  });

  it("says nothing on a short bus", async () => {
    expect(await hint(scaled(pimJob({ gateways: [{ at: [3, 4], locks: 1 }, { at: [5, 4], locks: 1 }] })))).toBeNull();
  });
});

describe("panel port names the Device it moves, a gateway as well as a door (bug 4)", () => {
  it("reads Move GW-1-03 to a port, not Move door to a port", async () => {
    const { historyLabel, nameTheStep } = await import("../src/document/history.ts");
    const doc = chain();
    const action = { type: "setPanelPort", doorId: doc.devices.find((d) => d.name === "GW-1-03")!.id, board: "A", port: 2 } as never;
    const next = applyAction({ document: doc, action });
    expect(nameTheStep(historyLabel(action)!, action, doc, next)).toBe("Move GW-1-03 to a port");
    const back = { type: "setPanelPort", doorId: doc.devices.find((d) => d.name === "GW-1-03")!.id, board: null, port: null } as never;
    expect(nameTheStep(historyLabel(back)!, back, next, applyAction({ document: next, action: back }))).toBe("Give GW-1-03 back to Plot's port");
  });
});
