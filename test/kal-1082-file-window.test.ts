import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fileListsFor, keepOnlyFileListsOf } from "../src/suite/file-lists.ts";
import { driveSource, keptFor, placeWords, type DriveSourceOptions } from "../src/suite/drive-source.ts";
import { listGoogleFiles } from "../src/suite/google-drive.ts";
import { DriveError, MicrosoftDrive, type DriveItem } from "../src/suite/microsoft-drive.ts";
import type { FileProblem } from "../src/vendor/survey-feel/fileBrowser.js";

const reply = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const item = (id: string, name: string, more: Partial<DriveItem> = {}): DriveItem => ({
  id, name, webUrl: `https://contoso.sharepoint.com/sites/Job/Shared%20Documents/Drawings/${name}`, parentReference: { driveId: "d1" }, ...more,
});
const hits = (items: DriveItem[], more = false) => ({ value: [{ hitsContainers: [{ hits: items.map((resource) => ({ resource })), moreResultsAvailable: more }] }] });

class Memory implements Storage {
  map = new Map<string, string>();
  get length() { return this.map.size; }
  key(index: number) { return [...this.map.keys()][index] ?? null; }
  getItem(key: string) { return this.map.get(key) ?? null; }
  setItem(key: string, value: string) { this.map.set(key, value); }
  removeItem(key: string) { this.map.delete(key); }
  clear() { this.map.clear(); }
}
let storage: Memory;
beforeEach(() => { storage = new Memory(); vi.stubGlobal("window", { localStorage: storage }); });
afterEach(() => { keepOnlyFileListsOf("nobody"); vi.unstubAllGlobals(); });

function graph(answers: (url: string, body: any) => Response) {
  const asked: { url: string; body: any }[] = [];
  const fetcher = async (url: RequestInfo | URL, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    asked.push({ url: String(url), body });
    return answers(String(url), body);
  };
  return { drive: new MicrosoftDrive(async () => "token", fetcher as typeof fetch), asked };
}
const source = (drive: MicrosoftDrive, more: Partial<DriveSourceOptions> = {}) => driveSource({ drive, use: "home", google: { linked: () => true, forget: () => undefined }, ...more });

describe("kept file lists", () => {
  it("are one holder for each account, and go when another account comes", () => {
    const mine = fileListsFor("u1");
    expect(fileListsFor("u1")).toBe(mine);
    mine.put("microsoft/recent", { rows: [{ id: "a" }] });
    expect(storage.length).toBe(1);
    keepOnlyFileListsOf("u1");
    expect(fileListsFor("u1").get("microsoft/recent")?.rows).toEqual([{ id: "a" }]);
    keepOnlyFileListsOf(null);
    expect(storage.length).toBe(0);
    // An answer that was still on its way leaves nothing behind.
    mine.put("microsoft/recent", { rows: [{ id: "a" }] });
    expect(storage.length).toBe(0);
    expect(fileListsFor("u2").get("microsoft/recent")).toBeNull();
  });

  it("are shared by every window, each showing the files it opens", async () => {
    const { drive } = graph(() => reply(hits([item("1", "Plan.pdf"), item("2", "Walk.kvjob"), item("3", "List.xlsx"), item("4", "Notes.docx")])));
    const kept = fileListsFor("u1");
    expect(keptFor(kept, "import")).toBe(keptFor(kept, "import"));
    const answer = await source(drive, { use: "import" }).load({ id: "recent", drive: "microsoft" });
    expect(answer.rows.map(({ name }) => name)).toEqual(["Plan.pdf", "List.xlsx"]);
    keptFor(kept, "import").put("microsoft/recent", answer);
    const names = (use: "home" | "import" | "excel-link") => keptFor(kept, use).get<{ name: string }>("microsoft/recent")?.rows.map(({ name }) => name);
    expect(names("home")).toEqual(["Plan.pdf", "Walk.kvjob", "List.xlsx"]);
    expect(names("import")).toEqual(["Plan.pdf", "List.xlsx"]);
    expect(names("excel-link")).toEqual(["List.xlsx"]);
  });
});

