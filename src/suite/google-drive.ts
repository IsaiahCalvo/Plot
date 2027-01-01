/**
 * KAL-916: Google Drive in Plot through the Kal Voe account. Survey's
 * sheet-sync function keeps the Google sign-in (drive.file scope) for all three
 * apps, as it does for Walkthru, and hands Plot a short-lived token for one
 * job: list, download or save. drive.file reaches only files a Kal Voe app
 * made or the person picked, so saves go into a "Plot" folder at the top of
 * My Drive, and the list shows what the suite's apps already share.
 *
 * Connect: the consent page opens in a tab Plot opened during the click; it
 * comes back to /google-connected.html, which leaves a code in localStorage
 * that this tab sends back ("claim"), the same keys as Survey and Walkthru.
 */
import { DRIVE_JOB_FILES, DRIVE_PLAN_FILES } from "./drive-files.ts";
import { suiteFunction } from "./suite-account.ts";

const DRIVE_FUNCTION = "sheet-sync";
const CLAIM_KEY = "survey-sheet-sync-claim";
const CLAIM_RESULT_KEY = "survey-sheet-sync-claim-result";
const CLAIM_FRESH_MS = 10 * 60 * 1000;
const FILES = "https://www.googleapis.com/drive/v3/files";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
const FOLDER_TYPE = "application/vnd.google-apps.folder";
const SHEET_TYPE = "application/vnd.google-apps.spreadsheet";
const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const GOOGLE_SAVE_FOLDER = "Plot";

export type DriveProblem = { error: string; code?: string };
/** Google sends `size` as text, and none for a Google Sheet. */
export type GoogleFile = { id: string; name: string; mimeType: string; size?: string; modifiedTime?: string };
export const isGoogleSheet = (file: Pick<GoogleFile, "mimeType">): boolean => file.mimeType === SHEET_TYPE;
export type GoogleSaved = { name: string; webViewLink: string | null; folder: string };

export class GoogleDriveError extends Error {
  readonly code: string | null;
  constructor(message: string, code: string | null = null) {
    super(message);
    this.code = code;
  }
}

