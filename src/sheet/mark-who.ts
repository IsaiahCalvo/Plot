import type { Shape } from "../document/shapes.ts";
import { suiteState } from "../suite/suite-account.ts";

/**
 * Who drew the picked marks and when, in Survey's words (utils/authorChip.js,
 * KAL-1001): "You · Dec 24, 2026" for one, a name for several by one person,
 * "3 people" for more.
 */
export type MarkGroup = { readonly person: string; readonly marks: readonly { readonly date: string; readonly layer: string }[] };

/** "You", the name the mark carries, or Survey's "Someone" for a mark drawn with no account, seen from one. */
export function markPerson(shape: Shape): string {
  const me = suiteState().name ?? "";
  if (!shape.by) return me || shape.at === undefined ? "Someone" : "You";
  return shape.by === me ? "You" : shape.by;
}

export function markDate(at: number | undefined): string {
  return at === undefined ? "" : new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** By person, you first and then by name, each one's newest mark on top. A mark from an older job says neither, and is left out. */
export function markGroups(shapes: readonly Shape[], layerName: (id: string) => string): readonly MarkGroup[] {
  const known = shapes.filter((shape) => shape.by !== undefined || shape.at !== undefined);
  const groups = new Map<string, Shape[]>();
  for (const shape of [...known].sort((a, b) => (b.at ?? 0) - (a.at ?? 0))) groups.set(markPerson(shape), [...(groups.get(markPerson(shape)) ?? []), shape]);
  return [...groups]
    .sort(([a], [b]) => (a === "You" ? -1 : b === "You" ? 1 : a.localeCompare(b)))
    .map(([person, marks]) => ({ person, marks: marks.map((shape) => ({ date: markDate(shape.at), layer: layerName(shape.layerId) })) }));
}

export function markGroupsText(groups: readonly MarkGroup[]): string {
  if (groups.length === 0) return "";
  if (groups.length > 1) return `${groups.length} people`;
  const { person, marks } = groups[0]!;
  return marks.length === 1 && marks[0]!.date ? `${person} · ${marks[0]!.date}` : person;
}
