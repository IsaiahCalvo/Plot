import { afterEach, describe, expect, it, vi } from "vitest";
import { copyJson } from "../src/document/save-body.ts";
import { allSheets } from "../src/document/sheet.ts";
import { applyAction, JOB_FILES_MAX_CHARS, plotFileSize, serializePlot } from "../src/document/model.ts";
import { extractBlobsFromJson } from "../src/document/blob-dedupe.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { openBigKeeps } from "../src/demo/demo-idb.ts";
import { getWhole, partsFor, putWhole, wholeValues } from "../src/demo/idb-parts.ts";

// Shows an issued PDF on screen; it needs a real page.
vi.mock("../src/demo/demo-preview.ts", () => ({ showIssuedPdf: () => undefined }));

/** An IndexedDB that refuses a write, all of it, when `refuses` says so of one value, as Chrome does past its size limit. */
function browserDb(refuses: (value: unknown) => boolean = () => false) {
  const stores: Record<string, Map<string, unknown>> = { keeps: new Map(), blobs: new Map() };
  const ask = <T>(answer: () => T): IDBRequest<T> => {
    const req = {} as { result: T; onsuccess?: () => void };
    setTimeout(() => {
      req.result = answer();
      req.onsuccess?.();
    });
    return req as unknown as IDBRequest<T>;
  };
  const db = {
    objectStoreNames: { contains: () => true },
    transaction: (name: string) => {
      const map = stores[name]!;
      const writes: (() => void)[] = [];
      let refused = false;
      const tx = {
        error: new DOMException("The serialized keys and/or value are too large", "UnknownError"),
        oncomplete: undefined as (() => void) | undefined,
        onabort: undefined as (() => void) | undefined,
        objectStore: () => ({
          get: (key: string) => ask(() => map.get(key)),
          getAll: () => ask(() => [...map.values()]),
          getAllKeys: () => ask(() => [...map.keys()]),
          put: (value: unknown, key: string) => {
            refused ||= refuses(value);
            writes.push(() => map.set(key, value));
          },
          delete: (key: string) => writes.push(() => map.delete(key)),
        }),
      };
      setTimeout(() => {
        if (refused) return tx.onabort?.();
        for (const write of writes) write();
        tx.oncomplete?.();
      });
      return tx;
    },
  };
  return { stores, factory: { open: () => ask(() => db) } as unknown as IDBFactory };
}

const plan = (letter: string) => letter.repeat(40_000);

afterEach(() => vi.unstubAllGlobals());

describe("a plan too big for one IndexedDB write", () => {
  it("goes down in parts and comes back whole", async () => {
    const map = new Map<string, unknown>();
    const store = { put: (value: unknown, key: string) => map.set(key, value), get: (key: string) => map.get(key) } as unknown as IDBObjectStore;
    putWhole(store, "big", "abcdefghij", 4);
    putWhole(store, "small", "abcd", 4);
    expect(map.size).toBe(5);
    expect(partsFor(10, 4)).toBe(3);
    const read = wholeValues([...map.keys()], [...map.values()]);
    expect(Object.fromEntries(read.values)).toEqual({ big: "abcdefghij", small: "abcd" });
    const now = async <T>(value: IDBRequest<T>): Promise<T> => value as unknown as T;
    expect(await getWhole(store, "big", now)).toBe("abcdefghij");
    // A part gone: not half a plan.
    map.delete("big~part-1");
    expect(wholeValues([...map.keys()], [...map.values()]).values.has("big")).toBe(false);
    expect(await getWhole(store, "big", now)).toBeNull();
  });

  it("refused by the browser, it leaves the last good save and says Not saved, then goes down on the next try", async () => {
    let small = false;
    const { stores, factory } = browserDb((value) => small && typeof value === "string" && value.length >= 40_000);
    const said: string[] = [];
    const keeps = await openBigKeeps(["jobs"], { fail: (key) => said.push(`fail ${key}`), ok: (key) => said.push(`ok ${key}`) }, { indexedDB: factory });
    const save = async (name: string, bytesBase64: string) => {
      const { json, blobs } = extractBlobsFromJson({ name, plan: { bytesBase64 } }, (id) => keeps.getBlob?.(id));
      keeps.putBlobs?.(blobs);
      keeps.setItem("jobs", json);
      await keeps.settled();
    };
    await save("one", plan("a"));
    small = true;
    await save("two", plan("b"));
    expect(said).toEqual(["ok jobs", "fail jobs"]);
    expect(stores.keeps!.get("jobs")).toContain('"one"');
    small = false;
    await save("two", plan("b"));
    expect(said.at(-1)).toBe("ok jobs");
    const again = await openBigKeeps(["jobs"], { fail: () => undefined, ok: () => undefined }, { indexedDB: factory });
    expect(again.getItem("jobs")).toContain('"two"');
    expect(again.getBlob?.(/plot-blob:([a-z0-9-]+)/.exec(again.getItem("jobs")!)![1]!)).toBe(plan("b"));
  });

  it("missing from the browser, only its own job won't open: the others are still on Home", async () => {
    const { stores, factory } = browserDb();
    const window = {
      location: { search: "", href: "https://plot.example/", origin: "https://plot.example", pathname: "/", hash: "" },
      addEventListener: () => undefined,
      setTimeout,
      open: () => null,
      fetch: async () => new Response("{}"),
    } as unknown as Window & { fetch: typeof fetch };
    const local = new Map<string, string>();
    vi.stubGlobal("window", window);
    vi.stubGlobal("localStorage", { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => void local.set(k, v), removeItem: (k: string) => void local.delete(k) });
    vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
    vi.stubGlobal("indexedDB", factory);
    vi.stubGlobal("navigator", {});
    const good = newProjectDocument({ name: "Good" });
    const bad = { ...newProjectDocument({ name: "Bad" }), lost: { bytesBase64: "plot-blob:gone" } };
    stores.keeps!.set("big-plans.plots.v1", JSON.stringify({ "Good/Good.plt": good, "Bad/Bad.plt": bad }));
    const { installDemoApi, settleDemoWrites } = await import("../src/demo/demo-api.ts");
    await installDemoApi({ seeds: {}, open: { jobFolder: "", openPath: "", selectedSheetId: "" }, keyPrefix: "big-plans", startAtHome: true });
    const plots = ((await (await window.fetch("/api/plots")).json()) as { plots: { path: string; damage?: string }[] }).plots;
    expect(plots.map((row) => [row.path, Boolean(row.damage)])).toEqual([["Bad/Bad.plt", true], ["Good/Good.plt", false]]);
    // Saving the good one leaves the other where it was.
    const post = async (url: string, body: unknown) => (await window.fetch(url, { method: "POST", body: JSON.stringify(body) })).json() as Promise<Record<string, unknown>>;
    const open = await post("/api/plots/open", { path: "Good/Good.plt" });
    const saved = await post("/api/plots/save", { jobFolder: "Good", fileName: "Good.plt", document: open.document, baseRevision: open.revision, lean: true, waitForCommit: true });
    expect(saved.error).toBeUndefined();
    await settleDemoWrites();
    expect(Object.keys(JSON.parse(stores.keeps!.get("big-plans.plots.v1") as string) as object).sort()).toEqual(["Bad/Bad.plt", "Good/Good.plt"]);
  });
});

