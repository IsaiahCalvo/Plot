// Scores Plot area by area, on a built site: does it work, is it quick, does it look right.
//   npm run site:build && node scripts/eval/run.mjs [area ...]     SITE=<folder>  ONLY=<words in a line's name>  OUT=<file.json>  CHROME=<path>
import { writeFileSync } from "node:fs";
import { actions } from "./actions.mjs";
import { big } from "./big.mjs";
import { bench } from "./kit.mjs";
import { keys, windows } from "./keys.mjs";
import { keyboards } from "./keyboards.mjs";
import { layouts } from "./layouts.mjs";
import { look } from "./look.mjs";
import { narrow } from "./narrow.mjs";
import { marks } from "./marks.mjs";
import { motion } from "./motion.mjs";
import { much } from "./much.mjs";
import { odd } from "./odd.mjs";
import { online } from "./online.mjs";
import { plan } from "./plan.mjs";
import { shaping } from "./shaping.mjs";
import { slow } from "./slow.mjs";
import { snap } from "./snap.mjs";
import { speed } from "./speed.mjs";
import { states } from "./states.mjs";
import { steady } from "./steady.mjs";
import { low } from "./low.mjs";
import { clash } from "./clash.mjs";
import { fingers } from "./fingers.mjs";
import { drags } from "./drags.mjs";
import { presses } from "./presses.mjs";
import { wander } from "./wander.mjs";
import { aids } from "./aids.mjs";
import { drawing, filesIn, filesOut } from "./works.mjs";

const AREAS = { "files-in": filesIn, "files-out": filesOut, drawing, shapes: shaping, plan, layouts, keys, keyboards, windows, actions, odd, online, much, look, states, narrow, low, steady, aids, clash, fingers, drags, presses, wander, snap, motion, slow, big, marks, speed };
const wanted = process.argv.slice(2);
const b = await bench(process.env.SITE ?? "dist-site");
const rows = [];
const only = new RegExp(process.env.ONLY ?? "", "i");
const check = async (area, name, run) => {
  if (!only.test(name)) return;
  const started = Date.now();
  let got;
  try { got = await run(); } catch (error) { got = { score: 0, note: `broke: ${error.message.split("\n")[0]}` }; }
  const { score, note = "" } = typeof got === "object" ? got : { score: Number(got) };
  rows.push({ area, name, score: Math.round(score * 1000) / 10, note, ms: Date.now() - started });
};
const area = async (name) => {
  if (wanted.length && !wanted.includes(name)) return;
  try { await AREAS[name](b, check); } catch (error) { rows.push({ area: name, name: "The area ran to its end", score: 0, note: error.message.split("\n")[0], ms: 0 }); }
};
// What is timed runs after the rest, and speed quite alone: other windows at work would slow it down.
const TIMED = ["steady", "motion", "plan", "slow", "big", "marks"];
await Promise.all(Object.keys(AREAS).filter((name) => name !== "speed" && !TIMED.includes(name)).map(area));
for (const name of TIMED) await area(name);
await area("speed");
await b.shut();
for (const area of new Set(rows.map((row) => row.area))) {
  const mine = rows.filter((row) => row.area === area);
  console.log(`\n${area}: ${(mine.reduce((sum, row) => sum + row.score, 0) / mine.length).toFixed(1)}`);
  for (const row of mine.sort((x, y) => x.score - y.score)) console.log(`  ${String(row.score).padStart(5)}  ${row.name}${row.note ? `  (${row.note})` : ""}`);
}
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(rows, null, 1));
