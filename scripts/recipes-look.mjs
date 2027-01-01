// BUILD-PLAN slice 7 look: on the built site (npm run site:build, serve dist-site), the Sample School at 1440 x 900.
// Typed titles on L01 and C01 from the right panel; a Text box on IDF 1's wall layout (G03); Add closet puts IDF 2's
// wall layout at G04, before the Cable Schedule; Delete MDF moves IDF 1's page and its note to G02; undo, redo, reload.
//   node scripts/recipes-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, jobs, openSheetTab, toastText, viewportMapper } from "./lib/site-walk-kit.mjs";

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
/** "G1 Enclosure Schedule | G2 Wall ... 1 of 2 [note] | ..." */
const section = async (letter) => {
  const job = await school();
  if (!job) return "(not saved yet)";
  const sheets = job.sections.find((s) => s.letter === letter)?.sheets ?? [];
  return sheets.map((s) => `${s.id} ${s.titleBlock.drawingTitle}${s.shapes.length ? " [note]" : ""}${s.generated ? "" : ` (${s.kind})`}`).join(" | ");
};
const title = async (id) => (await school())?.sections.flatMap((s) => s.sheets).find((s) => s.id === id)?.titleBlock.drawingTitle;

async function rename(sheetId, text) {
  await openSheetTab(page, sheetId);
  await page.keyboard.press("Escape");
  const field = page.locator('input[data-pp-edit="sheet-name"]').first();
  if (!(await field.isVisible().catch(() => false))) return say(`no Sheet name field on ${sheetId}`);
  await field.fill(text);
  await field.press("Enter");
  await wait(600);
}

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

async function closets() {
  if (await page.locator("[data-cl-add]").first().isVisible().catch(() => false)) return;
  await page.locator('.icon-rail [data-left-panel="closets"]').first().click().catch(() => say("no closets rail button"));
  await wait(400);
}

const undoRedo = async (key) => {
  await page.locator(".desk-canvas, [data-desk]").first().click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press(key);
  await wait(900);
};

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  say("start G:", await section("G"));
  await rename("L1", "Door Hardware");
  await rename("C1", "Riser, Main Building");
  say("typed titles:", await title("L1"), "/", await title("C1"));
  await note("G3", "NOTE ON IDF 1");
  await shot("1-note-g03");
  await closets();
  await page.locator("[data-cl-add]").first().click();
  await wait(1200);
  say("after Add closet G:", await section("G"));
  say("titles:", await title("L1"), "/", await title("C1"));
  await openSheetTab(page, "G4");
  await shot("2-new-closet-g04");
  await closets();
  await page.locator('[data-cl-delete="closet-mdf"]').first().click();
  await wait(1200);
  say("toast:", await toastText(page));
  say("after Delete MDF G:", await section("G"));
  say("titles:", await title("L1"), "/", await title("C1"));
  await page.keyboard.press("Escape");
  await openSheetTab(page, "G2");
  await shot("3-idf1-now-g02");
  await undoRedo("Control+z");
  say("after undo G:", await section("G"));
  await undoRedo("Control+y");
  say("after redo G:", await section("G"));
  await wait(1500);
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  say("after reload G:", await section("G"));
  say("titles:", await title("L1"), "/", await title("C1"));
  await openSheetTab(page, "G2");
  await shot("4-reloaded-g02");
  await openSheetTab(page, "L1");
  await shot("5-l01-typed-title");
  say("errors:", errors.length ? errors.join(" | ") : "none");
} finally {
  await browser.close();
}
