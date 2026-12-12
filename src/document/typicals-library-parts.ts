import type { PartSpec } from "./typical-gen/types.ts";
import { parseWiring } from "./typical-wiring-parse.ts";

/**
 * Parts in the EDC library: a product with its terminals, saved once from a
 * Typical ("Save part to library as…") and reused in any Typical after
 * ("Use a library part"). Kept in the Typicals library file beside its
 * Typicals and Cable Types.
 */

export type LibraryPart = {
  /** Library id, from the name: "osdp-reader". */
  readonly id: string;
  /** What Isaiah called it: "OSDP reader, 4 terminals". */
  readonly name: string;
  readonly part: PartSpec;
  /** Counts its saves, as a Typical's library version does. */
  readonly version: number;
};

export function libraryPartId(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "part";
}

/** Library parts from a file. A part that cannot be read is dropped. */
export function parseLibraryParts(value: unknown): LibraryPart[] {
  if (!Array.isArray(value)) return [];
  const out: LibraryPart[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const raw = item as Record<string, unknown>;
    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    // Read through the wiring reader so a part's terminals get the same migration.
    const part = parseWiring({ context: {}, parts: [raw.part] })?.parts[0];
    if (!name || !part) continue;
    const id = typeof raw.id === "string" && raw.id ? raw.id : libraryPartId(name);
    if (out.some((p) => p.id === id)) continue;
    out.push({ id, name, part, version: Number(raw.version) || 1 });
  }
  return out;
}

/** Save a part under a name: a new library part, or the next version of the one with that name. */
export function savePartTo(parts: readonly LibraryPart[], name: string, part: PartSpec): LibraryPart[] {
  const clean = name.trim();
  if (!clean) throw new Error("Give the part a name");
  const id = libraryPartId(clean);
  const existing = parts.find((p) => p.id === id);
  const saved: LibraryPart = { id, name: clean, part: structuredClone(part), version: (existing?.version ?? 0) + 1 };
  return [...parts.filter((p) => p.id !== id), saved];
}

/** The file's parts win over the built-in ones by id. */
export function mergeParts(builtin: readonly LibraryPart[], saved: readonly LibraryPart[]): LibraryPart[] {
  const ids = new Set(saved.map((p) => p.id));
  return [...builtin.filter((p) => !ids.has(p.id)), ...saved];
}
