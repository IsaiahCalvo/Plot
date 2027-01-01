// BUILD-PLAN slice 13 look (page-states.md): on the built site (npm run site:build, serve dist-site), the Sample School.
// Lock C01, add a camera on B01, see C01 keep its drawing and say "Out of date" on its tab and card,
// Compare clouds the change, reload, Issue warns and offers "Lock the pages that went out",
// Update takes Plot's drawing, Undo, then Detach turns C01 into Shapes.
//   node scripts/page-states-look.mjs <base url> <shots dir> [width height]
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
const phone = Number(w) < 700;
const riserSvg = () => page.evaluate(() => document.querySelector("[data-viewport-world] .riser-sheet")?.innerHTML.length ?? 0);
const cardText = () => page.evaluate(() => document.querySelector("[data-pc-state]")?.textContent?.replace(/\s+/g, " ").trim() ?? "(no state block)");
const tab = () => page.evaluate(() => {
  const t = document.querySelector('[data-sheet-tab="C1"]');
  return t ? `${t.dataset.locked ?? "live"} · ${t.dataset.tip}` : "(no tab)";
});
const devices = async () => (await jobs(page))[SCHOOL]?.devices?.length ?? 0;

async function card() {
  // On a phone the card is in the properties drawer.
  if (!phone) return;
  if (await page.locator("[data-pc-state]:visible").count()) return;
  await page.locator('.phone-bottom [data-phone-stop="layers"]').first().click().catch(() => say("no layers stop"));
  await wait(400);
  await page.locator('[data-phone-pane="props"]').first().click().catch(() => say("no props tab"));
  await wait(500);
}

/** The phone opens a Sheet from its Sheets stop; the desk from its tab. */
async function openSheet(id) {
  if (!phone) return openSheetTab(page, id);
  await page.locator('.phone-chip[data-phone-stop="sheets"]').first().click();
  await wait(400);
  await page.locator(`[data-open-sheet="${id}"]`).first().click();
  await wait(800);
}

async function click(selector, what) {
  const node = page.locator(selector).first();
  if (!(await node.isVisible().catch(() => false))) return say(`no ${what}`), false;
  await node.click();
  await wait(900);
  return true;
}

async function addCamera() {
  // The phone is the site kit: the camera goes in at the desk, and the phone looks after.
  if (phone) await page.setViewportSize({ width: 1440, height: 900 });
  await wait(400);
  await openSheetTab(page, "B1");
  await page.keyboard.press("Escape");
  await openStencil(page);
  const tile = page.locator('.cat[data-cat="cameras"] .tile:visible').first();
  const from = await tile.boundingBox();
  const to = await viewportCenter(page);
  if (!from || !to) return say("no camera tile or plan");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 40, to.y + 30, { steps: 12 });
  await page.mouse.up();
  await wait(1200);
  await page.keyboard.press("Escape");
  if (phone) await page.setViewportSize({ width: Number(w), height: Number(h) });
  await wait(400);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheet("C1");
  await page.keyboard.press("Escape");
  await card();
  say("1 live card:", await cardText());
  await shot("1-c01-live");
  await click("[data-pc-lock]", "Lock button");
  say("2 locked card:", await cardText(), "| tab:", await tab());
  const before = await riserSvg();
  await shot("2-c01-locked");
  // A wall layout locks the same way; its Compare marks new words and boxes in red.
  await openSheet("G2");
  await card();
  await click("[data-pc-lock]", "Lock button on G02");
  const n0 = await devices();
  await addCamera();
  say("3 devices", n0, "->", await devices());
  await openSheet("G2");
  await card();
  say("3b G02 card:", await cardText());
  if (await click("[data-pc-compare]", "Compare on G02")) {
    say("3c G02 compare: red marks", await page.locator("[data-cmp-new]").count());
    await shot("2b-g02-compare");
    await click("[data-pc-compare]", "Stop comparing on G02");
  }
  await openSheet("C1");
  await page.keyboard.press("Escape");
  await card();
  say("4 after camera: riser svg same size:", before === (await riserSvg()), "| card:", await cardText(), "| tab:", await tab());
  await shot("3-c01-out-of-date");
  await click("[data-pc-compare]", "Compare button");
  say("5 compare: clouds", await page.locator("[data-cmp-cloud]").count(), "red marks", await page.locator("[data-cmp-new]").count(), "|", await cardText());
  await shot("4-c01-compare");
  await click("[data-pc-compare]", "Stop comparing");
  say("6 compare off: clouds", await page.locator("[data-cmp-cloud]").count());
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheet("C1");
  say("7 after reload tab:", await tab());
  await page.keyboard.press("Escape");
  await page.locator("button:has-text('Issue')").first().click().catch(() => say("no Issue button"));
  await page.waitForSelector("[data-print-dialog]", { timeout: 10000 }).catch(() => say("no Issue dialog"));
  await wait(600);
  const warn = await page.evaluate(() => [...document.querySelectorAll("[data-print-set-list] li")].map((li) => li.textContent.trim()).filter((t) => /locked/.test(t)));
  say("8 Issue warning:", warn, "| lock box:", await page.locator("[data-print-lock-out]").count(), await page.evaluate(() => document.querySelector(".print-lock-out label")?.textContent?.trim()));
  await page.locator(".print-lock-out").scrollIntoViewIfNeeded().catch(() => {});
  await shot("5-issue");
  await page.keyboard.press("Escape");
  await wait(500);
  await openSheet("C1");
  await card();
  await click("[data-pc-update]", "Update button");
  say("9 updated: card", await cardText(), "| tab:", await tab(), "| riser changed:", before !== (await riserSvg()));
  await shot("6-c01-updated");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  await wait(900);
  say("10 undo: tab", await tab());
  await card();
  await click("[data-pc-detach]", "Detach button");
  const shapes = await page.locator("[data-viewport-world] [data-shape-id]").count();
  const c1 = (await jobs(page))[SCHOOL]?.sections.flatMap((s) => s.sheets).filter((s) => s.id.startsWith("C"));
  say("11 detached: shapes on desk", shapes, "| C sheets", c1?.map((s) => `${s.id}:${s.kind}:${s.shapes.length}`).join(" "), "| riser svg", await riserSvg());
  await shot("7-c01-detached");
} catch (error) {
  say("FAILED:", error.message.split("\n")[0]);
  await shot("x-failed");
} finally {
  say("errors:", errors.length ? errors : "none");
  await browser.close();
}
