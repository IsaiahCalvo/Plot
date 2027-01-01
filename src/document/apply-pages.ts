import { drawingNumber } from "./sheet.ts";

/**
 * The pages Apply to pages copies to (Survey's applyToPages.js). Survey counts
 * pages 1, 2, 3; a Plot page has a number such as B01, so the field takes
 * that, or the page's place in the set: "B02-B05, D01" or "2-5, 8". The page
 * the marks came from is left out.
 */
export function applyPageTargets(input: { mode: "all" | "pages"; text: string; pageIds: readonly string[]; source: string }): { pages: string[]; error: string | null } {
  const others = (ids: readonly string[]): string[] => input.pageIds.filter((id) => id !== input.source && ids.includes(id));
  if (input.pageIds.length <= 1) return { pages: [], error: "This job has one page." };
  if (input.mode === "all") return { pages: others(input.pageIds), error: null };
  const names = new Map(input.pageIds.flatMap((id, index) => [[drawingNumber(id).toUpperCase(), index] as const, [id.toUpperCase(), index] as const, [String(index + 1), index] as const]));
  const parts = input.text.replace(/[–—]/g, "-").split(",").map((part) => part.trim().toUpperCase()).filter(Boolean);
  if (parts.length === 0) return { pages: [], error: "Type pages such as B02-B05, D01." };
  const picked = new Set<string>();
  for (const part of parts) {
    const ends = part.split("-").map((end) => end.trim());
    const from = names.get(ends[0]!);
    const to = names.get(ends[ends.length - 1]!);
    if (ends.length > 2 || from === undefined || to === undefined) return { pages: [], error: `There is no page ${ends.find((end) => !names.has(end)) || part}.` };
    for (let at = Math.min(from, to); at <= Math.max(from, to); at += 1) picked.add(input.pageIds[at]!);
  }
  const pages = others([...picked]);
  return pages.length > 0 ? { pages, error: null } : { pages, error: "Name at least one page other than this one." };
}
