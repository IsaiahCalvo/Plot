import { artFromShapes } from "../document/custom-symbol.ts";
import { underlayDisplayOf } from "../document/underlay-display.ts";
import { canFill, cleanFillStyle, fillOf, fillWord, type FillStyleInput } from "../document/fill-style.ts";
import { DEFAULT_REGION_FILL } from "../document/hatch-fill.ts";
import type { ShapeStyleEdit } from "../document/fill-style-actions.ts";
import { HATCH_PATTERNS, hatchPattern } from "../document/hatch.ts";
import { applyAction, type PlotAction, type PlotDocument } from "../document/model.ts";
import { allSheets, drawingNumber, type Sheet } from "../document/sheet.ts";
import type { Shape } from "../document/shapes.ts";
import type { TextLook } from "../document/text-look.ts";
import { boldWidthIn, regularWidthIn, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PT } from "../document/print-text.ts";
import { arg, ArgsError, flag, need, num, parsePairArg, words, type Args } from "./args.ts";
import { canvasPt, pt11Of } from "../document/paper-tokens.ts";
import { MIN_TEXT_PT } from "../document/set-check.ts";
import { read, write, type Command } from "./command-types.ts";
import { findSheetRef } from "./refs.ts";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { decodeUnderlayBytes, encodeUnderlayBytes } from "../document/underlay.ts";
import { picturePixels, type PicturePixels } from "./picture-pixels.ts";
import { geomBox, shownBox } from "../document/shapes.ts";
import { canWipeout, outlineBox, planColorAround, printedPlanColor, WIPEOUT_PAPER } from "../document/wipeout.ts";
import { svgImport } from "../document/svg-import.ts";
import { pdfPlanPixels } from "./plan-pixels.ts";
import { DASH_PRESETS, dashOfKey } from "../document/dash-presets.ts";

const DASH_WORDS = DASH_PRESETS.map((preset) => preset.key).join(", ");

/** A drawn Shape's box as `outlineBox` gives it. */
function shapeOutlineBox(shape: Shape): { x0: number; y0: number; x1: number; y1: number } {
  const b = geomBox(shape.geom);
  return { x0: b.xIn, y0: b.yIn, x1: b.xIn + b.widthIn, y1: b.yIn + b.heightIn };
}

/**
 * Shapes' look from the command line, as the Style panel sets it: a closed
 * shape's Fill (None, Solid, or a Hatch with its pattern, color, scale and
 * angle) and every shape's outline color, weight and dash. One command is one
 * undo step, however many shapes it names.
 */


/** Where a Shape sits, in Viewport inches: its box, and the points that make it when it has few enough to read. */
function whereRow(shape: Shape) {
  const r = (v: number): number => Math.round(v * 1000) / 1000;
  const pt = (p: { readonly xIn: number; readonly yIn: number }): [number, number] => [r(p.xIn), r(p.yIn)];
  const box = shownBox(shape);
  const g = shape.geom;
  const out: Record<string, unknown> = { box: { x: r(box.xIn), y: r(box.yIn), w: r(box.widthIn), h: r(box.heightIn) } };
  if (g.kind === "line" || g.kind === "arrow" || g.kind === "wall") {
    out.from = pt(g.a);
    out.to = pt(g.b);
  }
  if (g.kind === "wall") {
    out.thicknessIn = r(g.thicknessIn);
    out.openings = g.openings.length;
  }
  if (g.kind === "polyline" || g.kind === "zone") {
    out.points = g.points.map(pt);
    if (g.kind === "polyline") out.closed = g.closed;
  }
  if (g.kind === "circle" || g.kind === "arc") {
    out.center = [r(g.cx), r(g.cy)];
    out.radiusIn = r(g.r);
  }
  if (g.kind === "arc") {
    out.startDeg = r((g.startRad * 180) / Math.PI);
    out.endDeg = r((g.endRad * 180) / Math.PI);
  }
  return out;
}

function shapeRow(shape: Shape) {
  const fill = fillOf(shape);
  return {
    id: shape.id,
    kind: shape.geom.kind,
    ...whereRow(shape),
    fill: canFill(shape) ? { ...fill, word: fillWord(fill) } : null,
    outline: { color: shape.stroke.color, weightIn: shape.stroke.weightIn, dash: shape.stroke.dash },
    ...(shape.wipeout ? { wipeout: true } : {}),
  };
}

/** The width that holds the longest line of these words at this size. */
function fitWidthIn(text: string, sizePt: number | undefined, bold: boolean): number {
  const size = sizePt ?? SHAPE_TEXT_PT;
  const measure = bold || sizePt === undefined ? boldWidthIn : regularWidthIn;
  return Math.max(...text.split(/\r?\n/).map((line) => measure(line, size))) + SHAPE_TEXT_PAD_X_IN * 2 + 0.02;
}

/** A Text Shape as the list gives it: its words and its look. */
function textRow(shape: Shape) {
  const g = shape.geom;
  if (g.kind !== "text" && g.kind !== "callout") return shapeRow(shape);
  const bold = g.kind === "text" && g.face ? g.face === "bold" : g.weight !== "regular";
  return {
    id: shape.id,
    kind: g.kind,
    text: g.text,
    at: [Math.round(g.origin.xIn * 1000) / 1000, Math.round(g.origin.yIn * 1000) / 1000],
    color: shape.stroke.color,
    weight: bold ? "bold" : "regular",
    ...(g.sizePt !== undefined ? { sizePt: g.sizePt } : {}),
    ...(g.kind === "text" && g.rotDeg ? { rotateDeg: g.rotDeg } : {}),
    ...(g.kind === "text" && g.family ? { font: g.family } : {}),
    ...(g.kind === "text" && g.italic ? { italic: true } : {}),
    ...(g.kind === "callout" && g.more?.length ? { arrows: 1 + g.more.length } : {}),
  };
}

