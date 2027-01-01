/** KAL-1016: Sync Excel workbook. A pull changes only what someone changed, however often it runs. */
import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { readXlsxTabs, writeXlsxBook, type XlsxTab } from "../src/document/xlsx.ts";
import { bomBase, changedDevices, exportLinkedExcel, previewLinkedExcel, type BomBase } from "../src/suite/microsoft-excel-sync.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

let pushed: PlotDocument;
/** The same job before any push or pull: nothing to compare the workbook with. */
let neverSynced: PlotDocument;
let tabs: XlsxTab[];

beforeAll(async () => {
  const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  const withItem = applyAction({ document: school, action: { type: "setBomItems", edits: [
    { id: "a", field: "description", value: "Patch cord 3 ft" }, { id: "a", field: "partNumber", value: "PC-3" }, { id: "a", field: "qty", value: "10" }, { id: "a", field: "option", value: "yes" },
  ] } });
  neverSynced = withItem;
  tabs = await readXlsxTabs(exportLinkedExcel(withItem));
  pushed = (["camera", "door", "patching"] as const).reduce((document, kind) => applyAction({ document, action: { type: "exportSchedule", kind } }), withItem);
});

const tab = (name: string) => tabs.find((item) => item.sheetName === name)!;
/** The workbook with some cells typed over: tab, row by its first cell, heading, words. */
function edited(edits: readonly [string, string, string, string][], extra: Record<string, string> | null = null): Uint8Array {
  return writeXlsxBook(tabs.map(({ sheetName, rows }) => {
    const next = rows.map((row) => [...row]);
    for (const [name, key, heading, value] of edits) if (name === sheetName) next.find((row) => row[0] === key)![next[0]!.indexOf(heading)] = value;
    if (extra && sheetName === "BOM Other Items") next.push(next[0]!.map((heading) => extra[heading] ?? ""));
    return { sheetName, rows: next };
  }));
}
const pull = async (document: PlotDocument, bytes: Uint8Array, base: BomBase | undefined, choice?: "keep-mine" | "take-excel") => {
  const { after, bom } = await previewLinkedExcel(document, bytes, undefined, choice, base);
  return { after, bom, changed: changedDevices(document, after) };
};
const locationOf = (document: PlotDocument, tag: string) => document.devices.find(({ name }) => name === tag)!.fields?.location;

it("a workbook nobody touched changes nothing", async () => {
  const { after, changed } = await pull(pushed, edited([]), bomBase(pushed));
  expect(changed).toEqual([]);
  expect(after.devices.filter(({ fields }) => fields?.door).length).toBe(pushed.devices.filter(({ fields }) => fields?.door).length);
  expect(after.bomItems).toEqual(pushed.bomItems);
});

it("one Location typed in Excel holds when the same workbook is pulled again", async () => {
  const bytes = edited([["Camera Schedule", "C-1-01", "Location", "Main lobby north"]]);
  const first = await pull(pushed, bytes, bomBase(pushed));
  expect(first.changed).toEqual(["C-1-01"]);
  const second = await pull(first.after, bytes, first.bom);
  expect(second.changed).toEqual([]);
  expect(locationOf(second.after, "C-1-01")).toBe("Main lobby north");
});

it("a Location kept in Plot stays kept on the next pull", async () => {
  const id = pushed.devices.find(({ name }) => name === "C-1-01")!.id;
  const mine = applyAction({ document: pushed, action: { type: "editScheduleField", deviceId: id, field: "location", value: "Stair A" } });
  const bytes = edited([["Camera Schedule", "C-1-01", "Location", "Main lobby north"]]);
  await expect(pull(mine, bytes, bomBase(mine))).rejects.toThrow(/both changed/);
  const kept = await pull(mine, bytes, bomBase(mine), "keep-mine");
  expect(locationOf(kept.after, "C-1-01")).toBe("Stair A");
  const again = await pull(kept.after, bytes, kept.bom);
  expect(locationOf(again.after, "C-1-01")).toBe("Stair A");
});

it.each(["Camera Schedule", "Patching Schedule"])("a first pull takes a Location typed on the %s tab alone", async (name) => {
  const bytes = edited([[name, "C-1-01", "Location", "Main lobby north"]]);
  // Nothing to compare with yet, so Plot asks. The other tab still says the old room: that is not an answer.
  await expect(pull(neverSynced, bytes, undefined)).rejects.toThrow(/both changed/);
  const first = await pull(neverSynced, bytes, undefined, "take-excel");
  expect(first.changed).toContain("C-1-01");
  expect(locationOf(first.after, "C-1-01")).toBe("Main lobby north");
  const second = await pull(first.after, bytes, first.bom);
  expect(second.changed).toEqual([]);
  expect(locationOf(second.after, "C-1-01")).toBe("Main lobby north");
  const kept = await pull(neverSynced, bytes, undefined, "keep-mine");
  expect(locationOf(kept.after, "C-1-01")).toBe(locationOf(neverSynced, "C-1-01"));
});

it("a BOM row typed in Excel comes in once, and follows its later edits", async () => {
  const row = { description: "Rack shelf", maker: "Middle Atlantic", partNumber: "U1", qty: "2" };
  const first = await pull(pushed, edited([], row), bomBase(pushed));
  expect(first.after.bomItems).toHaveLength(2);
  const second = await pull(first.after, edited([], row), first.bom);
  expect(second.after.bomItems).toEqual(first.after.bomItems);
  const third = await pull(second.after, edited([], { ...row, qty: "3" }), second.bom);
  expect(third.after.bomItems).toHaveLength(2);
  expect(third.after.bomItems![1]!.qty).toBe(3);
});

it("a BOM item changed or deleted in Plot since the push is not put back", async () => {
  const id = pushed.bomItems![0]!.id;
  const more = applyAction({ document: pushed, action: { type: "setBomItems", edits: [{ id, field: "qty", value: "12" }] } });
  expect((await pull(more, edited([]), bomBase(pushed))).after.bomItems![0]!.qty).toBe(12);
  await expect(pull(more, edited([["BOM Other Items", id, "qty", "20"]]), bomBase(pushed))).rejects.toThrow(/both changed/);
  expect((await pull(more, edited([["BOM Other Items", id, "qty", "20"]]), bomBase(pushed), "take-excel")).after.bomItems![0]!.qty).toBe(20);
  const gone = applyAction({ document: pushed, action: { type: "deleteBomItems", ids: [id] } });
  expect((await pull(gone, edited([]), bomBase(pushed))).after.bomItems ?? []).toEqual([]);
  expect(tab("BOM Other Items").rows[1]![0]).toBe(id);
});

it("a typed Location the plan also shows is no change, and a door keeps its automatic name", async () => {
  const rooms = Object.fromEntries(pushed.devices.flatMap(({ id, fields }) => (fields?.location ? [[id, fields.location]] : [])));
  let document = pushed;
  let bom: BomBase | undefined = bomBase(pushed);
  for (let time = 0; time < 2; time += 1) {
    const result = await previewLinkedExcel(document, edited([]), rooms, undefined, bom);
    expect(changedDevices(document, result.after, rooms)).toEqual([]);
    expect(result.after.devices.filter(({ fields }) => fields?.door).length).toBe(pushed.devices.filter(({ fields }) => fields?.door).length);
    document = result.after;
    bom = result.bom;
  }
});
