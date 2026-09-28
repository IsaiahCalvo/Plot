// Part 2 of the desktop walk: Renumber, Layers, the page picker. Reads its page from walk-desktop.mjs.
import { log, wait } from "./probes/lib.mjs";
const { page, browser, errors, shot, tags, toast } = globalThis.walk;
const PDF3 = "/tmp/claude-0/-home-user-Plot/d133591a-8e93-5b8b-a5b6-482118a9600f/scratchpad/wfc/three-page.pdf";
const camerasByRows = () => page.evaluate(() => {
  const marks = [...document.querySelectorAll("[data-device-layer] [data-device-id]")].filter((e) => /^C-/.test(e.textContent.trim()));
  const spots = marks.map((e) => { const r = e.getBoundingClientRect(); return { name: e.textContent.trim(), x: r.x + r.width / 2, y: r.y + r.height / 2, h: r.height }; });
  spots.sort((a, b) => a.y - b.y || a.x - b.x);
  const rows = []; let start = -1e9;
  for (const s of spots) { if (!rows.length || s.y - start > s.h * 0.75) { rows.push([]); start = s.y; } rows.at(-1).push(s); }
  return rows.flatMap((r) => r.sort((a, b) => a.x - b.x)).map((s) => s.name);
});

// 3. Renumber: pick everything, Renumber from the right panel, preview, Down, then Across and Enter.
await page.click("[data-desk]", { position: { x: 5, y: 5 } }).catch(() => {});
log("3 cameras before (reading order)", await camerasByRows());
await page.keyboard.press("Control+a"); await wait(page, 400);
await page.click("[data-renumber-start]"); await wait(page, 400);
await shot("d4-renumber-preview");
log("3 prompt", await page.evaluate(() => document.querySelector("[data-renumber-stack] .command-prompt")?.textContent));
log("3 badges", await page.evaluate(() => [...document.querySelectorAll(".renumber-badge")].length));
await page.click('[data-renumber-order="columns"]'); await wait(page, 300);
await shot("d5-renumber-down");
await page.keyboard.press("Enter"); await wait(page, 500);
log("3 Down: toast", await toast());
log("3 Down: cameras in reading order now", await camerasByRows());
await page.keyboard.press("Control+z"); await wait(page, 400);
log("3 undo puts them back", await camerasByRows());
// Click order: the three last cameras in reading order, clicked backwards, take the first numbers.
const last3 = (await camerasByRows()).slice(-3).reverse();
await page.keyboard.press("Control+a"); await wait(page, 300);
await page.click("[data-renumber-start]"); await wait(page, 300);
for (const name of last3) {
  const q = await page.evaluate((n) => { const e = [...document.querySelectorAll("[data-device-layer] [data-device-id]")].find((x) => x.textContent.trim() === n); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + Math.min(6, b.height / 2) }; }, name);
  await page.mouse.click(q.x, q.y); await wait(page, 200);
}
await shot("d5b-renumber-click-order");
log("3 click prompt", await page.evaluate(() => document.querySelector("[data-renumber-stack] .command-prompt")?.textContent));
await page.click("[data-renumber-done]"); await wait(page, 500);
log("3 click order: cameras in reading order now", await camerasByRows());
await page.keyboard.press("Control+z"); await wait(page, 400);
// Esc leaves the tags alone
await page.keyboard.press("Control+a"); await wait(page, 300);
await page.click("[data-renumber-start]"); await wait(page, 300);
await page.keyboard.press("Escape"); await wait(page, 300);
log("3 Esc: stack gone", await page.evaluate(() => !document.querySelector("[data-renumber-stack]")), await toast());
await page.keyboard.press("Escape");

