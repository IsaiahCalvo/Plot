import { describe, expect, it } from "vitest";
import { BLOB_REF_PREFIX, extractBlobsFromJson } from "../src/document/blob-dedupe.ts";
import { cleanOrigin, isNewHome, parseHomes } from "../src/demo/move-config.ts";
import {
  backupsKey,
  describeMove,
  isPristine,
  isSnapshot,
  jobsKey,
  mergeSnapshots,
  MOVE_KIND,
  MOVE_VERSION,
  readSnapshot,
  receiveSnapshot,
  snapshotJobs,
  type MoveStorage,
  type Snapshot,
} from "../src/demo/move-jobs.ts";
import { moveRoute } from "../src/demo/move-ui.ts";

const PREFIX = "plot.site";
const OLD = "https://plot-old.example";

/** In-memory IndexedDB with the two site stores; transactions take one store or several. */
function memoryIndexedDB() {
  const stores = new Map<string, Map<string, unknown>>();
  const request = <T>(get: () => T): IDBRequest<T> => {
    const req = { result: undefined, error: null, onsuccess: null, onerror: null } as unknown as IDBRequest<T>;
    queueMicrotask(() => {
      (req as { result: T }).result = get();
      req.onsuccess?.({} as Event);
    });
    return req;
  };
  const db = {
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      return {} as IDBObjectStore;
    },
    close: () => {},
    transaction: (names: string | string[]) => {
      const pending = new Map<string, Map<string, unknown>>();
      const tx = {
        oncomplete: null,
        onerror: null,
        onabort: null,
        objectStore: (name: string) => {
          const map = stores.get(name);
          if (!map) throw new Error(`Missing store ${name}`);
          return {
            getAllKeys: () => request(() => [...map.keys()]),
            getAll: () => request(() => [...map.values()]),
            get: (key: string) => request(() => map.get(key)),
            put: (value: unknown, key: string) => {
              if (!pending.has(name)) pending.set(name, new Map());
              pending.get(name)!.set(key, value);
              return request(() => key);
            },
          };
        },
      } as unknown as IDBTransaction;
      for (const name of Array.isArray(names) ? names : [names]) if (!stores.has(name)) throw new Error(`Missing store ${name}`);
      // Writes land together when the transaction completes (all or nothing).
      setTimeout(() => {
        for (const [name, map] of pending) for (const [key, value] of map) stores.get(name)!.set(key, value);
        tx.oncomplete?.({} as Event);
      }, 0);
      return tx;
    },
  } as unknown as IDBDatabase;
  const factory = {
    open: () => {
      const req = { result: db, error: null, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null } as unknown as IDBOpenDBRequest;
      queueMicrotask(() => {
        req.onupgradeneeded?.({} as IDBVersionChangeEvent);
        req.onsuccess?.({} as Event);
      });
      return req;
    },
  } as unknown as IDBFactory;
  return { factory, stores };
}

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}

/** A job with a plan big enough to go into the blob pool. */
function job(name: string, plan = "A".repeat(2048), extra: Record<string, unknown> = {}) {
  return { project: { name }, sheets: [{ id: "B1", underlay: { bytesBase64: plan } }], ...extra };
}

function snapshot(jobs: Record<string, unknown>, opts: { backups?: Record<string, unknown>; local?: Record<string, string>; from?: string } = {}): Snapshot {
  const blobs: Record<string, string> = {};
  const keeps: Record<string, string> = {};
  const put = (key: string, value: unknown) => {
    const out = extractBlobsFromJson(value, (id) => blobs[id]);
    for (const [id, data] of out.blobs) blobs[id] = data;
    keeps[key] = out.json;
  };
  if (Object.keys(jobs).length > 0) put(jobsKey(PREFIX), jobs);
  if (opts.backups) put(backupsKey(PREFIX), opts.backups);
  const saved: Record<string, string> = Object.keys(jobs).length > 0 ? { [`${PREFIX}.revisions.v1`]: "{}" } : {};
  return { kind: MOVE_KIND, version: MOVE_VERSION, from: opts.from ?? OLD, at: "2026-11-27T00:00:00.000Z", local: { ...saved, ...opts.local }, keeps, blobs };
}

const empty = (): Snapshot => snapshot({});