/** Each id (or a unique start of one, 4 characters or more) with the Sheet it is on. */
function findShapes(document: PlotDocument, list: string): { sheet: Sheet; ids: string[] }[] {
  const wanted = list.split(",").map((id) => id.trim()).filter(Boolean);
  if (wanted.length === 0) throw new ArgsError("Give the shape ids, comma separated (plot shape list shows them).");
  const sheets = allSheets(document);
  const bySheet = new Map<Sheet, string[]>();
  for (const want of wanted) {
    const hits = sheets.flatMap((sheet) => sheet.shapes.filter((s) => s.id === want || (want.length >= 4 && s.id.startsWith(want))).map((s) => ({ sheet, id: s.id })));
    const exact = hits.filter((hit) => hit.id === want);
    const found = exact.length === 1 ? exact : hits;
    if (found.length === 0) throw new ArgsError(`There is no shape ${want}. Run plot shape list <job> <sheet> for the ids.`);
    if (found.length > 1) throw new ArgsError(`${want} starts ${found.length} shapes. Give more of the id.`);
    const hit = found[0]!;
    bySheet.set(hit.sheet, [...(bySheet.get(hit.sheet) ?? []), hit.id]);
  }
  return [...bySheet.entries()].map(([sheet, ids]) => ({ sheet, ids }));
}

/** A color flag, refused when it is not a hex code: any other word was saved and printed as black. */
function hexWord(args: Args, name: string, like: string): string | undefined {
  const color = words(args, name, `a hex code like ${like}`)?.trim();
  if (color !== undefined && !/^#?[0-9a-f]{6}$/i.test(color)) throw new ArgsError(`--${name} takes a hex code like ${like}, not "${color}".`);
  return color;
}

function fillEdit(args: Args): FillStyleInput | undefined {
  const kind = words(args, "fill", "none, solid or hatch:NAME");
  const color = hexWord(args, "fill-color", "1e6fd9");
  const scale = num(args, "hatch-scale");
  const angle = num(args, "hatch-angle");
  if (kind === undefined && color === undefined && scale === undefined && angle === undefined) return undefined;
  const out: { -readonly [K in keyof FillStyleInput]: FillStyleInput[K] } = {};
  if (kind !== undefined) {
    const lower = kind.toLowerCase();
    if (lower === "none" || lower === "solid") out.kind = lower;
    else if (lower === "hatch" || lower.startsWith("hatch:")) {
      out.kind = "hatch";
      const name = kind.slice(6).trim();
      if (name) {
        if (!hatchPattern(name)) throw new ArgsError(`Plot has no hatch called ${name}. It has: ${HATCH_PATTERNS.map((p) => p.name).join(", ")}.`);
        out.pattern = name;
      }
    } else throw new ArgsError(`--fill takes none, solid or hatch:NAME (like hatch:ANSI31), not "${kind}".`);
  }
  if (color !== undefined) out.color = color;
  if (scale !== undefined) out.scale = scale;
  if (angle !== undefined) out.angleDeg = angle;
  return out;
}

function strokeEdit(args: Args): ShapeStyleEdit["stroke"] {
  const color = hexWord(args, "line-color", "16324f");
  const weightIn = num(args, "line-weight");
  const dashWord = words(args, "line-dash", DASH_WORDS);
  if (color === undefined && weightIn === undefined && dashWord === undefined) return undefined;
  const dash = dashWord === undefined ? undefined : (dashOfKey(dashWord) ?? undefined);
  if (dashWord !== undefined && !dash) throw new ArgsError(`--line-dash takes ${DASH_WORDS}, not "${dashWord}".`);
  return { ...(color !== undefined ? { color } : {}), ...(weightIn !== undefined ? { weightIn } : {}), ...(dash ? { dash } : {}) };
}

/** The points a Wipeout goes round: --box x,y,w,h or --points "x,y x,y x,y". */
function wipeoutOutline(args: Args): { a: { xIn: number; yIn: number }; b: { xIn: number; yIn: number } } | { points: { xIn: number; yIn: number }[]; ends?: { xIn: number; yIn: number }[] } | null {
  const box = words(args, "box", "x,y,w,h in Viewport inches");
  const points = words(args, "points", '"x,y x,y x,y" in Viewport inches');
  const line = words(args, "line", '"x,y x,y": the two ends of a wall patch');
  if ([box, points, line].filter((v) => v !== undefined).length > 1) throw new ArgsError("Give one of --box, --points or --line.");
  if (line !== undefined) {
    const ends = line.trim().split(/\s+/).map((pair) => pair.split(",").map((v) => Number(v.trim())));
    const thick = num(args, "thick");
    if (ends.length !== 2 || ends.some((pt) => pt.length !== 2 || pt.some((v) => !Number.isFinite(v)))) throw new ArgsError(`--line takes two ends, like "10,8 12,8", not "${line}".`);
    if (thick === undefined || !(thick > 0) || thick > 2) throw new ArgsError("Say how thick the patch is on the Sheet: --thick 0.08 (inches, up to 2).");
    const [[x0, y0], [x1, y1]] = ends as [[number, number], [number, number]];
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 1e-6) throw new ArgsError("The two ends of --line are the same spot.");
    // Square ends, no casing: a bar as thick as the scan's wall, so a gap in it closes with no white halo.
    const nx = (-(y1 - y0) / len) * (thick / 2);
    const ny = ((x1 - x0) / len) * (thick / 2);
    return { points: [{ xIn: x0 + nx, yIn: y0 + ny }, { xIn: x1 + nx, yIn: y1 + ny }, { xIn: x1 - nx, yIn: y1 - ny }, { xIn: x0 - nx, yIn: y0 - ny }], ends: [{ xIn: x0 - ((x1 - x0) / len) * thick, yIn: y0 - ((y1 - y0) / len) * thick }, { xIn: x1 + ((x1 - x0) / len) * thick, yIn: y1 + ((y1 - y0) / len) * thick }] };
  }
  if (box !== undefined) {
    const n = box.split(",").map((v) => Number(v.trim()));
    if (n.length !== 4 || n.some((v) => !Number.isFinite(v)) || n[2]! <= 0 || n[3]! <= 0) throw new ArgsError(`--box takes x,y,w,h with a width and height over 0, like 12,8,1.5,1, not "${box}".`);
    return { a: { xIn: n[0]!, yIn: n[1]! }, b: { xIn: n[0]! + n[2]!, yIn: n[1]! + n[3]! } };
  }
  if (points !== undefined) {
    const list = points.trim().split(/\s+/).map((pair) => pair.split(",").map((v) => Number(v.trim())));
    if (list.length < 3 || list.some((pt) => pt.length !== 2 || pt.some((v) => !Number.isFinite(v)))) throw new ArgsError(`--points takes three points or more, like "10,8 12,8 12,9.5", not "${points}".`);
    return { points: list.map(([x, y]) => ({ xIn: x!, yIn: y! })) };
  }
  return null;
}

