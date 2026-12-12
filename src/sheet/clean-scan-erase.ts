import { DEFAULT_ERASE_TOLERANCE, hexColor, type ScanClean } from "../document/scan-clean.ts";

/**
 * The Erase colors box as the command line's --erase-color reads it: hex colors split by commas or spaces,
 * "#" or not, three or six digits. Blank or "none" takes erasing off. Words that are not a color are named back.
 */
export function eraseFromWords(words: string, toleranceWords: string): { erase: ScanClean["erase"] | null } | { error: string } {
  const tolText = toleranceWords.trim();
  const tolerance = tolText === "" ? DEFAULT_ERASE_TOLERANCE : Number(tolText);
  if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > 255) return { error: "Type a tolerance from 0 to 255." };
  const items = words.split(/[\s,]+/).filter(Boolean);
  if (items.length === 0 || (items.length === 1 && /^none$/i.test(items[0]!))) return { erase: null };
  const bad = items.find((item) => !hexColor(item));
  if (bad) return { error: `"${bad}" is not a color. Type hex colors, like ff0000, 00a0ff.` };
  return { erase: { colors: [...new Set(items.map((item) => hexColor(item)!))], tolerance: Math.round(tolerance) } };
}
