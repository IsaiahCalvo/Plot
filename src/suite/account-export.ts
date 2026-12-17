/**
 * "Download my data" (Settings > General > Account, KAL-907, Survey is the
 * standard). Survey, Walkthru and Plot are one Kal Voe account on one
 * database, so Plot calls the same export Survey's and Walkthru's rows do:
 * Survey's `export-account` edge function returns every row the person owns
 * (Survey's tables, their Walkthru tables under "walkthru" and their Plot
 * tables under "plot") plus one-hour links to their stored files: Survey's
 * and Walkthru's in Storage, and their Plot job files in R2 (bucket
 * plot-files). This zips both on the device, so no file passes through the
 * function, and adds the jobs saved in this browser (what "Download my jobs
 * as a file" saves) under "Plot jobs on this device/", so nothing is lost.
 *
 * It mirrors Survey's src/services/accountExport.js and Walkthru's
 * packages/shared/src/account-export.ts, with Plot's own ZIP library (fflate).
 */
import { strToU8, zipSync, type Zippable } from "fflate";

export const ACCOUNT_EXPORT_FUNCTION = "export-account";

// Survey's words (src/services/accountExport.js).
export const ACCOUNT_EXPORT_ERROR_TEXT: Readonly<Record<number, string>> = {
  401: "You were signed out. Sign in again, then download your data.",
  403: "Your data can't be downloaded from a connected agent. Sign in yourself to download it.",
  500: "Your data couldn't be gathered. Try again in a minute.",
};
export const ACCOUNT_EXPORT_NETWORK_ERROR_TEXT = "We couldn't reach the server. Check your connection and try again.";
/** Survey's fallback when a failure carries no words (AccountSettings handleDownloadMyData). */
export const ACCOUNT_EXPORT_FAILED = "Your data couldn't be downloaded.";

/** The row, in Survey's words, listing what Plot's ZIP holds. */
export const YOUR_DATA_ROW = {
  title: "Your data",
  hint: "One ZIP file with your Plot jobs and the jobs saved in this browser, your Survey documents, annotations, issues, survey photos and audio, your Walkthru walks, and account details.",
  button: "Download my data",
} as const;

/** `source: "r2"` marks a Plot job file: its link is signed for R2's own host. */
export type ExportFile = { bucket: string; path: string; url: string | null; source?: string; job_id?: string };
type Row = Record<string, unknown>;
export type ExportManifest = {
  format: 1;
  exported_at: string;
  account: { id: string; email?: string | null; created_at?: string | null };
  links_expire_in_seconds?: number;
  tables: Record<string, unknown> & { walkthru?: Record<string, Row[]>; plot?: Record<string, Row[]> };
  files: ExportFile[];
};

/** What Plot hands in: supabase-js's functions client (`client.functions`). */
export type ExportFunctionsClient = {
  invoke: (name: string, options: { body: Record<string, unknown> }) => Promise<{ data: unknown; error: unknown }>;
};

export type ExportProgress = { done: number; total: number };

/** The part of fetch the export uses. */
export type ExportFetch = (url: string) => Promise<{ ok: boolean; status: number; arrayBuffer: () => Promise<ArrayBuffer> }>;

/** The jobs saved in this browser, as "Download my jobs as a file" saves them: one file. */
export type DeviceJobsFile = { name: string; data: string | Uint8Array };

/** The button's words while it works (Survey's). */
export function exportButtonLabel(progress: ExportProgress | null): string {
  if (!progress) return YOUR_DATA_ROW.button;
  return progress.total ? `Downloading files ${progress.done} of ${progress.total}…` : "Gathering your data…";
}

/** The function signs links with the host it sees Supabase at; fetch them from the app's own. */
export function rebaseStorageLink(url: string | null, base: string | null | undefined): string | null {
  if (!url || !base) return url;
  try {
    const link = new URL(url);
    return new URL(`${link.pathname}${link.search}`, base).href;
  } catch {
    return url;
  }
}

