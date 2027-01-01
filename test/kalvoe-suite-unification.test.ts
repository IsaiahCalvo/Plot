import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTH_STORAGE_KEY, kalvoeSharedAuthStorage as authStorage } from "../src/suite/kalvoe-shared-auth-storage.ts";
import { getLinkedIdentities, linkOAuthProvider, unlinkIdentityAccount } from "../src/suite/suite-account.ts";
import { downloadSuiteTransfer, listProjectCrossAppAssets, readSuiteTransfer, transferUrl, uploadSuiteTransfer } from "../src/suite/suite-transfer.ts";
import { PDFDocument } from "pdf-lib";
import { newProjectDocument } from "../src/document/new-project.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";
import { saveOAuthIntent, takeOAuthIntent } from "../src/suite/oauth-intent.ts";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(async () => ({ data: { session: { access_token: "test-token" } } })),
  getUserIdentities: vi.fn(),
  linkIdentity: vi.fn(),
  unlinkIdentity: vi.fn(),
  rpc: vi.fn(),
  archivedRows: [] as { id: string }[],
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: mocks, rpc: mocks.rpc,
    from: () => ({ select: () => ({ eq: () => ({ not: async () => ({ data: mocks.archivedRows }) }) }) }),
  }),
}));

const projectId = "5d06fd02-7c4d-4599-bf87-b43ee49f71bc";
const transferId = "3fa0cdf2-45ea-4b1e-9f29-e8dc630306ea";

