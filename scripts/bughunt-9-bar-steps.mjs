// Steps for scripts/bughunt-9-bar.mjs: one Device, many, a Shape, mixed, undo and redo, the panel shut.
import { readJob } from "./bughunt-8-kit.mjs";

export default async function run({ page, bar, pickName, shot, say, wait, toasts, file }) {
  await pickName("C-1-01");
  say("1 one camera:", await bar());
  await shot("b01-one");
  await pickName("C-1-02", true);
  await pickName("ACP-1-01", true);
  say("2 three Devices:", await bar());
  // The Typical list for a camera and a panel at once.
  await page.locator('[data-sel-bar="typical"]').click();
  await wait(300);
  const rows = await page.locator("[data-canvas-menu] [data-canvas-item]").allInnerTexts();
  say("3 typical rows:", rows.length, rows.slice(0, 8).join(" | "));
  await shot("b02-typical-mixed");
  await page.keyboard.press("Escape");
  await wait(200);
  say("3b after Esc:", await bar());
  // Send to closet list.
  await page.locator('[data-sel-bar="closet"]').click();
  await wait(300);
  say("4 closet rows:", (await page.locator("[data-canvas-menu] [data-canvas-item]").allInnerTexts()).join(" | "));
  await page.keyboard.press("Escape");
  // A Shape: click the line.
  await page.keyboard.press("Escape");
  await wait(200);
  const line = page.locator("[data-shape-id]").first();
  await line.click({ force: true });
  await wait(300);
  say("5 line:", await bar());
  await pickName("C-1-01", true);
  say("6 line + camera:", await bar());
  await shot("b03-mixed");
  // Duplicate from the bar.
  const before = readJob(file).devices.length;
  await page.locator('[data-sel-bar="duplicate"]').click();
  await wait(800);
  say("7 duplicate:", readJob(file).devices.length - before, "new | bar:", await bar(), "| toast:", await toasts());
  // Delete from the bar, then undo and redo.
  await page.locator('[data-sel-bar="delete"]').click();
  await wait(300);
  await page.getByRole("button", { name: "Leave a gap" }).click().catch(() => {});
  await wait(800);
  say("8 delete:", readJob(file).devices.length - before, "| bar:", await bar(), "| toast:", await toasts());
  await page.keyboard.press("Control+z");
  await wait(800);
  say("9 undo:", readJob(file).devices.length - before, "| bar:", await bar());
  await page.keyboard.press("Control+Shift+z");
  await wait(800);
  say("10 redo:", readJob(file).devices.length - before, "| bar:", await bar());
  await page.keyboard.press("Control+z");
  await wait(800);
  // The right panel shut: does Delete still work from the bar?
  // The right panel has no close; the left panel opens with F7 and moves the desk.
  await page.keyboard.press("F7");
  await wait(600);
  say("11 left panel open:", await page.evaluate(() => Math.round(document.querySelector("[data-viewport]")?.getBoundingClientRect().x ?? 0)));
  await pickName("C-1-02");
  say("12 left panel open, one camera:", await bar());
  await shot("b04-left-panel");
  const n0 = readJob(file).devices.length;
  await page.locator('[data-sel-bar="delete"]').click().catch((e) => say("delete click failed", e.message));
  await wait(300);
  await page.getByRole("button", { name: "Leave a gap" }).click().catch(() => {});
  await wait(800);
  say("13 delete with the left panel open:", readJob(file).devices.length - n0, "| toast:", await toasts());
  await page.keyboard.press("Control+z");
  await wait(800);
}
