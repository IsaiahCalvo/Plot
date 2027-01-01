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

/**
 * Wait until the open menu is placed and its pop-in has finished. The menu slides
 * in by --slide over --dur-fade, and getBoundingClientRect reads the slide, so a
 * fixed wait measured it mid-slide on a busy machine (UI audit 14: the flaky walk).
 */
function settled(page, flyout) {
  return page
    .waitForFunction(
      (name) => {
        const button = document.querySelector(`[data-flyout="${name}"]`);
        const menu = button?.parentElement?.querySelector(":scope > .popover") ?? button?.closest(".strip-anchor")?.querySelector(".popover");
        if (!menu || menu.hidden || menu.dataset.float === undefined) return false;
        return menu.getAnimations({ subtree: true }).every((a) => a.playState !== "running" && a.playState !== "pending");
      },
      flyout,
      { timeout: 4000, polling: "raf" },
    )
    .catch(() => {});
}

/**
 * The flyout buttons on screen, read once the dock has drawn its carets: the job opens before its chrome has painted on
 * a busy machine. The wait and the list are one read. As two, a paint between them gave a list with no dock in it (KAL-1064).
 */
async function shownFlyouts(page) {
  const names = () => [...document.querySelectorAll("[data-flyout]")].filter((n) => n.getClientRects().length > 0).map((n) => n.dataset.flyout);
  const drawn = await page
    .waitForFunction(
      () => {
        const shown = [...document.querySelectorAll("[data-flyout]")].filter((n) => n.getClientRects().length > 0).map((n) => n.dataset.flyout);
        return shown.some((name) => name.startsWith("g-")) ? shown : false;
      },
      null,
      { timeout: 30_000 },
    )
    .then((handle) => handle.jsonValue(), () => null);
  return drawn ?? page.evaluate(names);
}

export async function checkFlyouts(ctx, page, width) {
  const names = await shownFlyouts(page);
  for (const name of names) {
    await page.click(`[data-flyout="${name}"]`);
    await settled(page, name);
    const at = await measure(page, name);
    const ok = Boolean(at && at.floated && at.inside && !at.overlapsProps && !at.coversButton);
    ctx.report(`flyout-${name}-${width}`, ok, at ?? { why: "menu did not open" });
    if (name === "g-edit" || name === "zoom") await ctx.shot(page, `flyout-${name}-${width}`);
    await page.keyboard.press("Escape");
    await page.waitForFunction((n) => {
      const button = document.querySelector(`[data-flyout="${n}"]`);
      const menu = button?.parentElement?.querySelector(":scope > .popover") ?? button?.closest(".strip-anchor")?.querySelector(".popover");
      return !menu || menu.hidden;
    }, name, { timeout: 2000 }).catch(() => {});
  }
  return names;
}

/** Open the last dock group's menu, shrink the window, and the menu stays with its caret. */
export async function checkFlyoutFollows(ctx, page, from, to) {
  const name = (await shownFlyouts(page)).filter((shown) => shown.startsWith("g-")).pop();
  if (!name) {
    // Say what the page shows instead, so a failure names its cause.
    const shows = await page.evaluate(() => ({
      desk: document.querySelector("[data-desk]")?.getAttribute("data-desk"),
      save: document.querySelector("[data-save-state]")?.getAttribute("data-save-state"),
      flyouts: [...document.querySelectorAll("[data-flyout]")].map((n) => `${n.dataset.flyout}:${n.getClientRects().length > 0 ? "shown" : "hidden"}`),
      dialog: document.querySelector("[aria-modal='true']")?.textContent?.trim().slice(0, 120),
      width: innerWidth,
    }));
    return ctx.report("flyout-follows", false, { why: "no dock caret", shows });
  }
  await page.click(`[data-flyout="${name}"]`);
  await settled(page, name);
  const before = await measure(page, name);
  await page.setViewportSize(to);
  // The dock refits to the new width, then Floating UI follows the caret: wait for both, not a fixed time.
  await page.waitForFunction(
    ([w, h]) => window.innerWidth === w && window.innerHeight === h,
    [to.width, to.height],
    { timeout: 4000 },
  ).catch(() => {});
  await settled(page, name);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const after = await measure(page, name);
  // Still open, still whole, and its foot still 11px over the caret it belongs to.
  const hugs = after ? Math.abs(after.button.top - after.menu.bottom - 11) <= 2 : false;
  ctx.report("flyout-follows", Boolean(after && after.inside && !after.overlapsProps && !after.coversButton && hugs), { name, before, after });
  await ctx.shot(page, `flyout-follows-${to.width}`);
  await page.keyboard.press("Escape");
  await page.setViewportSize(from);
  await page.waitForTimeout(300);
}
