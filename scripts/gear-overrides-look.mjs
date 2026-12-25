// BUILD-PLAN slice 10 look: on the built site (npm run site:build, serve dist-site), the Sample School at 1440 x 900.
// Double-click MDF's column on G02, set its network gear By EDC, swap UPS-1, mark PDU-1 by others, add a fiber
// enclosure; the page card lists the three; add a door on B01; G02 still shows all three; reload keeps them.
//   node scripts/gear-overrides-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, jobs, openSheetTab, openStencil, viewportCenter } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${w}-${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
const stored = async () => Object.keys((await jobs(page))[SCHOOL]?.overrides ?? {});
const card = async () => page.locator("[data-page-card] .pc-change-words").allTextContents();
const row = (tag) => page.locator(".closet-card tr", { has: page.locator(`th span:text-is("${tag}")`) });

async function openMdfCard() {
  await openSheetTab(page, "G2");
  await page.keyboard.press("Escape");
  await wait(600);
  const hit = page.locator('[data-open-closet="closet-mdf"]').first();
  const box = await hit.boundingBox();
  if (!box) throw new Error("no MDF column on G02");
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 3);
  await page.waitForSelector(".closet-card", { timeout: 4000 });
  await wait(300);
}

async function placeDoor() {
  await openSheetTab(page, "B1");
  await page.keyboard.press("Escape");
  await openStencil(page);
  await page.locator('.tile[data-block-id="block-cr"] >> visible=true').first().click();
  await wait(200);
  const c = await viewportCenter(page);
  await page.mouse.click(c.x - 60, c.y + 40);
  await wait(900);
  await page.keyboard.press("Escape");
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openMdfCard();
  await shot("1-mdf-card");
  await page.selectOption(".closet-card [data-closet-network]", "edc");
  await wait(700);
  await row("UPS-1").locator("select[data-ce-model]").selectOption("UPS3000");
  await wait(700);
  await row("PDU-1").locator("input[data-ce-by]").check();
  await wait(700);
  await page.selectOption(".closet-card [data-ce-add]", "FE");
  await page.click(".closet-card [data-ce-add-go]");
  await wait(900);
  say("card rows:", await page.locator(".closet-card tbody th span").allTextContents());
  say("dots in table:", await page.locator(".closet-card tbody .ov-dot").count());
  await shot("2-mdf-card-changed");
  await page.click(".closet-card [data-closet-done]");
  await wait(500);
  say("G02 page card:", await card());
  await shot("3-g02-changed");
  say("stored:", await stored());
  const devices = (await jobs(page))[SCHOOL]?.devices.length;
  await placeDoor();
  say("devices before/after door:", devices, (await jobs(page))[SCHOOL]?.devices.length);
  await openSheetTab(page, "G2");
  await wait(800);
  say("G02 page card after door:", await card());
  await shot("4-g02-after-door");
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheetTab(page, "G2");
  await wait(800);
  say("G02 page card after reload:", await card());
  await openMdfCard();
  await row("PDU-1").locator("[data-ce-reset]").click();
  await wait(700);
  say("after Use Plot's on PDU-1, stored:", await stored());
  await row("ACP-1-01").locator("[data-ce-hide]").click({ force: true, trial: true }).catch(() => say("ACP hide is off, as it should be"));
  await shot("5-mdf-card-after-reset");
  await page.keyboard.press("Escape");
  await openSheetTab(page, "G1");
  await wait(800);
  await shot("6-g01");
  say("errors:", errors.length ? errors : "none");
} catch (error) {
  say("FAILED:", error.message);
  await shot("x-failed");
} finally {
  await browser.close();
}
