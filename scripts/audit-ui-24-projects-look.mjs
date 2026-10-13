// UI audit 24's fresh pass: the area least recently audited (round 14's): the
// Projects page, New Project, Open, an empty job and the shortcuts panel, at
// 1366 x 768 and 390 x 844. Measures words and controls against Rayon's
// 12 px words and 28 px controls, checks for sideways scroll, takes pictures.
// Point it at a dev server whose jobs root is a throwaway folder:
//   node scripts/audit-ui-24-projects-look.mjs http://127.0.0.1:5974 docs/ui/audit-ui/round-24
import { chromium } from "playwright";
import { gotoApp } from "./lib/app-boot.mjs";
import { measure, summary } from "./lib/audit-ui-23-kit.mjs";

const [baseUrl, outDir, only] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-24-projects-look.mjs <base url> <out dir>");
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const facts = {};
const errors = [];
const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

for (const [w, h, touch, tag] of [[1366, 768, false, "1366"], [390, 844, true, "390"]]) {
  if (only && only !== tag) continue;
  const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await gotoApp(page, baseUrl);
  await page.evaluate(() => sessionStorage.clear());
  await gotoApp(page, baseUrl);
  await page.waitForTimeout(600);
  const shot = (name) => page.screenshot({ path: `${outDir}/${name}-${tag}.png` });
  facts[`projects-${tag}`] = { ...summary(`projects-${tag}`, await measure(page, "#app")), sideways: await sideways(page) };
  await shot("d10-projects");
  // New Project, with a bad name.
  const create = page.locator("[data-new-project], [data-create-project], button:has-text('New Project')").first();
  if (await create.count()) {
    await create.click();
    await page.waitForTimeout(400);
    const field = page.locator("#job-folder");
    if (await field.count()) {
      await field.fill("Oak/Ridge");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(400);
    }
    facts[`new-${tag}`] = { ...summary(`new-${tag}`, await measure(page, '[role="dialog"]')), sideways: await sideways(page) };
    await shot("d11-new-project-bad-name");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }
  // Open.
  const open = page.locator("[data-open-plots], [data-open-dialog], button:has-text('Open')").first();
  if (await open.count()) {
    await open.click();
    await page.waitForTimeout(400);
    facts[`open-${tag}`] = { ...summary(`open-${tag}`, await measure(page, '[role="dialog"]')), sideways: await sideways(page) };
    await shot("d12-open");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }
  // A new, empty job; then the shortcuts panel.
  await create.click();
  await page.waitForTimeout(400);
  await page.fill("#job-folder", `Oak Ridge ${tag}`);
  await page.click("#create");
  await page.waitForSelector("[data-desk='sheet']", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200);
  facts[`empty-${tag}`] = { sideways: await sideways(page), toast: await page.evaluate(() => document.querySelector("[role=status]")?.textContent?.trim().slice(0, 120) ?? "") };
  await shot("d13-empty-job");
  if (!touch) {
    await page.locator("[data-desk]").first().focus();
    await page.locator(".toast-close, [data-toast-close]").first().click().catch(() => {});
    await page.mouse.click(700, 600);
    await page.keyboard.press("Escape");
    await page.keyboard.press("?");
    await page.waitForSelector('[role="dialog"]', { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(300);
    facts[`shortcuts-${tag}`] = summary(`shortcuts-${tag}`, await measure(page, '[role="dialog"]'));
    await shot("d14-shortcuts");
  }
  await context.close();
}
console.log(JSON.stringify({ facts, errors }, null, 1));
await browser.close();
