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
    /** The first match on screen, else the first match: a pane can repeat its tab strip. */
    const pick = (selector) => {
      const all = [...document.querySelectorAll(selector)];
      return all.find(seen) ?? all[0] ?? null;
    };
    const frame = document.querySelector("[data-app-frame]");
    const phone = frame?.classList.contains("is-phone") === true;
    const stopFor = (node) => {
      const drawer = node.closest("[data-phone-drawer]")?.getAttribute("data-phone-drawer");
      if (drawer) {
        return drawer;
      }
      // The phone shows the same left panel in a drawer: Sheets and Stencil
      // have their own stops, and Layers, Notes and Schedules are tabs in the
      // Layers drawer.
      const leftPane = node.closest("[data-left-pane]")?.getAttribute("data-left-pane");
      if (leftPane) {
        return leftPane;
      }
      const region = node.closest("[data-region]")?.getAttribute("data-region");
      // The floating dock is not on the phone; its Tools drawer has its own tiles.
      return region === "left-rail" ? "stencil" : region === "right-rail" ? "props" : null;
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
          node: pick(`[data-sheet-tab="${tabMenu.getAttribute("data-tab-menu")}"]`),
          action: "contextmenu",
        });
      }
      // The right rail's More and its windows (rail-more.ts): their row or button is the door.
      const more = node.closest("[data-rail-more-pop]");
      if (more?.hasAttribute("hidden")) {
        out.push({ node: pick(`[data-rail-more="${more.getAttribute("data-rail-more-pop")}"]`), action: "click" });
      }
      const railWindow = node.closest("[data-rail-window-pop]");
      if (railWindow?.hasAttribute("hidden")) {
        out.push({ node: pick(`[data-rail-window="${railWindow.getAttribute("data-rail-window-pop")}"]`), action: "click" });
      }
      // Rayon's frame: one left panel, switched by the icon rail's buttons.
      const leftPane = node.closest("[data-left-pane]");
      if (leftPane?.hasAttribute("hidden")) {
        const name = leftPane.getAttribute("data-left-pane");
        out.push({ node: pick(`[data-left-panel="${name}"]`), action: "click" });
        out.push({ node: pick(`[data-phone-pane="${name}"]`), action: "click" });
      }
      const pane = node.closest("[data-rail-pane]");
      if (pane?.hasAttribute("hidden")) {
        const name = pane.getAttribute("data-rail-pane");
        out.push({ node: pick(`[data-rail-tab="${name}"]`), action: "click" });
        out.push({ node: pick(`[data-rail-strip="${name}"]`), action: "click" });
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
          // Properties, Layers, Notes and Schedules share the Layers drawer:
          // its tab when the drawer is up, its stop when it is not.
          out.push({ node: pick(`[data-phone-pane="${stop}"]`), action: "click" });
          const drawer = ["props", "notes", "schedules"].includes(stop) ? "layers" : stop;
          out.push({ node: pick(`.phone-bottom [data-phone-stop="${drawer}"]`), action: "click" });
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
    // The hidden `.chrome-proxies` copies are the verbs' addresses, never a
    // control a person sees, so no door leads to them.
    const targets = [...document.querySelectorAll(sel), ...proxies].filter((node) => !node.closest(".chrome-proxies"));
    for (const node of targets) {
      for (const door of doors(node)) {
        if (door.node && seen(door.node)) {
          door.node.setAttribute("data-walk-open", "1");
          return { action: door.action, isVerb: false };
        }
      }
    }
    // While a command runs the dock is swapped for its command bar, so a dock
    // control is not on the page at all. Done hands the dock back.
    const done = document.querySelector("[data-dock-slot] [data-command-done]");
    if (done && seen(done)) {
      done.setAttribute("data-walk-open", "1");
      return { action: "click", isVerb: false };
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
