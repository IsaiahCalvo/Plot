// One press on a page or pane that is not the desk: it becomes the desk and the press drags or draws.

/** Device marks on a live page (whole set) or a view pane (split), in client px. */
const marksIn = (page, hostSelector) =>
  page.evaluate((sel) => {
    const host = document.querySelector(sel);
    const box = host?.getBoundingClientRect() ?? { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
    const marks = [...(host?.shadowRoot?.querySelectorAll(".device-mark[data-device-id]") ?? [])];
    return marks
      .map((m) => {
        const r = m.getBoundingClientRect();
        return { id: m.dataset.deviceId, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
      })
      .filter((m) => m.w > 2 && m.y > Math.max(90, box.top + 20) && m.y < Math.min(innerHeight - 160, box.bottom - 20) && m.x > Math.max(300, box.left + 20) && m.x < Math.min(innerWidth - 340, box.right - 20));
  }, hostSelector);

/** A Device's mark on the desk, in client px. */
const deskMark = (page, id) =>
  page.evaluate((key) => {
    const r = document.querySelector(`[data-desk] .device-mark[data-device-id="${key}"]`)?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }, id);

const deskFacts = (page) =>
  page.evaluate(() => {
    const desk = document.querySelector("[data-desk]");
    return {
      sheet: desk?.dataset.sheetId ?? null,
      focus: desk?.dataset.focus ?? null,
      shapes: [...document.querySelectorAll("[data-desk] [data-shape-id]")].map((el) => el.getAttribute("data-shape-id")),
      current: document.querySelector(".ws-page.is-current")?.dataset.wsPage ?? null,
    };
  });

const shapeBox = (page, id) =>
  page.evaluate((key) => {
    const r = document.querySelector(`[data-desk] [data-shape-id="${key}"]`)?.getBoundingClientRect();
    return r ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) } : null;
  }, id);

async function dragOnce(kit, from, by) {
  const { page } = kit;
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 8 });
  await page.mouse.up();
  await kit.wait(900);
}

/** Drag a Device on a page that is not the desk, in one press, and check it moved with the pointer. */
async function dragDevice(kit, hostSelector, words) {
  const { page, check } = kit;
  const marks = await marksIn(page, hostSelector);
  const mark = marks[Math.floor(marks.length / 2)];
  if (!mark) return check(false, `${words}: a Device to drag`);
  const by = { x: 36, y: 24 };
  await dragOnce(kit, mark, by);
  const f = await deskFacts(page);
  const now = await deskMark(page, mark.id);
  const off = now ? Math.hypot(now.x - (mark.x + by.x), now.y - (mark.y + by.y)) : 999;
  check(f.focus === "viewport" && now && off < 6, `${words}: one press drags the Device with the pointer (focus ${f.focus}, ${Math.round(off)} px off)`);
  return mark;
}

/** Arm the Rectangle tool and draw one on a page that is not the desk, in one press. */
async function drawRectangle(kit, at, words) {
  const { page, check } = kit;
  await page.locator(`[data-desk-tool="rectangle"]:visible`).first().click();
  await kit.wait(300);
  const tool = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.tool);
  const before = new Set((await deskFacts(page)).shapes);
  await dragOnce(kit, at, { x: 90, y: 60 });
  const f = await deskFacts(page);
  const added = f.shapes.find((id) => !before.has(id));
  const box = added ? await shapeBox(page, added) : null;
  // The shape's box carries its pick handles: compare middles and sizes, not edges.
  const near = box && Math.abs((box.l + box.r) / 2 - (at.x + 45)) < 5 && Math.abs((box.t + box.b) / 2 - (at.y + 30)) < 5 && Math.abs(box.r - box.l - 90) < 48 && Math.abs(box.b - box.t - 60) < 48;
  check(tool === "rectangle" && added && near, `${words}: one press draws a Rectangle where the pointer went (tool ${tool}, box ${JSON.stringify(box)} from ${Math.round(at.x)},${Math.round(at.y)})`);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await kit.wait(300);
  return f.sheet;
}

