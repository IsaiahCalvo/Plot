// The checks scripts/audit-ui-20-color-look.mjs runs with AFTER=1: the new swatches and picker.
import { shapesNow } from "./lib/fill-style-walk.mjs";
import measure from "./audit-ui-20-color-measure.mjs";

export default async function checks({ page, check, shot, wait, popClip, rect, rail, narrow }) {
  const pop = ".fs-color-pop";
  await measure(page, check, "1440");
  const mine = async () => (await shapesNow(page)).find((s) => s.id === rect);
  const radios = page.locator(`${pop} .sw-group[aria-label="Drafting colors"] [role="radio"]`);
  check((await radios.count()) === 12, `twelve drafting colors as radios (${await radios.count()})`);
  // Arrow keys move between swatches; Tab stops once per group.
  await radios.nth(0).focus();
  await page.keyboard.press("ArrowRight");
  check(await radios.nth(1).evaluate((el) => el === document.activeElement), "ArrowRight moves to the next swatch");
  await page.keyboard.press("ArrowDown");
  check(await radios.nth(7).evaluate((el) => el === document.activeElement), "ArrowDown moves down one row");
  await page.locator(`${pop} [data-pick="#1e6fd9"]`).click();
  await wait(600);
  let now = await mine();
  check(now?.fill?.kind === "solid" && now.fill.color === "#1e6fd9", `a swatch fills it blue (${JSON.stringify(now?.fill)})`);
  check((await page.locator(pop).count()) === 1, "the popover stays open after a swatch");
  check((await page.locator(`${pop} [data-pick="#1e6fd9"]`).first().getAttribute("aria-checked")) === "true", "the blue swatch reads checked");
  check((await page.locator(`${pop} .cp-hex input`).inputValue()) === "1e6fd9", "the hex field follows the swatch");
  // Opacity: typed, then one arrow key on the bar.
  const pct = page.locator(`${pop} [data-cp-opacity]`);
  await pct.fill("abc");
  await pct.press("Enter");
  check(await page.locator(`${pop} .fs-pop-error`).isVisible(), "a bad opacity says how to type one");
  await pct.fill("50");
  await pct.press("Enter");
  await wait(600);
  now = await mine();
  check(now?.fill?.opacity === 0.5, `50 percent opacity saves (${JSON.stringify(now?.fill)})`);
  check((await page.locator(`[data-shape-id="${rect}"] .shape-fill`).getAttribute("opacity")) === "0.5", "the desk paints the fill at half opacity");
  check((await page.locator(`${pop} .cp-alpha`).getAttribute("aria-valuenow")) === "50", "the opacity bar follows the field");
  await page.locator(`${pop} .cp-alpha`).focus();
  await page.keyboard.press("ArrowLeft");
  await wait(1200);
  now = await mine();
  check(now?.fill?.opacity === 0.49 && (await pct.inputValue()) === "49", `ArrowLeft on the bar takes 1 percent off (${now?.fill?.opacity})`);
  await shot("d13-fill-popover-opacity", await popClip());
  // Undo takes back one change: the arrow key, not the typed 50.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  await wait(600);
  now = await mine();
  check(now?.fill?.opacity === 0.5, `one undo takes back one change (${now?.fill?.opacity})`);
  // An 8-digit hex sets color and opacity at once, and Enter closes.
  await page.locator(`${rail} [data-fs-swatch="line"]`).first().click();
  await page.waitForSelector(pop);
  const hex = page.locator(`${pop} .cp-hex input`);
  await hex.fill("#d32f2f66");
  await hex.press("Enter");
  await wait(600);
  now = await mine();
  check(now?.stroke.color === "#d32f2f" && now.stroke.opacity === 0.4, `#d32f2f66 makes the outline red at 40 percent (${JSON.stringify(now?.stroke)})`);
  check((await page.locator(pop).count()) === 0, "Enter in the hex field closes the popover");
  const outline = await page.locator(`[data-shape-id="${rect}"] [stroke-opacity]`).count();
  check(outline > 0, "the desk draws the outline see-through");
  const box = await page.locator(`[data-shape-id="${rect}"]`).first().boundingBox();
  if (box) await shot("d14-desk-opacity", { x: box.x - 30, y: box.y - 30, width: box.width + 60, height: box.height + 60 });
  if (!narrow) {
    await page.locator(`${rail} [data-fs-swatch="fill"]`).first().click();
    await page.waitForSelector(pop);
    const at = await page.locator(pop).boundingBox();
    check(at && at.width <= 260, `the popover keeps its width (${at?.width})`);
    // Phone width only must not break: the open popover still fits 390 px.
    await page.setViewportSize({ width: 390, height: 844 });
    await wait(600);
    await measure(page, check, "390");
    const small = await page.locator(pop).boundingBox();
    check(small && small.x >= 0 && small.x + small.width <= 390, `the popover fits 390 px (${small?.x}, ${small?.width})`);
    const fields = await page.locator(`${pop} .cp-row`).boundingBox();
    check(fields && fields.x + fields.width <= 390, "the hex and opacity row fits too");
    await shot("d15-popover-at-390", await popClip());
    await page.setViewportSize({ width: 1440, height: 900 });
    await wait(400);
  }
}
