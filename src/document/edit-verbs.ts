import type { Device, Stencil } from "./device.ts";
import type { Point } from "./geom.ts";
import type { Layer } from "./layers.ts";
import type { PickItem } from "./select.ts";
import type { Sheet } from "./sheet.ts";
import { alignPicks, arrangeShapes, orderKindOn, pasteClip, type AlignTo, type ArrangeTo, type Clip, type KindOrder } from "./edit-arrange.ts";
import { isLayerLocked } from "./layers.ts";
import { breakShapeOn, divideShapeOn, type BreakMode } from "./edit-divide.ts";
import { gridPlacements } from "./edit-grid-array.ts";
import { pathArrayOn, type PathEnds, type PathRef } from "./edit-path-array.ts";
import { extendShapeOn } from "./edit-extend.ts";
import { lengthenShapeOn, type LengthenMode } from "./edit-lengthen.ts";
import { matchPropsOn, pasteFormatOn, type MarkFormat } from "./edit-matchprop.ts";
import { overkillOn, type OverkillOptions } from "./edit-overkill.ts";
import { stretchPicks } from "./edit-stretch.ts";
import { textCaseOn, textCountOn, type TextCase, type TextCountOptions } from "./text-tools.ts";
import { explodeShapesOn, joinShapesOn } from "./edit-path.ts";
import { picksOn, pickItemsOf, refuseLockedPicks, requirePicks, requireShape, type EditPicks } from "./edit-shared.ts";
import {
  arrayPlacements,
  copyPicks,
  polarPlacements,
  reflection,
  rotation,
  flippedScaling, scaling,
  transformPicks,
  translation,
  twoPointMatch,
  type EditResult,

} from "./edit-transform.ts";

/**
 * One document action carries every edit verb, so a verb is one undo step and
 * `model.ts` needs a single case. Each verb names what it works on; the
 * result says what to leave selected, which is Rayon's rule: the result of a
 * command stays picked.
 */
