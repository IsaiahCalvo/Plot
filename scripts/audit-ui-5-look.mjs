// UI audit 5 look (docs/ui/audit-ui/ROUND-5.md), on the built site (npm run site:build, serve dist-site),
// the Sample School: Show on's Table row and its table button, the Drawing List panel's Pending RFIs
// typed in and printed on A03, and no sideways scroll at 390 wide.
//   node scripts/audit-ui-5-look.mjs <base url> <shots dir> [width height]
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
const shot = (name, locator) => (locator ?? page).screenshot({ path: path.join(outDir, `${w}-${name}.png`) });
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  check((await sideways()) <= 0, `no sideways page scroll at ${w} (${await sideways()} px)`);
  // At phone width the desk has no page tabs (Plot is a desktop app): the check there is no sideways scroll.
  if (Number(w) < 1000) await shot("phone");
  else await openSheetTab(page, "B1");
  if (Number(w) >= 1000) {
    // Show on: every row that is a table carries the table button, the Table row too.
    const id = await page.evaluate(() => [...document.querySelectorAll("[data-device-id] .tb-name")].find((el) => el.textContent?.trim() === "CR-1-01")?.closest("[data-device-id]")?.getAttribute("data-device-id") ?? "");
    const box = await page.locator(`.device-mark[data-device-id="${id}"]`).first().boundingBox();
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    await wait(800);
    const rows = await page.locator("[data-pp-sect='show-on'] .pp-row").evaluateAll((all) => all.map((row) => ({ label: row.querySelector(".pp-label")?.textContent?.trim(), table: Boolean(row.querySelector("[data-show-table]")) })));
    console.log("Show on:", JSON.stringify(rows));
    const table = rows.filter((row) => row.label === "Table");
    check(table.length > 0 && table.every((row) => row.table), "each Table row has the table button");
    const sect = page.locator("[data-pp-sect='show-on']");
    await sect.scrollIntoViewIfNeeded();
    await shot("d01-show-on-table", sect);
    await page.locator("[data-pp-sect='show-on'] [data-show-kind='table'] [data-show-table]").first().click();
    await wait(1200);
    check(await page.locator(".sc-grid").first().isVisible().catch(() => false), "the Table row's button opens its grid");
    await page.keyboard.press("Escape");
    await wait(300);
  }

  // The Pending RFIs: type one on the Drawing List panel, see it on A03.
  if (Number(w) < 1000) throw new Error("phone");
  await openSheetTab(page, "A3");
  await page.keyboard.press("Escape");
  await wait(600);
  const rfi = page.locator("[data-pp-sect='front-rfi']");
  check(await rfi.isVisible().catch(() => false), "the Drawing List panel has a Pending RFIs section");
  await page.locator('[data-pp-edit="front-rfi-gc"][data-rfi-new]').fill("112");
  await page.locator('[data-pp-edit="front-rfi-se"][data-rfi-new]').fill("7");
  const words = page.locator('[data-pp-edit="front-rfi-description"][data-rfi-new]');
  await words.fill("Ceiling height at the Gym doors");
  await words.press("Enter");
  await wait(1000);
  check((await page.locator('[data-pp-edit="front-rfi-description"]:not([data-rfi-new])').count()) === 1, "Enter adds RFI 1 and a new empty row");
  const printed = await page.evaluate(() => [...document.querySelectorAll("[data-desk] text")].some((t) => t.textContent?.includes("Ceiling height at the Gym doors")));
  check(printed, "A03's Pending RFI Log prints it");
  await page.locator("[data-pp-sect='front-rfi']").scrollIntoViewIfNeeded();
  await shot("d02-pending-rfis-panel", page.locator("[data-pp-sect='front-rfi']"));
  await shot("d03-a03");
  await page.locator('[data-front-rfi-remove="0"]').click();
  await wait(800);
  check((await page.locator('[data-pp-edit="front-rfi-description"]:not([data-rfi-new])').count()) === 0, "Remove takes it off");
  await page.keyboard.press("Control+z");
  await wait(800);
  check((await page.locator('[data-pp-edit="front-rfi-description"]:not([data-rfi-new])').count()) === 1, "Undo puts it back");
  check((await sideways()) <= 0, `still no sideways scroll at ${w}`);
} catch (error) {
  if (error.message !== "phone") {
    failures += 1;
    console.log("FAIL", error.message.split("\n")[0]);
    await shot("failed");
  }
}
console.log("errors:", JSON.stringify(errors));
check(errors.length === 0, "no errors in the console");
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
