// Mt Holly (KAL-699): a Sure-Fi wireless reader link (gap 6), a cover of several schools (gap 7), and the fire alarm
// tie-in and patch panels of a takeover's panel-only closets (gap 17).
import { describe, expect, it } from "vitest";
import type { PlotAction, PlotDocument } from "../src/document/index.ts";
import { REMOTE_INTERFACE_TO, SURE_FI_KIT } from "../src/document/door-wireless-link.ts";
import { coverFacts } from "../src/document/front-data.ts";
import { coverLines } from "../src/document/front-layout-cover.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { NO_FIRE_TIE, panelNotes } from "../src/document/panel-layout/notes.ts";
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { buildDiagramModel } from "../src/document/system-page/diagram-model.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { act, schoolJob, withClosets } from "./riser-helpers.ts";

/** Three doors and an AC62 in one closet. */
function doorsJob(): PlotDocument {
  let doc = withClosets(schoolJob(1, { cameras: 0, doors: 3 }), [{ id: "trove", name: "Trove Location", floor: 1 }]);
  const sheetId = doc.devices[0]!.placement.kind === "placed" ? doc.devices[0]!.placement.sheetId : "";
  doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-acp", xIn: 4, yIn: 8 } as PlotAction);
  const acp = doc.devices.find((d) => d.blockId === "block-acp")!;
  doc = act(doc, { type: "setDevicesField", deviceIds: [acp.id], field: "model", value: "AC62" } as PlotAction);
  return act(doc, { type: "setHomeCloset", deviceIds: [acp.id], closetId: "trove" } as PlotAction);
}
const doorIds = (doc: PlotDocument) => doc.devices.filter((d) => d.blockId === "block-d").map((d) => d.id);
const field = (doc: PlotDocument, ids: readonly string[], name: string, value: string) => act(doc, { type: "setDevicesField", deviceIds: [...ids], field: name, value } as PlotAction);

describe("a door on a Sure-Fi wireless reader link", () => {
  const base = doorsJob();
  const linked = doorIds(base)[0]!;
  const doc = field(base, [linked], "link", "sure-fi");
  const name = doc.devices.find((d) => d.id === linked)!.name;

  it("keeps the field as Sure-Fi", () => {
    expect(doc.devices.find((d) => d.id === linked)!.fields?.link).toBe("Sure-Fi");
  });

  it("stops its cables at the Remote Interface, a few feet at the door", () => {
    const table = setScheduleOf(doc as never, "cable");
    const at = (header: string) => table.columns.findIndex((c) => c.header === header);
    const rows = table.groups.flatMap((g) => g.rows).filter((r) => r.cells[at("From")] === name);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.cells[at("To")]).toBe(REMOTE_INTERFACE_TO);
      expect(row.cells[at("Pathway")]).toBe("Estimate: at the door");
    }
  });

  it("hangs on the riser across a wireless link, with no cable into the closet", () => {
    const model = buildRiserModel(doc as unknown as RiserHost);
    const group = model.groups.find((g) => g.deviceIds.includes(linked))!;
    expect(group.wireless).toBe(true);
    expect(group.cables).toEqual([]);
    expect(group.tags).toContain("Sure-Fi wireless link");
  });

  it("buys one Access Pro kit per linked door", () => {
    const table = setScheduleOf(doc as never, "bom");
    const part = table.columns.findIndex((c) => c.header === "Part Number");
    const qty = table.columns.findIndex((c) => c.header === "Qty");
    const row = table.groups.flatMap((g) => g.rows).find((r) => r.cells[part] === SURE_FI_KIT.part)!;
    expect(row.cells[qty]).toBe("1");
    expect(setScheduleOf(base as never, "bom").groups.flatMap((g) => g.rows).some((r) => r.cells[part] === SURE_FI_KIT.part)).toBe(false);
  });
});

