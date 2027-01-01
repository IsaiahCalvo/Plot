import { LAYER_FIELD_MARKS } from "./layers.ts";
import type { PlotDocument } from "./model.ts";
import { allSheets } from "./sheet.ts";
import { sheetKeys } from "./sheet-keys.ts";
import { deviceSuiteId } from "./device.ts";
import { walkPageKey } from "./walk-page.ts";
import { walkMemory } from "./walk-record.ts";

/**
 * A walk made from this very job (KAL-1055): each plan in Walkthru names the page of the job it is (`cameFrom`). Those
 * pages are this job's own Sheets, so what the walk says of them goes on those Sheets. They came in as new drawings
 * before, a printed Sheet inside each one, and took every device along.
 */

type CameFrom = { readonly app?: string; readonly jobId?: string; readonly nativeId?: string; readonly part?: string };
type Page = { readonly pageId?: string; readonly source?: { readonly app?: string; readonly nativeId?: string }; readonly cameFrom?: CameFrom; /** What Survey called this page in the versions of the drawing before this one. */ readonly earlier?: unknown; readonly ownSheet?: string; readonly ownSheetGone?: true };
type Item = { readonly suiteId?: string; readonly pageId?: string; readonly tag?: unknown; readonly walkTag?: unknown; readonly notes?: unknown };
type Package = { readonly sourceApp?: string; readonly job?: { readonly suiteJobId?: string }; readonly pages?: readonly Page[]; readonly items?: readonly Item[]; readonly annotations?: readonly unknown[] };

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

const WALK_PAGE = /^walkthru:/;
const BLANK_LINES = /\n\s*\n/;

/**
 * What Survey may have called this job before: a drawing in no Project is a job of its own, under the id of the
 * version in use, so a new version comes as a job of another name (KAL-1055). The job's own id first, then older ones.
 */
export function surveyJobIds(pkg: { readonly job?: { readonly suiteJobId?: string }; readonly pages?: readonly { readonly source?: { readonly app?: string; readonly nativeId?: string }; readonly earlier?: unknown }[] }): readonly string[] {
  const id = clean(pkg.job?.suiteJobId);
  if (!id) return [];
  const documentOf = (page: unknown) => { const name = clean(page) ?? ""; return name.slice(0, Math.max(0, name.lastIndexOf(":"))); };
  const before = (pkg.pages ?? []).filter((page) => page.source?.app === "survey" && documentOf(page.source.nativeId) === id)
    .flatMap((page) => (Array.isArray(page.earlier) ? page.earlier.map(documentOf) : []));
  return [...new Set([id, ...before.filter(Boolean)])];
}

/**
 * The crew uploaded a new version of a drawing they sent before (KAL-1055). The version has an id of its own, so each
 * page goes by the name its Page here was made with.
 */
function withEarlierPages<P extends Package>(document: PlotDocument, pkg: P): P {
  if (!pkg.pages?.some((page) => Array.isArray(page.earlier))) return pkg;
  const memory = walkMemory(document, "");
  const known = new Set([...memory.pages.keys(), ...allSheets(document).flatMap((sheet) => sheet.suitePage ?? [])]);
  const taken = new Set(pkg.pages.map((page) => walkPageKey(page, "survey")));
  const pages = pkg.pages.map((page) => {
    if (page.source?.app !== "survey" || !Array.isArray(page.earlier) || known.has(walkPageKey(page, "survey") ?? "")) return page;
    const was = page.earlier.map(clean).find((id) => id && known.has(`survey:${id}`) && !taken.has(`survey:${id}`));
    if (!was) return page;
    taken.add(`survey:${was}`);
    return { ...page, source: { ...page.source, nativeId: was } };
  });
  return { ...pkg, pages };
}

/**
 * A Survey file of drawings that came from a walk this job has too (KAL-1055): each page goes by the walk's name for
 * it, and each mark by the walk's id, so it is read as that walk sent again. Without it every page came in twice and
 * took its devices along. Survey says which page of the walk a drawing is; one from before it did is known by its
 * devices, when more of them are on one Page here than on any other.
 */
