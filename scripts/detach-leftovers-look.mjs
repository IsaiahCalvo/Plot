// Slice 13 and 19 leftovers on the built site (npm run site:build, serve dist-site), the Sample School:
// the cover, Legend, Drawing List and Patching Schedule lock and detach; a detached detail page keeps
// Calibri and its italics; a picture on a detail page stays a picture; a turned label picks along its
// turned box. Tries to break it: Undo, Redo, reload, a click beside a turned label, Compare on the list.
//   node scripts/detach-leftovers-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL, viewportMapper } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/detach-leftovers-look.mjs <base url> <shots dir> [width height]");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-detach-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const toast = () => page.locator(".toast").first().textContent().then((t) => t?.trim() ?? "").catch(() => "");
const sheetIn = async (id) => (await jobs(page))[SCHOOL]?.sections.flatMap((s) => s.sheets).find((s) => s.id === id);
const card = () => page.evaluate(() => document.querySelector("[data-page-card]")?.textContent?.replace(/\s+/g, " ").trim() ?? "");
const open = (id) => openSheetTab(page, id);
const picked = () => page.evaluate(() => document.querySelectorAll("[data-viewport-world] .is-selected").length);

async function detach(id) {
  await open(id);
  const button = page.locator("[data-pc-detach]").first();
  check(await button.isVisible(), `${id} offers Detach on its card`);
  await button.click();
  await wait(1400);
  const sheet = await sheetIn(id);
  check(!sheet?.generated && Boolean(sheet?.detachedFrom), `${id} is your own Sheet now (${sheet?.shapes?.length} Shapes, from ${sheet?.detachedFrom?.recipe})`);
  return sheet;
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  const { default: front } = await import("./detach-leftovers-front.mjs");
  await front({ page, check, shot, wait, toast, sheetIn, card, open, picked, detach });
  const { default: words } = await import("./detach-leftovers-words.mjs");
  await words({ page, check, shot, wait, toast, sheetIn, card, open, picked, detach, viewportMapper });
} catch (error) {
  console.log("FAIL", error.message);
  failures += 1;
  await shot("error").catch(() => {});
}
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
