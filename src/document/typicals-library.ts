import { jobLocksByOthers, locksByOthersTypical } from "./lock-others.ts";
import { jobOperatorsByContractor, operatorsByContractorTypical } from "./operator-furnish.ts";
import { cableTypeByCode, cableTypeIdFor, parseCableTypes, type CableType } from "./cable-types.ts";
import type { CableSpec } from "./device-links.ts";
import { parseTypicals } from "./typicals-parse.ts";
import type { PartSpec } from "./typical-gen/types.ts";
import { mergeParts, parseLibraryParts, savePartTo, type LibraryPart } from "./typicals-library-parts.ts";
import { nextTypicalNumber, TypicalError, typicalCode, type Typical } from "./typicals.ts";

/**
 * The EDC Typicals library, kept the way the Block library is: a list the app
 * ships (BUILTIN, like `defaultStencil`), plus what Isaiah saved back from his
 * jobs (the library file beside the jobs, `plot-typicals-library.json`). A job
 * copies only the Typicals it uses; its edits stay in the job until he saves
 * one back (typicals decision 1).
 */

export const TYPICALS_LIBRARY_KIND = "plot.typicals-library" as const;
export const TYPICALS_LIBRARY_FILE = "plot-typicals-library.json";

export type TypicalsLibrary = {
  readonly kind: typeof TYPICALS_LIBRARY_KIND;
  readonly version: 1;
  /** Each Typical's `library.version` counts its saves; `id` is the library id. */
  readonly typicals: readonly Typical[];
  /** The Cable Types the library's Typicals name. */
  readonly cableTypes: readonly CableType[];
  /** Products with their terminals, saved from the terminal editor. A file from before parts has none. */
  readonly parts?: readonly LibraryPart[];
  readonly updatedAt: string;
};

export function emptyTypicalsLibrary(): TypicalsLibrary {
  return { kind: TYPICALS_LIBRARY_KIND, version: 1, typicals: [], cableTypes: [], parts: [], updatedAt: "" };
}

/** "Save part to library as…": the library with that part saved under the name. */
export function savePartToLibrary(library: TypicalsLibrary, name: string, part: PartSpec, now: Date = new Date()): TypicalsLibrary {
  return { ...library, parts: savePartTo(library.parts ?? [], name, part), updatedAt: now.toISOString() };
}

export function parseTypicalsLibrary(text: string): TypicalsLibrary {
  const raw = JSON.parse(text) as Record<string, unknown>;
  if (!raw || raw.kind !== TYPICALS_LIBRARY_KIND) throw new TypicalError("That file is not a Plot Typicals library");
  return {
    kind: TYPICALS_LIBRARY_KIND,
    version: 1,
    typicals: parseTypicals(raw.typicals),
    cableTypes: parseCableTypes(raw.cableTypes ?? []),
    parts: parseLibraryParts(raw.parts),
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : "",
  };
}

/** A library id stays with a Typical through every job it is copied into. */
export function libraryIdOf(typical: Typical): string {
  return typical.library?.id ?? typical.id;
}

/** The cable codes a spec names, for carrying cables between job and library by code. */
function specCodes(spec: CableSpec, types: readonly CableType[]): CableType[] {
  if (spec.kind !== "list") return [];
  return spec.items.map((item) => types.find((type) => type.id === item.cableTypeId)).filter((type): type is CableType => Boolean(type));
}

/** Re-point a spec at the target's Cable Types, matching by code; missing codes are added. */
function carryCables(spec: CableSpec, from: readonly CableType[], into: readonly CableType[]): { spec: CableSpec; cableTypes: readonly CableType[] } {
  if (spec.kind !== "list") return { spec, cableTypes: into };
  let cableTypes = into;
  const items = spec.items.map((item) => {
    const source = from.find((type) => type.id === item.cableTypeId);
    if (!source) return item;
    const match = cableTypeByCode(cableTypes, source.code);
    if (match) return { ...item, cableTypeId: match.id };
    const id = cableTypes.some((type) => type.id === source.id) ? cableTypeIdFor(`${source.code}-${cableTypes.length}`) : source.id;
    cableTypes = [...cableTypes, { ...source, id }];
    return { ...item, cableTypeId: id };
  });
  return { spec: { kind: "list", items }, cableTypes };
}

/**
 * A library Typical copied into a job: a new id, its code kept when free (else
 * the next free number in its family), its cables matched to the job's by code.
 */
export function copyLibraryTypical(
  job: { readonly typicals: readonly Typical[]; readonly cableTypes: readonly CableType[]; readonly overrides?: Readonly<Record<string, unknown>> },
  source: Typical,
  libraryCables: readonly CableType[],
  id?: string,
): { typical: Typical; cableTypes: readonly CableType[] } {
  const carried = carryCables(source.defaultCable, libraryCables, job.cableTypes);
  const taken = job.typicals.some((item) => item.family === source.family && item.number === source.number);
  const number = taken ? nextTypicalNumber(job.typicals, source.family) : source.number;
  const typical: Typical = {
    ...source,
    id: id ?? `typical-${crypto.randomUUID()}`,
    number,
    defaultCable: carried.spec,
    pinned: false,
    library: { id: libraryIdOf(source), version: source.library?.version ?? 1 },
  };
  // A job whose locks are all by the door supplier takes each new door Typical's lock hardware by others too (lock-others.ts).
  // A job whose contractor furnishes the door operators and buttons buys them on each new door Typical (operator-furnish.ts).
  const locked = jobLocksByOthers(job) ? locksByOthersTypical(typical) : typical;
  return { typical: jobOperatorsByContractor(job) ? operatorsByContractorTypical(locked) : locked, cableTypes: carried.cableTypes };
}

/**
 * "Save back to library": the job's Typical replaces its library entry (by
 * library id) or joins the library, one version up, with its cables.
 */
export function saveTypicalToLibrary(
  library: TypicalsLibrary,
  typical: Typical,
  jobCables: readonly CableType[],
  now: Date = new Date(),
): TypicalsLibrary {
  const libraryId = libraryIdOf(typical);
  const existing = library.typicals.find((item) => libraryIdOf(item) === libraryId);
  const carried = carryCables(typical.defaultCable, jobCables, library.cableTypes);
  const version = (existing?.library?.version ?? typical.library?.version ?? 0) + 1;
  const saved: Typical = { ...typical, id: libraryId, defaultCable: carried.spec, pinned: false, library: { id: libraryId, version } };
  const others = library.typicals.filter((item) => libraryIdOf(item) !== libraryId && typicalCode(item) !== typicalCode(saved));
  return { ...library, typicals: [...others, saved], cableTypes: carried.cableTypes, updatedAt: now.toISOString() };
}

/** The library shown in the panel: the file's Typicals win over the built-in ones by library id or code. */
export function mergeLibraries(builtin: TypicalsLibrary, saved: TypicalsLibrary): TypicalsLibrary {
  const ids = new Set(saved.typicals.map(libraryIdOf));
  const codes = new Set(saved.typicals.map(typicalCode));
  const kept = builtin.typicals.filter((item) => !ids.has(libraryIdOf(item)) && !codes.has(typicalCode(item)));
  const cableTypes = [...saved.cableTypes];
  for (const type of builtin.cableTypes) {
    if (!cableTypeByCode(cableTypes, type.code)) cableTypes.push(type);
  }
  return { ...saved, typicals: [...kept, ...saved.typicals], cableTypes, parts: mergeParts(builtin.parts ?? [], saved.parts ?? []) };
}

export { specCodes };
