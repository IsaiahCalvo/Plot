import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyAction, createProject, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { BUILTIN_A1, BUILTIN_N1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/**
 * Four riser jobs shaped like the four Schneider sets in references/schneider,
 * so the riser can be held next to each one page by page:
 * - "rch": Rock Center Hotel SE-011 C01. Six floors, MDF on 4 with an ACP,
 *   two Tele Rooms sharing floor 2, an IT room on 1. Cameras, gateways and
 *   intercoms on the left; doors and card readers on the right.
 * - "columbia": Columbia Site O C01 to C04. Eighteen floors, a switch closet
 *   every third floor, cameras and intercoms only.
 * - "galaxy": Galaxy core and shell C02. Floors 3 to 7, a West and an East
 *   closet on every floor, each with its own cameras and doors.
 * - "madison": 550 Madison C01. Two floors, ACPs in both closets, doors,
 *   cameras and a few devices with no cable set.
 * Usage: node scripts/riser-sets.ts <out dir> [job ...]
 * Writes <job>.plt and <job>.pdf (the riser Sheets only) into the out dir.
 */

const out = process.argv[2];
if (!out) throw new Error("Usage: node scripts/riser-sets.ts <out dir> [job ...]");
const only = process.argv.slice(3);
mkdirSync(out, { recursive: true });

const act = (doc: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document: doc, action });

function base(name: string, floors: readonly number[]): PlotDocument {
  let doc = createProject({ name });
  const library = builtinTypicalsLibrary();
  doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_N1, cableTypes: library.cableTypes, id: "ty-n1" });
  doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_A1, cableTypes: library.cableTypes, id: "ty-a1" });
  for (const block of ["block-c", "block-wap", "block-ic"]) doc = act(doc, { type: "setBlockDefaultTypical", blockId: block, typicalId: "ty-n1" });
  doc = act(doc, { type: "setBlockDefaultTypical", blockId: "block-d", typicalId: "ty-a1" });
  for (const floor of floors) doc = act(doc, { type: "createSheet", section: "B", buildingFloor: floor });
  return doc;
}

const sheetOf = (doc: PlotDocument, floor: number): string =>
  doc.sections.flatMap((section) => section.sheets).find((sheet) => sheet.kind === "plan" && sheet.buildingFloor === floor)!.id;

/** Drop `count` Devices of a Block on a floor; returns the new Device ids. */
function drop(doc: PlotDocument, floor: number, blockId: string, count: number): { doc: PlotDocument; ids: string[] } {
  let next = doc;
  const before = new Set(doc.devices.map((device) => device.id));
  const sheetId = sheetOf(doc, floor);
  for (let n = 0; n < count; n += 1) next = act(next, { type: "dropDevice", sheetId, blockId, xIn: 2 + (n % 20) * 0.8, yIn: 2 + Math.floor(n / 20) + blockId.length * 0.3 });
  return { doc: next, ids: next.devices.filter((device) => !before.has(device.id)).map((device) => device.id) };
}

function closet(doc: PlotDocument, id: string, name: string, room: string, floor: number, contents?: string[]): PlotDocument {
  const next = act(doc, { type: "addCloset", closet: { id, name, room, buildingFloor: floor } });
  return act(next, { type: "editCloset", closetId: id, patch: { name, room, ...(contents ? { contents } : {}) } });
}

function rch(): PlotDocument {
  let doc = base("Rock Center Hotel", [1, 2, 3, 4, 5, 6]);
  const plan: [number, string, number][] = [
    [6, "block-c", 3], [6, "block-d", 4], [5, "block-c", 5], [5, "block-wap", 2], [5, "block-d", 6],
    [4, "block-c", 4], [4, "block-ic", 1], [4, "block-d", 8], [4, "block-cr", 1], [4, "block-acp", 1],
    [3, "block-wap", 3], [3, "block-c", 8], [3, "block-ic", 1], [3, "block-d", 5], [3, "block-cr", 1],
    [2, "block-wap", 2], [2, "block-c", 11], [2, "block-ic", 1], [2, "block-d", 5], [2, "block-dc", 1], [2, "block-pb", 2],
    [1, "block-wap", 2], [1, "block-c", 7], [1, "block-ic", 2], [1, "block-d", 6], [1, "block-cr", 1],
  ];
  const fb: string[] = [];
  for (const [floor, block, count] of plan) {
    const made = drop(doc, floor, block, count);
    doc = made.doc;
    if (floor === 2 && block === "block-c") fb.push(...made.ids.slice(6));
  }
  doc = closet(doc, "mdf", "MDF", "4-03", 4);
  doc = closet(doc, "oo", "Tele. Room", "O&O 2-11", 2);
  doc = closet(doc, "fb", "Tele. Room F&B", "F&B 2-11", 2);
  doc = closet(doc, "it", "IT Room", "1-10", 1);
  doc = act(doc, { type: "setMainCloset", closetId: "mdf" });
  return act(doc, { type: "setHomeCloset", deviceIds: fb, closetId: "fb" });
}

