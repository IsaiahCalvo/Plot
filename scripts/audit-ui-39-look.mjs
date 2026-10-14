// UI audit 39: the phone File drawer behind the dialogs it opens, and the
// single-page print paths (Issue's Page range for one page, Print this draft
// on a draft's page card and in the Sheet menu), at 1366 x 768, 1024 x 768
// and 390 x 844. Point it at a dev server whose PLOT_JOBS_ROOT holds the
// School and Messy jobs (scripts/audit-ui-38-job.ts):
//   node scripts/audit-ui-39-look.mjs http://127.0.0.1:5939 <out dir> [width height [prefix [part]]]
// part is "drawer", "range", "draft" or "all" (the default).
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768", prefix = "", part = "all"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-39-look.mjs <base url> <out dir> [width height [prefix [part]]]");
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
const box = (sel) => page.evaluate((s) => {
  const el = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
}, sel);
const drawer = () => page.evaluate(() => {
  const d = document.querySelector('[data-phone-drawer="file"]');
  const r = d?.getBoundingClientRect();
  return { open: document.querySelector("[data-phone-open]")?.getAttribute("data-phone-open") ?? null, x: r ? Math.round(r.x) : null, w: r ? Math.round(r.width) : null, visible: d ? getComputedStyle(d).visibility : null };
});

await gotoApp(page, baseUrl);
await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
await reloadApp(page);
await wait(800);
const job = process.env.A39_JOB ?? "Messy";
await page.click(`[data-open-path*='${job}/${job}.plt']`);
await page.waitForSelector("[data-desk='sheet']");
await wait(1000);
const openFile = async () => {
  await page.locator('.phone-bottom [data-phone-stop="file"]').first().click();
  await wait(500);
};
const closeDialog = async () => {
  await page.keyboard.press("Escape");
  await wait(500);
};

if (phone && (part === "all" || part === "drawer")) {
  // Every row of the File drawer that opens a dialog.
  const rows = [
    ["issue", '[data-forward="#print-set"]', "[data-print-dialog] .dialog"],
    ["about", '[data-forward="[data-open-about]"]', ".dialog"],
    ["open", '[data-forward="[data-open-another]"]', ".dialog"],
    ["new", '[data-forward="[data-empty-create]"]', ".dialog"],
  ];
  facts.drawer = {};
  for (const [name, row, dialog] of rows) {
    await openFile();
    await page.locator(`[data-phone-drawer="file"] ${row}`).first().click();
    await wait(900);
    facts.drawer[name] = { drawer: await drawer(), dialog: await box(dialog) };
    await shot(`a-drawer-${name}`);
    // One Escape: with the drawer left open behind, it closes the drawer and the dialog stays.
    await closeDialog();
    facts.drawer[name].afterEsc = { drawer: await drawer(), dialog: await box(dialog) };
    if (facts.drawer[name].afterEsc.dialog) await closeDialog();
  }
  await openFile();
  await page.locator('[data-phone-drawer="file"] [data-forward="#save-plot"]').first().click();
  await wait(900);
  facts.drawer.save = await drawer();
  await page.keyboard.press("Escape").catch(() => {});
  await wait(400);
}

if (part === "all" || part === "range") {
  if (phone) await openFile();
  await page.locator(phone ? '[data-phone-drawer="file"] [data-forward="#print-set"]' : "#print-set").first().click();
  await wait(900);
  await page.locator('[data-print-kind="range"]').check({ force: true });
  await wait(400);
  const from = page.locator("[data-print-from]");
  const to = page.locator("[data-print-to]");
  facts.rangeDefault = { from: await from.inputValue(), to: await to.inputValue(), preview: await page.locator("[data-print-preview]").innerText().catch(() => null) };
  await shot("b-range-default");
  await from.fill("3");
  await to.fill("3");
  await to.press("Tab");
  await wait(500);
  const dialog = page.locator("[data-print-dialog] .dialog");
  facts.rangeOne = { preview: await page.locator("[data-print-preview]").innerText().catch(() => null), text: (await dialog.innerText()).slice(0, 3000) };
  await shot("b-range-one");
  await from.fill("");
  await to.press("Tab");
  await wait(400);
  facts.rangeEmpty = { preview: await page.locator("[data-print-preview], [data-print-error]").first().innerText().catch(() => null) };
  await shot("b-range-empty");
  await from.fill("40");
  await to.fill("40");
  await to.press("Tab");
  await wait(400);
  facts.rangePast = { preview: await page.locator("[data-print-preview], [data-print-error]").first().innerText().catch(() => null) };
  await shot("b-range-past");
  const lockWords = () => page.evaluate(() => { const r = document.querySelector(".print-lock-out"); return r ? (r.hidden ? "hidden" : r.querySelector("label")?.textContent.trim()) : null; });
  await from.fill("5");
  await to.fill("2");
  await to.press("Tab");
  await wait(400);
  facts.rangeReversed = { preview: await page.locator("[data-print-preview], [data-print-error]").first().innerText().catch(() => null), lock: await lockWords() };
  await from.fill("2");
  await to.fill("4");
  await wait(300);
  facts.rangeTyped = { preview: await page.locator("[data-print-preview]").first().innerText().catch(() => null), lock: await lockWords() };
  await page.locator('[data-print-kind="all"]').check({ force: true });
  await wait(400);
  facts.wholeAgain = { preview: await page.locator("[data-print-preview]").first().innerText().catch(() => null), lock: await lockWords() };
  facts.rangeSideways = await sideways();
  await closeDialog();
}

if (part === "all" || part === "draft") {
  // Messy's B02 is a draft: its page card offers Print this draft.
  await page.evaluate(() => document.querySelector('[data-sheet-tab="B2"]')?.click());
  await wait(1000);
  if (phone) {
    // The page card sits on the Layers stop's Sheet tab.
    await page.locator('.phone-bottom [data-phone-stop="layers"]').first().click().catch(() => {});
    await wait(500);
    await page.locator('[data-phone-pane="props"]:visible').first().click().catch(() => {});
    await wait(600);
  }
  const btn = page.locator("[data-pc-print-draft]:visible").first();
  facts.draftCard = { button: await box("[data-pc-print-draft]"), note: await page.locator("[data-pc-draft]:visible").first().innerText().catch(() => null) };
  await shot("c-draft-card");
  if (await btn.count()) {
    const download = page.waitForEvent("download", { timeout: 60000 }).catch(() => null);
    await btn.click();
    await wait(400);
    await shot("c-draft-busy");
    const file = await download;
    facts.draftFile = file ? file.suggestedFilename() : null;
    await wait(1500);
    facts.draftStatus = await page.locator(".status-line, [data-status], .toast").allInnerTexts().catch(() => []);
    await shot("c-draft-done");
  } else facts.missed = [...(facts.missed ?? []), "print draft button"];
  if (!phone) {
    const tab = page.locator('[data-sheet-tab="B2"]').first();
    await tab.click({ button: "right" });
    await wait(500);
    facts.menu = await page.locator("[data-sheet-menu]").innerText().catch(() => null);
    await shot("c-draft-menu");
    await page.keyboard.press("Escape");
  }
  facts.draftSideways = await sideways();
}

facts.sideways = await sideways();
console.log(JSON.stringify(facts, null, 1));
await browser.close();