/** The one server call these helpers make; tests pass a fake. */
export type SuiteCall = (name: string, body: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
const defaultCall: SuiteCall = (name, body) => suiteFunction(name, body);

const problem = (value: unknown): value is DriveProblem => Boolean(value) && typeof (value as DriveProblem).error === "string";
export const needsConnect = (error: unknown): boolean => error instanceof GoogleDriveError && (error.code === "not_connected" || error.code === "reconnect");

const OFFLINE = "Could not reach Google Drive. Check your connection.";

async function driveCall<T>(action: string, body: Record<string, unknown> = {}, call: SuiteCall = defaultCall): Promise<T | DriveProblem> {
  try {
    const { data, error } = await call(DRIVE_FUNCTION, { action, ...body });
    if (!error) return (data ?? {}) as T;
    // supabase-js hands a dropped connection back as an error, not a throw.
    if ((error as { name?: string }).name === "FunctionsFetchError") return { error: OFFLINE };
    const context = (error as { context?: { json?: () => Promise<unknown> } }).context;
    const answer = await context?.json?.().catch(() => null) as { error?: unknown; code?: unknown } | null | undefined;
    if (answer?.error === "unauthorized") return { error: "Your Plot sign-in has ended. Sign in again.", code: "signed_out" };
    if (answer && typeof answer.error === "string") {
      return { error: answer.error.replace(/\bSurvey\b/g, "Plot"), ...(typeof answer.code === "string" ? { code: answer.code } : {}) };
    }
    return { error: "Google Drive hit a problem. Try again in a moment." };
  } catch {
    return { error: OFFLINE };
  }
}

export type GoogleLink = { connected: boolean; email: string | null };

/** The account's Google link, or null when the server could not be asked. */
export async function googleLink(call: SuiteCall = defaultCall): Promise<GoogleLink | null> {
  const status = await driveCall<{ google?: { connected?: boolean; email?: string | null } }>("status", { provider: "google" }, call);
  return problem(status) ? null : { connected: Boolean(status.google?.connected), email: status.google?.email || null };
}

/** True or false once the server answers; null when it could not be asked. */
export async function googleConnected(call: SuiteCall = defaultCall): Promise<boolean | null> {
  return (await googleLink(call))?.connected ?? null;
}

/** End the Google Drive link on the account, for every app. */
export async function unlinkGoogle(call: SuiteCall = defaultCall): Promise<void> {
  const off = await driveCall("disconnect", { provider: "google" }, call);
  if (problem(off)) throw new GoogleDriveError(off.error, off.code ?? null);
}

function readClaim(since: number): string | null {
  try {
    const claim = JSON.parse(localStorage.getItem(CLAIM_KEY) ?? "null") as { provider?: unknown; code?: unknown; at?: unknown } | null;
    if (claim?.provider === "google" && typeof claim.code === "string" && typeof claim.at === "number"
      && claim.at >= since - 1000 && Date.now() - claim.at < CLAIM_FRESH_MS) return claim.code;
  } catch { /* Storage off. */ }
  return null;
}

const refusedWords = (result: unknown): string =>
  result === "no_access" ? "Google was not connected: Plot needs permission to open and save your files."
    : result === "cancelled" ? "Google was not connected: you stopped before saying yes."
      : "Google sign-in did not finish. Try again.";

/** What the finish page said when the sign-in did not work out, or null. */
function refused(since: number): string | null {
  try {
    const result = JSON.parse(localStorage.getItem(CLAIM_RESULT_KEY) ?? "null") as { provider?: unknown; cancelled?: unknown; result?: unknown; at?: unknown } | null;
    if (result?.provider !== "google" || typeof result.at !== "number" || result.at < since - 1000 || result.cancelled !== true) return null;
    localStorage.removeItem(CLAIM_RESULT_KEY);
    return refusedWords(result.result);
  } catch { return null; /* Storage off. */ }
}

function finishClaim(ok: boolean): void {
  try {
    localStorage.setItem(CLAIM_RESULT_KEY, JSON.stringify({ provider: "google", ok, at: Date.now() }));
    localStorage.removeItem(CLAIM_KEY);
  } catch { /* The finish page falls back to "go back to Plot". */ }
}

/**
 * The desktop app opens Google in the person's own browser (Google refuses an
 * app's window) and gives back what the finish page left (KAL-1078).
 */
async function connectOnDesktop(desktop: DesktopDrive, stopped: () => boolean, call: SuiteCall): Promise<void> {
  // The person closed the window that asked, so the app stops waiting too.
  const watch = setInterval(() => { if (stopped()) desktop.cancel(); }, 300);
  try {
    const back = await desktop.start();
    const res = await driveCall<{ url?: string }>("connect", { provider: "google", appOrigin: location.origin, client: "desktop", back }, call);
    if (problem(res)) throw new GoogleDriveError(res.error, res.code ?? null);
    if (!res.url) throw new GoogleDriveError("Could not start Google sign-in.");
    const answer = await desktop.open(res.url);
    if (!answer || stopped()) throw new GoogleDriveError("Google sign-in was closed. Try again.");
    if (!answer.code) throw new GoogleDriveError(refusedWords(answer.result));
    const claimed = await driveCall("claim", { provider: "google", code: answer.code }, call);
    if (problem(claimed)) throw new GoogleDriveError(claimed.error, claimed.code ?? null);
  } finally {
    clearInterval(watch);
    desktop.cancel();
  }
}

/**
 * Connect Google in `tab` (opened during the click). Resolves once the server
 * holds the sign-in; throws with words for the person otherwise.
 */
export async function connectGoogle(tab: Window | null, { stopped = (): boolean => false, call = defaultCall } = {}): Promise<void> {
  const desktop = globalThis.window?.kalvoeDesktop?.drive;
  if (desktop) return connectOnDesktop(desktop, stopped, call);
  if (!tab) throw new GoogleDriveError("Google sign-in was closed. Try again.");
  const started = Date.now();
  const res = await driveCall<{ url?: string }>("connect", { provider: "google", appOrigin: location.origin, client: "web" }, call);
  if (problem(res)) throw new GoogleDriveError(res.error, res.code ?? null);
  if (!res.url || !/^https:\/\//.test(res.url)) throw new GoogleDriveError("Could not start Google sign-in.");
  if (tab.closed) throw new GoogleDriveError("Google sign-in was closed. Try again.");
  tab.location.href = res.url;
  while (Date.now() < started + CLAIM_FRESH_MS) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    if (stopped()) throw new GoogleDriveError("Google sign-in was closed. Try again.");
    const code = readClaim(started);
    if (!code) {
      const ended = refused(started);
      if (ended) throw new GoogleDriveError(ended);
      continue;
    }
    const claimed = await driveCall("claim", { provider: "google", code }, call);
    // The connection dropped: the code stays good, so the next round tries it again.
    if (problem(claimed) && claimed.error === OFFLINE) continue;
    finishClaim(!problem(claimed));
    if (problem(claimed)) throw new GoogleDriveError(claimed.error, claimed.code ?? null);
    return;
  }
  throw new GoogleDriveError("Google sign-in did not finish. Try again.");
}

async function token(call: SuiteCall = defaultCall): Promise<string> {
  const answer = await driveCall<{ accessToken?: string }>("drivePickerToken", { provider: "google" }, call);
  if (problem(answer)) throw new GoogleDriveError(answer.error, answer.code ?? null);
  if (!answer.accessToken) throw new GoogleDriveError("Could not reach Google Drive.");
  return answer.accessToken;
}

/** One Google call. A failure throws in words that say what to do about it. */
async function google(fetchImpl: typeof fetch, url: string | URL, init: RequestInit, failed: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetchImpl(url, { ...init, redirect: "error" });
  } catch {
    throw new GoogleDriveError(OFFLINE);
  }
  if (response.ok) return response;
  if (response.status === 401) throw new GoogleDriveError("Google needs you to connect again.", "reconnect");
  const body = await response.json().catch(() => null) as { error?: { errors?: { reason?: string }[] } } | null;
  const reason = body?.error?.errors?.[0]?.reason ?? "";
  if (reason === "storageQuotaExceeded") throw new GoogleDriveError("Your Google Drive is full. Free some space and try again.");
  if (response.status === 429 || /rateLimitExceeded/i.test(reason)) throw new GoogleDriveError("Google Drive is busy. Try again in a moment.");
  if (response.status === 404) throw new GoogleDriveError("That file was moved or deleted.");
  if (reason === "exportSizeLimitExceeded") throw new GoogleDriveError("That Google Sheet is too large to bring in. Download it from Google Drive and choose it from this device.");
  // Trying again never helps here: the folder or file belongs to someone who has not let this account change it.
  if (response.status === 403) throw new GoogleDriveError("Google Drive doesn't let you do that. Ask the file's owner for access, or connect another Google account.");
  throw new GoogleDriveError(`${failed} Try again in a moment.`);
}

