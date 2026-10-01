import type { Point } from "../document/geom.ts";
import type { PlotAction } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { paperSizeOf } from "../document/symbol-actions.ts";
import { OPENING_WORD, type OpeningKind } from "../document/walls.ts";
import type { LibrarySymbol } from "../library/catalog.ts";
import { nearestWall, placeOn } from "./wall-tools.ts";

/**
 * Critique N9: one door, not two. A Libraries door or window dropped on a Wall
 * becomes an Opening of the matching kind: it cuts the Wall, swings, prints to
 * scale and moves with the Wall, exactly as if the Opening tool had placed it.
 * Off a Wall it stays a loose symbol, which is what a door on a bare Underlay
 * wants. The symbols the Opening model has no kind for (revolving, overhead,
 * folding, a cased opening) stay symbols even on a Wall, and the toast says so
 * and names the Opening tool.
 *
 * Why this and not "always steer to the Opening tool": the Opening is already
 * the model's door. Making the library card a second way to make that same
 * thing keeps one kind of door in the file, and the card he reached for still
 * works.
 */

type OpeningFact = { readonly kind: OpeningKind; readonly hinge?: "start" | "end" };

const BY_SYMBOL: Readonly<Record<string, OpeningFact | null>> = {
  "drawio-floorplan/door-left": { kind: "door", hinge: "start" },
  "drawio-floorplan/door-right": { kind: "door", hinge: "end" },
  "drawio-floorplan/door-double-action": { kind: "door", hinge: "start" },
  "drawio-floorplan/door-double": { kind: "double" },
  "drawio-floorplan/door-uneven-pair": { kind: "double" },
  "drawio-floorplan/door-opposing": { kind: "double" },
  "drawio-floorplan/door-pocket": { kind: "sliding" },
  "drawio-floorplan/door-double-pocket": { kind: "sliding" },
  "drawio-floorplan/door-by-pass": { kind: "sliding" },
  "drawio-floorplan/door-sliding-glass": { kind: "sliding" },
  "drawio-floorplan/door-revolving": null,
  "drawio-floorplan/door-bi-fold": null,
  "drawio-floorplan/door-overhead": null,
  "drawio-floorplan/door-accordion": null,
  "drawio-floorplan/opening": null,
};

/** The Opening a library symbol turns into on a Wall; null when it has none. */
export function openingFactFor(symbol: Pick<LibrarySymbol, "id" | "category">): OpeningFact | null {
  if (symbol.id in BY_SYMBOL) {
    return BY_SYMBOL[symbol.id] ?? null;
  }
  return symbol.category === "Windows" ? { kind: "window" } : null;
}

/** Doors and Windows: the cards whose drop can land in a Wall. */
export function isWallSymbol(symbol: Pick<LibrarySymbol, "category">): boolean {
  return symbol.category === "Doors" || symbol.category === "Windows";
}

export type WallDrop =
  | { readonly type: "opening"; readonly action: PlotAction; readonly wallId: string; readonly id: string; readonly done: string }
  | { readonly type: "no-kind"; readonly note: string }
  | null;

/**
 * What a drop at `at` (viewport inches) should do. Null means no Wall under it,
 * or not a door or window: place the symbol as before.
 */
export function wallDropFor(input: { symbol: LibrarySymbol; sheet: Sheet; at: Point; zoom: number }): WallDrop {
  if (!isWallSymbol(input.symbol)) {
    return null;
  }
  const hit = nearestWall(input.sheet, input.at, input.zoom);
  if (!hit) {
    return null;
  }
  const fact = openingFactFor(input.symbol);
  if (!fact) {
    return {
      type: "no-kind",
      note: `${input.symbol.name} has no Opening kind, so it went down as a symbol over the Wall. Use the Opening tool (H) to cut the Wall`,
    };
  }
  const width = paperSizeOf(input.symbol, input.sheet).widthIn;
  const ghost = placeOn(hit, fact.kind, width);
  const id = crypto.randomUUID();
  const hinge = fact.hinge ?? ghost.hinge;
  const { kind, offsetIn, widthIn, side } = ghost;
  return {
    type: "opening",
    wallId: hit.wall.id,
    id,
    action: { type: "editWalls", sheetId: input.sheet.id, edit: { op: "addOpening", shapeId: hit.wall.id, id, kind, offsetIn, widthIn, side, hinge } },
    done: `Placed a ${OPENING_WORD[kind]} in the Wall`,
  };
}
