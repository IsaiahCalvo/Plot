// Excel's Ctrl+Minus (Delete rows) and Ctrl+Shift+Plus (Insert rows) on whole picked rows
// (with whole rows copied, Ctrl+Shift+Plus is Insert Copied Cells: excelribbon.tips.net T010917)
// (Microsoft, "Keyboard shortcuts in Excel"), in a table of his own and the BOM's Other Items;
// with whole columns picked (Ctrl+Space) a custom table takes or adds columns.
// The job needs custom table t1 with rows OE-1..OE-4 and a "Reader back plate" loose item:
//   plot table add <job> --title "Owner Equipment" --columns "Tag,Description"
//   plot table rows <job> t1 --add '[["OE-1","a"],["OE-2","b"],["OE-3","c"],["OE-4","d"]]'
//   plot bom add <job> --description "Reader back plate"
//   PLOT_JOBS_ROOT=<root> node scripts/schedule-row-keys-walk.mjs <dev base> <job .plt>
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { openSchedule } from "./lib/schedules-walk-kit.mjs";
import { execFileSync } from "node:child_process";
const [base, J] = process.argv.slice(2);
if (!base || !J) throw new Error("Usage: node scripts/schedule-row-keys-walk.mjs <dev base> <job .plt with table t1 and Other Items>");
const cli = (...a) => JSON.parse(execFileSync("node", ["bin/plot.mjs", ...a], { }).toString());
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await openJob(page, base);
const wait = (ms) => page.waitForTimeout(ms);
let bad = 0;
const check = (l, ok, got) => { if (!ok) bad++; console.log(ok ? "ok " : "NOT", l, ok ? "" : JSON.stringify(got)); };
const toast = async () => ((await page.locator(".toast").last().textContent().catch(() => "")) ?? "").trim();
// Custom table
await openSchedule(page, "custom:t1");
const G = '[data-schedule="custom:t1"] [data-schedule-grid]';
const col0 = () => page.locator(`${G} tbody td[data-x="0"]`).allInnerTexts();
await page.locator(`${G} tbody td[data-x="0"][data-y="1"]`).click();
await page.locator(`${G} tbody td[data-x="1"][data-y="2"]`).click({ modifiers: ["Shift"] });
await page.keyboard.press("Control+Minus"); await wait(600);
const afterDel = await col0();
check("Ctrl+Minus takes the picked rows out of a custom table", afterDel.slice(0, 2).join() === "OE-1,OE-4", afterDel);
await page.keyboard.press("Control+z"); await wait(600);
check("one Ctrl+Z puts them back", (await col0()).slice(0, 4).join() === "OE-1,OE-2,OE-3,OE-4", await col0());
await page.locator(`${G} tbody td[data-x="0"][data-y="1"]`).click();
await page.locator(`${G} tbody td[data-x="0"][data-y="2"]`).click({ modifiers: ["Shift"] });
await page.keyboard.press("Control+Shift+Equal"); await wait(600);
const afterIns = await col0();
check("Ctrl+Shift+Plus puts two blank rows above the pick", afterIns.slice(0, 6).join() === "OE-1,,,OE-2,OE-3,OE-4", afterIns);
await page.keyboard.press("Control+z"); await wait(600);
// Insert Copied Cells (Excel: with rows copied, Ctrl+Shift+Plus puts the copies in above the pick).
await page.locator(`${G} tbody td[data-x="0"][data-y="0"]`).click();
await page.keyboard.press("Shift+Space"); await wait(150);
await page.keyboard.press("Control+c"); await wait(200);
await page.locator(`${G} tbody td[data-x="0"][data-y="2"]`).click();
const copyMenu = await (async () => { await page.locator(`${G} tbody td[data-x="0"][data-y="2"]`).click({ button: "right" }); await wait(300); const w = await page.evaluate(() => [...document.querySelectorAll(".canvas-menu .menu-item")].map((m) => m.textContent.trim().replace(/\s+/g, " "))); await page.keyboard.press("Escape"); await wait(150); return w; })();
await page.locator(`${G} tbody td[data-x="0"][data-y="2"]`).click();
await page.keyboard.press("Control+Shift+Equal"); await wait(700);
const withCopy = await col0();
check("with a row copied, Ctrl+Shift+Plus inserts the copy above the pick", withCopy.slice(0, 5).join() === "OE-1,OE-2,OE-1,OE-3,OE-4" && copyMenu.some((w) => w.startsWith("Insert the copied row above")), [withCopy, copyMenu]);
await page.keyboard.press("Control+z"); await wait(700);
check("one Ctrl+Z takes the copy out", (await col0()).slice(0, 4).join() === "OE-1,OE-2,OE-3,OE-4", await col0());
// Remove Duplicates (Microsoft, "Filter for unique values or remove duplicate values"): first one kept, Excel's reply.
await page.locator(`${G} tbody td[data-x="0"][data-y="0"]`).click();
await page.keyboard.press("Shift+Space"); await wait(150);
await page.keyboard.press("Control+c"); await wait(200);
await page.locator(`${G} tbody td[data-x="0"][data-y="3"]`).click();
await page.keyboard.press("Control+Shift+Equal"); await wait(700);
await page.locator(`${G} tbody td[data-x="0"][data-y="1"]`).click({ button: "right" }); await wait(300);
await page.locator(".canvas-menu .menu-item", { hasText: "Remove Duplicates" }).click(); await wait(300);
const dupeCols = await page.locator("[data-grid-dupes] input[name=dupes-col]:checked").count();
await page.locator("[data-dupes-none]").click();
const offWhenNone = await page.locator("[data-dupes-ok]").isDisabled();
await page.locator("[data-dupes-all]").click();
await page.locator("[data-dupes-ok]").click(); await wait(700);
const said = await toast();
check("Remove Duplicates ticks every column, takes the later copy out and says so in Excel's words", dupeCols === 2 && offWhenNone && (await col0()).slice(0, 4).join() === "OE-1,OE-2,OE-3,OE-4" && /1 duplicate value found and removed; 4 unique values remain\./.test(said), [dupeCols, offWhenNone, await col0(), said]);
await page.keyboard.press("Control+z"); await wait(700);
await page.keyboard.press("Control+z"); await wait(700);
check("Ctrl+Z twice takes back the removal and the insert", (await col0()).slice(0, 5).join() === "OE-1,OE-2,OE-3,OE-4,", await col0());
await page.locator(`${G} tbody td[data-x="0"][data-y="1"]`).click({ button: "right" }); await wait(300);
await page.locator(".canvas-menu .menu-item", { hasText: "Remove Duplicates" }).click(); await wait(300);
await page.locator("[data-dupes-ok]").click(); await wait(500);
check("with none, Remove Duplicates says No duplicate values found.", /No duplicate values found\./.test(await toast()), await toast());
// Whole columns (Ctrl+Space): Ctrl+Shift+Plus puts a column in to the left, Ctrl+Minus takes it out.
const heads = () => page.locator(`${G} thead td[data-x]`).allInnerTexts().then((all) => all.map((t) => t.trim()).filter(Boolean));
const headsBefore = await heads();
await page.locator(`${G} tbody td[data-x="1"][data-y="0"]`).click();
await page.keyboard.press("Control+Space"); await wait(200);
await page.keyboard.press("Control+Shift+Equal"); await wait(700);
const headsIn = await heads();
check("Ctrl+Space then Ctrl+Shift+Plus puts a blank column in to its left", headsIn.length === headsBefore.length + 1 && headsIn[0] === headsBefore[0] && headsIn[2] === headsBefore[1] && (await col0()).slice(0, 1).join() === "OE-1", [headsBefore, headsIn]);
await page.locator(`${G} tbody td[data-x="1"][data-y="0"]`).click();
await page.keyboard.press("Control+Space"); await wait(200);
await page.keyboard.press("Control+Minus"); await wait(700);
check("Ctrl+Space then Ctrl+Minus takes that column out again", (await heads()).join() === headsBefore.join(), await heads());
await page.locator(`${G} tbody td[data-x="0"][data-y="0"]`).click();
await page.keyboard.press("Control+Shift+Space"); await wait(200);
await page.keyboard.press("Control+Minus"); await wait(500);
check("taking every column out says a table keeps one", /at least one column/.test(await toast()) && (await heads()).join() === headsBefore.join(), [await toast(), await heads()]);
// BOM
await openSchedule(page, "bom");
const B = '[data-schedule="bom"] [data-schedule-grid]';
const rows = await page.evaluate((B) => [...document.querySelectorAll(`${B} tbody tr`)].map((tr) => [...tr.children].slice(1, 5).map((t) => t.textContent.trim()).join("|")), B);
const backY = rows.findIndex((r) => r.includes("back plate"));
await page.locator(`${B} tbody td[data-x="2"][data-y="${backY}"]`).click();
await page.keyboard.press("Control+Minus"); await wait(700);
const items = cli("bom", "items", J).result.items.map((i) => i.description);
check("Ctrl+Minus takes an Other Items row out of the BOM", !items.some((d) => d.includes("back plate")), items);
await page.keyboard.press("Control+z"); await wait(700);
check("Ctrl+Z brings it back", cli("bom", "items", J).result.items.some((i) => i.description.includes("back plate")), null);
await page.locator(`${B} tbody td[data-x="2"][data-y="2"]`).click();
await page.keyboard.press("Control+Minus"); await wait(500);
check("Ctrl+Minus on a counted row says why", /Other Items/.test(await toast()), await toast());
// The right-click menu: a loose item is no Device, so it offers its own verb and Excel's key, not Delete Device.
const menuAt = async (sel) => { await page.locator(sel).click({ button: "right" }); await wait(300); const words = await page.evaluate(() => [...document.querySelectorAll(".canvas-menu .menu-item")].map((m) => m.textContent.trim().replace(/\s+/g, " "))); await page.keyboard.press("Escape"); await wait(150); return words; };
const rows2 = await page.evaluate((B) => [...document.querySelectorAll(`${B} tbody tr`)].map((tr) => [...tr.children].slice(1, 5).map((t) => t.textContent.trim()).join("|")), B);
const itemY = rows2.findIndex((r) => r.includes("back plate"));
const itemMenu = await menuAt(`${B} tbody td[data-x="2"][data-y="${itemY}"]`);
check("an Other Items row's menu offers Take this item out, never Delete Device", itemMenu.some((w) => w.startsWith("Take this item out")) && !itemMenu.some((w) => w.startsWith("Delete Device") || w.startsWith("Show on plan")), itemMenu);
const countedMenu = await menuAt(`${B} tbody td[data-x="2"][data-y="1"]`);
check("a counted BOM line (11 doors) offers no Delete Device", !countedMenu.some((w) => w.startsWith("Delete Device")) && countedMenu.some((w) => w.startsWith("Show on plan")), countedMenu);
await page.locator(`${B} tbody td[data-x="2"][data-y="${itemY}"]`).click({ button: "right" }); await wait(300);
await page.locator(".canvas-menu .menu-item", { hasText: "Take this item out" }).click(); await wait(700);
check("Take this item out takes it out", !cli("bom", "items", J).result.items.some((i) => i.description.includes("back plate")), null);
await page.keyboard.press("Control+z"); await wait(700);
await openSchedule(page, "custom:t1");
await page.locator(`${G} tbody td[data-x="0"][data-y="1"]`).click();
await page.locator(`${G} tbody td[data-x="0"][data-y="2"]`).click({ modifiers: ["Shift"] });
const rowMenu = await menuAt(`${G} tbody td[data-x="0"][data-y="1"]`);
check("a custom table's row menu names Excel's keys and counts the pick", rowMenu.some((w) => w.startsWith("Put 2 rows in above")) && rowMenu.some((w) => w.startsWith("Take these 2 rows out")), rowMenu);
// A BOM line counts many Devices: picking it, or its Show on plan, picks them all, not just the first.
await openSchedule(page, "bom");
const bar = () => page.evaluate(() => document.querySelector("[data-selection-bar]")?.textContent.replace(/\s+/g, " ").trim() ?? "");
await page.locator(`${B} tbody td[data-x="3"][data-y="3"]`).click(); await wait(800);
const lineBar = await bar();
await page.locator(`${B} tbody td[data-x="3"][data-y="2"]`).click(); await wait(800);
const oneBar = await bar();
check("a click on a BOM line picks all of its Devices (N1 x10), a one-Device line picks that one", /Selecting 10 Devices/.test(lineBar) && /Selecting IC-1-01/.test(oneBar), [lineBar, oneBar]);
await page.locator(`${B} tbody td[data-x="3"][data-y="3"]`).click({ button: "right" }); await wait(300);
await page.locator(".canvas-menu .menu-item", { hasText: "Show on plan" }).click(); await wait(1000);
check("Show on plan from a BOM line shows all of them", /Selecting 10 Devices/.test(await bar()), await bar());
await openSchedule(page, "cableTypes");
const typeMenu = await menuAt('[data-schedule="cableTypes"] [data-schedule-grid] tbody td[data-x="1"][data-y="0"]');
check("a Cable Type row offers no Delete Device (it did nothing)", !typeMenu.some((w) => w.startsWith("Delete Device")), typeMenu);
check("no page errors", errors.length === 0, errors);
await browser.close();
process.exit(bad ? 1 : 0);
