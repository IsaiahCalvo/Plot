// UI audit 31, the fresh pass: the Sheet tabs, a tab's menu, the list button,
// + (add a Sheet), and the Sheets panel with a Section's menu. Called by
// scripts/audit-ui-31-look.mjs with its page.
export async function lookAtSheets({ page, wait, shot, facts, phone, want, text }) {
  if (!want("sheets")) return;
  facts.sheets = {};
  const s = facts.sheets;
  s.strip = "";
  await shot("d1-tabs");
  if (!phone) {
    const tab = page.locator("[data-sheet-tabs] [data-sheet-tab]").nth(1);
    const box = await tab.boundingBox();
    if (box) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
      await wait(400);
      s.tabMenu = await text(".sheet-menu");
      await shot("d2-tab-menu");
      await page.keyboard.press("Escape");
      await wait(200);
    }
    const plan = await page.locator('[data-sheet-tab="B2"]').first().boundingBox();
    if (plan) {
      await page.mouse.click(plan.x + plan.width / 2, plan.y + plan.height / 2, { button: "right" });
      await wait(400);
      s.planMenuFloor = await page.locator(".sheet-menu [data-sheet-floor]").count();
      await shot("d9-plan-tab-menu");
      await page.keyboard.press("Escape");
      await wait(200);
    }
    const list = page.locator("[data-sheet-tab-rail] .tab-all").first();
    if (await list.isVisible().catch(() => false)) {
      await list.click();
      await wait(400);
      s.listMenu = (await text(".popover:visible, [role=menu]:visible")).slice(0, 600);
      await shot("d3-tab-list");
      await page.keyboard.press("Escape");
    }
    await page.locator("[data-sheet-tab-rail] .tab-add").first().click();
    await wait(400);
    s.addCard = await text("[data-add-sheet-card]");
    await shot("d5-add-card");
    await page.keyboard.press("Escape");
    await wait(200);
    await page.locator('[data-sheet-tab="B2"]').first().dblclick();
    await wait(400);
    await shot("d6-tab-rename");
    s.rename = await page.locator("input:focus").first().evaluate((n) => n.outerHTML).catch(() => "");
    await page.keyboard.press("Escape");
    await wait(200);
  }
  if (phone) {
    await page.locator('[data-phone-stop="sheets"]:visible').last().click();
    await wait(600);
    await shot("e1-phone-sheets");
    s.phoneList = (await text("[data-sheets-list]")).slice(0, 300);
    const more = page.locator("[data-sheet-more]:visible").nth(1);
    if (await more.count()) {
      await more.click();
      await wait(500);
      s.phoneMenu = await text(".sheet-menu");
      await shot("e2-phone-sheet-menu");
      s.menuFits = await page.locator(".sheet-menu").first().evaluate((n) => { const r = n.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }).catch(() => null);
      await page.keyboard.press("Escape");
    }
    return;
  }
  const rail = page.locator('[data-rail-tab="sheets"], [data-left-tab="sheets"], [data-panel-tab="sheets"], button[aria-label="Sheets"]').first();
  s.railButton = await rail.count();
  if (await rail.isVisible().catch(() => false)) {
    await rail.click();
    await wait(500);
    s.panel = (await text("[data-sheets-list]")).slice(0, 1500);
    await shot("d4-sheets-panel");
    const head = page.locator("[data-sheets-list] .sl-head").nth(1);
    s.headCount = await head.count();
    const hb = await head.boundingBox().catch(() => null);
    if (hb) {
      await page.mouse.click(hb.x + 30, hb.y + hb.height / 2, { button: phone ? "left" : "right" });
      await wait(400);
      s.sectionMenu = await text("[data-section-menu]");
      await shot("d7-section-menu");
      await page.keyboard.press("Escape");
    }
    const row = page.locator('[data-sheet-row] .sl-row').nth(2);
    const rb = await row.boundingBox().catch(() => null);
    if (rb && !phone) {
      await page.mouse.click(rb.x + 40, rb.y + rb.height / 2, { button: "right" });
      await wait(400);
      s.rowMenu = await text(".sheet-menu");
      await shot("d8-row-menu");
      await page.keyboard.press("Escape");
    }
  }
}
