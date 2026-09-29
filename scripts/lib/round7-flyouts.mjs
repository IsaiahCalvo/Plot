// Round 7, item 1: the dock and status-strip flyouts on Floating UI.
// Each open menu must sit inside the window, above the phone's bar, clear of
// the properties panel when the panel stands beside it, never cover its own
// button, and follow the button when the window is resized.

/** The open menu of one `[data-flyout]` button, its button and the walls. */
function measure(page, flyout) {
  return page.evaluate((name) => {
    const button = document.querySelector(`[data-flyout="${name}"]`);
    const menu = button?.parentElement?.querySelector(":scope > .popover") ?? button?.closest(".strip-anchor")?.querySelector(".popover");
    if (!button || !menu || menu.hidden) return null;
    const box = (node) => {
      const r = node.getBoundingClientRect();
      return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) };
    };
    const props = document.querySelector(".props-panel");
    const bar = document.querySelector(".region-phone");
    const floor = bar && bar.getClientRects().length > 0 ? bar.getBoundingClientRect().top : window.innerHeight;
    const m = box(menu);
    const b = box(button);
    const p = props && props.offsetWidth > 0 && !menu.closest(".props-panel") ? box(props) : null;
    const overlapsProps = Boolean(p && m.right > p.left + 0.5 && m.left < p.right && m.bottom > p.top && m.top < p.bottom);
    const coversButton = m.left < b.right - 1 && m.right > b.left + 1 && m.top < b.bottom - 1 && m.bottom > b.top + 1;
    const inside = m.left >= -0.5 && m.top >= -0.5 && m.right <= window.innerWidth + 0.5 && m.bottom <= floor + 0.5;
    return { menu: m, button: b, props: p, inside, overlapsProps, coversButton, floated: menu.dataset.float !== undefined };
  }, flyout);
}

export async function checkFlyouts(ctx, page, width) {
  const names = await page.$$eval("[data-flyout]", (nodes) => nodes.filter((n) => n.getClientRects().length > 0).map((n) => n.dataset.flyout));
  for (const name of names) {
    await page.click(`[data-flyout="${name}"]`);
    await page.waitForTimeout(200);
    const at = await measure(page, name);
    const ok = Boolean(at && at.floated && at.inside && !at.overlapsProps && !at.coversButton);
    ctx.report(`flyout-${name}-${width}`, ok, at ?? { why: "menu did not open" });
    if (name === "g-edit" || name === "zoom") await ctx.shot(page, `flyout-${name}-${width}`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(120);
  }
  return names;
}

/** Open the last dock group's menu, shrink the window, and the menu stays with its caret. */
export async function checkFlyoutFollows(ctx, page, from, to) {
  const name = await page.$$eval("[data-flyout^='g-']", (nodes) => nodes.filter((n) => n.getClientRects().length > 0).map((n) => n.dataset.flyout).pop());
  if (!name) return ctx.report("flyout-follows", false, { why: "no dock caret" });
  await page.click(`[data-flyout="${name}"]`);
  await page.waitForTimeout(200);
  const before = await measure(page, name);
  await page.setViewportSize(to);
  await page.waitForTimeout(500);
  const after = await measure(page, name);
  // Still open, still whole, and its foot still 11px over the caret it belongs to.
  const hugs = after ? Math.abs(after.button.top - after.menu.bottom - 11) <= 2 : false;
  ctx.report("flyout-follows", Boolean(after && after.inside && !after.overlapsProps && !after.coversButton && hugs), { name, before, after });
  await ctx.shot(page, `flyout-follows-${to.width}`);
  await page.keyboard.press("Escape");
  await page.setViewportSize(from);
  await page.waitForTimeout(300);
}
