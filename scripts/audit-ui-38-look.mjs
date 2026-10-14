// UI audit 38: the Stencil's Libraries search on a phone and its category
// counts, History's names for the last four code-like steps, and the Issue
// dialog's warnings, at 1366 x 768, 1024 x 768 and 390 x 844.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder holding
// the Sample School (scripts/audit-ui-19-job.ts):
//   node scripts/audit-ui-38-look.mjs http://127.0.0.1:5938 docs/ui/audit-ui/round-38 [width height [prefix [part]]]
// part is "library", "history", "issue" or "all" (the default).
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768", prefix = "", part = "all"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-38-look.mjs <base url> <out dir> [width height [prefix [part]]]");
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
const box = (sel) => page.evaluate((s) => {
  const el = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
}, sel);

await gotoApp(page, baseUrl);
await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
await reloadApp(page);
await wait(800);
// A38_JOB=Messy opens the copy with warnings in several groups (scripts/audit-ui-38-job.ts).
const job = process.env.A38_JOB ?? "School";
await page.click(`[data-open-path*='${job}/${job}.plt']`);
await page.waitForSelector("[data-desk='sheet']");
await wait(1000);

const openSheet = async (id) => {
  await page.evaluate((sheet) => document.querySelector(`[data-sheet-tab="${sheet}"]`)?.click(), id);
  await wait(900);
};
const openPane = async (pane) => {
  await page.click(`[data-left-panel="${pane}"]`);
  await wait(700);
};

if (part === "all" || part === "library") {
  if (phone) await page.click('[data-phone-stop="stencil"]'); else await openPane("stencil");
  await page.locator("[data-stencil-tab='libraries']:visible").first().click();
  await wait(900);
  const look = () => page.evaluate(() => {
    const cards = [...document.querySelectorAll(".lib-card")].filter((c) => !c.hidden);
    const none = document.querySelector("[data-library-none]");
    const checks = [...document.querySelectorAll(".lib-check")].filter((c) => c.getClientRects().length).map((c) => c.textContent.trim());
    return { shown: cards.length, none: none && !none.hidden ? none.textContent : null, checks: checks.slice(0, 4) };
  });
  const search = page.locator("[data-library-search]:visible").first();
  facts.rest = { ...(await look()), search: await box("[data-library-search]"), sheet: await box(".left-panel") };
  await search.click();
  await search.fill("desk");
  await wait(500);
  facts.desk = { ...(await look()), search: await box("[data-library-search]"), sheet: await box(".left-panel") };
  await shot("b-libraries-desk");
  await search.fill("zzqx");
  await wait(500);
  facts.nothing = { ...(await look()), search: await box("[data-library-search]"), sheet: await box(".left-panel"), focused: await page.evaluate(() => document.activeElement?.matches("[data-library-search]") ?? false) };
  await shot("b-libraries-none");
  await search.fill("");
  await wait(400);
  facts.cleared = { search: await box("[data-library-search]"), sheet: await box(".left-panel") };
  // The Blocks tab's own search, on the same sheet.
  await page.locator("[data-stencil-tab='blocks']:visible").first().click();
  await wait(600);
  const blocks = page.locator("[data-stencil-search]:visible").first();
  facts.blocksRest = { search: await box("[data-stencil-search]"), sheet: await box(".left-panel") };
  await blocks.fill("zzqx");
  await wait(500);
  facts.blocksNone = { search: await box("[data-stencil-search]"), sheet: await box(".left-panel") };
  await shot("b-blocks-none");
  await blocks.fill("");
  await wait(300);
  facts.librarySideways = await sideways();
  if (phone) await page.keyboard.press("Escape").catch(() => {});
  else await openPane("stencil");
  await wait(400);
}

if (part === "all" || part === "issue") {
  if (phone) {
    await page.locator('.phone-bottom [data-phone-stop="file"]').first().click();
    await wait(400);
  }
  await page.locator(phone ? '[data-phone-drawer="file"] [data-forward="#print-set"]' : "#print-set").first().click();
  await wait(900);
  const dialog = page.locator("[data-print-dialog] .dialog");
  facts.issue = {
    box: await box("[data-print-dialog] .dialog"),
    scroll: await dialog.evaluate((d) => ({ sh: d.scrollHeight, ch: d.clientHeight, sw: d.scrollWidth, cw: d.clientWidth })),
    text: (await dialog.innerText()).slice(0, 6000),
  };
  await shot("c-issue");
  await dialog.evaluate((d) => d.scrollTo(0, d.scrollHeight / 3));
  await wait(200);
  await shot("c-issue-mid");
  await dialog.evaluate((d) => d.scrollTo(0, (d.scrollHeight * 2) / 3));
  await wait(200);
  await shot("c-issue-low");
  await dialog.evaluate((d) => d.scrollTo(0, d.scrollHeight));
  await wait(200);
  await shot("c-issue-foot");
  facts.issueSideways = await sideways();
  await page.keyboard.press("Escape");
  await wait(400);
}

if ((part === "all" || part === "history") && !phone) {
  // A riser label dragged on C01, then put back from the Closets pane.
  await openSheet("C1");
  const label = page.locator(".riser-sheet text[data-riser-label]").first();
  const lb = await label.boundingBox();
  if (lb) {
    await page.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2);
    await page.mouse.down();
    await page.mouse.move(lb.x + lb.width / 2 + 12, lb.y + lb.height / 2 + 6, { steps: 6 });
    await page.mouse.up();
    await wait(700);
  } else facts.missed = [...(facts.missed ?? []), "riser label"];
  await openPane("closets");
  const reset = page.locator("[data-cl-labels-reset]:visible").first();
  if (await reset.count()) { await reset.click(); await wait(600); } else facts.missed = [...(facts.missed ?? []), "labels reset"];
  const campus = page.locator("details.clo-section:has([data-cl-sheet]) > summary").first();
  if (await campus.count()) { await campus.scrollIntoViewIfNeeded(); await campus.click(); await wait(400); }
  const building = page.locator("[data-cl-sheet]:visible").first();
  if (await building.count()) {
    await building.fill("North");
    await building.press("Enter");
    await wait(600);
  } else facts.missed = [...(facts.missed ?? []), "building"];
  // The card reader's height set and put back from the Typicals panel.
  await openPane("typicals");
  const fold = page.locator("[data-ty-fold='heights'] > summary").first();
  await fold.scrollIntoViewIfNeeded();
  await fold.click();
  await wait(400);
  const height = page.locator("[data-ty-height='cardReader']").first();
  if (await height.count()) {
    await height.scrollIntoViewIfNeeded();
    await height.fill("44");
    await height.press("Enter");
    await wait(700);
    const back = page.locator("[data-ty-height-reset='cardReader']").first();
    if (await back.count()) { await back.click(); await wait(600); } else facts.missed = [...(facts.missed ?? []), "height reset"];
  } else facts.missed = [...(facts.missed ?? []), "height"];
  await openPane("history");
  facts.history = await page.locator(".hl-row").allInnerTexts().catch(() => []);
  facts.historySideways = await sideways();
  await shot("a-history");
}

facts.sideways = await sideways();
console.log(JSON.stringify(facts, null, 1));
await browser.close();
