import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { afterAll, describe, expect, it } from "vitest";
import {
  collectReferencedBlobIds,
  contentHashForBlob,
  extractBlobsFromJson,
  packDeduplicatedJson,
  unpackDeduplicatedJson,
} from "../src/document/blob-dedupe.ts";
import { createBackupWriter } from "../src/demo/demo-backups.ts";
import { openBigKeeps } from "../src/demo/demo-idb.ts";
import { kvjobZip } from "../src/document/kvjob.ts";
import { applyAction, createProject, parsePlot, parsePlotValue, PLOT_SHARED_FILES_VERSION, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { patchingXlsxPathFor } from "../src/document/patching.ts";
import { writePlot } from "../src/document/plot-store.ts";
import {
  buildUnderlay,
  clearUnderlayDecodeCache,
  decodeUnderlayBytes,
  encodeUnderlayBytes,
  underlayDecodeCacheStats,
} from "../src/document/underlay.ts";

/** Minimal in-memory IDBFactory mock that counts every put/delete per object store. */
function createMockIndexedDB() {
  const stores = new Map<string, Map<string, unknown>>();
  const stats = {
    keepsPuts: 0,
    keepsDeletes: 0,
    blobsPuts: 0,
    blobsDeletes: 0,
  };

  const makeReq = <T>(getResult: () => T): IDBRequest<T> => {
    const req = {
      result: undefined as unknown as T,
      error: null,
      onsuccess: null as ((ev: Event) => void) | null,
      onerror: null as ((ev: Event) => void) | null,
    } as unknown as IDBRequest<T>;
    queueMicrotask(() => {
      (req as { result: T }).result = getResult();
      req.onsuccess?.({} as Event);
    });
    return req;
  };

  const db = {
    objectStoreNames: {
      contains: (name: string) => stores.has(name),
    },
    createObjectStore: (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      return {} as IDBObjectStore;
    },
    transaction: (storeName: string, _mode?: IDBTransactionMode) => {
      const map = stores.get(storeName);
      if (!map) throw new Error(`Missing object store ${storeName}`);
      const tx = {
        oncomplete: null as ((ev: Event) => void) | null,
        onerror: null as ((ev: Event) => void) | null,
        onabort: null as ((ev: Event) => void) | null,
        objectStore: () => ({
          get: (key: string) => makeReq(() => map.get(key)),
          getAllKeys: () => makeReq(() => [...map.keys()]),
          getAll: () => makeReq(() => [...map.values()]),
          put: (value: unknown, key: string) => {
            map.set(key, value);
            if (storeName === "keeps") stats.keepsPuts += 1;
            if (storeName === "blobs") stats.blobsPuts += 1;
            return makeReq(() => key);
          },
          delete: (key: string) => {
            map.delete(key);
            if (storeName === "keeps") stats.keepsDeletes += 1;
            if (storeName === "blobs") stats.blobsDeletes += 1;
            return makeReq(() => undefined);
          },
        }),
      } as unknown as IDBTransaction;
      queueMicrotask(() => tx.oncomplete?.({} as Event));
      return tx;
    },
  } as unknown as IDBDatabase;

  const factory = {
    open: (_name: string, _version?: number) => {
      const req = {
        result: db,
        error: null,
        onupgradeneeded: null as ((ev: IDBVersionChangeEvent) => void) | null,
        onsuccess: null as ((ev: Event) => void) | null,
        onerror: null as ((ev: Event) => void) | null,
        onblocked: null as ((ev: Event) => void) | null,
      } as unknown as IDBOpenDBRequest;
      queueMicrotask(() => {
        req.onupgradeneeded?.({} as IDBVersionChangeEvent);
        req.onsuccess?.({} as Event);
      });
      return req;
    },
  } as unknown as IDBFactory;

  return { factory, stores, stats };
}

function makeLargePayload(seed: number, bytes = 24 * 1024): string {
  const buf = new Uint8Array(bytes);
  for (let i = 0; i < bytes; i += 1) buf[i] = (i * 31 + seed) & 0xff;
  return encodeUnderlayBytes(buf);
}

function makeMultiSheetJob(name: string, planBase64: string, sheets = 3): PlotDocument {
  let doc = createProject({ name });
  for (let i = 0; i < sheets; i += 1) {
    doc = applyAction({ document: doc, action: { type: "createSheet", section: "B", buildingFloor: i + 1 } });
    const sheetId = `B${i + 1}`;
    doc = applyAction({
      document: doc,
      action: {
        type: "placeUnderlay",
        sheetId,
        fileName: "floor-plan.pdf",
        mimeType: "application/pdf",
        bytesBase64: planBase64,
        page: 1,
        pageCount: 1,
        sourceWidth: 1224,
        sourceHeight: 792,
      },
    });
  }
  return doc;
}

const tempRoots: string[] = [];
afterAll(() => {
  for (const dir of tempRoots) rmSync(dir, { recursive: true, force: true });
});

describe("content-addressed blob deduplication & IndexedDB pool", () => {
  it("deduplicates shared multi-KB base64 plans across sheets and distinguishes 1-byte edits", () => {
    const planA = makeLargePayload(1, 18 * 1024);
    const editedBytes = decodeUnderlayBytes(planA);
    const mid = Math.floor(editedBytes.length / 2);
    editedBytes[mid] = (editedBytes[mid] ?? 0) ^ 0x01;
    const planB = encodeUnderlayBytes(editedBytes);

    expect(contentHashForBlob(planA)).toBe(contentHashForBlob(planA));
    expect(contentHashForBlob(planA)).not.toBe(contentHashForBlob(planB));

    const doc = makeMultiSheetJob("School", planA, 3);
    const naiveJson = JSON.stringify({ "School/School.plt": doc });
    const extracted = extractBlobsFromJson({ "School/School.plt": doc });
    expect(extracted.blobs.size).toBe(1);
    expect(extracted.json.length).toBeLessThan(naiveJson.length - planA.length * 2.5);

    const packed = packDeduplicatedJson({ "School/School.plt": doc });
    expect(packed.length).toBeLessThan(naiveJson.length - planA.length * 1.5);
    const unpacked = unpackDeduplicatedJson<Record<string, PlotDocument>>(packed);
    const b1 = unpacked["School/School.plt"]!.sections[1]!.sheets[0]!.viewport.underlay!.source.bytesBase64;
    const b2 = unpacked["School/School.plt"]!.sections[1]!.sheets[1]!.viewport.underlay!.source.bytesBase64;
    expect(b1).toBe(planA);
    expect(b2).toBe(planA);
    expect(collectReferencedBlobIds(extracted.json).size).toBe(1);
  });

  it("writes each PDF blob once in IndexedDB, skips unchanged autosave/backup blob rewrites, and prunes deleted jobs", async () => {
    const mock = createMockIndexedDB();
    const okKeys: string[] = [];
    const failedKeys: string[] = [];
    const keeps = await openBigKeeps(["jobs", "backups"], {
      ok: (key) => okKeys.push(key),
      fail: (key) => failedKeys.push(key),
    }, { indexedDB: mock.factory });

    expect(keeps.hasBlobPool).toBe(true);
    expect(mock.stores.has("keeps")).toBe(true);
    expect(mock.stores.has("blobs")).toBe(true);

    const plan = makeLargePayload(7, 24 * 1024);
    const doc1 = makeMultiSheetJob("Woodland", plan, 3);
    const first = extractBlobsFromJson({ "Woodland/Woodland.plt": doc1 }, (id) => keeps.getBlob?.(id));
    keeps.putBlobs?.(first.blobs, "jobs");
    keeps.setItem("jobs", first.json);
    await keeps.settled();

    expect(failedKeys).toEqual([]);
    expect(mock.stats.blobsPuts).toBe(1);
    expect(mock.stats.keepsPuts).toBe(1);

    // Repeating the exact same keep value skips IndexedDB completely.
    keeps.setItem("jobs", first.json);
    await keeps.settled();
    expect(mock.stats.keepsPuts).toBe(1);

    // Editing project name (autosave) writes only metadata; 0 extra blob writes!
    const doc2 = applyAction({ document: doc1, action: { type: "renameProject", name: "Woodland Annex" } });
    const second = extractBlobsFromJson({ "Woodland/Woodland.plt": doc2 }, (id) => keeps.getBlob?.(id));
    keeps.putBlobs?.(second.blobs, "jobs");
    keeps.setItem("jobs", second.json);
    await keeps.settled();

    expect(mock.stats.blobsPuts).toBe(1);
    expect(mock.stats.keepsPuts).toBe(2);

    // Rotating 3 backups shares the exact same IndexedDB blob with 0 extra blob writes.
    const queue: (() => void)[] = [];
    const backups = createBackupWriter({
      storageKey: () => "backups",
      kept: 3,
      storage: () => keeps,
      schedule: (run) => void queue.push(run),
    });
    backups.keep("Woodland/Woodland.plt", doc1, new Date("2026-11-27T00:00:01Z"));
    backups.keep("Woodland/Woodland.plt", doc2, new Date("2026-11-27T00:00:02Z"));
    backups.keep("Woodland/Woodland.plt", doc2, new Date("2026-11-27T00:00:03Z"));
    backups.flush();
    await keeps.settled();

    expect(mock.stats.blobsPuts).toBe(1);
    const restoredBackups = backups.read()["Woodland/Woodland.plt"]!;
    expect(restoredBackups).toHaveLength(3);
    expect(restoredBackups[0]!.document.sections[1]!.sheets[0]!.viewport.underlay!.source.bytesBase64).toBe(plan);

    // Deleting the job and its backups prunes the orphaned blob from IndexedDB.
    keeps.setItem("jobs", "{}");
    keeps.setItem("backups", "{}");
    const live = collectReferencedBlobIds(keeps.getItem("jobs"), keeps.getItem("backups"));
    keeps.pruneBlobs?.(live);
    await keeps.settled();

    expect(mock.stats.blobsDeletes).toBe(1);
    expect(mock.stores.get("blobs")!.size).toBe(0);
    expect(okKeys.length).toBeGreaterThanOrEqual(2);
  });

  it("hydrates new blobs written by another tab on refresh()", async () => {
    const mock = createMockIndexedDB();
    const keeps = await openBigKeeps(["jobs"], { ok: () => {}, fail: () => {} }, { indexedDB: mock.factory });
    const otherPlan = makeLargePayload(42, 16 * 1024);
    const doc = makeMultiSheetJob("OtherTab", otherPlan, 2);
    const extracted = extractBlobsFromJson({ "OtherTab/OtherTab.plt": doc });
    for (const [id, data] of extracted.blobs) mock.stores.get("blobs")!.set(id, data);
    mock.stores.get("keeps")!.set("jobs", extracted.json);

    await keeps.refresh("jobs");
    const loaded = unpackDeduplicatedJson<Record<string, PlotDocument>>(keeps.getItem("jobs")!, (id) => keeps.getBlob?.(id));
    expect(loaded["OtherTab/OtherTab.plt"]!.sections[1]!.sheets[0]!.viewport.underlay!.source.bytesBase64).toBe(otherPlan);
  });

  it("deduplicates plain-Storage fallback backups across 3 snapshots", () => {
    const rawMap = new Map<string, string>();
    const storage = {
      getItem: (k: string) => rawMap.get(k) ?? null,
      setItem: (k: string, v: string) => void rawMap.set(k, v),
      removeItem: (k: string) => void rawMap.delete(k),
    };
    const plan = makeLargePayload(9, 18 * 1024);
    const doc = makeMultiSheetJob("Fallback", plan, 2);
    const writer = createBackupWriter({ storageKey: () => "b", kept: 3, storage: () => storage, schedule: () => {} });
    writer.keep("Fallback/Fallback.plt", doc, new Date("2026-11-27T01:00:01Z"));
    writer.keep("Fallback/Fallback.plt", doc, new Date("2026-11-27T01:00:02Z"));
    writer.keep("Fallback/Fallback.plt", doc, new Date("2026-11-27T01:00:03Z"));
    writer.flush();

    const stored = rawMap.get("b")!;
    const naiveBackups = JSON.stringify({ "Fallback/Fallback.plt": [doc, doc, doc] });
    // Naive 3 backups x 2 sheets = 6 copies of `plan`; deduplicated stores `plan` once.
    expect(stored.length).toBeLessThan(naiveBackups.length - plan.length * 4);
    const readBack = writer.read()["Fallback/Fallback.plt"]!;
    expect(readBack).toHaveLength(3);
    expect(readBack[2]!.document.sections[1]!.sheets[1]!.viewport.underlay!.source.bytesBase64).toBe(plan);
  });
});

describe("parsePlotValue non-mutating parsing", () => {
  it("parses version 2 shared-files objects identically to parsePlot without mutating the source object", () => {
    const plan = makeLargePayload(11, 8 * 1024);
    const doc = makeMultiSheetJob("Seed School", plan, 2);
    const v2Text = serializePlot(doc);
    const v2Raw = JSON.parse(v2Text) as Record<string, unknown>;
    expect(v2Raw.version).toBe(PLOT_SHARED_FILES_VERSION);

    const beforeSnapshot = JSON.stringify(v2Raw);
    const viaValue = parsePlotValue(v2Raw);
    const viaText = parsePlot(v2Text);

    // Source seed object stayed untouched (still has its `files` table and `plot-file:` tokens).
    expect(JSON.stringify(v2Raw)).toBe(beforeSnapshot);
    expect(serializePlot(viaValue)).toBe(serializePlot(viaText));
  });
});

describe("underlay base64 LRU cache and canonical fast path", () => {
  it("caches decoded multi-KB bytes, returns isolated copies, and rejects invalid base64", () => {
    clearUnderlayDecodeCache();
    const raw = new Uint8Array(12 * 1024);
    for (let i = 0; i < raw.length; i += 1) raw[i] = (i * 17 + 3) & 0xff;
    const encoded = encodeUnderlayBytes(raw);
    expect(underlayDecodeCacheStats().entries).toBe(1);

    const first = decodeUnderlayBytes(encoded);
    expect(first).toEqual(raw);
    // Mutating the caller's returned buffer must never corrupt the cached copy.
    first[0] = (first[0] ?? 0) ^ 0xff;
    const second = decodeUnderlayBytes(encoded);
    expect(second[0]).toBe(raw[0]);

    const underlay = buildUnderlay({
      fileName: "plan.pdf",
      mimeType: "application/pdf",
      bytesBase64: encoded,
      sourceWidth: 1224,
      sourceHeight: 792,
      viewport: { w: 30, h: 20 },
    });
    expect(underlay.source.bytesBase64).toBe(encoded);

    // LRU cap stays bounded at 8 entries.
    for (let n = 0; n < 12; n += 1) {
      encodeUnderlayBytes(new Uint8Array(2048).fill(n + 1));
    }
    expect(underlayDecodeCacheStats().entries).toBeLessThanOrEqual(8);

    // Strict validation preserved.
    expect(() => decodeUnderlayBytes("")).toThrow("That file is empty");
    expect(() => decodeUnderlayBytes("   ")).toThrow("That file is empty");
    expect(() => decodeUnderlayBytes("not!valid@base64")).toThrow("Plot can't read that file");
    expect(() => decodeUnderlayBytes("abcde")).toThrow("Plot can't read that file");
  });
});

describe("patching Excel sidecar skip on unchanged saves", () => {
  it("skips rewriting Patching Schedule.xlsx when a save does not change patching rows, and rewrites when devices change", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "plot-sidecar-skip-"));
    tempRoots.push(dir);
    const pltPath = path.join(dir, "Campus.plt");
    const xlsxPath = patchingXlsxPathFor(pltPath);

    let doc = newProjectDocument({ name: "Campus" });
    const first = writePlot({ document: doc, path: pltPath, create: true });
    expect(existsSync(xlsxPath)).toBe(true);

    // Backdate the Excel file's mtime so any rewrite is unambiguously detectable.
    const past = new Date("2025-01-01T00:00:00Z");
    utimesSync(xlsxPath, past, past);
    const mtimeBefore = statSync(xlsxPath).mtimeMs;

    // Non-patching edit (title block address) saves the .plt without rewriting .xlsx.
    doc = applyAction({
      document: doc,
      action: { type: "editTitleBlockField", sheetId: "B1", edit: { field: "address", value: "100 Main St" } },
    });
    const second = writePlot({ document: doc, path: pltPath, baseRevision: first.revision });
    expect(statSync(xlsxPath).mtimeMs).toBe(mtimeBefore);

    // Adding a device changes patching rows and DOES rewrite .xlsx.
    doc = applyAction({
      document: doc,
      action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 6, yIn: 6 },
    });
    writePlot({ document: doc, path: pltPath, baseRevision: second.revision });
    expect(statSync(xlsxPath).mtimeMs).toBeGreaterThan(mtimeBefore);
  });
});

