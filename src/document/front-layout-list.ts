import type { DrawingList } from "./front-data.ts";
import { clip, cloud, delta, FRONT_PAD_IN, HEAVY, lineIn, rule, table, text, widthOf, wrap, type FrontItem } from "./front-layout-kit.ts";
import { titleBaselineIn, TYPE } from "./paper-tokens.ts";

/**
 * The Drawing List, after SE-011's SEC-A04: Drawing Number, Drawing
 * Description, then one narrow column per issue headed by its revision number,
 * an X for each Sheet that went out, and a revision cloud with its delta round
 * the newest column (decision 6). Plot builds it from the Sheets, so it never
 * misses one. A long list fills side by side tables, then runs on to the next
 * Drawing List Sheet, as Galaxy's A04 and A05 do; the Revision Log follows the
 * last table. Rows never run past the frame: what does not fit is counted.
 */

const NUMBER_W = 1.7;
const ISSUE_W = 0.45;
/** Room between side by side tables for the delta off each one's corner. */
const GAP = 1.1;
/** The caption's baseline over the table. */
const CAPTION_UP = 0.16;
/** The table's top: its caption on the one title band every page shares (UI audit 4; it sat 0.56 in lower). */
const TOP = titleBaselineIn(TYPE.tableGH) - FRONT_PAD_IN + CAPTION_UP;
const HEAD_H = 0.68;
/** Where a log starts when it heads a column: its title on the list caption's line, its table at the list's top. */
const LOG_TOP = TOP - 0.5;
const PAD = 0.08;
/** SE-011's list type, scaled; it never shrinks, so a long list runs on to another Sheet as Galaxy's does. */
const SIZES: readonly { pt: number; rowH: number }[] = [{ pt: 18, rowH: 0.34 }];

type Size = (typeof SIZES)[number];
export type ListTable = { readonly x: number; readonly from: number; readonly to: number };
export type ListPage = { readonly tables: readonly ListTable[]; readonly log: { readonly x: number; readonly y: number } | null };
export type ListPlan = { readonly size: Size; readonly pages: readonly ListPage[]; readonly unplaced: number; readonly logPlaced: boolean; readonly descIn?: number };

/** The narrowest Description column a long list wraps into to fit one more table across. */
const NARROW_DESC_MIN = 5;

/**
 * Revision columns: always five, 0 to 4, as SE-011 A04 prints them to match the title block's five revision
 * rows, the ones not issued yet left blank; more once a job passes its fifth issue (UI audit 2).
 */
export const LIST_REVISION_COLUMNS = 5;
const issueCols = (list: DrawingList): number => Math.max(LIST_REVISION_COLUMNS, list.issues.length);

/** Column `i`'s header: the issue's own number, else the count carried on from the last numbered issue (0 to 4 on a new job). */
export function revisionHeader(list: DrawingList, i: number): string {
  const issue = list.issues[i];
  if (issue) return issue.number;
  const last = list.issues.at(-1);
  if (!last) return String(i);
  const n = Number(last.number);
  return /^\d+$/.test(last.number.trim()) ? String(n + i - (list.issues.length - 1)) : "";
}
/** The Description column fits its longest title, as SE-011's does, between 5.4 and 7.4 inches. */
function descW(list: DrawingList): number {
  if (list.descIn !== undefined) return list.descIn;
  const longest = Math.max(0, ...list.rows.map((row) => widthOf(row.title, SIZES[0]!.pt, false)));
  return Math.min(7.4, Math.max(5.4, longest + PAD * 2 + 0.05));
}
export const listTableWidth = (list: DrawingList): number => NUMBER_W + descW(list) + issueCols(list) * ISSUE_W;

function rowHeights(list: DrawingList, size: Size): number[] {
  const step = lineIn(size.pt, 1.2);
  return list.rows.map((row) => size.rowH + (wrap(row.title, descW(list) - PAD * 2, size.pt).length - 1) * step);
}

