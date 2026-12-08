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
export type GoogleFile = { id: string; name: string; mimeType: string };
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

async function driveCall<T>(action: string, body: Record<string, unknown> = {}, call: SuiteCall = defaultCall): Promise<T | DriveProblem> {
  try {
    const { data, error } = await call(DRIVE_FUNCTION, { action, ...body });
    if (!error) return (data ?? {}) as T;
    const context = (error as { context?: { json?: () => Promise<unknown> } }).context;
    const answer = await context?.json?.().catch(() => null) as { error?: unknown; code?: unknown } | null | undefined;
    if (answer && typeof answer.error === "string") {
      return { error: answer.error.replace(/\bSurvey\b/g, "Plot"), ...(typeof answer.code === "string" ? { code: answer.code } : {}) };
    }
    return { error: "Google Drive hit a problem. Try again in a moment." };
  } catch {
    return { error: "Could not reach Google Drive. Check your connection." };
  }
}

/** True or false once the server answers; null when it could not be asked. */
export async function googleConnected(call: SuiteCall = defaultCall): Promise<boolean | null> {
  const status = await driveCall<{ google?: { connected?: boolean } }>("status", { provider: "google" }, call);
  return problem(status) ? null : Boolean(status.google?.connected);
}

function readClaim(since: number): string | null {
  try {
    const claim = JSON.parse(localStorage.getItem(CLAIM_KEY) ?? "null") as { provider?: unknown; code?: unknown; at?: unknown } | null;
    if (claim?.provider === "google" && typeof claim.code === "string" && typeof claim.at === "number"
      && claim.at >= since - 1000 && Date.now() - claim.at < CLAIM_FRESH_MS) return claim.code;
  } catch { /* Storage off. */ }
  return null;
}

function finishClaim(ok: boolean): void {
  try {
    localStorage.setItem(CLAIM_RESULT_KEY, JSON.stringify({ provider: "google", ok, at: Date.now() }));
    localStorage.removeItem(CLAIM_KEY);
  } catch { /* The finish page falls back to "go back to Plot". */ }
}

/**
 * Connect Google in `tab` (opened during the click). Resolves once the server
 * holds the sign-in; throws with words for the person otherwise.
 */
