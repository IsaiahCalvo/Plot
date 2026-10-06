// BUILD-PLAN slice 11 look: panel port and supply overrides on the built site (npm run site:build, serve
// dist-site), the Sample School. Pick CR-1-02 on B01 and move it to Reader 1 on board B from its Port field;
// its Lands on, its Show on link to H02, H02's page card, I01 and the ACP follow; a clash with CR-1-03 shows
// in the ACP's checks; reload keeps the pick; Use Plot's port and Ctrl+Z; a supply swapped and a board added.
//   node scripts/panel-overrides-look.mjs <base url> <shots dir> [width height]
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
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-panel-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
let failures = 0;
const check = (ok, what) => {
  say(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const stored = async () => Object.keys((await jobs(page))[SCHOOL]?.overrides ?? {}).filter((key) => key.startsWith("panel/"));
const panelText = () => page.locator("[data-pp-sect='panel']").innerText().catch(() => "");
const idOf = (tag) => page.evaluate((t) => [...document.querySelectorAll("[data-device-id] .tb-name")].find((el) => el.textContent?.trim() === t)?.closest("[data-device-id]")?.getAttribute("data-device-id") ?? "", tag);

async function pick(tag) {
  await openSheetTab(page, "B1");
  const id = await idOf(tag);
  const box = await page.locator(`.device-mark[data-device-id="${id}"]`).first().boundingBox();
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await wait(700);
}

async function choose(selector, value) {
  const field = page.locator(selector).first();
  await field.scrollIntoViewIfNeeded();
  await field.selectOption(value);
  await wait(1000);
}

async function start() {
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await start();
  await pick("CR-1-02");
  say("CR-1-02 panel before:", (await panelText()).replace(/\s+/g, " "));
  check((await panelText()).includes("Plot's pick: Reader 2 on board A"), "CR-1-02's Port field shows Plot's pick, Reader 2 on board A");
  await shot("cr102-before");
  await choose("[data-panel-hand='port']", "B|1");
  const after = (await panelText()).replace(/\s+/g, " ");
  say("CR-1-02 panel after:", after);
  check(after.includes("ACP-1-01, Reader 1"), "Lands on reads ACP-1-01, Reader 1");
  check((await page.locator("[data-pp-sect='panel'] .ov-dot").count()) > 0, "the Port field wears the dot");
  check((await stored()).length === 1, `one panel change is stored (${await stored()})`);
  const showOn = await page.locator("[data-pp-sect='show-on'] [data-show-kind='panel'] .so-link").innerText().catch(() => "");
  check(/Board B, Reader 1/.test(showOn), `Show on reads ${showOn.replace(/\s+/g, " ")}`);
  await shot("cr102-moved");
  await page.locator("[data-pp-sect='show-on'] [data-show-kind='panel'] .so-link").first().click();
  await wait(1200);
  await shot("h02-picked");
  // The page card shows with nothing picked.
  await page.keyboard.press("Escape");
  await wait(500);
  const card = await page.locator("[data-page-card] .pc-change-words").allTextContents();
  check(card.some((t) => t.includes("Moved door: CR-1-02 (Exterior door 1) to Reader 1 on board B")), `H02's card lists the move (${card})`);
  await shot("h02");
  await openSheetTab(page, "I1");
  const i01 = await page.locator("[data-desk]").innerText().catch(() => "");
  const svg = await page.locator("[data-desk]").innerHTML();
  check(svg.includes("Reader 1 IN1") || i01.includes("Reader 1 IN1"), "I01 lands Exterior door 1 on Reader 1, inputs 1 and 2");
  await shot("i01");

  // A clash: CR-1-03 picked onto Reader 1 on board B first, then CR-1-02 again.
  await pick("CR-1-02");
  await choose("[data-panel-hand='port']", "");
  await pick("CR-1-03");
  await choose("[data-panel-hand='port']", "B|1");
  await pick("CR-1-02");
  await choose("[data-panel-hand='port']", "B|1");
  await pick("ACP-1-01");
  const acp = (await panelText()).replace(/\s+/g, " ");
  say("ACP-1-01 panel:", acp);
  check(acp.includes("1 to fix"), "the ACP says 1 to fix");
  await shot("acp-clash");
  await page.reload();
  await start();
  check((await stored()).length === 2, `after reload both picks are kept (${(await stored()).length})`);
  await pick("CR-1-02");
  await page.locator("[data-pp-sect='panel'] [data-pc-reset]").first().click();
  await wait(1000);
  check((await stored()).length === 1, "Use Plot's port drops CR-1-02's pick");
  await page.keyboard.press("Control+z");
  await wait(1000);
  check((await stored()).length === 2, "Ctrl+Z puts it back");

  // A supply and a board from the ACP's panel.
  await pick("ACP-1-01");
  await choose("[data-panel-hand='supply']", "FPO250-M8");
  await choose("[data-panel-hand='add']", "MR52");
  const acp2 = (await panelText()).replace(/\s+/g, " ");
  say("ACP-1-01 panel after supply and board:", acp2);
  check(acp2.includes("Added board: D (MR52)") && acp2.includes("FPO250-M8"), "the ACP lists the new supply and board D");
  await shot("acp-supply-board");
  await openSheetTab(page, "H2");
  await shot("h02-after");
} catch (error) {
  say("walk stopped:", error.message);
  failures += 1;
  await shot("x-stopped").catch(() => {});
}
say("errors:", errors.length ? errors : "none");
say(failures ? `${failures} FAILED` : "all ok");
await browser.close();
