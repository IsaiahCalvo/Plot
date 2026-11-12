import type { PartSpec } from "./types.ts";

/**
 * How a Verkada video intercom sits on the wall: semi-flush in a back box, or
 * on the surface box that ships with it. Depths are Verkada's A&E drawings
 * ("TD53 for A&E, subflush mounted" and "surface mounted", 10/17/2024; the
 * TD63 pair the same day), in mm:
 * - TD53 semi-flush: 37.2 overall, 23.2 out from the wall.
 * - TD63 semi-flush: 34.4 overall; the drawing prints no out-from-the-wall
 *   figure, so Plot counts all of it as sticking out (the safe side for ADA).
 * - Both on the surface box: 47.3 out from the wall.
 */
export type WallMount = "semiFlush" | "surface";
export const WALL_MOUNTS: readonly WallMount[] = ["semiFlush", "surface"];

type Depths = { readonly overallMm: number; readonly outMm: number };
const MM_PER_IN = 25.4;

export const INTERCOM_DEPTHS: Readonly<Record<string, Readonly<Record<WallMount, Depths>>>> = {
  "Verkada TD53": { semiFlush: { overallMm: 37.2, outMm: 23.2 }, surface: { overallMm: 47.3, outMm: 47.3 } },
  "Verkada TD63": { semiFlush: { overallMm: 34.4, outMm: 34.4 }, surface: { overallMm: 47.3, outMm: 47.3 } },
};

export const WALL_MOUNT_WORDS: Readonly<Record<WallMount, string>> = { semiFlush: "Semi-flush", surface: "Surface box" };

/** The depths of this part's intercom, or null when it has no mount choice. */
export function intercomDepths(part: Pick<PartSpec, "productId">): Readonly<Record<WallMount, Depths>> | null {
  return INTERCOM_DEPTHS[(part.productId ?? "").trim()] ?? null;
}

/** The mount a part is drawn with: its own choice, else semi-flush (EDC's double-gang box). */
export function wallMountOf(part: PartSpec): WallMount {
  return part.wallMount ?? "semiFlush";
}

const inches = (mm: number): string => (mm / MM_PER_IN).toFixed(2);

/** "semi-flush in a double-gang back box, 1.46 in deep, 0.91 in out from the wall" */
export function wallMountWords(productId: string, mount: WallMount): string {
  const depth = INTERCOM_DEPTHS[productId.trim()]?.[mount];
  if (!depth) return "";
  const where = mount === "semiFlush" ? "semi-flush in a double-gang back box" : "on its surface box";
  return depth.overallMm === depth.outMm
    ? `${where}, ${inches(depth.outMm)} in out from the wall`
    : `${where}, ${inches(depth.overallMm)} in deep, ${inches(depth.outMm)} in out from the wall`;
}

/**
 * The part set to `mount`: its depth (what sticks out, for the ADA check and
 * the drawing) and its key words follow. Null when the part has no choice.
 */
const MOUNT_CLAUSE = /,? (?:(?:semi-)?flush (?:on|in) a double-gang back box|on its surface box)/;

/**
 * A keyed row's words with the mount the part is set to: the Typicals panel's
 * row reads "flush on a double-gang back box" from the library, and kept it
 * after he picked the surface box (bughunt 2).
 */
export function rowWithMount(words: string, part: PartSpec): string {
  if (!intercomDepths(part) || !MOUNT_CLAUSE.test(words)) return words;
  const where = wallMountOf(part) === "surface" ? "on its surface box" : "semi-flush in a double-gang back box";
  return words.replace(MOUNT_CLAUSE, `, ${where}`);
}

export function withWallMount(part: PartSpec, mount: WallMount): PartSpec | null {
  const depth = intercomDepths(part)?.[mount];
  if (!depth) return null;
  const base = (part.keyText ?? part.label).replace(/, (flush|semi-flush) on a double-gang back box.*$|, semi-flush in a double-gang back box.*$|, on its surface box.*$/, "");
  return { ...part, wallMount: mount, size: { ...part.size, d: Math.round((depth.outMm / MM_PER_IN) * 100) / 100 }, keyText: `${base}, ${wallMountWords(part.productId, mount)}` };
}