/** Each Sheet's plan picture, decoded, keyed by Sheet id: a Wipeout's plan color is read from it. */
type Pictures = ReadonlyMap<string, PicturePixels | null>;

async function planPictures(sheets: readonly Sheet[], pdfSheet?: string): Promise<Pictures> {
  const out = new Map<string, PicturePixels | null>();
  for (const sheet of sheets) {
    const source = sheet.viewport.underlay?.source;
    // A PDF plan is drawn to pixels only for the Sheet the Wipeout goes on: drawing every page is slow.
    if (source?.kind === "pdf" && sheet.id === pdfSheet) out.set(sheet.id, await pdfPlanPixels(sheet.viewport.underlay!));
    if (source?.kind !== "image") continue;
    try {
      out.set(sheet.id, await picturePixels(source.mimeType, decodeUnderlayBytes(source.bytesBase64)));
    } catch {
      out.set(sheet.id, null);
    }
  }
  return out;
}

/** The plan picture's color just past a wall patch's two ends: the wall it joins. Null when the plan is no picture. */
function wallColorAt(sheet: Sheet, ends: readonly { xIn: number; yIn: number }[], picture: PicturePixels | null): string | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "image" || !picture) return null;
  const p = underlay.placement;
  const got: number[][] = [];
  for (const end of ends) {
    const u = (end.xIn - p.xIn) / p.widthIn;
    const v = (end.yIn - p.yIn) / p.heightIn;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
    const i = (Math.floor(v * picture.height) * picture.width + Math.floor(u * picture.width)) * 3;
    got.push([picture.rgb[i]!, picture.rgb[i + 1]!, picture.rgb[i + 2]!]);
  }
  if (got.length === 0) return null;
  // The darker end: an end that fell on the gap itself reads as paper.
  const pick = got.reduce((a, b) => (a[0]! + a[1]! + a[2]! <= b[0]! + b[1]! + b[2]! ? a : b));
  return `#${pick.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * What a black line of a PDF plan prints as under the plan's tone: the color a wall patch takes there, since
 * the patch is drawn over the plan and is not toned with it (hub, South Amboy B06: a black bar beside grey
 * walls on a Color plan at 60%). Faded lands black on Underlay Gray #7B8290 at 55% over the paper; Color and
 * Photo mix it toward the paper by the opacity alone.
 */
function tonedBlack(sheet: Sheet): string {
  const display = underlayDisplayOf(sheet.viewport.underlay);
  const base = display.tone === "faded" ? [0x7b, 0x82, 0x90].map((c) => 255 - 0.55 * (255 - c)) : [0, 0, 0];
  const mixed = base.map((c) => Math.round(255 - display.opacity * (255 - c)));
  return `#${mixed.map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, "0")).join("")}`;
}

/** Half the side of the spot `--pick` reads round: the ring just outside it is the plan's color at that point. */
const PICK_HALF_IN = 0.02;

/**
 * The Wipeout's color. "plan" reads the plan round the box (or at the --pick point), a picture's pixels or a PDF page
 * drawn to pixels; a PDF page's color comes as it prints under the plan's tone (printedPlanColor), so it matches a
 * faded plan. A hex code prints as given.
 */
