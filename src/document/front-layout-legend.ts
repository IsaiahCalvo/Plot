import { canvasPt, titleBaselineIn, TYPE } from "./paper-tokens.ts";
import type { Abbreviation } from "./front-matter.ts";
import { cablePartText, type CableType } from "./cable-types.ts";
import type { Labeling, LegendSymbol, TypicalIndexRow } from "./front-data.ts";
import type { SymbolStyle } from "./plan-symbols.ts";
import type { FigureLook } from "./figure-look.ts";
import { STATUS_LEGEND, STATUS_MARK, statusMarkRing, statusMarkWidthIn, type DeviceStatus } from "./device-status.ts";
import { DORI_PURPOSES, DORI_TONE, type ViewPurpose } from "./view-cone.ts";
import { PATHWAY_WORD, type PathwayKind } from "./pathways.ts";
import { fitName, FRONT_PAD_IN, heading, lineIn, rule, text, widthOf, wrap, type Column, type FrontItem } from "./front-layout-kit.ts";

/**
 * The Legend, after SE-011's Legend Page (SEC-A02): three columns, each under a
 * bold heading with a rule. Symbols on the left, Abbreviations and Device
 * Labeling in the middle, Cable Types and the Typical index on the right. Only
 * what the set uses prints; an empty part shows a hint on screen and nothing
 * on paper.
 */

export type LegendInput = {
  readonly symbols: readonly LegendSymbol[];
  /** Two or more Buildings, when the job has them: the Qty column splits into one per Building (front-data.ts legendBuildings). */
  readonly buildings?: readonly string[];
  /** The job's symbol set (plan-symbols.ts). */
  readonly symbolStyle?: SymbolStyle;
  readonly abbreviations: readonly Abbreviation[];
  readonly labeling: Labeling | null;
  readonly cables: readonly CableType[];
  readonly typicals: readonly TypicalIndexRow[];
  /** The renovation statuses the job's Devices use, New left out: each gets its mark under the Symbols (device-status.ts). */
  readonly statuses?: readonly DeviceStatus[];
  /** The DORI zones some plan in the set draws (DORI bands on), and the Camera views color: each gets a swatch under the Symbols. */
  readonly dori?: { readonly color: string; readonly purposes: readonly ViewPurpose[] };
  /** The kinds of coverage some plan in the set draws (Coverage Layer on), and that Layer's color: each gets a swatch under the Symbols. */
  readonly coverage?: { readonly color: string; readonly roles: readonly CoverageRole[] };
  /** The GC's hand-holes and conduit, when the job draws a hand-hole (site-work.ts siteWorkRows): item, quantity, notes. */
  readonly siteWork?: readonly (readonly string[])[];
  /** The kinds of route some plan in the set draws, home runs left out (they say where they go): each gets its line under the Symbols. */
  readonly pathways?: readonly Exclude<PathwayKind, "homeRun">[];
  /**
   * The racks and fiber gear EDC furnishes in the closets, with their counts, on a set whose plans place no Blocks: then
   * the closets' gear is what the set draws (EDC's Linde Keasbey legend keys RACK and the fiber panels, round 2 gap 3).
   */
  readonly closetGear?: readonly { readonly words: string; readonly qty: number }[];
};

export type CoverageRole = "gateway" | "radio" | "motion" | "other";
/** What each coverage shape on a plan stands for, in the order the key lists them. */
const COVERAGE_WORDS: readonly { readonly role: CoverageRole; readonly words: string }[] = [
  { role: "gateway", words: "Wireless gateway reach" },
  { role: "radio", words: "Radio beam" },
  { role: "motion", words: "Motion sensor coverage" },
  { role: "other", words: "Coverage area" },
];

/** Schneider's legend on 11x17: column heads 9.96 pt bold, body 8.04 pt (tokens.json; canvas points). */
const HEAD_PT = canvasPt(TYPE.legendHeading);
/** Where each column's heading starts: its words on the one title band every page shares (UI audit 4; they sat 0.42 in lower). */
const TOP = titleBaselineIn(TYPE.legendHeading) - FRONT_PAD_IN - HEAD_PT / 72;
/** The tag bubble box's heading (SE-011's "Device Labeling"); the Legend view finds the box by it. */
export const LABELING_HEADING = "Block Labeling";
/** The Block Labeling box's own small bold headings. */
const SUB_PT = 16;
const BODY_PT = canvasPt(8.04);
/** The smallest a Building's name goes over its count: 4.6 pt on 11x17, as a plan's smallest letters. */
const MIN_HEAD_PT = 10;
/** The bubble's and leaders' weight: SE-011's 0.75 pt, scaled. */
const LEAD = 0.022;

/** A printed Legend line: a symbol row, or the part of one whose Devices share a status that is not New. */
export type LegendLine = LegendSymbol & { readonly status?: Exclude<DeviceStatus, "new" | "relocate">; readonly look?: FigureLook; readonly perBuilding?: { readonly [building: string]: number } };

const STATUS_SUFFIX = { existing: "existing", future: "future", remove: "to remove" } as const;

/**
 * Each symbol row as it prints: this contract's Devices on one line, and a
 * line more for those that are existing, a later phase's or coming out, drawn
 * screened gray as on the plan, each with its own count. A relocated Device
 * is this contract's work and counts with the new ones.
 */
