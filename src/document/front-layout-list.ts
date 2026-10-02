import type { DrawingList } from "./front-data.ts";
import { clip, heading, HEAVY, lineIn, rule, table, text, type FrontItem } from "./front-layout-kit.ts";

/**
 * The Drawing List, after SE-011's SEC-A04: Drawing Number, Drawing
 * Description, then one narrow column per issue with its revision number and
 * date on top and an X for each Sheet that went out (decision 6). Plot builds
 * it from the Sheets, so it can never miss one. A long list breaks into side
 * by side tables with the heading repeated; under them, the Revision Log.
 */

const PT = 16;
const NUMBER_W = 2;
const DESC_W = 7.4;
const ISSUE_W = 1.1;
const GAP = 0.6;

function tableWidth(list: DrawingList): number {
  return NUMBER_W + DESC_W + Math.max(1, list.issues.length) * ISSUE_W;
}

function header(out: FrontItem[], list: DrawingList, x: number, y: number, headH: number): void {
  out.push({ kind: "box", x, y, w: NUMBER_W, h: headH }, { kind: "box", x: x + NUMBER_W, y, w: DESC_W, h: headH });
  out.push(text(x + NUMBER_W / 2, y + headH / 2 - 0.02, "Drawing", PT, true, "middle"), text(x + NUMBER_W / 2, y + headH / 2 + lineIn(PT), "Number", PT, true, "middle"));
  out.push(text(x + NUMBER_W + DESC_W / 2, y + headH / 2 + 0.07, "Drawing Description", PT, true, "middle"));
  let left = x + NUMBER_W;
  left += DESC_W;
  if (list.issues.length === 0) {
    out.push({ kind: "box", x: left, y, w: ISSUE_W, h: headH });
    return;
  }
  list.issues.forEach((issue, index) => {
    out.push({ kind: "box", x: left, y, w: ISSUE_W, h: headH });
    out.push(text(left + ISSUE_W / 2, y + headH / 2 - 0.02, clip(issue.number || String(index), ISSUE_W - 0.08, PT, true), PT, true, "middle"));
    out.push(text(left + ISSUE_W / 2, y + headH / 2 + lineIn(10), clip(issue.date, ISSUE_W - 0.06, 9), 9, false, "middle"));
    left += ISSUE_W;
  });
  // The newest issue is outlined heavy, where Schneider draws its cloud.
  const last = x + NUMBER_W + DESC_W + (list.issues.length - 1) * ISSUE_W;
  out.push(rule(last, y, last + ISSUE_W, y, HEAVY), rule(last, y, last, y + headH, HEAVY), rule(last + ISSUE_W, y, last + ISSUE_W, y + headH, HEAVY));
}

/** Rows per table and the row height that fit the frame. */
function fitRows(count: number, tables: number, room: number): { perTable: number; rowH: number } {
  const perTable = Math.max(1, Math.ceil(count / tables));
  return { perTable, rowH: Math.min(0.38, room / perTable) };
}

export function drawingListItems(list: DrawingList, x0: number, w: number, h: number): FrontItem[] {
  const out: FrontItem[] = [];
  const tw = tableWidth(list);
  const across = Math.max(1, Math.floor((w + GAP) / (tw + GAP)));
  const headH = 0.72;
  const top = 0.75;
  const logRoom = list.issues.length > 0 ? 0.9 + (list.issues.length + 1) * 0.36 : 0;
  // One table if it fits; more side by side only when the rows need them.
  let tables = 1;
  while (tables < across && (h - top - headH - 0.2) / Math.ceil(list.rows.length / tables) < 0.24) tables += 1;
  const lastRoom = h - top - headH - 0.2 - (tables === across ? 0 : logRoom);
  const { perTable, rowH } = fitRows(list.rows.length, tables, Math.min(h - top - headH - 0.2, lastRoom > 2 ? lastRoom : h - top - headH - 0.2));
  let bottom = top;
  for (let t = 0; t < tables; t += 1) {
    const x = x0 + t * (tw + GAP);
    out.push(text(x, 0.45, "Drawing List", PT + 3, true));
    if (list.issues.length > 0) out.push(text(x + tw, 0.45, "Revision", PT + 3, true, "end"));
    header(out, list, x, top, headH);
    const rows = list.rows.slice(t * perTable, (t + 1) * perTable).map((row) => [row.number, row.title, ...(list.issues.length === 0 ? [""] : row.marks.map((mark) => (mark ? "X" : "")))]);
    const columns = [{ label: "", w: NUMBER_W, align: "middle" as const }, { label: "", w: DESC_W }, ...Array.from({ length: Math.max(1, list.issues.length) }, () => ({ label: "", w: ISSUE_W, align: "middle" as const }))];
    // The table helper draws a header row; give it zero height under ours.
    const end = table(out, { x, y: top + headH, columns, rows, sizePt: Math.min(PT, rowH * 40), rowH, headH: 0 });
    bottom = Math.max(bottom, end);
  }
  if (list.issues.length === 0) {
    out.push({ kind: "hint", x: x0, y: bottom + 0.45, text: "No issue yet. Issue the set and it gets a revision column with an X for each Sheet.", sizePt: 18 });
    return out;
  }
  const logX = x0 + (tables < across ? tables * (tw + GAP) : 0);
  const logY = tables < across ? 0.2 : bottom + 0.4;
  if (tables >= across && logY + logRoom > h) return out;
  const logW = Math.min(w - (logX - x0), 16);
  let y = heading(out, logX, logY, logW, "Revision Log", PT + 5);
  const columns = [{ label: "#", w: logW * 0.07, align: "middle" as const }, { label: "Date", w: logW * 0.14, align: "middle" as const }, { label: "Description", w: logW * 0.39 }, { label: "Reflects Changes Up To", w: logW * 0.4 }];
  y = table(out, { x: logX, y, columns, rows: list.issues.map((issue) => [issue.number, issue.date, issue.description, issue.basis]), sizePt: PT - 2, rowH: 0.36 });
  void y;
  return out;
}
