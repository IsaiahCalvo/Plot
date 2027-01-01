import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { SaxesParser } from "saxes";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyAction, parsePlot } from "../src/document/model.ts";
import { issuedSheets } from "../src/document/print.ts";
import { exportVisio } from "../src/document/visio-export.ts";
import { readVisio } from "../src/document/visio-read.ts";
import { readXlsxTabs, writeXlsxBook } from "../src/document/xlsx.ts";
import { connectMicrosoft, MicrosoftDrive, microsoftConnected } from "../src/suite/microsoft-drive.ts";
import { copyLinkedExcel, excelLink, exportLinkedExcel, previewLinkedExcel, pullLinkedExcel, pushLinkedExcel } from "../src/suite/microsoft-excel-sync.ts";
import { signInWithProvider, suiteMicrosoftToken } from "../src/suite/suite-account.ts";
import { exportMenuHtml } from "../src/shell/head-menus.ts";

const teams = vi.hoisted(() => ({ initialize: vi.fn(), authenticate: vi.fn() }));
vi.mock("@microsoft/teams-js", () => ({
  app: { initialize: teams.initialize },
  authentication: { authenticate: teams.authenticate },
}));

const auth = vi.hoisted(() => ({ getSession: vi.fn(), signInWithOAuth: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { ...auth } }) }));
const demo = () => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const item = {
  id: "workbook/1", name: "Schedules.xlsx", eTag: '"old"', file: {},
  webUrl: "https://example.sharepoint.com/sites/team/Schedules.xlsx",
  parentReference: { driveId: "library/1", id: "folder" },
  "@microsoft.graph.downloadUrl": "https://example.sharepoint.com/download",
};
const link = excelLink("library/1", item);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Visio", () => {
  it("writes parseable Visio parts, page sizes, editable device labels and one-dimensional pathways", async () => {
    // A tray prints as two rails, one outline. A conduit prints as one line, so Visio gets a real line.
    const doc = (["tray", "conduit"] as const).reduce((document, kind, i) => applyAction({ document, action: {
      type: "drawPathway", sheetId: "B1", id: `route-${kind}`, kind,
      points: [{ xIn: 4 + i, yIn: 4 }, { xIn: 4 + i, yIn: 8 }, { xIn: 9, yIn: 8 + i }],
    } }), demo());
    const devices = doc.devices.map((device, i) => i === 0 ? { ...device, name: 'A & <B> "C" \u0000 🧰' } : device);
    const asked: number[] = [];
    const bytes = await exportVisio({ ...doc, devices }, { pictures: async (_pdf, asks) => asks.map((ask) => (asked.push(ask.page), { bytes: new Uint8Array([1]), type: ask.photo ? "jpeg" as const : "png" as const })) });
    const zip = unzipSync(bytes);
    for (const [name, part] of Object.entries(zip)) if (!name.startsWith("visio/media/")) new SaxesParser({ xmlns: true }).write(strFromU8(part)).close();
    expect(Object.keys(zip)).toEqual(expect.arrayContaining([
      "[Content_Types].xml", "_rels/.rels", "visio/document.xml", "visio/_rels/document.xml.rels",
      "visio/pages/pages.xml", "visio/pages/_rels/pages.xml.rels", "visio/pages/page1.xml",
    ]));
    expect(strFromU8(zip["visio/pages/pages.xml"]!)).toContain('N="PageWidth"');
    expect(strFromU8(zip["[Content_Types].xml"]!)).toContain('<Default Extension="xml" ContentType="application/xml"/>');
    for (const [name, part] of Object.entries(zip)) {
      if (!name.startsWith("visio/") || !name.endsWith(".xml")) continue;
      expect(strFromU8(part)).toContain('xmlns="http://schemas.microsoft.com/office/visio/2012/main"');
      expect(strFromU8(part)).not.toContain("2011/1/core");
    }
    const pages = readVisio(bytes, "job.vsdx").pages;
    // Every page that prints, as the PDF has it, not the floor plans alone (KAL-1016).
    expect(pages.length).toBe(issuedSheets(doc).length);
    const xml = Object.entries(zip).filter(([name]) => /page\d+\.xml$/.test(name)).map(([, data]) => strFromU8(data)).join("");
    expect(xml).toContain("A &amp; &lt;B&gt; &quot;C&quot;  🧰");
    expect(xml).not.toContain("\u0000");
    expect(xml).toContain('N="BeginX"');
    expect(xml).toContain('N="Property"');
    // Real symbols on Plot's own Layers, each Device one group with its Tag, and the floor plan under them.
    expect(xml.match(/Type="Group"/g)!.length).toBeGreaterThan(20);
    expect(xml).toContain('T="RelCubBezTo"');
    expect(asked.length).toBeGreaterThan(0);
    expect(xml).toContain('Type="Foreign"');
    expect(strFromU8(zip["visio/pages/pages.xml"]!)).toContain('V="Floor plan"');
    expect(exportMenuHtml(true)).toContain('data-export-format="vsdx"');
  });
});