export function legendLines(rows: readonly LegendSymbol[]): LegendLine[] {
  return rows.flatMap((row): LegendLine[] => {
    const by = row.byStatus ?? {};
    const apart = (["existing", "future", "remove"] as const).filter((status) => (by[status] ?? 0) > 0);
    // Each line's count in each Building: this contract's work, or the Devices of one status.
    const split = (status?: (typeof apart)[number]) => {
      if (!row.byBuilding) return {};
      const perBuilding: { [building: string]: number } = {};
      for (const [building, count] of Object.entries(row.byBuilding)) {
        const off = count.byStatus ?? {};
        perBuilding[building] = status ? off[status] ?? 0 : count.placed - apart.reduce((sum, one) => sum + (off[one] ?? 0), 0);
      }
      return { perBuilding };
    };
    if (apart.length === 0) return [{ ...row, ...split() }];
    const work = row.placed - apart.reduce((sum, status) => sum + (by[status] ?? 0), 0);
    const { byStatus: _all, ...plain } = row;
    return [
      ...(work > 0 ? [{ ...plain, placed: work, ...split() }] : []),
      ...apart.map((status): LegendLine => ({ ...plain, placed: by[status] ?? 0, ...split(status), name: `${row.name}, ${STATUS_SUFFIX[status]}`, status, look: status === "remove" ? { screen: true, dashed: true } : { screen: true } })),
    ];
  });
}

/** A Building's Qty heading: its name, or "Other" for Devices on a Sheet with no Building. */
const buildingHead = (building: string): string => building || "Other";

