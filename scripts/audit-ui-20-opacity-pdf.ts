/**
 * UI audit 20: opacity on paper. Writes one page with a black line under a
 * blue fill at 100, 50 and 20 percent and a red outline at 40 percent, for
 * pdftoppm. Usage: node scripts/audit-ui-20-opacity-pdf.ts <out.pdf>
 */
import { writeFileSync } from "node:fs";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { PdfPageBuilder, writeArchDPdf } from "../src/document/pdf-write.ts";
import { drawShapes } from "../src/document/print-shapes.ts";

const out = process.argv[2];
if (!out) throw new Error("usage: audit-ui-20-opacity-pdf.ts <out.pdf>");
type Action = Parameters<typeof applyAction>[0]["action"];
const apply = (doc: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
let doc = apply(createProject({ name: "Opacity" }), { type: "createSheet", section: "B", buildingFloor: 1 });
doc = apply(doc, { type: "drawLine", sheetId: "B1", a: P(1, 3), b: P(15, 3) });
for (const [k, opacity] of [1, 0.5, 0.2].entries()) {
  doc = apply(doc, { type: "drawRectangle", sheetId: "B1", a: P(2 + k * 4.5, 2), b: P(5.5 + k * 4.5, 4) });
  const id = findSheet(doc, "B1")!.shapes.at(-1)!.id;
  doc = apply(doc, { type: "setShapeStyle", sheetId: "B1", shapeIds: [id], style: { fill: { kind: "solid", color: "#1e6fd9", opacity }, stroke: { color: "#d32f2f", weightIn: 0.08, opacity: 0.4 } } });
}
const page = new PdfPageBuilder();
drawShapes(page, findSheet(doc, "B1")!);
writeFileSync(out, await writeArchDPdf([page.build()]));
console.log("wrote", out);