describe("carrying saved jobs to a new address", () => {
  it("takes the old jobs whole when this browser never saved one", () => {
    const old = snapshot({ "A/A.plt": job("A") }, { local: { "plot.site.tool-settings.v1": "x", "plot.appearance": "dark" } });
    const here = snapshot({}, { local: { "plot.appearance": "light" } });
    expect(isPristine(here, PREFIX)).toBe(true);
    const { snapshot: out, report } = mergeSnapshots(here, old, PREFIX);
    expect(report.replaced).toBe(true);
    expect(report.added).toEqual(["A/A.plt"]);
    expect(snapshotJobs(out, PREFIX)).toEqual({ "A/A.plt": job("A") });
    expect(out.local["plot.appearance"]).toBe("dark");
    expect(out.local["plot.site.revisions.v1"]).toBe("{}");
  });

  it("adds new jobs, skips identical ones and renames a clash instead of overwriting", () => {
    const here = snapshot({ "A/A.plt": job("A"), "B/B.plt": job("B", "B".repeat(2048)) });
    const old = snapshot({ "A/A.plt": job("A"), "B/B.plt": job("B", "C".repeat(2048)), "D/D.plt": job("D", "D".repeat(1500)) });
    const { snapshot: out, report } = mergeSnapshots(here, old, PREFIX);
    expect(report.replaced).toBe(false);
    expect(report.same).toEqual(["A/A.plt"]);
    expect(report.added).toEqual(["D/D.plt"]);
    expect(report.renamed).toEqual([["B/B.plt", "B (from old address)/B (from old address).plt"]]);
    const jobs = snapshotJobs(out, PREFIX);
    expect(jobs["B/B.plt"]).toEqual(job("B", "B".repeat(2048)));
    expect(jobs["B (from old address)/B (from old address).plt"]).toEqual(job("B (from old address)", "C".repeat(2048)));
    expect(jobs["D/D.plt"]).toEqual(job("D", "D".repeat(1500)));
    // Every blob a job points at is in the pool.
    for (const match of out.keeps[jobsKey(PREFIX)]!.matchAll(new RegExp(`${BLOB_REF_PREFIX}([\\w-]+)`, "g"))) expect(out.blobs[match[1]!]).toBeDefined();
  });

  it("numbers a second clash", () => {
    const here = snapshot({ "B/B.plt": job("B", "1".repeat(2048)), "B (from old address)/B (from old address).plt": job("x") });
    const old = snapshot({ "B/B.plt": job("B", "2".repeat(2048)) });
    const { report } = mergeSnapshots(here, old, PREFIX);
    expect(report.renamed[0]![1]).toBe("B (from old address 2)/B (from old address 2).plt");
  });

  it("carries backups along, following a renamed job", () => {
    const here = snapshot({ "B/B.plt": job("B", "1".repeat(2048)) }, { backups: { "B/B.plt": [{ file: "here", savedAt: "1", document: {} }] } });
    const old = snapshot(
      { "B/B.plt": job("B", "2".repeat(2048)), "E/E.plt": job("E") },
      { backups: { "B/B.plt": [{ file: "old", savedAt: "2", document: {} }], "E/E.plt": [{ file: "e", savedAt: "3", document: {} }] } },
    );
    const { snapshot: out } = mergeSnapshots(here, old, PREFIX);
    const backups = JSON.parse(out.keeps[backupsKey(PREFIX)]!) as Record<string, { file: string }[]>;
    expect(backups["B/B.plt"]![0]!.file).toBe("here");
    expect(backups["B (from old address)/B (from old address).plt"]![0]!.file).toBe("old");
    expect(backups["E/E.plt"]![0]!.file).toBe("e");
  });

  it("keeps settings already changed here and never copies visit markers over them", () => {
    const here = snapshot({ "A/A.plt": job("A") }, { local: { "plot.appearance": "light", "plot.site.last-open.v1": "here" } });
    const old = snapshot(
      { "A/A.plt": job("A") },
      { local: { "plot.appearance": "dark", "plot.site.last-open.v1": "old", "plot.site.notes-library.v1": "notes", "plot.site.revisions.v1": "old-revs" } },
    );
    const { snapshot: out, report } = mergeSnapshots(here, old, PREFIX);
    expect(out.local["plot.appearance"]).toBe("light");
    expect(out.local["plot.site.last-open.v1"]).toBe("here");
    expect(out.local["plot.site.revisions.v1"]).toBe("{}");
    expect(out.local["plot.site.notes-library.v1"]).toBe("notes");
    expect(report.keptHere).toEqual(["plot.appearance"]);
  });

  it("treats jobs kept in localStorage (no IndexedDB) the same as stored ones", () => {
    const stored = snapshot({ "A/A.plt": job("A") });
    const inLocal: Snapshot = {
      ...empty(),
      local: { [`${PREFIX}.revisions.v1`]: "{}", [jobsKey(PREFIX)]: JSON.stringify({ "A/A.plt": job("A") }) },
      keeps: {},
      blobs: {},
    };
    expect(snapshotJobs(inLocal, PREFIX)).toEqual(snapshotJobs(stored, PREFIX));
  });

  it("checks the shape of what arrives", () => {
    expect(isSnapshot(snapshot({ "A/A.plt": job("A") }))).toBe(true);
    expect(isSnapshot({ ...empty(), kind: "other" })).toBe(false);
    expect(isSnapshot({ ...empty(), version: 2 })).toBe(false);
    expect(isSnapshot({ ...empty(), keeps: { a: 1 } })).toBe(false);
    expect(isSnapshot(null)).toBe(false);
    expect(isSnapshot("{}")).toBe(false);
  });

  it("says what happened in plain words", () => {
    expect(describeMove({ replaced: true, added: ["a", "b", "c"], renamed: [], same: [], keptHere: [] })).toBe("Brought 3 jobs here.");
    expect(describeMove({ replaced: false, added: [], renamed: [["a", "b"]], same: [], keptHere: ["x"] })).toBe(
      'Brought 1 job here. 1 job had the same name as a job already here, so it came in with "(from old address)" added. Settings you already changed here were kept.',
    );
    expect(describeMove({ replaced: false, added: [], renamed: [], same: ["a"], keptHere: [] })).toBe("Your jobs were already here.");
    expect(describeMove({ replaced: true, added: [], renamed: [], same: [], keptHere: [] })).toBe("The old address had no saved jobs to bring.");
  });
});

