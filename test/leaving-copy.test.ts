import { describe, expect, it } from "vitest";
import { dropLeaving, keepLeaving, leavingToTake, readLeaving } from "../src/demo/leaving-copy.ts";

/** Safari drops a write to IndexedDB asked for while the window closes: the last edit was gone (KAL-1016). */

function shelf(room = Infinity): Storage {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (value.length > room) throw new Error("QuotaExceededError");
      kept.set(key, value);
    },
    removeItem: (key: string) => void kept.delete(key),
  } as Storage;
}

describe("the jobs a closing page leaves in localStorage", () => {
  it("come back when they are the newest save of their job", () => {
    const local = shelf();
    expect(keepLeaving(local, "k", { "A/a.plt": { rev: "2", text: "{}" } })).toBe(true);
    expect(leavingToTake(readLeaving(local, "k"), { "A/a.plt": "2" }).map(([path]) => path)).toEqual(["A/a.plt"]);
  });

  it("never come back over a newer save", () => {
    const local = shelf();
    keepLeaving(local, "k", { "A/a.plt": { rev: "2", text: "{}" } });
    expect(leavingToTake(readLeaving(local, "k"), { "A/a.plt": "3" })).toEqual([]);
  });

  it("come back when the very first revisions never got down", () => {
    const local = shelf();
    keepLeaving(local, "k", { "A/a.plt": { rev: "1", text: "{}" } });
    expect(leavingToTake(readLeaving(local, "k"), null)).toHaveLength(1);
  });

  it("two tabs that close together each keep their own job", () => {
    const local = shelf();
    keepLeaving(local, "k", { "A/a.plt": { rev: "2", text: "{}" } });
    keepLeaving(local, "k", { "B/b.plt": { rev: "7", text: "{}" } });
    expect(Object.keys(readLeaving(local, "k"))).toEqual(["A/a.plt", "B/b.plt"]);
  });

  it("a deleted job stays deleted", () => {
    const local = shelf();
    keepLeaving(local, "k", { "A/a.plt": { rev: null, text: null } });
    expect(leavingToTake(readLeaving(local, "k"), {})).toEqual([["A/a.plt", { rev: null, text: null }]]);
  });

  it("go once they are down, and so does one that is out of date", () => {
    const local = shelf();
    keepLeaving(local, "k", { a: { rev: "2", text: "{}" }, b: { rev: "4", text: "{}" }, c: { rev: "6", text: "{}" } });
    dropLeaving(local, "k", new Map([["a", "2"]]), { a: "2", b: "5", c: "6" });
    expect(Object.keys(readLeaving(local, "k"))).toEqual(["c"]);
    dropLeaving(local, "k", new Map([["c", "6"]]), { a: "2", b: "5", c: "6" });
    expect(local.getItem("k")).toBeNull();
  });

  it("with little room the short job still goes down", () => {
    const local = shelf(200);
    expect(keepLeaving(local, "k", { long: { rev: "1", text: "x".repeat(500) }, short: { rev: "2", text: "{}" } })).toBe(false);
    expect(Object.keys(readLeaving(local, "k"))).toEqual(["short"]);
  });

  it("damaged words in the browser are no job", () => {
    const local = shelf();
    local.setItem("k", "{\"a\":{\"rev\":5},\"b\":");
    expect(readLeaving(local, "k")).toEqual({});
    local.setItem("k", "{\"a\":{\"rev\":5}}");
    expect(readLeaving(local, "k")).toEqual({});
  });
});
