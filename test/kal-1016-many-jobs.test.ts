import { describe, expect, it } from "vitest";
import { createBackupWriter, type BackupStorage } from "../src/demo/demo-backups.ts";
import { extractBlobsFromJobs, extractBlobsFromJson, hasJobText, unpackDeduplicatedJson } from "../src/document/blob-dedupe.ts";
import type { PlotDocument } from "../src/document/model.ts";

/** KAL-1016: an edit writes only its own job out again, and what is stored is the same as before. */
const plan = (letter: string): string => letter.repeat(3000);
const job = (name: string, bytes: string): PlotDocument => ({ project: { name }, plans: [{ bytesBase64: bytes }], gone: undefined, says: 'a "quote" and an é' }) as unknown as PlotDocument;

function pool(): BackupStorage & { readonly blobs: Map<string, string>; readonly kept: Map<string, string> } {
  const blobs = new Map<string, string>(), kept = new Map<string, string>();
  return {
    blobs, kept, hasBlobPool: true,
    getBlob: (id: string) => blobs.get(id),
    putBlobs: (more: ReadonlyMap<string, string>) => { for (const [id, data] of more) blobs.set(id, data); },
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => { kept.set(key, value); },
    removeItem: (key: string) => { kept.delete(key); },
  } as unknown as BackupStorage & { readonly blobs: Map<string, string>; readonly kept: Map<string, string> };
}

describe("a store of many jobs", () => {
  it("is written as it always was", () => {
    const jobs = { "A/A.plt": job("A", plan("a")), 'B "x"/B.plt': job("B", plan("a")), "C/C.plt": job("C", plan("c")) };
    const whole = extractBlobsFromJson(jobs);
    const parts = extractBlobsFromJobs(jobs);
    expect(JSON.parse(parts.json)).toEqual(JSON.parse(whole.json));
    expect([...parts.blobs.keys()].sort()).toEqual([...whole.blobs.keys()].sort());
    expect(unpackDeduplicatedJson(parts.json, (id) => parts.blobs.get(id))).toEqual(JSON.parse(JSON.stringify(jobs)));
    expect(extractBlobsFromJobs({}).json).toBe("{}");
  });

  it("follows an edit, a new job and a deleted one, and always hands every plan over", () => {
    const a = job("A", plan("a")), b = job("B", plan("b"));
    extractBlobsFromJobs({ a, b });
    expect(hasJobText(a)).toBe(true);
    const edited = { ...a, project: { ...a.project, name: "A2" } };
    const next = extractBlobsFromJobs({ a: edited, c: job("C", plan("c")), b });
    expect(Object.keys(JSON.parse(next.json) as object)).toEqual(["a", "c", "b"]);
    expect((JSON.parse(next.json) as { a: PlotDocument }).a.project.name).toBe("A2");
    expect(next.blobs.size).toBe(3);
    expect(Object.keys(JSON.parse(extractBlobsFromJobs({ b }).json) as object)).toEqual(["b"]);
  });
});

describe("a new backup", () => {
  const writer = (storage: BackupStorage) => createBackupWriter({ storageKey: () => "backups", kept: 3, schedule: () => {}, storage: () => storage });
  const at = (n: number) => new Date(Date.UTC(2026, 11, 30, 4, 0, n));

  it("joins the kept ones, newest first, three at most, plans and all", () => {
    const storage = pool();
    const first = writer(storage);
    first.keep("a", job("A1", plan("a")), at(1));
    first.keep("b", job("B1", plan("b")), at(2));
    first.flush();
    // A new visit reads the stored ones first.
    const second = writer(storage);
    for (let n = 3; n <= 6; n += 1) { second.keep("a", job(`A${n}`, plan("a")), at(n)); second.flush(); }
    const all = second.read();
    expect(all.a!.map((one) => one.document.project.name)).toEqual(["A6", "A5", "A4"]);
    expect(all.b!.map((one) => one.document.project.name)).toEqual(["B1"]);
    expect((all.b![0]!.document as unknown as { plans: { bytesBase64: string }[] }).plans[0]!.bytesBase64).toBe(plan("b"));
    expect(all.a![0]!.file).toBe("2026-12-30T04-00-06-000Z.plt");
    expect(storage.blobs.size).toBe(2);
  });

  it("starts over from what is stored when another tab wrote there", () => {
    const storage = pool();
    const mine = writer(storage), other = writer(storage);
    mine.keep("a", job("mine 1", plan("a")), at(1)); mine.flush();
    other.keep("a", job("other", plan("a")), at(2)); other.flush();
    mine.keep("a", job("mine 2", plan("a")), at(3)); mine.flush();
    expect(mine.read().a!.map((one) => one.document.project.name)).toEqual(["mine 2", "other", "mine 1"]);
  });

  it("is still kept when the stored ones can't be read", () => {
    const storage = pool();
    storage.kept.set("backups", "{broken");
    const one = writer(storage);
    one.keep("a", job("A", plan("a")), at(1)); one.flush();
    expect(one.read().a).toHaveLength(1);
  });
});
