// Writes test/file-seconds.json from the logs of a full GitHub run, so the
// shards split the suite by measured time (test/time-sequencer.ts).
// Usage: node scripts/ci/record-file-seconds.mjs shard1.log shard2.log ...
// Get the logs with: gh api repos/<owner>/<repo>/actions/jobs/<job id>/logs
import { readFileSync, writeFileSync } from "node:fs";

const seconds = {};
const line = /[✓❯×] (?:\|\S+\| )?(test\/\S+\.test\.ts) \([^)]*\) (\d+)ms/g;
for (const file of process.argv.slice(2)) {
  const text = readFileSync(file, "utf8").replace(/\x1b\[[0-9;]*m/g, "");
  for (const [, name, ms] of text.matchAll(line)) {
    seconds[name] = Math.max(seconds[name] ?? 0, Math.round(Number(ms) / 100) / 10);
  }
}
const sorted = Object.fromEntries(Object.entries(seconds).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync("test/file-seconds.json", JSON.stringify(sorted, null, 1) + "\n");
console.log(`${Object.keys(sorted).length} files, ${Math.round(Object.values(sorted).reduce((a, b) => a + b, 0) / 60)} test-minutes`);