describe("OneDrive and SharePoint", () => {
  it("finds words anywhere the account reaches, with no command marks let through", async () => {
    const { drive, asked } = graph(() => reply(hits([item("1", "First floor.pdf", { size: 2048, lastModifiedDateTime: "2026-12-30T10:00:00Z" })])));
    const { rows } = await source(drive).search('first (floor) author:"me"', "microsoft");
    expect(asked[0]!.url).toMatch(/\/search\/query$/);
    expect(asked[0]!.body.requests[0].query.queryString).toMatch(/^first floor author me \(filetype:pdf OR /);
    expect(rows).toEqual([{ id: "d1/1", name: "First floor.pdf", kind: "pdf", where: "Shared Documents › Drawings", at: "2026-12-30T10:00:00Z", size: 2048, open: { drive: "microsoft", driveId: "d1", itemId: "1" } }]);
  });

  it("searches a home account's own OneDrive, which has no search service", async () => {
    const { drive, asked } = graph((url) => url.includes("/search/query") ? reply({}, 400) : reply({ value: [item("1", "O'Neil.pdf")] }));
    expect((await source(drive).search("o'neil", "microsoft")).rows).toHaveLength(1);
    expect(asked[1]!.url).toContain("/me/drive/root/search(q='o''neil')");
    await expect(source(graph(() => reply({}, 400)).drive).load({ id: "recent", drive: "microsoft" })).rejects.toMatchObject({ kind: "none" });
  });

  it("puts the newest first in Recent, also where the sort is refused", async () => {
    const { drive, asked } = graph((_url, body) => body.requests[0].sortProperties ? reply({}, 400) : reply(hits([
      item("1", "Old.pdf", { lastModifiedDateTime: "2026-01-01T00:00:00Z" }), item("2", "New.pdf", { lastModifiedDateTime: "2026-12-01T00:00:00Z" }),
    ])));
    expect((await source(drive).load({ id: "recent", drive: "microsoft" })).rows.map(({ name }) => name)).toEqual(["New.pdf", "Old.pdf"]);
    expect(asked).toHaveLength(2);
  });

  it("lists every page of what others shared, folders first", async () => {
    const { drive, asked } = graph((url, body) => {
      if (url.includes("/me?")) return reply({ mail: "a@contoso.com", userPrincipalName: 'bad"name' });
      return body.requests[0].from ? reply(hits([item("3", "Folder", { folder: {} })])) : reply(hits([item("1", "Plan.pdf"), item("2", "Notes.docx")], true));
    });
    const { rows, more } = await source(drive).load({ id: "shared", drive: "microsoft" });
    expect(rows.map(({ name }) => name)).toEqual(["Folder", "Plan.pdf"]);
    expect(more).toBeUndefined();
    expect(asked[1]!.body.requests[0].query.queryString).toBe('SharedWithUsersOWSUser:"a@contoso.com"');
  });

  it("still shows a home account the folders it added from others", async () => {
    const { drive } = graph((url) => url.includes("/search/query") ? reply({}, 400) : url.includes("/me?") ? reply({ mail: "a@outlook.com" })
      : reply({ value: [{ ...item("9", "Site plans"), remoteItem: item("7", "Site plans", { folder: {}, parentReference: { driveId: "d9" } }) }] }));
    const { rows } = await source(drive).load({ id: "shared", drive: "microsoft" });
    expect(rows).toMatchObject([{ kind: "folder", step: { folder: '["d9","7"]' } }]);
  });

  it("asks to connect when the sign-in has ended", async () => {
    const drive = new MicrosoftDrive(async () => { throw new DriveError(401, "Connect Microsoft to see your files."); });
    await expect(source(drive).load({ id: "mine", drive: "microsoft" })).rejects.toMatchObject({ kind: "connect", again: false } satisfies Partial<FileProblem>);
  });

  it("says why a pasted link does not open", async () => {
    const { drive } = graph(() => reply(item("1", "Notes.docx")));
    await expect(source(drive).link!("https://contoso.sharepoint.com/:w:/s/abc")).rejects.toThrow("Plot can't open Notes.docx.");
    await expect(source(drive).link!("https://drive.google.com/file/d/1")).rejects.toThrow("Google Drive links do not open here.");
  });

  it("names the two folders a file is in", () => {
    expect(placeWords("https://a.sharepoint.com/sites/Job/Shared%20Documents/Drawings/Plan.pdf")).toBe("Shared Documents › Drawings");
    expect(placeWords("nonsense")).toBe("");
  });
});

describe("Google Drive", () => {
  it("asks for the size and the date, and finds a name", async () => {
    const asked: string[] = [];
    const call = async () => ({ data: { accessToken: "token" }, error: null });
    const fetchImpl = async (url: unknown) => { asked.push(String(url)); return reply({ files: [{ id: "1", name: "Plan.pdf", mimeType: "application/pdf", size: "2048", modifiedTime: "2026-12-30T10:00:00Z" }] }); };
    const list = (cursor?: string, options = {}) => listGoogleFiles(cursor, { ...options, call, fetchImpl: fetchImpl as typeof fetch });
    const google = { linked: () => true, forget: () => undefined, list: list as typeof listGoogleFiles };
    const { rows } = await source(graph(() => reply({})).drive, { google }).search("it's", "google");
    const query = new URL(asked[0]!).searchParams;
    expect(query.get("fields")).toBe("nextPageToken,files(id,name,mimeType,size,modifiedTime)");
    expect(query.get("q")).toContain("and name contains 'it\\'s'");
    expect(rows).toEqual([{ id: "1", name: "Plan.pdf", kind: "pdf", at: "2026-12-30T10:00:00Z", size: 2048, open: { drive: "google", file: { id: "1", name: "Plan.pdf", mimeType: "application/pdf" } } }]);
  });

  it("says connect at once when the account has no Google sign-in, and is not a place to link a workbook", async () => {
    const list = vi.fn();
    const none = source(graph(() => reply({})).drive, { google: { linked: () => false, forget: () => undefined, list } });
    await expect(none.load({ id: "google", drive: "google" })).rejects.toMatchObject({ kind: "connect" });
    expect(list).not.toHaveBeenCalled();
    expect(source(graph(() => reply({})).drive, { use: "excel-link" }).places.map(({ id }) => id)).toEqual(["recent-excel", "mine", "shared", "sites"]);
  });

  it("looks a few pages on for a file Plot opens", async () => {
    const list = vi.fn(async (cursor?: string) => cursor ? { files: [{ id: "1", name: "Plan.pdf", mimeType: "application/pdf", size: "10" }] } : { files: [], cursor: "next" });
    const { rows, more } = await source(graph(() => reply({})).drive, { google: { linked: () => true, forget: () => undefined, list: list as never } }).load({ id: "google", drive: "google" });
    expect(rows).toMatchObject([{ name: "Plan.pdf", size: 10 }]);
    expect(more).toBeUndefined();
  });
});

it("is one window: no older picker is left", () => {
  const main = readFileSync("src/main.ts", "utf8");
  expect(main.match(/openFileWindow\(\{/g)).toHaveLength(2);
  expect(readFileSync("src/shell/google-drive-picker.ts", "utf8")).not.toContain("openHomeDialog");
});

it("waits for a press on Connect, as Survey and Walkthru do: no sign-in tab opens by itself", () => {
  expect(readFileSync("src/shell/file-window.ts", "utf8")).not.toMatch(/\.click\(\)/);
});