function storageBaseFor(client: ExportFunctionsClient, storageBase?: string | null) {
  if (storageBase) return String(storageBase).replace(/\/+$/, "");
  // supabase-js keeps the functions URL on the client (not part of its typed surface).
  return String((client as { url?: unknown }).url || "").replace(/\/functions\/v1\/?$/, "");
}

export async function requestAccountExport(
  client: ExportFunctionsClient,
  { storageBase }: { storageBase?: string | null } = {},
): Promise<ExportManifest> {
  const { data, error } = await client.invoke(ACCOUNT_EXPORT_FUNCTION, { body: {} });
  if (error) {
    // supabase-js FunctionsHttpError carries the Response as `context`.
    const status = (error as { context?: { status?: unknown } } | null)?.context?.status;
    if (typeof status === "number") {
      const mapped = new Error(ACCOUNT_EXPORT_ERROR_TEXT[status] ?? ACCOUNT_EXPORT_ERROR_TEXT[500]) as Error & { status?: number };
      mapped.status = status;
      throw mapped;
    }
    throw new Error(ACCOUNT_EXPORT_NETWORK_ERROR_TEXT);
  }
  const manifest = data as ExportManifest | null;
  if (!manifest || manifest.format !== 1 || !Array.isArray(manifest.files)) throw new Error(ACCOUNT_EXPORT_ERROR_TEXT[500]);
  const base = storageBaseFor(client, storageBase);
  // R2 links (Plot job files) are signed for R2's own host: kept as they are.
  return {
    ...manifest,
    files: manifest.files.map((file) => (file.source === "r2" ? file : { ...file, url: rebaseStorageLink(file.url, base) })),
  };
}