/** Blank rows the Pending RFI Log keeps for writing in, as SE-011 A04 keeps two under its one filled row. */
export const RFI_ROWS = 3;
/** The Pending RFI Log's rows: his RFIs, then blank rows to write in, one at least (UI audit 5). */
export function rfiRowCount(list: DrawingList): number {
  return Math.max(RFI_ROWS, (list.rfis?.length ?? 0) + 1);
}
/** The Pending RFI Log under the Revision Log: gap, title, a two-line header and its rows. */
const rfiHeight = (list: DrawingList, rows = rfiRowCount(list)): number => 0.45 + 0.5 + 0.7 + rows * 0.34;

/**
 * The logs print from the first day, the Revision Log with one blank row until the set is issued: a new
 * job's Drawing List was five rows in the corner of a bare Sheet, and the page changed its form at the
 * first issue (first-use walk, 2026-11-10). SE-011 A04 carries both logs on every issue.
 */
function logHeight(list: DrawingList, rfiRows = rfiRowCount(list)): number {
  return 0.75 + (Math.max(1, list.issues.length) + 1) * 0.64 + rfiHeight(list, rfiRows);
}

/** Rows into tables, tables into pages; then where the Revision Log goes. */
function planAt(list: DrawingList, size: Size, w: number, h: number, pages: number): ListPlan {
  const tw = listTableWidth(list);
  const across = Math.max(1, Math.floor((w + GAP) / (tw + GAP)));
  const room = h - TOP - HEAD_H - 0.1;
  const heights = rowHeights(list, size);
  const out: { tables: ListTable[]; log: ListPage["log"]; used: number[] }[] = [];
  let at = 0;
  for (let p = 0; p < pages && at < heights.length; p += 1) {
    const page = { tables: [] as ListTable[], log: null, used: [] as number[] };
    for (let t = 0; t < across && at < heights.length; t += 1) {
      let used = 0;
      const from = at;
      while (at < heights.length && (used + heights[at]! <= room || at === from)) used += heights[at++]!;
      page.tables.push({ x: t * (tw + GAP), from, to: at });
      page.used.push(used);
    }
    out.push(page);
  }
  if (out.length === 0) out.push({ tables: [{ x: 0, from: 0, to: 0 }], log: null, used: [0] });
  // A long Pending RFI Log carries on in the next column or on the next Page (rfiLayout): the log goes where its
  // Revision Log and the RFI log's first rows fit.
  const logH = logHeight(list, Math.min(rfiRowCount(list), RFI_ROWS));
  let logPlaced = logH === 0;
  const last = out.at(-1)!;
  if (!logPlaced && at >= heights.length) {
    const below = TOP + HEAD_H + last.used.at(-1)! + 0.45;
    // Beside the list when a table's width is free, both on the one title band: under it, a short job's whole
    // Drawing List sat in the left third of a bare Sheet (hub re-issue of 28 jobs, 2026-11-10, Davion A03).
    if (last.tables.length < across) last.log = { x: last.tables.length * (tw + GAP), y: LOG_TOP };
    else if (below + logH <= h) last.log = { x: last.tables.at(-1)!.x, y: below };
    else if (out.length < pages) out.push({ tables: [], log: { x: 0, y: LOG_TOP }, used: [] });
    logPlaced = Boolean(out.at(-1)!.log);
  }
  return { size, pages: out.map(({ tables, log }) => ({ tables, log })), unplaced: heights.length - at, logPlaced };
}

