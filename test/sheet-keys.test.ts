import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { sheetOfPage } from "../src/document/field-changes.ts";
import { LAYER_FIELD_MARKS } from "../src/document/layers.ts";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { newKeysInStep, sheetKeys } from "../src/document/sheet-keys.ts";

/** KAL-1055: a Page's number can change after a job file went out. A crew's file from before must still find its Page. */
const root = mkdtempSync(path.join(tmpdir(), "plot-sheet-keys-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => {
  const result = await runCommand(root, argv);
  expect(result.ok, JSON.stringify(result)).toBe(true);
  return (result as any).result;
};
const run = (document: PlotDocument, ...actions: PlotAction[]) => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const add = (name: string, section = "B") => ({ type: "createSheet", section, name }) as PlotAction;
/** Each Page's name with the key a job file gives it. */
const keys = (document: PlotDocument, letter = "B") => {
  const all = sheetKeys(allSheets(document));
  return Object.fromEntries(allSheets(document).filter((sheet) => sheet.id.startsWith(letter)).map((sheet) => [sheet.name, `${sheet.id}=${all.get(sheet.id)}`]));
};
const three = () => run(createProject({ name: "Keys" }), add("One"), add("Two"), add("Three"));
const idOf = (document: PlotDocument, name: string) => allSheets(document).find((sheet) => sheet.name === name)!.id;
const toFront = (document: PlotDocument, name: string) => run(document, { type: "moveSheet", sheetId: idOf(document, name), section: "B", index: 0 }, { type: "renumberSheets", section: "B" });

describe("the name another app knows a Page by", () => {
  it("stays when the Pages are numbered again, through a save, and goes back to plain with the old number", () => {
    const before = three();
    const was = keys(before);
    expect(Object.values(was).every((one) => one.split("=")[0] === one.split("=")[1])).toBe(true);
    const moved = parsePlot(serializePlot(toFront(before, "Three")));
    for (const [name, one] of Object.entries(was)) expect(keys(moved)[name]!.split("=")[1]).toBe(one.split("=")[1]);
    expect(keys(moved).Three).not.toBe(was.Three);
    let back = moved;
    for (const name of Object.keys(was).reverse()) back = toFront(back, name);
    expect(keys(back)).toEqual(was);
    expect(allSheets(back).some((sheet) => sheet.suiteKey)).toBe(false);
  });

  it("goes along to another Section, and the next Page there and here takes a key of its own", () => {
    const before = three();
    const two = idOf(before, "Two");
    const moved = run(before, { type: "moveSheet", sheetId: two, section: "C", index: 0 }, add("New"));
    expect(keys(moved, "C").Two!.split("=")[1]).toBe(two);
    const all = [...sheetKeys(allSheets(moved)).values()];
    expect(new Set(all).size).toBe(all.length);
  });

  it("is never given to a new Page once its own Page is deleted", () => {
    const before = three();
    const last = idOf(before, "Three");
    const after = run(before, { type: "deleteSheet", sheetId: last, devices: "delete" }, add("Fourth"));
    expect(keys(after).Fourth).toBe(`${last}=${last}~2`);
    const page = { pageId: "x", source: { app: "plot", nativeId: last } } as any;
    expect(sheetOfPage(allSheets(after), page, "survey")).toBeUndefined();
    expect(sheetOfPage(allSheets(parsePlot(serializePlot(after))), page, "survey")).toBeUndefined();
  });

  it("is not copied with the Page", () => {
    const moved = toFront(three(), "Three");
    const copied = run(moved, { type: "duplicateSheet", sheetId: idOf(moved, "Two"), buildingFloor: 9, bringDevices: false });
    const all = [...sheetKeys(allSheets(copied)).values()];
    expect(all.length).toBe(allSheets(moved).length + 1);
    expect(new Set(all).size).toBe(all.length);
    expect(sheetKeys(allSheets(copied)).get(idOf(moved, "Two"))).toBe(idOf(three(), "Two"));
  });

  it("puts a crew's mark on the Page it was drawn on, though the Pages were numbered again since", async () => {
    await ok("job", "new", "K", "--name", "K");
    for (const name of ["One", "Two", "Three"]) await ok("sheet", "add", "K", "--section", "B", "--name", name);
    await ok("job", "export-kvjob", "K");
    const pkg = JSON.parse(strFromU8(unzipSync(new Uint8Array(readFileSync(path.join(root, "K", "K.kvjob"))))["package.json"]!));
    const page = pkg.pages.find((one: any) => one.title.endsWith("Two"));
    await ok("sheet", "add", "K", "--section", "B", "--name", "Extra", "--before", page.pageId);
    const back = { ...pkg, sourceApp: "survey", annotations: [{ kind: "markup", id: "m1", shape: "cloud", pageId: page.pageId, points: [{ x: 0.2, y: 0.2 }, { x: 0.3, y: 0.3 }] }] };
    const file = path.join(root, "back.kvjob");
    writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify(back)) }));
    await ok("job", "field-changes", "K", file, "--accept", "all");
    const marked = allSheets(readPlot(path.join(root, "K", "K.plt")).document).filter((sheet) => sheet.shapes.some((shape) => shape.layerId === LAYER_FIELD_MARKS));
    expect(marked.map((sheet) => sheet.name)).toEqual(["Two"]);
  });
});