export type EditVerb =
  | { readonly verb: "move"; readonly items: readonly PickItem[]; readonly dxIn: number; readonly dyIn: number }
  | { readonly verb: "copy"; readonly items: readonly PickItem[]; readonly dxIn: number; readonly dyIn: number }
  /** AutoCAD's STRETCH: points inside `window` move; `whole` (picked one by one) moves whole (edit-stretch.ts). */
  | { readonly verb: "stretch"; readonly items: readonly PickItem[]; readonly window: readonly Point[] | null; readonly whole: readonly PickItem[]; readonly dxIn: number; readonly dyIn: number; readonly copy?: boolean }
  /** `turnDevices`: the rotate handle (Visio) turns each Device's symbol too; typed ROTATE (AutoCAD) leaves it. */
  | { readonly verb: "rotate"; readonly items: readonly PickItem[]; readonly deg: number; readonly center: Point; readonly copy?: boolean; readonly turnDevices?: boolean }
  /** `ratioY`: a free stretch, another factor down the page (Survey's pick box). */
  | { readonly verb: "scale"; readonly items: readonly PickItem[]; readonly ratio: number; readonly origin: Point; readonly copy?: boolean; readonly ratioY?: number; /** Mirrored through the origin, across or down: a pick box grip dragged through its held side. */ readonly flipX?: boolean; readonly flipY?: boolean }
  | { readonly verb: "mirror"; readonly items: readonly PickItem[]; readonly a: Point; readonly b: Point; readonly copy: boolean }
  /** `count` columns `dxIn`, `dyIn` apart; with `rows` above 1, a grid whose rows step `rowDxIn`, `rowDyIn` (edit-grid-array.ts). */
  | { readonly verb: "array"; readonly items: readonly PickItem[]; readonly dxIn: number; readonly dyIn: number; readonly count: number; readonly rows?: number; readonly rowDxIn?: number; readonly rowDyIn?: number }
  | { readonly verb: "polar"; readonly items: readonly PickItem[]; readonly center: Point; readonly count: number; readonly fillDeg: number; readonly turnItems: boolean }
  | { readonly verb: "align"; readonly items: readonly PickItem[]; readonly to: AlignTo }
  /** Line up: two points on the pick land on two points on the Sheet (a starter outline onto the photo). */
  | { readonly verb: "match"; readonly items: readonly PickItem[]; readonly from: readonly [Point, Point]; readonly to: readonly [Point, Point]; readonly scale?: boolean }
  | { readonly verb: "arrange"; readonly items: readonly PickItem[]; readonly to: ArrangeTo }
  /** TEXTTOFRONT or HATCHTOBACK on the whole Page; `items` is the pick, left as it was. */
  | { readonly verb: "drawOrder"; readonly items: readonly PickItem[]; readonly to: KindOrder }
  | { readonly verb: "extend"; readonly shapeId: string; readonly point: Point }
  /** AutoCAD's LENGTHEN at the end nearest `point` (edit-lengthen.ts). */
  | { readonly verb: "lengthen"; readonly shapeId: string; readonly point: Point; readonly mode: LengthenMode; readonly value: number }
  /** AutoCAD's MATCHPROP: `shapeId` takes the Layer, outline and Fill of `sourceId` (edit-matchprop.ts). */
  | { readonly verb: "matchProps"; readonly shapeId: string; readonly sourceId: string }
  /** Paste format: the picked marks take a copied line, Fill and arrowheads (edit-matchprop.ts). */
  | { readonly verb: "pasteFormat"; readonly items: readonly PickItem[]; readonly format: MarkFormat }
  | { readonly verb: "join"; readonly items: readonly PickItem[] }
  | { readonly verb: "explode"; readonly items: readonly PickItem[] }
  | { readonly verb: "overkill"; readonly items: readonly PickItem[]; readonly options: OverkillOptions }
  | { readonly verb: "break"; readonly shapeId: string; readonly point: Point; readonly mode: BreakMode; readonly second?: Point }
  | { readonly verb: "divide"; readonly shapeId: string; readonly count?: number; readonly distanceIn?: number }
  /** Path array: the picked Blocks down `path`, by count or spacing; `reverse` starts at its far end (edit-path-array.ts). */
  | { readonly verb: "pathArray"; readonly items: readonly PickItem[]; readonly path: PathRef; readonly count?: number; readonly spacingIn?: number; readonly ends?: PathEnds; readonly reverse?: boolean; readonly blockId?: string }
  | { readonly verb: "paste"; readonly clip: Clip; readonly dxIn: number; readonly dyIn: number; readonly duplicate?: true }
  /** AutoCAD's TCASE on the picked Text boxes and Callouts (text-tools.ts). */
  | { readonly verb: "textCase"; readonly items: readonly PickItem[]; readonly to: TextCase }
  /** AutoCAD's TCOUNT: the picked Text boxes and Callouts numbered in the order of `items` (text-tools.ts). */
  | { readonly verb: "textCount"; readonly items: readonly PickItem[]; readonly options: TextCountOptions };

export type EditVerbName = EditVerb["verb"];

export type EditOutcome = { readonly sheet: Sheet; readonly devices: readonly Device[]; readonly items: PickItem[] };

type Context = { sheet: Sheet; devices: readonly Device[]; stencil: Stencil; layers: readonly Layer[] };

const WORD: Readonly<Record<EditVerbName, string>> = {
  move: "move", copy: "copy", stretch: "stretch", rotate: "rotate", scale: "scale", mirror: "mirror", array: "array", polar: "array",
  align: "align", match: "line up", arrange: "arrange", drawOrder: "arrange", extend: "extend", lengthen: "lengthen", matchProps: "match properties", pasteFormat: "paste the format on", join: "join", explode: "explode", overkill: "clean up", break: "break", divide: "divide", paste: "paste", pathArray: "place along a path", textCase: "change the case of", textCount: "number",
};