export async function pressPart(kit) {
  const { page, wait, shot, check } = kit;
  // Whole set, one column, on B01; B02's page shows under it.
  await kit.menuPick("Whole set: one column");
  await page.click('[data-sheet-tab="B1"]');
  await wait(700);
  await page.mouse.move(720, 450);
  await page.keyboard.down("Control");
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 100);
  await page.keyboard.up("Control");
  await wait(300);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 100);
  await wait(1200);
  let f = await deskFacts(page);
  const other = f.current === "B2" ? "B3" : "B2";
  await dragDevice(kit, `[data-ws-page="${other}"] .ws-paper`, `whole set, ${other}'s page`);
  f = await deskFacts(page);
  check(f.current === other && f.sheet === other, `whole set: ${other} is the current page (${f.current})`);
  await shot("press-1-whole-set-drag");
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(600);

  // A tool armed: one press on another page draws there (a plan page in view, not the current one).
  await page.mouse.wheel(0, -500);
  await wait(1200);
  f = await deskFacts(page);
  const target = await page.evaluate((current) => {
    for (const el of document.querySelectorAll("[data-ws-page]")) {
      if (el.dataset.wsPage === current || !/^B/.test(el.dataset.wsPage)) continue;
      const r = el.querySelector(".ws-paper").getBoundingClientRect();
      const top = Math.max(140, r.top + r.height * 0.15);
      const bottom = Math.min(innerHeight - 260, r.top + r.height * 0.75);
      if (bottom - top > 80) return { id: el.dataset.wsPage, x: r.left + r.width * 0.3, y: (top + bottom) / 2 - 30 };
    }
    return null;
  }, f.current);
  if (target) {
    const sheet = await drawRectangle(kit, target, `whole set, ${target.id}'s page`);
    check(sheet === target.id, `whole set: ${target.id} is the desk (${sheet})`);
    await shot("press-2-whole-set-draw");
    await page.keyboard.press("Control+z");
    await wait(400);
  } else check(false, "whole set: another plan page in view to draw on");

  // Split left and right: B01 | B02. Drag a Device in the right pane in one press.
  await kit.menuPick("Split left and right");
  await page.click('[data-sheet-tab="B1"]');
  await wait(800);
  await kit.paneShows(1, "B02");
  // Zoom the right pane in on its plan first, so the Devices are big enough to grab.
  const right = await page.evaluate(() => {
    const host = document.querySelector('[data-split-pane="1"] .split-paper');
    const r = host?.shadowRoot?.querySelector(".device-mark[data-device-id]")?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  });
  if (right) {
    await page.mouse.move(right.x, right.y);
    await page.keyboard.down("Control");
    for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -100);
    await page.keyboard.up("Control");
    await wait(600);
  }
  await dragDevice(kit, '[data-split-pane="1"] .split-paper', "split, the right pane");
  f = await deskFacts(page);
  const active = await page.evaluate(() => document.querySelector("[data-split-pane].is-active")?.dataset.splitPane);
  check(active === "1" && f.sheet === "B2", `split: the right pane is the desk on B02 (${active}, ${f.sheet})`);
  await shot("press-3-split-drag");
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(600);

  // A tool armed: one press in the left pane draws there.
  const left = await page.evaluate(() => {
    const r = document.querySelector('[data-split-pane="0"] .split-paper')?.getBoundingClientRect();
    return r ? { l: r.left, t: r.top, w: r.width, h: r.height } : null;
  });
  if (left) {
    const sheet = await drawRectangle(kit, { x: left.l + left.w * 0.4, y: left.t + left.h * 0.45 }, "split, the left pane");
    check(sheet === "B1", `split: the left pane is the desk on B01 (${sheet})`);
    await shot("press-4-split-draw");
  } else check(false, "split: the left pane");
}
