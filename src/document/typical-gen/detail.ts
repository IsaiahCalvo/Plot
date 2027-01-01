import { TEXT, bounds, getBodyFace, pt, setBodyFace, shift, textWidth, wrap, type Drawing, type Face, type Prim } from "./geometry.ts";
import { resolveHeights, type Conflict, type Move } from "./heights.ts";
import { doorElevations } from "./door-elevation.ts";
import { ceilingSection } from "./ceiling-view.ts";
import { avViews } from "./av-view.ts";
import { AV_LEFT, avWiringDiagram } from "./av-wiring.ts";
import { avRows, pageCuts, type AvPage } from "./av-wiring-rows.ts";
import { avDevices } from "./av-wiring-layout.ts";
import { keyList, notesBlock } from "./annotate.ts";
import { formatHeight } from "./parts.ts";
import { wiringDiagram, type WiringOut } from "./wiring.ts";
import { chainWiring } from "./camera-wiring.ts";
import { findCrossings } from "./check.ts";
import { sceneDrawing } from "./scene-typical.ts";
import { SCENES } from "./scenes/index.ts";
import { netTypical } from "./net-detail.ts";
import { sensorTypical } from "./sensor-detail.ts";
import { elevTypical } from "./elev-detail.ts";
import { textBox } from "./collisions.ts";
import type { TypicalSpec } from "./types.ts";

/**
 * One typical detail column, top to bottom the way Schneider stacks it:
 * title, elevations (or ceiling section) with the keyed list, the operation
 * or note text, then the wiring diagram.
 */

export interface TypicalReport {
  moves: Move[];
  conflicts: Conflict[];
  /** Wire pairs that cross; the layout aims for none. */
  crossings: number;
  /** Conductors the wiring diagram leaves off ("F1 Red"): every conductor a cable has is drawn. */
  undrawn: string[];
}

