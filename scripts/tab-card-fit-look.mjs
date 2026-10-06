// The Sheet tab card fits between the left rail and the right panel, the mode
// strip is all blue, and both joined strips (mode strip, dock search) open and
// close with no notch at their corners (Isaiah, 2026-10-06). On the built site
// (npm run site:build, serve dist-site), the Sample School, 1440 x 900.
//   node scripts/tab-card-fit-look.mjs <base url> <shots dir> [slow factor]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, outDir, slow = "20"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/tab-card-fit-look.mjs <base url> <shots dir> [slow factor]");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
page.on("pageerror", (e) => console.log("pageerror", e.message));
const wait = (ms) => page.waitForTimeout(ms);
const box = (sel) =>
  page.evaluate((s) => {
    const n = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length);
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) };
  }, sel);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

await page.goto(`${base.endsWith(".html") ? base : `${base}/index.html`}?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await wait(1500);
const fits = async (label) => {
  const card = await box("[data-sheet-tabs-host]");
  const rail = await box("[data-sheet-tab-card]");
  const right = await box(".props-panel");
  const left = await box(".icon-rail");
  const views = await box("[data-sheet-tab-rail] [data-split-menu]");
  const strip = await box("[data-edit-crumbs]:not(.is-ghost)");
  const limit = right ? right.x - 8 : 1440 - 8;
  check(rail && rail.r <= limit && (!left || rail.x >= left.r), `${label}: tab card ${JSON.stringify(rail)} fits left of ${limit}`);
  check(views && views.r <= rail.r && views.r <= limit, `${label}: Views shows at the card's end ${JSON.stringify(views)}`);
  if (strip) check(strip.w === rail.w && strip.x === rail.x, `${label}: strip ${JSON.stringify(strip)} takes the card's width`);
  return card;
};
await fits("sheet");
const sheets = await page.locator("[data-sheet-tabs] [data-sheet-tab]").count();
console.log("tabs:", sheets);
await page.screenshot({ path: path.join(outDir, "01-sample-school-tabs.png") });

// The last Sheet comes into view when it opens.
await page.locator("[data-sheet-tabs] [data-sheet-tab]").last().click();
await wait(500);
const last = await box('[data-sheet-tabs] [data-sheet-tab][aria-selected="true"]');
const strip = await box("[data-sheet-tabs]");
check(last && strip && last.r <= strip.r + 1 && last.x >= strip.x - 1, `the last tab scrolls into view ${JSON.stringify(last)} in ${JSON.stringify(strip)}`);
await page.locator(`[data-sheet-tabs] [data-sheet-tab="B1"]`).click();
await wait(500);

const enter = async () => {
  const vp = await box("[data-viewport]");
  await page.mouse.dblclick(vp.x + vp.w * 0.06, vp.y + vp.h * 0.9);
  await page.waitForSelector("[data-edit-crumbs]", { timeout: 3000 }).catch(() => {});
};
const leave = async () => {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
};
// Hold each joined strip still at seven points through its open or close
// and photograph it. The motion's fallback timer is held off while we look.
const frames = async (name, act, sel) => {
  await page.evaluate(() => {
    const real = window.setTimeout;
    window.__realTimeout = real;
    window.setTimeout = (fn, ms, ...rest) => real(fn, ms === 240 ? 60000 : ms, ...rest);
    const slow = document.createElement("style");
    slow.id = "look-slow";
    slow.textContent = ":root { --dur-grow: 20s !important; }";
    document.head.append(slow);
  });
  await act();
  await page.evaluate(() => {
    for (const a of document.getAnimations()) if (String(a.animationName ?? "").match(/strip|rise|drop|square|shape/)) a.pause();
  });
  const clip = await page.evaluate((s) => {
    const n = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length);
    if (!n) return null;
    const r = n.getBoundingClientRect();
    const x = Math.max(0, r.left - 30);
    const y = Math.max(0, r.top - 50);
    return { x, y, width: Math.min(1440 - x, r.width + 60), height: Math.min(900 - y, r.height + 100) };
  }, sel);
  for (let i = 0; i < 7; i += 1) {
    await page.evaluate((f) => {
      for (const a of document.getAnimations()) {
        if (a.playState !== "paused") continue;
        const d = Number(a.effect?.getComputedTiming().duration ?? 0);
        a.currentTime = d * f;
      }
    }, i / 6);
    await page.screenshot({ path: path.join(outDir, `${name}-${i + 1}.png`), ...(clip ? { clip } : {}) });
  }
  await page.evaluate(() => {
    for (const a of document.getAnimations()) if (a.playState === "paused") a.finish();
    window.setTimeout = window.__realTimeout;
    document.getElementById("look-slow")?.remove();
  });
  await wait(300);
};

await frames("02-mode-open", enter, "[data-sheet-tabs-host]");
check((await page.locator("[data-desk]").first().getAttribute("data-focus")) === "viewport", "double-click enters Viewport");
await page.mouse.move(700, 600);
await wait(300);
await fits("viewport");
await page.screenshot({ path: path.join(outDir, "03-viewport-strip.png") });
const blue = await page.evaluate(() => {
  const s = document.querySelector("[data-edit-crumbs]");
  const probe = document.createElement("i");
  probe.style.color = "var(--accent)";
  document.body.append(probe);
  const accent = getComputedStyle(probe).color;
  probe.remove();
  return { bg: getComputedStyle(s).backgroundColor, accent };
});
check(blue.bg === blue.accent, `the strip is the accent blue ${JSON.stringify(blue)}`);
await frames("04-mode-close", leave, "[data-sheet-tabs-host]");

// The dock search strip.
await frames("05-search-open", () => page.click("[data-open-command-line]:visible"), ".dock-search-host");
await page.keyboard.type("cam");
await wait(300);
await page.screenshot({ path: path.join(outDir, "06-search-open.png") });
await page.keyboard.press("Escape");
await page.keyboard.press("Escape");
await wait(400);
await page.click("[data-open-command-line]:visible");
await wait(500);
await frames("07-search-close", () => page.keyboard.press("Escape"), ".dock-search-host");

// Move plan and Title block take the same strip.
await enter();
await wait(400);
const move = page.locator("[data-move-plan]:visible").first();
if (await move.count()) {
  await move.click();
  await wait(400);
  await fits("move plan");
  await page.locator("[data-plan-lock]").first().hover().catch(() => {});
  await wait(200);
  await page.screenshot({ path: path.join(outDir, "09-move-plan-strip.png") });
} else console.log("note: no Move plan button on this Sheet");
await leave();
await wait(400);
await page.locator("[data-title-block]").first().dblclick({ force: true });
await wait(600);
await fits("title block");
await page.screenshot({ path: path.join(outDir, "08-title-block-strip.png") });
await leave();
await browser.close();
console.log(failures ? `${failures} failed` : "all ok");
process.exit(failures ? 1 : 0);
