import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain script module, no types
import { resumeFrom, shardFile } from "../scripts/lib/control-sweep-shard.mjs";

/**
 * Control sweep 6: `--resume` goes on past a finished surface with a broken
 * try, and keeps that try in the report; before, the row was dropped and the
 * surface counted as done, so a failed setup vanished from the merge.
 */
describe("Resuming a part", () => {
  const rows = [
    { surface: "A", control: "(setup)", verdict: "broken" },
    { surface: "A", surfaceDone: true },
    { surface: "B", control: "one", verdict: "broken" },
  ];
  const withFile = (run: (file: string) => void) => {
    const dir = mkdtempSync(path.join(tmpdir(), "sweep6-"));
    try {
      const file = shardFile(dir, { index: 1, count: 1 });
      writeFileSync(file, JSON.stringify(rows));
      run(file);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it("keeps a finished surface's broken try and goes on past it", () =>
    withFile((file) => {
      const got = resumeFrom(file, true, false);
      expect([...got.done]).toEqual(["A"]);
      expect(got.rows.map((r: { surface: string }) => r.surface)).toEqual(["A"]);
      expect(got.tried.has("B::one")).toBe(false);
    }));

  it("sends it back with --retry-broken", () =>
    withFile((file) => {
      const got = resumeFrom(file, true, true);
      expect([...got.done]).toEqual([]);
      expect(got.rows).toEqual([]);
    }));
});
