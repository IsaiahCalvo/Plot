import type { CableType } from "../document/cable-types.ts";
import { builtinTypicalsLibrary } from "../document/typicals-builtin.ts";
import { emptyTypicalsLibrary, mergeLibraries, parseTypicalsLibrary, type TypicalsLibrary } from "../document/typicals-library.ts";
import type { Typical } from "../document/typicals.ts";
import type { PartSpec } from "../document/typical-gen/types.ts";

/**
 * The EDC Typicals library as the Typicals panel sees it: the built-in
 * Typicals plus what Isaiah saved back, from the local server's library file
 * (`/api/typicals-library`). Loaded once per session and after each save.
 */

let saved: TypicalsLibrary = emptyTypicalsLibrary();
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();

function announce(): void {
  for (const listener of listeners) listener();
}

export function onLibraryChange(listener: () => void): void {
  listeners.add(listener);
}

/** The library now: built-in Typicals, with his saved ones winning. */
export function currentLibrary(): TypicalsLibrary {
  return mergeLibraries(builtinTypicalsLibrary(), saved);
}

export function loadLibrary(): Promise<void> {
  loaded ??= (async () => {
    try {
      const response = await fetch("/api/typicals-library");
      if (!response.ok) return;
      const body = (await response.json()) as { library?: unknown };
      if (body.library) {
        saved = parseTypicalsLibrary(JSON.stringify(body.library));
        announce();
      }
    } catch {
      // No server (a test page): the built-in library still shows.
    }
  })();
  return loaded;
}

/** "Save part to library as…": the part with its terminals, under a name, for any Typical after. */
export async function savePartToLibraryFile(name: string, part: PartSpec): Promise<TypicalsLibrary> {
  const response = await fetch("/api/typicals-library/save-part", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, part }),
  });
  const body = (await response.json()) as { library?: unknown; error?: string };
  if (!response.ok || !body.library) throw new Error(body.error ?? "The part could not be saved");
  saved = parseTypicalsLibrary(JSON.stringify(body.library));
  announce();
  return currentLibrary();
}

/** Save back to library: the job's Typical replaces its library entry, one version up. */
export async function saveToLibrary(typical: Typical, cableTypes: readonly CableType[]): Promise<TypicalsLibrary> {
  const response = await fetch("/api/typicals-library/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ typical, cableTypes }),
  });
  const body = (await response.json()) as { library?: unknown; error?: string };
  if (!response.ok || !body.library) throw new Error(body.error ?? "The library could not be saved");
  saved = parseTypicalsLibrary(JSON.stringify(body.library));
  announce();
  return currentLibrary();
}
