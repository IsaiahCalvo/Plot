// npm run site:build: the hosted Plot app in dist-site/, ready to publish as a
// multi-file static page. index.html plus assets/ and seed/, all relative.
//  1. draw the made-up school plans (make-school-plan.mjs) into a temp folder
//  2. vite build with vite.site.config.ts (site.html -> dist-site/)
//  3. write the sample jobs to dist-site/seed/ (make-site-jobs.ts)
//  4. rename site.html to index.html, escape raw control bytes
//  5. write later-files.json, what a page fetches quietly once it has settled
//  6. write desktop-sw.js, which lists the finished files, then list every file
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeWorker } from "../../desktop/make-worker.mjs";
import { writeLaterFiles } from "./later-files.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = path.join(ROOT, "dist-site");
// The artifact host takes up to 16 MB a file and 64 MB a publish; keep a margin under each.
const LIMIT_MB = 60;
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
writeLaterFiles(OUT);
// Last: it names the build after every file's contents.
makeWorker(OUT);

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
if (big.length) throw new Error(`over ${FILE_LIMIT_MB} MB: ${big.map(([name]) => name).join(", ")}`);
