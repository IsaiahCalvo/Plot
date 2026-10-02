import { tagSuffix, type PanelBuild, type PlacedBoard } from "./build.ts";

/**
 * Board names as Schneider writes them (Columbia SEC-J01 naming rule
 * `XX#-YY-ZZ`): SC for the system controller, RM for a reader module, IM for
 * an input/output module, then the panel's floor and number. A Verkada
 * controller is its own system controller: SC1, SC2 when one panel has two.
 */
export function boardName(build: PanelBuild, board: PlacedBoard): string {
  const sfx = tagSuffix(build.panel.tag);
  const same = (pick: (b: PlacedBoard) => boolean) => build.boards.filter(pick).indexOf(board) + 1;
  const model = board.product.model;
  if (build.family === "verkada") return `SC${same(() => true)}-${sfx}`;
  if (board.product.module || /AC24|OC4/.test(model)) return `IM${same((b) => Boolean(b.product.module) || /AC24|OC4/.test(b.product.model))}-${sfx}`;
  if (/LP\d|DBC|DBU|X3300/.test(model)) return `SC${same((b) => /LP\d|DBC|DBU|X3300/.test(b.product.model))}-${sfx}`;
  return `RM${same((b) => !b.product.module && !/LP\d|DBC|DBU|X3300|AC24|OC4/.test(b.product.model))}-${sfx}`;
}

/** A Verkada controller is its own sealed box: ACP-1-01, or ACP-1-01-A and -B when one panel needs two. */
export function verkadaBoxTag(build: PanelBuild, board: PlacedBoard): string {
  const boxes = build.boards.filter((b) => !b.product.module);
  return boxes.length > 1 ? `${build.panel.tag}-${board.position}` : build.panel.tag;
}

/** The distribution board's name on a supply: LPS1-1-01-PDB1. */
export function distributionName(supplyTag: string): string {
  return `${supplyTag}-PDB1`;
}
