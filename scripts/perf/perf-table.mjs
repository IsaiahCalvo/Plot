// node scripts/perf/perf-table.mjs before.json after.json > table.md
// A before/after table from two scale-walk.mjs results.
import { readFileSync } from "node:fs";

const [beforePath, afterPath] = process.argv.slice(2);
const before = JSON.parse(readFileSync(beforePath, "utf8"));
const after = JSON.parse(readFileSync(afterPath, "utf8"));

const rows = [
  ["Drag 490 picked Devices, 30 moves", "dragAll", "handlerP50", "main-thread work a frame, p50 (ms)"],
  ["", "dragAll", "handlerP95", "main-thread work a frame, p95 (ms)"],
  ["", "dragAll", "over33", "frames over 33 ms"],
  ["", "dragAll", "longMax", "longest task (ms)"],
  ["Release the drag (writes the move)", "dragRelease", null, "pointer up to painted (ms)"],
  ["Ctrl+wheel, 20 notches, 500 Devices", "bigZoom", "handlerP50", "work a notch, p50 (ms)"],
  ["", "bigZoom", "handlerP95", "work a notch, p95 (ms)"],
  ["", "bigZoom", "over33", "frames over 33 ms"],
  ["Phone pinch, 500 Devices", "phonePinch", "handlerP50", "work a pinch step, p50 (ms)"],
  ["", "phonePinch", "handlerP95", "work a pinch step, p95 (ms)"],
  ["", "phonePinch", "longTasks", "long tasks"],
  ["Ctrl+wheel, 40 notches, Demo PDF plan", "demoPdfZoom", "over33", "frames over 33 ms"],
  ["", "demoPdfZoom", "handlerP50", "work a notch, p50 (ms)"],
  ["Ctrl+A, 490 Devices", "selectAll", null, "key to painted (ms)"],
  ["Ctrl+Z of the 490-Device move", "undo", null, "key to painted (ms)"],
  ["Ctrl+Shift+Z", "redo", null, "key to painted (ms)"],
  ["Open Big Hospital", "openBig", null, "load to desk (ms)"],
];

const cell = (data, key, field) => {
  const value = field ? data[key]?.[field] : data[key];
  return typeof value === "number" ? String(Math.round(value * 10) / 10) : "—";
};

console.log("| Case | Measure | Before | After |");
console.log("|---|---|---:|---:|");
for (const [label, key, field, measure] of rows) {
  console.log(`| ${label} | ${measure} | ${cell(before, key, field)} | ${cell(after, key, field)} |`);
}