describe("reading and writing a browser's saved jobs", () => {
  async function seedBrowser(snap: Snapshot): Promise<MoveStorage & { idb: ReturnType<typeof memoryIndexedDB>; local: ReturnType<typeof memoryStorage> }> {
    const idb = memoryIndexedDB();
    const local = memoryStorage(snap.local);
    const opts = { indexedDB: idb.factory, localStorage: local, from: snap.from, now: () => new Date("2026-11-27T00:00:00Z") };
    idb.stores.set("keeps", new Map());
    idb.stores.set("blobs", new Map());
    for (const [key, value] of Object.entries(snap.keeps)) idb.stores.get("keeps")!.set(key, value);
    for (const [key, value] of Object.entries(snap.blobs)) idb.stores.get("blobs")!.set(key, value);
    return { ...opts, idb, local };
  }

  it("reads a browser that has no site database without creating one", async () => {
    const idb = memoryIndexedDB();
    const read = await readSnapshot({ indexedDB: idb.factory, localStorage: memoryStorage() });
    expect(read.keeps).toEqual({});
    expect(idb.stores.size).toBe(0);
  });

  it("reads the old address's older storage (jobs as plain JSON, no blob pool)", async () => {
    const idb = memoryIndexedDB();
    idb.stores.set("keeps", new Map([[jobsKey(PREFIX), JSON.stringify({ "A/A.plt": job("A") })]]));
    const read = await readSnapshot({ indexedDB: idb.factory, localStorage: memoryStorage({ [`${PREFIX}.revisions.v1`]: "{}" }) });
    expect(read.blobs).toEqual({});
    expect(snapshotJobs(read, PREFIX)).toEqual({ "A/A.plt": job("A") });
    expect(idb.stores.has("blobs")).toBe(false);
  });

  it("reads only the site's own settings and the blobs its jobs use", async () => {
    const snap = snapshot({ "A/A.plt": job("A") }, { local: { "plot.appearance": "dark" } });
    const browser = await seedBrowser(snap);
    browser.local.setItem("other-app", "keep out");
    browser.idb.stores.get("blobs")!.set("b-orphan", "left over");
    const read = await readSnapshot(browser);
    expect(read.local["other-app"]).toBeUndefined();
    expect(read.local["plot.appearance"]).toBe("dark");
    expect(read.blobs["b-orphan"]).toBeUndefined();
    expect(snapshotJobs(read, PREFIX)).toEqual({ "A/A.plt": job("A") });
  });

  it("moves jobs from one browser address to another end to end, never deleting what was there", async () => {
    const oldBrowser = await seedBrowser(
      snapshot({ "A/A.plt": job("A"), "B/B.plt": job("B", "Z".repeat(4096)) }, { local: { "plot.site.job-templates.v1": "t" } }),
    );
    const newBrowser = await seedBrowser(snapshot({ "B/B.plt": job("B", "Y".repeat(4096)) }, { from: "https://plot-new.example" }));
    const sent = await readSnapshot(oldBrowser);
    // What the old address posts survives a structured clone / JSON file round trip.
    const arrived = JSON.parse(JSON.stringify(sent)) as unknown;
    expect(isSnapshot(arrived)).toBe(true);
    const report = await receiveSnapshot(arrived as Snapshot, PREFIX, newBrowser);
    expect(report.added).toEqual(["A/A.plt"]);
    expect(report.renamed.map(([, to]) => to)).toEqual(["B (from old address)/B (from old address).plt"]);
    const after = await readSnapshot(newBrowser);
    const jobs = snapshotJobs(after, PREFIX);
    expect(Object.keys(jobs).sort()).toEqual(["A/A.plt", "B (from old address)/B (from old address).plt", "B/B.plt"]);
    expect(jobs["B/B.plt"]).toEqual(job("B", "Y".repeat(4096)));
    expect(after.local["plot.site.job-templates.v1"]).toBe("t");
    // The old browser is untouched.
    expect(snapshotJobs(await readSnapshot(oldBrowser), PREFIX)).toEqual({ "A/A.plt": job("A"), "B/B.plt": job("B", "Z".repeat(4096)) });
  });

  it("clears a stale copy of the jobs from localStorage so it can't win when the site opens", async () => {
    const newBrowser = await seedBrowser(empty());
    newBrowser.local.setItem(jobsKey(PREFIX), JSON.stringify({ "Old/Old.plt": job("Old") }));
    newBrowser.local.setItem(`${PREFIX}.revisions.v1`, "{}");
    await receiveSnapshot(snapshot({ "A/A.plt": job("A") }), PREFIX, newBrowser);
    expect(newBrowser.local.getItem(jobsKey(PREFIX))).toBeNull();
    const jobs = snapshotJobs(await readSnapshot(newBrowser), PREFIX);
    expect(Object.keys(jobs).sort()).toEqual(["A/A.plt", "Old/Old.plt"]);
  });

  it("writes into localStorage when the browser has no IndexedDB", async () => {
    const local = memoryStorage();
    const opts = { localStorage: local, indexedDB: undefined };
    // Force "no IndexedDB" in node, where there is none.
    await receiveSnapshot(snapshot({ "A/A.plt": job("A") }), PREFIX, opts);
    const read = await readSnapshot(opts);
    expect(snapshotJobs(read, PREFIX)).toEqual({ "A/A.plt": job("A") });
    // Self-contained: the plan travels inside the saved value, not in a pool this browser lacks.
    expect(local.getItem(jobsKey(PREFIX))).toMatch(/^\{"__plotDedupe":1,"files":/);
  });
});

describe("which addresses may take the jobs", () => {
  it("accepts https addresses (and http on this computer) only", () => {
    expect(cleanOrigin("https://plot.example.com/some/path?q=1")).toBe("https://plot.example.com");
    expect(cleanOrigin("http://localhost:5173")).toBe("http://localhost:5173");
    expect(cleanOrigin("http://plot.example.com")).toBeNull();
    expect(cleanOrigin("https://user:pw@plot.example.com")).toBeNull();
    expect(cleanOrigin("javascript:alert(1)")).toBeNull();
    expect(cleanOrigin("")).toBeNull();
  });

  it("builds the list from the build setting, without repeats or the old address", () => {
    expect(parseHomes("https://a.example, https://b.example/x ,https://a.example,https://old.example,nope", "https://old.example")).toEqual([
      "https://a.example",
      "https://b.example",
    ]);
    expect(parseHomes(undefined, OLD)).toEqual([]);
    expect(isNewHome("https://a.example", ["https://a.example"])).toBe(true);
    expect(isNewHome("https://a.example.evil.example", ["https://a.example"])).toBe(false);
  });

  it("reads the move page from the address", () => {
    expect(moveRoute("?plot-move=receive")).toBe("receive");
    expect(moveRoute("?plot-move=send&to=https%3A%2F%2Fa.example")).toBe("send");
    expect(moveRoute("?plot-move=other")).toBeNull();
    expect(moveRoute("")).toBeNull();
  });
});
