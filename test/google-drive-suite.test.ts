import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({}) }));

import { connectGoogle, downloadGoogleFile, googleConnected, listGoogleFiles, needsConnect, saveToGoogleDrive } from "../src/suite/google-drive.ts";

import type { SuiteCall as Call } from "../src/suite/google-drive.ts";
const answers = (byAction: Record<string, unknown>): Call & { seen: Record<string, unknown>[] } => {
  const seen: Record<string, unknown>[] = [];
  const call = (async (name: string, body: Record<string, unknown>) => {
    expect(name).toBe("sheet-sync");
    seen.push(body);
    const answer = byAction[String(body.action)];
    if (answer && typeof answer === "object" && "refuse" in answer) {
      return { data: null, error: { context: { json: async () => (answer as { refuse: unknown }).refuse } } };
    }
    return { data: answer ?? {}, error: null };
  }) as Call & { seen: Record<string, unknown>[] };
  call.seen = seen;
  return call;
};

const json = (status: number, body: unknown, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

function fakeDrive() {
  const drive = { folders: [] as { id: string; name: string }[], files: [] as { name: string; parents: string[]; size: number }[], next: 1 };
  const fetchImpl = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    const method = init.method ?? "GET";
    if (url.pathname.startsWith("/upload/session/")) {
      const meta = JSON.parse(url.searchParams.get("meta")!);
      drive.files.push({ ...meta, size: (init.body as Blob).size });
      return json(200, { name: meta.name, webViewLink: `https://drive.google.com/file/d/${drive.next++}/view` });
    }
    if ((init.headers as Record<string, string>)?.Authorization !== "Bearer t1") return json(401, {});
    if (url.pathname === "/drive/v3/files" && method === "GET" && url.searchParams.get("q")?.includes("'root' in parents")) {
      const name = /name = '([^']*)'/.exec(url.searchParams.get("q")!)?.[1];
      return json(200, { files: drive.folders.filter((f) => f.name === name) });
    }
    if (url.pathname === "/drive/v3/files" && method === "GET") {
      return json(200, { files: [
        { id: "a", name: "Level 1.pdf", mimeType: "application/pdf" },
        { id: "b", name: "Notes.docx", mimeType: "application/msword" },
        { id: "c", name: "Device list", mimeType: "application/vnd.google-apps.spreadsheet" },
        { id: "d", name: "Riser.vsdx", mimeType: "application/vnd.ms-visio.drawing" },
      ], nextPageToken: "p2" });
    }
    if (url.pathname === "/drive/v3/files" && method === "POST") {
      const body = JSON.parse(String(init.body));
      const folder = { id: `F${drive.next++}`, name: body.name };
      drive.folders.push(folder);
      return json(200, { id: folder.id });
    }
    if (url.pathname === "/upload/drive/v3/files") {
      const meta = encodeURIComponent(String(init.body));
      return new Response(null, { status: 200, headers: { Location: `https://www.googleapis.com/upload/session/1?meta=${meta}` } });
    }
    if (url.pathname.startsWith("/drive/v3/files/")) {
      const sheet = url.pathname.endsWith("/export");
      return new Response(new Blob([sheet ? "xlsx" : "%PDF"]), { status: 200 });
    }
    return json(404, {});
  }) as typeof fetch;
  return { drive, fetchImpl };
}

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
});
vi.stubGlobal("location", { origin: "https://plot.kalvoe.com" });
beforeEach(() => localStorage.clear());
afterEach(() => vi.useRealTimers());

it("lists only files Plot opens, and a Google Sheet comes down as Excel", async () => {
  const call = answers({ drivePickerToken: { accessToken: "t1" } });
  const { fetchImpl } = fakeDrive();
  const page = await listGoogleFiles(undefined, { call, fetchImpl });
  expect(page.files.map((f) => f.name)).toEqual(["Level 1.pdf", "Device list", "Riser.vsdx"]);
  expect(page.cursor).toBe("p2");
  const sheet = await downloadGoogleFile(page.files[1]!, { call, fetchImpl });
  expect(sheet.name).toBe("Device list.xlsx");
  expect(await sheet.text()).toBe("xlsx");
});

it("saves into My Drive › Plot, making the folder once", async () => {
  const call = answers({ drivePickerToken: { accessToken: "t1" } });
  const { drive, fetchImpl } = fakeDrive();
  const first = await saveToGoogleDrive(new Blob(["%PDF-1.7"], { type: "application/pdf" }), "School.pdf", { call, fetchImpl });
  expect(first).toMatchObject({ name: "School.pdf", folder: "Plot" });
  await saveToGoogleDrive(new Blob(["x"], { type: "application/pdf" }), "School 2.pdf", { call, fetchImpl });
  expect(drive.folders).toHaveLength(1);
  expect(drive.files.map((f) => f.parents)).toEqual([[drive.folders[0]!.id], [drive.folders[0]!.id]]);
});

it("an unconnected or ended Google sign-in asks to connect, in Plot's words", async () => {
  const refused = answers({ drivePickerToken: { refuse: { error: "Connect Google in Survey first.", code: "not_connected" } } });
  const error = await saveToGoogleDrive(new Blob(["x"]), "a.pdf", { call: refused, fetchImpl: fakeDrive().fetchImpl }).catch((e) => e);
  expect(needsConnect(error)).toBe(true);
  expect(error.message).toBe("Connect Google in Plot first.");
  const stale = answers({ drivePickerToken: { accessToken: "old" } });
  expect(needsConnect(await listGoogleFiles(undefined, { call: stale, fetchImpl: fakeDrive().fetchImpl }).catch((e) => e))).toBe(true);
});

it("connect sends the tab to Google and claims the code the finish page leaves", async () => {
  vi.useFakeTimers();
  const call = answers({ connect: { url: "https://accounts.google.com/o/oauth2/auth?x=1" }, claim: { ok: true }, status: { google: { connected: true } } });
  const tab = { closed: false, location: { href: "about:blank" } } as unknown as Window;
  const done = connectGoogle(tab, { call });
  await vi.advanceTimersByTimeAsync(2000);
  localStorage.setItem("survey-sheet-sync-claim", JSON.stringify({ provider: "google", code: "ABCD-EFGH", at: Date.now() }));
  await vi.advanceTimersByTimeAsync(2000);
  await done;
  expect(tab.location.href).toBe("https://accounts.google.com/o/oauth2/auth?x=1");
  expect(call.seen.map((b) => b.action)).toEqual(["connect", "claim"]);
  expect(call.seen[1]).toMatchObject({ provider: "google", code: "ABCD-EFGH" });
  expect(localStorage.getItem("survey-sheet-sync-claim")).toBeNull();
  expect(JSON.parse(localStorage.getItem("survey-sheet-sync-claim-result")!)).toMatchObject({ provider: "google", ok: true });
  expect(await googleConnected(call)).toBe(true);
});
