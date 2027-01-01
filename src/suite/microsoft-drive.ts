import { keepsNothing, NO_ONEDRIVE } from "../shell/keeps-nothing.ts";
import { finishTeamsPopup, isTeamsRoute, waitForTeamsReady } from "./teams.ts";
import { fileListsFor } from "./file-lists.ts";
import { suiteMicrosoftToken, suiteSession, suiteState, signInWithProvider } from "./suite-account.ts";
import { microsoftGraphScopes } from "./microsoft-scopes.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { provenFactors } from "../vendor/survey-feel/secondStep.js";
import { openSignInTab, signInTabAnswer, signInTabState } from "../vendor/survey-feel/signInTab.js";

const authority = "https://login.microsoftonline.com/common/oauth2/v2.0";
const graph = "https://graph.microsoft.com/v1.0";
const scope = `${microsoftGraphScopes} openid profile`;
const sharedClientId = "0da81a9e-2b05-46ee-b826-5efc5114c765";
const pendingKey = "plot.microsoft.pending";
const tokenKey = "plot.microsoft.token";
const consentKey = "plot.microsoft.consent";
const directAccountKey = "plot.microsoft.direct-account";
const smallUploadLimit = 4 * 1024 * 1024;
const chunkSize = 10 * 320 * 1024;
export const microsoftHosts = ["*.sharepoint.com", "*.1drv.com", "*.livefilestore.com", "*.microsoftpersonalcontent.com", "api.onedrive.com"];

type Token = { suiteUserId?: string; access_token: string; refresh_token?: string; id_token?: string; expires_in: number; expiresAt: number; /** When the person signed in. */ since?: number };
type Intent = { state: string; verifier: string; redirect: string; returnPath: string; mode: string; started: number };
export type DriveItem = {
  id: string;
  name: string;
  eTag?: string;
  webUrl?: string;
  folder?: object;
  file?: { mimeType?: string };
  size?: number;
  lastModifiedDateTime?: string;
  parentReference?: { driveId?: string; id?: string };
  remoteItem?: Partial<Omit<DriveItem, "remoteItem">>;
  "@microsoft.graph.downloadUrl"?: string;
};
export type DriveSite = { id: string; displayName?: string; name: string };
export type DriveLibrary = { id: string; name: string; driveType?: string };
type Page<T> = { value: T[]; "@odata.nextLink"?: string };

export class DriveError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const offline = "Could not reach Microsoft. Check your connection.";
const isOffline = (error: unknown) => error instanceof TypeError || (error instanceof DOMException && error.name !== "AbortError");

/**
 * The item a row stands for. A folder shared into OneDrive carries where it really lives in `remoteItem`, which often has
 * no name of its own (every personal account's does not): the name is the row's.
 */
export function realItem({ remoteItem, ...entry }: DriveItem): DriveItem {
  return { ...entry, ...remoteItem };
}

/** Microsoft's refusal in words that say what to do. Its own text ("itemNotFound", "The resource could not be found.") never shows. */
function refusal(status: number, code = ""): string {
  if (status === 507 || /insufficientStorage|quotaLimitReached/i.test(code)) return "There is no room left in OneDrive for this file.";
  if (status === 401) return "The Microsoft sign-in has ended. Connect Microsoft again.";
  if (status === 403) return "Your Microsoft account does not have access to that file or folder.";
  if (status === 404 || status === 410) return "That file or folder was moved or deleted.";
  if (status === 409) return "A file with that name already exists.";
  if (status === 412) return "Someone changed that file in OneDrive. Open it again.";
  if (status === 423) return "That file is open or checked out in OneDrive. Close it and try again.";
  if (status === 429 || status === 503) return "Microsoft is busy. Try again in a moment.";
  return "Microsoft could not finish. Try again in a moment.";
}

function clientId(): string {
  return import.meta.env.VITE_MS_CLIENT_ID?.trim() || sharedClientId;
}

export async function microsoftAuthUrl(id: string, redirect: string, state: string, verifier: string): Promise<URL> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const query = new URLSearchParams({
    client_id: id, redirect_uri: redirect, state, scope, response_type: "code",
    response_mode: "query", code_challenge_method: "S256", code_challenge: challenge,
  });
  return new URL(`${authority}/authorize?${query}`);
}

