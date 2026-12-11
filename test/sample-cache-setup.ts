// One folder for the sample jobs per test run (scripts/demo/sample-cache.ts), gone when the run ends,
// so a change to the code always builds them afresh.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { SAMPLE_CACHE_ENV } from "../scripts/demo/sample-cache.ts";

export default function setup(): () => void {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-sample-jobs-"));
  process.env[SAMPLE_CACHE_ENV] = dir;
  return () => rmSync(dir, { recursive: true, force: true });
}
