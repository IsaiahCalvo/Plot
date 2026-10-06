// UI audit 6 look (docs/ui/audit-ui/ROUND-6.md), on the built site (npm run site:build, serve dist-site),
// the Sample School: the Views button by the page tabs and the whole scale word in the bottom strip, the
// split and whole-set views, the whole set's page names, the Pending RFIs' growing field, the edit-mode tab,
// and no sideways scroll at 390 wide.
//   node scripts/audit-ui-6-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openSheetTab } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const shot = (name, opts = {}) => page.screenshot({ path: path.join(outDir, `${name}.png`), ...opts });
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function pickView(label) {
  await page.click("[data-split-menu]");
  await wait(200);
  await page.click(`.canvas-menu .menu-item:has-text("${label}")`);
  await wait(1500);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  check((await sideways()) <= 0, `no sideways page scroll at ${w} (${await sideways()} px)`);
  if (Number(w) < 1000) {
    await shot("d09-phone-390");
    throw new Error("phone");
  }
  await openSheetTab(page, "B1");
  await wait(800);

  // 1. The bottom strip shows the whole scale word; the Views button sits at the end of the tab card.
  const strip = await page.evaluate(() => {
    const word = document.querySelector("[data-scale-word]");
    const views = document.querySelector("[data-split-menu]");
    return {
      word: word?.textContent ?? "",
      cut: word ? word.scrollWidth - word.clientWidth : -1,
      inStrip: Boolean(document.querySelector("[data-bottom-strip] [data-split-menu]")),
      inRail: Boolean(views?.closest("[data-sheet-tab-rail]")),
    };
  });
  check(strip.cut <= 0, `the scale word shows whole: "${strip.word}" (cut ${strip.cut} px)`);
  check(strip.inRail && !strip.inStrip, "the Views button sits in the tab card, not the bottom strip");
  const rail = await page.locator("[data-sheet-tab-rail]").boundingBox();
  if (rail) await shot("d01-tabs-and-views", { clip: { x: rail.x - 4, y: rail.y - 4, width: rail.width + 8, height: rail.height + 8 } });
  const strip2 = await page.locator("[data-bottom-strip]").boundingBox();
  if (strip2) await shot("d02-bottom-strip", { clip: { x: strip2.x - 4, y: strip2.y - 4, width: strip2.width + 8, height: strip2.height + 8 } });
  await page.click("[data-split-menu]");
  await wait(250);
  const menu = await page.evaluate(() => {
    const m = document.querySelector(".canvas-menu")?.getBoundingClientRect();
    const b = document.querySelector("[data-split-menu]")?.getBoundingClientRect();
    return m && b ? { below: m.top >= b.bottom - 1, rows: document.querySelectorAll(".canvas-menu .menu-item").length } : null;
  });
  check(Boolean(menu?.below && menu.rows >= 4), `the Views menu opens under the button (${JSON.stringify(menu)})`);
  await shot("d03-views-menu", { clip: { x: 0, y: 0, width: 1100, height: 320 } });
  await page.keyboard.press("Escape");
  await wait(200);

  // 2. Split left and right: the dock and the tabs in a half pane, the paper heights.
  await pickView("Split left and right");
  const split = await page.evaluate(() => {
    const pane = document.querySelector('[data-split-pane="0"]')?.getBoundingClientRect();
    const dock = document.querySelector("[data-dock]")?.getBoundingClientRect();
    const rail = document.querySelector("[data-sheet-tab-rail]")?.getBoundingClientRect();
    const papers = [...document.querySelectorAll("[data-split-pane]")].map((el) => Math.round(el.getBoundingClientRect().top));
    return { pane: pane && Math.round(pane.right), dock: dock && [Math.round(dock.left), Math.round(dock.right)], rail: rail && Math.round(rail.right), papers };
  });
  console.log("split:", JSON.stringify(split));
  check(Boolean(split.dock && split.pane && split.dock[1] <= split.pane), "the draw dock fits the left pane (views-polish helper)");
  await shot("d04-split");

  // 3. The whole set, one column then the grid: each page's name sits nearer its own page than the one above.
  for (const [arrange, label] of [["column", "Whole set: one column"], ["grid", "Whole set: grid"]]) {
    await pickView(label);
    await wait(2500);
    await shot(`d05-whole-set-${arrange}`);
    const gaps = await page.evaluate(() => {
      const pages = new Map([...document.querySelectorAll("[data-ws-page]")].map((el) => [el.dataset.wsPage, el.getBoundingClientRect()]));
      const all = [...pages.values()];
      const out = [];
      for (const label of document.querySelectorAll(".ws-label:not([hidden])")) {
        if (label.classList.contains("is-inside")) { out.push({ id: label.dataset.wsLabel, inside: true }); continue; }
        const l = label.getBoundingClientRect();
        const own = pages.get(label.dataset.wsLabel);
        const above = all.filter((r) => r.bottom <= l.top + 1 && r.right > l.left && r.left < l.right).sort((a, b) => b.bottom - a.bottom)[0];
        out.push({ id: label.dataset.wsLabel, toOwn: own ? Math.round(own.top - l.bottom) : null, toAbove: above ? Math.round(l.top - above.bottom) : null });
      }
      const blank = [...document.querySelectorAll("[data-ws-page]")].filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && !el.querySelector(".paper-slot, .ws-thumb, canvas, img"); }).length;
      return { labels: out, blank };
    });
    console.log(`${arrange}:`, JSON.stringify(gaps));
    const near = gaps.labels.filter((g) => g.toAbove !== null && g.toAbove !== undefined);
    check(near.every((g) => g.toAbove > g.toOwn), `${arrange}: every name sits nearer its own page`);
  }
  await pickView("One view");
  await wait(800);

  // 4. The Pending RFIs: a long RFI grows its field, Enter adds it, and A03 prints it on one line.
  await openSheetTab(page, "A3");
  await page.keyboard.press("Escape");
  await wait(600);
  const long = "Confirm the ceiling height over the Gym doors before we hang the card readers and the door contacts";
  await page.locator('[data-pp-edit="front-rfi-gc"][data-rfi-new]').fill("112");
  await page.locator('[data-pp-edit="front-rfi-se"][data-rfi-new]').fill("7");
  const words = page.locator('[data-pp-edit="front-rfi-description"][data-rfi-new]');
  const before = (await words.boundingBox())?.height ?? 0;
  await words.click();
  await page.keyboard.type(long);
  await wait(200);
  const grown = await words.boundingBox();
  check(Boolean(grown && grown.height > before + 8 && grown.width > 200), `the words field grows as you type (${Math.round(before)} -> ${Math.round(grown?.height ?? 0)} px tall, ${Math.round(grown?.width ?? 0)} px wide)`);
  const rfiBox = page.locator("[data-pp-sect='front-rfi']");
  await rfiBox.scrollIntoViewIfNeeded();
  await shot("d06-rfi-growing", { clip: await rfiBox.boundingBox() });
  await page.keyboard.press("Enter");
  await wait(1000);
  const saved = await page.locator('[data-pp-edit="front-rfi-description"]:not([data-rfi-new])').count();
  check(saved === 1, "Enter adds the RFI");
  const printed = await page.evaluate((w) => [...document.querySelectorAll("[data-desk] text")].some((t) => t.textContent?.includes(w.slice(0, 30))), long);
  check(printed, "A03's Pending RFI Log prints it");
  await page.keyboard.press("Control+z");
  await wait(600);

  // 5. The mode strip under the tab card: double-click B01's plan.
  await openSheetTab(page, "B1");
  await wait(800);
  const frame = await page.locator("[data-desk] .viewport-edge").first().boundingBox().catch(() => null);
  if (frame) {
    await page.mouse.dblclick(frame.x + frame.width * 0.15, frame.y + frame.height * 0.85);
    await wait(900);
    const bar = await page.evaluate(() => {
      const el = document.querySelector(".mode-strip");
      const dock = document.querySelector("[data-sheet-tab-rail]");
      const b = el?.getBoundingClientRect();
      const d = dock?.getBoundingClientRect();
      return b && d ? { text: el.textContent?.replace(/\s+/g, " ").trim(), h: Math.round(b.height), hangsUnderTabs: Math.abs(b.top - d.bottom) <= 2 } : null;
    });
    console.log("edit bar:", JSON.stringify(bar));
    check(Boolean(bar?.sitsOnDock), "the edit-mode tab sits on the dock's top edge");
    await shot("d07-edit-mode-tab", { clip: { x: 200, y: 700, width: 900, height: 200 } });
    await page.keyboard.press("Escape");
    await wait(500);
  } else check(false, "found B01's viewport frame");
} catch (error) {
  if (String(error?.message) !== "phone") {
    console.log("FAIL", error?.message ?? error);
    failures += 1;
  }
}
check(errors.length === 0, `no console errors (${errors.join(" | ")})`);
await browser.close();
process.exit(failures ? 1 : 0);
