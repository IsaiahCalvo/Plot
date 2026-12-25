// Review 7 leftovers, items 5 and 6: Tab from a fresh page walks the chrome in
// visual order from the open Page's tab (it began at the rail until #795), and
// the revisions list works by mouse and by keyboard alone.
import { reloadApp } from "./app-boot.mjs";

const where = (page) => page.evaluate(() => {
  const a = document.activeElement;
  if (!a || a === document.body) return { part: "body", name: "" };
  const part = a.closest(".icon-rail") ? "rail" : a.closest(".left-panel") ? "left-panel" : a.closest(".sheet-tabs, [data-region='canvas-top']") ? "tabs"
    : a.closest("[data-desk]") ? "desk" : a.closest(".dock, [data-region='tool-bar']") ? "dock" : a.closest(".status-strip, .rail-foot, [data-status-strip]") ? "status"
    : a.closest("[data-region='right-rail']") ? "right-panel" : a.closest("[data-region='phone'], .phone-chip") ? "phone" : "other";
  return { part, name: a.getAttribute("aria-label") || a.textContent.trim().slice(0, 24) };
});

const ORDER = ["rail", "left-panel", "tabs", "desk", "dock", "right-panel", "status"];

export async function checkTabOrder(ctx, page, width) {
  const parts = [];
  let startsAtPage = false;
  for (let i = 0; i < 120; i += 1) {
    await page.keyboard.press("Tab");
    // The first Tab from the desk that took the focus by itself goes to the open Page's tab (#795, tab-start.ts).
    if (i === 0) startsAtPage = await page.evaluate(() => document.activeElement?.matches('[data-sheet-tab][aria-selected="true"]') ?? false);
    const at = await where(page);
    if (at.part === "body") break;
    if (parts[parts.length - 1] !== at.part) parts.push(at.part);
  }
  const ranks = parts.map((part) => ORDER.indexOf(part === "status" ? "right-panel" : part)).filter((rank) => rank >= 0);
  const inOrder = ranks.every((rank, i) => i === 0 || rank >= ranks[i - 1]);
  const first = width < 500 ? true : parts[0] === "tabs" && startsAtPage && ["desk", "dock", "right-panel"].every((part) => parts.includes(part));
  ctx.report(`tab-visual-order-${width}`, first && inOrder, { parts });
}

export async function checkShiftTabStart(ctx, page, width) {
  await page.keyboard.press("Shift+Tab");
  const at = await where(page);
  ctx.report(`tab-shift-starts-at-foot-${width}`, at.part === "right-panel" || at.part === "status" || at.part === "phone", at);
}

const rows = (page) => page.evaluate(() => [...document.querySelectorAll("[data-rev-open]")].map((row) => row.textContent.replace(/\s+/g, " ").trim()));
// The newest step's name, from the Undo button ("Undo Add revision 2"). The History panel's rows are only in the
// page while that panel is open, so reading them gave "" here.
const lastStep = (page) => page.evaluate(() => [...document.querySelectorAll('[data-history="undo"][aria-label]')].map((button) => button.getAttribute("aria-label")).find(Boolean) ?? "");
const strip = (page) => page.evaluate(() => [0, 1, 2].map((r) => ["number", "description"].map((c) => document.querySelector(`[data-field="revision-${r}-${c}"]`)?.textContent?.trim() ?? "").join(" ").trim()));

export async function enterTitleBlock(page) {
  const box = await page.locator("[data-title-block]").first().boundingBox();
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height * 0.6);
  await page.waitForSelector("[data-rev-section]");
}

