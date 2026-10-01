// Build walk, desk 1440x900: Schedules linked to the plan, Find, rooms, full width, import review, Duplicate.
import { open, shot, log, wait, S } from "./lib.mjs";
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { zipSync, strToU8 } from "fflate";
execSync(`rm -rf "${S}/wf-jobs/Maple Ave School" && cp -r "${S}/maple-sched" "${S}/wf-jobs/Maple Ave School"`);
const { browser, page, errors } = await open();
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.click('[aria-label="Schedules"]'); await wait(page, 300);
await page.locator('[data-open-schedule="camera"]').click(); await wait(page, 2500);
const cells = () => page.evaluate(() => [...document.querySelectorAll(".jss_worksheet tbody tr")].map((tr) => [...tr.querySelectorAll("td")].slice(1).map((td) => td.textContent).join(" | ")));
log("toast after open", await page.evaluate(() => document.querySelector(".toast")?.textContent ?? ""));
log("camera rows", await cells());
await shot(page, "d1-camera-rooms");

// Row -> plan: click C-1-05's Description cell.
const rowCell = async (tag, x) => page.evaluate(([t, col]) => { const tr = [...document.querySelectorAll(".jss_worksheet tbody tr")].find((r) => r.querySelector('td[data-x="0"]')?.textContent === t); const td = tr?.querySelector(`td[data-x="${col}"]`); td?.scrollIntoView({ block: "nearest" }); const b = td.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, [tag, x]);
let at = await rowCell("C-1-05", 6); await page.mouse.click(at.x, at.y); await wait(page, 700);
const picked = () => page.evaluate(() => ({ sel: [...document.querySelectorAll(".device-mark.is-selected")].map((e) => e.textContent.trim()), linked: [...document.querySelectorAll("tr.is-linked td[data-x='0']")].map((e) => e.textContent) }));
log("after row click", await picked());
const markBox = await page.evaluate(() => { const m = document.querySelector(".device-mark.is-selected"); const c = document.querySelector(".schedule-card").getBoundingClientRect(); const r = m?.getBoundingClientRect(); return r ? { mark: [Math.round(r.x), Math.round(r.y)], cardBottom: Math.round(c.bottom) } : null; });
log("mark vs card", markBox);
await shot(page, "d2-row-to-plan");

// Plan -> row: click a camera in the clear part of the desk (right of the left panel, below the card).
const mark = await page.evaluate(() => { const card = document.querySelector(".schedule-card").getBoundingClientRect(); const m = [...document.querySelectorAll(".device-mark")].map((e) => ({ tag: e.textContent.trim(), r: e.getBoundingClientRect() })).find((e) => e.tag.startsWith("C-") && !e.tag.endsWith("05") && e.r.x > 330 && e.r.x < 1100 && e.r.y > card.bottom + 20 && e.r.y < 800); return m ? { tag: m.tag, x: m.r.x + m.r.width / 2, y: m.r.y + m.r.height / 2 } : null; });
log("plan mark to click", mark);
if (mark) { await page.mouse.click(mark.x, mark.y); await wait(page, 600); log("after plan click", await picked()); await shot(page, "d2b-plan-to-row"); }

// Find: Ctrl+F, type c108, Enter.
await page.keyboard.press("Control+f"); await wait(page, 200);
await page.keyboard.type("office 10"); await wait(page, 250);
log("find hits 'office 10'", await page.evaluate(() => [...document.querySelectorAll(".find-hit")].map((e) => e.innerText.replace(/\n/g, " "))));
await page.fill("[data-find-input]", "c108"); await wait(page, 200);
await shot(page, "d3-find");
await page.keyboard.press("Enter"); await wait(page, 800);
log("after find Enter", await picked());
await shot(page, "d4-find-landed");

// Full width.
await page.locator('[data-open-schedule="patching"]').click(); await wait(page, 1200);
await page.click("[data-schedule-wide]"); await wait(page, 300);
log("card width wide", await page.evaluate(() => { const g = document.querySelector(".sc-grid .jss_content") ?? document.querySelector(".sc-wrap"); return { card: Math.round(document.querySelector(".schedule-card").getBoundingClientRect().width), scrollW: g?.scrollWidth, clientW: g?.clientWidth }; }));
await shot(page, "d5-patching-wide");
await page.click("[data-schedule-wide]"); await wait(page, 200);

// Import with an unknown prefix -> review step.
const x = (v) => `<c t="inlineStr"><is><t>${v}</t></is></c>`;
const rows = [["Tag", "Description", "Location", "IP"], ["C-1-03", "Hall cam", "", "10.20.1.104"], ["ZZ-1-01", "Mystery box", "", "10.20.1.250"], ["DC-1-01", "Door", "", "10.20.1.251"]];
const sheet = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, j) => x(v).replace("<c ", `<c r="${String.fromCharCode(65 + j)}${i + 1}" `)).join("")}</row>`).join("")}</sheetData></worksheet>`;
writeFileSync(`${S}/review.xlsx`, zipSync({ "xl/worksheets/sheet1.xml": strToU8(sheet) }));
const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.click('button:has-text("Import .xlsx")')]);
await chooser.setFiles(`${S}/review.xlsx`); await wait(page, 1200);
log("toast", await page.evaluate(() => document.querySelector(".toast")?.textContent ?? ""));
log("review", await page.evaluate(() => document.querySelector("[data-import-review]")?.innerText.replace(/\n+/g, " | ") ?? "none"));
await shot(page, "d6-import-review");
await page.selectOption("[data-ir-block]", { label: "WAP" }); await wait(page, 100);
await page.click("[data-ir-add]"); await wait(page, 1000);
log("after add", await page.evaluate(() => document.querySelector(".toast")?.textContent ?? ""));
log("patching tags", await page.evaluate(() => [...document.querySelectorAll(".jss_worksheet tbody td[data-x='0']")].map((e) => e.textContent)));

// Selection panel: an IP Device's network facts and the jump to its row.
await page.click("[data-close-schedule]"); await wait(page, 300);
await page.keyboard.press("Control+f"); await page.keyboard.type("C-1-04"); await page.keyboard.press("Enter"); await wait(page, 700);
log("panel network", await page.evaluate(() => document.querySelector('[data-pp-sect="network"]')?.innerText.replace(/\n+/g, " | ") ?? "none"));
await shot(page, "d8-panel-network");
await page.click("[data-jump-patching]"); await wait(page, 900);
log("jump opened", await page.evaluate(() => ({ schedule: document.querySelector("[data-schedule]")?.getAttribute("data-schedule"), linked: [...document.querySelectorAll("tr.is-linked td[data-x='0']")].map((e) => e.textContent) })));
await page.click("[data-close-schedule]"); await wait(page, 300);

// Duplicate dialog.
await page.evaluate(() => document.querySelector("[data-duplicate-sheet]")?.click()); await wait(page, 500);
log("dup dialog", await page.evaluate(() => document.querySelector("[data-duplicate-dialog]")?.innerText.replace(/\n+/g, " | ") ?? "none"));
log("dup title", await page.inputValue("[data-duplicate-title]").catch(() => "n/a"));
await shot(page, "d7-duplicate-dialog");
log("errors", errors);
await browser.close();
