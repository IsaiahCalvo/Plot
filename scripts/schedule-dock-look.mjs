// Slice 4: the schedule docked under the canvas, used on the built test site.
//   npm run site:build
//   python3 -m http.server 8741 --directory dist-site
//   node scripts/schedule-dock-look.mjs http://localhost:8741 <shots dir>
// Exits 1 when any step fails.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openSchedule } from "./lib/schedules-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/schedule-dock-look.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
let failed = 0;
const report = (step, ok, note = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${step}${note ? ` · ${note}` : ""}`);
};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);

const boxes = () =>
  page.evaluate(() => {
    const r = (sel) => {
      const b = document.querySelector(sel)?.getBoundingClientRect();
      return b ? { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), height: Math.round(b.height) } : null;
    };
    return { dock: r(".schedule-dock"), desk: r("[data-desk]"), canvas: r(".region-desk"), paper: r("[data-paper]"), tools: r(".region-tool-bar"), right: r(".region-right-rail"), sheet: document.querySelector(".sheet-tab.is-active, [aria-selected='true'].sheet-tab")?.textContent?.trim() ?? "" };
  });

await openSchedule(page, "camera");
let b = await boxes();
report("dock sits under the canvas", b.dock && b.desk && Math.abs(b.dock.top - b.desk.bottom) <= 2 && b.dock.bottom === 900, JSON.stringify({ dock: b.dock, desk: b.desk }));
report("dock spans the canvas only", b.dock && b.canvas && b.dock.left === b.canvas.left && b.dock.right === b.canvas.right);
report("paper shows above the dock", b.paper && b.paper.top < b.dock.top && b.paper.bottom <= b.dock.top + 2, JSON.stringify(b.paper));
report("tool dock above the schedule", b.tools && b.tools.bottom <= b.dock.top);
await shot(page, "01-camera-docked-1440");

// A row pick outlines its camera on the plan, in view.
await page.click("[data-schedule-grid] .jss_worksheet tbody tr:nth-child(3) td[data-x='1']");
await page.waitForTimeout(600);
const picked = await page.evaluate(() => {
  const mark = document.querySelector(".device-mark.is-selected, .device-mark[aria-selected='true'], .device-mark.selected");
  const dock = document.querySelector(".schedule-dock").getBoundingClientRect();
  const m = mark?.getBoundingClientRect();
  return { found: Boolean(mark), inView: Boolean(m && m.bottom < dock.top && m.top > 0), panel: document.querySelector(".region-right-rail")?.textContent?.slice(0, 80) };
});
report("row pick outlines the camera above the dock", picked.found && picked.inView, JSON.stringify(picked));
await shot(page, "02-row-picked");

// Drag the top edge 200 px up, then down past the floor.
const edge = await page.locator("[data-schedule-dock-edge]").boundingBox();
const drag = async (dy) => {
  const e = await page.locator("[data-schedule-dock-edge]").boundingBox();
  await page.mouse.move(e.x + e.width / 2, e.y + e.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i += 1) await page.mouse.move(e.x + e.width / 2, e.y + e.height / 2 + (dy * i) / 10);
  await page.mouse.up();
  await page.waitForTimeout(400);
};
report("edge is there", Boolean(edge));
const h0 = b.dock.height;
await drag(-200);
b = await boxes();
report("drag up makes it taller", Math.abs(b.dock.height - (h0 + 200)) <= 4 && Math.abs(b.desk.bottom - b.dock.top) <= 2, `${h0} -> ${b.dock.height}`);
await shot(page, "03-taller");
await drag(900);
b = await boxes();
report("drag down stops at a few rows", b.dock.height >= 160 && b.dock.height <= 180, String(b.dock.height));
await shot(page, "04-shortest");
await drag(-2000);
b = await boxes();
report("drag up leaves the plan room", b.desk.bottom - b.desk.top >= 190, JSON.stringify(b.desk));
await drag(1000);
await drag(-150);
b = await boxes();
const kept = b.dock.height;

// Reload keeps the height.
await page.reload();
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1200);
if (!(await page.locator(".schedule-dock").isVisible().catch(() => false))) await openSchedule(page, "camera");
b = await boxes();
report("reload keeps the height", Math.abs(b.dock.height - kept) <= 2, `${kept} vs ${b.dock.height}`);
await shot(page, "05-after-reload");

// Full width runs under the side panels; back again.
await page.click(".schedule-card [data-schedule-wide]");
await page.waitForTimeout(400);
b = await boxes();
report("full width spans the window", b.dock.right === 1440 && b.dock.left <= 48 && b.right.bottom <= b.dock.top + 2, JSON.stringify({ dock: b.dock, right: b.right }));
await shot(page, "06-full-width");
await page.click(".schedule-card [data-schedule-wide]");
await page.waitForTimeout(400);
b = await boxes();
report("back under the canvas", b.dock.left === b.canvas.left && b.dock.right === b.canvas.right);

// Switch Sheets: the dock stays.
const tabs = page.locator(".sheet-tab");
if ((await tabs.count()) > 2) {
  await tabs.nth(2).click();
  await page.waitForTimeout(800);
  b = await boxes();
  report("dock stays across Sheets", Boolean(b.dock) && Math.abs(b.desk.bottom - b.dock.top) <= 2, b.sheet);
  await shot(page, "07-other-sheet");
  await tabs.nth(1).click();
  await page.waitForTimeout(600);
}

// Other schedules open in the same dock.
for (const kind of ["door", "patching"]) {
  await openSchedule(page, kind).catch((e) => report(`open ${kind}`, false, e.message));
  b = await boxes();
  report(`${kind} docks at the same height`, b.dock && Math.abs(b.dock.height - kept) <= 2, String(b.dock?.height));
  await shot(page, `08-${kind}`);
}

// Close, Esc, reopen.
await page.click("[data-close-schedule]");
await page.waitForTimeout(400);
b = await boxes();
report("close gives the canvas back", !b.dock && b.desk.bottom >= 895, JSON.stringify(b.desk));
await openSchedule(page, "camera");
await page.keyboard.press("Escape");
await page.waitForTimeout(400);
report("Esc closes it", !(await boxes()).dock);
await openSchedule(page, "camera");
await shot(page, "09-reopened");

// Storage blocked: still opens at the default.
await page.evaluate(() => {
  Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
});
await page.click(".schedule-card [data-schedule-wide]").catch(() => {});
await page.click(".schedule-card [data-schedule-wide]").catch(() => {});
report("no errors with storage blocked", !errors.some((e) => /blocked/.test(e)), errors.join(" | "));

// Phone keeps the full-screen sheet.
const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
phone.on("pageerror", (e) => errors.push(e.message));
await phone.goto(`${base}/index.html?reset`);
await phone.waitForSelector(".app.has-project", { timeout: 30000 });
await phone.waitForTimeout(1500);
await openSchedule(phone, "camera");
const pb = await phone.evaluate(() => {
  const d = document.querySelector(".schedule-dock").getBoundingClientRect();
  const c = document.querySelector(".schedule-card").getBoundingClientRect();
  return { dock: { top: Math.round(d.top), height: Math.round(d.height) }, card: { top: Math.round(c.top), height: Math.round(c.height), width: Math.round(c.width) }, edge: getComputedStyle(document.querySelector("[data-schedule-dock-edge]")).display };
});
report("phone keeps the full-screen sheet", pb.dock.top < 120 && pb.card.height > 500 && pb.edge === "none", JSON.stringify(pb));
await phone.screenshot({ path: path.join(outDir, "10-phone.png") });

report("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
process.exit(failed ? 1 : 0);
