import { loadBroughtPdf } from "./pdf-unlock.ts";
import { strFromU8 } from "fflate";
import { ArchiveLimitError, unzipJobFile } from "./safe-unzip.ts";
import type { Sheet } from "./sheet.ts";
import { decodeUnderlayBytes } from "./underlay.ts";

/**
 * How Plot reads a Walkthru page (docs/spec/kvjob-walk.md). `plot job import-kvjob` and `plot job field-changes`
 * both use these, so a walk read back finds the Sheets and spots its import made (GitHub #534).
 */

type Fraction = { readonly x: number; readonly y: number };
type PageRef = { readonly pageId?: string; readonly file?: string; readonly pageIndex?: number; readonly source?: { readonly nativeId?: string } };
type NamedPage = PageRef & { readonly source?: { readonly app?: string } };

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : typeof value === "number" && Number.isFinite(value) ? String(value) : "");

/** The key a Sheet keeps for the walk page it was made from (`Sheet.suitePage`): "walkthru:" and the page's own id. */
export function walkPageKey(page: PageRef, app = "walkthru"): string | undefined {
  const id = clean(page.source?.nativeId) || clean(page.pageId);
  return id ? `${app}:${id}` : undefined;
}

/**
 * A spot Walkthru measured on the upright page (before its /Rotate turn, docs/spec/kvjob-walk.md), as a fraction
 * of the page as it shows, which is the frame Plot places the plan in. `turn` is the page's /Rotate, clockwise.
 */
export function shownSpot(p: Fraction, turn: number): Fraction {
  switch (turn) {
    case 90: return { x: 1 - p.y, y: p.x };
    case 180: return { x: 1 - p.x, y: 1 - p.y };
    case 270: return { x: p.y, y: 1 - p.x };
    default: return p;
  }
}

export const quarterTurn = (angle: number): number => ((Math.round(angle / 90) * 90) % 360 + 360) % 360;

/** The page's /Rotate (0, 90, 180 or 270), or 0 when Plot can't read it. */
export async function pageTurn(bytes: Uint8Array | undefined, index: number): Promise<number> {
  if (!bytes) return 0;
  try {
    const pdf = await loadBroughtPdf(bytes);
    return index >= 0 && index < pdf.getPageCount() ? quarterTurn(pdf.getPage(index).getRotation().angle) : 0;
  } catch {
    return 0;
  }
}

/**
 * The turn of the plan a Sheet already holds. A walk's spots land by it, not by the turn of the page in a file sent
 * later: someone may have turned the page in Walkthru since, and the plan here still shows the way it came in.
 */
export async function placedTurn(sheet: Sheet): Promise<number | undefined> {
  const held = sheet.viewport.underlay?.source;
  return held?.kind === "pdf" ? pageTurn(decodeUnderlayBytes(held.bytesBase64), held.page - 1) : undefined;
}

/**
 * The turn of each page Walkthru or Survey made, by page id: the turn of the plan on the Sheet the job made from it, else the page PDF's
 * in the job file, as the import reads it. `named`: the pages as this job names them (walk-own-pages.ts). A page whose PDF the file leaves out is 0. Pages Plot printed are left out.
 */
export async function walkPageTurns(bytes: Uint8Array, sheets: readonly Sheet[] = [], named: readonly NamedPage[] = []): Promise<Map<string, number>> {
  const turns = new Map<string, number>();
  const names = new Map(named.map((page) => [clean(page.pageId), page]));
  let files: Record<string, Uint8Array>;
  try {
    files = unzipJobFile(bytes);
  } catch (error) {
    if (error instanceof ArchiveLimitError) throw error;
    return turns;
  }
  const raw = files["package.json"];
  if (!raw) return turns;
  let pkg: { sourceApp?: string; pages?: readonly NamedPage[] };
  try {
    pkg = JSON.parse(strFromU8(raw));
  } catch {
    return turns;
  }
  for (const page of pkg.pages ?? []) {
    const app = page.source?.app ?? pkg.sourceApp;
    if (app !== "walkthru" && app !== "survey") continue;
    const index = Number.isInteger(page.pageIndex) ? page.pageIndex! : 0;
    const known = names.get(clean(page.pageId)) ?? page;
    const key = walkPageKey(known, known.source?.app ?? app);
    const sheet = key ? sheets.find((one) => one.suitePage === key) : undefined;
    turns.set(clean(page.pageId), (sheet && await placedTurn(sheet)) ?? await pageTurn(files[clean(page.file)], index));
  }
  return turns;
}

/**
 * Assign a unique shared id within this walk file. Walkthru's Duplicate page used to copy a Node with the
 * same `suiteId` and a new `nativeId` (#578): checking `alreadyHere` against earlier items in the same file
 * skipped the second item even in an empty job. Keeping the first id and giving a duplicate a deterministic
 * id preserves both items on their pages and still recognizes both as already here on a second import.
 */
export function distinctWalkSuiteId(raw: string, item: { readonly pageId?: string; readonly source?: { readonly nativeId?: string } }, used: Set<string>): string {
  if (!raw) return "";
  if (!used.has(raw)) {
    used.add(raw);
    return raw;
  }
  const hint = clean(item.source?.nativeId) || clean(item.pageId);
  let candidate = hint ? `${raw}:${hint}` : `${raw}:2`;
  let n = 2;
  while (used.has(candidate)) {
    n += 1;
    candidate = hint ? `${raw}:${hint}:${n}` : `${raw}:${n}`;
  }
  used.add(candidate);
  return candidate;
}
