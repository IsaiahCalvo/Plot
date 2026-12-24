// Review 7 leftovers, items 2 to 5: Find reads the grid's rooms, the phone's
// paper under the pill, the vertex menu, and where Tab starts.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { openPlot } from "./r7l-lock.mjs";
import { reloadApp } from "./app-boot.mjs";

const hits = (page) => page.evaluate(() => [...document.querySelectorAll("[data-find-hit]")].map((hit) => hit.textContent.replace(/\s+/g, " ").trim()));

export async function checkFindRooms(ctx, page, width) {
  await page.keyboard.press("Control+f");
  await page.waitForSelector("[data-find-input]");
  await page.fill("[data-find-input]", "office");
  // The plan is read once Find opens; the rooms come a moment later. The plan's own words ("On the plan
  // OFFICE 101") can land first, so wait for a Block's row and judge the Block rows alone.
  await page.waitForFunction(() => [...document.querySelectorAll("[data-find-hit]")].some((hit) => /Location/.test(hit.textContent ?? "")), null, { timeout: 15_000 }).catch(() => {});
  // "On the page": the words Plot prints itself, such as the title block's job name (KAL-1001).
  const office = (await hits(page)).filter((line) => !/^(On the plan|On the page|Annotation)/.test(line));
  ctx.report(`find-rooms-${width}`, office.length > 0 && office.every((line) => /Location .*office/i.test(line)), { office });
  await ctx.shot(page, `find-rooms-${width}`);
  await page.fill("[data-find-input]", "C-1-01");
  await page.waitForTimeout(200);
  const tag = await hits(page);
  ctx.report(`find-exact-tag-${width}`, tag[0]?.startsWith("C-1-01") && !tag.some((line) => line.startsWith("C-1-10")), { tag });
  await page.fill("[data-find-input]", "");
  await page.waitForTimeout(100);
  ctx.report(`find-empty-${width}`, (await hits(page)).length === 0, {});
  await page.keyboard.press("Escape");
}

export async function checkPhonePaper(ctx, page) {
  const facts = () => page.evaluate(() => {
    const box = (sel) => document.querySelector(sel)?.getBoundingClientRect() ?? null;
    const paper = box("[data-paper]");
    const chip = box(".phone-chip");
    const drawer = document.querySelector(".phone-drawer:not([hidden])")?.getBoundingClientRect() ?? null;
    return { paperTop: paper?.top ?? null, paperBottom: paper?.bottom ?? null, chipBottom: chip?.bottom ?? null, drawerTop: drawer && drawer.height > 0 ? drawer.top : null };
  });
  const at = await facts();
  ctx.report("phone-paper-under-pill", at.paperTop !== null && at.chipBottom !== null && at.paperTop >= at.chipBottom && at.paperTop - at.chipBottom <= 24, at);
  await ctx.shot(page, "phone-1-sheet");
  await page.locator('.phone-bottom [data-phone-stop="stencil"]').first().tap({ force: true });
  await page.waitForTimeout(700);
  const open = await facts();
  ctx.report("phone-paper-clear-of-drawer", open.drawerTop === null || open.paperBottom <= open.drawerTop + 1, open);
  await ctx.shot(page, "phone-2-drawer");
  await reloadApp(page);
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(800);
  const again = await facts();
  ctx.report("phone-paper-after-reload", again.paperTop - again.chipBottom <= 24 && again.paperTop >= again.chipBottom, again);
}

const POLY = "r7l-poly";

/** A polyline of its own on B02's open grass, clear of the Devices and Shapes the demo has. */
export async function seedPolyline(baseUrl) {
  const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
  const file = path.join(jobsRoot, "Round Seven", "Round Seven.plt");
  const job = JSON.parse(readFileSync(file, "utf8"));
  const sheet = job.sections.flatMap((section) => section.sheets).find((item) => item.id === "B2");
  const model = sheet.shapes.find((shape) => shape.geom.kind === "polyline");
  const points = [{ xIn: 21, yIn: 2.5 }, { xIn: 24, yIn: 2.5 }, { xIn: 24, yIn: 5 }];
  sheet.shapes = [...sheet.shapes.filter((shape) => shape.id !== POLY), { ...model, id: POLY, geom: { kind: "polyline", closed: false, points } }];
  writeFileSync(file, JSON.stringify(job));
}

