const authority = "https://login.microsoftonline.com/common/oauth2/v2.0";
const graph = "https://graph.microsoft.com/v1.0";
const scope = "User.Read Files.ReadWrite.All Sites.ReadWrite.All openid profile offline_access";
const sharedClientId = "0da81a9e-2b05-46ee-b826-5efc5114c765";
const pendingKey = "plot.microsoft.pending";
const tokenKey = "plot.microsoft.token";
const smallUploadLimit = 4 * 1024 * 1024;
const chunkSize = 10 * 320 * 1024;
export const microsoftHosts = ["*.sharepoint.com", "*.1drv.com", "*.livefilestore.com", "*.microsoftpersonalcontent.com", "api.onedrive.com"];

type Token = { access_token: string; refresh_token?: string; expires_in: number; expiresAt: number };
type Intent = { state: string; verifier: string; redirect: string; returnPath: string; mode: string; started: number };
export type DriveItem = {
  id: string;
  name: string;
  webUrl?: string;
  folder?: object;
  file?: { mimeType?: string };
  parentReference?: { driveId?: string };
  remoteItem?: Omit<DriveItem, "remoteItem">;
  "@microsoft.graph.downloadUrl"?: string;
};
export type DriveSite = { id: string; displayName?: string; name: string };
export type DriveLibrary = { id: string; name: string };
type Page<T> = { value: T[]; "@odata.nextLink"?: string };

export class DriveError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

