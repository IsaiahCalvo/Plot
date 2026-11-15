import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { jobCopyOfLibrary, LIBRARY_CODE, libraryCodeOf, libraryCopyDrifted } from "../document/typical-numbers.ts";
import path from "node:path";
import { ArgsError } from "./args.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { typicalCode } from "../document/typicals.ts";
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

/**
 * The step that copies a library Typical into a job when a command names one
 * the job does not have yet (`device set --typical A7`, `block add --typical
 * M4`), as a Block's library default comes in with its first Device. None
 * when the job has the code; an error naming both when neither has it.
 */
export function libraryCopySteps(root: string, document: PlotDocument, code: string | undefined): PlotAction[] {
  const named = code !== undefined && LIBRARY_CODE.test(code);
  const want = code?.replace(LIBRARY_CODE, "").trim().toUpperCase();
  if (!want || !/^[A-Z]+\d+$/.test(want)) return [];
  if (named ? jobCopyOfLibrary(document.typicals, want) : document.typicals.some((t) => typicalCode(t).toUpperCase() === want || (libraryCodeOf(t).toUpperCase() === want && !libraryCopyDrifted(t)))) return [];
  const library = shownLibrary(root);
  const source = library.typicals.find((t) => typicalCode(t).toUpperCase() === want);
  // A code in neither: say so in plain words, not the desk action's "not in this Project" (decisions audit 3).
  if (!source) throw new ArgsError(`There is no Typical ${code!.trim()} in this job or the EDC library. The job has: ${document.typicals.map(typicalCode).join(", ") || "none"}. See plot library list.`);
  return [{ type: "copyLibraryTypical", typical: source, cableTypes: library.cableTypes }];
}
