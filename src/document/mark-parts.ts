import type { Shape } from "./shapes.ts";

/** A mark followed part by part, so a change to one part leaves the others alone (KAL-1055). */

export const shortPrint = (value: unknown): string => {
  const text = JSON.stringify(value, (_key, one: unknown) => {
    if (typeof one === "number") return Math.round(one * 1e5) / 1e5;
    return one && typeof one === "object" && !Array.isArray(one) ? Object.fromEntries(Object.entries(one).sort(([a], [b]) => (a < b ? -1 : 1))) : one;
  });
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619) >>> 0;
  return `${text.length.toString(36)}.${hash.toString(36)}`;
};

/** What of a mark is followed on its own: a Note written in the walk leaves a color given here alone. The size of words goes with the words. */
export const PARTS = ["spot", "look", "words", "note", "subject", "rest"] as const;
export type Part = (typeof PARTS)[number];
const LOOKS = new Set(["stroke", "fill", "border", "heads", "head", "pen", "widths", "sizePt", "weight", "face", "family", "stretch", "halo", "ink", "italic", "underline", "strike", "align", "valign", "background"]);
const WORDS = new Set(["text", "words", "widthIn", "heightIn"]);
const SPOTS = new Set(["turnDeg", "pin", "anchor"]);
/** Its place in the job and who drew it are never the walk's news. */
const OWN = new Set(["id", "layerId", "by", "at", "geom"]);
const partOf = (key: string, inGeom: boolean): Part =>
  LOOKS.has(key) ? "look" : inGeom ? (WORDS.has(key) ? "words" : "spot") : SPOTS.has(key) ? "spot" : key === "note" || key === "subject" ? key : "rest";

type Fields = Readonly<Record<string, unknown>>;
const pick = (from: Fields, wanted: (key: string) => boolean): Fields => Object.fromEntries(Object.entries(from).filter(([key, value]) => value !== undefined && wanted(key)));

/** A short print of each part, in the order of PARTS. */
export const partPrints = (shapes: readonly Shape[]): string[] => PARTS.map((part) => shortPrint([...shapes].sort((a, b) => (a.id < b.id ? -1 : 1)).map((shape) =>
  [pick(shape, (key) => !OWN.has(key) && partOf(key, false) === part), pick(shape.geom, (key) => partOf(key, true) === part)])));

/** The mark here with what is taken of the one that came. */
function mixedMark(here: Shape, came: Shape, takes: (key: string, inGeom: boolean) => boolean): Shape {
  const mixed = (own: Fields, theirs: Fields, inGeom: boolean, skip: ReadonlySet<string>): Fields => ({
    ...pick(own, (key) => skip.has(key) || !takes(key, inGeom)),
    ...pick(theirs, (key) => !skip.has(key) && takes(key, inGeom)),
  });
  return { ...mixed(here, came, false, OWN), geom: mixed(here.geom, came.geom, true, new Set()) } as unknown as Shape;
}

/** The mark here with these parts of the walk's. */
export const withParts = (here: Shape, came: Shape, parts: ReadonlySet<Part>): Shape => mixedMark(here, came, (key, inGeom) => parts.has(partOf(key, inGeom)));

/**
 * The mark here with only the parts of it the field changed: a mark the crew moved keeps the color the designer gave
 * it since. Survey counts the size of a box with its place, and Plot with its words.
 */
export function withFieldParts(here: Shape, came: Shape, changed: readonly string[] | undefined): Shape {
  if (!changed || here.geom.kind !== came.geom.kind) return came;
  const kept = new Set<Part>((["spot", "look", "words"] as const).filter((part) => !changed.includes(part)));
  return mixedMark(here, came, (key, inGeom) => (inGeom && (key === "widthIn" || key === "heightIn") ? !(kept.has("spot") && kept.has("words")) : !kept.has(partOf(key, inGeom))));
}

export const sameKinds = (here: readonly Shape[], came: readonly Shape[]): boolean =>
  here.length === came.length && came.every((shape) => here.some((one) => one.id === shape.id && one.geom.kind === shape.geom.kind));