function withWalkPages<P extends Package>(document: PlotDocument, pkg: P): P {
  const own = (pkg.pages ?? []).filter((page) => page.source?.app === "survey");
  const sheets = new Map(allSheets(document).flatMap((sheet) => (sheet.suitePage ? [[sheet.suitePage, sheet.id] as const] : [])));
  if (!own.length || !document.walks?.length && !sheets.size) return pkg;
  const memory = walkMemory(document, "");
  const known = (key: string): boolean => WALK_PAGE.test(key) && (sheets.has(key) || memory.pages.has(key));
  const startedAs = new Map([...memory.fromSurvey].map(([key, nativeId]) => [nativeId, key]));
  const keyOfSheet = new Map([...sheets].map(([key, id]) => [id, key]));
  const sheetOfDevice = new Map(document.devices.map((device) => [deviceSuiteId(device), device.placement.kind === "placed" ? device.placement.sheetId : ""]));
  const taken = new Set<string>();
  const names = new Map<string, string>();
  const name = (page: Page, key: string | undefined): boolean => {
    if (!key || taken.has(key) || !known(key)) return false;
    taken.add(key);
    names.set(clean(page.pageId), key.slice("walkthru:".length));
    return true;
  };
  const left = own.filter((page) => {
    const was = walkPageKey(page, "survey");
    // This drawing made its own Page here before.
    if (!was || sheets.has(was) || memory.pages.has(was)) return false;
    return !name(page, page.cameFrom?.app === "walkthru" ? `walkthru:${clean(page.cameFrom.nativeId)}` : startedAs.get(clean(page.source?.nativeId)));
  });
  const counts = left.flatMap((page) => {
    const on = new Map<string, number>();
    for (const item of pkg.items ?? []) {
      const key = clean(item.pageId) === clean(page.pageId) ? keyOfSheet.get(sheetOfDevice.get(clean(item.suiteId)) ?? "") : undefined;
      if (key && WALK_PAGE.test(key)) on.set(key, (on.get(key) ?? 0) + 1);
    }
    const [first, second] = [...on].sort((a, b) => b[1] - a[1]);
    return first && first[1] > (second?.[1] ?? 0) ? [{ page, key: first[0], count: first[1] }] : [];
  });
  for (const { page, key } of counts.sort((a, b) => b.count - a.count)) name(page, key);
  if (!names.size) return pkg;
  const annotations = pkg.annotations?.map((raw) => {
    const mark = raw as { readonly pageId?: unknown; readonly cameFrom?: CameFrom } | null;
    const id = mark?.cameFrom?.app === "walkthru" ? clean(mark.cameFrom.nativeId) : "";
    return id && names.has(clean(mark?.pageId)) ? { ...mark, id } : raw;
  });
  const items = pkg.items?.map((item) => {
    if (!names.has(clean(item.pageId))) return item;
    // Survey puts a blank line between two notes of the walk.
    const was = memory.devices.get(clean(item.suiteId))?.note;
    const notes = was && !BLANK_LINES.test(was) && typeof item.notes === "string" ? { notes: item.notes.split(BLANK_LINES).join("\n") } : {};
    return { ...item, ...(typeof item.walkTag === "string" ? { tag: item.walkTag } : {}), ...notes };
  });
  return {
    ...pkg,
    ...(items ? { items } : {}),
    pages: pkg.pages!.map((page) => (names.has(clean(page.pageId)) ? { ...page, source: { app: "walkthru", nativeId: names.get(clean(page.pageId))! } } : page)),
    ...(annotations ? { annotations } : {}),
  };
}

/**
 * The walk's file with this job's own pages and marks named as this job names them. A page whose Sheet was deleted here
 * stays the walk's and says so (`ownSheetGone`), as does a mark that was deleted here (`goneHere`).
 */
export async function withOwnPages<P extends Package>(document: PlotDocument, pkg: P): Promise<P> {
  if (pkg.sourceApp === "survey") return withWalkPages(document, withEarlierPages(document, pkg));
  if (pkg.sourceApp !== "walkthru" || !pkg.pages?.some((page) => page.cameFrom?.app === "plot" && page.cameFrom.jobId === document.project.id)) return pkg;
  const sheets = new Map(allSheets(document).map((sheet) => [sheet.id, sheet]));
  // The walk names a Page by its key, which its number may have moved on from since (sheet-keys.ts).
  const ids = new Map([...sheetKeys([...sheets.values()])].map(([id, key]) => [key, id]));
  const own = new Map<string, string>();
  const pages = pkg.pages.map((page) => {
    const from = page.cameFrom;
    const key = clean(from?.nativeId);
    if (from?.app !== "plot" || from.jobId !== document.project.id || !key) return page;
    const id = ids.get(key);
    if (!id) return { ...page, ownSheetGone: true as const };
    own.set(clean(page.pageId), id);
    // Only the plan came: its spots are the plan's, as in any walk. Else they are the printed page's, as Plot sent them.
    return from.part === "plan" ? { ...page, ownSheet: id } : { ...page, ownSheet: id, source: { app: "plot", nativeId: key } };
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