// 4. Layers: add, rename, move a Device by the panel select and by right-click, colour, reorder, lock stays shown, delete.
await page.click('[aria-label="Layers"]'); await wait(page, 300);
await page.click("[data-layer-add]"); await wait(page, 300);
await page.keyboard.type("Demolition"); await page.keyboard.press("Enter"); await wait(page, 300);
log("4 first rows", await page.evaluate(() => [...document.querySelectorAll(".layer-row .layer-name")].slice(0, 3).map((e) => e.textContent)));
const at = (name) => page.evaluate((n) => { const e = [...document.querySelectorAll("[data-device-layer] [data-device-id]")].find((x) => x.textContent.trim() === n); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + Math.min(6, b.height / 2) }; }, name);
let p = await at("CR-1-01"); await page.mouse.click(p.x, p.y); await wait(page, 300);
const demoId = await page.evaluate(() => [...document.querySelectorAll("[data-pp-layer] option")].find((o) => o.textContent === "Demolition")?.value);
await page.selectOption("[data-pp-layer]", demoId); await wait(page, 400);
log("4 toast after select", await toast());
log("4 CR-1-01 layer now", await page.evaluate(() => document.querySelector("[data-pp-layer]")?.selectedOptions[0]?.textContent));
await shot("d6-layer-select");
p = await at("CR-1-02"); await page.mouse.click(p.x, p.y, { button: "right" }); await wait(page, 300);
await page.hover('[data-canvas-sub="move-layer"]'); await wait(page, 300);
await shot("d7-move-to-layer-menu");
await page.click(`[data-canvas-item="to-layer:${demoId}"]`); await wait(page, 400);
log("4 right-click toast", await toast());
await page.hover(`.layer-row[data-layer-id="${demoId}"]`); await page.click(`[data-layer-hide="${demoId}"]`); await wait(page, 300);
log("4 CR-1-01/02 shown after hiding Demolition", (await tags()).filter((t) => t === "CR-1-01" || t === "CR-1-02"));
await page.click(`[data-layer-hide="${demoId}"]`); await wait(page, 200);
await page.click(`[data-layer-color="${demoId}"]`); await wait(page, 200);
await shot("d8-layer-colour");
await page.click('[data-swatch="#dc2626"]'); await wait(page, 300);
log("4 pill colour", await page.evaluate((id) => getComputedStyle(document.querySelector(`[data-layer-color="${id}"] .pp-pill`)).backgroundColor, demoId));
await page.dragAndDrop(`.layer-row[data-layer-id="${demoId}"]`, '.layer-row[data-layer-id="layer-doors"]'); await wait(page, 400);
log("4 order after drag", await page.evaluate(() => [...document.querySelectorAll(".layer-row .layer-name")].slice(0, 3).map((e) => e.textContent)));
await page.hover('.layer-row[data-layer-id="layer-underlay"]'); await page.click('[data-layer-lock="layer-underlay"]'); await page.mouse.move(700, 450); await wait(page, 300);
log("4 lock icon shown while locked, off hover", await page.evaluate(() => getComputedStyle(document.querySelector('[data-layer-lock="layer-underlay"]')).visibility));
await page.hover(`.layer-row[data-layer-id="${demoId}"]`); await page.click(`[data-layer-more="${demoId}"]`); await wait(page, 200);
await page.click('[data-layer-item="delete"]'); await wait(page, 300);
await shot("d9-delete-layer");
log("4 delete dialog", await page.evaluate(() => document.querySelector("[data-layer-delete] .dialog")?.innerText.replace(/\n+/g, " | ")));
await page.keyboard.press("Enter"); await wait(page, 400);
log("4 after delete", await toast(), (await tags()).filter((t) => t.startsWith("CR-1-0")).length);
await page.click('[data-layer-lock="layer-underlay"]'); await wait(page, 200);

// 5. Page picker, then Replace keeps the scale for a same-size page and asks for another size.
const scaleRow = () => page.evaluate(() => document.body.innerText.match(/Scale\n([^\n]*)/)?.[1]);
await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await wait(page, 200);
log("5 scale before", await scaleRow());
const place = async () => { const [c] = await Promise.all([page.waitForEvent("filechooser"), page.locator('.dock-slot label:has(input[type=file])').first().click()]); await c.setFiles(PDF3); await page.waitForSelector("[data-page-picker] canvas"); await wait(page, 1500); };
await place(); await shot("d10-page-picker");
log("5 cards", await page.evaluate(() => [...document.querySelectorAll(".page-card")].map((e) => e.innerText.replace(/\n/g, " "))));
await page.click('[data-page="2"]'); await wait(page, 2000);
log("5 same size page: toast / scale", await toast(), await scaleRow());
await place(); await page.click('[data-page="3"]'); await page.waitForSelector("[data-keep-scale]"); await wait(page, 200);
await shot("d11-keep-scale");
await page.click("[data-keep-scale-yes]"); await wait(page, 2000);
log("5 other size, kept: toast / scale", await toast(), await scaleRow());
await shot("d12-page-3-placed");
log("errors", errors);
await browser.close();
