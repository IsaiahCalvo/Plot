// npm run site:build: the live test site in dist-site/, ready to publish as a
// multi-file static page. index.html plus assets/ and seed/, all relative.
//  1. draw the made-up school plans (make-school-plan.mjs) into a temp folder
//  2. vite build with vite.site.config.ts (site.html -> dist-site/)
//  3. write the sample jobs to dist-site/seed/ (make-site-jobs.ts)
//  4. rename site.html to index.html, escape raw control bytes, list every file
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = path.join(ROOT, "dist-site");
// The test site publishes as one artifact: each file may be up to 16 MB and one publish up to 64 MB. The whole
// site reached 15 MB on 2026-11-13 (the art bundle alone is 6.6 MB), so the guard sits at 20 MB, with each file
// still held under 15 MB below.
const LIMIT_MB = 20;
const FILE_LIMIT_MB = 15;
const run = (file, ...args) => execFileSync(process.execPath, [file, ...args], { cwd: ROOT, stdio: "inherit" });

const tmp = mkdtempSync(path.join(tmpdir(), "plot-site-"));
try {
  const floor1 = path.join(tmp, "school-floor-1.pdf");
  const floor2 = path.join(tmp, "school-floor-2.pdf");
  run("scripts/demo/make-school-plan.mjs", floor1, "ground");
  run("scripts/demo/make-school-plan.mjs", floor2, "upper");
  run("node_modules/vite/bin/vite.js", "build", "-c", "vite.site.config.ts", "--logLevel", "warn");
  run("scripts/demo/make-site-jobs.ts", path.join(OUT, "seed"), floor1, floor2);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
renameSync(path.join(OUT, "site.html"), path.join(OUT, "index.html"));
run("scripts/demo/escape-control.mjs", path.join(OUT, "assets"));

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else files.push([path.relative(OUT, full).split(path.sep).join("/"), statSync(full).size]);
  }
};
walk(OUT);
const bad = files.filter(([name]) => name.endsWith(".mjs"));
if (bad.length) throw new Error(`dist-site still has .mjs files: ${bad.map(([name]) => name).join(", ")}`);
const total = files.reduce((sum, [, size]) => sum + size, 0);
for (const [name, size] of files) console.log(`${(size / 1024).toFixed(1).padStart(9)} KB  ${name}`);
console.log(`${files.length} files, ${(total / 1024 / 1024).toFixed(2)} MB in ${OUT}`);
if (total > LIMIT_MB * 1024 * 1024) throw new Error(`dist-site is over ${LIMIT_MB} MB`);
const big = files.filter(([, size]) => size > FILE_LIMIT_MB * 1024 * 1024);
if (big.length) throw new Error(`dist-site files over ${FILE_LIMIT_MB} MB: ${big.map(([name]) => name).join(", ")}`);