export async function connectGoogle(tab: Window, { cancelled = (): boolean => false, call = defaultCall } = {}): Promise<void> {
  const started = Date.now();
  const res = await driveCall<{ url?: string }>("connect", { provider: "google", appOrigin: location.origin, client: "web" }, call);
  if (problem(res)) throw new GoogleDriveError(res.error, res.code ?? null);
  if (!res.url || !/^https:\/\//.test(res.url)) throw new GoogleDriveError("Could not start Google sign-in.");
  if (tab.closed) throw new GoogleDriveError("Google sign-in was closed. Try again.");
  tab.location.href = res.url;
  while (Date.now() < started + CLAIM_FRESH_MS) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    if (cancelled()) throw new GoogleDriveError("Google sign-in was closed. Try again.");
    const code = readClaim(started);
    if (!code) continue;
    const claimed = await driveCall("claim", { provider: "google", code }, call);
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

async function googleJson<T>(response: Response, what: string): Promise<T> {
  if (response.status === 401) throw new GoogleDriveError("Google needs you to connect again.", "reconnect");
  if (!response.ok) throw new GoogleDriveError(`Google Drive did not ${what} (${response.status}).`);
  return response.json() as Promise<T>;
}

/** Files Plot opens (plans, Visio, Excel, Google Sheets, job packages), newest first, as the suite's apps can see them. */
export async function listGoogleFiles(cursor?: string, { call = defaultCall, fetchImpl = fetch } = {}): Promise<{ files: GoogleFile[]; cursor?: string }> {
  const access = await token(call);
  const url = new URL(FILES);
  url.search = new URLSearchParams({
    q: `trashed = false and mimeType != '${FOLDER_TYPE}'`,
    fields: "nextPageToken,files(id,name,mimeType)",
    orderBy: "modifiedTime desc",
    pageSize: "40",
    includeItemsFromAllDrives: "true",
    supportsAllDrives: "true",
    ...(cursor ? { pageToken: cursor } : {}),
  }).toString();
  const page = await googleJson<{ files?: GoogleFile[]; nextPageToken?: string }>(await fetchImpl(url, { headers: { Authorization: `Bearer ${access}` }, redirect: "error" }), "list your files");
  const opens = /\.(pdf|vsdx|xlsx|xls|csv|kvjob)$/i;
  return { files: (page.files ?? []).filter((file) => file.mimeType === SHEET_TYPE || opens.test(file.name)), cursor: page.nextPageToken };
}

/** One listed file as a File. A Google Sheet comes as an Excel workbook. */
export async function downloadGoogleFile(file: GoogleFile, { call = defaultCall, fetchImpl = fetch } = {}): Promise<File> {
  const access = await token(call);
  const sheet = file.mimeType === SHEET_TYPE;
  const url = `${FILES}/${encodeURIComponent(file.id)}${sheet ? `/export?mimeType=${encodeURIComponent(XLSX_TYPE)}` : "?alt=media&supportsAllDrives=true"}`;
  const response = await fetchImpl(url, { headers: { Authorization: `Bearer ${access}` }, redirect: "error" });
  if (response.status === 401) throw new GoogleDriveError("Google needs you to connect again.", "reconnect");
  if (!response.ok) throw new GoogleDriveError("Plot couldn't download that Google Drive file.");
  const blob = await response.blob();
  return new File([blob], sheet ? `${file.name}.xlsx` : file.name, { type: sheet ? XLSX_TYPE : blob.type });
}

const quoted = (text: string) => `'${text.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

async function folderId(access: string, name: string, fetchImpl: typeof fetch): Promise<string> {
  const auth = { Authorization: `Bearer ${access}` };
  const find = new URL(FILES);
  find.search = new URLSearchParams({
    q: `name = ${quoted(name)} and mimeType = '${FOLDER_TYPE}' and 'root' in parents and trashed = false`,
    fields: "files(id)", spaces: "drive", pageSize: "1",
  }).toString();
  const found = await googleJson<{ files?: { id?: string }[] }>(await fetchImpl(find, { headers: auth, redirect: "error" }), "answer");
  const id = found.files?.[0]?.id;
  if (id) return id;
  const made = await googleJson<{ id?: string }>(await fetchImpl(`${FILES}?fields=id`, {
    method: "POST", headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_TYPE, parents: ["root"] }), redirect: "error",
  }), "make the folder");
  if (!made.id) throw new GoogleDriveError("Google Drive did not make the folder.");
  return made.id;
}

/** Save `blob` as a new file in My Drive › Plot, in one resumable upload. */
export async function saveToGoogleDrive(blob: Blob, name: string, { folderName = GOOGLE_SAVE_FOLDER, call = defaultCall, fetchImpl = fetch } = {}): Promise<GoogleSaved> {
  const access = await token(call);
  const folder = await folderId(access, folderName, fetchImpl);
  const type = blob.type || "application/octet-stream";
  const start = await fetchImpl(`${UPLOAD}?uploadType=resumable&fields=id,name,webViewLink`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${access}`, "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": type, "X-Upload-Content-Length": String(blob.size),
    },
    body: JSON.stringify({ name, parents: [folder], mimeType: type }),
    redirect: "error",
  });
  if (start.status === 401) throw new GoogleDriveError("Google needs you to connect again.", "reconnect");
  const upload = start.ok ? start.headers.get("Location") : null;
  if (!upload || !upload.startsWith("https://www.googleapis.com/")) throw new GoogleDriveError(`Google Drive did not start the upload${start.ok ? "" : ` (${start.status})`}.`);
  const saved = await googleJson<{ name?: string; webViewLink?: string }>(
    await fetchImpl(upload, { method: "PUT", headers: { "Content-Type": type }, body: blob, redirect: "error" }), "take the file");
  return { name: saved.name || name, webViewLink: saved.webViewLink ?? null, folder: folderName };
}