/** Files Plot opens (plans, Visio, Excel, Google Sheets, job packages), newest first, as the suite's apps can see them. */
export async function listGoogleFiles(cursor?: string, { call = defaultCall, fetchImpl = fetch, search = "" } = {}): Promise<{ files: GoogleFile[]; cursor?: string }> {
  const access = await token(call);
  const url = new URL(FILES);
  url.search = new URLSearchParams({
    q: `trashed = false and mimeType != '${FOLDER_TYPE}'${search.trim() ? ` and name contains ${quoted(search.trim())}` : ""}`,
    fields: "nextPageToken,files(id,name,mimeType,size,modifiedTime)",
    orderBy: "modifiedTime desc",
    pageSize: "40",
    includeItemsFromAllDrives: "true",
    supportsAllDrives: "true",
    ...(cursor ? { pageToken: cursor } : {}),
  }).toString();
  const answer = await google(fetchImpl, url, { headers: { Authorization: `Bearer ${access}` } }, "Could not list your Google Drive files.");
  const page = await answer.json() as { files?: GoogleFile[]; nextPageToken?: string };
  return { files: (page.files ?? []).filter((file) => isGoogleSheet(file) || DRIVE_PLAN_FILES.test(file.name) || DRIVE_JOB_FILES.test(file.name)), cursor: page.nextPageToken };
}

