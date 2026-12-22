import { afterEach, describe, expect, it, vi } from "vitest";
import { newProjectDocument } from "../src/document/new-project.ts";
import type { PlotDocument } from "../src/document/model.ts";

// Shows an issued PDF on screen; it needs a real page.
vi.mock("../src/demo/demo-preview.ts", () => ({ showIssuedPdf: () => undefined }));

/**
 * Two tabs of the hosted Plot, a job open in each. All jobs sit under one key,
 * and each tab wrote back its own copy of all of them, so the tab that wrote
 * last put back an old copy of the other's job (KAL-977).
 */

type Call = (url: string, body: unknown) => Promise<Record<string, unknown>>;

/** One browser: storage, IndexedDB and Web Locks that every tab shares. */
function browser() {
  const local = new Map<string, string>();
  const stores: Record<string, Map<string, unknown>> = { keeps: new Map(), blobs: new Map() };
  const turn = (run: () => void): void => void setTimeout(run, 2);
  const ask = <T>(answer: () => T): IDBRequest<T> => {
    const req = {} as { result: T; onsuccess?: () => void };
    turn(() => {
      req.result = answer();
      req.onsuccess?.();
    });
    return req as unknown as IDBRequest<T>;
  };
  const db = {
    objectStoreNames: { contains: () => true },
    transaction: (name: string) => {
      const map = stores[name]!;
      const tx: { oncomplete?: () => void; objectStore: () => unknown } = {
        objectStore: () => ({
          get: (key: string) => ask(() => map.get(key)),
          getAll: () => ask(() => [...map.values()]),
          getAllKeys: () => ask(() => [...map.keys()]),
          put: (value: unknown, key: string) => turn(() => map.set(key, value)),
          delete: (key: string) => turn(() => map.delete(key)),
        }),
      };
      turn(() => turn(() => tx.oncomplete?.()));
      return tx;
    },
  };
  let held: Promise<unknown> = Promise.resolve();
  const locks = {
    request: (_name: string, _options: unknown, run: () => Promise<void>) => {
      const mine = held.then(run);
      held = mine.catch(() => undefined);
      return mine;
    },
  };
  const localStorage = {
    getItem: (key: string) => local.get(key) ?? null,
    setItem: (key: string, value: string) => void local.set(key, value),
    removeItem: (key: string) => void local.delete(key),
  };
  return { stores, localStorage, locks, indexedDB: { open: () => ask(() => db) } };
}

async function openTab(shared: ReturnType<typeof browser>, seeds: Record<string, PlotDocument>): Promise<Call> {
  vi.resetModules();
  const window = {
    location: { search: "", href: "https://plot.example/", origin: "https://plot.example", pathname: "/", hash: "" },
    addEventListener: () => undefined,
    setTimeout,
    open: () => null,
    fetch: async () => new Response("{}"),
  } as unknown as Window & { fetch: typeof fetch };
  vi.stubGlobal("window", window);
  vi.stubGlobal("localStorage", shared.localStorage);
  vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal("indexedDB", shared.indexedDB);
  vi.stubGlobal("navigator", { locks: shared.locks });
  const { installDemoApi } = await import("../src/demo/demo-api.ts");
  await installDemoApi({ seeds, open: { jobFolder: "A", openPath: "A/A.plt", selectedSheetId: "B1" }, keyPrefix: "two-tabs", startAtHome: true });
  return async (url, body) => (await window.fetch(url, { method: "POST", body: JSON.stringify(body) })).json() as Promise<Record<string, unknown>>;
}

const save = async (tab: Call, name: string, document: PlotDocument, baseRevision: unknown) =>
  tab("/api/plots/save", { jobFolder: name, fileName: `${name}.plt`, document, baseRevision, lean: true, waitForCommit: true });
const named = (document: PlotDocument, name: string): PlotDocument => ({ ...document, project: { ...document.project, name } });

afterEach(() => vi.unstubAllGlobals());

describe("two tabs, a job in each", () => {
  it("saves at the same moment keep both jobs", async () => {
    const shared = browser();
    const seeds = { "A/A.plt": newProjectDocument({ name: "A" }), "B/B.plt": newProjectDocument({ name: "B" }) };
    const first = await openTab(shared, seeds);
    const second = await openTab(shared, seeds);
    const a = await first("/api/plots/open", { path: "A/A.plt" });
    const b = await second("/api/plots/open", { path: "B/B.plt" });
    let revA = a.revision, revB = b.revision;
    for (const round of [1, 2, 3]) {
      const [savedA, savedB] = await Promise.all([
        save(first, "A", named(a.document as PlotDocument, `A edit ${round}`), revA),
        save(second, "B", named(b.document as PlotDocument, `B edit ${round}`), revB),
      ]);
      expect([savedA.error, savedB.error]).toEqual([undefined, undefined]);
      revA = savedA.revision;
      revB = savedB.revision;
    }
    const third = await openTab(shared, {});
    const nameOf = async (path: string) => ((await third("/api/plots/open", { path })).document as PlotDocument).project.name;
    expect([await nameOf("A/A.plt"), await nameOf("B/B.plt")]).toEqual(["A edit 3", "B edit 3"]);
  });

  it("a job this tab can't read, saved by a newer Plot, is still there after this tab saves", async () => {
    const shared = browser();
    const tab = await openTab(shared, { "A/A.plt": newProjectDocument({ name: "A" }), "B/B.plt": newProjectDocument({ name: "B" }) });
    const a = await tab("/api/plots/open", { path: "A/A.plt" });
    const saved = await save(tab, "A", a.document as PlotDocument, a.revision);
    const key = "two-tabs.plots.v1";
    const kept = JSON.parse(shared.stores.keeps!.get(key) as string) as Record<string, unknown>;
    kept["B/B.plt"] = { version: 99_999, project: { name: "From a newer Plot" } };
    shared.stores.keeps!.set(key, JSON.stringify(kept));
    const revs = JSON.parse(shared.localStorage.getItem("two-tabs.revisions.v1")!) as Record<string, string>;
    shared.localStorage.setItem("two-tabs.revisions.v1", JSON.stringify({ ...revs, "B/B.plt": "newer" }));
    await save(tab, "A", named(a.document as PlotDocument, "A again"), saved.revision);
    expect(shared.stores.keeps!.get(key)).toContain("From a newer Plot");
    expect(shared.stores.keeps!.get(key)).toContain("A again");
  });
});
