import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * Blind test 3 job 02, East Rockaway HS/MS wireless locks, round 2 (KAL-612 fixes 50):
 * /mnt/project-files/blind-test-3/02-east-rockaway-door-locks/plot-result-2/gaps.md. Gateways past a moved one follow it,
 * the drop check names the lowest gateway and its fix, the Door Schedule reads a chained leg, alike panels share a Type,
 * and `gateway place` hangs gateways by the doors and names each one's closet and panel.
 */

type Spot = readonly [number, number];

/** ACPs at `panels`, and Schlage PIM400-485 gateways (M4) each with the C1 locks given beside it. */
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
const route = (doc: PlotDocument, points: readonly Spot[]): PlotDocument =>
  applyAction({ document: doc, action: { type: "drawPathway", sheetId: sheetOf(doc), kind: "homeRun", points: points.map(([xIn, yIn]) => ({ xIn, yIn })) } as never });
const pin = (doc: PlotDocument, tag: string, port: number): PlotDocument =>
  applyAction({ document: doc, action: { type: "setPanelPort", doorId: doc.devices.find((d) => d.name === tag)!.id, board: "A", port } as never });
const scaled = (doc: PlotDocument, label = '1" = 40\'-0"'): PlotDocument => applyAction({ document: doc, action: { type: "setDrawingScale", sheetId: sheetOf(doc), label } as never });
const busOf = (doc: PlotDocument, panel = 0) =>
  panelJob(doc as never).builds[panel]!.landings.filter((l) => l.pimBus !== undefined).sort((a, b) => a.port - b.port || a.pimBus! - b.pimBus!).map((l) => `${l.door.lead.name}@${l.port}.${l.pimBus}`);

describe("a gateway moved to Reader 2 takes the gateways past it on the route (bug 1)", () => {
  // Route order out from the panel: GW-1-02 (4 in), GW-1-03 (8 in), GW-1-01 (12 in).
  const doc = route(pimJob({ gateways: [{ at: [12, 1.2], locks: 1 }, { at: [4, 1.2], locks: 1 }, { at: [8, 1.2], locks: 1 }] }), [[1, 1], [13, 1]]);

  it("moves GW-1-01 with GW-1-03", () => {
    expect(busOf(pin(doc, "GW-1-03", 2))).toEqual(["GW-1-02@1.1", "GW-1-03@2.1", "GW-1-01@2.2"]);
  });

  it("keeps one he pins to Reader 1 there", () => {
    expect(busOf(pin(pin(doc, "GW-1-03", 2), "GW-1-01", 1))).toEqual(["GW-1-02@1.1", "GW-1-01@1.2", "GW-1-03@2.1"]);
  });
});

describe("the drop warning names the lowest gateway, its real figure and the fix (bug 2, item 5)", () => {
  // As fixes 46: three 160 ft hops of 18 AWG at 0.75, 0.5 and 0.25 A. GW-1-03 sees 9.4 V, GW-1-04 less.
  const chain = () => scaled(pimJob({ gateways: [{ at: [3, 4], locks: 2 }, { at: [11, 4], locks: 1 }, { at: [19, 4], locks: 1 }, { at: [27, 4], locks: 1 }] }));
  const drops = async (doc: PlotDocument) => (await import("../src/document/systems/index.ts")).systemChecks(doc as never).filter((f) => f.key.startsWith("access:gatewaydrop"));

  it("gives the lowest gateway's volts to two places and a supply for the first low one", async () => {
    const [drop] = await drops(chain());
    expect(drop!.hint).toMatch(/^The lowest is GW-1-04, at 8\.93 V\. /);
    expect(drop!.hint).toContain('give GW-1-03 its own 12 VDC supply beside it, and run only the RS-485 pair on from the panel (Allegion diagram 113237). Set Lock Power to "at door" on it (plot device set <job> GW-1-03 --lockPower "at door"), and Plot buys an Altronix AL175ULX for it.');
  });

  it("offers Reader 2 when moving the far gateways there clears both buses", async () => {
    const [drop] = await drops(chain());
    expect(drop!.hint).toContain('Move GW-1-03 to Reader 2 (plot panel port <job> GW-1-03 --board A --port "Reader 2"), and the gateway after it goes too. Both buses then pass.');
  });

  it("prints the hint after the warning on Issue and job check", async () => {
    const { systemFindingText } = await import("../src/document/systems/index.ts");
    const [drop] = await drops(chain());
    expect(systemFindingText(drop!)).toBe(`Access control: ${drop!.text} ${drop!.hint}`);
  });

  it("reads 9.47 V, not 9.5 V, when a tenth would round up to the limit", async () => {
    const { voltsText } = await import("../src/document/systems/gateway-drop-check.ts");
    expect([voltsText(9.47, 9.5), voltsText(9.4, 9.5), voltsText(8.46, 9.5)]).toEqual(["9.47", "9.4", "8.5"]);
  });

  it("clears once the low gateway has its own supply, and the BOM buys it", async () => {
    const { bomSchedule } = await import("../src/document/set-schedules/bom.ts");
    const fixed = set(chain(), "GW-1-03", "lockPower", "at door");
    expect(await drops(fixed)).toEqual([]);
    const rows = bomSchedule(fixed as never).groups.flatMap((g) => g.rows.map((r) => r.cells.join(" | ")));
    expect(rows.filter((row) => /AL175ULX/.test(row) && /Wireless Lock Gateway/.test(row))).toHaveLength(1);
    expect(rows.find((row) => /AL175ULX/.test(row) && /Wireless Lock Gateway/.test(row))).toMatch(/\| 1 \|/);
  });
});

