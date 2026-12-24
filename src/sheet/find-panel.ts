import { drawingNumber } from "../document/sheet.ts";
import type { FindHit } from "./find-search.ts";

/**
 * Find as the Search text panel on the left rail, laid out as Survey's
 * (src/sidebar/SearchTextPanel.jsx): the field, "3 of 12" with the arrows to
 * the one before and the next, then the hits under a line for each Page.
 */

/** The Page a hit is on, as the line over its rows says it. */
export function hitPage(hit: FindHit): string {
  const sheet = hit.kind === "device" ? hit.sheet : hit.sheetId;
  return sheet === "Unplaced" ? "Not on a Page yet" : `Page ${drawingNumber(sheet)}`;
}

/** The same hits, those of one Page together, Pages in the order their first hit came. */
export function byPage(hits: readonly FindHit[]): FindHit[] {
  const pages = new Map<string, FindHit[]>();
  for (const hit of hits) {
    const page = hitPage(hit);
    const held = pages.get(page);
    if (held) held.push(hit);
    else pages.set(page, [hit]);
  }
  return [...pages.values()].flat();
}

/** A row's words cut where the typed words are found in them, whatever their capitals. */
export function matchParts(text: string, query: string): { text: string; match: boolean }[] {
  const want = query.trim().toLowerCase();
  const low = text.toLowerCase();
  if (!want || low.length !== text.length) return [{ text, match: false }];
  const parts: { text: string; match: boolean }[] = [];
  let from = 0;
  for (let at = low.indexOf(want); at >= 0; at = low.indexOf(want, from)) {
    if (at > from) parts.push({ text: text.slice(from, at), match: false });
    parts.push({ text: text.slice(at, at + want.length), match: true });
    from = at + want.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), match: false });
  return parts;
}

/** Survey's words for where you are in the list. */
export function statusText(input: { typed: boolean; count: number; at: number; most: boolean }): string {
  if (!input.typed) return "";
  if (input.count === 0) return "No matches";
  return `${input.at + 1} of ${input.count}${input.most ? " or more" : ""}`;
}

/** Rows under a line for each Page: its name and how many hits it holds. */
export function groupedHtml(hits: readonly FindHit[], row: (hit: FindHit, index: number) => string): string {
  let html = "";
  let index = 0;
  while (index < hits.length) {
    const page = hitPage(hits[index]!);
    let end = index;
    while (end < hits.length && hitPage(hits[end]!) === page) end += 1;
    html += `<li class="find-page num" role="presentation"><span>${page}</span><span>${end - index}</span></li>`;
    for (; index < end; index += 1) html += row(hits[index]!, index);
  }
  return html;
}