describe("the fire alarm tie-in follows the design", () => {
  // The door Typical says the fire alarm cuts its lock power, as A28 and B5 do.
  const plain = doorsJob();
  const base = { ...plain, typicals: plain.typicals.map((t) => (t.kind === "door" ? { ...t, operation: { ...t.operation, fireAlarm: "The fire alarm cuts the lock's power." } } : t)) } as PlotDocument;
  const takeover = field(base, doorIds(base), "hardware", "Existing, reused (owner)");
  const notes = (doc: PlotDocument) => panelNotes(panelJob(doc as never).builds[0]!);
  const fireTies = (doc: PlotDocument) => buildDiagramModel(doc as never).ties.filter((tie) => /fire/i.test(tie.title));

  it("ties new doors in, as EDC does", () => {
    expect(notes(base).some((note) => /fire alarm relay \(by others\) to the controller's FAI/.test(note))).toBe(true);
    expect(notes(base)).not.toContain(NO_FIRE_TIE);
    expect(fireTies(base).length).toBeGreaterThan(0);
  });

  it("adds none when every door is a takeover: no FAI note, no Fire Alarm Panel, no tie-in box on the wall", () => {
    expect(notes(takeover)).toContain(NO_FIRE_TIE);
    expect(notes(takeover).some((note) => /FAI/.test(note))).toBe(false);
    expect(fireTies(takeover)).toEqual([]);
    expect(wallFieldPlan(takeover as never).gear.find((g) => g.closet.key === "trove")?.noFireTie).toBe(true);
  });

  it("takes the job's setting over the doors", () => {
    const yes = act(takeover, { type: "setFireAlarmTieIn", tie: "yes" } as PlotAction);
    expect(notes(yes)).not.toContain(NO_FIRE_TIE);
    expect(fireTies(yes).length).toBe(fireTies(base).length);
    const no = act(base, { type: "setFireAlarmTieIn", tie: "no" } as PlotAction);
    expect(notes(no)).toContain(NO_FIRE_TIE);
    expect(fireTies(no)).toEqual([]);
  });
});

describe("a closet that holds only panels draws no patch panel on the riser", () => {
  const contents = (doc: PlotDocument) => buildRiserModel(doc as unknown as RiserHost).closets.find((c) => c.closet.id === "trove")!.closet.contents;

  it("drops Plot's PP (C6) and keeps the switch the panel's drop joins", () => {
    expect(contents(doorsJob())).toEqual(["SW (By Others)"]);
  });

  it("keeps it when cameras land in the closet", () => {
    let doc = doorsJob();
    const sheetId = doc.devices[0]!.placement.kind === "placed" ? doc.devices[0]!.placement.sheetId : "";
    doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-c", xIn: 9, yIn: 3 } as PlotAction);
    doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: "ty-n1" } } as PlotAction);
    expect(contents(doc)).toContain("PP (C6)");
  });
});

describe("the cover of a set of several schools", () => {
  it("prints each school's name over its own address", () => {
    let doc = schoolJob(3, { cameras: 0, doors: 0 });
    const schools = [["B1", "John Brainerd School", "100 Wollner Dr, Mt Holly, NJ 08060"], ["B2", "Gertrude C. Folwell Elementary School", "455 Hedding Jacksonville Rd, Mt Holly, NJ 08060"], ["B3", "Holbein Middle School", "333 Levis Dr, Mt Holly, NJ 08060"]] as const;
    for (const [sheetId, site, address] of schools) {
      doc = act(doc, { type: "setSheetOwnSite", sheetId, own: true } as PlotAction);
      doc = act(doc, { type: "editTitleBlockField", sheetId, edit: { field: "site", value: site } } as PlotAction);
      doc = act(doc, { type: "editTitleBlockField", sheetId, edit: { field: "address", value: address } } as PlotAction);
    }
    const words = coverLines(coverFacts(doc as never)).map((line) => line.value);
    const from = words.indexOf("John Brainerd School");
    expect(words.slice(from, from + 9)).toEqual(["John Brainerd School", "100 Wollner Dr", "Mt Holly, NJ 08060", "Gertrude C. Folwell Elementary School", "455 Hedding Jacksonville Rd", "Mt Holly, NJ 08060", "Holbein Middle School", "333 Levis Dr", "Mt Holly, NJ 08060"]);
    expect(coverFacts(doc as never).moreAddresses).toEqual([]);
  });
});
