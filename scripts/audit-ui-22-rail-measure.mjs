// UI audit 22: measures the right rail, More and the Project window against
// Rayon's density (docs/ui/rayon-parity-audit.md: 12 px UI type, 14 px
// titles, a 4 px grid, 28 px controls) and takes their pictures.
//
//   node scripts/audit-ui-22-rail-measure.mjs [out dir]   (after npm run site:build)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { serveSite } from "./lib/rail-fit-serve.mjs";
import { stateKit } from "./lib/rail-fit-states.mjs";

const out = process.argv[2] ?? "docs/ui/audit-ui/round-22";
mkdirSync(out, { recursive: true });
const site = await serveSite();
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());

/** Every visible text-bearing or control element under `root`: its font size, height and tag. */
async function measure(page, root) {
  return page.evaluate((sel) => {
    const host = document.querySelector(sel);
    if (!host) return { missing: sel };
    const rows = [];
    for (const el of host.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(el);
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const control = el.matches("input, select, button, textarea, [role=button], .pp-input, .pp-select");
      if (!own && !control) continue;
      rows.push({ tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 40), text: (el.textContent || "").trim().slice(0, 24), font: cs.fontSize, weight: cs.fontWeight, h: Math.round(r.height * 10) / 10, control });
    }
    const box = host.getBoundingClientRect();
    const cs = getComputedStyle(host);
    return { box: { x: box.x, y: box.y, w: box.width, h: box.height }, transition: cs.transition, animation: cs.animationName + " " + cs.animationDuration, rows };
  }, root);
}

function summary(name, m) {
  if (m.missing) return console.log(name, "missing", m.missing);
  const fonts = {};
  for (const r of m.rows) fonts[r.font] = (fonts[r.font] ?? 0) + 1;
  const heights = {};
  for (const r of m.rows.filter((x) => x.control)) heights[r.h] = (heights[r.h] ?? 0) + 1;
  console.log(`${name}: box ${Math.round(m.box.w)}x${Math.round(m.box.h)} fonts ${JSON.stringify(fonts)} controls ${JSON.stringify(heights)} motion ${m.transition} | ${m.animation}`);
  const odd = m.rows.filter((r) => !["12px", "11px", "14px"].includes(r.font) || (r.control && r.h > 8 && ![28, 24, 22, 20].includes(Math.round(r.h))));
  for (const r of odd.slice(0, 14)) console.log("   ", r.tag, r.cls, JSON.stringify(r.text), r.font, r.weight, r.h);
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${site.url}?reset`);
  await page.waitForSelector(".props-panel", { state: "attached" });
  await page.waitForTimeout(2000);
  const k = stateKit(page);
  await k.sheet("B1");
  summary("rail, nothing picked", await measure(page, ".props-panel"));
  await page.screenshot({ path: path.join(out, "d01-rail-nothing-picked-1440.png") });
  await page.locator('[data-rail-more="page"]').click();
  await k.settle(400);
  const more = await page.evaluate(() => { const el = document.querySelector("[data-rail-more-pop], .rail-more-pop, .rail-more"); return el ? (el.getAttribute("data-rail-more-pop") !== null ? "[data-rail-more-pop]" : "." + [...el.classList].join(".")) : null; });
  console.log("More selector", more);
  if (more) summary("More (page)", await measure(page, more));
  await page.screenshot({ path: path.join(out, "d02-more-page-1440.png") });
  await k.esc(1);
  await page.locator(".props-head .project-name").click();
  await k.settle(400);
  const win = (await page.locator(".rw-window:has([data-project-window])").count()) ? ".rw-backdrop:not([hidden]) .rw-window" : null;
  console.log("Project selector", win);
  if (win) summary("Project window", await measure(page, win));
  await page.screenshot({ path: path.join(out, "d03-project-window-1440.png") });
  await k.esc(1);
  await k.enterViewport();
  await k.device("C-1-02");
  summary("rail, camera picked", await measure(page, ".props-panel"));
  await page.screenshot({ path: path.join(out, "d04-rail-camera-1440.png") });
  await page.locator('[data-rail-more="device"]').click();
  await k.settle(400);
  if (more) summary("More (camera)", await measure(page, more));
  await page.screenshot({ path: path.join(out, "d05-more-camera-1440.png") });
  await page.close();
} finally {
  await browser.close();
  await site.stop();
}
