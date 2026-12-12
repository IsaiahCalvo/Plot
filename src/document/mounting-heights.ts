import type { HeightRef, Mount, PartKind, PartSpec, TypicalSpec } from "./typical-gen/types.ts";

/**
 * The job's mounting heights (typicals decision T14). Each kind of part has a
 * default height and what it is measured from, taken from the EDC library's
 * Typicals and docs/reference/products/ada-and-heights.md. A job may change
 * one; every Typical with that kind of part then draws at the new height.
 *
 * A job height only moves parts measured the same way as the default: a
 * floor height for wall speakers leaves a ceiling speaker in the ceiling.
 */

export type JobHeights = Readonly<Partial<Record<PartKind, Mount>>>;

/**
 * `to: "top"`: the job's height is measured to the part's top edge, not its
 * center, because that is what the drawing dimensions (the wall AP's 10 ft,
 * Isaiah 2026-10-02). The part still mounts by its center; withJobHeights
 * turns the top into the center with the part's own height.
 */
export type HeightKind = { readonly kind: PartKind; readonly name: string; readonly mount: Mount; readonly to?: "top" };

/** The kinds a job can set, in the order the panel lists them. */
export const HEIGHT_KINDS: readonly HeightKind[] = [
  { kind: "cardReader", name: "card reader", mount: { heightIn: 42, ref: "floor" } },
  { kind: "intercom", name: "intercom", mount: { heightIn: 43.5, ref: "floor" } },
  { kind: "pushButton", name: "push button", mount: { heightIn: 42, ref: "floor" } },
  { kind: "rex", name: "REX motion sensor", mount: { heightIn: 4, ref: "frameTop" } },
  { kind: "lock", name: "lock", mount: { heightIn: 42, ref: "floor" } },
  { kind: "strike", name: "electric strike", mount: { heightIn: 40, ref: "floor" } },
  { kind: "powerTransfer", name: "power transfer hinge", mount: { heightIn: 42, ref: "floor" } },
  { kind: "callSwitch", name: "call switch", mount: { heightIn: 44, ref: "floor" } },
  { kind: "attenuator", name: "volume control", mount: { heightIn: 48, ref: "floor" } },
  { kind: "speaker", name: "wall speaker", mount: { heightIn: 90, ref: "floor" } },
  { kind: "horn", name: "horn", mount: { heightIn: 92, ref: "floor" } },
  { kind: "strobe", name: "strobe", mount: { heightIn: 84, ref: "floor" } },
  { kind: "siren", name: "siren", mount: { heightIn: 90, ref: "floor" } },
  { kind: "glassBreak", name: "glass break sensor", mount: { heightIn: 90, ref: "floor" } },
  { kind: "telecomOutlet", name: "wall outlet", mount: { heightIn: 18, ref: "floor" } },
  // Wall APs (W2, W4) at 10 ft to the AP's top edge by default (Isaiah 2026-10-02); a ceiling AP is measured from the ceiling and stays put.
  { kind: "accessPoint", name: "wall access point", mount: { heightIn: 120, ref: "floor" }, to: "top" },
];

export const HEIGHT_REFS: readonly HeightRef[] = ["floor", "frameTop", "ceiling"];

/** The highest a height may be, by what it is measured from. Inches. */
const RANGE: Record<HeightRef, readonly [number, number]> = { floor: [0, 240], frameTop: [-48, 120], ceiling: [-24, 120] };

export class MountingHeightError extends Error {
  readonly name = "MountingHeightError";
}

export function heightKind(kind: string): HeightKind | undefined {
  return HEIGHT_KINDS.find((item) => item.kind === kind);
}

const squash = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The kind a person or agent names: "cardReader", "card reader", "card-reader", "CR" is not one. */
export function findHeightKind(words: string): HeightKind | undefined {
  const want = squash(words);
  return HEIGHT_KINDS.find((item) => squash(item.kind) === want || squash(item.name) === want);
}

const inches = (n: number): string => `${Math.round(n * 100) / 100} in`;

/** "42 in above the floor", "4 in above the door frame", "18 in below the ceiling". */
export function mountWords(mount: Mount, to?: "top"): string {
  if (to === "top") return `${mountWords(mount)} to its top`;
  if (mount.ref === "floor") return `${inches(mount.heightIn)} above the floor`;
  if (mount.ref === "ceiling") return mount.heightIn < 0 ? `${inches(-mount.heightIn)} above the ceiling` : mount.heightIn === 0 ? "in the ceiling" : `${inches(mount.heightIn)} below the ceiling`;
  return mount.heightIn < 0 ? `${inches(-mount.heightIn)} below the top of the door frame` : `${inches(mount.heightIn)} above the door frame`;
}

/** What a ref is called in words, for the panel and the CLI. */
export const REF_WORDS: Record<HeightRef, string> = { floor: "above the floor", frameTop: "above the door frame", ceiling: "below the ceiling" };

/** Why this height cannot be saved, in words; null when it can. */
export function heightProblem(name: string, heightIn: unknown, ref: HeightRef): string | null {
  if (typeof heightIn !== "number" || !Number.isFinite(heightIn)) return `Type the ${name} height in inches, like 42.`;
  const [lo, hi] = RANGE[ref];
  if (heightIn < lo || heightIn > hi) return `The ${name} height must be between ${lo} and ${hi} in ${REF_WORDS[ref]}.`;
  return null;
}

/** The height this job uses for a kind: its own, or the default. */
export function jobMount(heights: JobHeights | undefined, kind: PartKind): Mount | undefined {
  return heights?.[kind] ?? heightKind(kind)?.mount;
}

/** What the panel and the CLI print after the inches: "above the floor", or "above the floor to its top". */
export function refWords(item: HeightKind, ref: HeightRef): string {
  return item.to === "top" ? `${REF_WORDS[ref]} to its top` : REF_WORDS[ref];
}

/** The part's center for a job height: the same, or the top less half the part (ceiling heights grow down). */
export function centerMount(part: PartSpec, mount: Mount): Mount {
  if (heightKind(part.kind)?.to !== "top") return mount;
  const half = part.size.h / 2;
  const center = mount.ref === "ceiling" ? mount.heightIn + half : mount.heightIn - half;
  return { heightIn: Math.round(center * 10000) / 10000, ref: mount.ref };
}

/** Does the job's height for this part's kind move it? Only when measured the same way as the part. */
function takes(part: PartSpec, mount: Mount | undefined): mount is Mount {
  return mount !== undefined && mount.ref === part.mount.ref && Math.abs(mount.heightIn - part.mount.heightIn) > 1e-3;
}

/**
 * The Typical's input with the job's heights applied. The job's height
 * becomes the part's own starting height, so the generator still keeps ADA
 * and clears its neighbours, and says so when it moves it (T15). A Typical's
 * own pinned override for a part (`spec.overrides`) is left alone.
 */
export function withJobHeights(spec: TypicalSpec, heights: JobHeights | undefined): TypicalSpec {
  if (!heights || Object.keys(heights).length === 0) return spec;
  let changed = false;
  const parts = spec.parts.map((part) => {
    const set = heights[part.kind];
    const mount = set && centerMount(part, set);
    if (!takes(part, mount)) return part;
    changed = true;
    return { ...part, mount };
  });
  return changed ? { ...spec, parts } : spec;
}
