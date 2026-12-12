// The sample jobs take seconds to build (every step lays the set out again), and some 140 test
// files build the same school from the same two files. Under the test run (test/sample-cache-setup.ts
// names a folder that lives for that one run) the first build is kept there and every later ask
// reads it back, a fresh copy each time. Outside a test run nothing is kept.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deserialize, serialize } from "node:v8";
import type { PlotDocument } from "../../src/document/index.ts";

export const SAMPLE_CACHE_ENV = "PLOT_SAMPLE_JOB_CACHE";

export function keptSample(name: string, inputs: readonly Buffer[], build: () => PlotDocument): PlotDocument {
  const dir = process.env[SAMPLE_CACHE_ENV];
  if (!dir || !existsSync(dir)) return build();
  const hash = createHash("sha1").update(name);
  for (const input of inputs) hash.update(String(input.length)).update(input);
  const file = path.join(dir, `${name}-${hash.digest("hex")}.v8`);
  if (existsSync(file)) return deserialize(readFileSync(file)) as PlotDocument;
  const doc = build();
  // Written beside and then renamed, so a file running at the same time never reads half of it.
  const part = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}`;
  writeFileSync(part, serialize(doc));
  renameSync(part, file);
  return doc;
}
