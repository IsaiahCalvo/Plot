// Control sweep 5: run the sweep in parts, one after another, and pick up
// where a stopped run left off.
//
//   --shard 2/4   only the second of four even parts of the surfaces
//   --resume      skip what the part's own file already holds, and add to it
//   --retry-broken  with --resume: run again each finished surface with a try that could not finish
//   --merge 4     put the four parts' files together into last-run.json and .md
//
// Each part writes shard-<i>-of-<n>.json beside last-run.json after every
// try, so a crash or a stopped background run loses one try at most.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/** "2/4" to { index: 2, count: 4 }; null when no part was asked for. */
export function parseShard(text) {
  if (!text) return null;
  const m = /^(\d+)\s*\/\s*(\d+)$/.exec(text);
  if (!m) throw new Error(`--shard takes a part and a count, like 2/4 (got "${text}")`);
  const index = Number(m[1]);
  const count = Number(m[2]);
  if (!(count >= 1) || !(index >= 1 && index <= count)) throw new Error(`--shard ${text}: the part runs from 1 to ${count}`);
  return { index, count };
}

/**
 * Which surfaces a part runs. A surface of many checks (the command line's
 * 128) weighs its check count; the rest weigh 12 (about what one costs). Each
 * goes to the lightest part so far, in order, so the parts take about as long.
 */
export function shardOf(surfaces, shard) {
  if (!shard) return surfaces;
  const load = Array.from({ length: shard.count }, () => 0);
  return surfaces.filter((surface) => {
    const weight = Array.isArray(surface.checks) ? surface.checks.length : surface.checks ? 128 : 12;
    const lightest = load.indexOf(Math.min(...load));
    load[lightest] += weight;
    return lightest === shard.index - 1;
  });
}

export const shardFile = (outDir, shard) => path.join(outDir, shard ? `shard-${shard.index}-of-${shard.count}.json` : "last-run.json");

/** What a part already holds: its rows, and which surfaces and checks are done. */
export function resumeFrom(file, resume, retryBroken = true) {
  const all = resume && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  // A try that could not finish (the browser died under it) gets another go, and so does its surface.
  // Sweep 6: under heavy load pages crash often, and a finished surface sent back on every resume
  // never let the part move on. `--resume` alone now goes on; `--retry-broken` goes back for them.
  const finished = new Set(all.filter((r) => r.surfaceDone).map((r) => r.surface));
  const again = new Set(all.filter((r) => r.verdict === "broken" && (retryBroken || !finished.has(r.surface))).map((r) => r.surface));
  // A finished surface not sent back keeps its broken tries in the report (they vanished before).
  const rows = all.filter((r) => (r.surfaceDone ? !again.has(r.surface) : r.verdict !== "broken" || !again.has(r.surface)));
  const done = new Set(rows.filter((r) => r.surfaceDone).map((r) => r.surface));
  const tried = new Set(rows.map((r) => `${r.surface}::${r.control}`));
  return { rows: rows.filter((r) => !r.surfaceDone), done, tried, marks: rows.filter((r) => r.surfaceDone) };
}

/** A surface's end, kept in the part's file so --resume skips it whole. */
export const doneMark = (surface) => ({ surface: surface.name, surfaceDone: true });

/** Every part's rows in one list, in part order; a part missing is named. */
export function mergeShards(outDir, count) {
  const rows = [];
  const missing = [];
  for (let i = 1; i <= count; i += 1) {
    const file = shardFile(outDir, { index: i, count });
    if (!existsSync(file)) {
      missing.push(i);
      continue;
    }
    rows.push(...JSON.parse(readFileSync(file, "utf8")).filter((r) => !r.surfaceDone));
  }
  return { rows, missing };
}

export const writeRows = (file, rows) => writeFileSync(file, JSON.stringify(rows, null, 1));
