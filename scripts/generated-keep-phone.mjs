// BUILD-PLAN slice 1 look at phone width (390 x 844) on the built site: a Text box on H02 from the phone's
// Tools, then ACP-1-01 deleted from B01 with the selection bar. H02 stays as a plain Sheet, the toast says
// so and fits the screen, and Undo puts the panel back.
//   node scripts/generated-keep-phone.mjs <base url> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, jobs, sheetOf, toastText, viewportMapper } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: false })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = (n) => page.screenshot({ path: path.join(outDir, `390-${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
const school = async () => (await jobs(page))[SCHOOL];
const facts = async (id) => {
  const s = sheetOf(await school(), id);
  return `${id}: ${s.kind ?? "gone"}, ${s.shapes?.length ?? 0} shapes`;
};
async function openSheet(id) {
  await page.locator('.phone-chip[data-phone-stop="sheets"]').first().click();
  await wait(400);
  await page.locator(`[data-open-sheet="${id}"]`).first().click();
  await wait(800);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheet("H2");
  await page.locator('[data-phone-stop="tools"]').first().click();
  await wait(300);
  await page.locator('.phone-tile[data-desk-tool="text"]').first().click();
  await wait(300);
  const vp = await viewportMapper(page);
  const at = vp.at(6, 4);
  await page.mouse.click(at.x, at.y);
  await wait(300);
  await page.keyboard.type("SITE NOTE ON H02");
  await page.keyboard.press("Escape");
  await wait(600);
  say("after note:", await facts("H2"));
  await shot("1-note-h02");
  // The phone's Device card has no Delete (the phone is the site kit), so the panel goes at the desk,
  // and the phone looks at what is left the moment after.
  await page.setViewportSize({ width: 1440, height: 900 });
  await wait(600);
  await page.click('[data-sheet-tab="B1"]');
  await wait(600);
  const acp = (await school()).devices.find((d) => d.name === "ACP-1-01");
  const frame = await page.locator("[data-viewport]").first().boundingBox();
  await page.mouse.dblclick(frame.x + 30, frame.y + frame.height - 30);
  await wait(500);
  const box = await page.locator(`[data-device-id="${acp.id}"][data-block-id]`).first().boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await wait(400);
  await page.locator('[data-sel-bar="delete"]').first().click();
  await wait(300);
  const ask = page.locator('button:has-text("Renumber")').first();
  if (await ask.isVisible().catch(() => false)) await ask.click();
  await page.setViewportSize({ width: 390, height: 844 });
  await wait(700);
  say("toast:", await toastText(page));
  const toast = await page.locator(".toast").first().boundingBox().catch(() => null);
  say("toast box:", toast ? `${Math.round(toast.x)}..${Math.round(toast.x + toast.width)} of 390` : "none");
  await shot("2-acp-deleted");
  say("after delete:", await facts("H2"), "|", await facts("H1"));
  await openSheet("H2");
  await shot("3-h02-kept");
  say("errors:", errors.length ? errors.join(" | ") : "none");
} finally {
  await browser.close();
}
