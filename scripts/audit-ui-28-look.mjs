// UI audit 28: a note's number beside a page chip on a phone, then the File
// menu and the Issue dialog (its warnings, the revision record, Advanced and a
// bad page range). Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway
// folder holding the Sample School (scripts/audit-ui-19-job.ts):
//   node scripts/audit-ui-28-look.mjs http://127.0.0.1:5928 docs/ui/audit-ui/round-28 [width height]
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-28-look.mjs <base url> <out dir> [width height]");
const width = Number(w);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const phone = width < 600;
const context = await browser.newContext({ viewport: { width, height: Number(h) }, hasTouch: phone, isMobile: phone, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await gotoApp(page, baseUrl);
await page.evaluate(() => sessionStorage.clear());
await reloadApp(page);
await page.click("[data-open-path]");
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(600);
const facts = { width, errors };
const shot = (name) => page.screenshot({ path: `${outDir}/${name}-${width}.png` });
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

async function toSheet(code) {
  const tab = page.locator("button, [role=tab]", { hasText: new RegExp(`^${code}$`) }).first();
  if (await tab.isVisible().catch(() => false)) {
    await tab.click();
    await page.waitForTimeout(500);
  }
}

if (phone) {
  await page.locator('[data-phone-stop="layers"]').first().click();
  await page.waitForTimeout(400);
  const tab = page.locator('[data-phone-pane="notes"]').first();
  if (await tab.isVisible().catch(() => false)) {
    await tab.click();
    await page.waitForTimeout(400);
    // The number's middle against the first drawn line's middle, per row.
    facts.noteRows = await page.evaluate(() =>
      [...document.querySelectorAll(".nl-row")].map((row) => {
        const num = row.querySelector(".nl-num").getBoundingClientRect();
        const field = row.querySelector(".nl-field");
        const drawn = field?.classList.contains("has-chips") ? field.querySelector(".nl-mirror") : row.querySelector(".nl-text");
        const pad = parseFloat(getComputedStyle(drawn).paddingTop);
        const lh = parseFloat(getComputedStyle(drawn).lineHeight);
        const lineMid = drawn.getBoundingClientRect().top + pad + lh / 2;
        const cs = getComputedStyle(drawn);
        return { num: [num.top, num.height], drawnTop: drawn.getBoundingClientRect().top, pad, lh, font: cs.fontSize, chips: Boolean(field?.classList.contains("has-chips")), off: Math.round((num.top + num.height / 2 - lineMid) * 10) / 10 };
      }),
    );
    await shot("a1-phone-notes");
  }
  await page.locator('[data-phone-stop="layers"]').first().click().catch(() => {});
  await page.waitForTimeout(300);
  await page.locator('.phone-bottom [data-phone-stop="file"]').first().click();
  await page.waitForTimeout(400);
  await shot("b1-phone-file");
} else {
  await page.locator('[data-toggle-chrome="file"]').first().click();
  await page.waitForTimeout(300);
  await shot("b1-file-menu");
}

console.log(JSON.stringify(facts.noteRows ?? []));
await page.locator(phone ? '[data-phone-drawer="file"] [data-forward="#print-set"]' : "#print-set").first().click();
await page.waitForTimeout(500);
facts.dialog = await page.locator("[data-print-dialog]").count();
await shot("b2-issue");
facts.groups = await page.locator("[data-print-dialog] .p-group").allTextContents();
facts.text = (await page.locator("[data-print-dialog] .dialog").innerText()).slice(0, 4000);
const box = page.locator("[data-print-dialog] .dialog");
facts.box = await box.boundingBox();
facts.boxScroll = await box.evaluate((d) => ({ sh: d.scrollHeight, ch: d.clientHeight }));
// Scroll to the foot.
await box.evaluate((d) => d.scrollTo(0, d.scrollHeight));
await page.locator("[data-print-dialog] .print-advanced summary").click();
await page.waitForTimeout(200);
await box.evaluate((d) => d.scrollTo(0, d.scrollHeight));
await shot("b3-issue-foot");
await page.locator('label:has([data-print-kind="range"])').click();
await page.waitForTimeout(100);
await page.locator("[data-print-from]").fill("9");
await page.locator("[data-print-to]").fill("2");
await page.waitForTimeout(100);
facts.rangePreview = await page.locator("[data-print-preview]").textContent().catch(() => null);
await page.locator("[data-print-confirm]").click();
await page.waitForTimeout(400);
facts.rangeError = await page.locator("[data-print-error]").textContent().catch(() => null);
await box.evaluate((d) => d.scrollTo(0, d.scrollHeight));
await shot("b4-issue-bad-range");
facts.sideways = await sideways();
console.log(JSON.stringify(facts, null, 1));
await browser.close();
