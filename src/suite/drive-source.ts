/**
 * What the file window (vendor/survey-feel/fileBrowser.js, KAL-1082) lists in
 * Plot: OneDrive and SharePoint straight from the browser, and Google Drive
 * through the Kal Voe account. Survey and Walkthru read both from the server
 * (Survey's driveSource.js); the places and their words are the same here.
 */
import type { FileList, FilePlace, FileProblem, FileRow, FileSource, FileStep } from "../vendor/survey-feel/fileBrowser.js";
import type { KeptLists } from "../vendor/survey-feel/keptLists.js";
import { DRIVE_JOB_FILES, DRIVE_PLAN_FILES } from "./drive-files.ts";
import { isGoogleSheet, listGoogleFiles, needsConnect, type GoogleFile } from "./google-drive.ts";
import { DriveError, realItem, type DriveItem, type MicrosoftDrive } from "./microsoft-drive.ts";

export type FileUse = "home" | "import" | "excel-link";
export type FilePick = { drive: "microsoft"; driveId: string; itemId: string } | { drive: "google"; file: GoogleFile };

const PLANS = ["pdf", "dxf", "dwg", "svg", "png", "jpg", "jpeg", "xlsx", "xls", "csv", "vsdx"];
const ENDINGS: Record<FileUse, readonly string[]> = { home: [...PLANS, "kvjob"], import: PLANS, "excel-link": ["xlsx"] };
const KINDS: Record<string, string> = { dxf: "cad", dwg: "cad", svg: "picture", png: "picture", jpg: "picture", jpeg: "picture", xlsx: "excel", xls: "excel", csv: "csv", vsdx: "visio", kvjob: "job" };

/** What each window lists. A Kal Voe job makes a new document, so only Home opens one (#893). */
export function opensHere(use: FileUse, name: string): boolean {
  if (use === "excel-link") return /\.xlsx$/i.test(name);
  return DRIVE_PLAN_FILES.test(name) || (use === "home" && DRIVE_JOB_FILES.test(name));
}

const kindOf = (name: string) => KINDS[/\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? ""] ?? "pdf";
const problem = (message: string, kind?: FileProblem["kind"], more?: Partial<FileProblem>): FileProblem => Object.assign(new Error(message), { ...(kind ? { kind } : {}), ...more });
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { numeric: true });
type Row = FileRow<FilePick>;

/** The two folders a file is in, from its web address: "Shared Documents › Drawings". */
export function placeWords(webUrl: string | undefined): string {
  try {
    return new URL(webUrl ?? "").pathname.split("/").filter(Boolean).map(decodeURIComponent).slice(0, -1).slice(-2).join(" › ");
  } catch {
    return "";
  }
}

/** One item as a row, or null for a file no window of Plot's opens. */
function rowOf(entry: DriveItem, inDrive: string, withPlace = false): Row | null {
  const item = realItem(entry);
  const driveId = item.parentReference?.driveId ?? inDrive;
  if (!item.id || !item.name) return null;
  const id = `${driveId}/${item.id}`;
  if (item.folder) return { id, name: item.name, kind: "folder", step: { folder: JSON.stringify([driveId, item.id]) } };
  if (!opensHere("home", item.name)) return null;
  const where = withPlace ? placeWords(item.webUrl) : "";
  return {
    id, name: item.name, kind: kindOf(item.name), ...(where ? { where } : {}),
    ...(item.lastModifiedDateTime ? { at: item.lastModifiedDateTime } : {}), ...(item.size ? { size: item.size } : {}),
    open: { drive: "microsoft", driveId, itemId: item.id },
  };
}

const googleRow = (file: GoogleFile): Row => ({
  id: file.id, name: file.name, kind: isGoogleSheet(file) ? "sheet" : kindOf(file.name),
  ...(file.modifiedTime ? { at: file.modifiedTime } : {}), ...(Number(file.size) ? { size: Number(file.size) } : {}),
  open: { drive: "google", file: { id: file.id, name: file.name, mimeType: file.mimeType } },
});

/** Folders first, each part by name. */
function inOrder(rows: readonly (Row | null)[]): Row[] {
  const all = rows.filter((row) => row !== null);
  return [...all.filter((row) => row.step).sort(byName), ...all.filter((row) => !row.step).sort(byName)];
}

/** `all` is every file Plot opens anywhere; `rows` those this window opens. The first is kept, so every window shares it. */
type Answer = FileList<FilePick> & { all?: Row[] };
const shows = (use: FileUse) => (row: Row): boolean => !row.open || (row.open.drive === "google" && isGoogleSheet(row.open.file)) || opensHere(use, row.name);

const shared = new WeakMap<KeptLists, Map<FileUse, KeptLists>>();
/** The account's kept lists, as one window shows them. */
export function keptFor(kept: KeptLists, use: FileUse): KeptLists {
  const views = shared.get(kept) ?? new Map<FileUse, KeptLists>();
  shared.set(kept, views);
  const known = views.get(use);
  if (known) return known;
  const cut = <L extends { rows: unknown[] }>(list: L): L => ({ ...list, rows: (list.rows as Row[]).filter(shows(use)) });
  const view: KeptLists = {
    ...kept,
    get: <R>(key: string) => { const list = kept.get<R>(key); return list && cut(list); },
    put: (key, { all, ...value }: { rows: readonly unknown[]; all?: readonly unknown[] }) => kept.put(key, { ...value, rows: all ?? value.rows }),
    all: <R>(prefix?: string) => kept.all<R>(prefix).map(cut),
  };
  views.set(use, view);
  return view;
}