/** One listed file as a File. A Google Sheet comes as an Excel workbook. */
export async function downloadGoogleFile(file: GoogleFile, { call = defaultCall, fetchImpl = fetch } = {}): Promise<File> {
  const access = await token(call);
  const sheet = isGoogleSheet(file);
  const url = `${FILES}/${encodeURIComponent(file.id)}${sheet ? `/export?mimeType=${encodeURIComponent(XLSX_TYPE)}` : "?alt=media&supportsAllDrives=true"}`;
  const response = await google(fetchImpl, url, { headers: { Authorization: `Bearer ${access}` } }, "Could not download that Google Drive file.");
  const blob = await response.blob().catch(() => { throw new GoogleDriveError(OFFLINE); });
  return new File([blob], sheet ? `${file.name}.xlsx` : file.name, { type: sheet ? XLSX_TYPE : blob.type });
}

const quoted = (text: string) => `'${text.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

/**
 * `name`, or "Name 1.pdf", "Name 2.pdf"... when the folder already has it.
 * Google keeps two files with one name side by side; OneDrive numbers the
 * second one, so Plot does the same here, as Survey and Walkthru do.
 */
async function freeName(access: string, folder: string, name: string, fetchImpl: typeof fetch): Promise<string> {
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ending = dot > 0 ? name.slice(dot) : "";
  const list = new URL(FILES);
  list.search = new URLSearchParams({
    q: `name contains ${quoted(stem)} and ${quoted(folder)} in parents and trashed = false`,
    fields: "files(name)", spaces: "drive", pageSize: "1000",
  }).toString();
  const answer = await google(fetchImpl, list, { headers: { Authorization: `Bearer ${access}` } }, "Google Drive did not answer.");
  const found = await answer.json() as { files?: { name?: string }[] };
  const taken = new Set((found.files ?? []).map((file) => String(file.name).toLowerCase()));
  let free = name;
  for (let n = 1; taken.has(free.toLowerCase()); n += 1) free = `${stem} ${n}${ending}`;
  return free;
}

async function folderId(access: string, name: string, fetchImpl: typeof fetch): Promise<string> {
  const auth = { Authorization: `Bearer ${access}` };
  const find = new URL(FILES);
  find.search = new URLSearchParams({
    q: `name = ${quoted(name)} and mimeType = '${FOLDER_TYPE}' and 'root' in parents and trashed = false`,
    fields: "files(id)", spaces: "drive", pageSize: "1",
  }).toString();
  const found = await (await google(fetchImpl, find, { headers: auth }, "Google Drive did not answer.")).json() as { files?: { id?: string }[] };
  const id = found.files?.[0]?.id;
  if (id) return id;
  const made = await (await google(fetchImpl, `${FILES}?fields=id`, {
    method: "POST", headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_TYPE, parents: ["root"] }),
  }, "Google Drive did not make the folder.")).json() as { id?: string };
  if (!made.id) throw new GoogleDriveError("Google Drive did not make the folder.");
  return made.id;
}

/** Save `blob` as a new file in My Drive › Plot, in one resumable upload. */
export async function saveToGoogleDrive(blob: Blob, name: string, { folderName = GOOGLE_SAVE_FOLDER, call = defaultCall, fetchImpl = fetch } = {}): Promise<GoogleSaved> {
  const access = await token(call);
  const folder = await folderId(access, folderName, fetchImpl);
  const free = await freeName(access, folder, name, fetchImpl);
  const type = blob.type || "application/octet-stream";
  const start = await google(fetchImpl, `${UPLOAD}?uploadType=resumable&fields=id,name,webViewLink`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${access}`, "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": type, "X-Upload-Content-Length": String(blob.size),
    },
    body: JSON.stringify({ name: free, parents: [folder], mimeType: type }),
  }, "Google Drive did not start the upload.");
  const upload = start.headers.get("Location");
  if (!upload || !upload.startsWith("https://www.googleapis.com/")) throw new GoogleDriveError("Google Drive did not start the upload. Try again in a moment.");
  const sent = await google(fetchImpl, upload, { method: "PUT", headers: { "Content-Type": type }, body: blob }, "Google Drive did not take the file.");
  const saved = await sent.json() as { name?: string; webViewLink?: string };
  return { name: saved.name || free, webViewLink: saved.webViewLink ?? null, folder: folderName };
}