async function bridgeSuiteMicrosoft(session: Awaited<ReturnType<typeof suiteSession>>): Promise<boolean> {
  const providerToken = suiteMicrosoftToken(session);
  if (!session || !providerToken) return false;
  // Require file access before exposing the picker. A plain suite login may only have identity scopes.
  const response = await fetch(`${graph}/me/drive/root?$select=id`, {
    headers: { Authorization: `Bearer ${providerToken}` }, credentials: "omit", redirect: "error",
  });
  if (!response.ok) return false;
  keepToken({
    access_token: providerToken, expiresAt: Date.now() + 60 * 60_000, suiteUserId: session.user.id, expires_in: 60 * 60,
  });
  return true;
}

/** `signal`: the window that asked has closed. `say`: what to do in the tab, once it shows Microsoft's page. */
type ConnectAsk = { signal?: AbortSignal; say?: (words: string) => void };
let tabWait: AbortController | undefined;

/**
 * In a browser Microsoft opens in a tab of its own, so this page and any window open on it stay (KAL-1076).
 * A second press starts over with a new tab.
 */
async function connectInTab(tab: Window, { signal, say }: ConnectAsk): Promise<void> {
  tabWait?.abort();
  const wait = tabWait = new AbortController();
  signal?.addEventListener("abort", () => wait.abort());
  try {
    if (await bridgeSuiteMicrosoft(await suiteSession().catch(() => null))) return;
    const verifier = newVerifier();
    const redirect = `${location.origin}/`;
    const state = signInTabState();
    tab.location.replace((await microsoftAuthUrl(clientId(), redirect, state, verifier)).href);
    say?.("Say yes on the Microsoft page in the new tab. Plot finishes on its own.");
    const answer = await signInTabAnswer(state, { signal: wait.signal });
    if (!answer) return;
    if (!answer.code) throw new Error("Microsoft sign-in was canceled or denied. Check your access and try again.");
    keepToken(await exchange({ grant_type: "authorization_code", code: answer.code, code_verifier: verifier, redirect_uri: redirect }));
  } finally {
    tab.close();
  }
}

export async function connectMicrosoft(mode: string, plotPath?: string | null, ask: ConnectAsk = {}): Promise<void> {
  if (keepsNothing()) throw new Error(NO_ONEDRIVE);
  const embedded = typeof window !== "undefined" && window.parent !== window;
  // Opened inside the press: later, a browser blocks it, and the page goes to Microsoft itself. The desktop app does that too.
  const tab = embedded || typeof window === "undefined" || window.kalvoeDesktop ? null : openSignInTab("Microsoft");
  if (tab) return connectInTab(tab, ask);
  const teams = embedded ? await waitForTeamsReady() : undefined;
  const popup = embedded && !teams ? window.open("about:blank", "_blank", "popup,width=560,height=720") : null;
  try {
    const session = typeof window !== "undefined" ? await suiteSession().catch(() => null) : null;
    if (await bridgeSuiteMicrosoft(session)) return;
    // With two-step sign-in on, a new Microsoft sign-in would wait for its code again: Plot asks Microsoft itself instead.
    if (!embedded && session?.user.app_metadata.provider === "azure" && !provenFactors(session.user).length && sessionStorage.getItem(directAccountKey) !== session.user.id) {
      const back = new URL(location.href);
      if (plotPath) back.searchParams.set("plot", plotPath);
      sessionStorage.setItem(consentKey, JSON.stringify({ mode, userId: session.user.id, back: back.pathname + back.search + back.hash, started: Date.now() }));
      const error = await signInWithProvider("azure", true);
      if (error) {
        sessionStorage.removeItem(consentKey);
        sessionStorage.setItem(directAccountKey, session.user.id);
        throw new Error(error);
      }
      return;
    }
    if (embedded && !popup && !teams) throw new Error("Allow pop-ups in Teams to connect Microsoft.");
    await connectDirect(mode, plotPath, popup, teams);
  } finally {
    popup?.close();
  }
}

const newVerifier = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");