function outcome(result: EditResult): EditOutcome {
  return {
    sheet: result.sheet,
    devices: result.devices,
    items: [
      ...result.picked.shapes.map((id) => ({ kind: "shape" as const, id })),
      ...result.picked.devices.map((id) => ({ kind: "device" as const, id })),
      ...(result.picked.pathways ?? []).map((id) => ({ kind: "pathway" as const, id })),
      ...(result.picked.markers ?? []).map((id) => ({ kind: "marker" as const, id })),
    ],
  };
}

function sheetOnly(ctx: Context, sheet: Sheet, made: readonly { id: string }[]): EditOutcome {
  return { sheet, devices: ctx.devices, items: made.map((shape) => ({ kind: "shape" as const, id: shape.id })) };
}

function withOriginals(picks: EditPicks, copies: EditResult): EditResult {
  return {
    ...copies,
    picked: {
      shapes: [...picks.shapes.map((s) => s.id), ...copies.picked.shapes],
      devices: [...picks.devices.map((d) => d.id), ...copies.picked.devices],
      pathways: [...(picks.pathways ?? []).map((p) => p.id), ...(copies.picked.pathways ?? [])],
    },
  };
}

export function applyEditVerb(ctx: Context, edit: EditVerb): EditOutcome {
  const verb = WORD[edit.verb];
  if ("shapeId" in edit) {
    const shape = requireShape(ctx.sheet, edit.shapeId);
    refuseLockedPicks(ctx.sheet, ctx.layers, { shapes: [shape], devices: [] }, verb);
    if (edit.verb === "extend") {
      return sheetOnly(ctx, extendShapeOn(ctx.sheet, edit), [shape]);
    }
    if (edit.verb === "lengthen") {
      return sheetOnly(ctx, lengthenShapeOn(ctx.sheet, edit), [shape]);
    }
    if (edit.verb === "matchProps") {
      return sheetOnly(ctx, matchPropsOn(ctx.sheet, edit), [shape]);
    }
    const done = edit.verb === "break" ? breakShapeOn(ctx.sheet, edit) : divideShapeOn(ctx.sheet, edit);
    return sheetOnly(ctx, done.sheet, done.made);
  }
  if (edit.verb === "paste") {
    refuseLockedPicks(ctx.sheet, ctx.layers, { shapes: [...edit.clip.shapes], devices: [...edit.clip.devices], pathways: [...(edit.clip.pathways ?? [])] }, verb);
    return outcome(pasteClip({ sheet: ctx.sheet, devices: ctx.devices, stencil: ctx.stencil, clip: edit.clip, dxIn: edit.dxIn, dyIn: edit.dyIn }));
  }
  if (edit.verb === "pathArray" && edit.blockId) {
    // A Block from the Template: new Devices at every spot, nothing picked to move.
    return outcome(pathArrayOn({ sheet: ctx.sheet, devices: ctx.devices, stencil: ctx.stencil, path: edit.path, options: edit, blockId: edit.blockId }));
  }
  if (edit.verb === "drawOrder") {
    const sheet = orderKindOn(ctx.sheet, edit.to, (layerId) => isLayerLocked(ctx.sheet.layerStates, layerId));
    return { sheet, devices: ctx.devices, items: [...edit.items] };
  }
  if (edit.verb === "pasteFormat") {
    const picks = picksOn(ctx.sheet, ctx.devices, edit.items);
    refuseLockedPicks(ctx.sheet, ctx.layers, { shapes: picks.shapes, devices: [] }, verb);
    return { sheet: pasteFormatOn(ctx.sheet, picks.shapes.map((shape) => shape.id), edit.format), devices: ctx.devices, items: [...edit.items] };
  }
  if (edit.verb === "textCase" || edit.verb === "textCount") {
    const ids = edit.items.filter((item) => item.kind === "shape").map((item) => item.id);
    const shapes = picksOn(ctx.sheet, ctx.devices, edit.items).shapes;
    refuseLockedPicks(ctx.sheet, ctx.layers, { shapes, devices: [] }, verb);
    const sheet = edit.verb === "textCase" ? textCaseOn(ctx.sheet, ids, edit.to) : textCountOn(ctx.sheet, ids, edit.options);
    return { sheet, devices: ctx.devices, items: [...edit.items] };
  }
  const picks = picksOn(ctx.sheet, ctx.devices, edit.items);
  requirePicks(picks, verb);
  refuseLockedPicks(ctx.sheet, ctx.layers, picks, verb);
  const base = { sheet: ctx.sheet, devices: ctx.devices, picks };
  const copies = (placements: ReturnType<typeof arrayPlacements>) => copyPicks({ ...base, stencil: ctx.stencil, placements });
  switch (edit.verb) {
    case "move":
      return outcome(transformPicks({ ...base, placement: translation(edit.dxIn, edit.dyIn) }));
    case "copy":
      return outcome(copies([translation(edit.dxIn, edit.dyIn)]));
    case "stretch":
      return outcome(stretchPicks({ ...base, whole: edit.whole, window: edit.window, dxIn: edit.dxIn, dyIn: edit.dyIn, ...(edit.copy ? { stencil: ctx.stencil } : {}) }));
    case "rotate":
      return outcome(edit.copy ? copies([rotation(edit.deg, edit.center)]) : transformPicks({ ...base, stencil: ctx.stencil, placement: rotation(edit.deg, edit.center, edit.turnDevices === true) }));
    case "scale":
      return outcome(edit.copy ? copies([flippedScaling(edit)]) : transformPicks({ ...base, placement: flippedScaling(edit) }));
    case "mirror":
      return outcome(edit.copy ? copies([reflection(edit.a, edit.b)]) : transformPicks({ ...base, placement: reflection(edit.a, edit.b) }));
    case "array":
      return outcome(withOriginals(picks, copies((edit.rows ?? 1) > 1
        ? gridPlacements({ dxIn: edit.dxIn, dyIn: edit.dyIn }, edit.count, { dxIn: edit.rowDxIn ?? 0, dyIn: edit.rowDyIn ?? 0 }, edit.rows!)
        : arrayPlacements(edit.dxIn, edit.dyIn, edit.count))));
    case "polar":
      return outcome(withOriginals(picks, copies(polarPlacements(edit.center, edit.count, edit.fillDeg, edit.turnItems))));
    case "pathArray":
      return outcome(pathArrayOn({ ...base, stencil: ctx.stencil, path: edit.path, options: edit }));
    case "align":
      return outcome(alignPicks(ctx.sheet, ctx.devices, picks, edit.to));
    case "match":
      return outcome(transformPicks({ ...base, placement: twoPointMatch(edit.from, edit.to, edit.scale !== false) }));
    case "arrange":
      return { sheet: arrangeShapes(ctx.sheet, picks.shapes.map((s) => s.id), edit.to), devices: ctx.devices, items: pickItemsOf(picks.shapes, picks.devices) };
    case "join": {
      const done = joinShapesOn(ctx.sheet, picks.shapes.map((s) => s.id));
      return sheetOnly(ctx, done.sheet, [done.made]);
    }
    case "explode": {
      const done = explodeShapesOn(ctx.sheet, picks.shapes.map((s) => s.id));
      return sheetOnly(ctx, done.sheet, done.made);
    }
    case "overkill": {
      const done = overkillOn(ctx.sheet, picks.shapes.map((s) => s.id), edit.options);
      if (done.deleted === 0 && done.combined === 0) throw new Error("No duplicates or overlaps found");
      return { sheet: done.sheet, devices: ctx.devices, items: [...done.kept.map((id) => ({ kind: "shape" as const, id })), ...picks.devices.map((d) => ({ kind: "device" as const, id: d.id }))] };
    }
  }
}
