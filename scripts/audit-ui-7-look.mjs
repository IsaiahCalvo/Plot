// UI audit 7 look (docs/ui/audit-ui/ROUND-7.md), on the built site (npm run site:build, serve dist-site),
// the Sample School: the selection bar clear of page words on H02, I01 and G02, the split view's dock,
// tabs and paper heights, the whole set's last row against the dock, drafts, the Print panel, and no
// sideways scroll at 390 wide.
//   node scripts/audit-ui-7-look.mjs <base url> <shots dir> [width height]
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

/** Page words (SVG or HTML text on the paper, outside the pick) the selection bar covers. */
const barCovers = () => page.evaluate(() => {
  const bar = document.querySelector("[data-selection-bar]:not([hidden])");
  if (!bar) return null;
  const b = bar.getBoundingClientRect();
  const hits = [...document.querySelectorAll("[data-desk] .detail-sheet text, [data-desk] .detail-sheet .ds-text")]
    .filter((t) => {
      const r = t.getBoundingClientRect();
      return r.width > 0 && r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom;
    })
    .map((t) => t.textContent.trim())
    .filter(Boolean);
  return { top: Math.round(b.top), bottom: Math.round(b.bottom), hits };
});


try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  check((await sideways()) <= 0, `no sideways page scroll at ${w} (${await sideways()} px)`);
  if (Number(w) < 1000) {
    await shot("d09-phone-390");
    throw new Error("phone");
  }
  await import("./audit-ui-7-steps.mjs").then((m) => m.run({ page, wait, check, shot, barCovers, openSheetTab }));
} catch (error) {
  if (error.message !== "phone") {
    console.log("FAIL", error.message);
    failures += 1;
  }
}
check(errors.length === 0, `no console errors (${errors.join(" | ")})`);
await browser.close();
process.exit(failures ? 1 : 0);