function columbia(): PlotDocument {
  const floors = Array.from({ length: 18 }, (_, index) => index + 1);
  let doc = base("Columbia Site O", floors);
  for (const floor of floors) {
    doc = drop(doc, floor, "block-c", 2).doc;
    doc = drop(doc, floor, "block-ic", floor % 3 === 0 ? 4 : 6).doc;
  }
  for (const floor of [1, 4, 7, 10, 13, 16]) doc = closet(doc, `c${floor}`, `Closet ${floor}`, "", floor, ["Network Switch (by others)"]);
  return act(doc, { type: "setMainCloset", closetId: "c1" });
}

function galaxy(): PlotDocument {
  const floors = [3, 4, 5, 6, 7];
  let doc = base("Project Galaxy", floors);
  for (const floor of floors) {
    doc = closet(doc, `w${floor}`, `0${floor}-TRW`, "", floor, ["Network Switch (by others)", "Patch Panel (by others)"]);
    doc = closet(doc, `e${floor}`, `0${floor}-TRE`, "", floor, ["Network Switch (by others)", "Patch Panel (by others)"]);
    for (const side of ["w", "e"]) {
      let made = drop(doc, floor, "block-c", 2);
      doc = made.doc;
      const ids = [...made.ids];
      made = drop(doc, floor, "block-d", side === "w" ? 8 : 6);
      doc = made.doc;
      ids.push(...made.ids);
      made = drop(doc, floor, "block-acp", 1);
      doc = made.doc;
      ids.push(...made.ids);
      doc = act(doc, { type: "setHomeCloset", deviceIds: ids, closetId: `${side}${floor}` });
    }
  }
  return act(doc, { type: "setMainCloset", closetId: "w3" });
}

function madison(): PlotDocument {
  let doc = base("550 Madison", [1, 2]);
  for (const [floor, block, count] of [[2, "block-d", 6], [2, "block-c", 12], [2, "block-cr", 3], [2, "block-acp", 1], [1, "block-d", 5], [1, "block-c", 6], [1, "block-md", 2], [1, "block-acp", 1]] as const) {
    doc = drop(doc, floor, block, count).doc;
  }
  doc = closet(doc, "s1", "Studio B Closet", "SC1-10", 2, ["Network Switch (By Others)"]);
  doc = closet(doc, "s2", "Studio C Closet", "SC2-03", 1, ["Network Switch (By Others)"]);
  return act(doc, { type: "setMainCloset", closetId: "s1" });
}

const jobs: Record<string, () => PlotDocument> = { rch, columbia, galaxy, madison };
for (const [name, make] of Object.entries(jobs)) {
  if (only.length > 0 && !only.includes(name)) continue;
  const doc = make();
  writeFileSync(path.join(out, `${name}.plt`), serializePlot(doc));
  const risers = doc.sections.find((section) => section.letter === "C")!.sheets.filter((sheet) => sheet.kind === "riser");
  const all = doc.sections.flatMap((section) => section.sheets);
  const first = all.findIndex((sheet) => sheet.id === risers[0]?.id);
  if (first < 0) throw new Error(`${name}: no riser Sheet`);
  const bytes = await renderIssuePdf(doc, { kind: "range", from: first + 1, to: first + risers.length });
  writeFileSync(path.join(out, `${name}.pdf`), bytes);
  console.log(`${name}: ${risers.length} riser Sheet(s)`);
}