function symbolsColumn(out: FrontItem[], symbols: readonly LegendSymbol[], x: number, w: number, h: number, style: SymbolStyle = "edc", statuses: readonly DeviceStatus[] = [], dori?: LegendInput["dori"], coverage?: LegendInput["coverage"], buildings: readonly string[] = [], pathways: readonly Exclude<PathwayKind, "homeRun">[] = [], gear: LegendInput["closetGear"] = []): void {
  let y = heading(out, x, TOP, w, "Symbols", HEAD_PT);
  // The status marks take their rows at the foot of the column, only for the statuses the job uses.
  const marks = statuses.filter((status) => status !== "new");
  h -= marks.length > 0 ? 0.4 + marks.length * 0.42 : 0;
  // So does the key to the DORI bands, only while a plan draws them.
  const zones = dori ? DORI_PURPOSES.filter((item) => dori.purposes.includes(item.id)).reverse() : [];
  h -= zones.length > 0 ? 0.4 + zones.length * DORI_ROW : 0;
  // And the key to coverage shapes (hub, 2026-11-12: a beam printed green with nothing on the Legend to say what it was).
  const reach = coverage ? COVERAGE_WORDS.filter((item) => coverage.roles.includes(item.role)) : [];
  h -= reach.length > 0 ? 0.4 + reach.length * DORI_ROW : 0;
  // And the key to the routes the plans draw: a fiber job's J-hook route was the only thing on its plan, and the Legend
  // listed nothing (Linde Keasbey, blind test set 5 job 03 gap 5; EDC's legend there keys the route with the racks).
  h -= pathways.length > 0 ? 0.4 + pathways.length * DORI_ROW : 0;
  const rows = legendLines(symbols);
  if (rows.length === 0) {
    out.push({ kind: "hint", x, y: y + 0.3, text: "Place Blocks on a plan. Each kind you place gets a row here.", sizePt: 18 });
    if (pathways.length > 0) pathwayRows(out, pathways, x, y + 0.6, w, BODY_PT);
    if (gear.length > 0) closetGearRows(out, gear, x, y + 0.6 + (pathways.length > 0 ? 0.4 + pathways.length * DORI_ROW : 0), w, BODY_PT);
    return;
  }
  // A job of several Buildings heads a count column for each. Names too long for one line stand over the rows in lines
  // of their own: five schools' heads each read four letters and three dots (KAL-973).
  const split = buildings.length >= 2;
  const crowded = (colW: number, body: number): boolean => split && buildings.some((one) => widthOf(buildingHead(one), body, true) > (colW * 0.5) / buildings.length - 0.1);
  // SE-011's pitch is 0.21 in on ANSI B, 0.46 in here; a long list tightens to fit, down to 0.3 in.
  // Past that the symbols run in two lists side by side, as the abbreviations do, so the
  // Device Status rows stay on the page (bughunt 34).
  const headRoom = crowded(w, 9) ? 0.9 : 0;
  const room = h - y - headRoom - 0.2;
  const cols = room / rows.length < 0.3 ? 2 : 1;
  const per = Math.ceil(rows.length / cols);
  const colW = w / cols;
  // Two lists keep the tightest pitch, so the type does not grow and cut a camera's model off its name.
  let rowH = cols > 1 ? 0.3 : Math.max(0.3, Math.min(0.55, room / per));
  // SE-011's symbols stand about 80 percent of their row.
  const size = Math.min(0.62, rowH * 1.15);
  const body = Math.min(BODY_PT, Math.max(9, rowH * 36));
  let top = y;
  let bottom = y;
  // The count column, as EDC's own plan legends carry one beside each symbol. A job of several Buildings counts each
  // apart, as EDC prints each school's own legend (Amity, blind test 04): a column a Building, headed by its name.
  // Each column is as wide as its longest name, the counts together never more than half the list's width.
  const stacked = crowded(colW, body);
  const eachW = split ? Math.min((colW * 0.5) / buildings.length, Math.max(0.75, ...buildings.map((one) => widthOf(buildingHead(one), body, true) + 0.15))) : 0.75;
  // Stacked, each column is as wide as its own longest word, in type small enough that no word breaks.
  const wordW = (one: string, pt: number): number => Math.max(0.5, ...buildingHead(one).split(/\s+/).map((word) => widthOf(word, pt, true) + 0.16));
  let headPt = body;
  while (stacked && headPt > MIN_HEAD_PT && buildings.reduce((sum, one) => sum + wordW(one, headPt), 0) > colW * 0.62) headPt = Math.max(MIN_HEAD_PT, headPt - 0.5);
  const asked = buildings.map((one) => (stacked ? wordW(one, headPt) : eachW));
  const fits = stacked ? Math.min(1, (colW * 0.62) / asked.reduce((sum, one) => sum + one, 0)) : 1;
  const widths = asked.map((one) => one * fits);
  const qtyW = split ? widths.reduce((sum, one) => sum + one, 0) : 0.75;
  /** How far a Building's column ends short of the list's right side. */
  const short = (k: number): number => widths.slice(k + 1).reduce((sum, one) => sum + one, 0);
  const heads = stacked ? buildings.map((one, k) => wrap(buildingHead(one), widths[k]! - 0.12, headPt, true)) : [];
  const deep = Math.max(0, ...heads.map((lines) => lines.length));
  // Names that take two lines get a taller row where the page has the room.
  const lastCol = cols > 1 ? 0.3 : 0;
  if (rowH >= 2 * lineIn(body, 1.1) && rows.some((row) => widthOf(row.name, body, false) > colW - lastCol - 0.95 - qtyW)) rowH = Math.max(rowH, Math.min(0.7, room / per));
  for (let col = 0; col < cols; col += 1) {
    const end = x + (col + 1) * colW - (cols > 1 && col < cols - 1 ? 0.3 : 0);
    if (!split) out.push(text(end, TOP + HEAD_PT / 72, "Qty", body, true, "end"));
    else if (stacked) {
      heads.forEach((lines, k) => lines.forEach((value, at) => {
        out.push(text(end - short(k), y - 0.06 + headPt / 72 + (deep - lines.length + at) * lineIn(headPt, 1.15), value, headPt, true, "end"));
      }));
    } else buildings.forEach((one, k) => out.push(text(end - short(k), TOP + HEAD_PT / 72, fitName(buildingHead(one), eachW - 0.1, body, true), body, true, "end")));
  }
  if (stacked) top = bottom = y = y + deep * lineIn(headPt, 1.15) + 0.06;
  rows.forEach((row, index) => {
    const left = x + Math.floor(index / per) * colW;
    const right = left + colW - (cols > 1 && left + colW < x + w - 0.01 ? 0.3 : 0);
    if (index > 0 && index % per === 0) y = top;
    const mid = y + rowH / 2;
    y += rowH;
    bottom = Math.max(bottom, y);
    // A row's key, so the desk slides it to its new place when he moves it (Isaiah, 2026-10-20).
    const flip = `legend:${row.blockId}:${row.figure}${row.status ? `:${row.status}` : ""}`;
    out.push({ kind: "figure", figure: row.figure, ...(row.customArt ? { customArt: row.customArt } : {}), style: row.style ?? style, cx: left + 0.35, cy: mid, size, flip: `${flip}:symbol`, ...(row.look ? { look: row.look } : {}) });
    // The name only: the codes live in Abbreviations, as on every Schneider Legend.
    // A name too long for its line takes two while the row has the height: "Fixed dome camera, interior (CD53)" beside three
    // schools' counts read "Fixed dome camera, interior (..." (KAL-973).
    const nameW = right - left - 0.95 - qtyW;
    const two = widthOf(row.name, body, false) > nameW && rowH >= 2 * lineIn(body, 1.1) ? wrap(row.name, nameW, body) : [];
    if (two.length === 2) two.forEach((line, at) => out.push({ ...(text(left + 0.95, mid + (body / 72) * 0.35 + (at - 0.5) * lineIn(body, 1.1), line, body) as Extract<FrontItem, { kind: "text" }>), flip: `${flip}:name${at || ""}` }));
    else out.push({ ...(text(left + 0.95, mid + (body / 72) * 0.35, fitName(row.name, nameW, body), body) as Extract<FrontItem, { kind: "text" }>), flip: `${flip}:name` });
    if (split) buildings.forEach((one, k) => {
      const count = row.perBuilding?.[one] ?? 0;
      if (count > 0) out.push({ ...(text(right - short(k), mid + (body / 72) * 0.35, String(count), body, false, "end") as Extract<FrontItem, { kind: "text" }>), flip: `${flip}:qty:${k}` });
    });
    else if (row.placed > 0) out.push({ ...(text(right, mid + (body / 72) * 0.35, String(row.placed), body, false, "end") as Extract<FrontItem, { kind: "text" }>), flip: `${flip}:qty` });
  });
  y = bottom;
  if (marks.length > 0) {
    statusRows(out, marks, x, y + 0.15, w, body);
    y += 0.4 + marks.length * 0.42;
  }
  if (dori && zones.length > 0) {
    doriRows(out, zones, dori.color, x, y + 0.15, w, body);
    y += 0.4 + zones.length * DORI_ROW;
  }
  if (coverage && reach.length > 0) {
    coverageRows(out, reach.map((item) => item.words), coverage.color, x, y + 0.15, w, body);
    y += 0.4 + reach.length * DORI_ROW;
  }
  if (pathways.length > 0) pathwayRows(out, pathways, x, y + 0.15, w, body);
}