/** How far to look for a file Plot opens among Google's newest. */
const GOOGLE_PAGES = 5;

export type DriveSourceOptions = {
  drive: MicrosoftDrive;
  use: FileUse;
  /** Null: no Kal Voe account, so no Google Drive. `linked`: false when the account has no Google sign-in. */
  google: { linked: () => boolean | null; forget: () => void; list?: typeof listGoogleFiles } | null;
};

export function driveSource({ drive, use, google }: DriveSourceOptions): FileSource<FilePick> {
  const excel = use === "excel-link";
  const answer = (all: Row[], more = false): Answer => ({ all, rows: all.filter(shows(use)), ...(more ? { more: true } : {}) });
  const personal = async () => (await drive.myDrive().catch(() => null))?.driveType === "personal";

  /** Microsoft's refusals as the window's own. */
  const microsoft = async <T>(work: () => Promise<T>): Promise<T> => {
    try {
      return await work();
    } catch (error) {
      if (error instanceof DriveError && error.status === 401) throw problem(error.message, "connect", { again: /ended|expired/.test(error.message) });
      throw error;
    }
  };

  const sites = async (): Promise<Answer> => {
    try {
      return answer((await drive.listSharePointSites()).map((site): Row => ({ id: site.id, name: site.displayName || site.name, kind: "site", step: { site: site.id } })).sort(byName));
    } catch (error) {
      if (error instanceof DriveError && error.status !== 401 && await personal()) throw problem("SharePoint comes with a work or school Microsoft account.", "none");
      throw error;
    }
  };

  const load = async (step: FileStep): Promise<Answer> => {
    if (step.site) return answer((await drive.listSiteDrives(step.site)).map((library): Row => ({ id: library.id, name: library.name, kind: "folder", step: { folder: JSON.stringify([library.id]) } })).sort(byName));
    if (step.folder) {
      const [driveId, itemId] = JSON.parse(step.folder) as [string, string?];
      return answer(inOrder((await drive.listDriveChildren(driveId || null, itemId)).map((item) => rowOf(item, driveId))));
    }
    if (step.id?.startsWith("recent")) {
      const items = await drive.recentFiles(ENDINGS[excel ? use : "home"]);
      if (!items) throw problem("Microsoft keeps no list of recent files for a home account. Look in My OneDrive.", "none");
      return answer(items.map((item) => rowOf(item, "", true)).filter((row) => row !== null));
    }
    if (step.id === "shared") {
      const { items, more } = await drive.sharedItems();
      const rows = items.map((item) => rowOf(item, "", true)).filter((row) => row !== null);
      return answer([...rows.filter((row) => row.step).sort(byName), ...rows.filter((row) => !row.step)], more);
    }
    if (step.id === "sites") return sites();
    try {
      return answer(inOrder((await drive.listMyDrive()).map((item) => rowOf(item, ""))));
    } catch (error) {
      if (error instanceof DriveError && error.status === 404) throw problem("Your Microsoft account has no OneDrive. Look in Shared with me or SharePoint, or paste a link.", "none");
      throw error;
    }
  };

  const googleList = async (search?: string): Promise<Answer> => {
    if (google?.linked() === false) throw problem("Connect Google to see your Google Drive files.", "connect");
    const rows: Row[] = [];
    let cursor: string | undefined;
    try {
      // A page can hold only files Plot does not open; look a few pages on before saying there are none.
      for (let page = 0; page < GOOGLE_PAGES && !rows.length && (!page || cursor); page += 1) {
        const next = await (google?.list ?? listGoogleFiles)(cursor, search ? { search } : {});
        rows.push(...next.files.map(googleRow));
        cursor = next.cursor;
      }
    } catch (error) {
      if (!needsConnect(error)) throw error;
      google?.forget();
      throw problem((error as Error).message, "connect", { again: (error as { code?: string }).code === "reconnect" });
    }
    return answer(rows, Boolean(cursor));
  };

  const places: FilePlace[] = [
    { id: excel ? "recent-excel" : "recent", name: "Recent", icon: "recent", drive: "microsoft", empty: "The files you change in OneDrive and SharePoint show here." },
    { id: "mine", name: "My OneDrive", icon: "onedrive", drive: "microsoft" },
    { id: "shared", name: "Shared with me", icon: "shared", drive: "microsoft", empty: "Files other people share with you show here." },
    { id: "sites", name: "SharePoint", icon: "sharepoint", drive: "microsoft", empty: "Your SharePoint and Teams sites show here." },
    ...(google && !excel ? [{ id: "google", name: "Google Drive", icon: "google", drive: "google", empty: "Files already shared with your Kal Voe apps show here. For another one, download it from Google Drive and choose it from this device." }] : []),
  ];
  return {
    places,
    load: (step) => (step.drive === "google" ? googleList() : microsoft(() => load(step))),
    async search(text, where) {
      if (where === "google") return googleList(text);
      const items = await microsoft(() => drive.searchFiles(text, ENDINGS[use]));
      return { rows: items.map((item) => rowOf(item, "", true)).filter((row) => row !== null) };
    },
    async link(url) {
      if (/^https:\/\/(docs|drive)\.google\.com\//i.test(url)) throw problem("Google Drive links do not open here.");
      const item = await microsoft(() => drive.resolveShareLink(url));
      const row = rowOf(item, "", true);
      if (!row || !shows(use)(row)) throw problem(excel ? "That link is not an Excel workbook (.xlsx)." : `Plot can't open ${realItem(item).name || "that file"}.`);
      return row;
    },
  };
}
