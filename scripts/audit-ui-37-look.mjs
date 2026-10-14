// UI audit 37: History's names for page, set, closet and riser steps, then the
// Stencil's Libraries tab and its search, at 1366 x 768, 1024 x 768 and 390 x 844.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder holding
// the Sample School (scripts/audit-ui-19-job.ts):
//   node scripts/audit-ui-37-look.mjs http://127.0.0.1:5937 docs/ui/audit-ui/round-37 [width height [prefix [part]]]
// part is "history", "library" or "both" (the default).
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768", prefix = "", part = "both"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-37-look.mjs <base url> <out dir> [width height [prefix [part]]]");
const width = Number(w);
const phone = width < 600;
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width, height: Number(h) }, hasTouch: phone, isMobile: phone });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: `${outDir}/${prefix}${name}-${width}.png` });
const facts = { width, errors };
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

await gotoApp(page, baseUrl);
await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
await reloadApp(page);
await wait(800);
await page.click("[data-open-path*='School/School.plt']");
await page.waitForSelector("[data-desk='sheet']");
await wait(1000);

/** Open a Sheet by its tab, even one the strip has folded away. */
const openSheet = async (id) => {
  await page.evaluate((sheet) => document.querySelector(`[data-sheet-tab="${sheet}"]`)?.click(), id);
  await wait(900);
};
/** Work a page card field the way a click would, wherever the card sits. */
const card = async (selector, value) => {
  const done = await page.evaluate(([sel, val]) => {
    const field = document.querySelector(`[data-page-card] ${sel}`);
    if (!field) return false;
    if (field instanceof HTMLButtonElement) { field.click(); return true; }
    if (field instanceof HTMLInputElement && field.type === "checkbox") field.checked = !field.checked;
    else if (field instanceof HTMLSelectElement) field.value = val ?? field.options[field.options.length - 1].value;
    field.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, [selector, value]);
  if (!done) facts.missed = [...(facts.missed ?? []), selector];
  await wait(700);
};

if (part !== "library") {
  await openSheet("C1");
  await card("[data-pc-lock]");
  await card("[data-pc-update]");
  await card("[data-pc-system='video']");
  await card("[data-pc-main]");
  await card("[data-pc-in-set='C1']");
  await card("[data-pc-in-set='C1']");
  await openSheet("B1");
  await card("[data-pc-rounding]");
  if (phone) {
    await page.click('[data-phone-stop="file"]');
    await wait(500);
    await page.click('[data-show-pane="history"]');
  } else {
    await page.click('[data-left-panel="history"]');
  }
  await wait(800);
  facts.history = await page.locator(".hl-row").allInnerTexts().catch(() => []);
  facts.historySideways = await sideways();
  await shot("a-history");
  if (phone) await page.keyboard.press("Escape").catch(() => {});
}

if (part !== "history") {
  if (phone) await page.click('[data-phone-stop="stencil"]'); else await page.click('[data-left-panel="stencil"]');
  await wait(700);
  await page.locator("[data-stencil-tab='libraries']:visible").first().click();
  await wait(900);
  const look = () => page.evaluate(() => {
    const lib = document.querySelector("[data-library]");
    const box = (el) => (el ? (({ x, y, width, height }) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(width), h: Math.round(height) }))(el.getBoundingClientRect()) : null);
    const cards = [...document.querySelectorAll(".lib-card")].filter((c) => !c.hidden);
    const cut = cards.filter((c) => { const n = c.querySelector(".lib-name"); return n && n.scrollWidth > n.clientWidth + 1; }).map((c) => c.querySelector(".lib-name").textContent);
    const none = document.querySelector("[data-library-none]");
    return {
      lib: box(lib), filters: box(document.querySelector("[data-library-filters]")), firstCard: box(cards[0]),
      shown: cards.length, cut: cut.slice(0, 6), cutCount: cut.length,
      none: none && !none.hidden ? none.textContent : null,
      libSideways: lib ? lib.scrollWidth > lib.clientWidth + 1 : null,
    };
  });
  facts.rest = await look();
  facts.restSideways = await sideways();
  await shot("b-libraries");
  const search = page.locator("[data-library-search]:visible").first();
  await search.fill("desk");
  await wait(500);
  facts.desk = await look();
  await shot("b-libraries-desk");
  await search.fill("zzqx");
  await wait(500);
  facts.nothing = await look();
  await shot("b-libraries-none");
  await search.fill("");
  await wait(400);
  // A phone shows each category as a chip: press the label, as a thumb would.
  const firstCat = page.locator(".lib-check:visible").first();
  if (await firstCat.count()) {
    await firstCat.click();
    await wait(500);
    facts.category = await look();
    await shot("b-libraries-category");
    await firstCat.click();
    await wait(400);
  }
  const first = page.locator(".lib-card:visible").first();
  if (!phone) {
    await first.hover();
    await wait(1100);
    facts.cardTip = await page.evaluate(() => document.querySelector(".tooltip:not([hidden])")?.textContent ?? document.querySelector(".lib-card")?.getAttribute("title") ?? null);
    await shot("b-libraries-tip");
  }
  await first.click();
  await wait(600);
  facts.armed = await page.evaluate(() => ({ pressed: document.querySelectorAll(".lib-card[aria-pressed='true']").length, toast: document.querySelector(".toast")?.textContent?.trim() ?? null, bar: (() => { const r = document.querySelector("[data-place-stack] .command-bar")?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.right)] : null; })(), panel: !!document.querySelector("[data-library]") }));
  await shot("b-libraries-armed");
  await page.keyboard.press("Escape");
  await wait(500);
  facts.afterEsc = await page.evaluate(() => document.querySelectorAll(".lib-card[aria-pressed='true']").length);
}

facts.sideways = await sideways();
console.log(JSON.stringify(facts, null, 1));
await browser.close();
