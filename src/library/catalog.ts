import { DRAWIO_SYMBOLS } from "./drawio-symbols.ts";
import type { LibrarySet, LibrarySymbol } from "./types.ts";

export type { LibrarySet, LibrarySymbol, SymbolFill, SymbolPart } from "./types.ts";

/**
 * The Libraries tab's catalogue: Rayon's "Libraries" beside the Stencil's own
 * Blocks. Only sets whose licence allows a commercial app are here; the
 * record is docs/research/symbol-library-sources.md and vendor/drawio/NOTICE.
 */
export const LIBRARY_SETS: readonly LibrarySet[] = [
  {
    id: "drawio-floorplan",
    name: "draw.io Floorplan",
    author: "JGraph Ltd",
    licence: "Apache License 2.0",
    source: "https://github.com/jgraph/drawio (stencils/floorplan.xml, shapes/mxFloorplan.js)",
  },
  {
    id: "drawio-rack",
    name: "draw.io Rack",
    author: "JGraph Ltd",
    licence: "Apache License 2.0",
    source: "https://github.com/jgraph/drawio (stencils/rack/general.xml)",
  },
];

/** Category order in the filter column: what a low-voltage plan uses most first. */
export const LIBRARY_CATEGORIES: readonly string[] = [
  "Furniture",
  "Plumbing",
  "Appliances",
  "Doors",
  "Windows",
  "Structure",
  "Network",
];

/** Cards in filter-column order, so desks and chairs come before stairs and racks. */
export const LIBRARY_SYMBOLS: readonly LibrarySymbol[] = [...DRAWIO_SYMBOLS].sort(
  (a, b) => LIBRARY_CATEGORIES.indexOf(a.category) - LIBRARY_CATEGORIES.indexOf(b.category),
);

export function librarySymbol(id: string): LibrarySymbol | undefined {
  return LIBRARY_SYMBOLS.find((symbol) => symbol.id === id);
}

export function librarySet(id: string): LibrarySet | undefined {
  return LIBRARY_SETS.find((set) => set.id === id);
}

/**
 * Search and filter as Rayon's Libraries panel does: every typed word must
 * appear in the name, the category or the search words; an empty category
 * set means all of them.
 */
export function filterLibrary(query: string, categories: ReadonlySet<string>): LibrarySymbol[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return LIBRARY_SYMBOLS.filter((symbol) => {
    if (categories.size > 0 && !categories.has(symbol.category)) {
      return false;
    }
    const hay = `${symbol.name} ${symbol.category} ${symbol.words}`.toLowerCase();
    return words.every((word) => hay.includes(word));
  });
}