/** The closets' racks and fiber gear: a small box, the gear's name and part, and its count in the Qty column. */
function closetGearRows(out: FrontItem[], rows: NonNullable<LegendInput["closetGear"]>, x: number, y0: number, w: number, body: number): void {
  out.push(text(x, y0 + body / 72, "Closet Equipment", body, true));
  out.push(text(x + w, y0 + body / 72, "Qty", body, true, "end"));
  let y = y0 + 0.3;
  for (const row of rows) {
    const left = x + 0.2;
    const top = y + 0.06;
    out.push({ kind: "ring", points: [{ x: left, y: top }, { x: left + 0.3, y: top }, { x: left + 0.3, y: top + 0.22 }, { x: left, y: top + 0.22 }], weight: 0.015 } as FrontItem);
    const mid = y + 0.17;
    out.push(text(x + 0.95, mid + (body / 72) * 0.35, fitName(row.words, w - 1.05 - 0.75, body), body));
    out.push(text(x + w, mid + (body / 72) * 0.35, String(row.qty), body, false, "end"));
    y += DORI_ROW;
  }
}

/** One short dash run from `x1` to `x2` at height `y`: `on` drawn, `off` left blank. */
function dashes(out: FrontItem[], x1: number, x2: number, y: number, on: number, off: number, weight: number): void {
  for (let a = x1; a < x2 - 1e-6; a += on + off) out.push({ kind: "rule", x1: a, y1: y, x2: Math.min(a + on, x2), y2: y, weight });
}

/** The key to the routes on the plans, each drawn as pathway-scene.ts draws it: J-hooks dashed with hooks, conduit solid, tray two rails. */
function pathwayRows(out: FrontItem[], kinds: readonly Exclude<PathwayKind, "homeRun">[], x: number, y0: number, w: number, body: number): void {
  out.push(text(x, y0 + body / 72, "Pathways", body, true));
  let y = y0 + 0.3;
  for (const kind of kinds) {
    const left = x + 0.13;
    const right = left + 0.44;
    const mid = y + 0.17;
    if (kind === "jHooks") {
      dashes(out, left, right, mid, 0.12, 0.05, 0.02);
      for (const at of [left + 0.1, left + 0.32]) out.push({ kind: "rule", x1: at, y1: mid, x2: at, y2: mid - 0.07, weight: 0.012 }, { kind: "rule", x1: at, y1: mid - 0.07, x2: at + 0.03, y2: mid - 0.07, weight: 0.012 });
    } else if (kind === "tray") {
      out.push({ kind: "rule", x1: left, y1: mid - 0.04, x2: right, y2: mid - 0.04, weight: 0.01 }, { kind: "rule", x1: left, y1: mid + 0.04, x2: right, y2: mid + 0.04, weight: 0.01 });
    } else if (kind === "existingConduit") dashes(out, left, right, mid, 0.08, 0.04, 0.02);
    else out.push({ kind: "rule", x1: left, y1: mid, x2: right, y2: mid, weight: 0.02 });
    out.push(text(x + 0.95, mid + (body / 72) * 0.35, fitName(PATHWAY_WORD[kind], w - 1.05, body), body));
    y += DORI_ROW;
  }
}

/** The key to coverage on the plans: a swatch in the Coverage Layer's color at the plan's tone, and what the shape stands for. */
function coverageRows(out: FrontItem[], rows: readonly string[], color: string, x: number, y0: number, w: number, body: number): void {
  out.push(text(x, y0 + body / 72, "Coverage", body, true));
  let y = y0 + 0.3;
  for (const words of rows) {
    const left = x + 0.13;
    const top = y + 0.05;
    const box = { w: 0.44, h: 0.24 };
    out.push({
      kind: "ring",
      points: [{ x: left, y: top }, { x: left + box.w, y: top }, { x: left + box.w, y: top + box.h }, { x: left, y: top + box.h }],
      weight: 0.008,
      fill: { color, alpha: 0.12 },
    });
    out.push(text(x + 0.95, top + box.h / 2 + (body / 72) * 0.35, fitName(words, w - 1.05, body), body));
    y += DORI_ROW;
  }
}

const DORI_ROW = 0.34;

/**
 * The key to the DORI bands (IEC 62676-4): a swatch at each zone's tone on the plans, strictest first as they
 * run out from the camera, with the picture density the zone holds.
 */
function doriRows(out: FrontItem[], zones: readonly (typeof DORI_PURPOSES)[number][], color: string, x: number, y0: number, w: number, body: number): void {
  out.push(text(x, y0 + body / 72, "Camera View (IEC 62676-4)", body, true));
  let y = y0 + 0.3;
  for (const zone of zones) {
    const left = x + 0.13;
    const top = y + 0.05;
    const box = { w: 0.44, h: 0.24 };
    out.push({
      kind: "ring",
      points: [{ x: left, y: top }, { x: left + box.w, y: top }, { x: left + box.w, y: top + box.h }, { x: left, y: top + box.h }],
      weight: 0.008,
      fill: { color, alpha: DORI_TONE[zone.id] },
    });
    // 3.28 ft to the metre: the standard's figures, and what they come to per foot.
    out.push(text(x + 0.95, top + box.h / 2 + (body / 72) * 0.35, fitName(`${zone.label}, ${zone.pxPerM} px/m (${Math.round(zone.pxPerM / 3.28084)} px/ft)`, w - 1.05, body), body));
    y += DORI_ROW;
  }
}

