// UI audit 35: pressing a damaged job on the Projects page, then the Layers
// panel, at 1366 x 768, 1024 x 768 and 390 x 844.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder holding
// the Sample School (scripts/audit-ui-19-job.ts) and a damaged Broken/Broken.plt:
//   node scripts/audit-ui-35-look.mjs http://127.0.0.1:5935 docs/ui/audit-ui/round-35 [width height [only [prefix]]]
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768", only = "", prefix = ""] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-35-look.mjs <base url> <out dir> [width height [only [prefix]]]");
const width = Number(w);
const phone = width < 600;
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width, height: Number(h) }, hasTouch: phone, isMobile: phone });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name, clip) => page.screenshot({ path: `${outDir}/${prefix}${name}-${width}.png`, ...(clip ? { clip } : {}) });
const facts = { width, errors };
const want = (part) => !only || only.split(",").includes(part);
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const boxOf = (sel) => page.evaluate((s) => {
  const n = [...document.querySelectorAll(s)].find((x) => !x.hidden && x.checkVisibility());
  if (!n) return null;
  const r = n.getBoundingClientRect();
  return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), text: n.innerText.slice(0, 300) };
}, sel);

await gotoApp(page, baseUrl);
await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
await reloadApp(page);
await wait(800);

// Press the damaged row, keep the pointer on it, and see what says what.
if (want("damaged")) {
  const row = page.locator("[data-open-path*='Broken']").first();
  if (phone) await row.tap(); else { await row.hover(); await wait(900); await row.click(); }
  await wait(1200);
  if (!phone) { await page.mouse.move(0, 0); await row.hover().catch(() => {}); await wait(1200); }
  facts.damaged = {
    toast: await boxOf(".toast"),
    tip: await boxOf(".tooltip"),
    heading: await boxOf(".landing-title, [data-desk='empty'] h1, [data-desk='empty'] h2"),
    rowTip: await row.getAttribute("data-tip").catch(() => null),
    sideways: await sideways(),
  };
  await shot("a-damaged");
}

facts.sideways = await sideways();
console.log(JSON.stringify(facts, null, 1));
await browser.close();
