// The Typicals walk, part 3: the schedule grid's Cable and Typical columns,
// Issue naming every TBD, a reload keeping it all, the phone card, and the
// panel from the keyboard alone.
import { bubbleOf, detailColumns, openPane, openSheetTab, showDevice, waitSaved } from "./typicals-walk-kit.mjs";

export async function checkGrid(ctx, page) {
  await openPane(page, "schedules");
  await page.click('[data-open-schedule="camera"]');
  await page.waitForSelector("[data-schedule-grid] .jss_worksheet", { timeout: 8000 });
  await page.waitForTimeout(400);
  const grid = await page.evaluate(() => {
    const heads = [...document.querySelectorAll("[data-schedule-grid] thead td")].map((td) => td.textContent?.trim());
    const cable = heads.indexOf("Cable");
    const typical = heads.indexOf("Typical");
    const rows = [...document.querySelectorAll("[data-schedule-grid] tbody tr")].map((tr) => [...tr.children].map((td) => td.textContent?.trim()));
    const tint = document.querySelectorAll("[data-schedule-grid] td.is-override").length;
    return { cable, typical, first: rows[0], second: rows[1], tint };
  });
  ctx.report("grid-columns", grid.cable > 0 && grid.typical > 0 && grid.second?.[grid.cable] === "(2)A1" && grid.first?.[grid.typical] === "N1" && grid.tint >= 1, grid);
  await ctx.shot(page, "grid-camera-cable-typical");
  await page.click('[data-open-schedule="camera"]');
  await page.waitForTimeout(300);
}

export async function checkIssue(ctx, page) {
  await page.keyboard.press("Escape");
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-dialog]");
  const list = await page.evaluate(() => [...document.querySelectorAll(".print-tbd-list li span")].map((node) => node.textContent));
  ctx.report("issue-lists-tbd", list.some((line) => /^WAP-1-01 on B01: Typical and Cable are TBD\.$/.test(line ?? "")), { list });
  await ctx.shot(page, "issue-tbd-warning");
  await page.locator(".print-tbd-list li", { hasText: "WAP-1-01" }).locator("[data-print-tbd]").click();
  await page.waitForTimeout(500);
  const picked = await page.evaluate(() => document.querySelector(".device-mark.is-selected")?.getAttribute("aria-label") ?? "");
  ctx.report("issue-show-me", picked.startsWith("WAP-1-01"), { picked });
}

export async function checkReload(ctx, page) {
  await waitSaved(page);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(600);
  await openSheetTab(page, "B1");
  await showDevice(page, "CR-1-02");
  const bubble = await bubbleOf(page, "CR-1-02");
  await openSheetTab(page, "L1");
  const columns = await detailColumns(page);
  ctx.report("reload-keeps", bubble?.typical === "A2" && columns.length === 2, { bubble, columns });
  await ctx.shot(page, "detail-l01-after-reload");
  await openSheetTab(page, "O1");
  await ctx.shot(page, "detail-o01");
}

export async function checkPhone(ctx, page) {
  await ctx.shot(page, "phone-sheet");
  const box = await page.locator('.device-mark[aria-label^="C-1-01,"]').first().boundingBox();
  if (box) await page.tap?.(`.device-mark[aria-label^="C-1-01,"]`).catch(() => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2));
  await page.waitForSelector("[data-device-card]", { timeout: 5000 }).catch(() => {});
  const card = await page.evaluate(() => {
    const el = document.querySelector("[data-device-card]");
    const select = el?.querySelector('[data-dc-link="typical"]');
    const cable = el?.querySelector('[data-dc-link="cable"]');
    const r = el?.getBoundingClientRect();
    return { typical: select?.selectedOptions?.[0]?.textContent ?? null, cable: cable?.value ?? null, inside: r ? r.right <= innerWidth + 0.5 && r.left >= -0.5 : false };
  });
  ctx.report("phone-card-links", card.cable === "A1" && card.inside, card);
  await ctx.shot(page, "phone-card");
  const cable = page.locator('[data-dc-link="cable"]');
  await cable.fill("(3)A1");
  await cable.press("Enter");
  await cable.blur().catch(() => {});
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => document.querySelector('[data-dc-link="cable"]')?.value ?? null);
  ctx.report("phone-card-cable", after === "(3)A1", { after });
}

export async function checkKeyboard(ctx, page) {
  await page.locator("[data-desk]").focus();
  await page.waitForTimeout(300);
  await page.keyboard.press("Control+k");
  await page.waitForFunction(() => document.activeElement?.matches("[data-command-input]"), null, { timeout: 5000 });
  await page.keyboard.type("Typicals");
  await page.waitForTimeout(300);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  const row = page.locator("[data-ty-open]").first();
  await row.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  const open = await page.locator("[data-ty-editor]").count();
  await page.locator('[data-ty-key="subtitle"]').focus();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Keyed in");
  await page.keyboard.press("Tab");
  await page.waitForTimeout(400);
  const next = await page.evaluate(() => document.activeElement?.getAttribute("data-ty-key") ?? document.activeElement?.tagName);
  const heading = (await page.locator("[data-ty-editor] h3").textContent()) ?? "";
  await page.locator('[data-ty-key="title"]').focus();
  await page.keyboard.type("zzz");
  await page.keyboard.press("Escape");
  const reverted = await page.locator('[data-ty-key="title"]').inputValue();
  ctx.report("keys-edit-typical", open === 1 && /Keyed in/.test(heading) && next !== "subtitle" && !/zzz/.test(reverted), { open, heading, next, reverted });
  await ctx.shot(page, "keys-editor");
}
