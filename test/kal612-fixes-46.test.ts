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