async function connectDirect(mode: string, plotPath: string | null | undefined, popup: Window | null, teams: Awaited<ReturnType<typeof waitForTeamsReady>>): Promise<void> {
  const id = clientId();
  const verifier = newVerifier();
  const back = new URL(location.href);
  if (plotPath) back.searchParams.set("plot", plotPath);
  const intent: Intent = {
    state: `plot-ms-${teams ? "teams-" : ""}${crypto.randomUUID()}`, verifier, redirect: `${location.origin}/`,
    returnPath: back.pathname + back.search + back.hash, mode, started: Date.now(),
  };
  const url = await microsoftAuthUrl(id, intent.redirect, intent.state, verifier);
  sessionStorage.setItem(pendingKey, JSON.stringify(intent));
  if (teams) {
    try {
      const start = new URL("/teams", location.origin);
      start.searchParams.set("ms-start", url.href);
      const raw = await teams.authenticate({ url: start.href, width: 560, height: 720 });
      const result = JSON.parse(raw) as { state?: string; code?: string };
      if (result.state !== intent.state || Date.now() - intent.started > 10 * 60_000) {
        throw new Error("Microsoft sign-in expired. Connect again.");
      }
      const done = await completeMicrosoftCode(intent, typeof result.code === "string" ? result.code : null);
      if (done.error) throw new Error(done.error);
      return;
    } catch (error) {
      if (error instanceof DriveError) throw error;
      throw new Error("Microsoft sign-in in Teams closed or failed. Connect again and allow pop-ups.");
    } finally {
      sessionStorage.removeItem(pendingKey);
    }
  }
  if (!popup) {
    location.assign(url);
    return;
  }
  try {
    const result = await new Promise<{ error?: string }>((resolve, reject) => {
      const done = () => {
        window.clearInterval(timer);
        window.removeEventListener("message", receive);
      };
      const receive = (event: MessageEvent) => {
        if (event.origin !== location.origin || event.source !== popup || event.data?.state !== intent.state) return;
        done();
        void completeMicrosoftCode(intent, typeof event.data.code === "string" ? event.data.code : null).then(resolve, reject);
      };
      const timer = window.setInterval(() => {
        if (!popup.closed && Date.now() - intent.started < 10 * 60_000) return;
        done();
        reject(new Error("Microsoft sign-in closed or expired. Connect again."));
      }, 500);
      window.addEventListener("message", receive);
      popup.location.replace(url.href);
    });
    if (result.error) throw new Error(result.error);
  } finally {
    sessionStorage.removeItem(pendingKey);
  }
}

async function exchange(fields: Record<string, string>): Promise<Token> {
  const response = await fetch(`${authority}/token`, {
    method: "POST",
    credentials: "omit",
    redirect: "error",
    body: new URLSearchParams({ client_id: clientId(), scope, ...fields }),
  }).catch((error: unknown) => { throw isOffline(error) ? new Error(offline) : error; });
  if (!response.ok) {
    throw new DriveError(response.status, response.status === 429 || response.status >= 500 ? refusal(response.status)
      : fields.grant_type === "refresh_token" ? refusal(401) : "Microsoft sign-in did not finish. Connect Microsoft again.");
  }
  const token = await response.json() as Token;
  if (!token.access_token || !Number.isFinite(token.expires_in)) throw new Error("Microsoft did not return a valid session.");
  return { ...token, expiresAt: Date.now() + token.expires_in * 1000 };
}

export async function finishMicrosoftSignIn(): Promise<{ mode: string; error?: string } | null> {
  const query = new URLSearchParams(location.search);
  const start = isTeamsRoute() ? query.get("ms-start") : null;
  if (start) {
    const url = URL.canParse(start) ? new URL(start) : null;
    if (url?.href.startsWith(`${authority}/authorize?`) &&
        url.searchParams.get("client_id") === clientId() &&
        url.searchParams.get("redirect_uri") === `${location.origin}/` &&
        url.searchParams.get("state")?.startsWith("plot-ms-teams-")) {
      location.replace(url.href);
      return { mode: "popup" };
    }
    history.replaceState(history.state, "", "/teams");
    return { mode: "account", error: "Microsoft sign-in did not start. Connect again." };
  }
  if (query.get("state")?.startsWith("plot-ms-teams-")) {
    await finishTeamsPopup({ state: query.get("state"), code: query.get("code") }).catch(() => undefined);
    history.replaceState(history.state, "", "/");
    return { mode: "popup" };
  }
  if (!query.get("state")?.startsWith("plot-ms-")) {
    const raw = sessionStorage.getItem(consentKey);
    if (!raw) return null;
    sessionStorage.removeItem(consentKey);
    const pending = JSON.parse(raw) as { mode: string; userId: string; back: string; started: number };
    const back = new URL(pending.back, location.origin);
    const connected = Date.now() - pending.started < 10 * 60_000
      && await suiteSession().then(bridgeSuiteMicrosoft).catch(() => false);
    history.replaceState(history.state, "", back.origin === location.origin ? back.href : "/");
    if (connected) return { mode: pending.mode };
    sessionStorage.setItem(directAccountKey, pending.userId);
    return { mode: pending.mode, error: "Microsoft did not grant file access. Connect again to sign in with Microsoft directly." };
  }
  if (typeof window !== "undefined" && window.opener && window.opener !== window) {
    window.opener.postMessage({ state: query.get("state"), code: query.get("code") }, location.origin);
    history.replaceState(history.state, "", "/");
    return { mode: "popup" };
  }
  const raw = sessionStorage.getItem(pendingKey);
  sessionStorage.removeItem(pendingKey);
  const intent = raw ? JSON.parse(raw) as Intent : null;
  const back = new URL(intent?.returnPath ?? "/", location.origin);
  history.replaceState(history.state, "", back.origin === location.origin ? back.href : "/");
  const mode = intent?.mode ?? "account";
  if (!intent || intent.state !== query.get("state") || Date.now() - intent.started > 10 * 60_000) {
    return { mode, error: "Microsoft sign-in expired. Connect Microsoft again." };
  }
  return completeMicrosoftCode(intent, query.get("code"));
}