describe("the Door Schedule reads a chained gateway's leg, as the Cable Schedule does (bug 3)", () => {
  it("gives GW-1-02 its leg from GW-1-01, not a home run", async () => {
    const { scheduleRowsOf } = await import("../src/document/schedule.ts");
    const { cableRunsOf } = await import("../src/document/set-schedules/cable.ts");
    const doc = scaled(route(pimJob({ gateways: [{ at: [4, 1.2], locks: 1 }, { at: [12, 1.2], locks: 1 }] }), [[1, 1], [13, 1]]));
    const gw2 = doc.devices.find((d) => d.name === "GW-1-02")!;
    const leg = cableRunsOf(doc as never).find((run) => run.deviceId === gw2.id && run.feed)!;
    const row = scheduleRowsOf(doc as never, "door").find((one) => one.tag === "GW-1-02")!;
    expect(leg.pathway).toMatch(/chained from GW-1-01/);
    expect([row.cableLength, row.pathway]).toEqual([`${leg.feet} ft`, leg.pathway]);
  });
});

describe("two alike panels with a bus on each reader port share one Panel Type (bug 4)", () => {
  const two = () => {
    let doc = pimJob({ panels: [[1, 1], [1, 20]], gateways: [{ at: [4, 1.2], locks: 1 }, { at: [8, 1.2], locks: 1 }, { at: [4, 20.2], locks: 1 }, { at: [8, 20.2], locks: 1 }] });
    doc = pin(doc, "GW-1-02", 2);
    return pin(doc, "GW-1-04", 2);
  };

  it("gives ACP-1-01 and ACP-1-02 one Type, and one note that names no one panel's gateways", async () => {
    const { panelNotes } = await import("../src/document/panel-layout/notes.ts");
    const job = panelJob(two() as never);
    expect(job.types.map((t) => t.builds.map((b) => b.panel.tag))).toEqual([["ACP-1-01", "ACP-1-02"]]);
    const notes = panelNotes(job.builds[0]!, job.types[0]!.builds);
    expect(notes.filter((n) => /wireless lock gateways/.test(n))).toEqual([
      "On each panel, the wireless lock gateways on board A's Reader 1 and board A's Reader 2 share one RS-485 bus a port, chained in the order the Termination Schedule lists them, each at its own address. Each takes 12 VDC from DPS1. Land the shield at the panel only.",
    ]);
    expect(notes.some((n) => /Mercury prints no door roles/.test(n))).toBe(false);
  });
});

describe("gateway place hangs each gateway by its doors and names its closet and panel (items 6 and 7)", () => {
  /** Locks only: the gateways pimJob made taken off, the plan at 1" = 40'. */
  const locksOnly = (doc: PlotDocument) => {
    const s = scaled(doc);
    return { ...s, devices: s.devices.filter((d) => !d.name.startsWith("GW-")) };
  };
  const plan = async (doc: PlotDocument, most?: number) => (await import("../src/document/gateway-plan.ts")).planGateways(doc, undefined, { most });

  it("puts the gateway at a door, not in the middle of the rooms the locks ring", async () => {
    // Locks on three sides of a block of rooms: their middle is inside the block.
    const doc = locksOnly(pimJob({ gateways: [{ at: [4, 4], locks: 3 }, { at: [10, 4], locks: 3 }, { at: [7.6, 9], locks: 1 }] }));
    const [one] = (await plan(doc)).placed;
    const locks = doc.devices.filter((d) => d.name.startsWith("CR-")).map((d) => (d.placement.kind === "placed" ? `${Math.round(d.placement.xIn * 100) / 100},${Math.round((d.placement.yIn - 0.3) * 100) / 100}` : ""));
    expect(locks).toContain(`${one!.at.xIn},${one!.at.yIn}`);
  });

  it("loads at most the locks he gives with --locks, and notes a PIM at its 16", async () => {
    const doc = locksOnly(pimJob({ gateways: [{ at: [6, 4], locks: 16 }] }));
    expect((await plan(doc, 8)).placed.map((g) => g.locks.length)).toEqual([8, 8]);
    // App words name no customer or job (Hillsdale GGW stays in the code comment; owner OK 2026-12-02).
    expect((await plan(doc)).notes.join(" ")).toMatch(/takes 16 locks, the most it serves .* Most designs load about 4 locks on a PIM\. Run again with --locks 8 to split it\./);
  });

  it("names the nearest closet and its panel, and asks for a panel in a closet that has none", async () => {
    let doc = pimJob({ panels: [[1, 4.2]], gateways: [{ at: [2, 4], locks: 2 }, { at: [26, 4], locks: 2 }] });
    for (const [name, x] of [["WC1", 1], ["WC7", 26]] as const) {
      doc = applyAction({ document: doc, action: { type: "addCloset", closet: { buildingFloor: 1, name, room: name } } as never });
      const closet = doc.closets!.at(-1)!;
      doc = applyAction({ document: doc, action: { type: "placeClosetSpot", closetId: closet.id, sheetId: sheetOf(doc), at: { xIn: x, yIn: 6 } } as never });
    }
    doc = set(doc, "ACP-1-01", "location", "WC1");
    const result = await plan(locksOnly(doc));
    expect(result.placed.map((g) => [g.closet, g.panel ?? ""])).toEqual([["WC1", "ACP-1-01"], ["WC7", ""]]);
    // App words name no customer or job (East Rockaway stays in the code comment; owner OK 2026-12-02).
    expect(result.notes).toContain("WC7 is the nearest closet to 1 gateway (2 locks) and has no panel. Put an ACP in WC7 (plot device add <job> --block ACP --sheet B01 --location WC7 ...), so its gateways run a short bus from there. A controller in each closet that serves locks keeps each bus short.");
  });
});
