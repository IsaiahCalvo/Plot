import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { closetsToVerify, noLengths } from "../src/document/issue-checks.ts";
import { withClosets } from "./riser-helpers.ts";

/**
 * KAL-669, blind test 05 (NWR7 paging add-on), gaps 5 and 6. One zone on two floors: the riser drew a home run to
 * each floor, the Cable Schedule gave both the tag ZN-01-01 and named the upper floor's first speaker as fed from a
 * speaker a floor below, the Bill of Materials counted one run, and Issue said that speaker "is on no plan yet".
 */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const set = (doc: PlotDocument, tag: string, field: string, value: string): PlotDocument =>
  act(doc, { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: field as never, value } as PlotAction);

/** Zone 1 has two speakers on floor 1 and three on floor 2. The amplifier is Unplaced, as on an add-on job. */
function twoFloors(): PlotDocument {
  let doc = newProjectDocument({ name: "Two Floor Zone" });
  doc = withClosets(doc, [{ id: "mdf", name: "MDF", floor: 1 }]);
  const first = doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.kind === "plan" && s.buildingFloor === 1)!;
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
  const second = doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.kind === "plan" && s.buildingFloor === 2)!;
  doc = act(doc, { type: "dropDevice", sheetId: first.id, blockId: "block-amp", xIn: 20, yIn: 2 });
  doc = act(doc, { type: "unplaceDevices", deviceIds: [doc.devices.find((d) => d.name.startsWith("AMP"))!.id] });
  for (let n = 0; n < 2; n += 1) doc = act(doc, { type: "dropDevice", sheetId: first.id, blockId: "block-spk", xIn: 4 + n * 3, yIn: 12 });
  for (let n = 0; n < 3; n += 1) doc = act(doc, { type: "dropDevice", sheetId: second.id, blockId: "block-spk", xIn: 4 + n * 3, yIn: 12 });
  const amp = doc.devices.find((d) => d.name.startsWith("AMP"))!.name;
  doc = set(doc, amp, "zone", "1");
  for (const d of doc.devices.filter((one) => one.name.startsWith("SPK"))) doc = set(doc, d.name, "zone", "1 Halls");
  return doc;
}

describe("a zone on two floors runs one line home from each floor", () => {
  const doc = twoFloors();
  const speakers = doc.devices.filter((d) => d.name.startsWith("SPK"));
  const runs = cableRunsOf(doc as never).filter((run) => /^U1/.test(run.code) && speakers.some((d) => d.id === run.deviceId));
  const home = runs.filter((run) => !run.feed);

  it("builds the job the test means: five speakers, two on floor 1 and three on floor 2", () => {
    expect(speakers.map((d) => d.buildingFloor).sort()).toEqual([1, 1, 2, 2, 2]);
    expect(runs).toHaveLength(5);
  });

  it("gives each home run its own tag", () => {
    expect(home).toHaveLength(2);
    expect(new Set(home.map((run) => run.tag)).size).toBe(2);
    expect(home.map((run) => run.tag).sort()).toEqual(["ZN-01-01", "ZN-01-01B"]);
  });

  it("keeps each looped speaker on its own floor's run, fed from a speaker on that floor", () => {
    const floorOf = (name: string) => speakers.find((d) => d.name === name)!.buildingFloor;
    for (const run of runs.filter((one) => one.feed)) {
      expect(floorOf(run.to)).toBe(floorOf(run.device));
      expect(run.tag).toBe(home.find((one) => floorOf(one.device) === floorOf(run.device))!.tag);
    }
  });

  it("counts the runs the riser draws on the Bill of Materials", () => {
    const paging = buildRiserModel(doc).groups.filter((g) => g.system === "paging");
    expect(paging).toHaveLength(2);
    for (const g of paging) expect(g.cableText).toMatch(/^\(1\) U1/);
    const row = bomSchedule(doc as never).groups.find((g) => g.heading === "Cables")!.rows.find((r) => r.cells[0] === "U1")!;
    expect(row.cells[5]).toBe("2");
    expect(row.cells[6]).toMatch(/^2 runs looped through 5 speakers/);
  });

});

/**
 * KAL-669 item 3, blind test 05 gap 6: Issue said "SPK-LL-02, Room beside 014 is on no plan yet". A speaker looped
 * from the one before it names that speaker as its far end, and Issue read that as its closet. Issue now names the
 * closet its line feeds from, and a closet marked verify in field counts the looped legs that wait on it.
 */
describe("Issue names the closet a looped speaker's line feeds from", () => {
  const doc = twoFloors();
  const sheets = doc.sections.flatMap((s) => s.sheets);
  const speakers = doc.devices.filter((d) => d.name.startsWith("SPK"));

  it("never names a speaker as the closet that is on no plan", () => {
    const named = noLengths(doc as never, sheets).flatMap((w) => (w.kind === "noLength" ? w.closets : []));
    expect(named.length).toBeGreaterThan(0);
    for (const closet of named) expect(closet).not.toMatch(/^SPK-/);
  });

  it("counts every speaker's TBD cable under the closet marked verify in field, and names no speaker", () => {
    const marked = act(doc, { type: "editCloset", closetId: "mdf", patch: { verify: true } } as PlotAction);
    const tbd = cableRunsOf(marked as never).filter((run) => run.tbd);
    expect(tbd.filter((run) => /^U1/.test(run.code) && speakers.some((d) => d.id === run.deviceId))).toHaveLength(5);
    const verify = closetsToVerify(marked as never).find((w) => w.kind === "closetToVerify");
    expect(verify && verify.kind === "closetToVerify" ? verify.cables : 0).toBe(tbd.length);
    expect(noLengths(marked as never, sheets).filter((w) => w.kind === "noLength")).toEqual([]);
  });
});
