// Round 7, item 4: a read-only tab's fields look read-only and stay out of Tab.
// Opens the job in a second tab of the same browser context (the job lock is a
// BroadcastChannel), checks the panel, walks Tab, then takes over editing.

/** What only looks stays on in a read-only tab: folds, More and its Close, and links that go to a page, a table or a panel. */
const LOOKS = "[data-pp-fold], [data-layer-jump], [data-rail-more], [data-rail-close], [data-page-go], [data-pc-open-layers]";

/** What the right panel offers: fields that can still be typed in, and ones marked read-only. */
export function panelFacts(page) {
  return page.evaluate((looks) => {
    const fields = [...document.querySelectorAll("[data-selection-section] :is(input, textarea, select, button)")];
    const live = (f) => !f.disabled && !f.readOnly && f.tabIndex >= 0 && !f.matches(looks);
    const name = (f) => f.getAttribute("aria-label") || f.dataset.ppEdit || f.textContent.trim().slice(0, 24);
    const text = document.querySelector("[data-selection-section] input[readonly]");
    const style = text ? getComputedStyle(text) : null;
    return {
      readOnlyTab: document.documentElement.dataset.readonly !== undefined,
      saveWord: document.querySelector("[data-save-state]")?.textContent?.trim() ?? "",
      editable: fields.filter(live).map(name),
      marked: fields.filter((f) => f.readOnly || f.disabled).length,
      // A read-only text field has no fill and no border: it reads as a value.
      plain: style ? style.backgroundColor === "rgba(0, 0, 0, 0)" && style.borderTopColor === "rgba(0, 0, 0, 0)" : null,
    };
  }, LOOKS);
}

/** Press Tab `times` from the desk and list where focus landed inside the panel. */
export async function tabStops(page, times = 60) {
  await page.focus("[data-desk='sheet']").catch(() => {});
  const landed = new Set();
  for (let i = 0; i < times; i += 1) {
    await page.keyboard.press("Tab");
    const at = await page.evaluate(() => {
      const a = document.activeElement;
      if (!a || !a.closest("[data-selection-section]")) return null;
      return { what: a.getAttribute("aria-label") || a.dataset.ppEdit || a.textContent.trim().slice(0, 24), fixed: Boolean(a.readOnly || a.disabled) };
    });
    if (at) landed.add(JSON.stringify(at));
  }
  return [...landed].map((line) => JSON.parse(line));
}

export async function checkReadOnlyTab(ctx, browser, baseUrl, openJob, width = 1440, height = 900) {
  const context = await browser.newContext({ viewport: { width, height } });
  const first = await context.newPage();
  await openJob(first, baseUrl);
  const second = await context.newPage();
  await openJob(second, baseUrl);
  await second.waitForTimeout(400);
  const editor = await panelFacts(first);
  const reader = await panelFacts(second);
  ctx.report(`readonly-editor-${width}`, !editor.readOnlyTab && editor.editable.length > 3, editor);
  ctx.report(`readonly-fields-${width}`, reader.readOnlyTab && reader.editable.length === 0 && reader.marked > 5 && reader.plain === true, reader);
  await ctx.shot(second, `readonly-tab-${width}`);
  const stops = await tabStops(second);
  // Only the fold toggles may take focus; at 1024 the idle panel offers none.
  ctx.report(`readonly-tab-order-${width}`, stops.every((stop) => !stop.fixed), { stops });
  // Take over: this tab edits again, the other turns read-only.
  await second.getByRole("button", { name: "Take over editing", exact: true }).click();
  await second.waitForTimeout(2500);
  const after = await panelFacts(second);
  const lost = await panelFacts(first);
  ctx.report(`readonly-takeover-${width}`, !after.readOnlyTab && after.editable.length > 3 && lost.readOnlyTab && lost.editable.length === 0, { after, lost });
  await ctx.shot(first, `readonly-lost-${width}`);
  await context.close();
}
