import * as sheetjs from "xlsx";
import { readXlsxSheetWith } from "./xlsx.ts";

/**
 * The job's Excel (`<name> Patching Schedule.xlsx`) is rewritten on every save. When he typed IPs into it
 * and Plot then saved for any other edit, his IPs were gone before he pressed "Apply the job's Excel"
 * (bughunt 8). The rule now: Plot writes over the job's Excel only when it holds nothing Plot lacks:
 * - it is what Plot last wrote (no record yet counts as that, for jobs saved before this rule), or
 * - every row in it is already in the job (he applied it).
 * Otherwise Plot keeps his file and says so; applying it brings his edits in, and the next save writes it.
 */

/**
 * One key per table row, so a reformatted workbook compares by its words. The Page column (an old file's
 * "Sheet") is Plot's own (an apply never reads it): a row he added reads "" there and "Unplaced" once applied.
 */
function rowKeys(rows: readonly (readonly string[])[]): string[] {
  const head = (rows[0] ?? []).map((cell) => cell.trim().toLowerCase());
  return rows.slice(1).flatMap((cells) => {
    const words = head.flatMap((name, i) => (name === "page" || name === "sheet" ? [] : [`${name}=${(cells[i] ?? "").trim()}`]));
    return cells.some((cell) => cell.trim() !== "") ? [words.join("|")] : [];
  });
}

/** The workbook's rows, or null when Plot can't read it. */
export function workbookRows(onDisk: Uint8Array): string[][] | null {
  try {
    return readXlsxSheetWith(sheetjs, onDisk);
  } catch {
    return null;
  }
}

/** True when the Excel on disk holds edits the job does not have, so Plot must not write over it. */
export function excelHoldsEdits(onDisk: Uint8Array, lastWritten: readonly (readonly string[])[] | null, next: readonly (readonly string[])[], typed?: readonly (readonly string[])[]): boolean {
  if (!lastWritten) return false;
  let rows: string[][];
  try {
    rows = readXlsxSheetWith(sheetjs, onDisk);
  } catch {
    // A file Plot can't read is not one to throw away.
    return true;
  }
  const disk = rowKeys(rows);
  const last = rowKeys(lastWritten);
  if (disk.length === last.length && disk.every((key, i) => key === last[i])) return false;
  // `typed` is the job with nothing filled in for him (no Block name for a blank Description, no room for a
  // blank Location): a row he added and left those blank is in the job once applied.
  const have = new Set([...rowKeys(next), ...rowKeys(typed ?? [])]);
  return !disk.every((key) => have.has(key));
}
