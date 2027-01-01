// Round 7, items 2 and 3: a pasted two-line Description keeps its lines, and a
// new Notes frame lands in empty paper.

const DESC = 'textarea[data-pp-edit="device-description"]';

export async function pickDevice(page, index = 0) {
  // The mark's box read in the page, again until it has one: the desk draws the marks again once the
  // plan has loaded, and a box read before that came back empty (UI audit 14: the flaky walk).
  const boxOf = () =>
    page.evaluate((n) => {
      const mark = document.querySelectorAll("button.device-mark[data-device-id]")[n];
      const r = mark?.getBoundingClientRect();
      return r && r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
    }, index);
  let box = await boxOf();
  for (let tries = 0; !box && tries < 50; tries += 1) {
    await page.waitForTimeout(100);
    box = await boxOf();
  }
  if (!box) {
    const facts = await page.evaluate(() => ({
      marks: [...document.querySelectorAll("button.device-mark[data-device-id]")].slice(0, 3).map((m) => [m.getBoundingClientRect().width, getComputedStyle(m).display, m.closest("[hidden]") ? "in hidden" : ""]),
      sheet: document.querySelector("[data-sheet-tab][aria-selected='true']")?.textContent?.trim(),
      dialog: document.querySelector("[aria-modal='true']")?.textContent?.trim().slice(0, 120),
    }));
    throw new Error(`Device mark ${index} has no box on the page: ${JSON.stringify(facts)}`);
  }
  // A click in Sheet mode picks the Viewport frame (2026-10-02); a double-click goes in with the Device picked.
  const inside = (await page.locator("[data-desk]").first().getAttribute("data-focus").catch(() => "sheet")) === "viewport";
  if (inside) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  else await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(inside ? 300 : 600);
}

const description = (page) => page.$eval(DESC, (n) => n.value).catch(() => null);

/**
 * The Description once it reads `want`, or what it reads after a few seconds.
 * A fixed 400 ms wait after Enter, undo or a reload lost the race on a busy
 * machine (UI audit 14: the walk failed 2 runs of 3 inside the full suite).
 */
async function descriptionOnce(page, want, ms = 5000) {
  await page.waitForFunction(([sel, value]) => document.querySelector(sel)?.value === value, [DESC, want], { timeout: ms, polling: 50 }).catch(() => {});
  return description(page);
}

/** Wait until every save has reached the disk: the title bar says Saved. */
function savedToDisk(page) {
  return page.waitForSelector('[data-save-state="saved"]', { timeout: 8000 }).catch(() => {});
}

/** Paste two lines (Windows line ends and a trailing break, as Excel copies), Enter, undo, redo, reload. */
export async function checkDescription(ctx, page, width) {
  await pickDevice(page, 1);
  await page.waitForSelector(DESC);
  await page.evaluate(() => navigator.clipboard.writeText("Lobby dome\r\nnorth wall\r\n"));
  await page.click(DESC);
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Control+v");
  const typed = await page.$eval(DESC, (n) => ({ value: n.value, tall: n.offsetHeight }));
  await page.keyboard.press("Enter");
  await descriptionOnce(page, "Lobby dome\nnorth wall");
  const saved = await page.$eval(DESC, (n) => ({ value: n.value, tall: n.offsetHeight }));
  ctx.report(`description-lines-${width}`, saved.value === "Lobby dome\nnorth wall" && typed.tall > 36 && saved.tall > 36, { typed, saved });
  await ctx.shot(page, `description-two-lines-${width}`, { clip: { x: width - 340, y: 0, width: 340, height: 420 } });
  await page.focus("[data-desk='sheet']");
  await page.keyboard.press("Control+z");
  const undone = await descriptionOnce(page, "");
  await page.keyboard.press("Control+y");
  const redone = await descriptionOnce(page, "Lobby dome\nnorth wall");
  ctx.report(`description-undo-redo-${width}`, undone === "" && redone === "Lobby dome\nnorth wall", { undone, redone });
  // Shift Enter adds a line in the field; Esc throws the unsaved line away.
  await page.click(DESC);
  await page.keyboard.press("End");
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("third line");
  const three = await description(page);
  await page.keyboard.press("Escape");
  const reverted = await descriptionOnce(page, "Lobby dome\nnorth wall");
  ctx.report(`description-shift-enter-esc-${width}`, three === "Lobby dome\nnorth wall\nthird line" && reverted === "Lobby dome\nnorth wall", { three, reverted });
  // Emptied and saved: the Description is empty, one step, and undo brings the two lines back.
  await page.click(DESC);
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Delete");
  await page.keyboard.press("Enter");
  const emptied = await descriptionOnce(page, "");
  await page.focus("[data-desk='sheet']");
  await page.keyboard.press("Control+z");
  const back = await descriptionOnce(page, "Lobby dome\nnorth wall");
  ctx.report(`description-empty-${width}`, emptied === "" && back === "Lobby dome\nnorth wall", { emptied, back });
  // A reload straight after: the lines are on disk.
  await savedToDisk(page);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForSelector("button.device-mark[data-device-id]");
  await pickDevice(page, 1);
  await page.waitForSelector(DESC).catch(() => {});
  const kept = await descriptionOnce(page, "Lobby dome\nnorth wall");
  ctx.report(`description-reload-${width}`, kept === "Lobby dome\nnorth wall", { kept });
}