/** One row per status mark: E and R in their ring, demolition's X, and what each means. */
function statusRows(out: FrontItem[], marks: readonly DeviceStatus[], x: number, y0: number, w: number, body: number): void {
  out.push(text(x, y0 + (body / 72), "Block Status", body, true));
  let y = y0 + 0.3;
  const r = 0.13;
  for (const status of marks) {
    const cx = x + 0.35;
    const cy = y + 0.21;
    if (status === "remove") {
      out.push({ kind: "rule", x1: cx - r, y1: cy - r, x2: cx + r, y2: cy + r, weight: 0.012 }, { kind: "rule", x1: cx - r, y1: cy + r, x2: cx + r, y2: cy - r, weight: 0.012 });
    } else {
      const markW = statusMarkWidthIn(widthOf(STATUS_MARK[status], body, true), r * 2);
      out.push(markW > r * 2 ? { kind: "ring", points: statusMarkRing(cx, cy, markW, r * 2), weight: 0.012 } : { kind: "circle", cx, cy, r }, text(cx, cy + (body / 72) * 0.35, STATUS_MARK[status], body, true, "middle"));
    }
    out.push(text(x + 0.95, cy + (body / 72) * 0.35, fitName(STATUS_LEGEND[status], w - 1.05, body), body));
    y += 0.42;
  }
}

function abbreviationsBlock(out: FrontItem[], list: readonly Abbreviation[], x: number, y0: number, w: number, maxY: number): number {
  let y = heading(out, x, y0, w, "Abbreviations", HEAD_PT);
  if (list.length === 0) {
    out.push({ kind: "hint", x, y: y + 0.3, text: "Codes your set uses list here.", sizePt: 18 });
    return y + 0.6;
  }
  // Two lists side by side when one would run past the room left.
  const rowH = lineIn(BODY_PT, 1.53);
  const fit = Math.max(1, Math.floor((maxY - y) / rowH));
  const twoUp = list.length > fit;
  // The meaning column clears the longest code, never closer than SE-011's 1.64 inches. Two lists side by side
  // can't spare that gap: "Fire Alarm Control Pa..." printed cut off (bughunt 33), so there it only clears the code.
  const longestCode = Math.max(...list.map((item) => widthOf(item.code, BODY_PT, false))) + 0.3;
  const codeW = twoUp ? longestCode : Math.max(1.64, longestCode);
  const colW = twoUp ? w / 2 : w;
  // A meaning too long for its column wraps under itself rather than printing cut off.
  const inner = lineIn(BODY_PT, 1.25);
  const lines = list.map((item) => wrap(item.meaning, colW - codeW - 0.1, BODY_PT));
  const tall = lines.map((one) => rowH + (Math.max(1, one.length) - 1) * inner);
  const total = tall.reduce((sum, value) => sum + value, 0);
  // The second list starts where the two come out most even, the first the longer on a tie.
  let split = list.length;
  if (twoUp) {
    let best = Infinity;
    let run = 0;
    tall.forEach((value, index) => {
      run += value;
      const taller = Math.max(run, total - run);
      if (taller <= best + 1e-6) {
        if (taller < best - 1e-6 || index + 1 <= Math.ceil(list.length / 2)) split = index + 1;
        best = Math.min(best, taller);
      }
    });
  }
  const heights = [0, 0];
  list.forEach((item, index) => {
    const col = index >= split ? 1 : 0;
    const left = x + col * colW;
    const base = y + heights[col]! + BODY_PT / 72;
    // Keyed by code, so the desk slides a row to its new place when he reorders the list (Isaiah, 2026-10-21).
    const keyed = (printed: FrontItem, part: string): FrontItem => ({ ...(printed as Extract<FrontItem, { kind: "text" }>), flip: `abbr:${item.code}:${part}` });
    out.push(keyed(text(left, base, item.code, BODY_PT), "code"));
    lines[index]!.forEach((line, at) => out.push(keyed(text(left + codeW, base + at * inner, line, BODY_PT), String(at))));
    heights[col]! += tall[index]!;
  });
  return y + Math.max(...heights) + 0.4;
}

/** "XX refers to the device type:": the code bold, the rest plain, wrapped to `w`. */
function lead(out: FrontItem[], x: number, y: number, w: number, code: string, rest: string): number {
  const gap = widthOf(`${code} `, BODY_PT, true);
  const lines = wrap(rest, w - gap, BODY_PT);
  out.push(text(x, y, code, BODY_PT, true));
  lines.forEach((line, index) => out.push(text(index === 0 ? x + gap : x, y + index * lineIn(BODY_PT, 1.3), line, BODY_PT)));
  return y + (lines.length - 1) * lineIn(BODY_PT, 1.3);
}

/** A leader from the bubble to its heading: up or down, then across, with an open arrowhead on the bubble. */
function leader(out: FrontItem[], from: { x: number; y: number }, toY: number, toX: number): void {
  const up = toY < from.y;
  const head = 0.12;
  out.push(rule(from.x, from.y, from.x, toY, LEAD), rule(from.x, toY, toX, toY, LEAD));
  const tip = up ? -1 : 1;
  out.push(rule(from.x, from.y, from.x - head * 0.6, from.y + tip * head, LEAD), rule(from.x, from.y, from.x + head * 0.6, from.y + tip * head, LEAD));
}

