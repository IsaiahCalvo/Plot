// St John's gap 7 look: on the built site, open MDF's closet card on G02, pick the 25U floor cabinet, and see the rack elevation draw it.
//   node scripts/floor-cabinet-look.mjs <base url> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openSheetTab } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await page.waitForTimeout(1500);
  await openSheetTab(page, "G2");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600);
  const box = await page.locator('[data-open-closet="closet-mdf"]').first().boundingBox();
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 3);
  await page.waitForSelector(".closet-card", { timeout: 4000 });
  await page.screenshot({ path: path.join(outDir, "card.png") });
  console.log((await page.locator(".closet-card").innerText()).slice(0, 1500));
  const options = await page.locator(".closet-card select option").allTextContents();
  console.log("cabinet options:", options.filter((o) => /cabinet/i.test(o)));
  const select = page.locator(".closet-card select", { has: page.locator("option", { hasText: "25U floor cabinet" }) }).first();
  await select.selectOption({ label: "25U floor cabinet" });
  await page.waitForTimeout(1500);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, "g02-floor-cabinet.png") });
  console.log("Floor Cabinet on page:", await page.locator("text=Floor Cabinet, 25U").count());
} finally {
  console.log("errors:", errors);
  await browser.close();
}
