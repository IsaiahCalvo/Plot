import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain script module, no types
import { mergeShards, parseShard, resumeFrom, shardFile, shardOf } from "../scripts/lib/control-sweep-shard.mjs";

/** Control sweep 5: the sweep runs in parts, one after another, and picks up after a stop. */
describe("control sweep parts", () => {
  it("reads 2/4 and refuses a part that is not there", () => {
    expect(parseShard("2/4")).toEqual({ index: 2, count: 4 });
    expect(parseShard(undefined)).toBeNull();
    expect(() => parseShard("5/4")).toThrow("from 1 to 4");
  });

  it("gives every surface to exactly one part, the long ones spread out", () => {
    const surfaces = [{ name: "a", checks: Array(100) }, { name: "b", checks: Array(90) }, ...Array.from({ length: 10 }, (_, i) => ({ name: `s${i}` }))];
    const parts = [1, 2].map((index) => shardOf(surfaces, { index, count: 2 }).map((s: { name: string }) => s.name));
    expect([...parts[0]!, ...parts[1]!].sort()).toEqual(surfaces.map((s) => s.name).sort());
    expect(parts[0]).toContain("a");
    expect(parts[1]).toContain("b");
  });

  it("resumes past what finished, and tries again what the dead browser broke", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "sweep-"));
    try {
      const file = shardFile(dir, { index: 1, count: 2 });
      writeFileSync(file, JSON.stringify([
        { surface: "A", control: "one", verdict: "ok" },
        { surface: "A", surfaceDone: true },
        { surface: "B", control: "one", verdict: "ok" },
        { surface: "B", control: "two", verdict: "broken" },
        { surface: "B", surfaceDone: true },
      ]));
      const got = resumeFrom(file, true);
      expect([...got.done]).toEqual(["A"]);
      expect(got.tried.has("B::one")).toBe(true);
      expect(got.tried.has("B::two")).toBe(false);
      writeFileSync(shardFile(dir, { index: 2, count: 2 }), JSON.stringify([{ surface: "C", control: "x", verdict: "ok" }]));
      expect(mergeShards(dir, 2)).toMatchObject({ missing: [] });
      expect(mergeShards(dir, 2).rows).toHaveLength(4);
      rmSync(file);
      expect(mergeShards(dir, 2)).toMatchObject({ missing: [1] });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
