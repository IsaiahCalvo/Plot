// Duplicate on a page Plot draws, Visio's page tab Duplicate ("Copy pages and shapes in a Visio
// drawing"): on the C01 riser, the tab menu's Duplicate and the right panel's Duplicate copy the
// page as Shapes onto a new Sheet right after it and open it, with no floor dialog; C01 stays
// live, and one undo takes the copy away. It used to open the plan's floor dialog, then refuse.
// Build the site and serve it first:
//   npm run site:build && (cd dist-site && python3 -m http.server 8822)
//   node scripts/riser-duplicate-walk.mjs [base url] [film dir]
// Prints one JSON line per check and exits 1 when any check fails.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:8822";
const filmDir = process.argv[3] ?? "/tmp/riser-duplicate-film";
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
let failed = 0;
const report = (check, ok, detail = "") => {
  if (!ok) failed++;
  console.log(JSON.stringify({ check, ok, detail }));
};
const wait = (ms = 350) => page.waitForTimeout(ms);
const settle = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const toasts = () => page.evaluate(() => document.querySelector(".toast-stack")?.innerText.trim() ?? "");
const say = () => page.evaluate(() => [...document.querySelectorAll(".toast-stack, .desk-say, .edit-say, [role=status]")].map((e) => e.innerText.trim()).filter(Boolean).join(" | "));
const bar = () => page.evaluate(() => document.querySelector(".selection-bar, [data-selection-bar]")?.innerText.replace(/\s+/g, " ").trim() ?? "");
const menu = () => page.evaluate(() => document.querySelector(".canvas-menu")?.innerText.replace(/\s+/g, " ").trim() ?? "");
const paints = () => page.evaluate(() => ({ ...(globalThis.__plotPaints ?? {}) }));
const centre = async (sel) => {
  const b = await page.locator(sel).first().boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, b };
};
const label = (key) => `svg.riser-sheet [data-riser-group="${key}"].rs-label-box`;

// A slide is motion by design: it passes when it moves over several frames (no ABRUPT jump).
async function film(name, run, slide = false) {
  const dir = `${filmDir}/${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push(f.data);
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  // The selection bar hides while a press drags and comes back over the pick on release, as on
  // every drag (selection-bar.ts \`pressing\`); the right panel and undo buttons update on the step.
  // Those boxes are left out, so only the drawing is judged.
  // Toasts from earlier steps fade on their own: let them go first, so a fade is not read as a flash.
  await page.waitForFunction(() => !document.querySelector(".toast-stack")?.innerText.trim(), null, { timeout: 8000 }).catch(() => {});
  const boxes = () => page.evaluate(() => [".save-state", ".canvas-menu", ".toast-stack", ".popover", "[data-selection-bar]", ".region-right-rail", ".status-bar, .desk-foot, [data-undo]"].flatMap((s) => [...document.querySelectorAll(s)].map((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 ? `${r.left - 40},${r.top - 4},${r.right + 4},${r.bottom + 4}` : null;
  }).filter(Boolean)));
  const before = await boxes();
  await page.screenshot({ path: `${dir}/000.png` });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await wait(250);
  await run();
  await wait(900);
  await cdp.send("Page.stopScreencast");
  await page.screenshot({ path: `${dir}/999.png` });
  frames.forEach((f, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(f, "base64")));
  const skip = [...before, ...(await boxes())];
  const flash = execFileSync("python3", ["scripts/flash-film-diff.py", dir, ...skip], { encoding: "utf8" });
  const jump = execFileSync("python3", ["scripts/errors/jump-diff.py", dir], { encoding: "utf8" });
  const worst = Number(/worst transient (\d+)/.exec(flash)?.[1] ?? 0);
  const clean = slide ? !/ABRUPT/.test(jump) : worst < 60;
  report(`film: ${name}`, clean, `${frames.length} frames | ${flash.trim().split("\n").slice(-1)[0]} | ${jump.trim().split("\n").slice(-1)[0]}`);
}

await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30_000 });
await wait(1500);
await page.click('[data-sheet-tab="C1"]');
await page.waitForSelector("svg.riser-sheet [data-riser-group]");
await wait(800);
const tabs = () => page.$$eval("[data-sheet-tab]", (els) => els.map((e) => e.getAttribute("data-sheet-tab")));
const deskSheet = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
const before = await tabs();

// 1. The tab menu says "Duplicate" (no dialog to come) and copies at once.
await page.click('[data-sheet-tab="C1"]', { button: "right" });
await wait(400);
const item = page.locator('[data-sheet-item="duplicate"]:visible').first();
const word = (await item.innerText()).trim();
report("C01's tab menu offers Duplicate with no dialog mark", word === "Duplicate", word);
await film("tab-duplicate", () => item.click(), true);
const after = await tabs();
const made = after.filter((id) => !before.includes(id));
report("one new Sheet right after C01", made.length === 1 && after.indexOf(made[0]) === after.indexOf("C1") + 1, made.join());
report("no floor dialog opened", !(await page.$("[data-duplicate-dialog], .dialog-backdrop:not([hidden])")));
report("the copy opens", (await deskSheet()) === made[0], await deskSheet());
const shapes = await page.$$eval("[data-desk] [data-shape-id], [data-desk] [data-text-shape]", (els) => new Set(els.map((e) => e.dataset.shapeId ?? e.dataset.textShape)).size);
report("the copy is Shapes you can move", shapes > 40 && !(await page.$("[data-desk] svg.riser-sheet")), `${shapes} Shapes`);
const say1 = await say();
report("Plot says what it did", /Copied C01 to/.test(say1) && /stays live/.test(say1), say1);
await page.click('[data-sheet-tab="C1"]');
await wait(700);
report("C01 is still the live riser", !!(await page.$("svg.riser-sheet [data-riser-group]")) && /Live/.test(await page.evaluate(() => document.querySelector(".region-right-rail")?.innerText ?? "")));
await page.keyboard.press("Control+z");
await wait(700);
report("one undo takes the copy away", JSON.stringify(await tabs()) === JSON.stringify(before), (await tabs()).join(" "));

// 2. The right panel's Duplicate does the same.
await page.click('[data-sheet-tab="C1"]');
await wait(600);
await page.mouse.click(700, 600);
await wait(400);
const btn = page.locator("[data-pc-duplicate]").first();
report("the Made by Plot card has Duplicate", (await btn.count()) === 1);
await btn.click();
await wait(900);
const made2 = (await tabs()).filter((id) => !before.includes(id));
report("the card's Duplicate copies and opens it", made2.length === 1 && (await deskSheet()) === made2[0], made2.join());
await page.keyboard.press("Control+z");
await wait(600);

// 3. A plan Sheet keeps its own Duplicate… with the floor dialog.
await page.click('[data-sheet-tab="B1"]', { button: "right" });
await wait(400);
report("B01's tab menu keeps Duplicate…", (await page.locator('[data-sheet-item="duplicate"]:visible').first().innerText()).trim() === "Duplicate…");
await page.keyboard.press("Escape");

report("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
process.exit(failed ? 1 : 0);
