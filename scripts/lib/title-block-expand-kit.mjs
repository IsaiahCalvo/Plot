// Shared steps for the Title block Expand look (scripts/title-block-expand-look.mjs)
// and its browser test (test/title-block-expand-walk.test.ts).

export const focusOf = (page) => page.locator("[data-desk]").first().getAttribute("data-focus");

/** Double-click the Drawing Title on the Sheet: Title block mode with the caret in it. */
export async function enterTitleBlock(page) {
  await page.locator('.title-strip [data-field="drawingTitle"]').first().dblclick({ force: true });
  await page.waitForSelector(".title-strip.is-editing:not(.tb-float-strip)");
  await page.waitForTimeout(250);
}

/** Freeze every running animation at `ms`, so a picture shows the middle of the flight. */
export async function freezeAt(page, ms) {
  await page.evaluate((at) => {
    for (const run of document.getAnimations()) {
      run.pause();
      run.currentTime = at;
    }
  }, ms);
}

export async function finishAll(page) {
  await page.evaluate(() => {
    for (const run of document.getAnimations()) {
      try {
        run.finish();
      } catch {
        // An infinite animation cannot finish; it is not ours.
      }
    }
  });
  await page.waitForTimeout(120);
}

/** Facts about the expanded copy and the page round it. */
export function expandFacts(page) {
  return page.evaluate(() => {
    const host = document.querySelector(".tb-expand");
    const card = host?.querySelector("[data-tb-expand-card]");
    const strip = document.querySelector(".title-strip.is-editing:not(.tb-float-strip)");
    const button = document.querySelector("[data-tb-expand]");
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) };
    };
    const region = document.querySelector(".region-desk");
    const scrim = host?.querySelector(".tb-expand-scrim");
    return {
      open: Boolean(host?.classList.contains("is-open")),
      hostCount: document.querySelectorAll(".tb-expand").length,
      flying: document.querySelectorAll(".tb-expand.is-flying").length,
      button: button?.textContent?.trim() ?? null,
      pressed: button?.getAttribute("aria-pressed") ?? null,
      line: document.querySelector('[data-edit-crumbs="titleBlock"] .mode-line')?.textContent ?? null,
      card: box(card),
      host: box(host),
      region: box(region),
      cardScrolls: card ? card.scrollWidth > card.clientWidth : null,
      scale: Number(host?.querySelector(".tb-float-strip.is-editing")?.style.getPropertyValue("--tb-scale") || 0),
      blur: scrim ? getComputedStyle(scrim).backdropFilter : null,
      pageScrollsSideways: document.documentElement.scrollWidth > window.innerWidth,
      cardFits: card ? card.getBoundingClientRect().left >= 0 && card.getBoundingClientRect().right <= window.innerWidth : null,
      active: document.activeElement?.closest?.(".tb-float-strip") ? `float:${document.activeElement.dataset.field}` : document.activeElement?.dataset?.field ? `sheet:${document.activeElement.dataset.field}` : `${document.activeElement?.tagName ?? "none"}.${String(document.activeElement?.className ?? "").split(" ")[0]}`,
      sheetOutline: strip?.querySelector(".tb-main") ? getComputedStyle(strip.querySelector(".tb-main")).outlineColor : null,
      ringStroke: strip?.querySelector(".tb-ring") ? getComputedStyle(strip.querySelector(".tb-ring")).stroke : null,
    };
  });
}

/** The words a field shows on the Sheet and in the copy. */
export function fieldWords(page, name) {
  return page.evaluate((field) => {
    const sheet = document.querySelector(`.title-strip:not(.tb-float-strip) [data-field="${field}"]`);
    const float = document.querySelector(`.tb-float-strip.is-editing [data-field="${field}"]`);
    return { sheet: sheet?.textContent ?? null, float: float?.textContent ?? null };
  }, name);
}

/**
 * A test-only bottom title block: Plot draws its title block up the right
 * edge only. This turns the Sheet's strip level along the paper's foot to show
 * that Expand needs no turn for it, and says so in the picture itself.
 */
export async function makeStripLevel(page) {
  await page.addStyleTag({
    content: `.title-strip:not(.tb-float-strip){top:auto!important;bottom:0.3in!important;right:0.3in!important;width:22.9in!important;height:2.32in!important}
.title-strip:not(.tb-float-strip)>.tb-inner{transform:translate(-50%,-50%)!important}`,
  });
  await page.evaluate(() => {
    const note = document.createElement("div");
    note.textContent = "Test picture: the title block is moved to the bottom of the Sheet by this script. Plot has no bottom title block yet.";
    note.style.cssText = "position:fixed;left:50%;bottom:72px;transform:translateX(-50%);z-index:9999;background:#fff3c4;color:#4a3b00;font:12px/1.4 sans-serif;padding:4px 10px;border-radius:6px;box-shadow:0 1px 4px #0003;max-width:90vw;text-align:center";
    document.body.append(note);
  });
}