function wipeoutColor(sheet: Sheet, word: string | undefined, box: { x0: number; y0: number; x1: number; y1: number }, pictures: Pictures, pick?: { x: number; y: number }): string {
  const underlay = sheet.viewport.underlay;
  const picture = underlay?.source.kind === "image";
  const want = (word ?? (picture || pick ? "plan" : "paper")).trim().toLowerCase();
  if (pick && want !== "plan") throw new ArgsError("--pick reads the plan's color at a point. Leave out --color, or give --color plan.");
  if (want === "paper" || want === "white") return WIPEOUT_PAPER;
  if (want === "plan") {
    const at = pick ? { x0: pick.x - PICK_HALF_IN, y0: pick.y - PICK_HALF_IN, x1: pick.x + PICK_HALF_IN, y1: pick.y + PICK_HALF_IN } : box;
    const color = planColorAround(sheet, at, pictures.get(sheet.id) ?? null);
    // A PDF page's color prints at the plan's tone. A picture plan's stays as the picture has it, as it always has
    // (test/wipeout.test.ts): toning it too waits on a ruling (rule-evidence-audit.md, fixes 33).
    if (color && underlay?.source.kind === "pdf") return printedPlanColor(underlayDisplayOf(underlay), "pdf", color);
    if (color) return color;
    if (word === undefined && !picture && !pick) return WIPEOUT_PAPER;
    if (!underlay) throw new ArgsError("This Sheet has no floor plan to read a color from. Give --color as a hex code, or paper.");
    if (pick && !color && pictures.get(sheet.id)) throw new ArgsError(`--pick ${pick.x},${pick.y} is off the floor plan. Give a point on it, in Viewport inches.`);
    throw new ArgsError("Plot can't read this plan's colors here (it reads PNG, JPEG and PDF plans). Give --color as a hex code.");
  }
  if (!/^#?[0-9a-f]{6}$/.test(want)) throw new ArgsError(`--color takes plan, paper or a hex code like 5a5f63, not "${word}".`);
  return want.startsWith("#") ? want : `#${want}`;
}

/** A photo file read for `shape picture`: its bytes, kind and pixel size. */
async function pictureFile(given: string | undefined): Promise<{ mimeType: string; bytesBase64: string; widthPx: number; heightPx: number }> {
  if (given === undefined || given === "true" || !given.trim()) throw new ArgsError("Give the photo: --file /full/path/photo.jpg (a JPEG or a PNG).");
  const file = path.resolve(given);
  if (!existsSync(file)) throw new ArgsError(`There is no file at ${file}`);
  const bytes = new Uint8Array(readFileSync(file));
  const png = bytes[0] === 0x89 && bytes[1] === 0x50;
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  if (!png && !jpeg) throw new ArgsError(`${path.basename(file)} is not a JPEG or a PNG. Save the photo as one and place it again.`);
  const mimeType = png ? "image/png" : "image/jpeg";
  const pixels = await picturePixels(mimeType, bytes);
  if (!pixels) throw new ArgsError(`Plot can't read ${path.basename(file)}.`);
  return { mimeType, bytesBase64: encodeUnderlayBytes(bytes), widthPx: pixels.width, heightPx: pixels.height };
}

export const SHAPE_COMMANDS: Command[] = [
  {
    name: "block from-shapes",
    usage: "plot block from-shapes <job> --sheet <B01> --shapes <id...> --name <name> --category <cat>",
    summary: "Copy drawn shapes on a sheet into a reusable block. Pass IDs separated by spaces or commas.",
    run: (ctx, args) => write(ctx, args, (doc) => {
      const sheet = findSheetRef(doc, need(args, "sheet", "a sheet name"));
      const ids = new Set([...(args.flags.get("shapes") ?? []), ...args.positional.slice(1)].flatMap((id) => id.split(/[ ,]+/)).filter(Boolean));
      if (!ids.size) throw new ArgsError("Give --shapes with the shape IDs.");
      const shapes = sheet.shapes.filter((shape) => ids.has(shape.id));
      if (shapes.length !== ids.size) throw new ArgsError("At least one shape ID is missing from that sheet.");
      return [{ type: "addBlock", name: need(args, "name", "a block name"), category: need(args, "category", "a stencil category"), figure: "equipment", prefix: "EQ", customArt: artFromShapes(shapes) }];
    }, "Create block from shapes"),
  },
  {
    name: "shape list",
    usage: "plot shape list <job> <sheet>",
    summary: "The shapes drawn on one Sheet: id, kind, where it sits in Viewport inches (its box; a line or Wall its two ends, a polyline its points, a circle or arc its center and radius), Fill (for shapes with an inside) and outline color, weight and dash; for Text also its words, spot, color, weight, size and turn.",
    run: (ctx, args) => read(ctx, args, (doc) => findSheetRef(doc, arg(args, 1, "the Sheet, like B01")).shapes.map((shape) => (shape.geom.kind === "text" || shape.geom.kind === "callout" ? { ...shapeRow(shape), ...textRow(shape) } : shapeRow(shape)))),
  },
  {
    name: "shape hatches",
    usage: "plot shape hatches",
    summary: "The hatch patterns a Fill can use (AutoCAD .pat names, from ezdxf), with their plain names.",
    run: () => HATCH_PATTERNS.map((p) => ({ name: p.name, label: p.label })),
  },
  {
    name: "shape hatch",
    usage: "plot shape hatch <job> <sheet> --at x,y [--fill solid|hatch:ANSI31] [--fill-color 555555] [--hatch-scale 0.5] [--hatch-angle 45]",
    summary:
      "Fill the area that lines, polylines, circles, arcs or Walls close around --at (Viewport inches), as the Hatch tool (H) does: islands inside stay empty, and the area gets no outline. One undo step. With no --fill it lays ANSI31 at 0.5. It does not follow its edges later: move a line, then hatch again.",
    run: (ctx, args) => {
      const at = parsePairArg(args, "at", "a spot inside the area, like 10,8");
      const fill = fillEdit(args);
      const steps = (doc: PlotDocument): PlotAction[] => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        const fillStyle = fill ? cleanFillStyle(fill, DEFAULT_REGION_FILL) : undefined;
        return [{ type: "drawHatch", sheetId: sheet.id, at: { xIn: at.x, yIn: at.y }, ...(fillStyle ? { fillStyle } : {}) }];
      };
      const result = write(ctx, args, steps, "Hatch");
      if (flag(args, "dry-run")) return result;
      return { ...result, shape: read(ctx, args, (doc) => shapeRow(findSheetRef(doc, arg(args, 1, "")).shapes.at(-1)!)) };
    },
  },
  {
    name: "shape picture",
    usage: "plot shape picture <job> <sheet> --file /full/path/photo.jpg --box x,y,w[,h]",
    summary:
      "Place a photo (JPEG or PNG) on a Sheet, as AutoCAD's IMAGEATTACH and Visio's Insert Picture: a box of its own in Viewport inches that moves, sizes and prints like a Shape. With no height it keeps the photo's own shape. Use it for a photo key: a camera's mounting spot or view on the Sheet beside the plan, with a callout naming the camera's tag (shape list gives the picture's id). One undo step.",
    run: async (ctx, args) => {
      const box = words(args, "box", "x,y,w[,h] in Viewport inches");
      if (box === undefined) throw new ArgsError("Say where: --box x,y,w (the photo keeps its shape) or x,y,w,h.");
      const n = box.split(",").map((v) => Number(v.trim()));
      if ((n.length !== 3 && n.length !== 4) || n.some((v) => !Number.isFinite(v)) || n[2]! <= 0 || (n.length === 4 && n[3]! <= 0)) throw new ArgsError(`--box takes x,y,w or x,y,w,h with sizes over 0, like 2,3,4, not "${box}".`);
      const picture = await pictureFile(flag(args, "file"));
      const [x, y, w] = n as [number, number, number];
      const h = n.length === 4 ? n[3]! : (w * picture.heightPx) / picture.widthPx;
      const steps = (doc: PlotDocument): PlotAction[] => [{ type: "drawPicture", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet, like B01")).id, a: { xIn: x, yIn: y }, b: { xIn: x + w, yIn: y + h }, ...picture }];
      const result = write(ctx, args, steps, "Picture");
      if (flag(args, "dry-run")) return result;
      return { ...result, picture: read(ctx, args, (doc) => shapeRow(findSheetRef(doc, arg(args, 1, "")).shapes.at(-1)!)) };
    },
  },
  {
    name: "shape svg",
    usage: "plot shape svg <job> <sheet> --file /full/path/drawing.svg [--at x,y]",
    summary:
      "Import an SVG drawing onto a Sheet as Annotations you can edit, as Rayon's Import SVG: its lines, outlines, circles and words keep their stroke color and weight and their fill, at 96 drawing pixels to the inch, shrunk to fit when bigger than the Viewport. It lands centered on --at (Viewport inches; the middle of the Viewport when left out), grouped so it moves as one. One undo step.",
    run: (ctx, args) => {
      const file = flag(args, "file");
      if (typeof file !== "string" || !file.trim()) throw new ArgsError("Say which file: --file /full/path/drawing.svg");
      if (!existsSync(file)) throw new ArgsError(`${file} is not on disk.`);
      const at = flag(args, "at") === undefined ? undefined : parsePairArg(args, "at", "a spot in the Viewport, like 10,8");
      const text = readFileSync(file, "utf8");
      let count = 0;
      let said = "";
      const steps = (doc: PlotDocument): PlotAction[] => {
        const imported = svgImport({ text, fileName: path.basename(file), sheet: findSheetRef(doc, arg(args, 1, "the Sheet, like B01")), ...(at ? { at: { xIn: at.x, yIn: at.y } } : {}) });
        count = imported.count;
        said = imported.words;
        return [imported.action];
      };
      return { ...write(ctx, args, steps, "Import SVG"), placed: count, words: said };
    },
  },
  {
    name: "shape wipeout",
    usage: 'plot shape wipeout <job> <sheet> --box x,y,w,h | --points "x,y x,y x,y" | --line "x,y x,y" --thick 0.08 | --ids a,b [--color plan|wall|paper|5a5f63] [--pick x,y]',
    summary:
      "Hide part of the plan, as AutoCAD's WIPEOUT: a Rectangle (--box) or closed outline (--points) in Viewport inches, or Shapes already drawn (--ids: Rectangles, closed Polylines, Circles), filled in one color with an outline that never prints. It paints under every other Shape, so Plot's symbols go on top: use it to hide a survey's old symbols, cones and callouts baked into an aerial. --color plan (the default on a picture plan) takes the plan's own color round it, the median of a ring just outside, on a picture or a PDF page alike (a PDF page's color comes as the plan prints, faded or not, so the patch matches); --pick x,y takes the plan's color at that point instead (a roof beside the mark); paper is white (the default on a PDF plan); a hex code prints as given, at full strength. To mend a gap in a scanned plan's wall, use --line with the gap's two ends and --thick, the wall's thickness on the Sheet: it draws a bar with square ends and no white casing (a Line or a Wall drawn over a Color plan has both), in the wall's own color read just past its ends (--color wall, the default with --line; on a PDF plan, black as the plan's tone prints it, so the bar matches a faded plan's walls). The reply lists the Wipeouts on that Sheet. One undo step.",
    run: async (ctx, args) => {
      const outline = wipeoutOutline(args);
      const ids = words(args, "ids", "shape ids, comma separated");
      if (!outline && ids === undefined) throw new ArgsError('Say where: --box x,y,w,h, --points "x,y x,y x,y", --line "x,y x,y" --thick 0.08, or --ids of drawn Shapes.');
      if (outline && ids !== undefined) throw new ArgsError("Give --box or --points for a new Wipeout, or --ids for drawn Shapes, not both.");
      const color = words(args, "color", "plan, paper or a hex code");
      const pick = flag(args, "pick") === undefined ? undefined : parsePairArg(args, "pick", "a point on the plan, like 13.5,7.1");
      const wantsPlan = color === undefined || ["plan", "wall"].includes(color.trim().toLowerCase());
      // A PDF plan is drawn to pixels only when its color is asked for: --color plan, or --pick.
      const pdfWanted = pick !== undefined || color?.trim().toLowerCase() === "plan";
      const pictures = wantsPlan ? await planPictures(read(ctx, args, (doc) => allSheets(doc)), pdfWanted ? read(ctx, args, (doc) => findSheetRef(doc, arg(args, 1, "the Sheet, like B01")).id) : undefined) : new Map();
      const steps = (doc: PlotDocument): PlotAction[] => {
        if (outline) {
          const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
          const pts = "points" in outline ? outline.points : [outline.a, outline.b];
          if ("ends" in outline && outline.ends) {
            // A wall patch takes the wall's own color past its ends; on a PDF plan, black.
            const { ends, ...shape } = outline;
            const wall = color === undefined || color.trim().toLowerCase() === "wall" ? (wallColorAt(sheet, ends, pictures.get(sheet.id) ?? null) ?? (sheet.viewport.underlay ? tonedBlack(sheet) : "#000000")) : wipeoutColor(sheet, color, outlineBox(pts), pictures);
            return [{ type: "drawWipeout", sheetId: sheet.id, ...shape, color: wall }];
          }
          return [{ type: "drawWipeout", sheetId: sheet.id, ...outline, color: wipeoutColor(sheet, color, outlineBox(pts), pictures, pick) }];
        }
        return findShapes(doc, ids!).map(({ sheet, ids: list }) => {
          const colors: Record<string, string> = {};
          for (const id of list) {
            const shape = sheet.shapes.find((s) => s.id === id)!;
            if (!canWipeout(shape)) throw new ArgsError(`${id} is a ${shape.geom.kind}. A Wipeout is a Rectangle, a closed Polyline or an Ellipse.`);
            colors[id] = wipeoutColor(sheet, color, shapeOutlineBox(shape), pictures, pick);
          }
          return { type: "makeWipeout", sheetId: sheet.id, shapeIds: list, colors };
        });
      };
      const result = write(ctx, args, steps, "Wipeout");
      if (flag(args, "dry-run")) return result;
      // Only where it worked: every Wipeout of a big job ran to pages (hub, South Amboy).
      const on = new Set(read(ctx, args, (doc) => (outline ? [findSheetRef(doc, arg(args, 1, "")).id] : findShapes(doc, ids!).map(({ sheet }) => sheet.id))));
      return { ...result, wipeouts: read(ctx, args, (doc) => allSheets(doc).filter((sheet) => on.has(sheet.id)).flatMap((sheet) => sheet.shapes.filter((s) => s.wipeout).map((s) => ({ sheet: drawingNumber(sheet.id), ...shapeRow(s) })))) };
    },
  },
  {
    name: "shape text",
    usage: 'plot shape text <job> <sheet> (--at x,y | --center x,y) --text "ROOM 104" [--size 9.82 | --size 6pt] [--color 000000] [--bold | --regular] [--rotate 90] [--font arial|calibri|verdana (prints as DejaVu Sans)] [--italic] [--width 1.5] [--background none|white|border]  |  plot shape text <job> --ids a,b [--size 12 | --size 6pt] [--bold | --regular] [--rotate 0] [--font arial|calibri|verdana|plot] [--italic | --upright] [--color 000000]',
    summary:
      "Type words on a Sheet, as the Text tool does (--at is the box's top left, Viewport inches, or --center puts the words' middle there, turned or not, so a room name centers in its room with no guess at its width, and a name of several lines is centered line by line; --size in the model's canvas points, 9.82 is the Text tool's own 4.5 pt on 11x17, or with pt after it in printed points on 11x17: --size 6pt; a bare size under 9.82, which would print under the set's 4.5 pt, reads as printed points, so --size 7 prints 7 pt), or with --ids change Text already there (--size too). The box fits the words unless --width is given, and has no fill unless --background white or border (none gives the letters a white halo). --color sets the words' color and it prints. --bold or --regular sets the weight (a box drawn with a size is regular unless you say). --rotate turns one line clockwise about its first letter, like AutoCAD's single-line TEXT: a room name leaning 5 degrees, or 270 to read up the Sheet. A turned line, or one with --font or --italic, is one line with no box behind it; a box of wrapped words stays level. One undo step.",
    run: (ctx, args) => {
      const ids = words(args, "ids", "shape ids, comma separated");
      const color = hexWord(args, "color", "000000");
      const turn = num(args, "rotate");
      const font = words(args, "font", "arial, calibri or verdana");
      if (flag(args, "bold") !== undefined && flag(args, "regular") !== undefined) throw new ArgsError("Give --bold or --regular, not both.");
      const family = font === undefined ? undefined : font.toLowerCase() === "plot" ? null : (font.toLowerCase() as TextLook["family"]);
      const look: TextLook = {
        ...(flag(args, "bold") !== undefined ? { weight: "bold" as const } : flag(args, "regular") !== undefined ? { weight: "regular" as const } : {}),
        ...(turn !== undefined ? { rotDeg: turn } : {}),
        ...(family !== undefined ? { family } : {}),
        ...(flag(args, "italic") !== undefined ? { italic: true } : flag(args, "upright") !== undefined ? { italic: false } : {}),
      };
      const hasLook = Object.keys(look).length > 0;
      const hasFace = Boolean(look.rotDeg) || look.family !== undefined || look.italic === true;
      const stroke = color === undefined ? undefined : { color: color.startsWith("#") ? color : `#${color}` };
      if (ids !== undefined) {
        // An existing Text's size changes in place (Beaufort, blind test 2 job 01: --size was refused, so the words were typed again).
        const resizeRead = textSizeRead(args);
        const resize = resizeRead?.canvas;
        if (!hasLook && !stroke && resize === undefined) throw new ArgsError("Say what to change: --size, --bold, --regular, --rotate, --font, --italic, --upright or --color.");
        const steps = (doc: PlotDocument): PlotAction[] =>
          findShapes(doc, ids).flatMap(({ sheet, ids: list }) => {
            for (const id of list) {
              const kind = sheet.shapes.find((s) => s.id === id)!.geom.kind;
              if (kind !== "text" && kind !== "callout") throw new ArgsError(`${id} is a ${kind}, not Text.`);
            }
            return [
              ...(resize !== undefined ? [{ type: "setTextSize" as const, sheetId: sheet.id, shapeIds: list, sizePt: resize }] : []),
              ...(hasLook ? [{ type: "setTextLook" as const, sheetId: sheet.id, shapeIds: list, look }] : []),
              ...(stroke ? [{ type: "setShapeStyle" as const, sheetId: sheet.id, shapeIds: list, style: { stroke } }] : []),
            ];
          });
        const result = write(ctx, args, steps, "Change text");
        const read11 = resizeRead?.readAsPrinted !== undefined ? { warning: readAsPrintedWords(resizeRead.readAsPrinted) } : {};
        return { ...result, ...read11, ...(flag(args, "dry-run") ? {} : { shapes: read(ctx, args, (doc) => findShapes(doc, ids).flatMap(({ sheet, ids: list }) => sheet.shapes.filter((s) => list.includes(s.id)).map(textRow))) }) };
      }
      const center = flag(args, "center") !== undefined ? parsePairArg(args, "center", "where the words' middle goes, like 4.5,3.2") : null;
      if (center && flag(args, "at") !== undefined) throw new ArgsError("Give --at (the box's top left) or --center (the words' middle), not both.");
      const at = center ?? parsePairArg(args, "at", "the box's top left, like 4.5,3.2, or --center x,y");
      const text = words(args, "text", "the words");
      if (!text?.trim()) throw new ArgsError('Say the words: --text "ROOM 104".');
      const sizeRead = textSizeRead(args);
      const size = sizeRead?.canvas;
      const width = num(args, "width");
      const background = words(args, "background", "none, white or border");
      if (background !== undefined && !["none", "white", "border"].includes(background)) throw new ArgsError(`--background takes none, white or border, not "${background}".`);
      // Several lines print in Plot's own typeface, Arial: --font arial on them asks for what they get, so it is no
      // reason to refuse (hub, Alpine B04 "ADMIN / OFFICE", 2026-11-12). Another typeface, a turn or italic is one line's.
      if (/\n/.test(text.trim()) && (look.family === "arial" || look.family === null) && !look.rotDeg && look.italic !== true) delete (look as { family?: unknown }).family;
      const plain = !(Boolean(look.rotDeg) || look.family !== undefined || look.italic === true);
      if (/\n/.test(text.trim()) && !plain) throw new ArgsError("Text of several lines prints upright in Arial. For another typeface, italic or a turn, give each line its own plot shape text.");
      const centered = Boolean(center) && /\n/.test(text) && plain;
      const before = new Set(read(ctx, args, (doc) => findSheetRef(doc, arg(args, 1, "the Sheet, like B01")).shapes.map((s) => s.id)));
      const steps = (doc: PlotDocument): PlotAction[] => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        const draw = (origin: { xIn: number; yIn: number }): PlotAction => ({
          type: "drawText",
          sheetId: sheet.id,
          origin,
          text,
          // A room name's box fits its words unless a width is said: the Text tool's 2 in box covered the plan round it.
          ...(width !== undefined ? { widthIn: width } : { widthIn: fitWidthIn(text, size, look.weight === "bold"), heightIn: 0.05 }),
          ...(size !== undefined ? { sizePt: size } : {}),
          background: (background ?? "none") as "none" | "white" | "border",
          // A name of several lines set by its middle reads centered line by line, as a room name is lettered.
          ...(centered ? { align: "center" as const } : {}),
          ...(stroke ? { stroke } : {}),
          // Centered lines keep the weight a sized box gets (regular), not a closet tag's bold.
          ...(hasLook || (centered && size !== undefined) ? { look: centered && size !== undefined && look.weight === undefined ? { ...look, weight: "regular" as const } : look } : {}),
        });
        if (!center) return [draw({ xIn: at.x, yIn: at.y })];
        // --center: draw it once on a copy to learn its size (a turned line's box too), then put its middle on the spot.
        const tried = findSheetRef(applyAction({ document: doc, action: draw({ xIn: at.x, yIn: at.y }) }), arg(args, 1, "")).shapes.find((shape) => !before.has(shape.id))!;
        const box = shownBox(tried);
        return [draw({ xIn: at.x - (box.xIn + box.widthIn / 2 - at.x), yIn: at.y - (box.yIn + box.heightIn / 2 - at.y) })];
      };
      const result = write(ctx, args, steps, "Text");
      // --size is canvas points, not paper points: 9 prints 4.1 pt and fails the set's text height check (hub, Rutgers Prep).
      // So a bare size that small is read as printed points, and the reply says so (textSizeRead).
      const small = sizeRead?.readAsPrinted !== undefined ? { warning: readAsPrintedWords(sizeRead.readAsPrinted) } : {};
      if (flag(args, "dry-run")) return { ...result, ...small };
      return { ...result, ...small, shapes: read(ctx, args, (doc) => findSheetRef(doc, arg(args, 1, "")).shapes.filter((s) => !before.has(s.id)).map(textRow)) };
    },
  },
  {
    name: "shape move",
    usage: "plot shape move <job> <ids> --by 0.5,-0.25",
    summary: "Move Shapes by id (comma separated; a unique start of an id works), by inches across and down (minus is left and up), as dragging them does: a Text, a Wipeout, a Line. A Shape on a locked Layer is refused. One undo step.",
    run: (ctx, args) => {
      const by = parsePairArg(args, "by", "inches across and down, like 0.5,-0.25");
      const ids = words(args, "ids", "shape ids, comma separated") ?? arg(args, 1, "the shape ids");
      const steps = (doc: PlotDocument): PlotAction[] => findShapes(doc, ids).map(({ sheet, ids: list }) => ({ type: "moveShapes", sheetId: sheet.id, shapeIds: list, dxIn: by.x, dyIn: by.y }));
      const result = write(ctx, args, steps, "Move");
      return { ...result, ...(flag(args, "dry-run") ? {} : { shapes: read(ctx, args, (doc) => findShapes(doc, ids).flatMap(({ sheet, ids: list }) => sheet.shapes.filter((s) => list.includes(s.id)).map((s) => ({ sheet: drawingNumber(sheet.id), ...textRow(s) })))) }) };
    },
  },
  {
    name: "shape delete",
    usage: "plot shape delete <job> [<sheet>] <ids>  |  plot shape delete <job> [<sheet>] --ids a,b",
    summary: "Delete Shapes by id (comma separated; a unique start of an id works; plot shape list shows them), as picking them and pressing Delete. --ids works too, as shape text and shape wipeout take them. A Shape on a locked Layer is refused. One undo step.",
    run: (ctx, args) => {
      // `shape delete <job> B01 <ids>`: a Sheet before the ids is taken, as shape text takes one (it read "There is no shape B01").
      const typed = args.positional[2] !== undefined && /^[A-Za-z]\d{1,3}$/.test(args.positional[1] ?? "") ? args.positional[2] : undefined;
      const steps = (doc: PlotDocument): PlotAction[] => findShapes(doc, words(args, "ids", "shape ids, comma separated") ?? typed ?? arg(args, 1, "the shape ids")).map(({ sheet, ids }) => ({ type: "deleteShapes", sheetId: sheet.id, shapeIds: ids }));
      return write(ctx, args, steps, "Delete");
    },
  },
  {
    name: "shape to-wall",
    usage: "plot shape to-wall <job> <ids> [--thick 0.06] [--color 000000]",
    summary:
      "Turn drawn Lines and Polylines into Walls where they lie, as redrawing each with the Wall tool: the Wall runs down the Line's middle, takes the Line's color unless --color is given, joins its neighbors and can take doors and windows. --thick is the Wall's thickness in Sheet inches (left out, the Wall tool's own). A curved Line, a Shape on a locked Layer or any other kind is refused and nothing changes. One undo step.",
    run: (ctx, args) => {
      const thick = flag(args, "thick") !== undefined ? num(args, "thick") : undefined;
      const ink = flag(args, "color");
      const color = ink === undefined ? undefined : `#${ink.replace(/^#/, "").toLowerCase()}`;
      if (color !== undefined && !/^#[0-9a-f]{6}$/.test(color)) throw new ArgsError("--color is a hex code like 000000");
      const steps = (doc: PlotDocument): PlotAction[] =>
        findShapes(doc, arg(args, 1, "the shape ids")).flatMap(({ sheet, ids }) => {
          const walls: PlotAction[] = ids.map((id) => {
            const shape = sheet.shapes.find((one) => one.id === id)!;
            const stroke = { color: color ?? shape.stroke.color };
            const size = thick !== undefined ? { thicknessIn: thick } : {};
            if (shape.geom.kind === "line" && !shape.geom.mid) return { type: "drawWall", sheetId: sheet.id, a: shape.geom.a, b: shape.geom.b, stroke, ...size };
            if (shape.geom.kind === "polyline" && !shape.wipeout && shape.geom.points.length >= 2) return { type: "drawWalls", sheetId: sheet.id, points: shape.geom.points, closed: shape.geom.closed, stroke, ...size };
            throw new ArgsError(`${id.slice(0, 8)} is a ${shape.geom.kind === "line" ? "curved Line" : shape.wipeout ? "Wipeout" : shape.geom.kind}. Only straight Lines and Polylines turn into Walls. Nothing changed.`);
          });
          return [...walls, { type: "deleteShapes", sheetId: sheet.id, shapeIds: ids }];
        });
      const before = flag(args, "dry-run") ? [] : read(ctx, args, (doc) => allSheets(doc).flatMap((sheet) => sheet.shapes.map((one) => one.id)));
      const result = write(ctx, args, steps, "Lines to Walls");
      if (flag(args, "dry-run")) return result;
      const was = new Set(before);
      return { ...result, walls: read(ctx, args, (doc) => allSheets(doc).flatMap((sheet) => sheet.shapes.filter((one) => !was.has(one.id) && one.geom.kind === "wall").map(shapeRow))) };
    },
  },
  {
    name: "shape style",
    usage: "plot shape style <job> <ids> [--fill none|solid|hatch:ANSI31] [--fill-color 1e6fd9] [--hatch-scale 0.5] [--hatch-angle 45] [--line-color 16324f] [--line-weight 0.02] [--line-dash solid|dash|dashdot|hidden|center|phantom|dotted]",
    summary:
      "Set shapes' Fill and outline, as the Style panel does: one undo step for every id (comma separated; a unique start of an id works). The Fill goes on shapes with an inside (walls, rectangles, circles, clouds, closed polygons); the outline on all. Hex codes may leave out the # (a shell reads # as a comment). Hatch scale 1 is the pattern's own size on paper (ANSI31 lines 1/8 in apart), from 0.05 to 20; the angle turns it.",
    run: (ctx, args) => {
      const fill = fillEdit(args);
      const stroke = strokeEdit(args);
      if (!fill && !stroke) throw new ArgsError("Say what to change: --fill, --fill-color, --hatch-scale, --hatch-angle, --line-color, --line-weight or --line-dash.");
      const style: ShapeStyleEdit = { ...(fill ? { fill } : {}), ...(stroke ? { stroke } : {}) };
      const steps = (doc: PlotDocument): PlotAction[] =>
        findShapes(doc, arg(args, 1, "the shape ids")).map(({ sheet, ids }) => ({ type: "setShapeStyle", sheetId: sheet.id, shapeIds: ids, style }));
      const result = write(ctx, args, steps, "Change Style");
      return { ...result, ...(flag(args, "dry-run") ? {} : { shapes: read(ctx, args, (doc) => findShapes(doc, arg(args, 1, "")).flatMap(({ sheet, ids }) => sheet.shapes.filter((s) => ids.includes(s.id)).map(shapeRow))) }) };
    },
  },
];

/**
 * --size in canvas points, or printed points on 11x17 with "pt" after it: --size 9 printed 4.1 pt and failed
 * the set's 4.5 pt check, because a drafter reads "size 9" as paper points (hub, Rutgers Prep gap 6).
 */
/** The reply when a bare --size was read as printed points. */
function readAsPrintedWords(size: number): string {
  return `Plot read --size ${size} as ${size} pt printed on 11x17: as canvas points it prints ${pt11Of(size).toFixed(1)} pt, under the ${MIN_TEXT_PT} pt the set check asks for. Say --size ${size}pt to mean printed points; canvas points start at 9.82 (4.5 pt), and 13.1 prints 6 pt, the same as --size 6pt.`;
}

export function textSizeArg(args: Args): number | undefined {
  return textSizeRead(args)?.canvas;
}

/**
 * --size as canvas points, and whether a bare number was read as printed points. A bare size that would print under
 * the set check's 4.5 pt on 11x17 can only fail the set: `--size 7` printed 3.2 pt and `job check` failed every label
 * (blind test set 2, job 06 bug 4). Such a number is a printed size, so it reads as `7pt`. The set is laid out and
 * checked on 11x17 (paper-tokens.ts), whatever paper it prints on.
 */
function textSizeRead(args: Args): { canvas: number; readAsPrinted?: number } | undefined {
  const value = flag(args, "size");
  if (value === undefined) return undefined;
  const printed = /^\s*(\d+(?:\.\d+)?)\s*pt\s*$/i.exec(String(value));
  if (printed) return { canvas: Math.round(canvasPt(Number(printed[1])) * 1000) / 1000 };
  const bare = num(args, "size")!;
  if (bare > 0 && pt11Of(bare) < MIN_TEXT_PT - 0.01) return { canvas: Math.round(canvasPt(bare) * 1000) / 1000, readAsPrinted: bare };
  return { canvas: bare };
}