/** SE-011's Device Labeling: the bubble on the left, each part's meaning to its right, tied by leaders. */
function labelingBlock(out: FrontItem[], labeling: Labeling, x: number, y0: number, w: number): void {
  let y = heading(out, x, y0, w, LABELING_HEADING, HEAD_PT);
  const r = 0.56;
  // The bubble sits flush with the heading, as SE-011's does.
  const cx = x + r + 0.02;
  const cy = y + 0.75 + r;
  out.push({ kind: "circle", cx, cy, r });
  out.push(text(cx, cy - (labeling.bubble ? 0.1 : -0.06), labeling.pattern, 11, false, "middle"));
  if (labeling.bubble) {
    out.push(rule(cx - r, cy, cx + r, cy, LEAD), rule(cx, cy, cx, cy + r, LEAD));
    out.push(text(cx - r * 0.45, cy + 0.27, "AA", 11, false, "middle"), text(cx + r * 0.45, cy + 0.27, "BB", 11, false, "middle"));
  }
  const tx = cx + r + 0.5;
  const tw = x + w - tx;
  const sub = (value: string): number => {
    y += lineIn(SUB_PT, 1.9);
    out.push(text(tx, y, value, SUB_PT, true));
    return y - (SUB_PT / 72) * 0.35;
  };
  leader(out, { x: cx, y: cy - r }, sub("Point Name"), tx - 0.12);
  y = lead(out, tx, y + lineIn(BODY_PT, 1.5), tw, "XX", "refers to the block type:");
  // The device types in two code columns when there are many, as SE-011 sets them.
  const types = labeling.types;
  const cols = types.length > 6 && tw > 6 ? 2 : 1;
  const per = Math.ceil(types.length / cols);
  const colW = tw / cols;
  types.forEach((type, index) => {
    const left = tx + Math.floor(index / per) * colW;
    const base = y + ((index % per) + 1) * lineIn(BODY_PT, 1.3);
    out.push(text(left, base, type.code, BODY_PT), text(left + 0.85, base, fitName(type.meaning, colW - 0.95, BODY_PT), BODY_PT));
  });
  y += per * lineIn(BODY_PT, 1.3);
  if (labeling.floor) y = lead(out, tx, y + lineIn(BODY_PT, 1.4), tw, "YY", "refers to the floor number.");
  y = lead(out, tx, y + lineIn(BODY_PT, 1.3), tw, "ZZ", "refers to the block number, counted per type.");
  if (!labeling.bubble) return;
  leader(out, { x: cx + r * 0.45, y: cy + r * 0.89 }, sub("Block Typical Reference"), tx - 0.12);
  y = lead(out, tx, y + lineIn(BODY_PT, 1.5), tw, "BB", "refers to the wiring and installation detail for the block type.");
  leader(out, { x: cx - r * 0.45, y: cy + r * 0.89 }, sub("Cable Type Reference"), tx - 0.12);
  y = lead(out, tx, y + lineIn(BODY_PT, 1.5), tw, "AA", "refers to the cable the block takes.");
  // This job's one-code tags (tag-bubble.ts loneHalfOf): say which code stands alone, since "A1" names a cable and a Typical.
  if (labeling.lone === "cable") y = lead(out, tx, y + lineIn(BODY_PT, 1.3), tw, "AA", "stands alone under the name where the block has no typical.");
  if (labeling.lone === "typical") y = lead(out, tx, y + lineIn(BODY_PT, 1.3), tw, "BB", "stands alone under the name where the block takes no cable.");
  // A long cable list prints its first code and a count (tag-bubble.ts countedCables): say what the count is.
  if (labeling.counted) lead(out, tx, y + lineIn(BODY_PT, 1.3), tw, "AA+2", "is that cable and two more; the schedules name each.");
}

/** Clear paper on each side of a centered cell, in canvas inches: SE-011's Description sits about a letter and a half off Applications. */
const CELL_GAP_IN = 0.16;

/** Shares of the section width, from SE-011's column starts. */
const CABLE_COLUMNS: readonly [string, number][] = [["Type", 0.07], ["Description", 0.16], ["Applications", 0.313], ["Installation", 0.209], ["Manufacturer", 0.148], ["Part No.", 0.1]];

/**
 * SE-011's open table: underlined plain headers, no rules, cells wrapped to
 * their column, and a half-row gap where the code's family letter changes
 * (A1, A2, then C1). Returns the y under the last row.
 */