describe("a Page Plot draws itself", () => {
  const drawn = (id: string, key: string, more: object = {}) => ({ id, name: key, generated: { recipe: "wallLayout", key, title: key }, ...more }) as unknown as Sheet;
  const set = (sheets: Sheet[], pastSheetKeys?: string[]) => ({ sections: [{ letter: "G", sheets }], ...(pastSheetKeys ? { pastSheetKeys } : {}) });
  const said = (doc: { sections: { sheets: readonly Sheet[] }[] }) => Object.fromEntries(doc.sections[0]!.sheets.map((sheet) => [sheet.name, sheetKeys(doc.sections[0]!.sheets).get(sheet.id)]));
  const first = set([drawn("G1", "wall:a"), drawn("G2", "wall:b")]);

  it("keeps its key when one before it moves its number, and is known again when it comes back", () => {
    const more = newKeysInStep(first, set([drawn("G1", "wall:new"), drawn("G2", "wall:a"), drawn("G3", "wall:b")]) as typeof first);
    expect(said(more)).toEqual({ "wall:new": "G|wallLayout|wall%3Anew", "wall:a": "G1", "wall:b": "G2" });
    const less = newKeysInStep(more, { ...more, sections: [{ letter: "G", sheets: [drawn("G1", "wall:b", { suiteKey: "G2" })] }] });
    expect(said(less)).toEqual({ "wall:b": "G2" });
    const again = newKeysInStep(less, { ...less, sections: [{ letter: "G", sheets: [drawn("G1", "wall:a"), drawn("G2", "wall:b", { suiteKey: "G2" }), drawn("G3", "wall:c")] }] });
    expect(said(again)).toEqual({ "wall:a": "G1", "wall:b": "G2", "wall:c": "G|wallLayout|wall%3Ac" });
    // The gone one's key is kept only where it was its number: one that goes by what it shows has it again anyway.
    expect([more, less, again].map((doc) => (doc as { pastSheetKeys?: string[] }).pastSheetKeys ?? [])).toEqual([[], ["G1 G|wallLayout|wall:a"], []]);
  });

  it("gets the same key whether the Pages came one by one or all at once", () => {
    const steps = [["wall:c", "wall:a"], ["wall:c", "wall:x", "wall:a"], ["wall:d", "wall:c", "wall:a"]].map((names) => set(names.map((name, index) => drawn(`G${index + 1}`, name))));
    const start = set([drawn("G1", "wall:a")]);
    // Each step's Pages as Plot draws them: a Page that stays brings what it has.
    const step = (before: typeof start, next: typeof start) => {
      const own = new Map(before.sections[0]!.sheets.map((sheet) => [sheet.name, sheet.suiteKey]));
      const sheets = next.sections[0]!.sheets.map((sheet) => (own.get(sheet.name) ? { ...sheet, suiteKey: own.get(sheet.name)! } : sheet));
      return newKeysInStep(before, { ...before, sections: [{ letter: "G", sheets }] });
    };
    expect(steps.reduce(step, start)).toEqual(step(start, steps.at(-1)!));
  });

  it("is the same document when no Page changed its number, and keeps its key when he takes it over", () => {
    const after = set([drawn("G1", "wall:a", { name: "wall:a" }), drawn("G2", "wall:b")]) as typeof first;
    expect(newKeysInStep(first, after)).toBe(after);
    const his = set([drawn("G1", "wall:a", { generated: undefined, detachedFrom: { recipe: "wallLayout", key: "wall:a", title: "" } }), drawn("G2", "wall:b")]) as typeof first;
    expect(said(newKeysInStep(first, his))).toEqual({ "wall:a": "G1", "wall:b": "G2" });
  });
});
