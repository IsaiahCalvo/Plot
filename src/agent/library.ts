import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { builtinTypicalsLibrary } from "../document/typicals-builtin.ts";
import { emptyTypicalsLibrary, mergeLibraries, parseTypicalsLibrary, TYPICALS_LIBRARY_FILE, type TypicalsLibrary } from "../document/typicals-library.ts";

/**
 * The EDC Typicals library file beside the job folders (the same file the
 * local API's /api/typicals-library reads and writes), and the library the
 * Typicals panel shows: Plot's built-in Typicals and parts with the saved
 * file on top.
 */

export function readSavedLibrary(root: string): TypicalsLibrary {
  const file = path.join(root, TYPICALS_LIBRARY_FILE);
  return existsSync(file) ? parseTypicalsLibrary(readFileSync(file, "utf8")) : emptyTypicalsLibrary();
}

export function writeSavedLibrary(root: string, library: TypicalsLibrary): void {
  const file = path.join(root, TYPICALS_LIBRARY_FILE);
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, `${JSON.stringify(library, null, 2)}\n`);
  renameSync(temp, file);
}

export function shownLibrary(root: string): TypicalsLibrary {
  return mergeLibraries(builtinTypicalsLibrary(), readSavedLibrary(root));
}
