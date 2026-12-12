import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const bar = () => page.evaluate(() => { const s = document.querySelector("[data-dock-slot]"); return s ? s.innerText.replace(/\n+/g, " | ").slice(0, 300) : null; });
await page.keyboard.press("Control+k"); await wait(page, 300);
log("ctrl+k", { bar: await bar(), active: await page.evaluate(() => document.activeElement?.className) });
await shot(page, "p11-ctrlk");
await page.keyboard.type("rec"); await wait(page, 200);
log("typed rec", await bar());
await page.keyboard.press("Space"); await wait(page, 300);
log("space runs?", { tool: (await state(page)).tool, bar: await bar() });
await page.keyboard.press("Escape"); await wait(page); await page.keyboard.press("Escape"); await wait(page);
// type-anywhere unmapped letter
await page.keyboard.press("q"); await wait(page, 300);
log("q", { bar: await bar(), tool: (await state(page)).tool });
await page.keyboard.type("u"); await wait(page, 200);
log("qu", await bar());
await page.keyboard.press("Escape"); await wait(page);
// type "mo" expecting move matches, but m arms move immediately
await page.keyboard.press("m"); await wait(page, 200);
await page.keyboard.press("i"); await wait(page, 200);
log("typed mi (mirror alias)", { tool: (await state(page)).tool, bar: await bar() });
await page.keyboard.press("Escape"); await wait(page); await page.keyboard.press("Escape"); await wait(page);
// "ro" rotate alias
await page.keyboard.press("r"); await page.keyboard.press("o"); await wait(page, 200);
log("typed ro", { tool: (await state(page)).tool, bar: await bar() });
await page.keyboard.press("Escape"); await wait(page); await page.keyboard.press("Escape"); await wait(page);
// Space repeat last command
await page.keyboard.press("c"); await page.mouse.click(300, 400); await page.mouse.click(330, 400); await wait(page, 400);
log("after circle", (await state(page)).tool);
await page.keyboard.press("Space"); await wait(page, 300);
log("space repeat", { tool: (await state(page)).tool, bar: await bar() });
await page.keyboard.press("Escape"); await wait(page);
// Enter repeat
await page.keyboard.press("Enter"); await wait(page, 300);
log("enter repeat", { tool: (await state(page)).tool });
await page.keyboard.press("Escape"); await wait(page);
// V select, pressing same key twice toggles back?
await page.keyboard.press("l"); await wait(page); const t1 = (await state(page)).tool;
await page.keyboard.press("l"); await wait(page); const t2 = (await state(page)).tool;
log("L then L", { t1, t2 });
await page.keyboard.press("Escape"); await wait(page);
// Tooltip text vs key: hover dock buttons, collect tip text
const tips = [];
const btns = await page.$$("[data-desk-tool]");
for (const b of btns) {
  const bb = await b.boundingBox(); if (!bb) continue;
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  const t0 = Date.now(); let tip = null;
  for (let i = 0; i < 20 && !tip; i++) { await wait(page, 50); tip = await page.evaluate(() => { const t = [...document.querySelectorAll(".tooltip")].find(e => e.getClientRects().length && getComputedStyle(e).opacity !== "0"); return t ? t.innerText.replace(/\n/g, " ") : null; }); }
  tips.push(`${await b.getAttribute("data-desk-tool")}=${tip}@${Date.now() - t0}ms`);
  await page.mouse.move(700, 850); await wait(page, 100);
}
log("dock tips", tips.join(", "));
log("errors", errors);
await browser.close();
