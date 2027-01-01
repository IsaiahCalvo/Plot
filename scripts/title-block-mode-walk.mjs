// Title block mode in and out with no full paint, as Sheet <-> Viewport already is:
// a double-click on the strip makes its words typeable where they sit (design spec §6,
// "zero visual shift"), typed words are kept, and Esc and Done leave the same way.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/title-block-mode-walk.mjs http://localhost:8811/ <out dir>
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const [base = "http://localhost:8811/", out = "."] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const failed = [];
const check = (name, ok, detail = "") => {
  if (!ok) failed.push(name);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
};
const fulls = () => page.evaluate(() => globalThis.__plotPaints?.full ?? -1);
const why = () => page.evaluate(() => (globalThis.__plotPaintWhy ?? []).slice(-1).join("").slice(0, 300));
// Every painted box on the paper, so a shift of any of them shows.
const boxes = () =>
  page.evaluate(() =>
    [...document.querySelectorAll(".sheet-paper *")]
      .filter((n) => !n.closest(".title-edit"))
      .map((n) => {
        const r = n.getBoundingClientRect();
        return `${Math.round(r.x * 10)},${Math.round(r.y * 10)},${Math.round(r.width * 10)},${Math.round(r.height * 10)}`;
      })
      .join(";"),
  );

await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await wait(1500);
await page.click('[data-sheet-tab="B1"]');
await wait(1500);
// The Sheets list is built only while its pane is open: open it to read the title there.
await page.click('[data-left-panel="sheets"]');
await wait(500);
const strip = page.locator(".title-strip[data-title-block]").first();
const title = strip.locator('[data-field="drawingTitle"]').first();
const tb = await title.boundingBox();
const before = await boxes();
const f0 = await fulls();
await page.mouse.dblclick(tb.x + 6, tb.y + tb.height / 2);
await wait(700);
const focus = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus);
check("double-click enters Title block mode", focus === "titleBlock", focus);
check("entering paints nothing new", (await fulls()) === f0, await why());
check("the words are typeable where they sit", (await title.getAttribute("contenteditable")) === "plaintext-only");
check("nothing on the paper moved", (await boxes()) === before);
check("the caret is in the field", await page.evaluate(() => document.activeElement?.closest("[data-field]")?.dataset.field === "drawingTitle"));
check("the mode strip shows", (await page.locator('[data-edit-crumbs="titleBlock"]').count()) === 1);
await page.screenshot({ path: `${out}/1-in.png` });
await page.keyboard.press("End");
await page.keyboard.type(" X");
await wait(300);
await page.keyboard.press("Escape");
await wait(900);
const f1 = await fulls();
check("Esc leaves", (await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus)) === "sheet");
check("leaving paints nothing new", f1 === f0, await why());
check("the typed words are kept", (await title.textContent())?.trim().endsWith(" X"), await title.textContent());
const chromeWords = () => page.evaluate(() => [document.querySelector('[data-sheet-tab="B1"]')?.dataset.tip, document.querySelector(".tab-picker-name")?.textContent, document.querySelector('.sl-row[data-open-sheet="B1"] .sl-title')?.textContent].join(" / "));
check("the tab, the picker and the Sheets list say it", (await chromeWords()) === "First Floor Plan X / First Floor Plan X / First Floor Plan X", await chromeWords());
check("the words are plain paint again", (await title.getAttribute("contenteditable")) === null && (await page.locator(".title-edit").count()) === 0);
await page.keyboard.press("Control+z");
await wait(900);
check("Ctrl+Z takes them back", !(await title.textContent())?.trim().endsWith(" X"), await title.textContent());
check("and the chrome says so", (await chromeWords()) === "First Floor Plan / First Floor Plan / First Floor Plan", await chromeWords());
// Done on the mode strip leaves too, and a second visit still types.
const tb2 = await title.boundingBox();
await page.mouse.dblclick(tb2.x + 6, tb2.y + tb2.height / 2);
await wait(700);
check("a second visit enters again", (await title.getAttribute("contenteditable")) === "plaintext-only");
await page.click("[data-edit-done]");
await wait(900);
check("Done leaves", (await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus)) === "sheet");
check("no full paints across both visits", (await fulls()) === f0, await why());
check("no page errors", errors.length === 0, errors.join(" | "));
console.log(failed.length ? `${failed.length} failed` : "all passed");
await browser.close();
