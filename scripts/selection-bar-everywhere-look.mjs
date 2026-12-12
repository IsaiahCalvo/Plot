// BUILD-PLAN slice 16 look: the selection bar on picks from any page, on the built site
// (npm run site:build, serve dist-site), the Sample School at 1440 x 900.
// Five rows picked in the Camera grid get the bar and Send to closet in one undo step; a riser
// group pick on C01 shows the bar with its Devices count; a wall box, Termination rows and
// schedule Sheet rows get it too; a split view table pane and a riser pane do the same.
//   node scripts/selection-bar-everywhere-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openSheetTab } from "./lib/site-walk-kit.mjs";
import { openSchedule } from "./lib/schedules-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/selection-bar-everywhere-look.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-sel-bar-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
let failures = 0;
const check = (ok, what) => {
  say(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

/** What the bar shows: its mode, words, buttons, the why note, and its box. */
const bar = () => page.evaluate(() => {
  const el = document.querySelector("[data-selection-bar]");
  if (!el || el.hidden) return null;
  const r = el.getBoundingClientRect();
  return {
    mode: el.dataset.selBarMode ?? "",
    words: el.querySelector("[data-sel-bar-what]")?.textContent ?? "",
    buttons: [...el.querySelectorAll("[data-sel-bar]")].map((b) => b.dataset.selBar),
    why: el.querySelector("[data-sel-bar-why]")?.getAttribute("data-tip") ?? "",
    box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
  };
});
const openSheet = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
/** A click with Shift held (page.mouse.click takes no modifiers). */
async function shiftClick(x, y) {
  await page.keyboard.down("Shift");
  await page.mouse.click(x, y);
  await page.keyboard.up("Shift");
}
/** The Devices the bar acts on. */
async function pickedIds() {
  const ids = await page.evaluate(() => document.querySelector("[data-selection-bar]")?.dataset.selBarIds ?? "");
  return ids.split(" ").filter(Boolean);
}

/** The bar's closet list; a closet every picked Device is sent to wears a check ("MDF (120)*"). */
async function closetMenu() {
  await page.click("[data-selection-bar] [data-sel-bar='closet']");
  await wait(300);
  const rows = await page.locator(".canvas-menu .menu-item").evaluateAll((els) => els.map((e) => `${e.textContent.trim()}${e.querySelector("svg") ? "*" : ""}`));
  return rows;
}

/** Send to closet from the bar: the first closet none of the pick is sent to. */
async function sendFromBar() {
  const rows = await closetMenu();
  say("closet menu:", rows);
  const at = rows.findIndex((l) => !l.endsWith("*") && !/floor rule/i.test(l));
  await page.locator(".canvas-menu .menu-item").nth(at).click();
  await wait(800);
  return rows[at] ?? "";
}

/** Whether every picked Device is sent to this closet, read off the bar's own list. */
async function allSentTo(label) {
  const rows = await closetMenu();
  await page.keyboard.press("Escape");
  await wait(200);
  return rows.includes(`${label}*`);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheetTab(page, "B1");

  // 1. Five rows in the Camera grid: click row 1, Shift+click row 5.
  await openSchedule(page, "camera");
  const cell = (row) => page.locator(`[data-schedule-grid] .jss_worksheet tbody tr:nth-child(${row}) td[data-x="1"]`);
  await cell(1).click();
  await wait(400);
  await cell(5).click({ modifiers: ["Shift"] });
  await wait(900);
  let b = await bar();
  say("grid bar:", JSON.stringify(b));
  check(b?.mode === "grid" && b.words === "5 Devices", `five rows in the Camera grid show the bar: "Selecting 5 Devices" (${b?.words})`);
  check(b && b.buttons.includes("closet") && b.buttons.includes("typical") && b.buttons.includes("delete") && !b.buttons.includes("duplicate"), `the grid's bar has Send to closet, Typical and Delete, no Duplicate (${b?.buttons})`);
  check(b && /pick them on the plan/.test(b.why), `the bar says why Duplicate is missing: "${b?.why}"`);
  const grid = await page.locator("[data-schedule-grid]").boundingBox();
  check(b && grid && b.box.y >= grid.y - 2 && b.box.y + b.box.h <= grid.y + grid.height + 2, "the bar sits on the grid, by the picked rows");
  const washed = await page.locator("[data-schedule-grid] tbody tr.is-linked").count();
  check(washed === 5, `the five picked rows wear the wash (${washed})`);
  await shot("camera-grid-five-rows");


  // 2. Send to closet: all five in one step; one Ctrl+Z puts all five back.
  const five = await pickedIds();
  check(five.length === 5, `the bar acts on the five Devices (${five.length})`);
  const label = await sendFromBar();
  check(await allSentTo(label), `all five went to ${label}`);
  await shot("camera-grid-sent");
  const undoLabel = () => page.evaluate(() => document.querySelector("[data-history='undo']")?.getAttribute("data-tip") ?? "");
  say("undo after the send:", await undoLabel());
  await cell(1).click();
  await wait(300);
  await cell(5).click({ modifiers: ["Shift"] });
  await wait(700);
  await page.keyboard.press("Control+z");
  await wait(800);
  check(!(await allSentTo(label)) && /Nothing to undo/.test(await undoLabel()), `one Ctrl+Z puts all five back (${await undoLabel()})`);
  await page.keyboard.press("Control+y");
  await wait(800);
  check(await allSentTo(label), "Ctrl+Y sends all five again");
  await page.keyboard.press("Control+z");
  await wait(800);

  // 3. A press on the plan hands the bar back to the plan.
  await page.click("[data-close-schedule]");
  await wait(500);

  // 4. A riser group on C01: the bar shows its Devices count; Shift adds a second group.
  await openSheetTab(page, "C1");
  await wait(900);
  const groups = await page.evaluate(() => [...document.querySelectorAll(".riser-sheet text[data-riser-group]")].map((el) => {
    const r = el.getBoundingClientRect();
    return { key: el.getAttribute("data-riser-group"), x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }).filter((g, i, all) => all.findIndex((o) => o.key === g.key) === i));
  check(groups.length >= 2, `C01 has riser groups to pick (${groups.length})`);
  await page.mouse.click(groups[0].x, groups[0].y);
  await wait(900);
  b = await bar();
  const one = await pickedIds();
  say("riser bar:", JSON.stringify(b));
  check(b?.mode === "page" && b.words === (one.length === 1 ? "1 Device" : `${one.length} Devices`) && one.length > 0, `a riser group pick shows the bar with its Devices count (${b?.words}, ${one.length} picked)`);
  check(b && b.buttons.includes("closet") && !b.buttons.includes("duplicate"), `the riser bar has Send to closet, no Duplicate (${b?.buttons})`);
  check(b && /more (is|are) on B02/.test(b.why), `the group runs onto B02, and the bar's note says how many it left out: "${b?.why}"`);
  await page.hover("[data-selection-bar] [data-sel-bar-why]");
  await wait(700);
  await shot("riser-group");
  await shiftClick(groups[1].x, groups[1].y);
  await wait(900);
  b = await bar();
  const two = await pickedIds();
  check(two.length > one.length && b?.words === `${two.length} Devices`, `Shift+click adds a second group (${b?.words})`);
  await shot("riser-two-groups");
  await shiftClick(groups[1].x, groups[1].y);
  await wait(900);
  const after = await pickedIds();
  check(after.length === one.length, `Shift+click on it again takes it back out (${after.length}; groups at ${JSON.stringify(groups.slice(0, 2))}, bar ${JSON.stringify((await bar())?.box)})`);
  await page.mouse.click(groups[0].x, groups[0].y);
  await wait(900);
  await page.click("[data-selection-bar] [data-sel-bar='typical']");
  await wait(300);
  const typicals = (await page.locator(".canvas-menu .menu-item").allTextContents()).length;
  check(typicals > 1, `Typical from the riser bar lists Typicals (${typicals})`);
  await page.keyboard.press("Escape");
  await wait(300);

  // 5. A wall box on G02, two Termination rows on H02, two schedule rows on I01.
  for (const [sheet, spot, count] of [["G2", ".detail-sheet .ds-box-hit", 1], ["H2", ".detail-sheet .ds-hit[data-hit-kind='door']", 2], ["I1", ".detail-sheet .ds-hit[data-open-row]", 2]]) {
    await openSheetTab(page, sheet);
    await wait(1200);
    // Only spots that pick a Device: a box with its own Device or Devices landing on it, a door row, a schedule row.
    const spots = await page.evaluate((sel) => [...document.querySelectorAll(`[data-desk] ${sel}`)].filter((el) => {
      const own = el.closest("[data-pick-device], [data-open-device], [data-open-row]");
      const box = el.closest("[data-wall-box]");
      return Boolean(own) || Boolean(box?.getAttribute("data-shows")?.trim());
    }).map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 4), w: r.width };
    }).filter((s) => s.w > 0 && s.y > 60 && s.y < 840), spot);
    if (spots.length < count) {
      check(false, `${sheet} has ${count} spots to pick (${spots.length})`);
      continue;
    }
    await page.mouse.click(spots[0].x, spots[0].y);
    await wait(700);
    if (count > 1) {
      await shiftClick(spots[1].x, spots[1].y);
      await wait(700);
    }
    b = await bar();
    const picked = await pickedIds();
    say(`${sheet} bar:`, JSON.stringify(b));
    check(b?.mode === "page" && picked.length >= 1 && (count === 1 || picked.length >= 2), `${sheet}: a pick shows the bar (${b?.words})`);
    await shot(`${sheet}-pick`);
  }

  // 6. The plan keeps its own bar, with Duplicate.
  await openSheetTab(page, "B1");
  await wait(900);
  const mark = await page.locator(".device-mark[data-device-id]").first().boundingBox();
  await page.mouse.dblclick(mark.x + mark.width / 2, mark.y + mark.height / 2);
  await wait(700);
  b = await bar();
  check(b?.mode === "plan" && b.buttons.includes("duplicate"), `a pick on B01 shows the plan bar with Duplicate (${b?.buttons})`);
  await page.keyboard.press("Escape");
  await wait(400);

  // 7. Split view: the Camera Schedule in the right pane, three rows picked there.
  await page.click("[data-split-menu]");
  await wait(150);
  await page.click('.canvas-menu .menu-item:has-text("Split left and right")');
  await wait(800);
  await page.click('[data-split-pane="1"] [data-split-pick]');
  await wait(150);
  await page.hover('.canvas-menu .menu-item:has-text("Tables")');
  await wait(250);
  await page.click('.canvas-menu.is-sub .menu-item:has-text("Camera Schedule")');
  await wait(900);
  const paneCell = (row) => page.locator(`[data-split-pane="1"] .jss_worksheet tbody tr:nth-child(${row}) td[data-x="1"]`);
  await paneCell(2).click();
  await wait(400);
  await paneCell(4).click({ modifiers: ["Shift"] });
  await wait(900);
  b = await bar();
  say("pane grid bar:", JSON.stringify(b));
  const pane = await page.locator('[data-split-pane="1"]').boundingBox();
  check(b?.mode === "grid" && b.words === "3 Devices" && b.box.x >= pane.x - 2, `three rows in a split pane's grid show the bar over that pane (${b?.words})`);
  await shot("split-table-pane");
  const three = await pickedIds();
  check(three.length === 3, `the pane's bar acts on three Devices (${three.length})`);
  const to = await sendFromBar();
  check(await allSentTo(to), `Send to closet from the pane's bar sends all three to ${to}`);
  await paneCell(2).click();
  await wait(300);
  await paneCell(4).click({ modifiers: ["Shift"] });
  await wait(700);
  await page.keyboard.press("Control+z");
  await wait(800);
  check(!(await allSentTo(to)), "one Ctrl+Z puts all three back");

  // 8. C01 in the right pane: work in it, pick a riser group there.
  await page.click('[data-split-pane="1"] [data-split-pick]');
  await wait(150);
  await page.click('.canvas-menu .menu-item:has-text("C01")');
  await wait(900);
  const paneBox = await page.locator('[data-split-pane="1"]').boundingBox();
  await page.mouse.click(paneBox.x + paneBox.width / 2, paneBox.y + paneBox.height - 40);
  await wait(1000);
  const spotAt = await page.evaluate((x0) => {
    const el = [...document.querySelectorAll("[data-desk] .riser-sheet text[data-riser-group]")].find((t) => t.getBoundingClientRect().left > x0);
    const r = el?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }, paneBox.x);
  check(Boolean(spotAt), "the desk moved into the right pane and shows C01's groups");
  if (spotAt) {
    await page.mouse.click(spotAt.x, spotAt.y);
    await wait(900);
    b = await bar();
    check(b?.mode === "page" && /Device/.test(b.words) && b.box.x >= paneBox.x - 2, `a riser group picked in the pane shows the bar there (${b?.words})`);
    await shot("split-riser-pane");
  }
  say("errors:", errors);
  check(errors.length === 0, "no errors in the console");
} catch (error) {
  failures += 1;
  say("FAIL", error.message);
  await shot("error").catch(() => {});
} finally {
  await browser.close();
  say(failures ? `${failures} failed` : "all passed");
  process.exitCode = failures ? 1 : 0;
}