/** The largest type that fits on the Sheets there are; else the smallest, counting what is left over. */
export function planList(list: DrawingList, w: number, h: number, pages: number): ListPlan {
  const plan = planSized(list, w, h, pages);
  const tight = plan.unplaced > 0 || !plan.logPlaced || plan.pages.length > 1;
  if (!tight) return plan;
  // A long list whose titles widen its tables wraps them instead, when that fits one more table
  // across and so more of the list on these Sheets (UI audit 3, made by Claude 2026-10-04).
  const across = Math.max(1, Math.floor((w + GAP) / (listTableWidth(list) + GAP)));
  const desc = (w + GAP) / (across + 1) - GAP - NUMBER_W - issueCols(list) * ISSUE_W;
  if (desc < NARROW_DESC_MIN || desc >= descW(list)) return plan;
  const narrow = planSized({ ...list, descIn: desc }, w, h, pages);
  const better =
    narrow.unplaced < plan.unplaced ||
    (narrow.unplaced === plan.unplaced && narrow.logPlaced && !plan.logPlaced) ||
    (narrow.unplaced === plan.unplaced && narrow.logPlaced === plan.logPlaced && narrow.pages.length < plan.pages.length);
  return better ? { ...narrow, descIn: desc } : plan;
}

function planSized(list: DrawingList, w: number, h: number, pages: number): ListPlan {
  let plan = planAt(list, SIZES[0]!, w, h, pages);
  for (const size of SIZES.slice(1)) {
    if (plan.unplaced === 0 && plan.logPlaced) return plan;
    plan = planAt(list, size, w, h, pages);
  }
  return plan;
}

function header(out: FrontItem[], list: DrawingList, x: number, size: Size): void {
  const y = TOP;
  const pt = size.pt;
  out.push({ kind: "box", x, y, w: NUMBER_W, h: HEAD_H }, { kind: "box", x: x + NUMBER_W, y, w: descW(list), h: HEAD_H });
  // The two header lines centered as one block, clear of both rules.
  const cap = (pt / 72) * 0.72;
  const step = lineIn(pt, 1.2);
  out.push(text(x + NUMBER_W / 2, y + HEAD_H / 2 - step / 2 + cap / 2, "Drawing", pt, true, "middle"), text(x + NUMBER_W / 2, y + HEAD_H / 2 + step / 2 + cap / 2, "Number", pt, true, "middle"));
  out.push(text(x + NUMBER_W + descW(list) / 2, y + HEAD_H / 2 + (pt / 72) * 0.35, "Drawing Description", pt, true, "middle"));
  for (let i = 0; i < issueCols(list); i += 1) {
    const left = x + NUMBER_W + descW(list) + i * ISSUE_W;
    out.push({ kind: "box", x: left, y, w: ISSUE_W, h: HEAD_H });
    const label = revisionHeader(list, i);
    if (label) out.push(text(left + ISSUE_W / 2, y + HEAD_H / 2 + (pt / 72) * 0.35, clip(label, ISSUE_W - 0.08, pt, true), pt, true, "middle"));
  }
}

/** A heavy rule where one Section's Sheets end and the next begin, as SE-011 draws one under A04. */
function sectionRules(out: FrontItem[], list: DrawingList, table: ListTable, size: Size, x: number, w: number): void {
  const heights = rowHeights(list, size);
  let y = TOP + HEAD_H;
  for (let i = table.from; i < table.to; i += 1) {
    const row = list.rows[i]!;
    const before = list.rows[i - 1];
    // The Attached rows are their own group under the last Section.
    const group = (item: typeof row): string => (item.attached ? "attached" : item.number[0] ?? "");
    if (i > table.from && before && group(row) !== group(before)) out.push(rule(x, y, x + w, y, HEAVY));
    y += heights[i]!;
  }
}

