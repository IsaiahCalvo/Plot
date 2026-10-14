// UI audit 41: the Notes pane's typed list (type, Enter, Backspace on an empty
// note, Add note, a long note, Insert page) and the Wall and Opening options on
// the command bar (Thickness, Width and the opening kinds, with bad values), at
// 1366 x 768, 1024 x 768 and 390 x 844. Point it at a dev server whose
// PLOT_JOBS_ROOT holds the School job (scripts/audit-ui-38-job.ts):
//   node scripts/audit-ui-41-look.mjs http://127.0.0.1:5941 <out dir> [width height [prefix [part]]]
// part is "notes", "bar" or "all" (the default).
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768", prefix = "", part = "all"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-41-look.mjs <base url> <out dir> [width height [prefix [part]]]");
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
const said = () => page.evaluate(() => [...document.querySelectorAll(".toast, [role=status], [role=alert], .cmd-prompt")].map((e) => e.textContent?.trim()).filter(Boolean).slice(0, 6));

await gotoApp(page, baseUrl);
await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
await reloadApp(page);
await wait(800);
await page.click("[data-open-path*='School/School.plt']");
await page.waitForSelector("[data-desk='sheet']");
await wait(1000);
await page.evaluate(() => document.querySelector('[data-sheet-tab="B1"]')?.click());
await wait(900);

if (part === "all" || part === "notes") {
  if (phone) {
    await page.locator('.phone-bottom [data-phone-stop="layers"]').first().click().catch(() => {});
    await wait(500);
    await page.locator('[data-phone-pane="notes"]:visible').first().click().catch(() => {});
  } else {
    await page.click('[data-left-panel="notes"]');
  }
  await wait(700);
  const rows = page.locator("[data-nl-text]:visible");
  facts.notesBefore = await rows.count();
  await shot("a-notes");
  const last = rows.nth(facts.notesBefore - 1);
  await last.click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await wait(700);
  facts.afterEnter = { rows: await rows.count(), focus: await page.evaluate(() => document.activeElement?.getAttribute("placeholder")), said: await said() };
  await shot("a-new-note");
  await page.keyboard.type("Pull string to the ceiling in each room before the lid goes on, and tag both ends with the cable code from the Cable Schedule.");
  await wait(600);
  await shot("a-long-note");
  await page.keyboard.press("Enter");
  await wait(600);
  await page.keyboard.press("Backspace");
  await wait(700);
  facts.afterBackspace = { rows: await rows.count(), focus: await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), said: await said() };
  await page.locator("[data-nl-add]:visible").first().click();
  await wait(600);
  await page.locator("[data-nl-add]:visible").first().click();
  await wait(600);
  facts.twoAdds = { rows: await rows.count(), said: await said() };
  await shot("a-two-adds");
  // A note with Markers, emptied: Backspace should keep it and say why.
  const first = rows.first();
  await first.click();
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Delete");
  await page.keyboard.press("Backspace");
  await wait(700);
  facts.emptyFirst = { rows: await rows.count(), said: await said() };
  await shot("a-empty-first");
  await page.keyboard.press("Control+Z");
  await wait(500);
  await page.locator("[data-nl-insert-ref]:visible").first().click().catch(() => {});
  await wait(600);
  await shot("a-insert-page");
  await page.keyboard.press("Escape");
  await wait(300);
  facts.notesSideways = await sideways();
}

if (part === "all" || part === "bar") {
  await page.keyboard.press("Escape");
  if (phone) {
    await page.locator('[data-phone-stop="draw"], [data-phone-stop="tools"]').first().click().catch(() => {});
    await wait(500);
  } else {
    const frame = await page.locator("[data-desk] .viewport-edge").first().boundingBox();
    await page.mouse.dblclick(frame.x + frame.width * 0.5, frame.y + frame.height * 0.92);
    await wait(700);
  }
  await page.locator('[data-desk-tool="wall"]:visible').first().click();
  await wait(500);
  await shot("b-wall-armed");
  const thick = page.locator("[data-wall-thickness]:visible").first();
  facts.thickness = { start: await thick.inputValue().catch(() => null) };
  for (const [name, value] of [["zero", "0"], ["word", "abc"], ["huge", "400"]]) {
    await thick.fill(value);
    await thick.press("Enter");
    await wait(500);
    facts.thickness[name] = { value: await thick.inputValue().catch(() => null), refused: await thick.evaluate((e) => e.classList.contains("is-refused")).catch(() => null), said: await said(), tip: await thick.getAttribute("title") };
    if (name === "zero") await shot("b-thick-refused");
  }
  await thick.press("Escape");
  await wait(400);
  facts.thickness.afterEsc = { value: await thick.inputValue().catch(() => null), refused: await thick.evaluate((e) => e.classList.contains("is-refused")).catch(() => null), tool: await page.evaluate(() => document.querySelector("[data-desk-tool][aria-pressed=true]")?.getAttribute("data-desk-tool")) };
  await page.evaluate(() => document.activeElement?.blur?.());
  const openingButton = page.locator('[data-desk-tool="opening"]:visible').first();
  if (await openingButton.count()) await openingButton.click();
  else await page.keyboard.type("OP\n", { delay: 80 });
  await wait(500);
  await shot("b-opening-armed");
  const widthBox = page.locator("[data-opening-width]:visible").first();
  facts.openWidth = { start: await widthBox.inputValue().catch(() => null) };
  for (const [name, value] of [["zero", "0"], ["word", "abc"]]) {
    await widthBox.fill(value);
    await widthBox.press("Enter");
    await wait(500);
    facts.openWidth[name] = { value: await widthBox.inputValue().catch(() => null), refused: await widthBox.evaluate((e) => e.classList.contains("is-refused")).catch(() => null), said: await said() };
  }
  await shot("b-width-refused");
  for (const kind of ["double", "sliding", "window", "door"]) {
    await page.locator(`[data-opening-kind="${kind}"]:visible`).first().click().catch(() => {});
    await wait(400);
    facts.openWidth[kind] = await widthBox.inputValue().catch(() => null);
    if (kind === "window") await shot("b-window");
  }
  facts.barSideways = await sideways();
  facts.bar = await page.locator(".command-bar:visible, [data-command-bar]:visible").first().innerText().catch(() => "");
}

facts.sideways = await sideways();
console.log(JSON.stringify(facts, null, 1));
await browser.close();
