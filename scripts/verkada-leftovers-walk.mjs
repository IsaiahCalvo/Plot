// The Verkada leftovers walk (docs/ui/build-v4/VERKADA-AE.md): add A9, open
// its intercom's terminals, move it to the surface box and back, then open
// Issue and read the spec's device facts. Own dev server, throwaway jobs root:
//   node scripts/verkada-leftovers-walk.mjs <out dir>
import { execFileSync } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright";
import { startWalkServer } from "./lib/walk-env.mjs";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { addAndEdit } from "./lib/terminal-walk-kit.mjs";

const [outDir] = process.argv.slice(2);
if (!outDir) throw new Error("Usage: node scripts/verkada-leftovers-walk.mjs <out dir>");
const server = await startWalkServer();
execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", path.join(import.meta.dirname, "plan-symbols-job.ts"), server.jobsRoot], { stdio: "ignore" });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const ctx = walkContext({ baseUrl: server.baseUrl, outDir, label: "desk-1440" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
const hint = () => page.evaluate(() => document.querySelector("[data-te-wall-mount]")?.closest(".te-homes")?.querySelector(".ty-hint")?.textContent ?? "");

try {
  await openJob(page, server.baseUrl);
  await addAndEdit(page, "lib-door-a9", "IC");
  let words = await hint();
  ctx.report("semi-flush-default", /semi-flush in a double-gang back box, 1\.46 in deep, 0\.91 in out from the wall/i.test(words), { words });
  await ctx.shot(page, "intercom-semi-flush");
  await page.selectOption("[data-te-wall-mount]", "surface");
  await page.waitForTimeout(500);
  words = await hint();
  ctx.report("surface-box", /on its surface box, 1\.86 in out from the wall/i.test(words), { words });
  await ctx.shot(page, "intercom-surface");
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(500);
  words = await hint();
  ctx.report("undo-back-to-semi-flush", /semi-flush/i.test(words), { words });
  await page.click("[data-terminal-editor] [data-te-key='done']");
  await page.waitForTimeout(400);
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-spec-list]", { timeout: 10000 });
  const facts = await page.evaluate(() => [...document.querySelectorAll("[data-print-spec-list] li")].map((li) => li.textContent?.trim()));
  ctx.report("issue-lists-spec-facts", facts.length > 0 && facts.every((line) => /^No [a-z ]+: .+\.$/.test(line ?? "")), { facts: facts.slice(0, 3), count: facts.length });
  await page.click("[data-print-spec-list] > summary");
  await page.locator("[data-print-spec-list]").scrollIntoViewIfNeeded();
  await ctx.shot(page, "issue-spec-facts");
} catch (error) {
  ctx.report("threw", false, { threw: String(error?.message ?? error).split("\n")[0] });
  await ctx.shot(page, "threw").catch(() => {});
}
await browser.close();
await server.stop();
const failed = ctx.results.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: ctx.results.length, failed: failed.length }));
process.exit(failed.length ? 1 : 0);