function tableItems(out: FrontItem[], list: DrawingList, part: ListTable, size: Size): number {
  const tw = listTableWidth(list);
  // The caption sits just over the table, as SE-011's does.
  out.push(text(part.x, TOP - CAPTION_UP, "Drawing List", size.pt, true));
  out.push(text(part.x + tw, TOP - CAPTION_UP, "Revision Number", size.pt, true, "end"));
  header(out, list, part.x, size);
  const marks = (row: DrawingList["rows"][number]) => Array.from({ length: issueCols(list) }, (_, i) => (row.marks[i] ? "X" : ""));
  const rows = list.rows.slice(part.from, part.to).map((row) => [row.number, row.title, ...marks(row)]);
  const columns = [{ label: "", w: NUMBER_W, align: "middle" as const }, { label: "", w: descW(list) }, ...Array.from({ length: issueCols(list) }, () => ({ label: "", w: ISSUE_W, align: "middle" as const }))];
  const bottom = table(out, { x: part.x, y: TOP + HEAD_H, columns, rows, sizePt: size.pt, rowH: size.rowH, headH: 0 });
  sectionRules(out, list, part, size, part.x, tw);
  if (list.issues.length > 0) {
    // The cloud hugs the newest column; its delta sits off the table's bottom right corner, clear of the blank columns.
    const left = part.x + NUMBER_W + descW(list) + (list.issues.length - 1) * ISSUE_W;
    // Small scallops so the cloud stays clear of the next column's X marks.
    out.push(cloud(left - 0.02, TOP - 0.02, ISSUE_W + 0.04, bottom - TOP + 0.04, undefined, 0.1));
    delta(out, part.x + tw + 0.4, bottom + 0.1, 0.4, list.issues.at(-1)!.number);
  }
  return bottom;
}

/**
 * SE-011's Revision Log and Pending RFI Log (guide drawing-list.md): a plain bold title at the list's
 * own size, no rule. The log takes SE-011's headers (Revision Number, Revision Date, Project Number,
 * Revision Description) and keeps Plot's Reflects Changes Up To (ruling 2026-10-02). The RFI log has
 * SE-011's three columns: the RFIs typed on the Drawing List panel or with `plot front rfi`, then
 * blank rows to write in (UI audit 5, made by Claude 2026-10-06, Isaiah may overrule).
 */
/** The Revision Log's title and table; returns its table's bottom. */
function revisionLog(out: FrontItem[], list: DrawingList, at: { x: number; y: number }, w: number): number {
  const pt = SIZES[0]!.pt;
  const rowH = SIZES[0]!.rowH;
  out.push(text(at.x, at.y + 0.5 - CAPTION_UP, "Revision Log", pt, true));
  const job = list.jobNumber ?? "";
  // The job number stays on one line ("SAMPLE-0" over "1" read as two numbers, UI audit 5): its column
  // takes the room it needs from the description's.
  const projectW = Math.min(w * 0.3, Math.max(w * 0.14, widthOf(job, pt, false) + 0.2));
  const columns = [
    { label: "Revision Number", w: w * 0.14, align: "middle" as const },
    { label: "Revision Date", w: w * 0.13, align: "middle" as const },
    { label: "Project Number", w: projectW, align: "middle" as const },
    { label: "Revision Description", w: w * 0.45 - projectW },
    { label: "Reflects Changes Up To", w: w * 0.28 },
  ];
  const rows = list.issues.length === 0 ? [["", "", "", "", ""]] : list.issues.map((issue) => [issue.number, issue.date, job, issue.description, issue.basis]);
  const bottom = table(out, { x: at.x, y: at.y + 0.5, columns, rows, sizePt: pt, rowH, headH: rowH * 2 });
  // The hint sits beside the log's title, where the first row will be written.
  if (list.issues.length === 0) out.push({ kind: "hint", x: at.x + 2.2, y: at.y + 0.5 - CAPTION_UP, text: "No issue yet. Issue the set and revision 0 gets an X for each Page.", sizePt: 18 });
  return bottom;
}

const rfiColumns = (w: number) => [
  { label: "GC RFI Number", w: w * 0.18, align: "middle" as const },
  // SE-011 heads this "SE RFI Number": Schneider Electric's own initials. Plot is sold to any contractor, so it says Contractor.
  { label: "Contractor RFI Number", w: w * 0.18, align: "middle" as const },
  { label: "RFI Description", w: w * 0.64 },
];

