import { GEAR, type Equipment } from "./catalog.ts";
import type { ClosetGear, GearItem } from "./gear.ts";

/**
 * What fits in an outdoor enclosure's NEMA box (blind test 5 job 01, Red Bank Marine Park, Plot bug 1: a 1500 VA UPS,
 * two NetWay5BTQ boards and a POE360 went in one Altronix WP3, 13.3 x 11.3 x 5.6 in, and nothing checked it).
 *
 * The makers' sizes:
 * - Altronix WP3 (DS_WP3, altronix.com/products/WP3, read 2026-11-25): 13.3 H x 11.3 W x 5.59 D in, a metal backplane
 *   for power supplies and sub-assemblies, two 12 V/7 Ah batteries. Its position chart holds one power supply/charger
 *   (POE models among them) and one sub-assembly spot, where the NetWay5BT(Q) is listed. The drawing's backplane reads
 *   10.25 x 8.25 in. EDC draws one NETWAY5BT in each field WP3 (Carteret Chrome Park, INT p.1: "(1) NETWAY5BT, (1) WP3 Encl").
 * - Altronix WP5 (DS_WP5, altronix.com/products/WP5, read 2026-11-25): 19.31 H x 17.32 W x 9.58 D in, the same
 *   backplane and board list, up to four 12 V/12 Ah batteries. Its drawing's backplane reads 16.75 x 14.875 in.
 * - Boards: NetWay5BTQ 5.625 x 4 x 0.75 in (DS_NetWay5BTQ); POE360 7.75 x 4.5 x 1.375 in (DS_POE360).
 * - A 1500 VA tower UPS is 8.62 H x 6.73 W x 17.28 D in and rated for indoors, 0 to 40 °C (APC SMT1500C data sheet): it
 *   is deeper than either box is tall, and Altronix lists only its boards and 12 V batteries for these boxes, so the UPS
 *   stands indoors and feeds the box (enclosure-power.ts enclosureUps).
 *
 * Boards are laid on the backplane in rows with half an inch round each for standoffs and wire, which gives the WP3 one
 * supply and one NetWay board, as Altronix's chart and Carteret's field box show.
 */

type Size = { readonly h: number; readonly w: number };

/** Each board Plot puts in a NEMA box, by part number, and its maker's footprint in inches. */
const BOARDS: Readonly<Record<string, Size & { readonly d: number }>> = {
  NETWAY5BTQ: { h: 5.625, w: 4, d: 0.75 },
  NETWAY5BT: { h: 5.625, w: 4, d: 0.75 },
  POE360: { h: 7.75, w: 4.5, d: 1.375 },
};

/**
 * Other parts an outdoor enclosure buys that the catalog gives no size (Red Bank Marine Park, blind test 5 round 5, bug 2:
 * gear list printed 0 x 0 x 0 for them). DITEK DTK-MRJPOE: 3.0 L x 1.7 W x 1.2 H in, 4 oz (DITEK's DTK-MRJPOE spec
 * sheet); it lies flat on the plate, so its length is its height on the wall and its own height its depth.
 */
const OTHER_SIZES: Readonly<Record<string, Size & { readonly d: number }>> = {
  "DTK-MRJPOE": { h: 3, w: 1.7, d: 1.2 },
  "DITEK-DTK-MRJPOE": { h: 3, w: 1.7, d: 1.2 },
};

/**
 * A part number EDC's calculators write for a catalog part: LENSUPS1500a is the camera calculators' name for the shelf
 * UPS the catalog holds as LENSUPS1500 (shelf-ups.ts CAMERA_SHELF_UPS_PART), so it takes that UPS's size.
 */
const SAME_PART: Readonly<Record<string, string>> = { LENSUPS1500A: "LENSUPS1500" };

/** The NEMA boxes Plot picks from, smallest first, with the backplane each one's drawing gives. */
const BOXES: readonly { readonly id: string; readonly plate: Size }[] = [
  { id: "WP3", plate: { h: 10.25, w: 8.25 } },
  { id: "WP5", plate: { h: 16.75, w: 14.875 } },
];

/** Room round each board, inches. */
const GAP = 0.5;

const bare = (part: string): string => part.trim().toUpperCase().replace(/^ALT-/, "");

/** A board's footprint, or null when Plot has no size for it (an owner's box, a typed part). */
export function boardSize(partNumber: string): Size | null {
  return BOARDS[bare(partNumber)] ?? null;
}

/**
 * The maker's size of a box Plot puts in or as an outdoor enclosure, inches: a board's, else the catalog's (the WP3 and
 * WP5). These boxes are drawn inside the enclosure detail, so their wall size is 0; gear list prints this one instead
 * (blind test 5 job 01, Red Bank Marine Park, round 3 bug 2: the WP5 and its boards listed 0 x 0 x 0).
 */
