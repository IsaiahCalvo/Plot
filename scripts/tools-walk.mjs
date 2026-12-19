// The tools walk: paint per tool, Tool sets and the cable max run, on the demo
// office (round7-job.ts), at 1440 wide and on a 390 phone. Point it at a dev
// server whose PLOT_JOBS_ROOT is a fresh temp folder (never a real jobs folder):
//   node scripts/tools-walk.mjs http://127.0.0.1:5947 docs/ui/build-v4/tools-1
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { resetPathwaysJob } from "./lib/pathways-kit.mjs";
import { checkPaint, checkPolar } from "./lib/tools-checks.mjs";
import { checkToolSets, checkToolSetsPhone } from "./lib/tools-checks-sets.mjs";
import { checkMaxRun } from "./lib/tools-checks-run.mjs";
import { checkCurves } from "./lib/tools-checks-curves.mjs";

const [baseUrl, outDir, only = "all"] = process.argv.slice(2);
if (!baseUrl || !outDir) {
  throw new Error("Usage: node scripts/tools-walk.mjs <base url> <out dir> [paint|sets|run|polar|curves|all]");
}

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];
const want = (name) => only === "all" || only === name;

async function pass(label, view, run) {
  const ctx = walkContext({ baseUrl, outDir, label });
  const { width, height, ...rest } = view;
  const context = await browser.newContext({ viewport: { width, height }, ...rest });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  const file = await resetPathwaysJob(baseUrl);
  // Each pass starts from blank tool settings: Plot's default paint, one empty set.
  await fetch(`${baseUrl}/api/tool-settings`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings: null }) });
  await openJob(page, baseUrl);
  try {
    await run(ctx, page, file);
  } catch (error) {
    ctx.report("threw", false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}

const desk = { width: 1440, height: 900 };
if (want("paint")) await pass("paint-1440", desk, checkPaint);
if (want("sets")) await pass("sets-1440", desk, checkToolSets);
if (want("sets")) await pass("sets-390", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, checkToolSetsPhone);
if (want("run")) await pass("run-1440", desk, checkMaxRun);
if (want("polar")) await pass("polar-1440", desk, checkPolar);
if (want("curves")) await pass("curves-1440", desk, checkCurves);

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