/** One run of the Pending RFI Log: rows `from` to `to` in a column at x, its title's line at y. */
export type RfiChunk = { readonly page: number; readonly x: number; readonly y: number; readonly w: number; readonly from: number; readonly to: number };

/** More height for an RFI row whose words wrap, so its last line stands clear of the rule under it (inches). */
export const RFI_WRAP_PAD = 0.06;

/** How far down a page the log may run: clear of the frame and of the hint line at its foot. */
const RFI_FOOT = 0.4;
/** Room between the log and its next column: no delta sits between them, as one does between list tables. */
const RFI_GAP = 0.6;

/**
 * Where the Pending RFI Log's rows go. It starts under the Revision Log and runs down the page; rows that do not fit
 * carry on in a column beside it, then on the next Drawing List Page, each run under its own title and header. Amity
 * (blind test 04, round 2) had 31 spots to confirm and the log ran off the bottom of A03.
 */
export function rfiLayout(given: DrawingList, w: number, h: number, pages: number): { readonly chunks: readonly RfiChunk[]; readonly left: number } {
  const plan = planList(given, w, h, pages);
  const list = plan.descIn === undefined ? given : { ...given, descIn: plan.descIn };
  const rows = rfiRows(list);
  const at = plan.pages.findIndex((page) => page.log);
  if (at < 0) return { chunks: [], left: rows.length };
  const log = plan.pages[at]!.log!;
  const logW = Math.min(Math.max(listTableWidth(list), 10), w - log.x);
  const pt = SIZES[0]!.pt;
  const rowH = SIZES[0]!.rowH;
  const step = lineIn(pt, 1.2);
  const heightsAt = (colW: number): number[] => {
    const columns = rfiColumns(colW);
    return rows.map((row) => {
      const most = Math.max(1, ...row.map((value, i) => wrap(value, columns[i]!.w - PAD * 2, pt, false).length));
      return rowH + (most - 1) * step + (most > 1 ? RFI_WRAP_PAD : 0);
    });
  };
  const chunks: RfiChunk[] = [];
  let page = at;
  let x = log.x;
  let colW = logW;
  let heights = heightsAt(colW);
  let y = revisionLog([], list, log, logW) + 0.45;
  let next = 0;
  while (next < rows.length) {
    let bottom = y + 0.5 + rowH * 2;
    const from = next;
    while (next < rows.length && bottom + heights[next]! <= h - RFI_FOOT) bottom += heights[next++]!;
    if (next > from) chunks.push({ page, x, y, w: colW, from, to: next });
    if (next >= rows.length) break;
    // The next column on this page, a little narrower if it must be, else the top of the next Drawing List Page.
    const beside = x + colW + RFI_GAP;
    if (Math.min(logW, w - beside) >= logW * 0.75) {
      x = beside;
      colW = Math.min(logW, w - beside);
    } else if (page + 1 < pages) {
      page += 1;
      x = 0;
      colW = Math.min(logW, w);
    } else break;
    heights = heightsAt(colW);
    y = LOG_TOP;
  }
  return { chunks, left: rows.length - next };
}

function rfiItems(out: FrontItem[], list: DrawingList, chunk: RfiChunk, x0: number, first: boolean): void {
  const pt = SIZES[0]!.pt;
  const rowH = SIZES[0]!.rowH;
  const x = x0 + chunk.x;
  out.push(text(x, chunk.y + 0.5 - CAPTION_UP, first ? "Pending RFI Log" : "Pending RFI Log (continued)", pt, true));
  table(out, { x, y: chunk.y + 0.5, columns: rfiColumns(chunk.w), rows: rfiRows(list).slice(chunk.from, chunk.to), sizePt: pt, rowH, headH: rowH * 2, wrapPad: RFI_WRAP_PAD });
}

