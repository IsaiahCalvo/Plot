import { readFileSync } from "node:fs";
import path from "node:path";
import { BaseSequencer, type TestSpecification } from "vitest/node";

/**
 * Splits `--shard=N/M` by measured time instead of vitest's hash of the file name, which put
 * most of the browser walks in one shard (PR 912: shards of 24.5 and 6.5 minutes in one run).
 * test/file-seconds.json holds each file's seconds from a full GitHub run; rebuild it with
 * scripts/ci/record-file-seconds.mjs. A file it does not list counts as the median file.
 * Every file still runs exactly once across the shards.
 */
const seconds: Record<string, number> = JSON.parse(readFileSync(path.join(import.meta.dirname, "file-seconds.json"), "utf8"));
const known = Object.values(seconds).sort((a, b) => a - b);
const median = known[Math.floor(known.length / 2)] ?? 1;
// What vitest's "(N tests) T ms" leaves out: loading each file's modules, some 2 to 3 s of a worker per
// file on GitHub (run 48704664163: 1,206 s of imports for a shard of 575 files). Without it the shard
// with the most small files ran 5 minutes longer than the others.
const LOAD_SECONDS = 2.5;

export class TimeSequencer extends BaseSequencer {
  private secondsOf(spec: TestSpecification): number {
    const name = path.relative(this.ctx.config.root, spec.moduleId).split(path.sep).join("/");
    return seconds[name] ?? median;
  }

  /**
   * Longest first, each file to the shard with the least time so far; ties go by name, so every shard
   * sees the same split. Each group (the plain tests, the browser walks) is split on its own, since the
   * groups run one after the other.
   */
  override async shard(files: TestSpecification[]): Promise<TestSpecification[]> {
    const { index, count } = this.ctx.config.shard!;
    const mine: TestSpecification[] = [];
    for (const project of [...new Set(files.map((spec) => spec.project.name))].sort()) {
      const named = files
        .filter((spec) => spec.project.name === project)
        .map((spec) => ({ spec, name: path.relative(this.ctx.config.root, spec.moduleId), time: this.secondsOf(spec) + LOAD_SECONDS }));
      named.sort((a, b) => b.time - a.time || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      const totals = new Array<number>(count).fill(0);
      for (const file of named) {
        let least = 0;
        for (let i = 1; i < count; i += 1) if (totals[i]! < totals[least]!) least = i;
        totals[least]! += file.time;
        if (least === index - 1) mine.push(file.spec);
      }
    }
    return mine;
  }

  /** The longest files start first, so a long walk never starts last and holds the shard open alone. */
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    return [...files].sort((a, b) => this.secondsOf(b) - this.secondsOf(a));
  }
}
