// Rayon parity 4 look (2026-10-03): the built site's chrome at 1440x900.
//   python3 -m http.server 8744 --directory dist-site
//   node scripts/rayon-parity-4-look.mjs http://localhost:8744 <shots dir> [--phone]
// Takes a picture of the desk, the bottom dock, the command bar with a tool
// armed, the page tabs and a left panel, and lists every visible chrome
// control whose text is not 12, 14 or 9 px or whose height is not 28 px.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openStencil } from "./lib/site-walk-kit.mjs";

const [base, outDir, flag] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/rayon-parity-4-look.mjs <base url> <shots dir> [--phone]");
mkdirSync(outDir, { recursive: true });
const phone = flag === "--phone";
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = (name, clip) => page.screenshot({ path: path.join(outDir, `${name}.png`), ...(clip ? { clip } : {}) });

await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);

/** Every visible chrome control and text run, with its size: the sheet's paper is left out. */
const measure = (label) =>
  page.evaluate((label) => {
    const out = [];
    const skip = (el) => el.closest("[data-viewport], .sheet-svg, svg.sheet, .paper, [data-sheet-canvas]");
    for (const el of document.querySelectorAll("button, input, select, [role=tab], .tab, label, span, a, h2, h3, p, li")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || skip(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const control = el.matches("button, input, select, [role=tab]");
      if (!own && !control) continue;
      const size = parseFloat(cs.fontSize);
      out.push({ label, tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 60), text: (el.textContent || el.value || el.getAttribute("aria-label") || "").trim().slice(0, 40), size, h: Math.round(r.height), y: Math.round(r.y), x: Math.round(r.x), font: cs.fontFamily.split(",")[0], control });
    }
    return out;
  }, label);

const rows = [];
const odd = (list) => list.filter((row) => (row.text && ![12, 14, 9].includes(row.size)) || (row.control && row.h !== 28 && row.h > 0));

await shot(phone ? "phone-desk" : "01-desk");
rows.push(...odd(await measure("desk")));
const dock = await page.locator(".tool-bar, [data-tool-bar], .dock").first().boundingBox().catch(() => null);
if (dock && !phone) await shot("02-dock", { x: Math.max(0, dock.x - 20), y: Math.max(0, dock.y - 60), width: Math.min(1440, dock.width + 40), height: Math.min(900 - Math.max(0, dock.y - 60), dock.height + 80) });

// The command bar with Line armed (L), then Esc.
await page.keyboard.press("l");
await page.waitForTimeout(200);
await page.keyboard.press("Enter");
await page.waitForTimeout(300);
await shot(phone ? "phone-line" : "03-line-armed");
rows.push(...odd(await measure("line armed")));
await page.keyboard.press("Escape");
await page.waitForTimeout(200);

// Page tabs: the strip across the bottom of the set.
const strip = await page.locator(".sheet-strip, [data-sheet-strip]").first().boundingBox().catch(() => null);
if (strip && !phone) await shot("04-page-tabs", { x: 0, y: Math.max(0, strip.y - 8), width: 1440, height: Math.min(900 - Math.max(0, strip.y - 8), strip.height + 16) });

// A left panel: Blocks.
await openStencil(page);
await page.waitForTimeout(300);
await shot(phone ? "phone-blocks" : "05-blocks-panel");
rows.push(...odd(await measure("blocks panel")));

// A Device picked: the right panel.
await page.keyboard.press("Escape");
const device = page.locator("[data-device-id]").first();
if (await device.count()) {
  await device.click({ force: true }).catch(() => {});
  await page.waitForTimeout(400);
  await shot(phone ? "phone-device" : "06-device-picked");
  rows.push(...odd(await measure("device picked")));
}
const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
writeFileSync(path.join(outDir, phone ? "phone-odd.json" : "odd.json"), JSON.stringify({ sideways, errors, rows }, null, 1));
console.log(`${rows.length} odd rows · sideways scroll: ${sideways} · page errors: ${errors.length}`);
await browser.close();
