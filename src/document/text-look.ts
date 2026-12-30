import { calloutFollowing } from "./callout-bend.ts";
import { boldWidthIn, fitTextGeom, regularWidthIn, shapeLineIn, shapeTextHeightIn, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PAD_Y_IN, textHugsWords } from "./print-text.ts";
import { isTextRow, isTextSide, type CalloutGeom, type Shape, type TextFamily, type TextGeom, type TextRow, type TextSide } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { requireHex } from "./fill-style.ts";
import { parseWordMarks, withWordMarks, type WordMarksEdit } from "./word-marks.ts";
import { linesTopIn, textCentered, textRegular, textRowOf, textSizeOf } from "./text-size.ts";

/**
 * A Text box's weight, turn, typeface and lean (hub, 2026-11-10: retyping the room names three scans lost,
 * Avon's lean 5 degrees and some run up the Sheet, and the Text tool could set none of these).
 *
 * A box takes italic, underline, strikethrough and a color of its own as it is (word-marks.ts).
 * A box of wrapped words stays level, as it always has. One line can turn, as AutoCAD's single-line TEXT
 * turns about its insertion point: it becomes the same one-line Text that Detach lifts off a page (`face`),
 * which the desk, the pick and the PDF already turn about the first letter's baseline. Its colour is the
 * outline's, its weight and size are kept, and it has no box behind it.
 */
export type TextLook = {
  readonly weight?: "bold" | "regular";
  /** Which side of the box the words keep to. One turned line has no box, so it takes none. */
  readonly align?: TextSide;
  /** Where they sit up and down in it. */
  readonly valign?: TextRow;
  /** Degrees clockwise. 0 sets a turned line level again. */
  readonly rotDeg?: number;
  /** null: the app's own print face. */
  readonly family?: TextFamily | null;
} & WordMarksEdit;

export const TEXT_LOOK_FAMILIES: readonly TextFamily[] = ["arial", "calibri", "verdana"];

/** -180 < deg <= 180, to a hundredth. */
export function textTurnOf(deg: number): number {
  if (!Number.isFinite(deg)) throw new Error("Type the turn in degrees, like 90");
  const turn = ((((Math.round(deg * 100) / 100) % 360) + 540) % 360) - 180;
  return turn === -180 ? 180 : turn;
}

function cleanLook(look: TextLook): TextLook {
  if (look.weight !== undefined && look.weight !== "bold" && look.weight !== "regular") throw new Error("Text is bold or regular");
  if (look.align !== undefined && !isTextSide(look.align)) throw new Error("Text goes left, center or right");
  if (look.valign !== undefined && !isTextRow(look.valign)) throw new Error("Text goes top, middle or bottom");
  if (look.family !== undefined && look.family !== null && !TEXT_LOOK_FAMILIES.includes(look.family)) throw new Error(`Pick a typeface: ${TEXT_LOOK_FAMILIES.join(", ")}`);
  if (look.ink) requireHex(look.ink, "text color");
  return { ...look, ...(look.rotDeg !== undefined ? { rotDeg: textTurnOf(look.rotDeg) } : {}) };
}

function oneLine(geom: TextGeom, look: TextLook): TextGeom {
  if (/[\r\n]/.test(geom.text.trim())) throw new Error("One line of Text can turn or take a typeface. Give each line its own box.");
  const text = geom.text.trim();
  const sizePt = textSizeOf(geom);
  const regular = look.weight ? look.weight === "regular" : textRegular(geom);
  const wordsIn = (regular ? regularWidthIn : boldWidthIn)(text, sizePt);
  const widthIn = wordsIn + SHAPE_TEXT_PAD_X_IN * 2;
  const heightIn = shapeLineIn(sizePt) + SHAPE_TEXT_PAD_Y_IN * 2;
  // The words stay where they were: a centered box's words start in from its left, and middle ones down from its top.
  const origin = {
    xIn: geom.origin.xIn + (textCentered(geom) ? Math.max(0, (geom.widthIn - widthIn) / 2) : 0),
    yIn: geom.origin.yIn + linesTopIn(textRowOf(geom), geom.heightIn, shapeLineIn(sizePt)) - SHAPE_TEXT_PAD_Y_IN,
  };
  return { kind: "text", origin, widthIn: widthIn + 0.01, heightIn, text, sizePt, background: "none", face: regular ? "regular" : "bold", ...parseWordMarks(geom) };
}

function lookOn<G extends TextGeom | CalloutGeom>(geom: G, look: TextLook): G {
  if (geom.kind === "callout" || (geom.kind === "text" && !geom.face && !(look.rotDeg || look.family))) {
    if (geom.kind === "text" && geom.face) return geom;
    const { weight: was, align: side, valign: row, italic: _i, underline: _u, strike: _s, ink: _k, ...rest } = geom;
    const weight = look.weight === undefined ? was : look.weight === "regular" ? ("regular" as const) : undefined;
    const align = look.align ?? side;
    const valign = look.valign ?? row;
    // A snug box stays snug when bold or regular breaks its lines elsewhere.
    const snug = weight !== was && textHugsWords(geom) ? { heightIn: shapeTextHeightIn(geom.text, geom.widthIn, geom.sizePt, weight === "regular") } : {};
    const next = fitTextGeom({ ...rest, ...snug, ...(weight ? { weight } : {}), ...(align ? { align } : {}), ...(valign ? { valign } : {}), ...withWordMarks(geom, look) }) as G;
    // From the box as it was, so one that closes up and grows again in the same step is still followed.
    return geom.kind === "callout" && geom.knee ? (calloutFollowing(geom, { ...(next as CalloutGeom), knee: geom.knee, ...(geom.more ? { more: geom.more } : {}) }) as G) : next;
  }
  const text = geom as TextGeom;
  const line = text.face ? text : oneLine(text, look);
  const { rotDeg: wasTurn, family: wasFamily, italic: _i, underline: _u, strike: _s, ink: _k, ...rest } = line;
  const face = look.weight ? (look.weight === "regular" ? ("regular" as const) : ("bold" as const)) : line.face;
  const rotDeg = look.rotDeg !== undefined ? look.rotDeg : wasTurn;
  const family = look.family !== undefined ? look.family : wasFamily;
  return { ...rest, ...(face ? { face } : {}), ...(rotDeg ? { rotDeg } : {}), ...(family ? { family } : {}), ...withWordMarks(line, look) } as unknown as G;
}

/** One Text geometry with the look set; a Callout takes no turn and no typeface. */
export function textGeomWithLook<G extends TextGeom | CalloutGeom>(geom: G, look: TextLook): G {
  return lookOn(geom, cleanLook(look));
}

/** Sets the look on each picked Text box and Callout; other Shapes are left alone. */
export function withTextLook(sheet: Sheet, shapeIds: readonly string[], look: TextLook): Sheet {
  const clean = cleanLook(look);
  const ids = new Set(shapeIds);
  let changed = false;
  const shapes = sheet.shapes.map((shape): Shape => {
    const geom = shape.geom;
    if (!ids.has(shape.id) || (geom.kind !== "text" && geom.kind !== "callout")) return shape;
    const next = lookOn(geom, clean);
    // The same look again is no change: Enter then the field's own change sent the turn twice, and Undo took two presses.
    if (next === geom || JSON.stringify(next) === JSON.stringify(geom)) return shape;
    changed = true;
    return { ...shape, geom: next };
  });
  return changed ? { ...sheet, shapes } : sheet;
}
