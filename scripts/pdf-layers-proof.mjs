// PDF layers proof (docs/research/pdf-layers.md): every layer in an issued set,
// switched off the way a reader switches it off in Bluebeam, hides exactly its
// own drawing. For each layer and each page it draws on, poppler (pdftoppm)
// draws the page twice: once with the layer off in the file's default view,
// once with that layer's marked drawing cut out of the page. The two must match
// pixel for pixel, and must differ from the page with every layer on.
//
//   node scripts/pdf-layers-proof.mjs [--dir <scratch>] [--dpi 20]
//
// The sets: the Sample School (View cones on), and a floor plan with walls, a
// door, a room, Devices, a home run, a note and its marker, and a dimension.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { PDFDocument } from "pdf-lib";
import { differ, grayPage, layersOf, withLayerCut, withLayerOff } from "./lib/pdf-layers-cut.mjs";

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const argv = process.argv.slice(2);
const option = (name, fallback) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const DIR = path.resolve(option("dir", path.join(os.tmpdir(), "plot-pdf-layers-proof")));
const DPI = Number(option("dpi", "20"));
rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });

const { applyAction, createProject, findSheet, renderIssuePdf } = await import("../src/document/index.ts");
const apply = (doc, ...actions) => actions.reduce((d, action) => applyAction({ document: d, action }), doc);
const P = (xIn, yIn) => ({ xIn, yIn });

async function sampleSchool() {
  const plan = path.join(DIR, "plan.pdf");
  execFileSync(process.execPath, ["scripts/demo/make-school-plan.mjs", plan, "ground"], { cwd: REPO });
  const { sampleSchool: make } = await import("./demo/make-site-jobs.ts");
  let doc = make(readFileSync(plan), readFileSync(path.join(REPO, "scripts/demo/demo-aerial.png")));
  for (const sheet of doc.sections.flatMap((section) => section.sheets)) {
    doc = apply(doc, { type: "setSheetLayerHidden", sheetId: sheet.id, layerId: "layer-view-cones", hidden: false });
  }
  return doc;
}

function wallsPlan() {
  let doc = apply(
    createProject({ name: "Layers proof" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "drawWalls", sheetId: "B1", points: [P(2, 2), P(14, 2), P(14, 10), P(2, 10)], closed: true, thicknessIn: 0.2 },
  );
  const wall = findSheet(doc, "B1").shapes.find((shape) => shape.geom.kind === "wall");
  doc = apply(
    doc,
    { type: "editWalls", sheetId: "B1", edit: { op: "addOpening", shapeId: wall.id, id: "door-1", kind: "door", offsetIn: 5, widthIn: 0.75, side: 1 } },
    { type: "drawZone", sheetId: "B1", at: P(8, 6), name: "Library 103" },
    { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 },
    { type: "dropDevice", sheetId: "B1", blockId: "block-wap", xIn: 11, yIn: 8 },
    { type: "drawPathway", sheetId: "B1", id: "hr", kind: "homeRun", toLabel: "IDF-1", points: [P(4, 9), P(12, 9)] },
    { type: "drawDimension", sheetId: "B1", a: P(2, 12), b: P(14, 12), angleRad: null, offsetIn: -0.5 },
    { type: "setSheetLayerHidden", sheetId: "B1", layerId: "layer-coverage", hidden: false },
  );
  if (!findSheet(doc, "B1").notes) doc = apply(doc, { type: "addNotes", sheetId: "B1" });
  doc = apply(doc, { type: "addNoteItem", sheetId: "B1", text: "Verify mounting height." });
  const noteId = findSheet(doc, "B1").notes.notes.at(-1).id;
  return apply(doc, { type: "addMarker", sheetId: "B1", noteId, xIn: 9, yIn: 4 });
}

async function prove(name, doc) {
  const bytes = await renderIssuePdf(doc);
  const all = path.join(DIR, `${name}.pdf`);
  writeFileSync(all, bytes);
  const pdf = await PDFDocument.load(bytes);
  const rows = [];
  for (const layer of layersOf(pdf)) {
    const off = path.join(DIR, `${name}-off.pdf`);
    const cut = path.join(DIR, `${name}-cut.pdf`);
    writeFileSync(off, await withLayerOff(bytes, layer.ref));
    const made = await withLayerCut(bytes, layer.ref);
    writeFileSync(cut, made.bytes);
    for (const page of made.pages) {
      const on = grayPage(all, page, DPI);
      const hidden = grayPage(off, page, DPI);
      rows.push({ set: name, layer: layer.name, page: page + 1, hides: differ(on, hidden), exact: differ(hidden, grayPage(cut, page, DPI)) === 0 });
    }
  }
  return rows;
}

const rows = [...(await prove("sample-school", await sampleSchool())), ...(await prove("walls-plan", wallsPlan()))];
for (const row of rows) console.log(`${row.exact && row.hides > 0 ? "ok  " : "FAIL"} ${row.set} p${row.page} ${row.layer}: hides ${row.hides} px${row.exact ? "" : ", not exactly its own drawing"}`);
const bad = rows.filter((row) => !row.exact || row.hides === 0);
console.log(`${rows.length - bad.length}/${rows.length} layer pages hide exactly their own drawing (${DPI} dpi, poppler).`);
process.exit(bad.length === 0 && rows.length > 0 ? 0 : 1);