/** The frame's box, the Viewport's and title block's, drawn things under it, and the plan's ink under it. */
function frameFacts(page) {
  return page.evaluate(() => {
    const frame = document.querySelector("[data-notes-frame]");
    if (!frame) return null;
    const f = frame.getBoundingClientRect();
    const hit = (r) => r.width > 0 && r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top;
    const covered = [...document.querySelectorAll("[data-viewport-world] [data-device-id], [data-viewport-world] [data-shape-id]")].filter((n) => hit(n.getBoundingClientRect())).length;
    const view = document.querySelector("[data-viewport]").getBoundingClientRect();
    const title = document.querySelector("[data-title-block]")?.getBoundingClientRect();
    const inView = f.left >= view.left - 1 && f.right <= view.right + 1 && f.top >= view.top - 1 && f.bottom <= view.bottom + 1;
    let ink = 0;
    const plan = document.querySelector("[data-underlay]");
    if (plan) {
      const p = plan.getBoundingClientRect();
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(f.width));
      c.height = Math.max(1, Math.round(f.height));
      const g = c.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(plan, p.left - f.left, p.top - f.top, p.width, p.height);
      const px = g.getImageData(0, 0, c.width, c.height).data;
      let dark = 0;
      for (let i = 0; i < px.length; i += 4) if (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2] < 200) dark += 1;
      ink = dark / (px.length / 4);
    }
    return { style: frame.getAttribute("style"), covered, inView, onTitle: title ? hit(title) : false, ink: Math.round(ink * 1000) / 1000 };
  });
}

function boxOf(style) {
  return ["left", "top", "width", "height"].map((name) => Number(new RegExp(`(?:^|;)\\s*${name}:\\s*([-\\d.]+)px`).exec(style ?? "")?.[1]));
}

function sameBox(a, b) {
  const [x, y] = [boxOf(a), boxOf(b)];
  return x.every((v, i) => Number.isFinite(v) && Math.abs(v - y[i]) < 0.5);
}

/** Place Notes on a Sheet through the dock's Notes frame verb, then undo, redo and reload. */
export async function checkNotesSpot(ctx, page, width, sheetId, { full = false } = {}) {
  await page.click(`[data-sheet-tab="${sheetId}"]`).catch(() => {});
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.querySelector("[data-add-notes]")?.click());
  await page.waitForTimeout(700);
  const placed = await frameFacts(page);
  const clear = placed && placed.inView && !placed.onTitle && placed.covered === 0 && (full || placed.ink < 0.01);
  ctx.report(`notes-spot-${sheetId}-${width}`, Boolean(clear), placed ?? { why: "no frame" });
  await page.keyboard.press("Escape");
  await ctx.shot(page, `notes-spot-${sheetId}-${width}`);
  await page.focus("[data-desk='sheet']");
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(500);
  const undone = await frameFacts(page);
  await page.keyboard.press("Control+y");
  await page.waitForTimeout(500);
  const redone = await frameFacts(page);
  ctx.report(`notes-undo-redo-${sheetId}-${width}`, undone === null && redone?.style === placed?.style, { undone, redone: redone?.style });
  // The add, undo and redo go to disk one after another; reload once the last
  // one is there, not after a guess (a busy PC took longer than 900 ms).
  await page.waitForFunction(() => [...document.querySelectorAll("[data-save-state]")].some((n) => n.getAttribute("data-save-state") === "saved"), null, { timeout: 15_000 });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(1200);
  const kept = await frameFacts(page);
  // The same box, read as numbers: a paint may write the style through the CSSOM, which rounds it ("2564.48px").
  ctx.report(`notes-reload-${sheetId}-${width}`, sameBox(kept?.style, placed?.style), { kept: kept?.style });
}

/**
 * On the phone a tapped Device opens its card: a pasted two-line Description keeps its lines there too.
 * Devices are picked in Viewport mode only (frame-pick.ts, Isaiah 2026-10-02): in Sheet mode a tap picks the
 * Viewport's frame. So a double-tap enters Viewport mode first, as the frame's hint says, then a tap picks it.
 */
export async function checkPhoneCard(ctx, page) {
  const mark = page.locator("button.device-mark[data-device-id]").nth(1);
  await mark.waitFor({ state: "visible", timeout: 10_000 });
  const tap = async () => {
    const box = await mark.boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  await tap();
  await page.waitForTimeout(120);
  await tap();
  await page.waitForFunction(() => document.querySelector("[data-desk]")?.dataset.focus === "viewport", null, { timeout: 5_000 }).catch(() => {});
  await page.waitForTimeout(400);
  await tap();
  await page.waitForTimeout(600);
  const field = page.locator('[data-dc-field="description"]');
  if (!(await field.isVisible().catch(() => false))) return ctx.report("phone-card-lines-390", false, { why: "no Device card", focus: await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus ?? null) });
  await page.evaluate(() => navigator.clipboard.writeText("Lobby dome\r\nnorth wall\r\n"));
  await field.focus();
  await page.keyboard.press("Control+v");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);
  const saved = await page.evaluate(() => document.querySelector('[data-dc-field="description"]')?.value ?? null);
  ctx.report("phone-card-lines-390", saved === "Lobby dome\nnorth wall", { saved });
  await ctx.shot(page, "phone-card-lines-390");
}
