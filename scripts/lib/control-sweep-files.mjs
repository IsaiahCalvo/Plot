// Small files for the controls behind a file chooser (control sweep 2). Each
// chooser gets the first fixture its `accept` takes, made in memory: a
// one-page plan PDF, a PNG, an Excel sheet and a CSV with rows the schedules
// know (a Tag that is on the Sample School, the custom table's own columns).
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import * as XLSX from "xlsx";
import { crc32, deflateSync } from "node:zlib";

let made = null;

async function planPdf() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([792, 612]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  page.drawRectangle({ x: 72, y: 72, width: 648, height: 468, borderColor: rgb(0, 0, 0), borderWidth: 2 });
  page.drawLine({ start: { x: 396, y: 72 }, end: { x: 396, y: 540 }, thickness: 1 });
  page.drawText("SWEEP TEST PLAN", { x: 90, y: 510, size: 18, font });
  return Buffer.from(await pdf.save());
}

// A 64 x 48 PNG, a gray frame on white, written by hand so no image library is needed.
function png(w = 64, h = 48) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 0, 0, 0, 0], 8);
  const rows = [];
  for (let y = 0; y < h; y += 1) {
    const row = Buffer.alloc(w + 1, 255);
    row[0] = 0;
    for (let x = 0; x < w; x += 1) if (x < 3 || y < 3 || x >= w - 3 || y >= h - 3) row[x + 1] = 60;
    rows.push(row);
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}
const PNG = png();

function sheet(rows) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
  return Buffer.from(XLSX.write(book, { type: "buffer", bookType: "xlsx" }));
}

const ROWS = [
  ["Tag", "Item", "Description", "Location", "Notes"],
  ["C-1-01", "Sweep 1", "Typed by the sweep", "Sweep Room", "From a file"],
  ["CR-1-01", "Sweep 2", "Typed by the sweep", "Sweep Hall", "From a file"],
];

export async function fixtures() {
  if (made) return made;
  made = [
    { ext: [".pdf", "application/pdf"], file: { name: "sweep-plan.pdf", mimeType: "application/pdf", buffer: await planPdf() } },
    { ext: [".png", "image/png", "image/"], file: { name: "sweep-plan.png", mimeType: "image/png", buffer: PNG } },
    { ext: [".xlsx", "spreadsheetml", ".xls"], file: { name: "sweep-rows.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: sheet(ROWS) } },
    { ext: [".csv", "text/csv"], file: { name: "sweep-rows.csv", mimeType: "text/csv", buffer: Buffer.from(ROWS.map((r) => r.join(",")).join("\n")) } },
  ];
  return made;
}

/** The fixture a chooser with this `accept` takes; a PDF when it takes anything. */
export async function fixtureFor(accept) {
  const all = await fixtures();
  const wants = String(accept ?? "").toLowerCase();
  if (!wants.trim()) return all[0].file;
  return (all.find((f) => f.ext.some((e) => wants.includes(e))) ?? all[0]).file;
}