async function completeMicrosoftCode(intent: Intent, code: string | null): Promise<{ mode: string; error?: string }> {
  const { mode } = intent;
  if (!code) return { mode, error: "Microsoft sign-in was canceled or denied. Check your access and try again." };
  try {
    const token = await exchange({ grant_type: "authorization_code", code, code_verifier: intent.verifier, redirect_uri: intent.redirect });
    keepToken(token);
    return { mode };
  } catch (error) {
    return { mode, error: failureWords("Could not connect Microsoft.", error) };
  }
}

/**
 * The sign-in is kept on this device, as Survey keeps it, so a second tab and the next start still have OneDrive.
 * A browser that keeps nothing has it for the visit.
 */
function keepToken(token: Token): void {
  // A new sign-in may be another account: nothing of the last one's stays.
  if (!token.since) forgetLists();
  const text = JSON.stringify({ ...token, since: token.since ?? Date.now() });
  try {
    localStorage.setItem(tokenKey, text);
    sessionStorage.removeItem(tokenKey);
  } catch { sessionStorage.setItem(tokenKey, text); }
}

function readToken(): Token | null {
  const from = (store: () => Storage): Token | null => {
    try { return JSON.parse(store().getItem(tokenKey) ?? "null") as Token | null; }
    catch { return null; }
  };
  const token = from(() => localStorage) ?? from(() => sessionStorage);
  // Microsoft ends a web page's sign-in a day after it began, whatever was renewed since.
  return token?.since && Date.now() - token.since > 24 * 60 * 60_000 ? null : token;
}

