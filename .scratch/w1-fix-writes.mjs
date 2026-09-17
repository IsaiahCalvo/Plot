import { readFileSync, writeFileSync } from "node:fs";
import { argv } from "node:process";

let fixed = 0;
for (const file of argv.slice(2)) {
  const text = readFileSync(file, "utf8");
  const out = text
    .split("\n")
    .map((line) => line.replace(/^ {0,6}\d+\|/, ""))
    .join("\n");
  if (out !== text) {
    writeFileSync(file, out, "utf8");
    fixed += 1;
    console.log("stripped", file);
  }
  const bad = out.match(/[\uFFFD]/g);
  if (bad) {
    console.log("REPLACEMENT CHARS in", file, bad.length);
  }
}
console.log("files changed:", fixed);