function onStroke(page, frac) {
  return page.evaluate(([id, f]) => {
    const g = document.querySelector(`[data-shape-id="${id}"]`);
    const path = g?.matches("path, polyline, line") ? g : g?.querySelector("path, polyline, line");
    if (!path) return null;
    const p = path.getPointAtLength(path.getTotalLength() * f);
    const m = path.getScreenCTM();
    return { x: p.x * m.a + p.y * m.c + m.e, y: p.x * m.b + p.y * m.d + m.f };
  }, [POLY, frac]);
}

const grips = (page) => page.evaluate((id) => document.querySelectorAll(`.handle-vertex[data-handle-shape="${id}"]`).length, POLY);
const menu = (page) => page.locator(".canvas-menu:not(.is-sub) .menu-item").allTextContents();
// The History pane is built only while open, so the last step is read off the Undo button's name.
const lastStep = (page) => page.evaluate(() => document.querySelector('.panel-head [data-history="undo"]')?.getAttribute("aria-label") ?? "");

export async function checkVertexMenu(ctx, page, width) {
  await seedPolyline(ctx.baseUrl);
  await openPlot(page, ctx.baseUrl);
  await page.locator("[data-sheet-tab='B2'], [data-sheet-id='B2']").first().click();
  await page.waitForTimeout(800);
  const at = await onStroke(page, 0.3);
  await page.mouse.dblclick(at.x, at.y);
  await page.waitForTimeout(400);
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(400);
  const start = await grips(page);
  const grip = await page.locator(`.handle-vertex[data-handle-shape="${POLY}"][data-handle="v1"]`).boundingBox();
  await page.mouse.click(grip.x + grip.width / 2, grip.y + grip.height / 2, { button: "right" });
  await page.waitForTimeout(250);
  const onPoint = await menu(page);
  await ctx.shot(page, `vertex-1-point-menu-${width}`);
  await page.locator('[data-canvas-item="delete-point"]').click();
  await page.waitForTimeout(250);
  const deleted = await grips(page);
  const deleteName = await lastStep(page);
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(250);
  const undone = await grips(page);
  await page.keyboard.press("Control+Shift+z");
  await page.waitForTimeout(250);
  const redone = await grips(page);
  ctx.report(`vertex-delete-point-${width}`, onPoint[0]?.startsWith("Delete point") && deleted === start - 1 && undone === start && redone === start - 1 && /Delete point/.test(deleteName), { onPoint: onPoint.slice(0, 3), start, deleted, undone, redone, deleteName });
  const side = await onStroke(page, 0.25);
  await page.mouse.click(side.x, side.y, { button: "right" });
  await page.waitForTimeout(250);
  const onSide = await menu(page);
  await ctx.shot(page, `vertex-2-side-menu-${width}`);
  await page.locator('[data-canvas-item="add-point"]').click();
  await page.waitForTimeout(250);
  const added = await grips(page);
  ctx.report(`vertex-add-point-${width}`, onSide[0] === "Add point" && added === redone + 1 && /Add point/.test(await lastStep(page)), { onSide: onSide.slice(0, 3), added });
  await page.mouse.click(side.x, side.y, { button: "right" });
  await page.waitForTimeout(250);
  await page.locator('[data-canvas-item="straighten"]').click();
  await page.waitForTimeout(250);
  const straight = await grips(page);
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(250);
  ctx.report(`vertex-straighten-${width}`, straight === 2 && (await grips(page)) === added, { straight, back: await grips(page) });
  await page.keyboard.press("Escape");
}
