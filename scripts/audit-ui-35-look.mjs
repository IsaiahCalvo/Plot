// UI audit 35: pressing a damaged job on the Projects page, then the Layers
// panel, at 1366 x 768, 1024 x 768 and 390 x 844.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder holding
// the Sample School (scripts/audit-ui-19-job.ts) and a damaged Broken/Broken.plt:
//   node scripts/audit-ui-35-look.mjs http://127.0.0.1:5935 docs/ui/audit-ui/round-35 [width height [only [prefix]]]
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768", only = "", prefix = ""] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-35-look.mjs <base url> <out dir> [width height [only [prefix]]]");
const width = Number(w);
const phone = width < 600;
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width, height: Number(h) }, hasTouch: phone, isMobile: phone });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name, clip) => page.screenshot({ path: `${outDir}/${prefix}${name}-${width}.png`, ...(clip ? { clip } : {}) });
const facts = { width, errors };
const want = (part) => !only || only.split(",").includes(part);
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const boxOf = (sel) => page.evaluate((s) => {
  const n = [...document.querySelectorAll(s)].find((x) => !x.hidden && x.checkVisibility());
  if (!n) return null;
  const r = n.getBoundingClientRect();
  return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), text: n.innerText.slice(0, 300) };
}, sel);

await gotoApp(page, baseUrl);
await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
await reloadApp(page);
await wait(800);

// Press the damaged row, keep the pointer on it, and see what says what.
if (want("damaged")) {
  const row = page.locator("[data-open-path*='Broken']").first();
  if (phone) await row.tap(); else { await row.hover(); await wait(900); await row.click(); }
  await wait(1200);
  if (!phone) { await page.mouse.move(0, 0); await row.hover().catch(() => {}); await wait(1200); }
  facts.damaged = {
    toast: await boxOf(".toast"),
    tip: await boxOf(".tooltip"),
    heading: await boxOf(".landing-title, [data-desk='empty'] h1, [data-desk='empty'] h2"),
    rowTip: await row.getAttribute("data-tip").catch(() => null),
    sideways: await sideways(),
  };
  await shot("a-damaged");
}

// The Layers panel: rows, hover, the "…" menu, the color menu, a new Layer,
// renames that are blank, taken or long, hide and lock, and Delete.
if (want("layers")) {
  await page.click("[data-open-path*='School/School.plt']");
  await page.waitForSelector("[data-desk='sheet']");
  await wait(1000);
  if (phone) await page.click('[data-phone-stop="layers"]'); else await page.click('[data-left-panel="layers"]');
  await wait(600);
  const panel = phone ? "body" : "[data-left-panel-host]";
  const rows = () => page.locator(".layer-row .layer-name").allInnerTexts();
  // Esc closes the phone's drawer with the menu; open it again.
  const escape = async () => {
    await page.keyboard.press("Escape");
    await wait(300);
    if (phone && !(await page.locator(".layer-row").first().isVisible())) { await page.click('[data-phone-stop="layers"]'); await wait(500); }
  };
  facts.layers = { rows: await rows(), text: (await page.locator(panel).innerText()).slice(0, 600), sideways: await sideways() };
  await shot("b-layers");
  const row = page.locator(".layer-row").nth(1);
  if (!phone) { await row.hover(); await wait(900); }
  facts.tipHover = await boxOf(".tooltip");
  await shot("b-layers-hover");
  await row.locator("[data-layer-more]").click();
  await wait(400);
  facts.more = await boxOf("[role='menu']");
  await shot("b-layers-more");
  await escape();
  await row.locator("[data-layer-color]").click();
  await wait(400);
  facts.color = await boxOf("[role='menu']");
  await shot("b-layers-color");
  await escape();
  await page.locator("[data-layer-add]:visible").first().click();
  await wait(700);
  facts.added = { field: await page.locator(".layer-name-edit").count(), rows: await rows() };
  await shot("b-layers-new");
  for (const name of ["   ", "Cameras", "A very long Layer name for the low voltage riser and closets"]) {
    const field = page.locator(".layer-name-edit");
    // The new Layer lands at the top of the list.
    if (!(await field.count())) await page.locator(".layer-row .layer-name").first().dblclick();
    await wait(300);
    await page.fill(".layer-name-edit", name);
    await page.keyboard.press("Enter");
    await wait(700);
    facts[`rename-${name.trim().slice(0, 8) || "blank"}`] = { rows: await rows(), toast: await boxOf(".toast"), sideways: await sideways() };
    await shot(`b-layers-rename-${name.trim().slice(0, 4) || "blank"}`);
  }
  const last = page.locator(".layer-row").first();
  await last.locator("[data-layer-hide]").click();
  await wait(400);
  await last.locator("[data-layer-lock]").click();
  await wait(400);
  facts.hidLocked = { classes: await last.getAttribute("class"), toast: await boxOf(".toast") };
  await shot("b-layers-hidden");
  await page.mouse.move(700, 700);
  await wait(500);
  if (!phone) { await last.locator(".layer-name").hover(); await wait(1000); }
  facts.cutTip = await boxOf(".tooltip");
  await shot("b-layers-cut-tip");
  await last.locator("[data-layer-more]").click();
  await wait(400);
  facts.moreItems = await page.locator("[role='menu']:visible button").allInnerTexts();
  const del = page.locator("[role='menu']:visible button:has-text('Delete')").first();
  await del.click({ timeout: 2000 }).catch(() => {}); await wait(600);
  facts.delete = { dialog: await boxOf("[role='dialog'], dialog[open], .dialog"), sideways: await sideways() };
  await shot("b-layers-delete");
  await escape();
  const cams = page.locator(".layer-row", { hasText: "Cameras" }).first();
  if (!phone) await cams.hover();
  await cams.locator("[data-layer-hide]").click();
  await wait(700);
  facts.hideCameras = await boxOf(".toast");
  await shot("b-layers-hide-cameras");
}

facts.sideways = await sideways();
console.log(JSON.stringify(facts, null, 1));
await browser.close();
