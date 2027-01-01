// BUILD-PLAN slice 15 look: on the built site (npm run site:build, serve dist-site), the Sample School.
// A02: reword a Legend row, clear it, move a row up, open the Cable Types table, add a cable (good, bad, twice).
// B01: the Notes pane's library adds the riser note; the paper shows "See C01", a click shows the token; a bad
// reference warns; everything survives a reload.
//   node scripts/legend-notes-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, jobs, openSheetTab, toastText } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${w}-${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
const overrides = async () => Object.keys((await jobs(page))[SCHOOL]?.overrides ?? {}).filter((k) => k.startsWith("legend/"));
const words = () => page.locator('[data-pp-edit="front-legend-words"]');

async function typeInto(locator, text) {
  await locator.click();
  await locator.fill(text);
  await locator.press("Enter");
  await wait(700);
}

async function legend() {
  await openSheetTab(page, "A2");
  await page.keyboard.press("Escape");
  say("Legend rows in the panel:", await words().count());
  await typeInto(words().first(), "Proximity card reader");
  say("row 1 now:", await words().first().inputValue(), "| toast:", await toastText(page), "| stored:", await overrides());
  await shot("1-a02-reworded");
  await typeInto(words().first(), "   ");
  say("row 1 after clearing:", await words().first().inputValue(), "| stored:", await overrides());
  const ups = page.locator("[data-front-legend-move]");
  const lastUp = page.locator(".fp-words").last().locator("[data-front-legend-move]").first();
  const name = await page.locator(".fp-words").last().locator("input").inputValue();
  await lastUp.click();
  await wait(700);
  const after = await page.locator(".fp-words input").evaluateAll((els) => els.map((el) => el.value));
  say(`moved "${name}" up; order now ends:`, after.slice(-2), "| move buttons:", await ups.count());
  await typeInto(words().first(), "Proximity card reader");
}

async function cables() {
  const add = page.locator('[data-pp-edit="front-cable-add"]');
  for (const code of ["!!", "a1", "m9"]) {
    await typeInto(add, code);
    const why = await page.locator(".pp-error").allTextContents();
    say(`add cable "${code}":`, why.length ? why.join(" ") : await toastText(page));
  }
  await page.locator("[data-front-cable-table]").click();
  await wait(1200);
  say("dock open on:", await page.locator("[data-schedule]").first().getAttribute("data-schedule").catch(() => "none"), "| grid rows:", await page.locator("[data-schedule-grid-slot] tbody tr").count());
  await shot("2-cable-types-table");
}

async function notes() {
  await openSheetTab(page, "B1");
  if (!(await page.locator("[data-notes-library]").isVisible().catch(() => false))) await page.locator('.icon-rail [data-left-panel="notes"]').first().click().catch(() => say("no Notes rail button"));
  await wait(600);
  const lib = page.locator("[data-notes-library]");
  say("library notes offered:", await lib.locator("option").count());
  await lib.locator("select").selectOption("Riser");
  await lib.locator("[data-nl-lib-add]").click();
  await wait(900);
  const paper = page.locator("[data-notes-frame] [data-note-text]").last();
  say("paper shows:", await paper.inputValue(), "| pane prints:", await page.locator(".nl-prints").last().textContent());
  await paper.focus();
  await wait(200);
  say("paper while typing:", await paper.inputValue());
  await page.keyboard.press("Escape");
  await shot("3-b01-riser-note");
  const pane = page.locator("[data-nl-text]").last();
  await pane.click();
  await pane.press("End");
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" Also see {sheet:typical:ZZ9}.");
  await wait(900);
  say("warning:", await page.locator(".nl-prints.is-warn").allTextContents());
  await shot("4-b01-bad-reference");
  await lib.locator("[data-nl-lib-save]").click().catch(() => say("no save button (no note picked)"));
  await wait(600);
  say("save with no name:", await toastText(page));
}

/** Phone width: the sheet tabs fold away, so open by the same control in the DOM; the panels are drawers. */
async function phone() {
  const open = (id) => page.evaluate((sheet) => document.querySelector(`[data-open-sheet="${sheet}"]`)?.click(), id);
  // The bottom bar's Layers drawer holds the panes as tabs: Properties, Layers, Notes ...
  const drawer = async (pane) => {
    if (!(await page.locator(`[data-phone-pane="${pane}"]`).first().isVisible().catch(() => false))) await page.locator('button:has-text("Layers")').last().click().catch(() => say("no Layers drawer"));
    await wait(400);
    await page.locator(`[data-phone-pane="${pane}"]`).first().click().catch(() => say(`no ${pane} tab`));
  };
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await open("A2");
  await wait(900);
  await drawer("props");
  await wait(700);
  say("phone: Legend rows:", await words().count(), "| visible:", await words().first().isVisible().catch(() => false), "| sideways px:", await sideways());
  if (await words().first().isVisible().catch(() => false)) await typeInto(words().first(), "Proximity card reader");
  say("phone: stored:", await overrides());
  await shot("p1-a02-panel");
  await page.locator(".fp-words").first().scrollIntoViewIfNeeded().catch(() => {});
  await page.locator("[data-front-cable-table]").scrollIntoViewIfNeeded().catch(() => {});
  await shot("p2-a02-cables");
  await open("B1");
  await wait(900);
  await drawer("notes");
  await wait(700);
  say("phone: library visible:", await page.locator("[data-notes-library]").isVisible().catch(() => false), "| prints lines:", await page.locator(".nl-prints").count(), "| sideways px:", await sideways());
  await page.locator("[data-notes-library]").scrollIntoViewIfNeeded().catch(() => {});
  await shot("p3-b01-notes");
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  if (Number(w) < 600) {
    await phone();
    throw new Error("phone pass done");
  }
  await legend();
  await cables();
  await notes();
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheetTab(page, "A2");
  say("after reload, row 1:", await words().first().inputValue().catch(() => "no panel"), "| stored:", await overrides());
  await shot("5-a02-after-reload");
} catch (error) {
  say("walk stopped:", error.message);
  await shot("x-stopped").catch(() => {});
}
say("errors:", errors.length ? errors : "none");
await browser.close();