/** The address of the Microsoft account that is linked, for Settings to show; "" when Microsoft did not say. */
export function microsoftAccountName(): string {
  const claims = readToken()?.id_token?.split(".")[1];
  if (!claims) return "";
  try {
    const bytes = Uint8Array.from(atob(claims.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
    const said = JSON.parse(new TextDecoder().decode(bytes)) as { preferred_username?: unknown; email?: unknown };
    const name = said.preferred_username ?? said.email;
    return typeof name === "string" ? name : "";
  } catch { return ""; }
}

export function microsoftConnected(): boolean {
  const token = readToken();
  return Boolean(token && (token.refresh_token || token.expiresAt > Date.now()));
}

const forgetLists = (): void => fileListsFor(suiteState().userId).drop("microsoft/");

export function disconnectMicrosoft(): void {
  forgetLists();
  try { localStorage.removeItem(tokenKey); } catch { /* This browser keeps nothing. */ }
  sessionStorage.removeItem(tokenKey);
  sessionStorage.removeItem(pendingKey);
}

let refresh: Promise<string> | undefined;
async function accessToken(rejected?: string): Promise<string> {
  const token = readToken();
  if (token?.suiteUserId) {
    const session = await suiteSession();
    const providerToken = suiteMicrosoftToken(session);
    if (session?.user.id === token.suiteUserId && providerToken && providerToken !== rejected && (providerToken !== token.access_token || token.expiresAt > Date.now())) {
      return providerToken;
    }
    if (readToken()?.access_token === token.access_token) disconnectMicrosoft();
    throw new DriveError(401, "Your Microsoft session expired. Connect Microsoft again.");
  }
  if (token && token.access_token !== rejected && token.expiresAt > Date.now() + 60_000) return token.access_token;
  if (!token?.refresh_token) throw new DriveError(401, "Connect Microsoft to browse your files.");
  refresh ??= exchange({ grant_type: "refresh_token", refresh_token: token.refresh_token }).then((next) => {
    const now = readToken();
    if (!now) throw new Error("Microsoft was disconnected.");
    // Another tab renewed it first.
    if (now.access_token !== token.access_token) return now.access_token;
    keepToken({ ...next, refresh_token: next.refresh_token ?? token.refresh_token, id_token: next.id_token ?? token.id_token, since: token.since });
    return next.access_token;
  }).catch((error: unknown) => {
    if (error instanceof DriveError && error.status === 400 && readToken()?.access_token === token.access_token) disconnectMicrosoft();
    throw error;
  }).finally(() => { refresh = undefined; });
  return refresh;
}

async function checked(response: Response): Promise<Response> {
  if (response.ok) return response;
  const detail: { error?: { code?: string } } = await response.json().catch(() => ({}));
  throw new DriveError(response.status, refusal(response.status, detail.error?.code));
}

export function microsoftFileUrl(value: string | undefined, openInBrowser = false): URL {
  if (!value) throw new Error("Microsoft did not return a file link.");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      ![...microsoftHosts, ...(openInBrowser ? ["onedrive.live.com", "1drv.ms"] : [])].some((host) => host.startsWith("*") ? url.hostname.endsWith(host.slice(1)) : url.hostname === host)) {
    throw new Error("Microsoft returned an unsupported file link.");
  }
  return url;
}

const segment = encodeURIComponent;
/** A folder: its id, or the way to it from the top of the drive ("Plot"), which may not be there yet. */
export type DriveFolder = string | { readonly path: string };
const folderAt = (folder?: DriveFolder) => !folder ? "root" : typeof folder === "string" ? `items/${segment(folder)}` : `root:/${folder.path.split("/").map(segment).join("/")}`;
/** The words a person typed, without the marks Microsoft's search reads as commands. */
const plainWords = (text: string) => text.replace(/[():"*\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
const endsIn = (name: string, endings: readonly string[]) => endings.some((ending) => name.toLowerCase().endsWith(`.${ending}`));
/** What Microsoft answers an account with no search service: a home account has none. */
const noSearch = (error: unknown) => error instanceof DriveError && [400, 403, 404, 501].includes(error.status);
const newestFirst = (a: DriveItem, b: DriveItem) => (b.lastModifiedDateTime ?? "").localeCompare(a.lastModifiedDateTime ?? "");
const fileTypes = (endings: readonly string[]) => `(${endings.map((ending) => `filetype:${ending}`).join(" OR ")})`;
const FOUND = ["id", "name", "size", "webUrl", "parentReference", "lastModifiedDateTime"];
const SHARED_PAGE = 100;
const SHARED_PAGES = 5;
type Hits = { value?: { hitsContainers?: { hits?: { resource?: DriveItem }[]; moreResultsAvailable?: boolean }[] }[] };
const children = (base: string, folder?: DriveFolder) => `${base}/${folderAt(folder)}${typeof folder === "object" ? ":" : ""}/children`;
/** No id is your own drive. */
const drivePath = (drive: string | null) => drive ? `/drives/${segment(drive)}` : "/me/drive";

export class MicrosoftDrive {
  private readonly authorize: typeof accessToken;
  private readonly request: typeof fetch;
  constructor(authorize: typeof accessToken = accessToken, request: typeof fetch = globalThis.fetch.bind(globalThis)) {
    this.authorize = authorize;
    // A dropped connection reads "Failed to fetch"; say what it is.
    this.request = (input, init) => request(input, init).catch((error: unknown) => { throw isOffline(error) ? new Error(offline) : error; });
  }

  private async graph(path: string, init?: RequestInit): Promise<Response> {
    const url = new URL(path.startsWith("https://") ? path : graph + path);
    if (url.origin !== new URL(graph).origin || !url.pathname.startsWith("/v1.0/") || url.username || url.password) {
      throw new Error("Microsoft returned an invalid Graph link.");
    }
    const headers = new Headers(init?.headers);
    const send = (token: string) => {
      headers.set("Authorization", `Bearer ${token}`);
      return this.request(url, { ...init, headers, credentials: "omit", redirect: "error" });
    };
    const token = await this.authorize();
    const first = await send(token);
    return checked(first.status === 401 ? await send(await this.authorize(token)) : first);
  }

  private async list<T>(path: string): Promise<T[]> {
    const items: T[] = [];
    let next: string | undefined = path;
    while (next) {
      const page: Page<T> = await (await this.graph(next)).json();
      items.push(...page.value);
      next = page["@odata.nextLink"];
    }
    return items;
  }

  myDrive(): Promise<DriveLibrary> {
    return this.graph("/me/drive").then((response) => response.json());
  }

  listMyDrive(folderId?: string): Promise<DriveItem[]> {
    return this.list(children("/me/drive", folderId));
  }

  async listSharedWithMe(): Promise<DriveItem[]> {
    // Microsoft retired the sharedWithMe feed. My Files includes the user's added shortcuts.
    return (await this.listMyDrive()).filter((item) => Boolean(item.remoteItem));
  }

  private async find(request: Record<string, unknown>): Promise<{ items: DriveItem[]; more: boolean }> {
    const answer: Hits = await (await this.graph("/search/query", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requests: [{ entityTypes: ["driveItem"], ...request }] }),
    })).json();
    const boxes = answer.value?.[0]?.hitsContainers ?? [];
    return {
      items: boxes.flatMap((box) => box.hits ?? []).flatMap(({ resource }) => (resource?.id && resource.name ? [resource] : [])),
      more: boxes.some((box) => box.moreResultsAvailable === true),
    };
  }

  /** Files with these endings anywhere the account reaches: its OneDrive, SharePoint, Teams, and what others shared. */
  async searchFiles(text: string, endings: readonly string[]): Promise<DriveItem[]> {
    const words = plainWords(text);
    if (!words) return [];
    let items: DriveItem[];
    try {
      items = (await this.find({ query: { queryString: `${words} ${fileTypes(endings)}` }, from: 0, size: 50, fields: FOUND })).items;
    } catch (error) {
      if (!noSearch(error)) throw error;
      const q = segment(words.replaceAll("'", "''"));
      const page: Page<DriveItem> = await (await this.graph(`/me/drive/root/search(q='${q}')?$top=50`)).json();
      items = page.value.map(realItem);
    }
    return items.filter((item) => !item.folder && endsIn(item.name, endings));
  }

  /** The newest files with these endings, or null for an account Microsoft keeps no such list for (a home one). */
  async recentFiles(endings: readonly string[]): Promise<DriveItem[] | null> {
    const ask = (more: object) => this.find({ query: { queryString: fileTypes(endings) }, from: 0, size: 25, fields: FOUND, ...more });
    try {
      const { items } = await ask({ sortProperties: [{ name: "lastModifiedDateTime", isDescending: true }] }).catch((error: unknown) => {
        // A company whose search refuses a sort still gets the list.
        if (error instanceof DriveError && error.status === 400) return ask({});
        throw error;
      });
      return items.filter((item) => !item.folder && endsIn(item.name, endings)).sort(newestFirst);
    } catch (error) {
      if (noSearch(error)) return null;
      throw error;
    }
  }

  /** What other people shared, newest first. Microsoft retired its own list of these; search knows each file's people. */
  async sharedItems(): Promise<{ items: DriveItem[]; more: boolean }> {
    const me: { mail?: string | null; userPrincipalName?: string | null } = await (await this.graph("/me?$select=mail,userPrincipalName")).json();
    const people = [...new Set([me.mail, me.userPrincipalName])].filter((each) => /^[^\s"\\@]+@[^\s"\\@]+$/.test(each ?? ""));
    const found = new Map<string, DriveItem>();
    let more = false;
    try {
      for (let page = 0; people.length && page < SHARED_PAGES; page += 1) {
        const next = await this.find({
          query: { queryString: people.map((each) => `SharedWithUsersOWSUser:"${each}"`).join(" OR ") }, from: page * SHARED_PAGE, size: SHARED_PAGE,
        });
        for (const item of next.items) if (item.parentReference?.driveId) found.set(`${item.parentReference.driveId}/${item.id}`, item);
        more = next.more;
        if (!more) break;
      }
    } catch (error) {
      if (!noSearch(error)) throw error;
    }
    // A home account has no search: what it has is the folders it added to its own OneDrive.
    if (!found.size) return { items: await this.listSharedWithMe(), more: false };
    return { items: [...found.values()].sort(newestFirst), more };
  }

  async resolveShareLink(value: string): Promise<DriveItem> {
    // The person pasted this one, so a wrong link is not Microsoft's doing.
    let url: URL;
    try { url = microsoftFileUrl(value.trim(), true); } catch { throw new Error("That isn't a OneDrive or SharePoint link. Copy the link from the file's Share menu."); }
    const share = btoa(String.fromCharCode(...new TextEncoder().encode(url.href)))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return (await this.graph(`/shares/u!${share}/driveItem`, {
      headers: { Prefer: "redeemSharingLinkIfNecessary" },
    })).json();
  }

  listSharePointSites(query = "*"): Promise<DriveSite[]> {
    return this.list(`/sites?${new URLSearchParams({ search: query.trim() || "*" })}`);
  }

  listSiteDrives(siteId: string): Promise<DriveLibrary[]> {
    return this.list(`/sites/${segment(siteId)}/drives`);
  }

  listDriveChildren(driveId: string | null, itemId?: DriveFolder): Promise<DriveItem[]> {
    return this.list(children(drivePath(driveId), itemId));
  }

  async driveItem(driveId: string, itemId: string): Promise<DriveItem> {
    return (await this.graph(`${drivePath(driveId)}/items/${segment(itemId)}`)).json();
  }

  async replaceDriveFile(driveId: string, itemId: string, eTag: string, bytes: Blob): Promise<DriveItem> {
    if (!eTag.trim() || eTag.trim() === "*") throw new Error("Microsoft did not supply a workbook version.");
    return (await this.graph(`${drivePath(driveId)}/items/${segment(itemId)}/content`, {
      method: "PUT", headers: { "If-Match": eTag, "Content-Type": bytes.type }, body: bytes,
    })).json();
  }

  async downloadDriveFile(driveId: string, itemId: string): Promise<Blob> {
    return this.downloadItem(await this.driveItem(driveId, itemId));
  }

  async downloadItem(item: DriveItem): Promise<Blob> {
    const url = microsoftFileUrl(item["@microsoft.graph.downloadUrl"]);
    const response = await checked(await this.request(url, { credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" }));
    return response.blob().catch(() => { throw new Error(offline); });
  }

  /** Microsoft makes the folders of a `path` that are not there yet. `signal` stops it, and nothing is left behind. */
  async uploadDriveFile(driveId: string | null, parentId: DriveFolder | undefined, filename: string, bytes: Blob, contentType: string,
    conflict: "fail" | "replace" | "rename" = "fail", progress: (fraction: number) => void = () => {}, signal?: AbortSignal): Promise<DriveItem> {
    if (!filename.trim() || /["*:<>?/\\|]/.test(filename) || /[. ]$/.test(filename)) throw new Error("Use a valid Microsoft filename.");
    const target = `${drivePath(driveId)}/${folderAt(parentId)}${typeof parentId === "object" ? "" : ":"}/${segment(filename)}:`;
    const option = "@microsoft.graph.conflictBehavior";
    if (bytes.size <= smallUploadLimit) {
      const response = await this.graph(`${target}/content?${new URLSearchParams({ [option]: conflict })}`, {
        method: "PUT", headers: { "Content-Type": contentType }, body: bytes, signal: signal ?? null,
      });
      progress(1);
      return response.json();
    }
    const session: { uploadUrl: string } = await (await this.graph(`${target}/createUploadSession`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ item: { name: filename, [option]: conflict } }), signal: signal ?? null,
    })).json();
    const uploadUrl = microsoftFileUrl(session.uploadUrl);
    try {
      for (let start = 0; start < bytes.size; start += chunkSize) {
        const end = Math.min(start + chunkSize, bytes.size);
        const response = await checked(await this.request(uploadUrl, {
          method: "PUT", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
          headers: { "Content-Range": `bytes ${start}-${end - 1}/${bytes.size}` },
          body: bytes.slice(start, end), signal: signal ?? null,
        }));
        progress(end / bytes.size);
        if (response.status !== 202) return await response.json();
      }
      throw new Error("Microsoft did not confirm that the file was saved.");
    } catch (error) {
      await this.request(uploadUrl, { method: "DELETE", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" }).catch(() => {});
      throw error;
    }
  }
}
