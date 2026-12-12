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
  // An input or relay module (AMAG AC24/4, OC4/8; iSTAR I/8, R/8) is an IM, as Schneider names them.
  if (board.product.module || board.product.box || /AC24|OC4/.test(model)) return `IM${same((b) => Boolean(b.product.module) || Boolean(b.product.box) || /AC24|OC4/.test(b.product.model))}-${sfx}`;
  if (/LP\d|DBC|DBU|X3300/.test(model)) return `SC${same((b) => /LP\d|DBC|DBU|X3300/.test(b.product.model))}-${sfx}`;
  return `RM${same((b) => !b.product.module && !/LP\d|DBC|DBU|X3300|AC24|OC4/.test(b.product.model))}-${sfx}`;
}

/** A Verkada controller is its own sealed box: ACP-1-01, or ACP-1-01-A and -B when one panel needs two. */
export function verkadaBoxTag(build: PanelBuild, board: PlacedBoard): string {
  const boxes = build.boards.filter((b) => !b.product.module);
  return boxes.length > 1 ? `${build.panel.tag}-${board.position}` : build.panel.tag;
}

/** The distribution board's name on a supply: LPS1-1-01-PDB1, and PDB2 for a supply's second board. */
export function distributionName(supplyTag: string, board = 1): string {
  return `${supplyTag}-PDB${board}`;
}

interface OutputSupply {
  readonly tag: string;
  readonly product: { readonly outputs: number; readonly outputWord: string; readonly distribution?: { readonly boards?: number } };
}

/**
 * Where a supply's output n lands. A supply with two distribution boards counts its outputs across both, and each board
 * prints its own 1 to 8: an FPO250 with two M8 boards (M8 manual p. 2: 8 outputs) puts its ninth lock on PDB2 Output 1,
 * as Schneider's Galaxy H pages and J04 land them (LPS1a-P51-F09-PDB1 and -PDB2, both M8).
 */
export function outputPlace(supply: OutputSupply, output: number): { readonly on: string; readonly output: number; readonly board: number } {
  const d = supply.product.distribution;
  if (!d) return { on: supply.tag, output, board: 1 };
  const boards = Math.max(1, d.boards ?? 1);
  const each = Math.ceil(supply.product.outputs / boards);
  const board = Math.min(boards, Math.floor((output - 1) / each) + 1);
  return { on: distributionName(supply.tag, board), output: output - (board - 1) * each, board };
}

/**
 * How many of a supply's distribution boards its locks use: an FPO250 hangs its second M8 (PDB2) only once a lock lands
 * past output 8 (KAL-612 fixes 123, Galaxy round 3: the drawings landed locks 9 to 16 on PDB2 while the BOM bought one
 * FPO250-M8, which carries one M8). A supply with one board, or no locks, uses one.
 */
export function boardsInUse(supply: OutputSupply, outputs: readonly number[]): number {
  const most = Math.max(1, supply.product.distribution?.boards ?? 1);
  if (most === 1) return 1;
  return Math.max(1, ...outputs.map((output) => outputPlace(supply, output).board));
}

interface LockedOutputs {
  readonly landings: readonly { readonly lockOutput: { readonly supply: { readonly tag: string }; readonly output: number } | null }[];
  readonly intercomLocks?: readonly { readonly supply: { readonly tag: string }; readonly output: number }[];
}

/** The distribution boards a panel's locks use on one of its supplies (boardsInUse). */
export function supplyBoardsInUse(build: LockedOutputs, supply: OutputSupply): number {
  const outputs = [
    ...build.landings.flatMap((l) => (l.lockOutput && l.lockOutput.supply.tag === supply.tag ? [l.lockOutput.output] : [])),
    ...(build.intercomLocks ?? []).flatMap((item) => (item.supply.tag === supply.tag ? [item.output] : [])),
  ];
  return boardsInUse(supply, outputs);
}

/** "LPS1-1-01-PDB1 Output 3": the output words a lock's landing prints. */
export function outputWords(supply: OutputSupply, output: number): string {
  const at = outputPlace(supply, output);
  return `${at.on} ${supply.product.outputWord} ${at.output}`;
}