function rfiRows(list: DrawingList): string[][] {
  const typed = (list.rfis ?? []).map((rfi) => [rfi.gc, rfi.se, rfi.description]);
  return [...typed, ...Array.from({ length: rfiRowCount(list) - typed.length }, () => ["", "", ""])];
}

/** "4 Pending RFI rows": the log's rows left off. */
export function rfiLeftWords(count: number): string {
  return `${count} Pending RFI row${count === 1 ? "" : "s"}`;
}

/** The rows left off, Sheets and Attached documents counted apart: an Attached row is not a Sheet. */
export function leftOverWords(rows: DrawingList["rows"], joiner = ", "): string {
  const attached = rows.filter((row) => row.attached).length;
  const sheets = rows.length - attached;
  const parts = [
    ...(sheets > 0 ? [`${sheets} more Page${sheets === 1 ? "" : "s"}`] : []),
    ...(attached > 0 ? [`${attached} attached document${attached === 1 ? "" : "s"}`] : []),
  ];
  return parts.join(joiner);
}

/** One page of the list inside a box `w` by `h` at `x0`; `page` counts the Drawing List Sheets from 0. */
export function drawingListItems(given: DrawingList, x0: number, w: number, h: number, page = 0, pages = 1, combined = false): FrontItem[] {
  const plan = planList(given, w, h, pages);
  const list = plan.descIn === undefined ? given : { ...given, descIn: plan.descIn };
  const out: FrontItem[] = [];
  const mine = plan.pages[page];
  const rfi = rfiLayout(given, w, h, pages);
  const runs = rfi.chunks.filter((chunk) => chunk.page === page);
  for (const chunk of runs) rfiItems(out, list, chunk, x0, chunk === rfi.chunks[0]);
  if (!mine && runs.length > 0) {
    if (page === pages - 1 && rfi.left > 0) out.push({ kind: "hint", x: x0, y: h - 0.15, text: `${rfiLeftWords(rfi.left)} ${rfi.left === 1 ? "does" : "do"} not fit. Add a Drawing List Page for the rest.`, sizePt: 18 });
    return out;
  }
  if (!mine) {
    out.push({ kind: "hint", x: x0, y: 1, text: "The list fits on the Pages before this one. Delete this Page or leave it blank.", sizePt: 18 });
    return out;
  }
  let bottom = TOP;
  for (const item of mine.tables) bottom = Math.max(bottom, tableItems(out, list, { ...item, x: x0 + item.x }, plan.size));
  // A list too long for its log to follow says so itself; else the log carries the hint.
  if (list.issues.length === 0 && page === 0 && !plan.pages.some((item) => item.log)) {
    out.push({ kind: "hint", x: x0, y: bottom + 0.45, text: "No issue yet. Issue the set and revision 0 gets an X for each Page.", sizePt: 18 });
  }
  // The log reads wider than a narrow list, up to the frame's edge.
  if (mine.log) revisionLog(out, list, { x: x0 + mine.log.x, y: mine.log.y }, Math.min(Math.max(listTableWidth(list), 10), w - mine.log.x));
  const last = page === pages - 1;
  if (last && (plan.unplaced > 0 || !plan.logPlaced)) {
    const what = plan.unplaced > 0 ? `${leftOverWords(list.rows.slice(list.rows.length - plan.unplaced))} and the Revision Log do not fit.` : "The Revision Log does not fit.";
    const fix = combined ? "Give the Drawing List its own Page." : "Add a Drawing List Page for the rest.";
    out.push({ kind: "hint", x: x0, y: h - 0.15, text: `${what} ${fix}`, sizePt: 18 });
  } else if (last && rfi.left > 0) {
    const fix = combined ? "Give the Drawing List its own Page." : "Add a Drawing List Page for the rest.";
    out.push({ kind: "hint", x: x0, y: h - 0.15, text: `${rfiLeftWords(rfi.left)} ${rfi.left === 1 ? "does" : "do"} not fit. ${fix}`, sizePt: 18 });
  }
  return out;
}
