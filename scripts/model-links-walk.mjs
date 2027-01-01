// The model-links walk: open an old job, read the Links pane, follow Show,
// land cables by hand, try to break it, reload, Issue, then the phone width.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder:
//   node scripts/model-links-walk.mjs http://127.0.0.1:5199 docs/ui/build-v4/model-linking/walk
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { walkContext } from "./lib/oss-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/model-links-walk.mjs <base url> <out dir>");

const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
const reset = () => execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", path.join(import.meta.dirname, "model-links-job.ts"), jobsRoot], { stdio: "ignore" });
const planFile = path.join(jobsRoot, "Links Walk", "Links Walk.plt");
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

async function open(page) {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.click('[data-open-path="Links Walk/Links Walk.plt"]');
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(500);
}

async function linksPane(page) {
  if (!(await page.locator('[data-left-panel="links"][aria-pressed="true"]').count())) await page.locator('[data-left-panel="links"]').first().evaluate((el) => el.click());
  await page.waitForTimeout(300);
}

const findings = (page) => page.$$eval("[data-link-finding] .lk-body > span", (els) => els.map((el) => el.textContent ?? ""));
const row = (page, words) => page.locator("[data-link-finding]").filter({ hasText: words }).first();

async function pass(label, view, run) {
  reset();
  const ctx = walkContext({ baseUrl, outDir, label });
  const { width, height, ...rest } = view;
  const context = await browser.newContext({ viewport: { width, height }, ...rest });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  await open(page);
  try {
    await run(ctx, page);
  } catch (error) {
    ctx.report("threw", false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page) => {
  await linksPane(page);
  await ctx.shot(page, "1-old-job-opens");
  let list = await findings(page);
  ctx.report("copied-row-caught", list.some((t) => t.startsWith("Port taken: C-1-08 and C-1-09 both land on SW1 patch panel port PP-8.")), { list });
  ctx.report("two-cables-two-tags", !list.some((t) => /cables share tag/.test(t)));

  // Show on the clash picks C-1-08 on its Sheet.
  await row(page, "Port taken").locator("[data-link-show]").click();
  await page.waitForTimeout(700);
  const picked = await page.$$eval(".device-mark.is-selected, .device-mark[aria-pressed='true'], [data-device-id].is-selected", (els) => els.map((el) => el.getAttribute("aria-label") ?? ""));
  ctx.report("show-picks-device", picked.some((t) => t.startsWith("C-1-08")), { picked });
  await ctx.shot(page, "2-show-port-taken");

  // Land CR-1-01's door cable on the access control panel drawn on the plan.
  await linksPane(page);
  await row(page, "CR-1-01's cable").locator("[data-link-land]").selectOption({ label: "ACP-1-01" });
  await page.waitForTimeout(400);
  list = await findings(page);
  ctx.report("door-lands-on-acp", !list.some((t) => t.includes("CR-1-01's cable")), { list });

  // Land C-1-10 on SW1: it asks for the port; Enter on an empty box does nothing.
  await row(page, "C-1-10's cable").locator("[data-link-land]").selectOption({ label: "SW1 (switch)" });
  await page.waitForTimeout(400);
  const portBox = row(page, "C-1-10").locator("[data-link-port]");
  ctx.report("asks-for-port", (await portBox.count()) === 1, { list: await findings(page) });
  await portBox.press("Enter");
  ctx.report("empty-port-ignored", (await row(page, "C-1-10").locator("[data-link-port]").count()) === 1);
  await ctx.shot(page, "3-asks-for-port");
  await portBox.fill("10");
  await portBox.press("Enter");
  await page.waitForTimeout(500);
  list = await findings(page);
  ctx.report("c-1-10-landed", !list.some((t) => t.includes("C-1-10")), { list });

  // A tech lands C-1-11 on port 8, where PP-8's cord already plugs in.
  await row(page, "C-1-11's cable").locator("[data-link-land]").selectOption({ label: "SW1 (switch)" });
  await page.waitForTimeout(300);
  await row(page, "C-1-11").locator("[data-link-port]").fill("8");
  await row(page, "C-1-11").locator("[data-link-port]").press("Enter");
  await page.waitForTimeout(400);
  list = await findings(page);
  ctx.report("cord-clash-caught", list.some((t) => t.startsWith("Port taken: C-1-11 and a patch cord both land on SW1 port 8.")), { list });
  await page.evaluate(() => {
    const note = document.createElement("div");
    note.id = "walk-note";
    note.textContent = "Deliberate mistake for this test: C-1-11 is landed on SW1 port 8, where PP-8's patch cord already plugs in.";
    note.style.cssText = "position:fixed;left:50%;top:60px;transform:translateX(-50%);z-index:99999;background:#b42318;color:#fff;padding:8px 14px;border-radius:6px;font:600 13px system-ui";
    document.body.append(note);
  });
  await ctx.shot(page, "4-deliberate-mistake-port-8");
  await page.evaluate(() => document.getElementById("walk-note")?.remove());

  // Undo takes the mistake back.
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(400);
  list = await findings(page);
  ctx.report("undo", !list.some((t) => t.includes("SW1 port 8.")), { list });

  // The landing saves: the file says C-1-10 is on SW1 port 10, and a reload reads the same.
  await page.waitForTimeout(2500);
  const saved = JSON.parse(readFileSync(planFile, "utf8"));
  const c10 = saved.devices.find((d) => d.name === "C-1-10");
  ctx.report("saved-patch-text", c10?.patch.switch === "SW1" && c10?.patch.switchPort === "10", { patch: c10?.patch, runs: (saved.cableRuns ?? []).length });
  const before = await findings(page);
  await open(page);
  await linksPane(page);
  ctx.report("reload-same", JSON.stringify(await findings(page)) === JSON.stringify(before));

  // Issue lists the problems before the set goes out.
  await page.keyboard.press("Control+p");
  await page.waitForTimeout(600);
  const issue = await page.locator("[data-print-links]").innerText().catch(() => "");
  ctx.report("issue-lists-links", /link problem/.test(issue), { issue });
  await ctx.shot(page, "5-issue");
});

await pass("phone-390", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page) => {
  // On the phone: Layers in the bottom bar, then the Links tab.
  await page.click('.phone-bottom [data-phone-stop="layers"]');
  await page.waitForTimeout(400);
  await ctx.shot(page, "0-drawer-tabs");
  await page.click('[data-phone-pane="links"]');
  await page.waitForTimeout(400);
  const visible = await page.locator("[data-links]").isVisible().catch(() => false);
  ctx.report("phone-pane", visible);
  await ctx.shot(page, "1-links");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ctx.report("phone-no-side-scroll", wide);
  // Land a door cable from the phone, then Show.
  await row(page, "CR-1-01's cable").locator("[data-link-land]").selectOption({ label: "ACP-1-01" });
  await page.waitForTimeout(400);
  ctx.report("phone-land", !(await findings(page)).some((t) => t.includes("CR-1-01's cable")));
  await ctx.shot(page, "2-landed");
});

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
