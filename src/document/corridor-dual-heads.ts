import type { CorridorCount, CountedCamera } from "./corridor-cameras.ts";
import type { ConePoint } from "./view-cone-geometry.ts";

/**
 * Where a dual head hangs in a corridor, and when one takes the place of domes (KAL-612 set 7 fixes 125).
 *
 * The engineer's school designs hang a dual head down the middle of a corridor and a multisensor where it meets another,
 * and seldom a dome: of the cameras on the corridors Plot measures, job 04 (St. Joseph High School, T106A to T107E) hangs
 * 16 dual heads (CM3) and 2 domes (CM1), job 03 (T101 to T105B) 18 dual heads and 6 domes. A corridor of 107 to 158 ft
 * with a crossing camera at its end carries one dual head about the middle (T106A: 94 of 107 ft, 76 of 158, 74 of 110;
 * T107B: 72 of 129 ft, twice; T107E: 81 of 161); one of 145 to 161 ft with no camera at its ends carries two (T105A).
 * Two domes looking down one corridor give it what one dual head gives, at one camera more, so on a job whose cameras
 * include an indoor dual head Plot names the dual head first and offers it in place of the domes.
 */

/** A spot for a dual head and the aim that sends its two heads down the corridor, degrees clockwise from up. */
export type DualSpot = { readonly at: ConePoint; readonly aimDeg: number };

/** Dual heads that take the place of a corridor's domes and still give it the heads it takes. */
export type DualSwap = { readonly for: readonly string[]; readonly takes: number; readonly spots: readonly DualSpot[] };

const dist = (a: ConePoint, b: ConePoint) => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);
const round2 = (v: number) => Math.round(v * 100) / 100;

/** Compass degrees along the line at point k, folded to 0 to 179 (a dual head looks both ways). */
function alongDeg(line: readonly ConePoint[], k: number): number {
  const [a, b] = [line[Math.max(0, k - 3)]!, line[Math.min(line.length - 1, k + 3)]!];
  const deg = (Math.atan2(b.xIn - a.xIn, -(b.yIn - a.yIn)) * 180) / Math.PI;
  return Math.round((((deg % 180) + 180) % 180));
}

/**
 * Spots for `count` dual heads on a corridor's line. The cameras kept cut the line into pieces (its ends close the first
 * and last); each dual head in turn goes to the piece that leaves the most corridor to each head, and the heads of one
 * piece hang evenly in it. One dual head alone hangs in the middle, as the bid's do, and one beside a crossing camera at
 * one end hangs in the middle of the rest.
 */
export function dualSpots(line: readonly ConePoint[], keep: readonly ConePoint[], count: number): DualSpot[] {
  if (line.length === 0 || count <= 0) return [];
  const along: number[] = [0];
  line.slice(1).forEach((p, k) => along.push(along[k]! + dist(p, line[k]!)));
  const total = along[along.length - 1]!;
  // Where each kept camera stands along the line: at the line point nearest it.
  const cuts = keep.map((r) => along[line.reduce((best, p, k) => (dist(p, r) < dist(line[best]!, r) ? k : best), 0)]!);
  const marks = [0, ...cuts, total].sort((a, b) => a - b);
  const pieces = marks.slice(1).map((end, k) => ({ from: marks[k]!, to: end, heads: 0 }));
  for (let n = 0; n < count; n += 1) {
    const piece = pieces.reduce((best, one) => ((one.to - one.from) / (one.heads + 1) > (best.to - best.from) / (best.heads + 1) ? one : best));
    piece.heads += 1;
  }
  return pieces.flatMap((piece) =>
    Array.from({ length: piece.heads }, (_, k) => {
      const want = piece.from + ((k + 0.5) * (piece.to - piece.from)) / piece.heads;
      const at = along.reduce((best, a, i) => (Math.abs(a - want) < Math.abs(along[best]! - want) ? i : best), 0);
      return { at: { xIn: round2(line[at]!.xIn), yIn: round2(line[at]!.yIn) }, aimDeg: alongDeg(line, at) };
    }),
  );
}

/**
 * The dual heads that can take the place of the single-head domes hung in a corridor: as few as give it what it takes
 * with the other cameras' heads, offered only when that is fewer cameras than the domes and the corridor takes two heads
 * or more (50 ft or longer). Null otherwise.
 */
export function dualSwap(count: CorridorCount, takes: number, isDome: (camera: CountedCamera) => boolean): DualSwap | null {
  // A corridor that takes one head has no pair of domes looking down it: a second dome there watches a stair or a door.
  if (!count.size || count.stub || !count.line || takes < 2) return null;
  const domes = count.cameras.filter((one) => one.hung && one.heads === 1 && isDome(one));
  if (domes.length < 2) return null;
  const others = count.heads - domes.length;
  const duals = Math.max(1, Math.ceil(Math.max(0, takes - others) / 2));
  if (duals >= domes.length) return null;
  const keep = count.cameras.filter((one) => !domes.includes(one)).flatMap((one) => (one.at ? [one.at] : []));
  return { for: domes.map((one) => one.device.name), takes: duals, spots: dualSpots(count.line, keep, duals) };
}