function openTable(out: FrontItem[], at: { x: number; y: number; columns: readonly Column[]; rows: readonly (readonly string[])[]; sizePt: number; maxY: number }): { y: number; shown: number } {
  const { x, columns, sizePt } = at;
  // SE-011's row pitch: 1.5 percent of the sheet's height.
  const step = lineIn(sizePt, 1.62);
  const inner = lineIn(sizePt, 1.3);
  const mid = (column: Column): boolean => column.align === "middle";
  let left = x;
  for (const column of columns) {
    const base = at.y + sizePt / 72;
    const wide = widthOf(column.label, sizePt, false);
    const start = mid(column) ? left + (column.w - wide) / 2 : left;
    out.push(text(start, base, column.label, sizePt), rule(start, base + 0.04, start + wide, base + 0.04, 0.012));
    left += column.w;
  }
  let y = at.y + step * 1.6;
  let shown = 0;
  for (const [index, row] of at.rows.entries()) {
    const family = (row[0] ?? "").replace(/[^A-Z]/g, "");
    if (index > 0 && family !== (at.rows[index - 1]![0] ?? "").replace(/[^A-Z]/g, "")) y += step * 0.5;
    // A wrapped line drops the comma it broke after ("22AWG – 1P," over "18AWG – 2C").
    // A centered cell keeps clear paper on both sides, so it never touches the column beside it (look pass 4).
    const cells = columns.map((column, col) => wrap(row[col] ?? "", column.w - (mid(column) ? 2 * CELL_GAP_IN : 0.12), sizePt).map((line, at, all) => (at < all.length - 1 ? line.replace(/,$/, "") : line)));
    const lines = Math.max(1, ...cells.map((cell) => cell.length));
    if (y + lines * step > at.maxY) break;
    left = x;
    cells.forEach((cell, col) => {
      // A shorter cell sits in the middle of a taller row, as Schneider's do.
      const top = y + ((lines - cell.length) * inner) / 2 + (sizePt / 72) * 0.8;
      const column = columns[col]!;
      cell.forEach((value, line) => out.push(mid(column) ? text(left + column.w / 2, top + line * inner, value, sizePt, false, "middle") : text(left, top + line * inner, value, sizePt)));
      left += columns[col]!.w;
    });
    // A wrapped cell's lines sit closer than its rows do.
    y += step + (lines - 1) * inner;
    shown += 1;
  }
  return { y, shown };
}

/**
 * The Cable Types columns: SE-011's shares, Part No. widened for its longest
 * part. On a narrow Legend (beside the Drawing List) a share can be narrower
 * than its own header, so "Manufacturer" ran into "Part No.", and "23AWG – 4P"
 * broke in two (bughunt 33). Then the columns are sized the way a browser
 * sizes an auto table (CSS 2.1, 17.5.2.2): each gets its narrowest (header,
 * longest word, "23AWG – 4P," as one) and the room left goes by how much
 * each column's widest cell wants. A wide Legend is laid out as before.
 */
function cableColumns(rows: readonly (readonly string[])[], w: number, partExtra: number, size: number): Column[] {
  const shares = CABLE_COLUMNS.map(([label, share]) => w * share + (label === "Part No." ? partExtra : label === "Applications" ? -partExtra : 0));
  const longest = (values: string[]): number => Math.max(0, ...values.map((value) => widthOf(value, size, false)));
  const cellsOf = (index: number): string[] => rows.map((row) => row[index] ?? "");
  const least = CABLE_COLUMNS.map(([label], index) => {
    // "22AWG – 1P," and "(plenum: 4EPL1S)" each keep to one line.
    const split = label === "Description" ? /(?<=,)\s+/ : label === "Part No." ? /\s+(?=\()/ : /\s+/;
    return Math.max(widthOf(label, size, false), longest(cellsOf(index).flatMap((cell) => cell.split(split)))) + (label === "Description" ? 2 * CELL_GAP_IN : 0.16);
  });
  const column = (label: string, width: number): Column => ({ label, w: width, align: label === "Type" || label === "Description" ? "middle" : "start" });
  if (shares.every((width, index) => width >= least[index]!)) return CABLE_COLUMNS.map(([label], index) => column(label, shares[index]!));
  const most = least.map((min, index) => Math.max(min, longest(cellsOf(index)) + 0.16));
  const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);
  let widths: number[];
  if (sum(most) <= w) {
    // Every cell fits on one line: the room left goes by SE-011's shares.
    const extra = w - sum(most);
    widths = most.map((value, index) => value + extra * CABLE_COLUMNS[index]![1]);
  } else if (sum(least) <= w) {
    const want = sum(most) - sum(least);
    widths = least.map((value, index) => value + ((w - sum(least)) * (most[index]! - value)) / want);
  } else {
    // Too narrow for even the shortest words: each column gives back alike, so the table stays in its column.
    widths = least.map((value) => (value * w) / sum(least));
  }
  return CABLE_COLUMNS.map(([label], index) => column(label, widths[index]!));
}

/** The lowest ink of some Legend items. */
function lowest(items: readonly FrontItem[]): number {
  return Math.max(0, ...items.map((item) => {
    if (item.kind === "text" || item.kind === "hint") return item.y;
    if (item.kind === "rule") return Math.max(item.y1, item.y2);
    if (item.kind === "circle") return item.cy + item.r;
    if (item.kind === "figure") return item.cy + item.size / 2;
    if (item.kind === "box" || item.kind === "logo" || item.kind === "picture" || item.kind === "slot") return item.y + item.h;
    return Math.max(0, ...item.points.map((point) => point.y));
  }));
}

/** How tall Device Labeling prints in a column `w` wide. */
function labelingHeight(labeling: Labeling, w: number): number {
  const trial: FrontItem[] = [];
  labelingBlock(trial, labeling, 0, 0, w);
  return lowest(trial);
}

/** The GC's site work under the Cable Types (EDC's Hillsdale legend lists its hand-holes and conduit by GC). Returns the y under it. */
function siteWorkBlock(out: FrontItem[], rows: readonly (readonly string[])[], x: number, y0: number, w: number, size: number, maxY: number): number {
  const y = heading(out, x, y0, w, "Site Work by GC", HEAD_PT);
  const columns: Column[] = [{ label: "Item", w: w * 0.34 }, { label: "Qty", w: w * 0.16 }, { label: "Notes", w: w * 0.5 }];
  return openTable(out, { x, y, columns, rows, sizePt: size, maxY }).y + 0.6;
}

