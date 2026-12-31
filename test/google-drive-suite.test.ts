import { readFileSync } from "node:fs";
import vm from "node:vm";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({}) }));

import { connectGoogle, downloadGoogleFile, googleConnected, googleLink, listGoogleFiles, needsConnect, saveToGoogleDrive, unlinkGoogle } from "../src/suite/google-drive.ts";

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
    if (url.pathname === "/drive/v3/files" && method === "GET" && url.searchParams.get("q")?.includes("name contains")) {
      const [, stem, parent] = /name contains '([^']*)' and '([^']*)' in parents/.exec(url.searchParams.get("q")!)!;
      return json(200, { files: drive.files.filter((f) => f.name.startsWith(stem!) && f.parents.includes(parent!)) });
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

// KAL-977
it("a second save of the same name is numbered, not put beside the first", async () => {
  const call = answers({ drivePickerToken: { accessToken: "t1" } });
  const { drive, fetchImpl } = fakeDrive();
  const save = () => saveToGoogleDrive(new Blob(["x"], { type: "application/pdf" }), "School.pdf", { call, fetchImpl });
  expect((await save()).name).toBe("School.pdf");
  expect((await save()).name).toBe("School 1.pdf");
  expect((await save()).name).toBe("School 2.pdf");
  expect(drive.files.map((f) => f.name)).toEqual(["School.pdf", "School 1.pdf", "School 2.pdf"]);
});

it("a full or busy drive, a lost connection and an ended Plot sign-in each say so", async () => {
  const call = answers({ drivePickerToken: { accessToken: "t1" } });
  const refuse = (status: number, reason: string) => (async () => json(status, { error: { errors: [{ reason }], message: "raw google words" } })) as unknown as typeof fetch;
  const words = (fetchImpl: typeof fetch) => listGoogleFiles(undefined, { call, fetchImpl }).then(() => "", (error: Error) => error.message);
  expect(await words(refuse(403, "storageQuotaExceeded"))).toBe("Your Google Drive is full. Free some space and try again.");
  expect(await words(refuse(403, "userRateLimitExceeded"))).toBe("Google Drive is busy. Try again in a moment.");
  expect(await words(refuse(403, "insufficientFilePermissions"))).toMatch(/^Google Drive doesn't let you do that\./);
  expect(await words(refuse(403, "exportSizeLimitExceeded"))).toMatch(/too large to bring in/);
  expect(await words(refuse(500, "backendError"))).toBe("Could not list your Google Drive files. Try again in a moment.");
  expect(await words((async () => { throw new TypeError("Failed to fetch"); }) as unknown as typeof fetch)).toBe("Could not reach Google Drive. Check your connection.");
  // supabase-js hands both of these back as an answer, not a throw.
  const dropped = (async () => ({ data: null, error: Object.assign(new Error("Failed to send a request"), { name: "FunctionsFetchError", context: new TypeError("Failed to fetch") }) })) as Call;
  await expect(listGoogleFiles(undefined, { call: dropped })).rejects.toThrow("Could not reach Google Drive. Check your connection.");
  await expect(listGoogleFiles(undefined, { call: answers({ drivePickerToken: { refuse: { error: "unauthorized" } } }) })).rejects.toThrow("Your Plot sign-in has ended. Sign in again.");
});

it("saying no to Google ends the wait at once, in words", async () => {
  vi.useFakeTimers();
  const call = answers({ connect: { url: "https://accounts.google.com/o/oauth2/auth?x=1" } });
  const tab = { closed: false, location: { href: "about:blank" } } as unknown as Window;
  const done = connectGoogle(tab, { call }).then(() => "", (error: Error) => error.message);
  await vi.advanceTimersByTimeAsync(1000);
  localStorage.setItem("survey-sheet-sync-claim-result", JSON.stringify({ provider: "google", cancelled: true, result: "cancelled", at: Date.now() }));
  await vi.advanceTimersByTimeAsync(2000);
  expect(await done).toBe("Google was not connected: you stopped before saying yes.");
});

it("Unlink ends the link on the account, and a refused one throws", async () => {
  const call = answers({ status: { google: { connected: true, email: "pat@example.com" } }, disconnect: { ok: true } });
  expect(await googleLink(call)).toEqual({ connected: true, email: "pat@example.com" });
  await unlinkGoogle(call);
  expect(call.seen.at(-1)).toMatchObject({ action: "disconnect", provider: "google" });
  await expect(unlinkGoogle(answers({ disconnect: { refuse: { error: "Try again." } } }))).rejects.toThrow("Try again.");
});

it("KAL-1078: the desktop app connects Google through the person's own browser", async () => {
  const back = "50123-0123456789abcdef01234567";
  const drive = { start: vi.fn(async () => back), open: vi.fn(async (): Promise<{ result: string; code: string | null } | null> => ({ result: "finish", code: "ABCD-1234" })), cancel: vi.fn() };
  vi.stubGlobal("window", { kalvoeDesktop: { platform: "darwin", drive } });
  try {
    const call = answers({ connect: { url: "https://accounts.google.com/x" }, claim: { ok: true } });
    await connectGoogle(null, { call });
    expect(drive.open).toHaveBeenCalledWith("https://accounts.google.com/x");
    expect(call.seen).toEqual([
      expect.objectContaining({ action: "connect", client: "desktop", back }),
      expect.objectContaining({ action: "claim", code: "ABCD-1234" }),
    ]);
    for (const [answer, words] of [
      [null, "closed"], [{ result: "cancelled", code: null }, "you stopped"], [{ result: "no_access", code: null }, "needs permission"], [{ result: "failed", code: null }, "did not finish"],
    ] as const) {
      drive.open.mockResolvedValue(answer);
      await expect(connectGoogle(null, { call })).rejects.toThrow(words);
    }
  } finally {
    vi.stubGlobal("window", undefined);
  }
});

it("KAL-1078: the finish page hands its answer to the desktop app, and explains a refusal after", () => {
  const script = readFileSync("public/google-connected.js", "utf8");
  const back = "50123-0123456789abcdef01234567";
  const here = "http://127.0.0.1:50123/0123456789abcdef01234567";
  const run = (search: string, hash = ""): string | null => {
    const replace = vi.fn();
    const box = { textContent: "", className: "", hidden: false, setAttribute() {} };
    vm.runInNewContext(script, {
      location: { origin: "https://plot.example", pathname: "/google-connected.html", search, hash, replace }, URLSearchParams, URL, Date, JSON,
      setTimeout: () => 0, setInterval: () => 0, clearInterval() {}, history: { replaceState() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      window: { addEventListener() {} }, document: { documentElement: box, getElementById: () => box },
    });
    return (replace.mock.calls[0]?.[0] as string | undefined) ?? null;
  };
  expect(run(`?result=finish&app=desktop&back=${back}`, "#code=ABCD-1234")).toBe(`${here}?provider=google&result=finish&code=ABCD-1234`);
  expect(run(`?result=cancelled&app=desktop&back=${back}`)).toContain(`${here}?provider=google&result=cancelled&next=https%3A%2F%2Fplot.example%2Fgoogle-connected.html`);
  expect(run(`?result=cancelled&app=desktop&back=${back}&told=1`)).toBe(null);
  expect(run("?result=finish&app=desktop&back=80-evil", "#code=ABCD-1234")).toBe(null);
});
