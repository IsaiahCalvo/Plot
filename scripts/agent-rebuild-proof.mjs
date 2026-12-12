// BUILD-PLAN slice 20 proof: an agent rebuilds the Sample School from its own
// issued PDF with only `plot`, then every page is compared.
//
//   node scripts/agent-rebuild-proof.mjs [--dir <scratch>] [--keep] [--skip-setup]
//
// 1. Setup (not the agent): the Sample School is made in a throwaway jobs root
//    and issued with `plot job issue`. The agent is handed three files: the
//    issued set (set.pdf), the architect's floor plan and the site aerial, as
//    a contractor is handed an old set and the architect's backgrounds.
// 2. Rebuild (the agent): a second, empty jobs root; the playbook in
//    docs/agents/plot-for-agents.md walked with `plot` commands only, every
//    fact read off set.pdf with `plot plan text`. The original PLT is never read.
// 3. Compare: `plot page render --pdf` for each Sheet in both jobs; the words
//    (pdftotext) and the pixels (pdftoppm, gray, 60 dpi) side by side.
// The report lands in <dir>/report.json and prints a page-by-page summary; it
// exits 1 unless every page matches. test/agent-rebuild-read.test.ts is its fast half.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { REPO, logLines, plotIn } from "./agent-rebuild/plot-cli.mjs";
import { comparePage } from "./agent-rebuild/compare.mjs";
import { rebuild } from "./agent-rebuild/rebuild.mjs";

const argv = process.argv.slice(2);
const option = (name) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : undefined);
const DIR = path.resolve(option("dir") ?? path.join(REPO, ".scratch-agent-rebuild"));
const ORIGINAL_ROOT = path.join(DIR, "original-jobs");
const HANDED = path.join(DIR, "handed");
const REBUILT_ROOT = path.join(DIR, "rebuilt-jobs");
const PAGES = path.join(DIR, "pages");
const JOB = "Sample School";

async function setup() {
  rmSync(DIR, { recursive: true, force: true });
  for (const dir of [ORIGINAL_ROOT, HANDED, REBUILT_ROOT, PAGES]) mkdirSync(dir, { recursive: true });
  const plan = path.join(HANDED, "Sample School Floor 1.pdf");
  execFileSync(process.execPath, ["scripts/demo/make-school-plan.mjs", plan, "ground"], { cwd: REPO });
  copyFileSync(path.join(REPO, "scripts/demo/demo-aerial.png"), path.join(HANDED, "Site aerial.png"));
  // The Sample School as the live site seeds it (scripts/demo/make-site-jobs.ts), saved as a PLT.
  const { sampleSchool } = await import("./demo/make-site-jobs.ts");
  const { saveNewPlot } = await import("../src/document/files.ts");
  const doc = sampleSchool(readFileSync(plan), readFileSync(path.join(HANDED, "Site aerial.png")));
  mkdirSync(path.join(ORIGINAL_ROOT, JOB));
  saveNewPlot({ document: doc, path: path.join(ORIGINAL_ROOT, JOB, `${JOB}.plt`) });
  const issued = plotIn(ORIGINAL_ROOT)("job", "issue", JOB);
  copyFileSync(path.join(ORIGINAL_ROOT, issued.pdf), path.join(HANDED, "set.pdf"));
  console.log(`Issued the Sample School: ${issued.pages} pages, ${issued.paper}.`);
}

function compareAll() {
  const plotA = plotIn(ORIGINAL_ROOT);
  const plotB = plotIn(REBUILT_ROOT);
  const sheets = plotA("page", "list", JOB).pages.filter((page) => page.printed).map((page) => page.sheet);
  const rebuilt = plotB("page", "list", JOB).pages.filter((page) => page.printed).map((page) => page.sheet);
  const results = sheets.map((sheet) => comparePage({ plotA, plotB, jobA: JOB, jobB: JOB, sheet, dir: PAGES }));
  const extra = rebuilt.filter((sheet) => !sheets.includes(sheet));
  return { sheets: sheets.length, rebuiltSheets: rebuilt.length, extra, results };
}

if (!argv.includes("--skip-setup")) await setup();
else rmSync(REBUILT_ROOT, { recursive: true, force: true }), mkdirSync(REBUILT_ROOT, { recursive: true });
const steps = await rebuild({ plot: plotIn(REBUILT_ROOT), job: JOB, handed: HANDED, scratch: path.join(DIR, "agent") });
const compared = compareAll();
const matched = compared.results.filter((r) => r.match).map((r) => r.sheet);
const report = { matched, differ: compared.results.filter((r) => !r.match), extra: compared.extra, steps, commands: logLines() };
writeFileSync(path.join(DIR, "report.json"), JSON.stringify(report, null, 2));
console.log(`\nPages: ${matched.length} of ${compared.sheets} match.`);
for (const r of compared.results) {
  const how = r.why ?? `${r.wordsSame ? "same words" : `${r.words.lines} lines of words differ`}, ${r.pixelShare === 0 ? "same pixels" : `${r.pixelShare}% of pixels differ${r.pixelBoxIn ? ` (in ${r.pixelBoxIn.w} x ${r.pixelBoxIn.h} in at ${r.pixelBoxIn.x}, ${r.pixelBoxIn.y})` : ""}`}`;
  console.log(`  ${r.match ? "match " : "DIFFER"} ${r.sheet}: ${how}`);
}
if (compared.extra.length) console.log(`Extra pages in the rebuild: ${compared.extra.join(" ")}`);
console.log(`plot commands run: ${report.commands.length}.${argv.includes("--keep") ? ` Report and both jobs: ${path.relative(REPO, DIR)}` : " Both jobs deleted (--keep keeps them)."}`);
if (!argv.includes("--keep") && existsSync(DIR)) rmSync(DIR, { recursive: true, force: true });
// A gate: any page that differs, or an extra page, fails the run (npm run test:rebuild).
if (matched.length !== compared.sheets || compared.rebuiltSheets !== compared.sheets) process.exitCode = 1;
