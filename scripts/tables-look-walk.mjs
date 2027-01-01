// Tables look and editing (Isaiah, 2026-10-21): Excel's pick ring and in-place
// typing, Plot's dropdown, Fill the canvas and back, the Abbreviations list.
// Films each step (one frame per paint) for scripts/flash-film-diff.py and
// prints what the walk measured.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811)
//   node scripts/tables-look-walk.mjs [out dir]   (default /tmp/film/tables)
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const out = process.argv[2] ?? "/tmp/film/tables";
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const ws = ".schedule-dock .jss_worksheet";
const cell = (x, y) => page.locator(`${ws} tbody td[data-x="${x}"][data-y="${y}"]`);

async function film(name, step, settle = 900) {
  const dir = `${out}/${name}`;
  mkdirSync(dir, { recursive: true });
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push(f.data);
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await page.screenshot({ path: `${dir}/000.png` });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await wait(250);
  await step();
  await wait(settle);
  await cdp.send("Page.stopScreencast");
  await page.screenshot({ path: `${dir}/999.png` });
  frames.forEach((data, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(data, "base64")));
  console.log(name, "frames", frames.length);
}

/** Where a cell's words sit: their left edge, from a Range over the text. */
const textLeft = (x, y) =>
  page.evaluate(([x, y]) => {
    const td = document.querySelector(`.schedule-dock .jss_worksheet tbody td[data-x="${x}"][data-y="${y}"]`);
    const input = td?.querySelector("input");
    if (input) {
      const cs = getComputedStyle(input);
      return Math.round(input.getBoundingClientRect().left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth));
    }
    const range = document.createRange();
    range.selectNodeContents(td);
    return Math.round(range.getBoundingClientRect().left);
  }, [x, y]);

await page.goto("http://localhost:8811/index.html?reset");
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(1500);

// 1. Cable Types: pick a cell, type into it; the words never move.
await page.click('[data-open-sheet="A2"]');
await wait(1200);
await page.click('[data-rail-window="front-cables"]');
await wait(500);
await page.click("[data-front-cable-table]");
await wait(1200);
await page.keyboard.press("Escape");
await wait(400);
const rest = await textLeft(2, 1);
await film("cable-pick", () => cell(2, 1).click());
const picked = await textLeft(2, 1);
await film("cable-edit", () => cell(2, 1).dblclick());
const editing = await textLeft(2, 1);
const box = await page.evaluate(() => {
  const td = document.querySelector('.schedule-dock .jss_worksheet tbody td[data-x="2"][data-y="1"]');
  const a = td.getBoundingClientRect(), b = td.querySelector("input").getBoundingClientRect();
  return { cell: [a.left, a.right], field: [b.left, b.right] };
});
console.log("words left: at rest", rest, "picked", picked, "editing", editing, "| cell", box.cell, "field", box.field);
await page.keyboard.press("Escape");
await wait(300);
await page.screenshot({ path: `${out}/cable-table.png` });

// 2. Fill the canvas and back: the plan keeps its zoom.
const zoomOf = () => page.evaluate(() => document.querySelector("[data-desk]")?.getAttribute("data-zoom") ?? document.querySelector(".zoom-readout, [data-zoom-readout]")?.textContent?.trim());
const z0 = await zoomOf();
await film("fill-canvas", () => page.click(".schedule-card [data-schedule-wide]"), 600);
const dockFull = await page.evaluate(() => document.querySelector(".schedule-dock").getBoundingClientRect().height);
await page.screenshot({ path: `${out}/fill-canvas.png` });
await film("fill-back", () => page.click(".schedule-card [data-schedule-wide]"), 600);
const z1 = await zoomOf();
console.log("full dock height", dockFull, "zoom before", z0, "after", z1);

// 3. Camera Schedule: the Type and Typical lists, and what a Typical pick says.
await page.click('[data-left-panel="schedules"]');
await wait(400);
await page.locator('[data-open-schedule="camera"]').click();
await wait(1500);
const heads = await page.evaluate(() => [...document.querySelectorAll(".schedule-dock .jss_worksheet thead td")].map((t) => t.textContent.trim()));
const tx = heads.indexOf("Type") - 1, ix = heads.indexOf("Typical") - 1;
await cell(tx, 1).click();
await film("type-open", () => cell(tx, 1).dblclick());
await page.screenshot({ path: `${out}/type-list.png` });
await film("type-close", () => page.keyboard.press("Escape"));
await cell(ix, 1).click();
await cell(ix, 1).dblclick();
await wait(400);
await page.screenshot({ path: `${out}/typical-list.png` });
const header = await page.evaluate(() => document.querySelector(".schedule-dock td.editor .jdropdown-header")?.value);
const items = await page.evaluate(() => [...document.querySelectorAll(".schedule-dock td.editor .jdropdown-item")].map((i) => i.textContent.trim()).slice(0, 4));
console.log("typical list shows", JSON.stringify(header), "items", items.join(" | "));
await page.locator(".schedule-dock td.editor .jdropdown-item", { hasText: "N2" }).click();
await wait(700);
console.log("status:", await page.evaluate(() => [...document.querySelectorAll(".toast")].map((t) => t.textContent.trim()).join(" / ")));
console.log("typical cell", await cell(ix, 1).textContent(), "blue", await cell(ix, 1).evaluate((td) => td.classList.contains("is-override")));
await cell(ix, 1).dblclick();
await wait(400);
await page.locator(".schedule-dock td.editor .jdropdown-item", { hasText: "Same as its Type" }).click();
await wait(700);
console.log("status:", await page.evaluate(() => [...document.querySelectorAll(".toast")].map((t) => t.textContent.trim()).join(" / ")));
console.log("typical cell", await cell(ix, 1).textContent(), "blue", await cell(ix, 1).evaluate((td) => td.classList.contains("is-override")));

// 4. Abbreviations: opens at the top, adds one, takes one off.
await page.click('[data-open-sheet="A2"]');
await wait(1200);
const W = '[data-rail-window-pop="front-abbr"]';
await film("abbr-open", () => page.click('[data-rail-window="front-abbr"]'));
console.log("abbr opens at", await page.locator(`${W} .rw-body`).evaluate((e) => e.scrollTop), "focus", await page.evaluate(() => document.activeElement?.textContent?.trim()));
await film("abbr-add-open", () => page.click(`${W} [data-front-abbr-add]`));
await page.keyboard.type("EOL");
await page.keyboard.press("Tab");
await page.keyboard.type("End of Line Resistor");
await film("abbr-add", () => page.keyboard.press("Enter"));
console.log("EOL row", await page.locator(`${W} [data-abbr-code="EOL"]`).count());
await page.locator(`${W} [data-abbr-code="IDF"]`).hover();
await film("abbr-drop", () => page.click(`${W} [data-front-abbr-drop="IDF"]`));
console.log("IDF shown", await page.locator(`${W} [data-abbr-code="IDF"]`).count());
await page.keyboard.press("Control+z");
await wait(500);
console.log("IDF after Ctrl+Z", await page.locator(`${W} [data-abbr-code="IDF"]`).count());
console.log("errors", errors);
await browser.close();