// Windows and macOS refuse some characters in file names; zips keep "/" as a folder.
const safeName = (value: unknown, fallback: string) => {
  // eslint-disable-next-line no-control-regex
  const cleaned = String(value ?? "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim();
  return cleaned.slice(0, 120) || fallback;
};

function uniquePath(taken: Set<string>, path: string) {
  if (!taken.has(path)) {
    taken.add(path);
    return path;
  }
  const dot = path.lastIndexOf(".");
  const [stem, ext] = dot > path.lastIndexOf("/") ? [path.slice(0, dot), path.slice(dot)] : [path, ""];
  for (let n = 2; ; n += 1) {
    const candidate = `${stem} (${n})${ext}`;
    if (!taken.has(candidate)) {
      taken.add(candidate);
      return candidate;
    }
  }
}

const rows = (value: unknown): Row[] => (Array.isArray(value) ? (value as Row[]) : []);

export const DEVICE_JOBS_FOLDER = "Plot jobs on this device";

/**
 * Where each stored file goes in the zip: Plot's jobs by project and job
 * name, Walkthru's files by walk, Survey's PDFs by project and its media by
 * document (as Survey's and Walkthru's exports do).
 */
export function planExportPaths(manifest: ExportManifest, reserved: readonly string[] = []): (ExportFile & { zipPath: string })[] {
  const documents = rows(manifest.tables?.documents);
  const projects = new Map(rows(manifest.tables?.projects).map((p) => [p.id, p]));
  const docByPath = new Map(documents.filter((d) => d.file_path).map((d) => [d.file_path, d]));
  const docById = new Map(documents.map((d) => [String(d.id), d]));
  const walks = new Map(rows(manifest.tables?.walkthru?.walkthroughs).map((w) => [String(w.id), w]));
  const plotJobByKey = new Map(rows(manifest.tables?.plot?.jobs).filter((j) => j.file_key).map((j) => [j.file_key, j]));
  const taken = new Set<string>(reserved);

  return manifest.files.map((file) => {
    const plotJob = file.bucket === "plot-files" ? plotJobByKey.get(file.path) : null;
    if (plotJob) {
      const folder = safeName(plotJob.project_name || projects.get(plotJob.project_id)?.name, "Project");
      const name = safeName(plotJob.name, String(plotJob.id)).replace(/(\.plt)?$/i, ".plt");
      return { ...file, zipPath: uniquePath(taken, `Plot jobs/${folder}/${name}`) };
    }
    if (file.bucket === "walkthrough-assets") {
      // <user>/walkthroughs/<walk>/<kind>/<file>, or <user>/<anything else>.
      const [, area, walkId, ...rest] = file.path.split("/");
      if (area === "walkthroughs" && walkId && rest.length) {
        const walk = walks.get(walkId);
        const folder = safeName(walk?.name ?? walk?.title, walkId);
        const leaf = rest.map((part) => safeName(part, "file")).join("/");
        return { ...file, zipPath: uniquePath(taken, `Walkthru files/${folder}/${leaf}`) };
      }
      const after = file.path.split("/").slice(1).map((part) => safeName(part, "file")).join("/");
      return { ...file, zipPath: uniquePath(taken, `Walkthru files/${after || safeName(file.path, "file")}`) };
    }
    const doc = file.bucket === "documents" ? docByPath.get(file.path) : null;
    if (doc) {
      const folder = projects.get(doc.project_id)?.name;
      const name = safeName(doc.name, String(doc.id)).replace(/(\.pdf)?$/i, ".pdf");
      const where = folder ? `Survey documents/${safeName(folder, "Project")}/${name}` : `Survey documents/${name}`;
      return { ...file, zipPath: uniquePath(taken, where) };
    }
    if (file.bucket === "survey-media") {
      const [docId = "", marker, leaf] = file.path.split("/");
      const docName = safeName(String(docById.get(docId)?.name ?? "").replace(/\.pdf$/i, ""), docId);
      return { ...file, zipPath: uniquePath(taken, `Survey media/${docName}/${safeName(marker, "marker")}/${safeName(leaf, "file")}`) };
    }
    return { ...file, zipPath: uniquePath(taken, `Other files/${file.bucket}/${file.path}`) };
  });
}

const README = (manifest: ExportManifest, deviceJobs: boolean) => `Your Kal Voe account data, downloaded from Plot ${manifest.exported_at}.

data.json          Every record of yours. Your Plot jobs, labels and opens
                   are under "plot", and your Walkthru walkthroughs, floors
                   and plans, nodes, notes, recordings, transcripts, photos,
                   markups, templates, share links and your Walkthru profile
                   under "walkthru", by table. Your Survey projects,
                   documents, markups, spaces, survey sessions, issues and
                   comments, and your account, plan, connected services,
                   agents and usage are beside them. Sign-in and share-link
                   tokens are left out.
Plot jobs/         The Plot job files (.plt) in your projects, in folders by
                   project.
${deviceJobs ? `${DEVICE_JOBS_FOLDER}/
                   The jobs saved in this browser, as one file (the same
                   file "Download my jobs as a file" saves).
` : ""}Walkthru files/    Your plans, photos, audio and other walk files, by walkthrough.
Survey documents/  Your Survey PDFs, in folders by project.
Survey media/      Photos, video and audio from Survey markers, by document.
Other files/       Anything else stored for your account.
`;

// Each zip is built in memory before it is saved, so a big account is split
// into parts a browser can hold (Survey's size).
export const EXPORT_PART_BYTES = 250 * 1024 * 1024;

const finish = (entries: Zippable) => zipSync(entries, { level: 6 });

export type BuildAccountExportOptions = {
  fetchImpl?: ExportFetch;
  onProgress?: (progress: ExportProgress) => void;
  onPart: (bytes: Uint8Array, index: number) => void | Promise<void>;
  partBytes?: number;
  /** The jobs saved in this browser; null when there are none to add. */
  deviceJobs?: DeviceJobsFile | null;
};

/**
 * Build the export as one or more zips, handing each to `onPart(bytes, index)`
 * as soon as it is full. Part 1 holds README.txt, data.json and the jobs saved
 * in this browser; files that fail to download are listed in errors.txt in the
 * last part rather than stopping the export.
 */
export async function buildAccountExportZips(
  manifest: ExportManifest,
  { fetchImpl, onProgress, onPart, partBytes = EXPORT_PART_BYTES, deviceJobs = null }: BuildAccountExportOptions,
): Promise<{ parts: number; failures: string[] }> {
  const fetchFile: ExportFetch = fetchImpl ?? ((url) => globalThis.fetch(url));
  let zip: Zippable = {};
  zip["README.txt"] = strToU8(README(manifest, Boolean(deviceJobs)));
  zip["data.json"] = strToU8(JSON.stringify({
    exported_at: manifest.exported_at,
    account: manifest.account,
    ...manifest.tables,
    files: manifest.files.map(({ bucket, path }) => ({ bucket, path })),
  }, null, 2));
  let held = 0;
  const reserved: string[] = [];
  if (deviceJobs) {
    const where = `${DEVICE_JOBS_FOLDER}/${safeName(deviceJobs.name, "plot-jobs.json")}`;
    const bytes = typeof deviceJobs.data === "string" ? strToU8(deviceJobs.data) : deviceJobs.data;
    zip[where] = bytes;
    held += bytes.length;
    reserved.push(where);
  }
  let parts = 0;

  const planned = planExportPaths(manifest, reserved);
  const failures: string[] = [];
  for (const [index, file] of planned.entries()) {
    onProgress?.({ done: index, total: planned.length });
    try {
      if (!file.url) throw new Error("no download link");
      const res = await fetchFile(file.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (held > 0 && held + bytes.length > partBytes) {
        await onPart(finish(zip), parts);
        parts += 1;
        zip = {};
        held = 0;
      }
      zip[file.zipPath] = bytes;
      held += bytes.length;
    } catch (err) {
      failures.push(`${file.bucket}/${file.path}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  onProgress?.({ done: planned.length, total: planned.length });
  if (failures.length) {
    zip["errors.txt"] = strToU8(`These files could not be downloaded. Try the export again.\n\n${failures.join("\n")}\n`);
  }
  await onPart(finish(zip), parts);
  return { parts: parts + 1, failures };
}

export function accountExportFileName(now = new Date(), part = 0): string {
  const day = now.toISOString().slice(0, 10);
  return part ? `Plot data ${day} part ${part + 1}.zip` : `Plot data ${day}.zip`;
}

/** Settings entry point: ask for the export, add this browser's jobs, zip it, save each part. */
export async function downloadMyData({
  functionsClient,
  storageBase,
  deviceJobs,
  onProgress,
  save,
  fetchImpl,
  partBytes,
  now = new Date(),
}: {
  functionsClient: ExportFunctionsClient;
  storageBase?: string | null;
  /** Reads the jobs saved in this browser; null when this Plot keeps none. */
  deviceJobs?: (() => Promise<DeviceJobsFile | null>) | null;
  onProgress?: (progress: ExportProgress) => void;
  save: (bytes: Uint8Array, fileName: string) => void | Promise<void>;
  fetchImpl?: ExportFetch;
  partBytes?: number;
  now?: Date;
}): Promise<{ parts: number; fileCount: number; failures: string[] }> {
  const manifest = await requestAccountExport(functionsClient, { storageBase });
  const jobs = deviceJobs ? await deviceJobs() : null;
  const { parts, failures } = await buildAccountExportZips(manifest, {
    fetchImpl,
    onProgress,
    partBytes,
    deviceJobs: jobs,
    onPart: (bytes, index) => save(bytes, accountExportFileName(now, index)),
  });
  return { parts, fileCount: manifest.files.length, failures };
}

/** What the row says once the export finishes (Survey's words). */
export function accountExportDoneText(result: { parts: number; failures: readonly string[] }): string {
  const saved = result.parts > 1 ? `Your data was saved as ${result.parts} ZIP files.` : "Your data was saved as a ZIP file.";
  return result.failures.length
    ? `${saved} ${result.failures.length} file(s) could not be downloaded; the list is in errors.txt.`
    : saved;
}

/** Save one finished part in the browser, as "Download my jobs as a file" saves its file. */
export function saveZipFile(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([bytes as BlobPart], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