/** Conductors with no wiring segment of their own (a cable drawn as one bold line); a one-wire cable may carry its own id. */
export function undrawnConductors(spec: TypicalSpec, segments: readonly { net: string }[]): string[] {
  // A segment's net is its conductor ("L4#0"), maybe with a tail (":low", "~lead") or an AV run's span ("U1-2#0").
  const nets = new Set(segments.map((s) => s.net.replace(/[:~].*$/, "").replace(/-\d+(?=#|$)/, "")));
  const out: string[] = [];
  for (const c of spec.cables) {
    if (c.plugTo && !c.conductors.length) continue;
    c.conductors.forEach((k, i) => {
      if (nets.has(`${c.id}#${i}`) || (c.conductors.length === 1 && nets.has(c.id))) return;
      out.push(`${c.code} ${k.color}`);
    });
  }
  return out;
}

/**
 * Landings the lines leave off, when the wiring draws its cables as avLines (paging, M6, M7): a conductor's
 * `to` names a part's terminal that no line's drop or start lands that conductor on, so the detail draws no
 * wire and no screw there, while the circuit checker counts it landed. The lines are the drawing (the presets
 * derive each conductor's landings from them), so the two must agree (Black Horse Pike, job 169 gap 15: the
 * ground wire landed on SP2.GND, no line dropped on SP2, and the second surge protector drew no ground screw).
 */
export function undrawnLandings(spec: TypicalSpec): string[] {
  const out: string[] = [];
  for (const cable of spec.cables) {
    const lines = (spec.avLines ?? []).filter((line) => line.cable === cable.id);
    // A cable no line draws is drawn whole elsewhere (a cord plugged in, a cable inside a rack), or reported undrawn.
    if (!lines.length) continue;
    const ends = lines.flatMap((line) => [...(line.from ? [line.from] : []), ...line.drops]);
    cable.conductors.forEach((conductor, i) => {
      for (const ref of conductor.to) {
        if (ends.some((end) => end.part === ref.part && end.lands[i] === ref.terminal)) continue;
        out.push(`${cable.code || cable.id} ${conductor.color} on ${ref.part} ${ref.terminal}`);
      }
    });
  }
  return out;
}

export interface TypicalOut {
  drawing: Drawing;
  report: TypicalReport;
  wiring: WiringOut;
  /** Resolved centre heights above finished floor, by part id. */
  aff: Record<string, number>;
}

export interface DetailOptions {
  /** Column width in paper inches. Schneider runs three door columns on ANSI B. */
  width?: number;
  /** AV wiring: wrap device rows wider than this (paper inches) onto more rows (av-wiring-rows.ts). Set by `fitted`. */
  avRowW?: number;
  /** AV wiring: how much a cable crossing between rows weighs against row width when choosing breaks. Set by `fitted`. */
  avCutCost?: number;
  /** AV wiring of a detail split over two Pages: which rows this Page draws. Set by `splitDetail`. */
  avPage?: AvPage;
  /** Elevation typical: the wiring stands beside the views, keys and notes instead of under them. Set by `fitted`. */
  elevSide?: boolean;
}

export function generateTypical(spec: TypicalSpec, options: DetailOptions = {}): TypicalOut {
  const face = spec.font ?? "calibri";
  const prev = setBodyFace(face);
  try {
    const out = fitted(spec, options);
    out.drawing.face = face;
    return out;
  } finally {
    setBodyFace(prev);
  }
}

/**
 * The drawing a lone detail Page holds with its body words at 4.5 pt on 11x17
 * (paper inches): the Page's Viewport at the 4.5 pt scale (detail-layout.ts
 * FLOOR_BODY_SCALE, 16.53 x 11.73 in) less its heading. Measured on the rebuilds:
 * M7 (16.5 x 12.3 in) printed 4.26 pt, job 103's M1 (29.8 x 13.4 in) 2.5 pt.
 */
export const PAGE_FIT = { w: 16.4, h: 11.55 } as const;
const fitOf = (d: { width: number; height: number }) => Math.min(PAGE_FIT.w / d.width, PAGE_FIT.h / d.height);
/** Row widths tried for a wiring diagram too wide for its Page. */
const ROW_WIDTHS = [14, 12.5, 11, 9.5, 8, 6.5, 5.5];

/**
 * A detail with a wide AV wiring diagram that a lone Page would print under
 * 4.5 pt: its device row wraps onto more rows (and an elevation typical may
 * set the wiring beside its views), whichever prints largest. A detail that
 * already fits is drawn exactly as before (ClickUp rebuild jobs 103, 106, 108).
 */
function fitted(spec: TypicalSpec, options: DetailOptions): TypicalOut {
  if (spec.sheetPart && options.avPage === undefined) return splitDetail(spec, spec.sheetPart, options);
  const base = build(spec, options);
  const kind = spec.context.kind;
  if (!spec.avLines || (kind !== "av" && kind !== "elev") || options.avRowW !== undefined || options.width !== undefined) return base;
  let best = base;
  let bestFit = fitOf(base.drawing);
  if (bestFit >= 1) return base;
  for (const elevSide of kind === "elev" ? [false, true] : [false]) {
    for (const avRowW of ROW_WIDTHS) {
      for (const avCutCost of [1.2, 4]) {
        const out = build(spec, { ...options, avRowW, avCutCost, elevSide });
        const f = fitOf(out.drawing);
        if (f > bestFit + 0.005) {
          best = out;
          bestFit = f;
        }
      }
    }
  }
  return best;
}

/** AV notes beside the views: their column's width (as under the views) and the gap from the views. */
const SIDE_NOTES_W = pt(420);
const SIDE_NOTES_GAP = pt(36);

/** A split detail's rows and break, worked out once per Typical (both Pages ask). */
const splits = new Map<string, { avRowW: number; avCutCost: number; elevSide: boolean; split: number } | null>();

/**
 * A detail too big for one Page at 4.5 pt prints over two (the detail Sheet paging asks, detail-sheets.ts):
 * its views, keys, notes and first wiring rows on one, the rest of its wiring rows on the next, each cable
 * that crosses ending in words that name the other Page. The rows and the break are the ones whose larger
 * Page prints largest; they are chosen with a stand-in Page number so both Pages pick the same.
 */
function splitDetail(spec: TypicalSpec, part: NonNullable<TypicalSpec["sheetPart"]>, options: DetailOptions): TypicalOut {
  const kind = spec.context.kind;
  const plain: TypicalSpec = { ...spec };
  delete plain.sheetPart;
  if (!spec.avLines || (kind !== "av" && kind !== "elev")) return fitted(plain, options);
  const key = contentKey(plain);
  let pick = splits.get(key);
  if (pick === undefined) {
    const found: { f: number; cuts: number; at: { avRowW: number; avCutCost: number; elevSide: boolean; split: number } }[] = [];
    for (const elevSide of kind === "elev" ? [false, true] : [false]) {
      for (const avRowW of ROW_WIDTHS) {
        for (const avCutCost of [1.2, 4]) {
          const rows = avRows(plain, AV_LEFT, avRowW, avCutCost) ?? [avDevices(plain).map((p) => p.id)];
          // Break 0: the first Page keeps the views, keys and notes, the whole wiring goes on the second.
          for (let split = 0; split < rows.length; split++) {
            const one = build(plain, { ...options, avRowW, avCutCost, elevSide, avPage: { split, part: 1, other: "" } });
            const two = wiringPage(plain, avRowW, avCutCost, { split, part: 2, other: "" });
            found.push({ f: Math.min(fitOf(one.drawing), fitOf(two.drawing)), cuts: pageCuts(plain, rows, split), at: { avRowW, avCutCost, elevSide, split } });
          }
        }
      }
    }
    // Among layouts that keep 4.5 pt, the one with the fewest cables crossing between the Pages (the whole
    // wiring on the second Page when it fits there); when none does, the largest print.
    const top = Math.max(0, ...found.map((c) => c.f));
    const near = found.filter((c) => c.f >= Math.min(1, top * 0.97) && c.f > 0);
    near.sort((a, b) => a.cuts - b.cuts || b.f - a.f);
    pick = near[0]?.at ?? null;
    splits.set(key, pick);
    if (splits.size > 64) splits.delete(splits.keys().next().value!);
  }
  if (!pick) return fitted(plain, options);
  const page: AvPage = { split: pick.split, part: part.part, other: part.other };
  return part.part === 1 ? build(plain, { ...options, avRowW: pick.avRowW, avCutCost: pick.avCutCost, elevSide: pick.elevSide, avPage: page }) : wiringPage(plain, pick.avRowW, pick.avCutCost, page);
}

const contentKey = (spec: TypicalSpec): string => {
  const text = JSON.stringify(spec);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `${(h >>> 0).toString(16)}-${text.length}`;
};

/** The second Page of a split detail: the rest of its wiring rows under the title. */
function wiringPage(spec: TypicalSpec, avRowW: number, avCutCost: number, page: AvPage): TypicalOut {
  const heights = resolveHeights(spec);
  const wiring = avWiringDiagram(spec, avRowW, avCutCost, page);
  const wb = bounds(wiring.prims);
  const W = Math.max(4.6, wb.w + pt(48));
  const titleLines = wrap(spec.title, TEXT.title, W - pt(16), { font: "arial", bold: true });
  const prims: Prim[] = titleLines.map((s, k) => ({ t: "text", x: W / 2, y: pt(12.58) + k * pt(11.95), s, size: TEXT.title, anchor: "middle", bold: true, font: "arial", tag: "title" }));
  const top = pt(30) + (titleLines.length - 1) * pt(11.95);
  const dy = top - wb.y;
  prims.push(...shift(wiring.prims, (W - wb.w) / 2 - wb.x, dy));
  return {
    drawing: { width: W, height: dy + wiring.height, prims },
    report: { moves: heights.moves, conflicts: heights.conflicts, crossings: findCrossings(wiring.segments).length, undrawn: [] },
    wiring,
    aff: heights.aff,
  };
}

function build(spec: TypicalSpec, options: DetailOptions): TypicalOut {
  if (spec.scene && SCENES[spec.scene]) {
    // Schneider's column lifted by construction; the wiring model stays semantic (terminals, cables).
    const heights = resolveHeights(spec);
    const wiring = spec.wiringLayout === "chain" ? chainWiring(spec) : wiringDiagram(spec);
    return {
      drawing: sceneDrawing(spec),
      report: { moves: heights.moves, conflicts: heights.conflicts, crossings: findCrossings(wiring.segments).length, undrawn: undrawnConductors(spec, wiring.segments) },
      wiring,
      aff: heights.aff,
    };
  }
  // Network typicals (data outlets, access points, racks): net-detail.ts.
  if (spec.context.kind === "net") return netTypical(spec, spec.context);
  // Ceiling sensors (vape and air quality): sensor-detail.ts.
  if (spec.context.kind === "sensor") return sensorTypical(spec, spec.context);
  // Elevations and sections from stencils (intrusion alarm, cellular booster): elev-detail.ts.
  if (spec.context.kind === "elev") return elevTypical(spec, spec.context, options);
  // Column layout measured on SE-011 (A1: SEC-L01 left column, N1: SEC-O01 left half).
  // A camera typical with one view runs in a narrower column (SE-011 SEC-O02: three to a sheet).
  const oneView = spec.context.kind === "ceiling" && (spec.context.views?.length ?? 1) === 1;
  let W = options.width ?? (spec.context.kind === "door" ? 3.9 : oneView ? 4.6 : 7.17);
  const heights = resolveHeights(spec);
  const sec = spec.context.kind === "ceiling" ? ceilingSection(spec, spec.context, heights.aff) : null;
  // Views that draw wider than the column (arms, long callouts) widen it.
  if (sec && !options.width) W = Math.max(W, pt(32) + sec.width);
  // A title wider than the column wraps (550 Madison's "Camera Type N2: ... – Pendant Wall/Column Mount" runs two lines).
  const titleLines = wrap(spec.title, TEXT.title, W - pt(16), { font: "arial", bold: true });
  const titleDrop = (titleLines.length - 1) * pt(11.95);
  const prims: Prim[] =
    spec.context.kind === "door" && titleLines.length === 1
      ? doorTitle(spec, W)
      : titleLines.map((s, k) => ({ t: "text", x: W / 2, y: pt(12.58) + k * pt(11.95), s, size: TEXT.title, anchor: "middle", bold: true, font: "arial", tag: "title" }));
  let notesY: number;
  /** Bottom of views that stand beside the notes (AV, wide wiring): the wiring starts under both. */
  let viewsBottom = 0;
  let notesX: number;
  if (spec.context.kind === "door") {
    const elev = doorElevations(spec, spec.context, heights.aff);
    const ex = pt(20.5);
    const ey = pt(50) - elev.ceilingY + titleDrop; // ceiling line 50 pt under the column top (lower under a two-line title)
    prims.push(...shift(elev.prims, ex, ey));
    const at = spec.layout?.keysAt;
    const kr = spec.layout?.keysRow ?? [7.875, 5.625];
    const keys = at ? keyList(spec, pt(at[0]), pt(at[1]) + titleDrop, pt(spec.layout?.keysWidth ?? 78), pt(kr[0]), pt(kr[1])) : keyList(spec, ex + elev.viewsRight + pt(4.5), ey + elev.ceilingY + pt(21.37));
    prims.push(...keys.prims);
    const nat = spec.layout?.notesAt;
    notesY = nat ? pt(nat[1]) + titleDrop : ey + elev.floorY + pt(26.52);
    notesX = nat ? pt(nat[0]) : pt(34.02);
    // A long key list (an operator door's nine or ten rows) pushes the notes down rather than printing over them. The
    // short heading may stand beside the list's last row; the first paragraph starts about 10 pt under the heading.
    const keysBottom = at ? 0 : ey + elev.ceilingY + pt(21.37) + keys.height;
    if (keysBottom > notesY + pt(7)) notesY = keysBottom - pt(7);
  } else if (spec.context.kind === "av") {
    // AV (V family): views side by side, centred; keys and notes under them, left aligned.
    const av = avViews(spec, spec.context, heights.aff);
    const top = pt(24) + titleDrop;
    // A head end's wiring runs far wider than its views. Keys and notes then stand beside the views, not
    // under them, so the page is not a tall stack with blank paper each side (Saddle River V02 printed 4.2 pt words).
    const group = av.width + SIDE_NOTES_GAP + SIDE_NOTES_W;
    const wide = spec.avLines ? bounds(avWiringDiagram(spec, options.avRowW, options.avCutCost, options.avPage).prims).w : 0;
    if (wide >= group) {
      const left = (W - group) / 2;
      prims.push(...shift(av.prims, left, top));
      notesX = left + av.width + SIDE_NOTES_GAP;
      const keys = keyList(spec, notesX + pt(6), top + pt(10), pt(300), pt(9.84));
      prims.push(...keys.prims);
      notesY = top + pt(10) + keys.height + pt(14);
      viewsBottom = top + av.height;
    } else {
      prims.push(...shift(av.prims, Math.max(pt(20), (W - av.width) / 2), top));
      const keys = keyList(spec, pt(40), top + av.height + pt(16), pt(300), pt(9.84));
      prims.push(...keys.prims);
      notesY = top + av.height + pt(16) + keys.height + pt(14);
      notesX = pt(34.02);
    }
  } else {
    if (!sec) throw new Error("unreachable");
    const sy = pt(52.73) - sec.slabY + titleDrop; // slab top 52.73 pt under the column top (lower under a two-line title)
    prims.push(...shift(sec.prims, pt(32), sy));
    const keys = keyList(spec, pt(95), sy + sec.tileBottom + pt(42.72), pt(200), pt(9.84));
    prims.push(...keys.prims);
    notesY = sy + sec.tileBottom + pt(42.72) + keys.height + pt(20.23);
    notesX = pt(37.64);
  }
  let y = notesY;
  if (spec.operation) {
    // SEC-M01 M3: "Local Alarm Operation" and its activation lines, then the note under it.
    const o = notesBlock(spec.operation.heading, spec.operation.paragraphs, notesX, notesY, pt(420));
    prims.push(...o.prims);
    y = o.lastBaseline;
    notesY = o.lastBaseline + pt(18);
  }
  if (spec.notes) {
    const width = spec.layout?.notesWidth !== undefined ? pt(spec.layout.notesWidth) : spec.context.kind === "av" ? pt(420) : pt(245);
    // An AV note can carry a part's mounting height as {ID} (SEC-M01 M3 gives the height in its note): it follows the job's heights.
    const av = spec.context.kind === "av";
    const filled = av ? spec.notes.paragraphs.map((t) => t.replace(/\{(\w+)\}/g, (m, id: string) => (heights.aff[id] === undefined ? m : formatHeight(heights.aff[id]!)))) : spec.notes.paragraphs;
    // AV notes print numbered, as V10 does; notes typed without numbers (from the Typicals panel or --note) get them.
    const paragraphs = av && filled.length > 1 && !filled.some((t) => /^\d+\.\s/.test(t)) ? filled.map((t, i) => `${i + 1}. ${t}`) : filled;
    const n = notesBlock(spec.notes.heading, paragraphs, notesX, notesY, width, spec.layout?.notesHeadingFont, spec.layout?.notesFont, spec.layout?.notesHyphenate);
    prims.push(...n.prims);
    y = n.lastBaseline;
  }
  y = Math.max(y, viewsBottom);
  const wiring = spec.avLines ? avWiringDiagram(spec, options.avRowW, options.avCutCost, options.avPage) : spec.wiringLayout === "chain" ? chainWiring(spec) : wiringDiagram(spec);
  const wb = bounds(wiring.prims);
  // SE-011 puts the junction box top on one sheet line, 338 pt under the column
  // top (360 pt on the page) on both A1 and N1, whatever the text above; Plot
  // does the same unless the notes run long, then keeps 30 pt between the last
  // note line and the top of the home-run words. The box sits on the column centre.
  const jb = wiring.junctionBox;
  const jbLeft = spec.layout?.jbLeft;
  const devicesLeft = spec.layout?.devicesLeft;
  const firstBox = wiring.deviceBoxes[0]?.box;
  const dx = jb ? (jbLeft !== undefined ? pt(jbLeft) - jb.x : W / 2 - (jb.x + jb.w / 2)) : devicesLeft !== undefined && firstBox ? pt(devicesLeft) - firstBox.x : (W - wb.w) / 2 - wb.x;
  const byText = y + pt(30) - 0.03; // wiring words top out 0.03 in under its origin
  const dy = jb ? Math.max(pt(338) - jb.y, byText) : devicesLeft !== undefined && wiring.jbTop !== undefined ? pt(338) - wiring.jbTop : byText + pt(9.9);
  prims.push(...shift(wiring.prims, dx, dy));
  const height = dy + wiring.height;
  // A wiring diagram wider than the column (many devices, wide boxes) must not
  // fall off its left edge: the column widens and everything moves right.
  const { left, right } = inkSpan(prims, getBodyFace());
  const pad = pt(4.5);
  const move = left < 0 ? pad - left : 0;
  return {
    drawing: { width: Math.max(W, wb.w, right + move + pad), height, prims: move ? shift(prims, move, 0) : prims },
    report: { moves: heights.moves, conflicts: heights.conflicts, crossings: findCrossings(wiring.segments).length, undrawn: [...undrawnConductors(spec, wiring.segments), ...(spec.avLines ? undrawnLandings(spec) : [])] },
    wiring,
    aff: heights.aff,
  };
}

/**
 * A door title the way Schneider sets it: "Door Type A1" in Calibri Bold and
 * " Layout and Wiring" in Arial Bold (or all Calibri Bold), one baseline,
 * centred on the column unless the typical says where Schneider starts it.
 */
function doorTitle(spec: TypicalSpec, W: number): Prim[] {
  const m = /^(.*?\bType \S+)(.*)$/.exec(spec.title);
  const runs: { s: string; font: "calibri" | "arial" }[] =
    spec.titleFont === "calibri" || !m || !m[2] ? [{ s: spec.title, font: "calibri" }] : [{ s: m[1]!, font: "calibri" }, { s: m[2]!, font: "arial" }];
  const widths = runs.map((r) => textWidth(r.s, TEXT.title, { font: r.font, bold: true }));
  const x = spec.titleAt !== undefined ? pt(spec.titleAt) : W / 2 - widths.reduce((a, b) => a + b, 0) / 2;
  // One text element: the second run flows on from the first in any renderer, so its space is never lost.
  const [first, second] = runs;
  return [{ t: "text", x, y: pt(12.58), s: first!.s, size: TEXT.title, anchor: "start", bold: true, font: first!.font, tag: "title", ...(second ? { tail: second } : {}) }];
}

/** Left and right ink of a drawing, words measured with their real extent. */
function inkSpan(prims: Prim[], face: Face): { left: number; right: number } {
  let left = Infinity;
  let right = -Infinity;
  for (const p of prims) {
    const b = p.t === "text" ? textBox(p, face) : bounds([p]);
    left = Math.min(left, b.x);
    right = Math.max(right, b.x + b.w);
  }
  return { left, right };
}