describe("a job with one big plan set on many floors", () => {
  const big = "Q".repeat(1_500_000);
  const place = { type: "placeUnderlay" as const, fileName: "set.pdf", mimeType: "application/pdf", sourceWidth: 800, sourceHeight: 600, page: 1, pageCount: 9 };

  it("is copied with its plans shared, not written out", () => {
    const value = { document: { floors: [{ bytesBase64: big }, { bytesBase64: big }], note: "@@x:0@@", gone: undefined }, lean: true };
    const copy = copyJson(value);
    expect(copy).toEqual({ document: { floors: [{ bytesBase64: big }, { bytesBase64: big }], note: "@@x:0@@" }, lean: true });
    expect(copy.document).not.toBe(value.document);
    expect(copyJson({ a: [1, null, "two"] })).toEqual({ a: [1, null, "two"] });
  });

  it("knows its file size without writing it", () => {
    let job = newProjectDocument({ name: "Größe ✓" });
    expect(plotFileSize(job)).toBe(new TextEncoder().encode(serializePlot(job)).length);
    const plans = allSheets(job).filter((sheet) => sheet.kind === "plan");
    job = applyAction({ document: job, action: { ...place, sheetId: plans[0]!.id, bytesBase64: big } });
    expect(plotFileSize(job)).toBe(new TextEncoder().encode(serializePlot(job)).length);
    job = applyAction({ document: job, action: { ...place, sheetId: plans[0]!.id, bytesBase64: "R".repeat(8000) } });
    expect(plotFileSize(job)).toBe(new TextEncoder().encode(serializePlot(job)).length);
  });

  it("refuses the file that would take the job past what one save can hold", () => {
    const job = newProjectDocument({ name: "Two big sets" });
    const sheetId = allSheets(job).find((sheet) => sheet.kind === "plan")!.id;
    const half = JOB_FILES_MAX_CHARS / 2;
    const chars = Math.ceil(half / 4) * 4 + 4;
    const one = applyAction({ document: job, action: { ...place, sheetId, bytesBase64: "A".repeat(chars) } });
    const other = { ...one, front: { ...(one as { front?: object }).front, kept: { bytesBase64: "B".repeat(chars) } } } as unknown as typeof one;
    expect(() => applyAction({ document: other, action: { ...place, sheetId, bytesBase64: "C".repeat(chars) } })).not.toThrow(/too big to save/);
    expect(() => applyAction({ document: other, action: { ...place, sheetId, bytesBase64: "C".repeat(chars + 4) } })).toThrow(/too big to save/);
  }, 60_000);
});