describe("Excel sync", () => {
  it("uploads by item ID with the saved version and returns the new version", async () => {
    const request = vi.fn(async (_url: URL, init: RequestInit) => Response.json({ ...item, eTag: init.method === "PUT" ? '"next"' : item.eTag }));
    const drive = new MicrosoftDrive(async () => "access", request as unknown as typeof fetch);
    const saved = await pushLinkedExcel(drive, link, exportLinkedExcel(demo()));
    expect(saved.eTag).toBe('"next"');
    const [url, init] = request.mock.calls[1]!;
    expect(url.pathname).toBe("/v1.0/drives/library%2F1/items/workbook%2F1/content");
    expect(init.method).toBe("PUT");
    expect(new Headers(init.headers).get("If-Match")).toBe('"old"');
    expect((init.body as Blob).size).toBeGreaterThan(100);
  });

  it.each([[412, "Get the changes first"], [423, "Excel has locked"]])("offers recovery for Graph %i", async (status, message) => {
    const drive = new MicrosoftDrive(async () => "access", (async (_url: URL, init: RequestInit) =>
      init.method === "PUT" ? Response.json({}, { status }) : Response.json(item)) as typeof fetch);
    await expect(pushLinkedExcel(drive, link, new Uint8Array([1]))).rejects.toMatchObject({ status, message: expect.stringContaining(message) });
  });

  it("refuses a changed version before upload and can save a separate copy", async () => {
    const replaceDriveFile = vi.fn();
    await expect(pushLinkedExcel({ driveItem: async () => ({ ...item, eTag: '"new"' }), replaceDriveFile }, link, new Uint8Array())).rejects.toMatchObject({ status: 412 });
    expect(replaceDriveFile).not.toHaveBeenCalled();
    const uploadDriveFile = vi.fn(async () => ({ ...item, id: "copy", name: "Schedules - Plot copy.xlsx" }));
    expect(await copyLinkedExcel({ uploadDriveFile }, link, new Uint8Array())).toMatchObject({ itemId: "copy" });
    expect(uploadDriveFile).toHaveBeenCalledWith(link.driveId, "folder", "Schedules - Plot copy.xlsx", expect.any(Blob), expect.stringContaining("spreadsheetml"), "rename");
  });

  it("pulls a stable version and stages camera and BOM edits without mutating the job", async () => {
    const doc = demo();
    const tabs = await readXlsxTabs(exportLinkedExcel(doc));
    const camera = tabs.find((tab) => tab.sheetName === "Camera Schedule")!;
    const tag = camera.rows[0]!.indexOf("Block Name");
    const description = camera.rows[0]!.findIndex((header) => /^(Block )?Description$/.test(header));
    expect(description).toBeGreaterThanOrEqual(0);
    const changedCamera = camera.rows.find((row, i) => i > 0 && doc.devices.some((device) => device.name === row[tag]))![tag];
    const bytes = writeXlsxBook(tabs.map((tab) => {
      if (tab === camera) return { ...tab, rows: tab.rows.map((row) => row[tag] === changedCamera ? row.map((cell, i) => i === description ? "Changed in Excel" : cell) : row) };
      if (tab.sheetName === "BOM Other Items") return { ...tab, rows: [...tab.rows, ["", "Misc", "", "New in Excel", "Maker", "000123", "2"]] };
      return tab;
    }));
    const latest = { ...item, eTag: '"latest"' };
    const pulled = await pullLinkedExcel({ driveItem: async () => latest, downloadItem: async () => new Blob([new Uint8Array(bytes)]) }, link);
    expect(pulled.link.eTag).toBe('"latest"');
    const preview = await previewLinkedExcel(doc, pulled.bytes);
    expect(preview.tabs).toContain("Patching Schedule");
    expect(doc.devices.find(({ name }) => name === changedCamera)?.description).not.toBe("Changed in Excel");
    expect(preview.after.devices.find(({ name }) => name === changedCamera)?.description).toBe("Changed in Excel");
    expect(preview.after.bomItems).toContainEqual(expect.objectContaining({ description: "New in Excel", qty: 2 }));
  });

  it("rejects unsafe links and discards downloads that changed before review", async () => {
    for (const webUrl of ["http://example.sharepoint.com/a", "https://example.sharepoint.com.evil.test/a", "https://user@example.sharepoint.com/a"]) {
      expect(() => excelLink("d", { ...item, webUrl })).toThrow(/unsupported/);
    }
    const driveItem = vi.fn().mockResolvedValueOnce(item).mockResolvedValueOnce({ ...item, eTag: '"changed"' });
    await expect(pullLinkedExcel({ driveItem, downloadItem: async () => new Blob() }, link)).rejects.toThrow(/changed while/);
  });
});

