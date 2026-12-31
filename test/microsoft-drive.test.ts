import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { exportMenuHtml, shareExportItems } from "../src/shell/head-menus.ts";
import { homeImportBodyHtml, showHomeImport } from "../src/shell/home-import.ts";
import { accountMenuHtml } from "../src/shell/home.ts";
import { opensHere } from "../src/shell/onedrive-modal.ts";
import { connectMicrosoft, disconnectMicrosoft, finishMicrosoftSignIn, MicrosoftDrive, microsoftAuthUrl, microsoftAccountName, microsoftConnected, microsoftHosts, microsoftFileUrl, realItem } from "../src/suite/microsoft-drive.ts";

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const fake = (handler: (url: URL, init: RequestInit) => Response) => {
  const transport = vi.fn(async (url: URL, init: RequestInit) => handler(url, init));
  return { transport, drive: new MicrosoftDrive(async () => "graph-token", transport as unknown as typeof fetch) };
};

afterEach(() => { vi.unstubAllGlobals(); });

describe("Microsoft connection", () => {
  function browser() {
    const storage = new Map<string, string>();
    const assign = vi.fn<(url: URL) => void>();
    const replaceState = vi.fn();
    const location = {
      origin: "https://plot.kalvoe.com", hostname: "plot.kalvoe.com",
      href: "https://plot.kalvoe.com/?project=123", search: "?project=123", assign,
    };
    vi.stubGlobal("location", location);
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
    vi.stubGlobal("history", { state: null, replaceState });
    return { assign, location, replaceState };
  }

  it("validates the callback state, restores the project, and disconnects the session", async () => {
    const { assign, location, replaceState } = browser();
    const tokenFetch = vi.fn(async () => json({ access_token: "access", expires_in: 3600, refresh_token: "refresh" }));
    vi.stubGlobal("fetch", tokenFetch);
    await connectMicrosoft("save", "Test/Plan.plt");
    const authorize = assign.mock.calls[0]?.[0] as URL;
    location.search = `?code=authorization&state=${authorize.searchParams.get("state")}`;
    expect(await finishMicrosoftSignIn()).toEqual({ mode: "save" });
    expect(replaceState).toHaveBeenCalledWith(null, "", "https://plot.kalvoe.com/?project=123&plot=Test%2FPlan.plt");
    expect(tokenFetch).toHaveBeenCalledTimes(1);
    expect(microsoftConnected()).toBe(true);
    disconnectMicrosoft();
    expect(microsoftConnected()).toBe(false);
  });

  it("signs in from a tab of its own in a browser, so the save window and what was typed stay", async () => {
    const { assign, location } = browser();
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => { kept.set(key, value); },
      removeItem: (key: string) => { kept.delete(key); },
    });
    const tab = { opener: {}, document: { title: "", body: { style: {}, textContent: "" } }, location: { replace: vi.fn<(url: string) => void>() }, close: vi.fn() };
    const open = vi.fn<() => typeof tab | null>(() => tab);
    const here = { open, location };
    vi.stubGlobal("window", { ...here, parent: undefined });
    vi.stubGlobal("document", { cookie: "", addEventListener: vi.fn(), removeEventListener: vi.fn() });
    Object.assign(globalThis.window, { parent: globalThis.window });
    const tokenFetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => json({ access_token: "access", expires_in: 3600, refresh_token: "refresh" }));
    vi.stubGlobal("fetch", tokenFetch);

    // What public/sign-in-answer.js does in the tab Microsoft sends back.
    const comeBack = (search: string) => new Function("location", "localStorage", readFileSync("public/sign-in-answer.js", "utf8"))({ search, replace: vi.fn() }, localStorage);
    const sent = async (call: number) => {
      await vi.waitFor(() => expect(tab.location.replace).toHaveBeenCalledTimes(call));
      return new URL(tab.location.replace.mock.calls[call - 1]![0]).searchParams.get("state")!;
    };
    const waiting = connectMicrosoft("save", "Test/Plan.plt");
    comeBack(`?code=authorization&state=${await sent(1)}`);
    await waiting;
    expect(microsoftConnected()).toBe(true);
    expect(assign).not.toHaveBeenCalled();
    expect(String(tokenFetch.mock.calls[0]![1].body)).toMatch(/code=authorization.*code_verifier=[0-9a-f]{64}/);
    expect(tab.close).toHaveBeenCalledTimes(1);

    // The window was closed: nobody waits, and nothing connects.
    disconnectMicrosoft();
    const closed = new AbortController();
    const given = connectMicrosoft("save", null, { signal: closed.signal });
    const state = await sent(2);
    closed.abort();
    await given;
    comeBack(`?code=late&state=${state}`);
    expect(microsoftConnected()).toBe(false);
    expect(kept.has("kalvoe.sign-in-tab")).toBe(false);

    // The browser blocked the tab: the page goes to Microsoft itself, as before.
    open.mockReturnValueOnce(null);
    await connectMicrosoft("save");
    expect(assign).toHaveBeenCalledTimes(1);
  });

  /** A connected window whose kept things outlive the visit. */
  function connected(token: object) {
    browser();
    const kept = new Map<string, string>([["plot.microsoft.token", JSON.stringify(token)]]);
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => kept.set(key, value),
      removeItem: (key: string) => kept.delete(key),
    });
    return kept;
  }

  it("is still linked in the next visit, names the account, and forgets both when unlinked", () => {
    const claims = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ preferred_username: "zoé@example.com" })))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const kept = connected({ access_token: "a", refresh_token: "r", id_token: `x.${claims}.y`, expiresAt: Date.now() - 1, since: Date.now() - 60_000 });
    expect(microsoftConnected()).toBe(true);
    expect(microsoftAccountName()).toBe("zoé@example.com");
    disconnectMicrosoft();
    expect(kept.size).toBe(0);
    expect(microsoftAccountName()).toBe("");
  });

  it("does not say linked once Microsoft has ended the sign-in, a day after it began", () => {
    connected({ access_token: "a", refresh_token: "r", expiresAt: Date.now() + 60_000, since: Date.now() - 25 * 60 * 60_000 });
    expect(microsoftConnected()).toBe(false);
  });

  it("does not exchange an authorization code from a mismatched state", async () => {
    const { location } = browser();
    const tokenFetch = vi.fn();
    vi.stubGlobal("fetch", tokenFetch);
    await connectMicrosoft("import");
    location.search = "?code=authorization&state=plot-ms-wrong";
    expect(await finishMicrosoftSignIn()).toMatchObject({ mode: "import", error: expect.stringContaining("expired") });
    expect(tokenFetch).not.toHaveBeenCalled();
    expect(microsoftConnected()).toBe(false);
  });
});

