import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * `plot` runs from one bundled file (bin/cli-bundle.mjs, gap S35): it must
 * answer as the TypeScript loaded file by file does, and its manifest must
 * name every Plot file it holds, so an edit to any of them builds it again.
 */
const BIN = path.join(import.meta.dirname, "..", "bin", "plot.mjs");

function plot(env: Record<string, string>, ...argv: string[]): string {
  const run = spawnSync(process.execPath, [BIN, ...argv], { encoding: "utf8", env: { ...process.env, ...env } });
  return run.stdout;
}

describe("the bundled plot command", () => {
  it("answers as the unbundled one does, and lists the files it holds", () => {
    const bundled = plot({}, "actions");
    expect(bundled).toContain("dropDevice");
    expect(plot({ PLOT_BUNDLE: "0" }, "actions")).toBe(bundled);
    const manifest = JSON.parse(readFileSync(path.join(import.meta.dirname, "..", "src", ".plot-cli", "manifest.json"), "utf8")) as { files: string[]; node: string };
    expect(manifest.node).toBe(process.version);
    expect(manifest.files).toContain(path.join("src", "cli", "plot.ts"));
    expect(manifest.files).toContain(path.join("src", "agent", "journal.ts"));
  }, 120_000);
});