export async function checkRevisions(ctx, page, width) {
  await enterTitleBlock(page);
  await page.click("[data-rev-add]");
  await page.waitForTimeout(250);
  await page.keyboard.type("Issued for bid");
  await page.keyboard.press("Enter");
  await page.click("[data-rev-add]");
  await page.waitForTimeout(250);
  await page.keyboard.type("Owner comments");
  await page.keyboard.press("Enter");
  // An empty value: a third row still gets words. A blank description takes "Revision 2", the words the desk's
  // Issue box starts with (blankIssueWords, bughunt 10), so no Page prints an empty revision row.
  await page.click("[data-rev-add]");
  await page.waitForTimeout(250);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(250);
  const three = await rows(page);
  const strip3 = await strip(page);
  ctx.report(`revisions-add-${width}`, three.length === 3 && /^0 Issued for bid/.test(three[0]) && /^1 Owner comments/.test(three[1]) && /^2 Revision 2$/.test(three[2])
    && JSON.stringify(strip3) === JSON.stringify(three), { three, strip: strip3 });
  await ctx.shot(page, `revisions-1-list-${width}`);
  // Rows read from the set keep the set's order (revisions in one place, 2026-10-04): they have no grip, and a
  // drag moves nothing and adds no step. Undo then takes back the newest step, the third revision.
  const before = await lastStep(page);
  const grips = await page.locator("[data-rev-item] .sl-grip:not(.rev-no-grip)").count();
  const a = await page.locator('[data-rev-item="2"]').boundingBox();
  const b = await page.locator('[data-rev-item="0"]').boundingBox();
  await page.mouse.move(a.x + 60, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + 60, a.y + 2, { steps: 3 });
  await page.mouse.move(b.x + 60, b.y + 3, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const dragged = await rows(page);
  const dragName = await lastStep(page);
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(300);
  const undone = await rows(page);
  await page.keyboard.press("Control+Shift+z");
  await page.waitForTimeout(300);
  const redone = await rows(page);
  ctx.report(`revisions-drag-${width}`, grips === 0 && JSON.stringify(dragged) === JSON.stringify(three) && dragName === before && /^Undo Add revision 2$/.test(dragName)
    && undone.length === 2 && JSON.stringify(redone) === JSON.stringify(three), { grips, dragged, before, dragName, undone, redone });
  // The X on a row read from the set takes this Page out of that revision; the other rows stay.
  const xName = await page.locator('[data-rev-delete="0"]').getAttribute("aria-label");
  await page.locator('[data-rev-delete="0"]').click({ force: true });
  await page.waitForTimeout(300);
  const left = await rows(page);
  const deleteName = await lastStep(page);
  ctx.report(`revisions-delete-${width}`, xName === "Take this Page out of revision 0" && left.length === 2 && /^1 Owner comments/.test(left[0]) && /^2 Revision 2$/.test(left[1])
    && /^Undo Take revision 0 off B01$/.test(deleteName), { xName, left, deleteName, strip: await strip(page) });
  await reloadApp(page);
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(600);
  await enterTitleBlock(page);
  ctx.report(`revisions-after-reload-${width}`, JSON.stringify(await rows(page)) === JSON.stringify(left), { after: await rows(page) });
}

/** Keyboard only: Add, type, Enter, then Alt Up and Delete on the focused row. */
export async function checkRevisionsByKeys(ctx, page) {
  await enterTitleBlock(page);
  for (const words of ["First row", "Keyboard row"]) {
    await page.focus("[data-rev-add]");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(250);
    await page.keyboard.type(words);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(250);
  }
  const count = (await rows(page)).length;
  await page.locator(`[data-rev-open="${count - 1}"]`).focus();
  await page.keyboard.press("Alt+ArrowUp");
  await page.waitForTimeout(300);
  const moved = await rows(page);
  const focus = await page.evaluate(() => document.activeElement?.dataset.revOpen ?? null);
  await page.keyboard.press("Delete");
  await page.waitForTimeout(300);
  const after = await rows(page);
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(300);
  // Rows read from the set's issues keep the set's order (revisions in one place, 2026-10-04): Alt+Up leaves
  // "Keyboard row" last and focused; Delete takes it off this Sheet; undo brings it back.
  ctx.report("revisions-keyboard", /Keyboard row/.test(moved[count - 1] ?? "") && focus === String(count - 1) && after.length === count - 1 && (await rows(page)).length === count, { moved, focus, after });
  await ctx.shot(page, "revisions-2-keyboard");
}
