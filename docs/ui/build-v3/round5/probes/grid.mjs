// Schedule grid: Tab wraps, Type picker shows its value, row numbers through a sort, one-step paste.
import { open, openJob, shot, log, wait } from "./lib.mjs";
const { browser, page, errors } = await open();
await openJob(page, "Maple");
await page.click('[aria-label="Schedules"]'); await wait(page, 300);
await page.locator('[data-open-schedule="camera"]').click(); await wait(page, 2500);
const cellAt = (x, y) => page.evaluate(([cx, cy]) => { const td = document.querySelector(`.jss_worksheet tbody tr:nth-child(${cy + 1}) td[data-x="${cx}"]`); td?.scrollIntoView({ block: "nearest", inline: "nearest" }); const b = td.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, [x, y]);
const selected = () => page.evaluate(() => { const td = document.querySelector(".jss_worksheet tbody td.highlight-selected, .jss_worksheet tbody td.highlight"); return td ? [td.dataset.x, td.dataset.y] : null; });
// Tab at the last column.
let at = await cellAt(6, 1); await page.mouse.click(at.x, at.y); await wait(page, 200);
log("before Tab", await selected());
await page.keyboard.press("Tab"); await wait(page, 200);
log("after Tab at last column", await selected());
await page.keyboard.press("Shift+Tab"); await wait(page, 200);
log("after Shift+Tab at first column", await selected());
// Typing in the last column, then Tab keeps the text and wraps.
at = await cellAt(6, 2); await page.mouse.click(at.x, at.y); await wait(page, 150);
await page.keyboard.type("Hall east"); await page.keyboard.press("Tab"); await wait(page, 500);
log("typed then Tab", { sel: await selected(), text: await page.evaluate(() => document.querySelector('.jss_worksheet tbody tr:nth-child(3) td[data-x="6"]')?.textContent) });
// Type picker.
at = await cellAt(1, 0); await page.mouse.dblclick(at.x, at.y); await wait(page, 500);
log("type picker", await page.evaluate(() => { const dd = document.querySelector(".jdropdown-container, .jdropdown"); const hdr = document.querySelector(".jdropdown-header"); return { open: !!dd, header: hdr?.value ?? hdr?.textContent, placeholder: hdr?.getAttribute("placeholder") }; }));
await shot(page, "g1-type-picker-open");
await page.keyboard.press("Escape"); await wait(page, 300);
// Sort by Tag descending, then look at the row numbers.
const head = await page.evaluate(() => { const td = document.querySelector('.jss_worksheet thead td[data-x="0"]'); const b = td.getBoundingClientRect(); return { x: b.right - 10, y: b.y + b.height / 2 }; });
await page.mouse.click(head.x, head.y); await wait(page, 400);
await page.mouse.click(head.x, head.y); await wait(page, 600);
log("rows after sort", await page.evaluate(() => [...document.querySelectorAll(".jss_worksheet tbody tr")].map((tr) => `${tr.children[0].textContent}:${tr.children[1].textContent}`)));
await shot(page, "g2-sorted-row-numbers");
log("errors", errors);
await browser.close();
