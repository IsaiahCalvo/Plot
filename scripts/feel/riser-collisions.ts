/**
 * Riser collisions across jobs: words over words, and words a line runs through, on every riser
 * Sheet, as the page draws them (riserItemsForSheet). Usage:
 *   node scripts/feel/riser-collisions.ts <job.plt>... [--json]
 */
import fs from "node:fs";
import { applyAction, parsePlot } from "../../src/document/index.ts";
import { buildRiserModel } from "../../src/document/riser/riser-model.ts";
import { closetPlanOf } from "../../src/document/closets.ts";
import { riserItemsForSheet } from "../../src/document/riser/riser-sheets.ts";
import { textWidth, type RiserItem } from "../../src/document/riser/riser-items.ts";
import { isRiserSheet } from "../../src/document/riser/riser-sheets.ts";

type Box = { x0: number; y0: number; x1: number; y1: number; text: string; key: string };
const files = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const SHRINK = 0.01; // inches each side: letters that only kiss do not count

function textBox(item: Extract<RiserItem, { kind: "text" }>): Box {
  const w = textWidth(item.text, item.sizePt, item.bold);
  const size = item.sizePt / 72;
  const x0 = item.anchor === "end" ? item.x - w : item.anchor === "middle" ? item.x - w / 2 : item.x;
  const key = item.trace ? `${item.trace.kind}:${"key" in item.trace ? item.trace.key : item.trace.id}` : "";
  return { x0: x0 + SHRINK, y0: item.y - size * 0.72 + SHRINK, x1: x0 + w - SHRINK, y1: item.y + size * 0.2 - SHRINK, text: item.text, key };
}
const hit = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

function segHitsBox(x1: number, y1: number, x2: number, y2: number, b: Box): boolean {
  // Liang-Barsky clip of the segment against the box.
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dy = y2 - y1;
  const p = [-dx, dx, -dy, dy], q = [x1 - b.x0, b.x1 - x1, y1 - b.y0, b.y1 - y1];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i]! < 0) return false; continue; }
    const t = q[i]! / p[i]!;
    if (p[i]! < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t1 - t0 > 1e-6;
}

for (const file of files) {
  let document = parsePlot(fs.readFileSync(file, "utf8"));
  // --resend: every riser group sent to the next closet round, as a drag on the riser would, to see the layout hold.
  if (process.argv.includes("--resend")) {
    const plan = closetPlanOf(document);
    if (plan.closets.length < 2) continue;
    const groups = buildRiserModel(document).groups;
    for (const [i, group] of groups.entries()) {
      if (i % 3) continue;
      const at = plan.closets.findIndex((c) => c.id === group.closetId);
      const to = plan.closets[(at + 1) % plan.closets.length]!;
      document = applyAction({ document, action: { type: "setHomeCloset", deviceIds: group.deviceIds, closetId: to.id } });
    }
  }
  const sheets = document.sections.flatMap((s) => s.sheets).filter(isRiserSheet);
  for (const sheet of sheets) {
    let items: readonly RiserItem[];
    try { items = riserItemsForSheet(document, sheet); } catch (e) { console.log(`${file} ${sheet.id} ERROR ${(e as Error).message}`); continue; }
    const texts = items.filter((i): i is Extract<RiserItem, { kind: "text" }> => i.kind === "text" && i.text.trim() !== "").map(textBox);
    const words: string[] = [];
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i]!, texts[j]!)) words.push(`"${texts[i]!.text}" x "${texts[j]!.text}"`);
    const lines: string[] = [];
    for (const item of items) {
      if (item.kind !== "line") continue;
      for (const t of texts) if (segHitsBox(item.x1, item.y1, item.x2, item.y2, t)) lines.push(`line through "${t.text}"`);
    }
    for (const item of items) {
      if (item.kind !== "path") continue;
      let x = item.x, y = item.y;
      const own = item.trace ? `${item.trace.kind}:${"key" in item.trace ? item.trace.key : item.trace.id}` : "";
      for (const seg of item.segments) {
        const pts: [number, number][] = seg.kind === "L" ? [[seg.x, seg.y]] : [0.25, 0.5, 0.75, 1].map((t) => {
          const u = 1 - t;
          return [u * u * u * x + 3 * u * u * t * seg.x1 + 3 * u * t * t * seg.x2 + t * t * t * seg.x, u * u * u * y + 3 * u * u * t * seg.y1 + 3 * u * t * t * seg.y2 + t * t * t * seg.y];
        });
        for (const [nx, ny] of pts) {
          for (const t of texts) if (segHitsBox(x, y, nx, ny, t)) lines.push(`path${t.key === own ? " (own)" : ""} through "${t.text}"`);
          x = nx; y = ny;
        }
      }
    }
    for (const item of items) {
      if (item.kind !== "box") continue;
      const edges: [number, number, number, number][] = [[item.x, item.y, item.x + item.w, item.y], [item.x, item.y + item.h, item.x + item.w, item.y + item.h], [item.x, item.y, item.x, item.y + item.h], [item.x + item.w, item.y, item.x + item.w, item.y + item.h]];
      for (const t of texts) if (edges.some((e) => segHitsBox(...e, t))) lines.push(`box edge through "${t.text}"`);
    }
    const name = file.split("/").slice(-2, -1)[0];
    console.log(`${name} ${sheet.id}: ${words.length} word overlaps, ${lines.length} lines through words`);
    for (const w of words.slice(0, 6)) console.log(`   ${w}`);
    for (const l of lines.slice(0, 6)) console.log(`   ${l}`);
  }
}