function clientId(): string {
  return import.meta.env.VITE_MS_CLIENT_ID?.trim()
    || (location.hostname === "plot.kalvoe.com" ? sharedClientId : "");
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

export async function connectMicrosoft(mode: string, plotPath?: string | null): Promise<void> {
  const id = clientId();
  if (!id) throw new Error("Microsoft is not set up on this site. Set VITE_MS_CLIENT_ID and register this site's root URL in Microsoft Entra.");
  const verifier = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const back = new URL(location.href);
  if (plotPath) back.searchParams.set("plot", plotPath);
  const intent: Intent = {
    state: `plot-ms-${crypto.randomUUID()}`, verifier, redirect: `${location.origin}/`,
    returnPath: back.pathname + back.search + back.hash, mode, started: Date.now(),
  };
  const url = await microsoftAuthUrl(id, intent.redirect, intent.state, verifier);
  sessionStorage.setItem(pendingKey, JSON.stringify(intent));
  location.assign(url);
}

async function exchange(fields: Record<string, string>): Promise<Token> {
  const response = await fetch(`${authority}/token`, {
    method: "POST",
    credentials: "omit",
    redirect: "error",
    body: new URLSearchParams({ client_id: clientId(), scope, ...fields }),
  });
  if (!response.ok) throw new DriveError(response.status, "Microsoft sign-in expired or failed. Connect Microsoft again.");
  const token = await response.json() as Token;
  if (!token.access_token || !Number.isFinite(token.expires_in)) throw new Error("Microsoft did not return a valid session.");
  return { ...token, expiresAt: Date.now() + token.expires_in * 1000 };
}

export async function finishMicrosoftSignIn(): Promise<{ mode: string; error?: string } | null> {
  const query = new URLSearchParams(location.search);
  if (!query.get("state")?.startsWith("plot-ms-")) return null;
  const raw = sessionStorage.getItem(pendingKey);
  sessionStorage.removeItem(pendingKey);
  const intent = raw ? JSON.parse(raw) as Intent : null;
  const back = new URL(intent?.returnPath ?? "/", location.origin);
  history.replaceState(history.state, "", back.origin === location.origin ? back.href : "/");
  const mode = intent?.mode ?? "account";
  if (!intent || intent.state !== query.get("state") || Date.now() - intent.started > 10 * 60_000) {
    return { mode, error: "Microsoft sign-in expired. Connect Microsoft again." };
  }
  const code = query.get("code");
  if (!code) return { mode, error: "Microsoft sign-in was canceled or denied. Check your access and try again." };
  try {
    const token = await exchange({ grant_type: "authorization_code", code, code_verifier: intent.verifier, redirect_uri: intent.redirect });
    sessionStorage.setItem(tokenKey, JSON.stringify(token));
    return { mode };
  } catch (error) {
    return { mode, error: error instanceof Error ? error.message : "Could not connect Microsoft." };
  }
}

function readToken(): Token | null {
  try { return JSON.parse(sessionStorage.getItem(tokenKey) ?? "null") as Token | null; }
  catch { return null; }
}

export function microsoftConnected(): boolean {
  const token = readToken();
  return Boolean(token && (token.refresh_token || token.expiresAt > Date.now()));
}

export function disconnectMicrosoft(): void {
  sessionStorage.removeItem(tokenKey);
  sessionStorage.removeItem(pendingKey);
}

let refresh: Promise<string> | undefined;
async function accessToken(rejected?: string): Promise<string> {
  const token = readToken();
  if (token && token.access_token !== rejected && token.expiresAt > Date.now() + 60_000) return token.access_token;
  if (!token?.refresh_token) throw new DriveError(401, "Connect Microsoft to browse your files.");
  refresh ??= exchange({ grant_type: "refresh_token", refresh_token: token.refresh_token }).then((next) => {
    if (readToken()?.access_token !== token.access_token) throw new Error("Microsoft was disconnected.");
    sessionStorage.setItem(tokenKey, JSON.stringify({ ...next, refresh_token: next.refresh_token ?? token.refresh_token }));
    return next.access_token;
  }).catch((error: unknown) => {
    if (error instanceof DriveError && error.status === 400 && readToken()?.access_token === token.access_token) disconnectMicrosoft();
    throw error;
  }).finally(() => { refresh = undefined; });
  return refresh;
}

async function checked(response: Response): Promise<Response> {
  if (response.ok) return response;
  const detail: { error?: { message?: string } } = await response.json().catch(() => ({}));
  throw new DriveError(response.status, detail.error?.message ?? `Microsoft could not finish the request (${response.status}).`);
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
const children = (base: string, item?: string) => item ? `${base}/items/${segment(item)}/children` : `${base}/root/children`;
const drivePath = (drive: string) => `/drives/${segment(drive)}`;

export class MicrosoftDrive {
  constructor(private readonly authorize = accessToken, private readonly request = globalThis.fetch.bind(globalThis)) {}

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

  async resolveShareLink(value: string): Promise<DriveItem> {
    const url = microsoftFileUrl(value.trim(), true);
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

  listDriveChildren(driveId: string, itemId?: string): Promise<DriveItem[]> {
    return this.list(children(drivePath(driveId), itemId));
  }

  async downloadDriveFile(driveId: string, itemId: string): Promise<Blob> {
    const item: DriveItem = await (await this.graph(`${drivePath(driveId)}/items/${segment(itemId)}`)).json();
    const url = microsoftFileUrl(item["@microsoft.graph.downloadUrl"]);
    const response = await checked(await this.request(url, { credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" }));
    return response.blob();
  }

  async uploadDriveFile(driveId: string, parentId: string | undefined, filename: string, bytes: Blob, contentType: string,
    conflict: "fail" | "replace" | "rename" = "fail", progress: (fraction: number) => void = () => {}): Promise<DriveItem> {
    if (!filename.trim() || /["*:<>?/\\|]/.test(filename) || /[. ]$/.test(filename)) throw new Error("Use a valid Microsoft filename.");
    const parent = parentId ? `items/${segment(parentId)}` : "root";
    const target = `${drivePath(driveId)}/${parent}:/${segment(filename)}:`;
    const option = "@microsoft.graph.conflictBehavior";
    if (bytes.size <= smallUploadLimit) {
      const response = await this.graph(`${target}/content?${new URLSearchParams({ [option]: conflict })}`, {
        method: "PUT", headers: { "Content-Type": contentType }, body: bytes,
      });
      progress(1);
      return response.json();
    }
    const session: { uploadUrl: string } = await (await this.graph(`${target}/createUploadSession`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ item: { name: filename, [option]: conflict } }),
    })).json();
    const uploadUrl = microsoftFileUrl(session.uploadUrl);
    try {
      for (let start = 0; start < bytes.size; start += chunkSize) {
        const end = Math.min(start + chunkSize, bytes.size);
        const response = await checked(await this.request(uploadUrl, {
          method: "PUT", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
          headers: { "Content-Range": `bytes ${start}-${end - 1}/${bytes.size}` },
          body: bytes.slice(start, end),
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
