// Page by page: each Sheet drawn by `plot page render` in both jobs, then the
// words (pdftotext) and the pixels (pdftoppm, gray) compared with a tolerance.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

/** pdftotext -layout, with runs of spaces closed up so a column nudge is not a word change. */
export function pageWords(pdf) {
  const text = execFileSync("pdftotext", ["-layout", pdf, "-"], { encoding: "utf8" });
  return text.split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
}

/** A gray raster of the one-page PDF: { width, height, pixels }. */
export function pageGray(pdf, dpi) {
  const out = execFileSync("pdftoppm", ["-r", String(dpi), "-gray", "-singlefile", pdf], { maxBuffer: 512 * 1024 * 1024 });
  // PGM: "P5\n<w> <h>\n<max>\n" then one byte a pixel.
  let at = 0;
  const fields = [];
  while (fields.length < 4) {
    while (out[at] === 0x20 || out[at] === 0x0a || out[at] === 0x0d || out[at] === 0x09) at += 1;
    if (out[at] === 0x23) {
      while (out[at] !== 0x0a) at += 1;
      continue;
    }
    let word = "";
    while (out[at] > 0x20) word += String.fromCharCode(out[at++]);
    fields.push(word);
  }
  at += 1;
  return { width: Number(fields[1]), height: Number(fields[2]), pixels: out.subarray(at) };
}

/** Pixels that differ by more than `level` (0-255), and where they sit (a box in inches). */
export function pixelDiff(a, b, dpi, level = 48) {
  if (a.width !== b.width || a.height !== b.height) return { differ: a.width * a.height, share: 1, box: null };
  let differ = 0;
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let i = 0; i < a.pixels.length; i += 1) {
    if (Math.abs(a.pixels[i] - b.pixels[i]) <= level) continue;
    differ += 1;
    const x = i % a.width;
    const y = (i - x) / a.width;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  const r = (v) => Math.round((v / dpi) * 100) / 100;
  return { differ, share: differ / (a.width * a.height), box: differ ? { x: r(x0), y: r(y0), w: r(x1 - x0 + 1), h: r(y1 - y0 + 1) } : null };
}

/** Lines in one list and not the other (a multiset difference), at most `limit` of each. */
export function wordDiff(a, b, limit = 6) {
  const count = new Map();
  for (const line of a) count.set(line, (count.get(line) ?? 0) + 1);
  const onlyB = [];
  for (const line of b) {
    const n = count.get(line) ?? 0;
    if (n > 0) count.set(line, n - 1);
    else onlyB.push(line);
  }
  const onlyA = [...count].flatMap(([line, n]) => Array(n).fill(line));
  return { onlyOriginal: onlyA.slice(0, limit), onlyRebuilt: onlyB.slice(0, limit), lines: onlyA.length + onlyB.length };
}

/**
 * Renders `sheet` in both jobs and compares. A page matches when its words
 * are the same and under `share` of its pixels differ (antialiasing and a
 * glyph a hair over are tolerated; a moved device or a missing line is not).
 */
export function comparePage({ plotA, plotB, jobA, jobB, sheet, dir, dpi = 60, share = 0.0005 }) {
  const a = path.join(dir, `original-${sheet}.pdf`);
  const b = path.join(dir, `rebuilt-${sheet}.pdf`);
  plotA("page", "render", jobA, sheet, "--pdf", a);
  try {
    plotB("page", "render", jobB, sheet, "--pdf", b);
  } catch (error) {
    return { sheet, match: false, why: `The rebuilt job has no ${sheet}: ${error.message.split(": ").pop()}` };
  }
  const words = wordDiff(pageWords(a), pageWords(b));
  const pixels = pixelDiff(pageGray(a, dpi), pageGray(b, dpi), dpi);
  const match = words.lines === 0 && pixels.share <= share;
  return { sheet, match, wordsSame: words.lines === 0, pixelShare: Math.round(pixels.share * 1e6) / 1e4, pixelBoxIn: pixels.box, ...(words.lines ? { words } : {}), bytes: [readFileSync(a).length, readFileSync(b).length] };
}
