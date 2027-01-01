// Round 9: build the walk's job through the document API and write it where the app finds it.
// node --experimental-strip-types docs/ui/build-v3/round-9/make-job.mjs <jobsRoot> [name] [--legacy]
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyAction, createProject, serializePlot } from "../../../../src/document/model.ts";
import { encodeUnderlayBytes } from "../../../../src/document/underlay.ts";

const [root, name = "Round Nine", flag] = process.argv.slice(2);
const pdf = readFileSync(path.resolve(import.meta.dirname, "../../../../scripts/demo/demo-floor-plan.pdf"));
const P = (xIn, yIn) => ({ xIn, yIn });
const S = "B1";
const rect = (x0, y0, x1, y1) => [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)];
const actions = [
  { type: "createSheet", section: "B", buildingFloor: 1 },
  { type: "placeUnderlay", sheetId: S, fileName: "demo-floor-plan.pdf", mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(pdf), page: 1, pageCount: 1, sourceWidth: 3024, sourceHeight: 2160 },
  // A room round the plan's OPEN OFFICE label, named differently: the tag steps off the label.
  { type: "drawWalls", sheetId: S, points: rect(13.38, 7.35, 19.38, 11.35), closed: true, thicknessIn: 0.1 },
  { type: "drawZone", sheetId: S, at: P(14, 8), name: "Staff Area" },
  // A room round CONFERENCE 110, named the same: the tag hides.
  { type: "drawWalls", sheetId: S, points: rect(21.7, 14.6, 26.7, 17.6), closed: true, thicknessIn: 0.1 },
  { type: "drawZone", sheetId: S, at: P(22, 15), name: "Conference 110" },
  // A room with no words in it: the tag keeps the room's middle.
  { type: "drawWalls", sheetId: S, points: rect(10.4, 13.9, 13.4, 16.4), closed: true, thicknessIn: 0.1 },
  { type: "drawZone", sheetId: S, at: P(11, 14.5), name: "Storage" },
  ...[P(14.5, 8.5), P(18, 10.5), P(23, 16.8), P(11.5, 15.5), P(6, 12)].map((at) => ({ type: "dropDevice", sheetId: S, blockId: "block-c", ...at })),
  { type: "addNotes", sheetId: S },
  { type: "editNote", sheetId: S, noteId: "", text: "" },
];
let doc = createProject({ name });
for (const action of actions) {
  if (action.type === "editNote") {
    const frame = doc.sections.flatMap((s) => s.sheets).find((s) => s.id === S).notes;
    doc = applyAction({ document: doc, action: { ...action, noteId: frame.notes[0].id, text: "Verify mounting heights with the GC." } });
    continue;
  }
  doc = applyAction({ document: doc, action });
}
doc = applyAction({ document: doc, action: { type: "addNoteItem", sheetId: S, text: "All cable plenum rated." } });
doc = applyAction({ document: doc, action: { type: "addNoteItem", sheetId: S, text: "Label both ends." } });
const server = doc.devices.find((d) => d.name === "C-1-05");
doc = applyAction({ document: doc, action: { type: "editScheduleField", deviceId: server.id, field: "location", value: "Server Room" } });
doc = applyAction({ document: doc, action: { type: "buildPatchingSchedule" } });
const raw = JSON.parse(serializePlot(doc));
if (flag === "--legacy") {
  // A file from before round 9: no tag counter, and Plot's old 7.6 in Notes frame.
  delete raw.tagCounters;
  const sheet = raw.sections.flatMap((s) => s.sheets).find((s) => s.id === S);
  Object.assign(sheet.notes, { yIn: 15.4, heightIn: 7.6 });
  delete sheet.notes.manualHeight;
}
// A fresh folder each run: no issued PDF or workbook left over from the last walk.
rmSync(path.join(root, name), { recursive: true, force: true });
mkdirSync(path.join(root, name), { recursive: true });
writeFileSync(path.join(root, name, `${name}.plt`), JSON.stringify(raw, null, 2));
console.log("wrote", path.join(root, name, `${name}.plt`), doc.devices.map((d) => d.name).join(" "));