describe("Microsoft drive", () => {
  it("builds the Entra authorization URL with the S256 PKCE challenge", async () => {
    const redirect = "https://plot.kalvoe.com/";
    const url = await microsoftAuthUrl("client", redirect, "plot-ms-123", "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");
    expect(url.origin).toBe("https://login.microsoftonline.com");
    expect(url.pathname).toBe("/common/oauth2/v2.0/authorize");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: "client", redirect_uri: redirect, state: "plot-ms-123", response_type: "code",
      response_mode: "query", code_challenge_method: "S256",
      code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    });
    expect(url.searchParams.get("scope")).toContain("offline_access");
  });

  it("searches sites, follows Graph pagination, and lists libraries and folders", async () => {
    const { drive, transport } = fake((url, init) => {
      expect(new Headers(init.headers).get("authorization")).toBe("Bearer graph-token");
      if (url.searchParams.has("$skiptoken")) return json({ value: [{ id: "b", name: "Second" }] });
      if (url.pathname.endsWith("/sites")) return json({
        value: [{ id: "a,b,c", name: "First" }],
        "@odata.nextLink": "https://graph.microsoft.com/v1.0/sites?$skiptoken=another",
      });
      if (url.pathname.endsWith("/drives")) return json({ value: [{ id: "drive", name: "Documents" }] });
      return json({ value: [{ id: "f", name: "Plan.pdf" }] });
    });
    expect(await drive.listSharePointSites("North & South")).toHaveLength(2);
    expect(transport.mock.calls[0]?.[0].searchParams.get("search")).toBe("North & South");
    expect(await drive.listSiteDrives("a,b,c")).toEqual([{ id: "drive", name: "Documents" }]);
    expect(await drive.listDriveChildren("drive", "A/B")).toEqual([{ id: "f", name: "Plan.pdf" }]);
    expect(transport.mock.calls.map(([url]) => url.pathname)).toEqual([
      "/v1.0/sites", "/v1.0/sites", "/v1.0/sites/a%2Cb%2Cc/drives", "/v1.0/drives/drive/items/A%2FB/children",
    ]);
  });

  it("blocks pagination from sending a Graph token to another host", async () => {
    const { drive, transport } = fake(() => json({ value: [], "@odata.nextLink": "https://other.example/v1.0/sites" }));
    await expect(drive.listSharePointSites()).rejects.toThrow("invalid Graph link");
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("lists shared shortcuts and resolves links with the Graph shares API", async () => {
    const shortcut = { id: "shortcut", name: "Shared", remoteItem: { id: "remote", name: "Shared" } };
    const { drive, transport } = fake((url) => url.pathname.endsWith("/children")
      ? json({ value: [shortcut, { id: "my-file", name: "Mine" }] })
      : json(shortcut.remoteItem));
    expect(await drive.listSharedWithMe()).toEqual([shortcut]);
    expect(await drive.resolveShareLink("https://contoso.sharepoint.com/:f:/s/Team/test")).toEqual(shortcut.remoteItem);
    expect(transport.mock.calls[1]?.[0].pathname).toMatch(/^\/v1\.0\/shares\/u![\w-]+\/driveItem$/);
  });

  it("names a shared folder by its row: a personal account's remote part has no name (KAL-1016)", () => {
    const row = { id: "here", name: "Team Documents", parentReference: { driveId: "mine" }, remoteItem: { id: "there", folder: {}, parentReference: { driveId: "theirs" } } };
    expect(realItem(row)).toEqual({ id: "there", name: "Team Documents", folder: {}, parentReference: { driveId: "theirs" } });
    expect(realItem({ id: "file", name: "Plan.pdf" })).toEqual({ id: "file", name: "Plan.pdf" });
  });

  it("blames a wrong pasted link on the link, not on Microsoft", async () => {
    const { drive, transport } = fake(() => json({}));
    for (const link of ["https://example.com/x", "not a link", ""]) {
      await expect(drive.resolveShareLink(link)).rejects.toThrow("That isn't a OneDrive or SharePoint link.");
    }
    expect(transport).not.toHaveBeenCalled();
  });

  it("fetches the approved download URL without authorization or referrer", async () => {
    const { drive, transport } = fake((url) => url.hostname === "graph.microsoft.com"
      ? json({ "@microsoft.graph.downloadUrl": "https://contoso.sharepoint.com/file?sig=abc" })
      : new Response("file"));
    expect(await (await drive.downloadDriveFile("drive", "item")).text()).toBe("file");
    expect(transport.mock.calls[1]?.[1]).toEqual({ credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" });
    expect(() => microsoftFileUrl("https://contoso.sharepoint.com.other.example/file")).toThrow();
    expect(() => microsoftFileUrl("http://contoso.sharepoint.com/file")).toThrow();
    expect(() => microsoftFileUrl("https://a:b@contoso.sharepoint.com/file")).toThrow();
  });

  it("puts exactly 4 MiB directly and sends the requested conflict choice", async () => {
    const { drive, transport } = fake((url) => {
      const choice = url.searchParams.get("@microsoft.graph.conflictBehavior");
      if (choice === "fail") return json({ error: { message: "Already exists" } }, 409);
      return json({ id: "file", name: choice === "rename" ? "Plan 1.pdf" : "Plan.pdf" });
    });
    const bytes = new Blob([new Uint8Array(4 * 1024 * 1024)]);
    const save = (choice: "fail" | "replace" | "rename") => drive.uploadDriveFile("drive", "folder", "Plan #1.pdf", bytes, "application/pdf", choice);
    await expect(save("fail")).rejects.toMatchObject({ status: 409 });
    await expect(save("replace")).resolves.toMatchObject({ name: "Plan.pdf" });
    await expect(save("rename")).resolves.toMatchObject({ name: "Plan 1.pdf" });
    for (const [url, request] of transport.mock.calls) {
      expect(url.pathname).toBe("/v1.0/drives/drive/items/folder:/Plan%20%231.pdf:/content");
      expect(request).toMatchObject({ method: "PUT", body: bytes });
    }
  });

  it("uses an upload session just above 4 MiB and sends aligned ranges without a token", async () => {
    const total = 4 * 1024 * 1024 + 1;
    const first = 10 * 320 * 1024;
    const progress = vi.fn();
    const { drive, transport } = fake((url, init) => {
      if (url.hostname === "graph.microsoft.com") return json({ uploadUrl: "https://upload.up.1drv.com/session" });
      const range = new Headers(init.headers);
      expect(range.has("Authorization")).toBe(false);
      return range.get("Content-Range")?.startsWith("bytes 0-") ? json({ nextExpectedRanges: [`${first}-`] }, 202) : json({ id: "large", name: "Set.pptx" }, 201);
    });
    const bytes = new Blob([new Uint8Array(total)]);
    expect(await drive.uploadDriveFile("drive", undefined, "Set.pptx", bytes, "application/octet-stream", "rename", progress)).toMatchObject({ id: "large" });
    expect(transport.mock.calls[0]?.[0].pathname).toBe("/v1.0/drives/drive/root:/Set.pptx:/createUploadSession");
    expect(JSON.parse(transport.mock.calls[0]?.[1].body as string)).toEqual({ item: { name: "Set.pptx", "@microsoft.graph.conflictBehavior": "rename" } });
    const ranges = transport.mock.calls.slice(1).map(([, init]) => new Headers(init.headers).get("Content-Range"));
    expect(ranges).toEqual([`bytes 0-${first - 1}/${total}`, `bytes ${first}-${total - 1}/${total}`]);
    expect(progress).toHaveBeenLastCalledWith(1);
  });
});

it("allows Microsoft calls under the host CSP and offers Microsoft from Home, Account, and both export menus", () => {
  const headers = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
  const connect = headers.match(/connect-src ([^;]+)/)?.[1]?.split(" ");
  for (const host of ["graph.microsoft.com", "login.microsoftonline.com", ...microsoftHosts]) {
    expect(connect).toContain(`https://${host}`);
  }
  // New / Import is Survey's small window (KAL-1067): one row names OneDrive / SharePoint, with Connect until it is linked.
  const body = homeImportBodyHtml({ storageOnly: false, google: true, googleConnected: false, microsoftConnected: false });
  expect(body).toContain('aria-label="Connect OneDrive / SharePoint" data-home-microsoft');
  expect(homeImportBodyHtml({ storageOnly: true, google: true, googleConnected: true, microsoftConnected: true })).toContain('aria-label="OneDrive / SharePoint" data-home-microsoft');
  expect(showHomeImport).toBeTypeOf("function");
  expect(exportMenuHtml(true)).toContain('data-export-format="microsoft"');
  expect(shareExportItems({ email: null, available: false })).toContainEqual(expect.objectContaining({ id: "export-microsoft" }));
  expect(accountMenuHtml(undefined, "test")).toContain("Connected Storage");
});

// KAL-977
it("says Microsoft's refusals in Plot's words, never Graph's", async () => {
  const words = (status: number, code = "x") => fake(() => json({ error: { code, message: "raw graph words" } }, status)).drive.myDrive().then(() => "", (error: Error) => error.message);
  expect(await words(403)).toBe("Your Microsoft account does not have access to that file or folder.");
  expect(await words(404)).toBe("That file or folder was moved or deleted.");
  expect(await words(429)).toBe("Microsoft is busy. Try again in a moment.");
  expect(await words(507)).toBe("There is no room left in OneDrive for this file.");
  expect(await words(500)).toBe("Microsoft could not finish. Try again in a moment.");
  await expect(fake(() => { throw new TypeError("Failed to fetch"); }).drive.myDrive()).rejects.toThrow("Could not reach Microsoft. Check your connection.");
});

it("offers a Kal Voe job only where Plot can open one: Home, not a page of an open job (#893)", () => {
  expect(opensHere("home", "Survey.kvjob")).toBe(true);
  expect(opensHere("import", "Survey.kvjob")).toBe(false);
  expect(opensHere("home", "Cameras.xlsx")).toBe(true);
  expect(opensHere("excel-link", "Plan.pdf")).toBe(false);
});
