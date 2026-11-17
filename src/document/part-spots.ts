import type { Device } from "./device.ts";

/**
 * A part of a Device's Typical placed on a plan (Black Horse Pike, hub job 169 gap 8). A booster's donor antennas
 * are parts of its head-end Typical (M1: DON and DON2 with surge protectors SP and SP2), so they have no Device of
 * their own, yet EDC marks each on the roof aerial with its tag (EXT-1 to EXT-8) and its aim (E or W). The spot rides
 * on the head end's Device, keyed by the part's id, so it stays tied to that head end and that part: the BOM, the
 * Legend and the schedules still count the part once, in its Typical. As a Visio callout glued to its shape.
 *
 * What reads it: the plan prints the mark, its tag and its aim (print-part-spots.ts), and the Cable Schedule
 * measures the donor run from the spot to the head end's closet, plus the drop down the riser (coax-rows.ts).
 */
export type PartSpot = {
  /** The part's id in the Device's Typical: "DON", "DON2". */
  readonly partId: string;
  readonly sheetId: string;
  /** The mark's center, Viewport inches on that Sheet, as a Device's placement. */
  readonly xIn: number;
  readonly yIn: number;
  /** What the plan prints beside it: EDC's "EXT-1". */
  readonly tag: string;
  /** Where it points: a compass word (N, NE, E ... NW) or degrees clockwise from north, as typed. Absent: no aim. */
  readonly aim?: string;
};

const COMPASS: Readonly<Record<string, number>> = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5 };
const WORDS: Readonly<Record<string, string>> = { NORTH: "N", EAST: "E", SOUTH: "S", WEST: "W" };

/** An aim as it is kept: "E", "NW", or "95°"; null when the words are no direction. */
export function normalAim(text: string): string | null {
  const raw = text.trim().toUpperCase();
  if (!raw) return null;
  const word = WORDS[raw] ?? raw;
  if (COMPASS[word] !== undefined) return word;
  const deg = Number(raw.replace(/(°|DEG|DEGREES)$/, "").trim());
  if (!Number.isFinite(deg) || /^[A-Z]/.test(raw)) return null;
  return `${((Math.round(deg) % 360) + 360) % 360}°`;
}

/** Degrees clockwise from north the aim points, or null when it has none. */
export function aimBearingDeg(aim: string | undefined): number | null {
  if (!aim) return null;
  const word = COMPASS[aim];
  if (word !== undefined) return word;
  const deg = Number(aim.replace(/°$/, ""));
  return Number.isFinite(deg) ? deg : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A Device's part spots read from a file: well-formed ones only, one per part. Absent when none are. */
export function parsePartSpots(value: unknown): { partSpots?: readonly PartSpot[] } {
  if (!Array.isArray(value)) return {};
  const spots: PartSpot[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const { partId, sheetId, xIn, yIn, tag, aim } = item;
    if (typeof partId !== "string" || !partId.trim() || typeof sheetId !== "string" || !sheetId) continue;
    if (typeof xIn !== "number" || typeof yIn !== "number" || !Number.isFinite(xIn) || !Number.isFinite(yIn)) continue;
    if (spots.some((spot) => spot.partId === partId)) continue;
    const kept = typeof aim === "string" ? normalAim(aim) : null;
    spots.push({ partId, sheetId, xIn, yIn, tag: typeof tag === "string" ? tag.trim().slice(0, 40) : "", ...(kept ? { aim: kept } : {}) });
  }
  return spots.length ? { partSpots: spots } : {};
}

/** The spot one part of this Device has, or null. */
export function partSpotOf(device: Pick<Device, "partSpots">, partId: string): PartSpot | null {
  return device.partSpots?.find((spot) => spot.partId === partId) ?? null;
}

/** The Device with this part's spot set, or taken away (null). Other parts keep theirs. */
export function withPartSpot<D extends Device>(device: D, partId: string, spot: PartSpot | null): D {
  const rest = (device.partSpots ?? []).filter((item) => item.partId !== partId);
  const next = spot ? [...rest, { ...spot, partId }] : rest;
  const { partSpots: _old, ...bare } = device;
  return (next.length ? { ...bare, partSpots: next } : bare) as D;
}

/** "EXT-n" for the next donor tag the job has not used yet: EDC numbers its donors across the job. */
export function nextPartTag(devices: readonly Pick<Device, "partSpots">[], prefix = "EXT-"): string {
  const used = new Set(devices.flatMap((device) => (device.partSpots ?? []).map((spot) => spot.tag.toUpperCase())));
  for (let n = 1; ; n += 1) if (!used.has(`${prefix}${n}`.toUpperCase())) return `${prefix}${n}`;
}

/** Every part spot drawn on this Sheet, with the Device it belongs to. */
export function partSpotsOn<D extends Pick<Device, "partSpots" | "id" | "name">>(devices: readonly D[], sheetId: string): { device: D; spot: PartSpot }[] {
  return devices.flatMap((device) => (device.partSpots ?? []).filter((spot) => spot.sheetId === sheetId).map((spot) => ({ device, spot })));
}
