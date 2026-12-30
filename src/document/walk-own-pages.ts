import { LAYER_FIELD_MARKS } from "./layers.ts";
import type { PlotDocument } from "./model.ts";
import { allSheets } from "./sheet.ts";

/**
 * A walk made from this very job (KAL-1055): each plan in Walkthru names the page of the job it is (`cameFrom`). Those
 * pages are this job's own Sheets, so what the walk says of them goes on those Sheets. They came in as new drawings
 * before, a printed Sheet inside each one, and took every device along.
 */

type CameFrom = { readonly app?: string; readonly jobId?: string; readonly nativeId?: string; readonly part?: string };
type Page = { readonly pageId?: string; readonly source?: { readonly app?: string; readonly nativeId?: string }; readonly cameFrom?: CameFrom; readonly ownSheet?: string; readonly ownSheetGone?: true };
type Package = { readonly sourceApp?: string; readonly job?: { readonly suiteJobId?: string }; readonly pages?: readonly Page[]; readonly annotations?: readonly unknown[] };

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
/** Walkthru sends a mark the eraser cut as pieces, each named after the mark. */
const wholeMarkId = (id: string): string => id.replace(/:(?:run|outline):\d+$/, "");
const BROUGHT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** The id Walkthru gives a mark of a job file: the same words and hash as its `broughtMarkId`, so change both or neither. */
export async function broughtMarkId(walkId: string, markId: string): Promise<string> {
  const words = new TextEncoder().encode(["kalvoe-mark", walkId, markId].join("\u001f"));
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", words)).slice(0, 16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x80;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

/**
 * The walk's file with this job's own pages and marks named as this job names them. A page whose Sheet was deleted here
 * stays the walk's and says so (`ownSheetGone`), as does a mark that was deleted here (`goneHere`).
 */
export async function withOwnPages<P extends Package>(document: PlotDocument, pkg: P): Promise<P> {
  if (pkg.sourceApp !== "walkthru" || !pkg.pages?.some((page) => page.cameFrom?.app === "plot" && page.cameFrom.jobId === document.project.id)) return pkg;
  const sheets = new Map(allSheets(document).map((sheet) => [sheet.id, sheet]));
  const own = new Map<string, string>();
  const pages = pkg.pages.map((page) => {
    const from = page.cameFrom;
    const id = clean(from?.nativeId);
    if (from?.app !== "plot" || from.jobId !== document.project.id || !id) return page;
    if (!sheets.has(id)) return { ...page, ownSheetGone: true as const };
    own.set(clean(page.pageId), id);
    // Only the plan came: its spots are the plan's, as in any walk. Else they are the printed page's, as Plot sent them.
    return from.part === "plan" ? { ...page, ownSheet: id } : { ...page, ownSheet: id, source: { app: "plot", nativeId: id } };
  });
  const walkId = clean(pkg.job?.suiteJobId);
  const named = new Map<string, string>();
  for (const sheetId of new Set(own.values())) {
    const sheet = sheets.get(sheetId)!;
    const ids = new Set([...sheet.shapes.filter((shape) => shape.layerId === LAYER_FIELD_MARKS).map((shape) => shape.id), ...Object.keys(sheet.fieldMarks ?? {})]);
    for (const id of ids) named.set(await broughtMarkId(walkId, id), id);
  }
  const annotations = pkg.annotations?.map((raw) => {
    const mark = raw as { readonly id?: unknown; readonly pageId?: unknown } | null;
    const id = wholeMarkId(clean(mark?.id));
    if (!own.has(clean(mark?.pageId)) || !BROUGHT_ID.test(id)) return raw;
    const here = named.get(id);
    return here ? { ...mark, id: here } : { ...mark, goneHere: true };
  });
  return { ...pkg, pages, ...(annotations ? { annotations } : {}) };
}
