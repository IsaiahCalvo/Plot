// The Tools 2 walk: gateway circles, wireless lock reach, radio beams with Aim
// at, clouds on any closed shape, and the callout's bend, on the demo office
// (round7-job.ts) at 1440 wide, plus a 390 phone glance. Point it at a dev
// server whose PLOT_JOBS_ROOT is a fresh temp folder (never a real jobs folder):
//   node scripts/tools2-walk.mjs http://127.0.0.1:5961 docs/ui/build-v4/tools-2 [gateway|radio|cloud|phone|all]
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { resetPathwaysJob } from "./lib/pathways-kit.mjs";
import { checkGateway, checkNoScale } from "./lib/tools2-checks-gateway.mjs";
import { checkRadios, checkPhone } from "./lib/tools2-checks-radio.mjs";

const [baseUrl, outDir, only = "all"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/tools2-walk.mjs <base url> <out dir> [gateway|radio|cloud|phone|all]");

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
  // Each pass starts from blank tool settings: Plot's default paint and snaps.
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
if (want("gateway")) await pass("gateway-1440", desk, async (ctx, page, file) => {
  await checkGateway(ctx, page, file);
  await checkNoScale(ctx, page, file);
});
if (want("radio")) await pass("radio-1440", desk, checkRadios);
if (want("cloud")) {
  const { checkCloud, checkCallout } = await import("./lib/tools2-checks-cloud.mjs");
  await pass("cloud-1440", desk, checkCloud);
  await pass("callout-1440", desk, checkCallout);
}
if (want("phone")) await pass("phone-390", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, checkPhone);

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
