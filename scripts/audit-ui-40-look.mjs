// UI audit 40: Print this draft while Plot prints, and the Typicals panel's
// Cable Types table (edit a code, a blank code, a taken code, a bad longest
// run, Add Cable Type, Delete), at 1366 x 768, 1024 x 768 and 390 x 844.
// Point it at a dev server whose PLOT_JOBS_ROOT holds the School and Messy
// jobs (scripts/audit-ui-38-job.ts):
//   node scripts/audit-ui-40-look.mjs http://127.0.0.1:5940 <out dir> [width height [prefix [part]]]
// part is "draft", "cables" or "all" (the default).
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768", prefix = "", part = "all"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-40-look.mjs <base url> <out dir> [width height [prefix [part]]]");
const width = Number(w);
const phone = width < 600;
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width, height: Number(h) }, hasTouch: phone, isMobile: phone, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: `${outDir}/${prefix}${name}-${width}.png` });
const facts = { width, errors };
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const toast = () => page.evaluate(() => [...document.querySelectorAll(".toast, .ty-error, [role=alert]")].map((e) => e.textContent?.trim()).filter(Boolean));

await gotoApp(page, baseUrl);
await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
await reloadApp(page);
await wait(800);
const job = process.env.A40_JOB ?? (part === "draft" ? "Messy" : "School");
await page.click(`[data-open-path*='${job}/${job}.plt']`);
await page.waitForSelector("[data-desk='sheet']");
await wait(1000);
const openSheet = async (id) => {
  await page.evaluate((sheet) => document.querySelector(`[data-sheet-tab="${sheet}"]`)?.click(), id);
  await wait(900);
};

if (part === "all" || part === "draft") {
  await openSheet("B2");
  if (phone) {
    // The page card sits on the Layers stop's Sheet tab.
    await page.locator('.phone-bottom [data-phone-stop="layers"]').first().click().catch(() => {});
    await wait(500);
    await page.locator('[data-phone-pane="props"]:visible').first().click().catch(() => {});
    await wait(600);
  }
  // Slow the job folder's copy so the press is still printing when we look.
  await page.route("**/api/plots/issue", async (route) => { await new Promise((r) => setTimeout(r, 5000)); await route.continue(); });
  const button = page.locator("[data-pc-print-draft]:visible").first();
  facts.draftBefore = await button.isDisabled().catch(() => null);
  await button.click();
  await wait(1500);
  facts.draftWhile = await button.isDisabled().catch(() => null);
  facts.issueWhile = await page.locator("#print-set").first().isDisabled().catch(() => null);
  await shot("a-draft-while");
  if (!phone) {
    await page.locator('[data-sheet-tab="B2"]').first().click({ button: "right" });
    await wait(500);
    facts.menuWhile = await page.locator('[data-sheet-item="print-draft"]').first().isDisabled().catch(() => null);
    await shot("a-menu-while");
    await page.keyboard.press("Escape");
  }
  await wait(7000);
  facts.draftAfter = await button.isDisabled().catch(() => null);
  facts.statusAfter = await toast();
  await shot("a-draft-done");
  facts.draftSideways = await sideways();
}

if (!phone && (part === "all" || part === "cables")) {
  // The Typicals panel is not on the phone, so the Cable Types table is looked at on desktop only.
  await page.click('[data-left-panel="typicals"]');
  await wait(700);
  const fold = page.locator('[data-ty-fold="cables"] > summary').first();
  await fold.scrollIntoViewIfNeeded();
  await fold.click();
  await wait(500);
  const rows = page.locator(".ty-cable-row");
  facts.cableRows = await rows.count();
  await rows.first().scrollIntoViewIfNeeded();
  await shot("b-cables");
  const field = (n, key) => rows.nth(n).locator(`[data-ty-cable-field="${key}"]`);
  const second = await field(1, "code").inputValue();
  const tryValue = async (n, key, value, name) => {
    await field(n, key).fill(value);
    await field(n, key).press("Enter");
    await wait(600);
    facts[name] = { said: await toast(), value: await field(n, key).inputValue().catch(() => null) };
    await shot(`b-${name}`);
    await page.keyboard.press("Escape");
    await wait(300);
    facts[name].afterEsc = await field(n, key).inputValue().catch(() => null);
    facts[name].errorAfterEsc = await page.locator("[data-ty-error]").count();
  };
  await tryValue(0, "code", "", "blank-code");
  await tryValue(0, "code", second, "taken-code");
  await tryValue(0, "maxRunFt", "abc", "bad-run");
  await page.locator("[data-ty-cable-add]").first().click();
  await wait(700);
  facts.added = { count: await rows.count(), said: await toast(), focus: await page.evaluate(() => document.activeElement?.getAttribute("data-ty-key")) };
  await shot("b-added");
  await rows.first().locator("[data-ty-cable-delete]").click();
  await wait(700);
  facts.deleteUsed = await toast();
  await shot("b-delete-used");
  facts.cablesSideways = await sideways();
}

facts.sideways = await sideways();
console.log(JSON.stringify(facts, null, 1));
await browser.close();