export function makerSize(partNumber: string): { readonly h: number; readonly w: number; readonly d: number } | null {
  const key = bare(partNumber);
  if (!key) return null;
  const board = BOARDS[key] ?? OTHER_SIZES[key];
  if (board) return board;
  const part = SAME_PART[key] ?? key;
  const eq = Object.values(GEAR).find((one) => one && bare(one.partNumber) === part && one.size.h > 0);
  return eq ? eq.size : null;
}

/** The NEMA box a part number names, with its backplane, or null. */
function boxOf(partNumber: string): (typeof BOXES)[number] | null {
  return BOXES.find((one) => one.id === bare(partNumber)) ?? null;
}

/** Rows across the plate, tallest boards first; each board stands as `turn` says. */
function shelves(boards: readonly Size[], plate: Size, turn: readonly boolean[]): boolean {
  const laid = boards.map((b, i) => (turn[i] ? { h: b.w + GAP, w: b.h + GAP } : { h: b.h + GAP, w: b.w + GAP })).sort((a, b) => b.h - a.h);
  const width = plate.w + GAP;
  let height = plate.h + GAP;
  let rowW = Infinity;
  for (const b of laid) {
    if (b.w > width) return false;
    if (rowW + b.w <= width) {
      rowW += b.w;
      continue;
    }
    height -= b.h;
    if (height < -1e-9) return false;
    rowW = b.w;
  }
  return true;
}

/** True when the boards lie on the plate side by side, turned any way. */
export function boardsFit(boards: readonly Size[], plate: Size): boolean {
  if (boards.length === 0) return true;
  const n = boards.length;
  // Every way to turn up to ten boards; past that, all one way or all the other.
  const ways = n <= 10 ? Array.from({ length: 2 ** n }, (_, k) => boards.map((_, i) => ((k >> i) & 1) === 1)) : [boards.map(() => false), boards.map(() => true)];
  const plates = [plate, { h: plate.w, w: plate.h }];
  return plates.some((one) => ways.some((turn) => shelves(boards, one, turn)));
}

/** The smallest NEMA box whose backplane holds these boards; the largest when none does (the fit check then says so). */
export function nemaBoxFor(partNumbers: readonly string[]): Equipment {
  const sizes = partNumbers.map(boardSize).filter((one): one is Size => one !== null);
  const box = BOXES.find((one) => boardsFit(sizes, one.plate)) ?? BOXES[BOXES.length - 1]!;
  return GEAR[box.id]!;
}

export type EnclosureOverfull = {
  readonly closet: string;
  readonly tag: string;
  /** The box as printed, like "Altronix WP3". */
  readonly box: string;
  readonly boards: readonly string[];
  /** The catalog id of a box that holds them, or null when none does. */
  readonly bigger: string | null;
};

const inBox = (g: GearItem): boolean => !g.atPole && boardSize(g.partNumber) !== null;

/** An outdoor enclosure whose boards do not fit its NEMA box, or null. A box Plot has no size for is not checked. */
export function enclosureOverfull(gear: ClosetGear): EnclosureOverfull | null {
  if (gear.closet.enclosure !== "outdoor") return null;
  const frame = gear.wall.find((g) => g.kind === "outdoorEnclosure");
  const box = frame ? boxOf(frame.partNumber) : null;
  if (!frame || !box) return null;
  const boards = gear.wall.filter(inBox);
  const sizes = boards.map((g) => boardSize(g.partNumber)!);
  if (boardsFit(sizes, box.plate)) return null;
  const bigger = BOXES.slice(BOXES.indexOf(box) + 1).find((one) => boardsFit(sizes, one.plate));
  return { closet: gear.closet.name, tag: frame.tag, box: `${frame.maker} ${box.id}`.trim(), boards: boards.map((g) => g.tag), bigger: bigger?.id ?? null };
}

/** The job check line for an overfull box. */
export function enclosureOverfullText(item: EnclosureOverfull): string {
  const what = `${item.boards.length} boards (${item.boards.join(", ")})`;
  // The command names the closet as gear set finds it: its name without the room.
  const closet = item.closet.split(" (")[0];
  if (item.bigger) return `${item.closet}: ${what} don't fit one ${item.box}. Use an Altronix ${item.bigger}: plot gear set <job> "${closet}" "${item.tag}" --model ${item.bigger}.`;
  return `${item.closet}: ${what} don't fit one ${item.box}, the largest NEMA box Plot knows. Split the cameras between two outdoor enclosures: plot closet add <job> --kind outdoor, then plot device set <job> <tags> --closet <new enclosure>.`;
}
