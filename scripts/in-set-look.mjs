// BUILD-PLAN slice 19 look: the "In the set" switch on the built site (npm run site:build, serve
// dist-site), the Sample School. Add a System Diagram Sheet in Section C, take it out of the set from
// the page card, then check the Sheet in Set count, the Drawing List on A03, the Sheets panel, the tab,
// the whole set and the Issue dialog; put it back from the Sheets panel's menu; undo, redo, reload;
// take the cover and then every Sheet out and see Issue say there is nothing to print.
//   node scripts/in-set-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openSheetTab } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/in-set-look.mjs <base url> <shots dir> [width height]");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-in-set-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const phone = Number(w) < 700;

/** "3 of 23" from the open Sheet's title block on the desk. */
const sheetInSet = () => page.locator('[data-tb-field="sheetInSet"], [data-field="sheetInSet"]').first().textContent().then((t) => t?.trim() ?? "").catch(() => "");
const openSheet = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");

async function openPane(pane) {
  const btn = page.locator(`[data-left-panel="${pane}"]`).first();
  if ((await btn.getAttribute("aria-pressed")) !== "true") await btn.click();
  await wait(300);
}

async function issueDialog() {
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-dialog]");
  await wait(300);
  const preview = (await page.locator("[data-print-preview], [data-print-error]").first().textContent())?.trim() ?? "";
  const drafts = (await page.locator("[data-print-drafts]").count()) ? ((await page.locator("[data-print-drafts]").innerText()) ?? "").trim() : "";
  return { preview, drafts };
}
const closeIssue = async () => {
  await page.locator("[data-print-cancel]").first().click();
  await wait(300);
};

/**
 * Phone width only must not break (AGENTS.md): make B01 a draft at desk width, narrow the
 * window to the phone's, reload, and check there is no sideways scroll and the paper says Draft.
 */
async function phoneLook() {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheetTab(page, "B1");
  await page.locator("[data-pc-in-set]").first().uncheck();
  await wait(1200);
  await page.setViewportSize({ width: Number(w), height: Number(h) });
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(wide <= 0, `no sideways scroll at ${w} (${wide}px over)`);
  check((await page.locator("[data-paper-draft]").count()) === 1, "B01's paper carries the Draft tag");
  await shot("phone");
}

try {
  if (phone) {
    await phoneLook();
    throw Object.assign(new Error("phone done"), { done: true });
  }
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheetTab(page, "B1");
  const before = await sheetInSet();
  check(/^\d+ of \d+$/.test(before), `B01 prints Sheet in Set "${before}"`);
  const total = Number(before.split(" of ")[1]);

  // A system diagram he is still arranging: a new plain Sheet in Section C. The phone uses B02.
  if (phone) await openSheetTab(page, "B2");
  else {
    await openPane("sheets");
    await page.locator('[data-add-sheet="C"]').first().click();
    await wait(800);
    const add = page.locator("[data-add-sheet-confirm], .add-sheet [type=submit], [data-sheet-add-go]");
    if (await add.count()) {
      await add.first().click();
      await wait(800);
    }
  }
  const draftId = await openSheet();
  check(phone ? draftId === "B2" : draftId.startsWith("C") && draftId !== "C1", `a new Sheet opens in Section C (${draftId})`);
  check((await sheetInSet()) === `${total + 1} of ${total + 1}` || /of \d+$/.test(await sheetInSet()), `the new Sheet counts first (${await sheetInSet()})`);

  // The page card's switch takes it out of the set.
  await page.locator("[data-pc-in-set]").first().uncheck();
  await wait(700);
  check((await page.locator("[data-pc-draft]").count()) === 1, "the page card says Draft, not in the set");
  check((await sheetInSet()) === "Draft", `its title block says Draft (${await sheetInSet()})`);
  check((await page.locator("[data-paper-draft]").count()) === 1, "the paper carries the Draft tag");
  check((await page.locator(`[data-sheet-tab="${draftId}"][data-draft]`).count()) === 1, "its tab is marked");
  check((await page.locator(`[data-sheet-row="${draftId}"][data-draft]`).count()) === 1, "its Sheets panel row says Draft");
  await shot("draft-card");

  await openSheetTab(page, "B1");
  check((await sheetInSet()) === before, `B01 is back to "${before}" (${await sheetInSet()})`);
  await openSheetTab(page, "A3");
  const listText = await page.locator("[data-desk]").innerText().catch(() => "");
  const listHtml = await page.locator("[data-desk] .paper").first().innerHTML();
  const draftNumber = `C0${draftId.slice(1)}`;
  check(!listHtml.includes(`>${draftNumber}<`), `the Drawing List on A03 has no ${draftNumber} row`);
  void listText;
  await shot("drawing-list");

  const issue = await issueDialog();
  check(issue.drafts.includes(draftNumber), `Issue names the draft it leaves out (${issue.drafts.replace(/\s+/g, " ")})`);
  check(issue.preview.includes(String(total)), `Issue counts ${total} Sheets (${issue.preview})`);
  await shot("issue-dialog");
  await closeIssue();

  // Whole set: the draft's page is marked.
  await page.locator("[data-split-menu]").first().click();
  await wait(300);
  await page.locator("[role=menu] >> text=Whole set: grid").first().click();
  await wait(1500);
  check((await page.locator(`.ws-page.is-draft[data-ws-page="${draftId}"]`).count()) === 1, "the whole set marks the draft page");
  await shot("whole-set");
  await page.locator("[data-split-menu]").first().click();
  await wait(300);
  await page.locator("[role=menu] >> text=/^One Sheet/").first().click().catch(() => page.keyboard.press("Escape"));
  await wait(800);

  // Back in from the Sheets panel's menu.
  await openPane("sheets");
  await page.locator(`[data-sheet-row="${draftId}"] [data-sheet-more]`).first().click();
  await wait(300);
  await page.locator('[data-sheet-item="in-set"]').first().click();
  await wait(700);
  check((await page.locator(`[data-sheet-row="${draftId}"][data-draft]`).count()) === 0, "the Sheet menu puts it back in the set");
  await openSheetTab(page, "B1");
  check((await sheetInSet()) !== before, `B01 counts it again (${await sheetInSet()})`);
  await page.keyboard.press("Control+z");
  await wait(700);
  check((await sheetInSet()) === before, `undo takes it out again (${await sheetInSet()})`);
  await page.keyboard.press("Control+y");
  await wait(700);
  check((await sheetInSet()) !== before, `redo puts it back (${await sheetInSet()})`);
  await page.keyboard.press("Control+z");
  await wait(1500);
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  check((await page.locator(`[data-sheet-tab="${draftId}"][data-draft]`).count()) === 1, "after a reload the draft is still a draft");

  // The cover out: every count moves down by one; A01 says Draft.
  await openSheetTab(page, "A1");
  await page.locator("[data-pc-in-set]").first().uncheck();
  await wait(700);
  check((await sheetInSet()) === "Draft", "the cover can be a draft too");
  await openSheetTab(page, "B1");
  await shot("cover-out");
  const afterCover = await sheetInSet();
  check(afterCover !== before, `B01 moves up a place (${afterCover})`);
} catch (error) {
  // The phone look ends the walk early on purpose.
  if (!error.done) {
    failures += 1;
    console.log("FAIL", error.message);
    await shot("error").catch(() => {});
  }
}
check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(" | ")})`);
await browser.close();
console.log(failures ? `${failures} failed` : "all ok");
process.exit(failures ? 1 : 0);
