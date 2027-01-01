import { expect, it } from "vitest";
import { acceptActions, fieldSuggestions, readFieldPackage } from "../src/document/field-changes.ts";
import { applyActionsInOneSync, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { walkPageTurns } from "../src/document/walk-page.ts";
import { landed, walkBytes, walkOf, type KitNode } from "./walk-kit.ts";

/** KAL-1055: a device that gets another Category in the walk after the job has it. It used to be passed over without a word. */
const node = (id: string, category: string, x: number): KitNode => ({ id, tag: id.toUpperCase(), category, x, y: 0.3 });
const first = [node("c1", "Camera", 0.2), node("c2", "Camera", 0.3), node("c3", "Camera", 0.4), node("r1", "Card reader", 0.5), node("r2", "Card reader", 0.6)];
const edit = (id: string, category: string, nodes = first) => nodes.map((one) => (one.id === id ? { ...one, category } : one));
const started = async () => parsePlot(serializePlot((await landed(createProject({ name: "Kinds" }), await walkOf({ nodes: first }))).document));
const device = (document: PlotDocument, id: string) => document.devices.find((one) => one.suiteId === id)!;
const block = (document: PlotDocument, id: string) => device(document, id).blockId;

it("a walk sent again offers the Block of the new Category, and keeps the Tag and spot", async () => {
  const before = await started();
  const { plan, document } = await landed(before, await walkOf({ nodes: edit("c1", "Card reader") }));
  expect((plan.changes ?? []).map((one) => [one.id, one.ticked])).toEqual([["block:c1", true]]);
  expect(block(document, "c1")).toBe(block(before, "r1"));
  expect([device(document, "c1").name, device(document, "c1").placement]).toEqual([device(before, "c1").name, device(before, "c1").placement]);
  expect(block(document, "c2")).toBe(block(before, "c2"));
  // Sent once more, there is nothing left to do.
  expect((await landed(parsePlot(serializePlot(document)), await walkOf({ nodes: edit("c1", "Card reader") }))).plan.changes).toBeUndefined();
});

const renamed = first.map((one) => (one.category === "Card reader" ? { ...one, category: "Badge spot" } : one));

it("a new name for a Category changes no Block, and a new device under it takes the same one", async () => {
  const before = await started();
  const { plan, document } = await landed(before, await walkOf({ nodes: [...renamed, node("r3", "Badge spot", 0.7)] }));
  expect(plan.changes ?? []).toEqual([]);
  expect([block(document, "r1"), block(document, "r3")]).toEqual([block(before, "r1"), block(before, "r1")]);
});

it("a Category no Block matches is named, and the Block stays", async () => {
  const before = await started();
  const { plan, document } = await landed(before, await walkOf({ nodes: edit("c1", "Kiosk thing") }));
  expect(block(document, "c1")).toBe(block(before, "c1"));
  expect(plan.notes.join(" ")).toContain('C1 is "Kiosk thing" in the walk now. No Block in this job matches that');
});

it("Import field changes reads the same walk the same way", async () => {
  const before = await started();
  const bytes = await walkBytes({ nodes: [...edit("c1", "Badge spot", renamed), node("r3", "Badge spot", 0.7)] });
  const read = async (document: PlotDocument) => fieldSuggestions(document, readFieldPackage(bytes), await walkPageTurns(bytes, allSheets(document)));
  const { suggestions } = await read(before);
  expect(suggestions.map((one) => one.kind).sort()).toEqual(["block", "new"]);
  const after = applyActionsInOneSync(before, acceptActions(before, suggestions));
  expect([block(after, "c1"), block(after, "r3")]).toEqual([block(before, "r1"), block(before, "r1")]);
  expect((await read(after)).suggestions).toEqual([]);
});
