/**
 * The doors version 2's chrome puts between a person and a control: a split
 * button's flyout, a collapsed rail, a rail tab, a phone drawer, a sheet tab's
 * own context menu. Both Playwright walks press controls the way he would, so
 * the pressing lives here once instead of twice.
 */

export async function visible(page, selector) {
  return page.locator(`${selector} >> visible=true`);
}

/** Is anything matching this on the screen right now? */
export async function onScreen(page, selector) {
  return (await page.locator(`${selector} >> visible=true`).count()) > 0;
}

export async function dismissDialogs(page) {
  if ((await page.locator(".dialog-backdrop").count()) > 0) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(120);
  }
}

/**
 * Version 2's chrome keeps every verb at one address, but that address can be
 * inside a collapsed rail, a split button's flyout, a hidden rail tab, a phone
 * drawer or the sheet tab's context menu. This finds the control a person would
 * press to bring the wanted hook into view, and presses it, the way he would.
 *
 * It marks the opener with `data-walk-open` rather than trying to build a CSS
 * address for a `data-forward` value full of brackets and quotes.
 */
export async function openerFor(page, selector) {
  return page.evaluate((sel) => {
    document.querySelectorAll("[data-walk-open]").forEach((node) => node.removeAttribute("data-walk-open"));
    const seen = (node) => {
      if (!(node instanceof HTMLElement)) {
        return false;
      }
      const box = node.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && getComputedStyle(node).visibility !== "hidden";
    };
    const frame = document.querySelector("[data-app-frame]");
    const phone = frame?.classList.contains("is-phone") === true;
    const stopFor = (node) => {
      const drawer = node.closest("[data-phone-drawer]")?.getAttribute("data-phone-drawer");
      if (drawer) {
        return drawer;
      }
      const region = node.closest("[data-region]")?.getAttribute("data-region");
      return region === "left-rail" ? "stencil" : region === "right-rail" ? "layers" : region === "tool-bar" ? "tools" : null;
    };
    /** Every door that could stand between us and this control, nearest first. */
    const doors = (node) => {
      const out = [];
      const flyout = node.closest(".popover.flyout");
      if (flyout?.hasAttribute("hidden")) {
        out.push({ node: flyout.parentElement?.querySelector(":scope > [data-flyout]"), action: "click" });
      }
      const tabMenu = node.closest(".popover.tab-menu");
      if (tabMenu?.hasAttribute("hidden")) {
        out.push({
          node: document.querySelector(`[data-sheet-tab="${tabMenu.getAttribute("data-tab-menu")}"]`),
          action: "contextmenu",
        });
      }
      const pane = node.closest("[data-rail-pane]");
      if (pane?.hasAttribute("hidden")) {
        const name = pane.getAttribute("data-rail-pane");
        out.push({ node: document.querySelector(`[data-rail-tab="${name}"]`), action: "click" });
        out.push({ node: document.querySelector(`[data-rail-strip="${name}"]`), action: "click" });
      }
      const rail = node.closest(".rail-right, .rail-left");
      if (rail) {
        const side = rail.classList.contains("rail-right") ? "right" : "left";
        if (frame?.classList.contains(side === "right" ? "is-right-closed" : "is-left-closed")) {
          out.push({ node: rail.querySelector(`.rail-strip [data-toggle-rail="${side}"]`), action: "click" });
        }
      }
      if (phone) {
        const stop = stopFor(node);
        if (stop !== null && frame.getAttribute("data-phone-open") !== stop) {
          out.push({ node: document.querySelector(`.phone-bottom [data-phone-stop="${stop}"]`), action: "click" });
        }
      }
      return out;
    };
    // A visible proxy is the verb itself, not a door to it: pressing it is the press.
    const proxies = [...document.querySelectorAll("[data-forward]")].filter(
      (node) => node.getAttribute("data-forward") === sel,
    );
    for (const proxy of proxies) {
      if (seen(proxy)) {
        proxy.setAttribute("data-walk-open", "1");
        return { action: "click", isVerb: true };
      }
    }
    for (const node of [...document.querySelectorAll(sel), ...proxies]) {
      for (const door of doors(node)) {
        if (door.node && seen(door.node)) {
          door.node.setAttribute("data-walk-open", "1");
          return { action: door.action, isVerb: false };
        }
      }
    }
    return null;
  }, selector);
}

/**
 * Press a control the way he would: if it is behind a door, open the door
 * first. A verb reached through its visible `data-forward` proxy counts as
 * pressed, because that proxy click is what a person's click does.
 */
export async function clickFirst(page, selector, options = {}) {
  const { keepDialogs = false, ...clickOptions } = options;
  if (!keepDialogs) {
    await dismissDialogs(page);
  }
  for (let pass = 0; pass < 5; pass += 1) {
    const here = page.locator(`${selector} >> visible=true`);
    if ((await here.count()) > 0) {
      const target = here.first();
      if (await target.isDisabled()) {
        return { ok: false, note: `disabled: ${selector}` };
      }
      try {
        await target.click({ timeout: 5000, ...clickOptions });
        await page.waitForTimeout(120);
        return { ok: true, note: "clicked" };
      } catch (error) {
        return { ok: false, note: error instanceof Error ? error.message.split("\n")[0] : "click failed" };
      }
    }
    const opener = await openerFor(page, selector);
    if (!opener) {
      return { ok: false, note: `not visible: ${selector}` };
    }
    const door = page.locator("[data-walk-open]").first();
    if (await door.isDisabled().catch(() => false)) {
      return { ok: false, note: `disabled: ${selector}` };
    }
    const press = opener.action === "contextmenu" ? { button: "right" } : {};
    try {
      await door.click({ timeout: 4000, force: true, ...press, ...(opener.isVerb ? clickOptions : {}) });
    } catch (error) {
      return { ok: false, note: error instanceof Error ? error.message.split("\n")[0] : "opener click failed" };
    }
    await page.waitForTimeout(140);
    if (opener.isVerb) {
      return { ok: true, note: "clicked its visible control" };
    }
  }
  return { ok: false, note: `never came into view: ${selector}` };
}

/** Open a flyout, a rail pane or a phone drawer and say whether it is showing. */
export async function ensureOpen(page, toggleSelector, popoverSelector) {
  await dismissDialogs(page);
  const open = page.locator(`${popoverSelector}:not([hidden])`).first();
  if ((await open.count()) > 0 && (await open.isVisible())) {
    return true;
  }
  const clicked = await clickFirst(page, toggleSelector);
  if (!clicked.ok) {
    return false;
  }
  await page.waitForTimeout(80);
  return (await page.locator(`${popoverSelector}:not([hidden])`).first().isVisible().catch(() => false)) === true;
}
