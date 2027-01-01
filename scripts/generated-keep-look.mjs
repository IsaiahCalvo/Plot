// BUILD-PLAN slice 1 look: on the built site (npm run site:build, serve dist-site), the Sample School at a
// given size. A Text box on G03, then delete IDF 1 in the Closets pane: G03 stays as a plain Sheet with the
// note and a toast says so; Ctrl+Z puts the closet back, Ctrl+Y keeps it again. Then a note on H02 and
// ACP-1-01 deleted from B01. Then Duplicate sheet on C01 is refused in words.
//   node scripts/generated-keep-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { enterViewport } from "./bughunt-8-kit.mjs";
import { SCHOOL, jobs, openSheetTab, sheetOf, toastText, viewportMapper } from "./lib/site-walk-kit.mjs";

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
const school = async () => (await jobs(page))[SCHOOL];
const facts = async (id) => {
  const s = sheetOf(await school(), id);
  return `${id}: ${s.kind ?? "gone"}, ${s.shapes?.length ?? 0} shapes`;
};
// The toast can be replaced fast; poll for the words for a moment.
const toastWith = async (word, ms = 2500) => {
  for (let t = 0; t < ms; t += 100) {
    const text = await toastText(page);
    if (text.includes(word)) return text;
    await wait(100);
  }
  return `(no toast with "${word}": ${await toastText(page)})`;
};

async function note(sheetId, text) {
  await openSheetTab(page, sheetId);
  await page.keyboard.press("t");
  await wait(150);
  await page.keyboard.press("Enter");
  await wait(250);
  const vp = await viewportMapper(page);
  const at = vp.at(4, 3);
  await page.mouse.click(at.x, at.y);
  await wait(300);
  await page.keyboard.type(text);
  await page.keyboard.press("Escape");
  await wait(300);
  await page.keyboard.press("Escape");
  await wait(500);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await note("G3", "HAND NOTE ON G03");
  say("after note:", await facts("G3"));
  await shot("1-note-g03");
  const phone = Number(w) < 700;
  await page.locator('.icon-rail [data-left-panel="closets"]').first().click().catch(() => say("no closets rail button"));
  await wait(400);
  const del = page.locator('[data-cl-delete="closet-idf1"]').first();
  if (await del.isVisible().catch(() => false)) await del.click();
  else say("Delete IDF 1 button not visible", phone ? "(phone)" : "");
  say("toast:", await toastWith("gone"));
  await shot("2-idf1-deleted");
  say("after delete:", await facts("G3"), "|", await facts("C1"));
  await page.keyboard.press("Escape");
  await openSheetTab(page, "G3").catch(() => say("no G3 tab"));
  await shot("3-g03-kept");
  await page.locator(".desk-canvas, [data-desk]").first().click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press("Control+z");
  await wait(800);
  say("after undo:", await facts("G3"), "| closets:", (await school()).closets.map((c) => c.name).join(", "));
  await page.keyboard.press("Control+y");
  say("redo toast:", await toastWith("gone"));
  say("after redo:", await facts("G3"));
  await page.keyboard.press("Control+z");
  await wait(800);
  await note("H2", "HAND NOTE ON H02");
  say("after note:", await facts("H2"));
  await openSheetTab(page, "B1");
  const acp = (await school()).devices.find((d) => d.name === "ACP-1-01");
  await enterViewport(page);
  const box = await page.locator(`[data-device-id="${acp.id}"][data-block-id]`).first().boundingBox();
  if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  else say("ACP-1-01 not on screen");
  await wait(300);
  say("picked:", JSON.stringify((await school()).selection ?? null).slice(0, 120));
  await shot("3b-acp-picked");
  await page.locator('[data-sel-bar="delete"]').first().click();
  await wait(300);
  // A Device delete may ask what goes with it; take the first choice.
  const ask = page.locator('button:has-text("Renumber")').first();
  if (await ask.isVisible().catch(() => false)) await ask.click();
  say("toast:", await toastWith("gone"));
  await shot("4-acp-deleted");
  say("after delete:", await facts("H2"), "|", await facts("H1"));
  await openSheetTab(page, "H2").catch(() => say("no H2 tab"));
  await shot("4b-h02-kept");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  await wait(800);
  say("after undo:", await facts("H2"), "|", await facts("H1"));
  await openSheetTab(page, "C1");
  const dup = page.locator('button:has-text("Duplicate sheet")').first();
  if (await dup.isVisible().catch(() => false)) {
    await dup.click();
    await wait(400);
    const dialog = page.locator('[role=dialog] button:has-text("Duplicate")').last();
    if (await dialog.isVisible().catch(() => false)) await dialog.click();
    const said = await page.locator('[role=dialog]:has-text("not a riser")').first().innerText().catch(() => "");
    say("riser duplicate:", said ? said.split("\n").find((l) => l.includes("riser")) : await toastWith("riser"));
    await shot("5-riser-duplicate");
  } else say("no Duplicate sheet button on C01");
  say("C sheets:", (await school()).sections.find((s) => s.letter === "C").sheets.map((s) => s.id).join(", "));
  // Once more for keeps, then reload: the kept page comes back from the saved job.
  await page.keyboard.press("Escape");
  await page.locator('.icon-rail [data-left-panel="closets"]').first().click().catch(() => {});
  await wait(300);
  if (!(await page.locator('[data-cl-delete="closet-idf1"]').first().isVisible().catch(() => false))) {
    await page.locator('.icon-rail [data-left-panel="closets"]').first().click().catch(() => {});
    await wait(300);
  }
  await page.locator('[data-cl-delete="closet-idf1"]').first().click();
  say("toast:", await toastWith("gone"));
  await wait(1500);
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  say("after reload:", await facts("G3"), "| G order:", (await school()).sections.find((s) => s.letter === "G").sheets.map((s) => s.id).join(", "));
  await openSheetTab(page, "G3");
  await shot("6-reloaded-g03");
  say("errors:", errors.length ? errors.join(" | ") : "none");
} finally {
  await browser.close();
}
