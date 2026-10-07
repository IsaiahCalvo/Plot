// The steps of scripts/notes-box-look.mjs after the first look: pick, move, undo,
// resize from every side, type, refresh. Each check says what Isaiah would see.
const near = (a, b, px = 3) => Math.abs(a - b) <= px;

export async function run({ page, shot, check, wait, frameBox, around, drag, w }) {
  const phone = Number(w) < 600;
  // A close look at the words, then back to the whole sheet.
  const box0 = await frameBox();
  // Zoom about the box's right end, so it grows left, clear of the right panel.
  await page.mouse.move(box0.x + box0.width * 0.95, box0.y + box0.height / 2);
  await page.keyboard.down("Control");
  for (let i = 0; i < 2; i += 1) await page.mouse.wheel(0, -200);
  await page.keyboard.up("Control");
  await wait(800);
  const zoomed = await frameBox();
  await shot("box-zoomed", around({ x: Math.max(0, zoomed.x), y: Math.max(0, zoomed.y), width: Math.min(zoomed.width, Number(w) - 120), height: Math.min(zoomed.height, 500) }, 30));
  await page.mouse.click(zoomed.x + 8, zoomed.y + 6);
  await wait(300);
  await shot("box-zoomed-picked", around({ x: Math.max(0, zoomed.x), y: Math.max(0, zoomed.y), width: Math.min(zoomed.width, Number(w) - 120), height: Math.min(zoomed.height, 500) }, 30));
  await page.mouse.click(Math.max(5, zoomed.x - 40), zoomed.y + zoomed.height + 60);
  await page.keyboard.press("Control+0");
  await wait(800);

  // Pick: a click on the heading shows eight handles.
  let box = await frameBox();
  await page.mouse.click(box.x + 6, box.y + 4);
  await wait(300);
  const shown = await page.locator(".notes-handle").evaluateAll((nodes) => nodes.filter((n) => getComputedStyle(n).display !== "none").map((n) => n.dataset.notesHandle));
  check(shown.length === 8, `picked, the box shows 8 handles (${shown.join(" ")})`);
  await shot("picked", around(box));

  // Move: drag the body (the middle of the words) down and to the left.
  box = await frameBox();
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  // To blank paper low on the sheet's left, with room all round to resize.
  const paper = await page.locator("[data-paper]").first().boundingBox();
  const to = { x: paper.x + paper.width * 0.16 + box.width / 2, y: paper.y + paper.height * 0.72 - box.height / 2 };
  await drag(from, to);
  await wait(500);
  const moved = await frameBox();
  check(moved.x < box.x - (phone ? 20 : 200) && moved.y > box.y + (phone ? 40 : 200), "a drag on the words moves the whole box");
  check((await page.evaluate(() => document.activeElement?.tagName)) !== "TEXTAREA", "the drag did not start typing");
  await shot("moved");

  // Undo puts it back; redo moves it again.
  await page.keyboard.press("Control+z");
  await wait(600);
  const undone = await frameBox();
  check(near(undone.x, box.x, 4) && near(undone.y, box.y, 4), "Undo puts the box back");
  await page.keyboard.press("Control+y");
  await wait(600);
  const redone = await frameBox();
  check(near(redone.x, moved.x, 4) && near(redone.y, moved.y, 4), "Redo moves it again");

  // Resize from each side and corner: the far sides stay put.
  for (const [id, dx, dy] of [["ml", -60, 0], ["mr", 40, 0], ["mt", 0, -40], ["mb", 0, 40], ["tl", -20, -20], ["br", 20, 20], ["tr", 20, -20], ["bl", -20, 20]]) {
    const before = await frameBox();
    await page.mouse.click(before.x + 6, before.y + 4);
    await wait(250);
    const handle = await page.locator(`[data-notes-handle="${id}"]`).boundingBox();
    if (!handle) {
      check(false, `handle ${id} is there`);
      continue;
    }
    const c = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
    await drag(c, { x: c.x + dx, y: c.y + dy });
    await wait(500);
    const after = await frameBox();
    const right = (b) => b.x + b.width;
    const bottom = (b) => b.y + b.height;
    const okX = id.includes("l") ? near(right(after), right(before), 3) && after.x < before.x - 5 : id.includes("r") ? near(after.x, before.x, 3) && right(after) > right(before) + 5 : near(after.x, before.x, 3) && near(after.width, before.width, 3);
    const okY = id.includes("t") ? near(bottom(after), bottom(before), 3) : id.includes("b") ? near(after.y, before.y, 3) : true;
    check(okX && okY, `resize from ${id} moves only that side (x ${before.x.toFixed(0)}→${after.x.toFixed(0)}, w ${before.width.toFixed(0)}→${after.width.toFixed(0)}, y ${before.y.toFixed(0)}→${after.y.toFixed(0)}, h ${before.height.toFixed(0)}→${after.height.toFixed(0)})`);
  }
  await shot("resized");

  // A plain click on a note's words types in it.
  const text = await page.locator("[data-notes-frame] .notes-text").first().boundingBox();
  await page.mouse.click(text.x + 20, text.y + text.height / 2);
  await wait(300);
  check((await page.evaluate(() => document.activeElement?.classList.contains("notes-text"))) === true, "a click on a note's words puts the caret in it");
  await page.keyboard.press("Escape");

  // Saved in the job: a refresh keeps his spot.
  const kept = await frameBox();
  await wait(1200);
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.locator("[data-sheet-tab]", { hasText: "B01" }).first().click();
  await page.waitForSelector("[data-notes-frame]");
  await wait(2500);
  const back = await frameBox();
  check(near(back.x, kept.x, 6) && near(back.y, kept.y, 6), "after a refresh the box is where he left it");
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(sideways <= 0, "no sideways page scroll");
}

/** Open a job whose plan slid right, up against the top-right notes: the untouched notes settle in a blank left corner. */
export async function runCorner({ page, shot, check, wait, frameBox, base, job }) {
  await page.goto(`${base}/?plot=${job}/${encodeURIComponent("Notes Corner.plt")}`, { timeout: 180000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.locator("[data-sheet-tab]", { hasText: "B01" }).first().click();
  await page.waitForSelector("[data-notes-frame]", { timeout: 60000 });
  await wait(4000);
  const paper = await page.locator("[data-paper]").first().boundingBox();
  const box = await frameBox();
  const cx = box.x + box.width / 2 - paper.x;
  const cy = box.y + box.height / 2 - paper.y;
  check(cx < paper.width / 2, `untouched notes left the plan's top right for a blank left corner (at ${Math.round((cx / paper.width) * 100)}% across, ${Math.round((cy / paper.height) * 100)}% down)`);
  await shot("corner-settled");
  // He moves them: they stay there, even after a refresh.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 6; i += 1) await page.mouse.move(box.x + box.width / 2 + i * 15, box.y + box.height / 2 - i * 10);
  await page.mouse.up();
  await wait(1500);
  const mine = await frameBox();
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.locator("[data-sheet-tab]", { hasText: "B01" }).first().click();
  await page.waitForSelector("[data-notes-frame]");
  await wait(4000);
  const kept = await frameBox();
  check(Math.abs(kept.x - mine.x) < 6 && Math.abs(kept.y - mine.y) < 6, "once he moves them, Plot keeps his spot");
}
