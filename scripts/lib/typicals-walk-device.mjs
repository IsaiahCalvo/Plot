// The Typicals walk, part 1: a Device's split bubble, its Typical and Cable in
// the right panel, set by hand and back to the default, undo and redo, and bad
// values refused in words.
import { bubbleOf, pickDevice, showDevice } from "./typicals-walk-kit.mjs";

export async function checkBubbles(ctx, page) {
  await showDevice(page, "C-1-02");
  const cam = await bubbleOf(page, "C-1-02");
  const wap = await bubbleOf(page, "WAP-1-01");
  const reader = await bubbleOf(page, "CR-1-01");
  const contact = await bubbleOf(page, "DC-1-01");
  ctx.report("bubbles-show", cam?.cable === "(2)A1" && cam?.typical === "N1" && wap?.typical === "TBD" && wap?.cable === "TBD" && reader?.cable === "L" && reader?.typical === "A1" && contact?.cable === "" && contact?.typical === "", { cam, wap, reader, contact });
  await ctx.shot(page, "bubbles-b01-100");
}

async function typicalSelect(page) {
  return page.locator("[data-link-select='typical']").first();
}

export async function checkPanelTypical(ctx, page) {
  const picked = await pickDevice(page, "C-1-01");
  ctx.report("panel-has-typical", picked);
  await ctx.shot(page, "panel-device-links");
  const select = await typicalSelect(page);
  await select.selectOption("tbd");
  await page.waitForTimeout(400);
  const tbd = await bubbleOf(page, "C-1-01");
  const marked = await page.locator(".pp-row[data-override] [data-link-select]").count();
  ctx.report("panel-set-tbd", tbd?.typical === "TBD" && tbd?.cable === "TBD" && marked === 1, { tbd, marked });
  await ctx.shot(page, "panel-override-tbd");
  await page.keyboard.press("Escape");
  await page.locator("[data-desk]").focus();
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(400);
  const undone = await bubbleOf(page, "C-1-01");
  await page.keyboard.press("Control+y");
  await page.waitForTimeout(400);
  const redone = await bubbleOf(page, "C-1-01");
  ctx.report("panel-undo-redo", undone?.typical === "N1" && undone?.cable === "A1" && redone?.typical === "TBD", { undone, redone });
  await pickDevice(page, "C-1-01");
  await page.click("[data-link-reset='typical']");
  await page.waitForTimeout(400);
  const back = await bubbleOf(page, "C-1-01");
  ctx.report("panel-use-default", back?.typical === "N1" && back?.cable === "A1", { back });
}

export async function checkPanelCable(ctx, page) {
  await pickDevice(page, "C-1-03");
  const field = page.locator("[data-pp-edit='device-cable']").first();
  await field.fill("L,D1");
  await field.press("Enter");
  await page.waitForTimeout(400);
  const set = await bubbleOf(page, "C-1-03");
  await pickDevice(page, "C-1-03");
  const again = page.locator("[data-pp-edit='device-cable']").first();
  await again.fill("Q9");
  await again.press("Enter");
  await page.waitForTimeout(300);
  const error = (await page.locator(".pp-error").first().textContent().catch(() => "")) ?? "";
  const kept = await again.inputValue().catch(() => "");
  ctx.report("panel-cable-typed", set?.cable === "L,D1", { set });
  ctx.report("panel-cable-refused", /Q9 is not/.test(error) && kept === "Q9", { error, kept });
  await ctx.shot(page, "panel-cable-refused");
  await again.press("Escape");
  await pickDevice(page, "C-1-03");
  const blank = page.locator("[data-pp-edit='device-cable']").first();
  await blank.fill("");
  await blank.press("Enter");
  await page.waitForTimeout(400);
  const empty = await bubbleOf(page, "C-1-03");
  ctx.report("panel-cable-blank", empty?.cable === "" && empty?.typical === "N1", { empty });
}