describe("kvjobZip optimization parity", () => {
  it("exports valid .kvjob zip with package.json, library.json, and per-page PDFs", async () => {
    let doc = newProjectDocument({ name: "Zip Test" });
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 5 } });

    const pdf = await PDFDocument.create();
    pdf.addPage([1224, 792]);
    const setPdf = await pdf.save();

    const { bytes, package: pkg } = await kvjobZip(doc, setPdf, "2026-11-27T00:00:00Z");
    const files = unzipSync(bytes);
    expect(JSON.parse(strFromU8(files["package.json"]!)).job.name).toBe("Zip Test");
    expect(Array.isArray(JSON.parse(strFromU8(files["library.json"]!)))).toBe(true);
    expect(pkg.pages).toHaveLength(1);
    const singlePage = await PDFDocument.load(files[pkg.pages[0]!.file]!);
    expect(singlePage.getPageCount()).toBe(1);
  });
});

describe("Cloudflare Pages static hosting parity", () => {
  it("ships public/_headers with security headers, immutable assets, and no-cache HTML/seed rules", () => {
    const headers = readFileSync("public/_headers", "utf8");
    const global = headers.split("\n\n").find((block) => block.startsWith("/*\n"));
    expect(global).toContain("X-Content-Type-Options: nosniff");
    expect(global).toMatch(/^  X-Frame-Options: DENY$/m);
    expect(global).toMatch(/; frame-ancestors 'none'$/m);
    expect(global).toContain("Referrer-Policy: strict-origin-when-cross-origin");
    expect(global).toContain("Permissions-Policy:");
    expect(headers).toMatch(/\/assets\/\*\s*\n\s+Cache-Control:\s*public,\s*max-age=31536000,\s*immutable/);
    expect(headers).toMatch(/\/index\.html\s*\n\s+Cache-Control:\s*no-cache/);
    expect(headers).toMatch(/\/seed\/\*\s*\n\s+Cache-Control:\s*no-cache/);
  });

  it("ships public/_redirects with SPA fallback to index.html", () => {
    const redirects = readFileSync("public/_redirects", "utf8");
    expect(redirects).toMatch(/^\/\*\s+\/index\.html\s+200$/m);
  });

  it("answers a missing /assets/ file with a 404 page of its own, not the app's page", () => {
    // Pages looks for the nearest 404.html up from the file that isn't there, before the _redirects fallback.
    const page = readFileSync("public/assets/404.html", "utf8");
    expect(page).toContain("File not found");
    expect(page).not.toMatch(/<script|id="app"/);
    // One at the top would also turn /teams and every other address into a 404.
    expect(existsSync("public/404.html")).toBe(false);
  });

  it("keeps vercel.json intact and documents Cloudflare Pages deploy settings", () => {
    const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
    expect(vercel.git?.deploymentEnabled).toBe(false);
    expect(vercel.buildCommand).toBe("npm run site:build");
    expect(vercel.outputDirectory).toBe("dist-site");

    const doc = readFileSync("docs/deploy/cloudflare-pages.md", "utf8");
    expect(doc).toContain("npm run build");
    expect(doc).toContain("`dist`");
    expect(doc).toContain("npm run site:build");
    expect(doc).toContain("`dist-site`");
    expect(doc).toContain("public/_headers");
    expect(doc).toContain("public/_redirects");
  });

  it("copies _headers and _redirects into dist/ when a Vite build is present", () => {
    if (!existsSync("dist")) return;
    expect(readFileSync("dist/_headers", "utf8")).toBe(readFileSync("public/_headers", "utf8"));
    expect(readFileSync("dist/_redirects", "utf8")).toBe(readFileSync("public/_redirects", "utf8"));
  });
});
