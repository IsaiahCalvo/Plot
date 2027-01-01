// Does a view print the same? Each Issue adds a revision row to the title block, so two issued
// PDFs never match whole. This renders the page that carries the view (its title names it) with
// pdftoppm, grey, and compares only the pixels inside the view's frame.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readPdf } from "./control-sweep-pdf.mjs";

const DPI = 60;

function pgm(file) {
  const buf = readFileSync(file);
  const head = buf.toString("latin1", 0, 64).split(/\s+/);
  const width = Number(head[1]);
  const height = Number(head[2]);
  const start = buf.length - width * height;
  return { width, height, at: (x, y) => buf[start + y * width + x] };
}

/** The page whose words carry `title`, rendered grey at DPI; null when none does. */
async function render(bytes, title, dir, name) {
  const pages = await readPdf(bytes);
  const index = pages.findIndex((p) => p.text.includes(title));
  if (index < 0) return null;
  const pdf = path.join(dir, `${name}.pdf`);
  writeFileSync(pdf, bytes);
  execFileSync("pdftoppm", ["-r", String(DPI), "-gray", "-f", String(index + 1), "-l", String(index + 1), "-singlefile", pdf, path.join(dir, name)]);
  return pgm(path.join(dir, `${name}.pgm`));
}

/**
 * Share of the frame's pixels that differ by more than a little grey between two issues, and
 * how many were inked at all, so "0 differ" also means "something was there".
 */
export async function frameDiff(before, after, frame, paperWidthIn, title, keepDir) {
  const dir = mkdtempSync(path.join(keepDir, "print-"));
  try {
    const a = await render(before, title, dir, "a");
    const b = await render(after, title, dir, "b");
    if (!a || !b) return { error: `no page names ${title}` };
    let differ = 0;
    let inked = 0;
    let total = 0;
    // The PDF page may be printed bigger than the Sheet's paper (ARCH D from 11x17): scale to it.
    const per = a.width / paperWidthIn;
    const x0 = Math.ceil(frame.xIn * per) + 3;
    const y0 = Math.ceil(frame.yIn * per) + 3;
    const x1 = Math.floor((frame.xIn + frame.widthIn) * per) - 3;
    const y1 = Math.floor((frame.yIn + frame.heightIn) * per) - 3;
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        total += 1;
        if (a.at(x, y) < 200) inked += 1;
        if (Math.abs(a.at(x, y) - b.at(x, y)) > 24) differ += 1;
      }
    }
    return { total, inked, differ };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
