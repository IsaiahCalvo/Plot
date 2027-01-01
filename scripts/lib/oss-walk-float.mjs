// Floating UI and focus-trap checks for `scripts/oss-swap-walk.mjs`.
import { focusWhere, rectOf } from "./oss-walk-kit.mjs";

/**
 * A tooltip asked for a side with no room must not cover its own control: a
 * probe button flush with the window's top asks for "top", one flush with the
 * right edge asks for "right". Both use Plot's real tooltip.
 */
export async function checkTooltip(ctx, page, width) {
  for (const probe of [
    { name: "top", style: "top:0;left:40%", side: "top" },
    { name: "right", style: "top:40%;right:0", side: "right" },
  ]) {
    const anchor = await page.evaluate(({ style, side, name }) => {
      document.querySelectorAll("[data-walk-probe]").forEach((n) => n.remove());
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.walkProbe = "";
      button.dataset.tip = `Probe at the ${name} edge`;
      button.dataset.tipSide = side;
      button.textContent = "Probe";
      button.setAttribute("style", `position:fixed;${style};z-index:9999;height:28px;padding:0 8px`);
      document.body.append(button);
      const r = button.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }, probe);
    await page.mouse.move(anchor.x, anchor.y);
    await page.waitForTimeout(1200);
    const tip = await rectOf(page, ".tooltip:not([hidden])");
    const covers = tip ? tip.left < anchor.right - 1 && tip.right > anchor.left + 1 && tip.top < anchor.bottom - 1 && tip.bottom > anchor.top + 1 : null;
    ctx.report(`tooltip-${probe.name}-${width}`, Boolean(tip && tip.inside && !covers), { tip, covers });
    const clip = probe.name === "top"
      ? { x: Math.max(0, anchor.left - 200), y: 0, width: 420, height: 90 }
      : { x: Math.max(0, width - 320), y: Math.max(0, anchor.top - 40), width: Math.min(320, width), height: 110 };
    await ctx.shot(page, `tooltip-${probe.name}-${width}`, { clip });
    await page.mouse.move(5, 300);
    await page.waitForTimeout(150);
  }
  await page.evaluate(() => document.querySelectorAll("[data-walk-probe]").forEach((n) => n.remove()));
}

/** A right-click in the far bottom-right corner of the desk keeps the whole menu in view. */
export async function checkCornerMenu(ctx, page, width) {
  const at = await page.evaluate(() => {
    const r = document.querySelector("[data-viewport]").getBoundingClientRect();
    const bar = document.querySelector(".region-phone");
    const floor = bar && bar.getClientRects().length > 0 ? bar.getBoundingClientRect().top : window.innerHeight;
    return { x: Math.round(Math.min(r.right, window.innerWidth) - 14), y: Math.round(Math.min(r.bottom, floor) - 14) };
  });
  await page.evaluate(({ x, y }) => {
    const node = document.elementFromPoint(x, y);
    node?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 }));
  }, at);
  await page.waitForTimeout(300);
  const menu = await rectOf(page, "[data-canvas-menu]");
  ctx.report(`corner-menu-${width}`, Boolean(menu && menu.inside), { at, menu });
  await ctx.shot(page, `corner-menu-${width}`);
  // Open the submenu too, if the menu has one: it must land inside as well.
  const sub = await page.$("[data-canvas-menu] [data-canvas-sub]");
  if (sub) {
    await sub.hover();
    await sub.click().catch(() => {});
    await page.waitForTimeout(250);
    const subRect = await rectOf(page, ".canvas-menu.is-sub");
    if (subRect) {
      ctx.report(`corner-submenu-${width}`, subRect.inside, { subRect });
      await ctx.shot(page, `corner-submenu-${width}`);
    }
  }
  await page.keyboard.press("Escape");
  await page.mouse.click(5, 5).catch(() => {});
  await page.evaluate(() => document.querySelectorAll(".canvas-menu").forEach((n) => n.remove()));
}

/** Tab and Shift Tab stay in the shortcut sheet; Esc closes it. */
export async function checkModalTrap(ctx, page, width) {
  await page.focus("[data-desk='sheet']").catch(() => {});
  await page.keyboard.press("F1");
  const opened = await page.waitForSelector("[data-shortcut-sheet]", { timeout: 3000 }).then(() => true, () => false);
  if (!opened) return ctx.report(`modal-trap-${width}`, false, { why: "shortcut sheet did not open" });
  await page.waitForTimeout(200);
  const escaped = [];
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press(i % 3 === 2 ? "Shift+Tab" : "Tab");
    const where = await focusWhere(page);
    if (!where.inModal) escaped.push(where.at);
  }
  await ctx.shot(page, `modal-trap-${width}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  const open = await page.evaluate(() => Boolean(document.querySelector("[data-shortcut-sheet]")));
  ctx.report(`modal-trap-${width}`, escaped.length === 0 && !open, { escapedCount: escaped.length, escapedTo: escaped.slice(0, 3), closed: !open });
}
