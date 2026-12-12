// The second half of scripts/turned-view-look.mjs: marquee, Move plan, a library drop, undo,
// reload, Issue for pdftoppm, then a quick drag in a view turned 90°.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { issuePdf, readPdf } from "./control-sweep-pdf.mjs";
import { frameDiff } from "./turned-view-print.mjs";
import { deviceNamed, enterView, liveTurn, off, planToClient, shapesOf, turnView } from "./turned-view-kit.mjs";

export async function rest({ page, shot, wait, say, drag, dragDevice, leave, outDir, pdfBefore, frameIn, paperW }) {
  // 4. Marquee left to right around SW-1-01: it picks what looks inside the box.
  const sw = (await deviceNamed(page, "SW-1-01")).placement;
  const c = await planToClient(page, sw.xIn, sw.yIn);
  await drag({ x: c.x - 45, y: c.y - 45 }, { x: c.x + 45, y: c.y + 45 }, 8);
  const picked = await page.$$eval("[data-viewport] .device-mark.is-selected", (els) => els.map((el) => el.getAttribute("aria-label")?.split(",")[0]));
  say("marquee picked:", JSON.stringify(picked));
  await shot("6-marquee");
  await page.keyboard.press("Escape");
  await wait(300);
  // 5. Move plan: the plan and its Devices follow the cursor.
  const strip = page.locator("[data-move-plan]:visible").first();
  if (await strip.count()) {
    await strip.click();
    await wait(400);
    const before = (await deviceNamed(page, "SW-1-01")).placement;
    const from = await planToClient(page, before.xIn, before.yIn);
    const frame = await page.locator("[data-viewport]").boundingBox();
    const start = { x: frame.x + frame.width * 0.3, y: frame.y + frame.height * 0.3 };
    await drag(start, { x: start.x + 40, y: start.y + 18 });
    const after = (await deviceNamed(page, "SW-1-01")).placement;
    const now = await planToClient(page, after.xIn, after.yIn);
    say(`move plan by (40, 18) px: SW-1-01 moved on screen by (${(now.x - from.x).toFixed(1)}, ${(now.y - from.y).toFixed(1)}) px`);
    await shot("7-move-plan");
    await page.locator("[data-move-plan-done]:visible").first().click().catch(() => page.keyboard.press("Escape"));
    await wait(400);
  } else say("move plan: no button on the strip");
  // 6. Drop a library block where the cursor is.
  await page.locator('[data-left-panel="stencil"][aria-pressed="false"]').first().click().catch(() => {});
  await wait(300);
  await page.locator("[data-stencil-tab='libraries']").first().click().catch(() => {});
  await wait(300);
  const card = page.locator(".lib-card:visible").first();
  const count0 = (await shapesOf(page)).length;
  if (await card.count()) {
    await card.click();
    await wait(300);
    const frame = await page.locator("[data-viewport]").boundingBox();
    const at = { x: frame.x + frame.width * 0.6, y: frame.y + frame.height * 0.4 };
    await page.mouse.move(at.x, at.y, { steps: 4 });
    await wait(200);
    await shot("8-library-ghost");
    await page.mouse.click(at.x, at.y);
    await wait(800);
    const placed = (await shapesOf(page)).at(-1);
    const center = placed?.geom?.at;
    const shown = center ? await planToClient(page, center.xIn, center.yIn) : null;
    say(`library drop: shapes ${count0} -> ${(await shapesOf(page)).length}; its middle off the click by ${shown ? off(shown, at) : "?"} px`);
    await shot("9-library-dropped");
    await page.keyboard.press("Escape");
    await wait(300);
    // 7. Undo the drop.
    await page.keyboard.press("Control+z");
    await wait(800);
    say("after undo: shapes", (await shapesOf(page)).length);
  } else say("library: no card");
  await leave();
  // 8. Reload: the view still opens turned.
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await page.click('[data-sheet-tab="B1"]');
  await wait(1000);
  say("after reload, inside:", JSON.stringify(await enterView(page)));
  await shot("10-reloaded-inside");
  await leave();
  const pdfAfter = await issuePdf(page);
  if (pdfAfter) writeFileSync(path.join(outDir, "issued.pdf"), pdfAfter);
  if (pdfBefore) writeFileSync(path.join(outDir, "issued-before.pdf"), pdfBefore);
  say("print of the view after the edits (the Device moved, so some differ):", JSON.stringify(await frameDiff(pdfBefore, pdfAfter, frameIn, paperW, "Enlarged Plan", outDir)));
  // The issued page with the view, for a look.
  const pages = await readPdf(pdfAfter);
  const at = pages.findIndex((p) => p.text.includes("Enlarged Plan")) + 1;
  if (at > 0) execFileSync("pdftoppm", ["-r", "110", "-png", "-f", String(at), "-l", String(at), "-singlefile", path.join(outDir, "issued.pdf"), path.join(outDir, "issued-view-page")]);
  // 9. A view turned 90°: the drag still follows the cursor.
  await turnView(page, 90);
  const in90 = await enterView(page);
  say("90°, inside:", JSON.stringify(in90), "turned:", liveTurn(in90.transform) === 90);
  // The Device nearest the view's middle: the earlier moves may have put SW-1-01 out of it.
  const middle = await page.evaluate(() => {
    const r = document.querySelector("[data-viewport]").getBoundingClientRect();
    const marks = [...document.querySelectorAll("[data-viewport] .device-mark[data-device-id]")];
    const near = marks
      .map((el) => { const b = el.getBoundingClientRect(); return { name: el.getAttribute("aria-label")?.split(",")[0], d: Math.hypot(b.x + b.width / 2 - r.x - r.width / 2, b.y + b.height / 2 - r.y - r.height / 2) }; })
      .sort((a, b) => a.d - b.d)[0];
    return near?.name;
  });
  await dragDevice(middle ?? "SW-1-01", -50, 30);
  await shot("11-ninety-dragged");
  await leave();
}