function browser(hostname: string) {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, val: string) => { data.set(key, val); },
    removeItem: (key: string) => { data.delete(key); },
  } as Storage;
  const cookies = new Map<string, string>();
  const writes: string[] = [];
  vi.stubGlobal("window", { location: { hostname, origin: `https://${hostname}` }, localStorage: storage });
  vi.stubGlobal("document", {
    get cookie() { return [...cookies].map(([key, value]) => `${key}=${value}`).join("; "); },
    set cookie(raw: string) {
      writes.push(raw);
      const [pair] = raw.split(";");
      const [key, value] = pair!.split("=");
      if (raw.includes("Max-Age=0;")) cookies.delete(key!);
      else cookies.set(key!, value!);
    },
  });
  return { storage, cookies, writes };
}

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("shared Kal Voe sign-in", () => {
  it("moves the old session to shared cookies and clears the cookies on sign-out", () => {
    const { storage, cookies, writes } = browser("plot.kalvoe.com");
    const value = "é%".repeat(900);
    storage.setItem("plot.suite.auth", value);
    expect(authStorage.getItem(AUTH_STORAGE_KEY)).toBe(value);
    expect(cookies.get("kv_sb_auth.0")).toHaveLength(3000);
    expect(cookies.size).toBeGreaterThan(1);
    expect(writes[0]).toContain("Max-Age=34560000; Domain=.kalvoe.com; Path=/; SameSite=Lax; Secure");
    expect(authStorage.getItem(AUTH_STORAGE_KEY)).toBe(value);
    expect(storage.getItem("plot.suite.auth")).toBeNull();
    authStorage.setItem(AUTH_STORAGE_KEY, "short");
    expect(cookies.size).toBe(1);
    authStorage.removeItem(AUTH_STORAGE_KEY);
    expect(cookies.size).toBe(0);
    expect(writes.at(-1)).toContain("kv_sb_auth.15=; Max-Age=0");
  });

  it.each(["localhost", "plot.pages.dev", "evilkalvoe.com"])("migrates to local storage on %s", (host) => {
    const { storage, writes } = browser(host);
    storage.setItem("plot.suite.auth", "session");
    expect(authStorage.getItem(AUTH_STORAGE_KEY)).toBe("session");
    expect(storage.getItem(AUTH_STORAGE_KEY)).toBe("session");
    expect(storage.getItem("plot.suite.auth")).toBeNull();
    expect(writes).toEqual([]);
    authStorage.removeItem(AUTH_STORAGE_KEY);
    expect(storage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it("links on the one accounts page in a browser on kalvoe.com, never through the sign-in server's own address", async () => {
    const went: string[] = [];
    const href = "https://plot.kalvoe.com/?job=7";
    const win: Record<string, unknown> = { navigator: { onLine: true, userAgent: "Chrome" }, location: { protocol: "https:", hostname: "plot.kalvoe.com", search: "?job=7", href, origin: "https://plot.kalvoe.com", assign: (to: string) => went.push(to) } };
    win.top = win;
    vi.stubGlobal("window", win);
    await linkOAuthProvider("google");
    const page = new URL(went[0]!);
    expect(page.origin + page.pathname).toBe("https://accounts.kalvoe.com/link");
    expect(page.searchParams.get("provider")).toBe("google");
    expect(page.searchParams.get("return_to")).toBe(href);
    expect(mocks.linkIdentity).not.toHaveBeenCalled();
  });

  it("links Google and Microsoft and requires one identity to remain", async () => {
    browser("plot.kalvoe.com");
    mocks.linkIdentity.mockResolvedValue({ error: null });
    mocks.unlinkIdentity.mockResolvedValue({ error: null });
    const google = { identity_id: "1", id: "1", user_id: "u", provider: "google" };
    const azure = { identity_id: "2", id: "2", user_id: "u", provider: "azure" };
    await linkOAuthProvider("google");
    await linkOAuthProvider("azure");
    expect(mocks.linkIdentity).toHaveBeenNthCalledWith(1, { provider: "google", options: { redirectTo: "https://plot.kalvoe.com/" } });
    expect(mocks.linkIdentity).toHaveBeenNthCalledWith(2, { provider: "azure", options: { redirectTo: "https://plot.kalvoe.com/", scopes: "email" } });
    mocks.getUserIdentities.mockResolvedValue({ data: { identities: [google, azure] } });
    expect(await getLinkedIdentities()).toEqual([google, azure]);
    await unlinkIdentityAccount(azure);
    expect(mocks.unlinkIdentity).toHaveBeenCalledWith(azure);
    expect(mocks.rpc).toHaveBeenCalledWith("begin_auth_change", { p_action: "identity" });
    mocks.getUserIdentities.mockResolvedValue({ data: { identities: [google] } });
    await expect(unlinkIdentityAccount(google)).rejects.toThrow("at least one");
    expect(mocks.unlinkIdentity).toHaveBeenCalledTimes(1);
  });
});

describe("suite packages", () => {
  const ids = { projectId, transferId };
  const query = `?project=${projectId}&transfer=${transferId}`;

  it.each(["survey", "walkthru"] as const)("uploads, commits, and builds the %s link", async (targetApp) => {
    const bytes = new Uint8Array([1, 2, 3]);
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ transferId, uploadUrl: "https://bucket.r2.cloudflarestorage.com/upload" }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(Response.json({ ok: true, transferId }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await uploadSuiteTransfer(projectId, targetApp, "Collier", bytes, projectId)).toEqual(ids);
    expect(JSON.parse(fetchMock.mock.calls[0]![1]!.body as string)).toEqual({
      op: "upload", projectId, sourceApp: "plot", targetApp, title: "Collier", kind: "kvjob", bytes: 3, metadata: { sourceId: projectId },
    });
    expect(fetchMock.mock.calls[1]).toEqual(["https://bucket.r2.cloudflarestorage.com/upload", {
      method: "PUT", body: bytes, headers: { "Content-Type": "application/zip" }, redirect: "error",
    }]);
    expect(JSON.parse(fetchMock.mock.calls[2]![1]!.body as string)).toEqual({ op: "commit", transferId, bytes: 3 });
    expect(transferUrl(targetApp, ids).href).toBe(`https://${targetApp}.kalvoe.com${targetApp === "survey" ? "/" : "/import"}${query}`);
  });

  it.each(["survey", "walkthru"] as const)("keeps the %s receiver link through OAuth and reads its package", async (sourceApp) => {
    const { storage } = browser("plot.kalvoe.com");
    saveOAuthIntent(storage, query);
    const callback = new URL("https://plot.kalvoe.com/");
    expect(takeOAuthIntent(storage, callback)).toBe(true);
    expect(readSuiteTransfer(callback.search)).toEqual(ids);
    const bytes = Uint8Array.from(zipSync({ "package.json": strToU8(JSON.stringify({ format: "kalvoe.job", sourceApp })) }));
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ ...ids, sourceApp, targetApp: "plot", kind: "kvjob", downloadUrl: "https://survey.kalvoe.com/download", bytes: bytes.length }))
      .mockResolvedValueOnce(new Response(bytes));
    vi.stubGlobal("fetch", fetchMock);
    const downloaded = await downloadSuiteTransfer(ids);
    expect(downloaded.sourceApp).toBe(sourceApp);
    expect(readWalkFile(downloaded.bytes, downloaded.sourceApp).pkg.sourceApp).toBe(sourceApp);
    expect(JSON.parse(fetchMock.mock.calls[0]![1]!.body as string)).toEqual({ op: "download", transferId });
  });

  it("sends and takes in a file on its own, with no project (KAL-1001)", async () => {
    const own = { projectId: null, transferId };
    const bytes = Uint8Array.from(zipSync({ "package.json": strToU8(JSON.stringify({ format: "kalvoe.job", sourceApp: "walkthru" })) }));
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ transferId, uploadUrl: "https://bucket.r2.cloudflarestorage.com/upload" }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(Response.json({ ok: true, transferId }))
      .mockResolvedValueOnce(Response.json({ transferId, projectId: null, sourceApp: "walkthru", targetApp: "plot", kind: "kvjob", downloadUrl: "https://survey.kalvoe.com/download", bytes: bytes.length }))
      .mockResolvedValueOnce(new Response(bytes))
      .mockResolvedValueOnce(Response.json({ ...ids, sourceApp: "walkthru", targetApp: "plot", kind: "kvjob", downloadUrl: "https://survey.kalvoe.com/download", bytes: bytes.length }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await uploadSuiteTransfer(null, "survey", "Collier", new Uint8Array([1]))).toEqual(own);
    expect(JSON.parse(fetchMock.mock.calls[0]![1]!.body as string)).not.toHaveProperty("projectId");
    expect(transferUrl("survey", own).href).toBe(`https://survey.kalvoe.com/?transfer=${transferId}`);
    expect(readSuiteTransfer(`?transfer=${transferId}`)).toEqual(own);
    expect(readSuiteTransfer(`?project=nope&transfer=${transferId}`)).toBeNull();
    expect(readSuiteTransfer("")).toBeNull();
    expect((await downloadSuiteTransfer(own)).sourceApp).toBe("walkthru");
    // A link with no project never opens a file that belongs to one.
    await expect(downloadSuiteTransfer(own)).rejects.toThrow("Plot couldn't find a job package");
  });

  it.each(["https://evil.example/file", "https://survey.kalvoe.com.evil.example/file", "http://survey.kalvoe.com/file"])(
    "rejects untrusted upload and download URLs before fetching %s",
    async (url) => {
      const fetchMock = vi.fn<typeof fetch>()
        .mockResolvedValueOnce(Response.json({ transferId, uploadUrl: url }))
        .mockResolvedValueOnce(Response.json({
          ...ids, sourceApp: "survey", targetApp: "plot", kind: "kvjob", bytes: 1, downloadUrl: url,
        }));
      vi.stubGlobal("fetch", fetchMock);
      await expect(uploadSuiteTransfer(projectId, "survey", "Collier", new Uint8Array([1])))
        .rejects.toThrow("Plot couldn't start the transfer.");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await expect(downloadSuiteTransfer(ids)).rejects.toThrow("Plot couldn't find a job package for this project.");
      expect(fetchMock).toHaveBeenCalledTimes(2);
    },
  );

  it("imports a Survey PDF, unmatched marker, and markup", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([612, 792]);
    const pkg = {
      format: "kalvoe.job", sourceApp: "survey",
      pages: [{ pageId: "survey-doc:1", file: "pages/floor.pdf", source: { app: "survey", nativeId: "survey-doc:1" } }],
      items: [{ suiteId: "marker-a", tag: "Lobby pin", pageId: "survey-doc:1", position: { x: 0.4, y: 0.5 }, library: { categoryName: "Unknown" } }],
      annotations: [{ kind: "markup", shape: "line", id: "markup-a", pageId: "survey-doc:1", points: [{ x: 0.2, y: 0.3 }, { x: 0.4, y: 0.5 }] }],
    };
    const bytes = zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "pages/floor.pdf": await pdf.save() });
    const job = newProjectDocument({ name: "Survey import" });
    const plan = await planWalkImport(job, readWalkFile(bytes, "survey"));
    expect(plan.pages).toHaveLength(1);
    expect(plan.actions).toContainEqual(expect.objectContaining({ type: "placeUnderlay" }));
    const marks = plan.actions.find((action) => action.type === "addFieldMarks");
    expect(marks?.type === "addFieldMarks" && marks.shapes).toHaveLength(2);
  });

  it("matches ready transfers to project assets and handles an unavailable RPC", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { documents: [{ id: projectId, name: "First floor" }], walkthroughs: [] } })
      .mockResolvedValueOnce({ error: { code: "PGRST202" } });
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(Response.json({ transfers: [{ id: transferId, source_app: "survey", target_app: "plot", metadata: { sourceId: projectId }, created_at: "2026-12-22T14:05:00+00:00" }] }))
      .mockResolvedValueOnce(new Response(null, { status: 404 })));
    expect(await listProjectCrossAppAssets(projectId)).toEqual([{ id: projectId, name: "First floor", app: "survey", transferId, sentAt: "2026-12-22T14:05:00+00:00" }]);
    expect(mocks.rpc).toHaveBeenCalledWith("suite_list_project_assets", { p_project_id: projectId });
    expect(await listProjectCrossAppAssets(projectId)).toEqual([]);
  });

  const surveyDocuments = [
    { id: "8231c1c7-2f6d-415b-8192-59f729ca97db", name: "First floor" },
    { id: "95c30252-4594-4a4c-b2ec-2b0f804de53c", name: "Second floor" },
  ];
  const surveyImports = [transferId, "9593d5d1-8ef0-49e5-b99c-c5fa5c2a4642"].map((id, index) => ({
    id, source_app: "survey", target_app: "plot",
    metadata: { mode: "import", sourceId: surveyDocuments[index]!.id },
  }));
  const legacyImport = {
    ...surveyImports[0]!, id: "e70fcc67-2f24-44be-8595-e2a5514274a4", metadata: { mode: "import" },
  };

  it("binds each Survey document to its own import transfer", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { documents: surveyDocuments } });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({
      transfers: [legacyImport, ...surveyImports.slice().reverse()],
    })));
    expect(await listProjectCrossAppAssets(projectId)).toEqual(surveyDocuments.map((doc, index) => ({
      ...doc, app: "survey", transferId: surveyImports[index]!.id,
    })));
  });

  it("leaves out a Survey document that is in Survey's Archive (Survey #2222)", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { documents: surveyDocuments } });
    mocks.archivedRows = [{ id: surveyDocuments[1]!.id }];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ transfers: [] })));
    expect((await listProjectCrossAppAssets(projectId)).map((doc) => doc.name)).toEqual(["First floor"]);
    mocks.archivedRows = [];
  });

  it.each([
    { documents: surveyDocuments.slice(0, 1), transfers: [surveyImports[1], legacyImport], expected: [legacyImport.id] },
    { documents: surveyDocuments.slice(0, 1), transfers: [surveyImports[1]], expected: [undefined] },
    { documents: surveyDocuments.slice(0, 1), transfers: [legacyImport, { ...legacyImport, id: transferId }], expected: [undefined] },
    { documents: surveyDocuments, transfers: [legacyImport], expected: [undefined, undefined] },
  ])("uses a legacy Survey import only when the match is unambiguous", async ({ documents, transfers, expected }) => {
    mocks.rpc.mockResolvedValueOnce({ data: { documents } });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ transfers })));
    expect((await listProjectCrossAppAssets(projectId)).map((doc) => doc.transferId)).toEqual(expected);
  });

  it("allows both canonical app origins in the Plot connect policy", () => {
    const headers = readFileSync(new URL("../public/_headers", import.meta.url), "utf-8");
    expect(headers.match(/connect-src[^;]+/)?.[0]).toContain("https://walkthru.kalvoe.com");
    expect(headers.match(/connect-src[^;]+/)?.[0]).toContain("https://survey.kalvoe.com");
  });
});