function cablesBlock(out: FrontItem[], cables: readonly CableType[], typicals: readonly TypicalIndexRow[], x: number, w: number, h: number, labeling: Labeling | null = null, siteWork: readonly (readonly string[])[] = []): void {
  // Device Labeling moved here from under the abbreviations: it takes its room under the Cable Types.
  const labelH = labeling ? labelingHeight(labeling, w) : 0;
  const reserve = labeling ? labelH + 0.5 : 0;
  // Schneider's legend tables at the body size, 8.04 pt on 11x17; a narrow column never under 6.74 pt.
  const size = w > 11 ? BODY_PT : canvasPt(TYPE.tableI);
  let y = TOP;
  if (cables.length === 0) {
    // No heading on paper over an empty table; the hint shows on screen only.
    out.push({ kind: "hint", x, y: y + 0.4, text: "Give a Block a cable or a Typical. Its cable codes list here.", sizePt: 18 });
    y += 0.9;
  } else {
    y = heading(out, x, y, w, "Cable Types", HEAD_PT);
    // Type and Description centered, the rest from the left, as SE-011 sets them.
    // No part number: the gauge and conductors print instead ("18/4"), never a blank.
    const rows = cables.map((type) => [type.code, type.description, type.application, type.installation, type.maker, cablePartText(type)]);
    // A part number never breaks mid-number ("241300910 / 00"), and a part with its plenum note reads in two lines,
    // "CAROL 4ERS1S" over "(plenum: 4EPL1S)", not word by word (UI audit 2): Part No. widens to its longest phrase,
    // Applications gives the room, keeping at least 60 % of its own.
    const parts = rows.map((row) => row[5] ?? "");
    const longestWord = Math.max(0, ...parts.flatMap((part) => part.split(/\s+/).map((word) => widthOf(word, size, false))));
    const longestPhrase = Math.max(0, ...parts.flatMap((part) => part.split(/\s+(?=\()/).map((phrase) => widthOf(phrase, size, false))));
    const extra = (width: number) => Math.max(0, width + 0.16 - w * 0.1);
    const partExtra = Math.max(extra(longestWord), Math.min(extra(longestPhrase), w * 0.313 * 0.4));
    const columns = cableColumns(rows, w, partExtra, size);
    const done = openTable(out, { x, y, columns, rows, sizePt: size, maxY: h - 0.6 - reserve });
    y = done.y;
    const more = rows.length - done.shown;
    // Indented under the codes and a little clear of the last row, as SE-011 prints it.
    out.push(text(x + 0.15, y + 0.5, more > 0 ? `${more} more cable type${more === 1 ? "" : "s"} did not fit. Equivalent cable may be used with prior approval.` : "Equivalent cable may be used with prior approval.", size));
    y += 1.05;
  }
  if (siteWork.length > 0 && y < h - 1.5) y = siteWorkBlock(out, siteWork, x, y, w, size, h - 0.6 - reserve);
  if (labeling) {
    labelingBlock(out, labeling, x, y, w);
    y += labelH + 0.6;
  }
  if (typicals.length === 0) return;
  if (y > h - 1.5) {
    // No room for the table (Device Labeling moved here): one line still says where they are.
    if (labeling && y < h - 0.3) out.push(text(x, y + 0.3, `${typicals.length} Typical${typicals.length === 1 ? "" : "s"} on the detail Pages.`, size));
    return;
  }
  y = heading(out, x, y, w, "Typicals", HEAD_PT);
  const columns: Column[] = [{ label: "Typical", w: w * 0.14 }, { label: "Description", w: w * 0.7 }, { label: "Page", w: w * 0.16 }];
  const done = openTable(out, { x, y, columns, rows: typicals.map((row) => [row.code, row.title, row.sheet]), sizePt: size, maxY: h - 0.45 });
  const more = typicals.length - done.shown;
  if (more > 0) out.push(text(x, done.y + 0.3, `${more} more Typical${more === 1 ? "" : "s"} on the detail Pages.`, size));
}

/** The Legend inside a box `w` wide and `h` tall, starting at `x0`. */
export function legendItems(input: LegendInput, x0: number, w: number, h: number): FrontItem[] {
  const out: FrontItem[] = [];
  const gap = 0.6;
  const narrow = w < 26;
  const c1 = narrow ? w * 0.27 : w * 0.28;
  const c2 = narrow ? w * 0.3 : w * 0.28;
  const c3 = w - c1 - c2 - gap * 2;
  symbolsColumn(out, input.symbols, x0, c1, h, input.symbolStyle, input.statuses, input.dori, input.coverage, input.buildings, input.pathways, input.closetGear);
  const x2 = x0 + c1 + gap;
  const below = abbreviationsBlock(out, input.abbreviations, x2, TOP, c2, input.labeling ? h * 0.6 : h - 0.2);
  // Device Labeling sits under the abbreviations; when a long list leaves it no room above the frame's
  // foot, it moves under the Cable Types, where SE-011 leaves the column's foot empty (bughunt 34).
  const labelTop = Math.max(below, TOP);
  const moved = input.labeling !== null && labelTop + labelingHeight(input.labeling, c2) > h;
  if (input.labeling && !moved) labelingBlock(out, input.labeling, x2, labelTop, c2);
  cablesBlock(out, input.cables, input.typicals, x2 + c2 + gap, c3, h, moved ? input.labeling : null, input.siteWork);
  return out;
}
