// BUILD-PLAN slice 10 leftovers look: on the built site (npm run site:build, serve dist-site), the Sample School.
// Open MDF's closet card on G02, set the rack to 18U and the switches to Meraki (dot, Use Plot's choice), see the
// page card list them, reload, Use Plot's choice on the rack, Ctrl+Z; then type a part number for UPS-1 (blank refused,
// 0 rack units refused, then Eaton 5PX1500RT2U at 3U), reload, and Use Plot's on it.
//   node scripts/closet-choices-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, jobs, openSheetTab } from "./lib/site-walk-kit.mjs";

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
const dots = async () => page.locator(".closet-card .cc-field.is-mine label").allTextContents();
const said = async () => (await page.locator(".closet-card [data-ce-tf-say]").textContent())?.trim();

// The phone desk has no page tabs: pick G02 at desk width, then go back to the phone width.
async function toG02() {
  const phone = Number(w) < 1000;
  if (phone) await page.setViewportSize({ width: 1440, height: 900 });
  await openSheetTab(page, "G2");
  if (phone) {
    await page.setViewportSize({ width: Number(w), height: Number(h) });
    await wait(800);
  }
}

async function openMdfCard() {
  await toG02();
  await page.keyboard.press("Escape");
  await wait(600);
  const hit = page.locator('[data-open-closet="closet-mdf"]').first();
  const box = await hit.boundingBox();
  if (!box) throw new Error("no MDF column on G02");
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 3);
  await page.waitForSelector(".closet-card", { timeout: 4000 });
  await wait(300);
}

async function reload() {
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openMdfCard();
  await page.selectOption(".closet-card [data-closet-rack]", "18");
  await wait(600);
  await page.selectOption(".closet-card [data-closet-switches]", "meraki");
  await wait(600);
  say("set by hand:", await dots());
  say("stored:", await stored());
  await shot("1-choices-set");
  await page.click(".closet-card [data-closet-done]");
  await wait(500);
  say("G02 page card:", await card());
  await shot("2-g02-card");
  await reload();
  await openMdfCard();
  say("after reload, set by hand:", await dots());
  await page.click('.closet-card [data-closet-plot="rack"]');
  await wait(600);
  say("after Use Plot's choice on rack:", await dots(), "rack reads", await page.inputValue(".closet-card [data-closet-rack]"));
  await page.click(".closet-card [data-closet-done]");
  await page.keyboard.press("Control+z");
  await wait(800);
  say("after Ctrl+Z, stored:", await stored());
  await openMdfCard();
  await row("UPS-1").locator("select[data-ce-model]").selectOption("__typed");
  await wait(300);
  await shot("3-typed-form");
  await page.fill('.closet-card [data-ce-tf="partNumber"]', "   ");
  await page.click(".closet-card [data-ce-tf-save]");
  await wait(300);
  say("blank part:", await said());
  await page.fill('.closet-card [data-ce-tf="partNumber"]', "5PX1500RT2U");
  await page.fill('.closet-card [data-ce-tf="units"]', "0");
  await page.click(".closet-card [data-ce-tf-save]");
  await wait(300);
  say("0 units:", await said());
  await shot("4-typed-refused");
  await page.fill('.closet-card [data-ce-tf="maker"]', "Eaton");
  await page.fill('.closet-card [data-ce-tf="description"]', "5PX UPS 1500VA");
  await page.fill('.closet-card [data-ce-tf="units"]', "3");
  await page.press('.closet-card [data-ce-tf="units"]', "Enter");
  await wait(800);
  say("card still open:", await page.locator(".closet-card").count(), "UPS-1 model:", await row("UPS-1").locator("select[data-ce-model] option:checked").textContent());
  await shot("5-typed-saved");
  await page.click(".closet-card [data-closet-done]");
  await wait(500);
  say("G02 page card:", await card());
  await shot("6-g02-typed");
  await reload();
  await toG02();
  await wait(800);
  say("after reload:", await card());
  await openMdfCard();
  await row("UPS-1").locator("[data-ce-reset]").click();
  await wait(700);
  say("after Use Plot's on UPS-1, stored:", await stored());
  await shot("7-ups-back");
  say("errors:", errors.length ? errors : "none");
} catch (error) {
  say("FAILED:", error.message);
  await shot("x-failed");
} finally {
  await browser.close();
}
