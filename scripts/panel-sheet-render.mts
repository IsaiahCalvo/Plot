// Draw one Section H panel type Sheet of a test job to SVG, for looking at the panel art.
//
//   node --experimental-strip-types scripts/panel-sheet-render.mts <doors> <ACP model or ""> <out.svg>
//
// The job is test/panel-job.ts's: one ACP and <doors> Verkada A6 doors.
import { writeFileSync } from "node:fs";
import { panelJobDoc } from "../test/panel-job.ts";
import { panelSheetColumn } from "../src/document/panel-sheets.ts";
import { typicalSheetOf } from "../src/document/detail-sheets.ts";
import { drawingToSvg } from "../src/document/typical-gen/svg.ts";

const [doors = "4", model = "", out = "panel.svg"] = process.argv.slice(2);
const doc = panelJobDoc(Number(doors), undefined, model);
const h = doc.sections.find((s) => s.letter === "H");
const sheet = h?.sheets.find((s) => /Panel Type/.test(s.titleBlock.drawingTitle));
if (!sheet) throw new Error("No Panel Type Sheet in Section H");
const column = panelSheetColumn(doc, sheet, (id) => typicalSheetOf(doc, id));
if (!column) throw new Error("No drawing on the Panel Type Sheet");
writeFileSync(out, drawingToSvg(column.drawing, 96));
console.log(`${out}: ${sheet.titleBlock.drawingTitle}, ${column.drawing.prims.length} prims`);
