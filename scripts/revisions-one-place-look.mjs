// BUILD-PLAN slice 14 look: revisions in one place, on the built site (npm run site:build, serve
// dist-site), the Sample School at 1440 x 900. In B01's Title block panel: Add revision and describe it;
// A03 and B02 show the same row; edit it on B02 and see B01 follow; Ctrl+Z; take B02 out of it (its X);
// then the strip on the desk and the Drawing List agree.
//   node scripts/revisions-one-place-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, jobs, openSheetTab, toastText } from "./lib/site-walk-kit.mjs";
import { sheetRevisions } from "../src/document/revisions.ts";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${w}-rev-${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
let failures = 0;
const check = (ok, what) => {
  say(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

/** Each Sheet's strip, as the saved job reads it. */
async function strips() {
  const job = (await jobs(page))[SCHOOL];
  const out = {};
  for (const sheet of job.sections.flatMap((s) => s.sheets)) out[sheet.id] = sheetRevisions(sheet, job.issues).map((item) => item.row.description).join(" | ");
  return { out, issues: job.issues };
}

async function titleMode(sheetId) {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await openSheetTab(page, sheetId);
  const strip = page.locator("[data-title-block]").first();
  const box = await strip.boundingBox();
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height * 0.3);
  await wait(500);
  await page.locator("[data-rev-section]").first().scrollIntoViewIfNeeded().catch(() => {});
}

const panelRows = () => page.locator("[data-rev-open]").allInnerTexts().then((rows) => rows.map((row) => row.replace(/\s+/g, " ").trim()));
const deskRows = (n) => page.locator(".tb-rev tbody tr").nth(n).innerText().then((t) => t.replace(/\s+/g, " ").trim());

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await titleMode("B1");
  say("B01 panel rows:", await panelRows());
  await shot("1-b01-panel");
  check((await page.locator("[data-rev-set]").innerText()).includes("Revisions belong to the set"), "the panel says revisions belong to the set");

  await page.locator("[data-rev-add]").click();
  await wait(600);
  say("toast:", await toastText(page));
  const desc = page.locator('[data-rev-fields] input[data-rev-col="description"]').first();
  await desc.fill("Cameras added");
  await desc.press("Enter");
  await wait(900);
  await shot("2-b01-added");
  let s = await strips();
  check(s.issues.length === 2 && s.issues[1].description === "Cameras added", `the Drawing List has revision 1 "Cameras added" (${s.issues.map((i) => i.description).join(", ")})`);
  check(s.out.A3 === "Submittal | Cameras added" && s.out.B2 === s.out.A3 && s.out.T1 === s.out.A3, `A03, B02 and T01 read "${s.out.A3}"`);
  check((await deskRows(1)).includes("Cameras added"), `B01's strip on the desk: ${await deskRows(1)}`);

  await titleMode("A3");
  say("A03 panel rows:", await panelRows());
  check((await panelRows()).some((row) => row.includes("Cameras added")), "A03's panel lists it");
  await shot("3-a03-same");

  await titleMode("B2");
  await page.locator('[data-rev-open="1"]').click();
  await wait(300);
  const desc2 = page.locator('[data-rev-fields] input[data-rev-col="description"]').first();
  await desc2.fill("Cameras added, east wing");
  await desc2.press("Enter");
  await wait(900);
  await shot("4-b02-edited");
  s = await strips();
  check(s.out.B1 === "Submittal | Cameras added, east wing" && s.out.A1 === s.out.B1, `edited on B02, B01 and A01 read "${s.out.B1}"`);

  await page.keyboard.press("Escape");
  await page.locator("[data-desk-canvas], .desk-canvas").first().click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press("Control+z");
  await wait(900);
  s = await strips();
  check(s.out.B1 === "Submittal | Cameras added", `Ctrl+Z puts it back everywhere: "${s.out.B1}"`);

  await titleMode("B2");
  await page.locator('[data-rev-delete="1"]').click();
  await wait(900);
  say("toast:", await toastText(page));
  await shot("5-b02-out");
  s = await strips();
  check(s.out.B2 === "Submittal" && s.out.B1 === "Submittal | Cameras added", `B02 is out of revision 1; B01 keeps it (${s.out.B2} / ${s.out.B1})`);
  check(!s.issues[1].sheetIds.includes("B2"), "the Drawing List X for B02 is gone");

  await page.locator('[data-rev-put-in="1"]').click();
  await wait(900);
  s = await strips();
  check(s.out.B2 === "Submittal | Cameras added" && s.issues[1].sheetIds.includes("B2"), `Put in revision 1 brings B02 back: "${s.out.B2}"`);

  // A row of its own on B02 only, marked; Use the set's row puts it back.
  await page.locator('[data-rev-open="1"]').click();
  await wait(300);
  await page.locator("[data-rev-own]").click();
  await wait(600);
  const own = page.locator('[data-rev-fields] input[data-rev-col="description"]').first();
  await own.fill("Cameras added on the site plan");
  await own.press("Enter");
  await wait(900);
  await shot("6-b02-own-row");
  s = await strips();
  check(s.out.B2 === "Submittal | Cameras added on the site plan" && s.out.B1 === "Submittal | Cameras added", `B02 keeps its own row; B01 keeps the set's (${s.out.B2} / ${s.out.B1})`);
  check(await page.locator(".rev-own").first().isVisible(), "the row shows By hand");
  await page.locator('[data-rev-open="1"]').click().catch(() => {});
  await wait(300);
  if (!(await page.locator("[data-rev-use-set]").first().isVisible().catch(() => false))) await page.locator('[data-rev-open="1"]').click();
  await page.locator("[data-rev-use-set]").first().click();
  await wait(900);
  s = await strips();
  check(s.out.B2 === "Submittal | Cameras added", `Use the set's row: "${s.out.B2}"`);

  // Issue the set and record revision 2: every Sheet reads it.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-confirm]");
  await page.locator("[data-print-rev-description]").fill("Revision 2, for review");
  await shot("7-issue-dialog");
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }).catch(() => null), page.locator("[data-print-confirm]").click()]);
  say("issued:", download ? download.suggestedFilename() : "(no download)");
  await wait(1500);
  s = await strips();
  check(s.issues.length === 3 && s.out.G2 === "Submittal | Cameras added | Revision 2, for review", `after Issue, G02 reads "${s.out.G2}"`);
  await titleMode("A3");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(400);
  await shot("8-a03-drawing-list");
  say("page errors:", errors.length ? errors : "none");
  check(errors.length === 0, "no page errors");
} finally {
  await browser.close();
}
say(failures ? `${failures} FAILED` : "all good");
process.exit(failures ? 1 : 0);