describe("Microsoft sign-in and Teams", () => {
  const user = { id: "suite-user", app_metadata: { provider: "azure" }, user_metadata: {}, aud: "", created_at: "" };

  it("reuses a Microsoft provider token and confines it to Graph requests", async () => {
    const session = { user, provider_token: "suite-graph" };
    expect(suiteMicrosoftToken({ ...session, user: { ...user, app_metadata: { provider: "google" } } })).toBeUndefined();
    auth.getSession.mockResolvedValue({ data: { session }, error: null });
    const window = { parent: null as unknown };
    window.parent = window;
    vi.stubGlobal("window", window);
    const store = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { setItem: store.set.bind(store), getItem: store.get.bind(store) });
    const request = vi.fn(async (_url: string | URL, _init: RequestInit) => Response.json({ id: "drive" }));
    vi.stubGlobal("fetch", request);
    await connectMicrosoft("save");
    expect(microsoftConnected()).toBe(true);
    await new MicrosoftDrive().myDrive();
    expect(request.mock.calls).toHaveLength(2);
    for (const [url, init] of request.mock.calls) {
      expect(new URL(url).host).toBe("graph.microsoft.com");
      expect(new Headers(init.headers).get("Authorization")).toBe("Bearer suite-graph");
    }
  });

  it("asks Supabase for Microsoft file scopes only on connect", async () => {
    vi.stubGlobal("window", { location: { origin: "https://plot.example" } });
    auth.signInWithOAuth.mockResolvedValue({ error: null });
    await signInWithProvider("azure", true);
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: "azure", options: { redirectTo: "https://plot.example/", scopes: expect.stringMatching(/Files.ReadWrite.All Sites.ReadWrite.All/) },
    });
  });

  it("asks Microsoft itself in the desktop app once two-step sign-in is on: a new Kal Voe sign-in would wait for its code (KAL-1086)", async () => {
    auth.signInWithOAuth.mockClear();
    auth.getSession.mockResolvedValue({ data: { session: { user: { ...user, factors: [{ id: "app", status: "verified" }] } } }, error: null });
    const assign = vi.fn();
    const window = { parent: null as unknown, kalvoeDesktop: {} };
    window.parent = window;
    vi.stubGlobal("window", window);
    vi.stubGlobal("location", { origin: "https://plot.example", href: "https://plot.example/", assign });
    vi.stubGlobal("sessionStorage", { setItem: vi.fn(), getItem: () => null, removeItem: vi.fn() });
    await connectMicrosoft("save");
    expect(String(assign.mock.calls[0]![0])).toMatch(/^https:\/\/login\.microsoftonline\.com\//);
    expect(auth.signInWithOAuth).not.toHaveBeenCalled();
  });

  it("falls back after the Teams handshake times out and checks popup window and state", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    teams.initialize.mockImplementationOnce(() => new Promise<void>(() => {}));
    let receive: ((event: unknown) => void) | undefined;
    const origin = "https://plot.example";
    const popup = {
      close: vi.fn(), closed: false, location: { replace: (url: string) => {
        const state = new URL(url).searchParams.get("state");
        receive?.({ origin, source: {}, data: { state, code: "wrong-window" } });
        receive?.({ origin, source: popup, data: { state: "wrong", code: "wrong-state" } });
        receive?.({ origin, source: popup, data: { state, code: "teams-code" } });
      } },
    };
    vi.stubGlobal("location", { origin, href: `${origin}/teams`, assign: vi.fn() });
    vi.stubGlobal("window", {
      parent: {}, open: vi.fn(() => popup), setInterval, clearInterval,
      addEventListener: (_type: string, handler: typeof receive) => { receive = handler; },
      removeEventListener: () => { receive = undefined; },
    });
    const store = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { setItem: store.set.bind(store), getItem: store.get.bind(store), removeItem: store.delete.bind(store) });
    const request = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ access_token: "teams-token", expires_in: 3600 }));
    vi.stubGlobal("fetch", request);
    await connectMicrosoft("save");
    expect(request).toHaveBeenCalledTimes(1);
    expect((request.mock.calls[0]?.[1].body as URLSearchParams).get("code")).toBe("teams-code");
    expect(popup.close).toHaveBeenCalled();
    expect(microsoftConnected()).toBe(true);
  });

  it("waits for Teams initialization when Connect is clicked early", async () => {
    vi.resetModules();
    const { startTeamsTab } = await import("../src/suite/teams.ts");
    const { connectMicrosoft: connect } = await import("../src/suite/microsoft-drive.ts");
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    let finishInitialization!: () => void;
    teams.initialize.mockImplementationOnce(() => new Promise<void>((resolve) => { finishInitialization = resolve; }));
    teams.authenticate.mockImplementationOnce(async ({ url }: { url: string }) => {
      const destination = new URL(new URL(url).searchParams.get("ms-start")!);
      return JSON.stringify({ state: destination.searchParams.get("state"), code: "sdk-code" });
    });

    const origin = "https://plot.example";
    const open = vi.fn();
    vi.stubGlobal("window", { parent: {}, open });
    vi.stubGlobal("location", { origin, href: `${origin}/teams/`, pathname: "/teams/" });
    const store = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { setItem: store.set.bind(store), getItem: store.get.bind(store), removeItem: store.delete.bind(store) });
    const request = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ access_token: "teams-token", expires_in: 3600 }));
    vi.stubGlobal("fetch", request);

    startTeamsTab();
    const connecting = connect("save");
    await vi.waitFor(() => expect(teams.initialize).toHaveBeenCalledTimes(1));
    expect(open).not.toHaveBeenCalled();
    expect(teams.authenticate).not.toHaveBeenCalled();
    finishInitialization();
    await connecting;

    expect(teams.authenticate).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledTimes(1);
    expect((request.mock.calls[0]?.[1].body as URLSearchParams).get("code")).toBe("sdk-code");
  });

  it("detaches the wildcard CSP and X-Frame-Options only on the exact Teams routes", () => {
    const headers = readFileSync("public/_headers", "utf8");
    const blocks = headers.trimEnd().split("\n\n");
    const global = blocks.find((block) => block.includes("/*\n"));
    expect(global).toContain("X-Frame-Options: DENY");
    expect(global).toContain("frame-ancestors 'none'");

    const routes = blocks.filter((block) => block.includes("! X-Frame-Options"));
    expect(routes.map((block) => block.split("\n")[0])).toEqual(["/teams", "/teams/"]);
    const [teams, trailingSlash] = routes.map((block) => block.slice(block.indexOf("\n") + 1));
    expect(trailingSlash).toBe(teams);
    expect(teams).toMatch(/^  ! X-Frame-Options\n  ! Content-Security-Policy/);
    expect(teams).toMatch(/frame-ancestors https:\/\/teams\.microsoft\.com https:\/\/\*\.teams\.microsoft\.com https:\/\/\*\.skype\.com\n/);
    expect(headers.match(/frame-ancestors https:/g)).toHaveLength(2);
  });
});
