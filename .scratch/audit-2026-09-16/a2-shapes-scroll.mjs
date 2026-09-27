import { writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { OUT, BASE, shot, clickFirst, ensureOpen, toast, vpCenter, createProject, addSheetB, pickTool } from "./lib.mjs";

const notes = [];
const rec = (k, v) => {
  notes.push({ k, v });
  console.log(`${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`);
};

const countShapes = (page) => page.evaluate(() => document.querySelectorAll("[data-shape-id]").length);
const overlayKids = (page) =>
  page.evaluate(() => {
    const o = document.querySelector("[data-draw-overlay]");
    return o ? { kids: o.children.length, html: o.innerHTML.slice(0, 400) } : null;
  });
const hint = (page) => page.evaluate(() => (document.querySelector(".desk-hint")?.textContent || "").trim());
const zoomNow = (page) =>
  page.evaluate(() => {
    const p = document.querySelector(".paper");
    return p ? Math.round((p.getBoundingClientRect().width / (36 * 96)) * 10000) / 10000 : null;
  });

async function enterViewport(page) {
  const c = await vpCenter(page);
  await page.mouse.dblclick(c.x, c.y);
  await page.waitForTimeout(400);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await createProject(page, `Shapes-Audit-${Date.now()}`, "Shape Test");
  await addSheetB(page);
  await page.waitForTimeout(600);

  // ======== SCROLLBARS / PAN / ZOOM DISCOVERY ========
  rec("scroll.deskChrome", await page.evaluate(() => {
    const d = document.querySelector(".desk");
    if (!d) return null;
    const cs = getComputedStyle(d);
    return {
      overflow: cs.overflow,
      overflowX: cs.overflowX,
      overflowY: cs.overflowY,
      scrollbarWidth: cs.scrollbarWidth,
      scrollbarColor: cs.scrollbarColor,
      // a real scrollbar shows up as offsetWidth - clientWidth
      gutterX: d.offsetWidth - d.clientWidth,
      gutterY: d.offsetHeight - d.clientHeight,
      scrollWidth: d.scrollWidth,
      clientWidth: d.clientWidth,
      scrollHeight: d.scrollHeight,
      clientHeight: d.clientHeight,
      scrollLeft: d.scrollLeft,
      scrollTop: d.scrollTop,
      hiddenLeft: d.scrollLeft,
      hiddenRight: d.scrollWidth - d.clientWidth - d.scrollLeft,
      hiddenTop: d.scrollTop,
      hiddenBottom: d.scrollHeight - d.clientHeight - d.scrollTop,
      cursor: cs.cursor,
    };
  }));
  rec("scroll.webkitScrollbarRuleInCss", "see grep of styles.css");
  // Is the paper fully inside the desk at fit?
  rec("scroll.paperVsDesk", await page.evaluate(() => {
    const d = document.querySelector(".desk").getBoundingClientRect();
    const p = document.querySelector(".paper").getBoundingClientRect();
    return {
      desk: { x: Math.round(d.x), y: Math.round(d.y), w: Math.round(d.width), h: Math.round(d.height) },
      paper: { x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.width), h: Math.round(p.height) },
      clippedLeft: Math.round(Math.max(0, d.x - p.x)),
      clippedRight: Math.round(Math.max(0, p.right - d.right)),
      clippedTop: Math.round(Math.max(0, d.y - p.y)),
      clippedBottom: Math.round(Math.max(0, p.bottom - d.bottom)),
    };
  }));
  // Plain wheel: does it scroll the desk at all?
  const before = await page.evaluate(() => ({ l: document.querySelector(".desk").scrollLeft, t: document.querySelector(".desk").scrollTop }));
  const c0 = await vpCenter(page);
  await page.mouse.move(c0.x, c0.y);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(250);
  const afterWheel = await page.evaluate(() => ({ l: document.querySelector(".desk").scrollLeft, t: document.querySelector(".desk").scrollTop }));
  rec("scroll.plainWheel", { before, afterWheel, zoom: await zoomNow(page) });
  // Ctrl+wheel zoom
  const z0 = await zoomNow(page);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -400);
  await page.keyboard.up("Control");
  await page.waitForTimeout(250);
  rec("scroll.ctrlWheelZoom", { z0, z1: await zoomNow(page) });
  await shot(page, "scroll-01-after-ctrl-wheel-zoom");
  // Is there any visible zoom readout / fit control?
  rec("scroll.zoomControls", await page.evaluate(() => {
    const txt = document.body.innerText;
    return {
      hasPercent: /\d+\s*%/.test(txt),
      hasFitWord: /\bFit\b|\bFill\b|\bZoom\b/i.test(txt),
      buttons: [...document.querySelectorAll("button")].map((b) => b.textContent.trim()).filter(Boolean),
    };
  }));
  // space-pan discoverability
  rec("scroll.panRequiresSpace", await page.evaluate(() => {
    const d = document.querySelector(".desk");
    return { cursorDefault: getComputedStyle(d).cursor, hintText: (document.querySelector(".desk-hint")?.textContent || "").trim() };
  }));
  // middle-drag pan?
  const mBefore = await page.evaluate(() => document.querySelector(".desk").scrollLeft);
  await page.mouse.move(c0.x, c0.y);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(c0.x - 150, c0.y, { steps: 6 });
  await page.mouse.up({ button: "middle" });
  await page.waitForTimeout(200);
  rec("scroll.middleDragPan", { before: mBefore, after: await page.evaluate(() => document.querySelector(".desk").scrollLeft) });
  // plain left-drag on empty paper (no space): does it pan or draw a marquee?
  const lBefore = await page.evaluate(() => document.querySelector(".desk").scrollLeft);
  await page.mouse.move(c0.x, c0.y);
  await page.mouse.down();
  await page.mouse.move(c0.x - 150, c0.y - 60, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  rec("scroll.leftDragNoSpace", { before: lBefore, after: await page.evaluate(() => document.querySelector(".desk").scrollLeft) });
  await page.keyboard.press("Control+0");
  await page.waitForTimeout(400);
  rec("scroll.ctrl0Refit", await zoomNow(page));

  // ======== SHAPES ========
  await enterViewport(page);
  rec("shapes.focusAfterDblclick", await page.evaluate(() => document.querySelector(".desk")?.getAttribute("data-focus")));
  await shot(page, "shape-01-viewport-mode");
  rec("shapes.viewportModeChrome", await page.evaluate(() => {
    const vt = document.querySelector(".viewport-tools");
    return vt ? { text: vt.innerText.replace(/\n+/g, " | ").slice(0, 300) } : "no .viewport-tools";
  }));

  // --- LINE: drag vs click ---
  await pickTool(page, "line");
  rec("line.hintOnPick", await hint(page));
  rec("line.activeToolLabel", await page.evaluate(() => document.querySelector('[data-toggle-chrome="draw"]')?.textContent.trim()));
  let n0 = await countShapes(page);
  const c = await vpCenter(page);
  // 1) press-drag-release like every other drawing app
  await page.mouse.move(c.x - 200, c.y - 120);
  await page.mouse.down();
  await page.mouse.move(c.x - 60, c.y - 120, { steps: 10 });
  const midDragOverlay = await overlayKids(page);
  await page.mouse.up();
  await page.waitForTimeout(300);
  rec("line.dragToDraw", { shapesBefore: n0, shapesAfter: await countShapes(page), overlayDuringDrag: midDragOverlay, hint: await hint(page) });
  await shot(page, "shape-02-line-after-drag-attempt");
  // 2) that press left a pending point. Where does the next click land the line from?
  await page.mouse.click(c.x + 100, c.y - 120);
  await page.waitForTimeout(300);
  rec("line.afterSecondClick", {
    shapes: await countShapes(page),
    geometry: await page.evaluate(() => {
      const p = [...document.querySelectorAll("[data-shape-id] path.shape-stroke")].at(-1);
      return p ? p.getAttribute("d") : null;
    }),
  });
  await shot(page, "shape-03-line-committed-from-drag-origin");

  // 3) proper click-click, and check the rubber-band preview between clicks
  await pickTool(page, "line");
  await page.mouse.click(c.x - 200, c.y - 60);
  await page.waitForTimeout(150);
  rec("line.previewAfterFirstClickNoMove", await overlayKids(page));
  await page.mouse.move(c.x, c.y - 60, { steps: 5 });
  await page.waitForTimeout(150);
  rec("line.previewAfterMove", await overlayKids(page));
  await shot(page, "shape-04-line-rubber-band-preview");
  await page.mouse.click(c.x, c.y - 60);
  await page.waitForTimeout(250);
  rec("line.toolAfterCommit", {
    hint: await hint(page),
    drawLabel: await page.evaluate(() => document.querySelector('[data-toggle-chrome="draw"]')?.textContent.trim()),
    shapes: await countShapes(page),
  });

  // 4) same-point double click = silent no-op?
  const nBeforeDbl = await countShapes(page);
  await page.mouse.click(c.x + 200, c.y + 150);
  await page.waitForTimeout(120);
  await page.mouse.click(c.x + 200, c.y + 150);
  await page.waitForTimeout(300);
  rec("line.samePointTwice", { before: nBeforeDbl, after: await countShapes(page), hint: await hint(page), toast: await toast(page) });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  // --- ARROW: head geometry at two zooms ---
  await pickTool(page, "arrow");
  await page.mouse.click(c.x - 200, c.y + 40);
  await page.mouse.click(c.x - 40, c.y + 40);
  await page.waitForTimeout(300);
  const headAt = async (label) => {
    const z = await zoomNow(page);
    const d = await page.evaluate(() => {
      const poly = [...document.querySelectorAll("[data-shape-id] polygon.shape-head")].at(-1);
      if (!poly) return null;
      const pts = poly.getAttribute("points").split(" ").map((p) => p.split(",").map(Number));
      const [tip, l, r] = pts;
      const len = Math.hypot((l[0] + r[0]) / 2 - tip[0], (l[1] + r[1]) / 2 - tip[1]);
      const wide = Math.hypot(l[0] - r[0], l[1] - r[1]);
      return { pointsAttr: poly.getAttribute("points"), lenPaperPx: Math.round(len * 10) / 10, widthPaperPx: Math.round(wide * 10) / 10, lenIn: Math.round((len / 96) * 1000) / 1000, widthIn: Math.round((wide / 96) * 1000) / 1000 };
    });
    return { label, zoom: z, ...d };
  };
  rec("arrow.headAtFitZoom", await headAt("fit"));
  await shot(page, "shape-05-arrow-at-fit-zoom");
  // zoom in hard and re-measure
  await page.mouse.move(c.x - 120, c.y + 40);
  await page.keyboard.down("Control");
  for (let i = 0; i < 8; i += 1) {
    await page.mouse.wheel(0, -240);
    await page.waitForTimeout(60);
  }
  await page.keyboard.up("Control");
  await page.waitForTimeout(400);
  rec("arrow.headZoomedIn", await headAt("zoomed"));
  await shot(page, "shape-06-arrow-zoomed-in-head-shrinks");
  rec("arrow.strokeWidthAtZooms", await page.evaluate(() => {
    const p = [...document.querySelectorAll("[data-shape-id] path.shape-stroke")].at(-1);
    return p ? { strokeWidth: p.getAttribute("stroke-width"), paperWeight: p.closest("[data-shape-id]")?.querySelector("[data-paper-weight]")?.getAttribute("data-paper-weight") } : null;
  }));
  await page.keyboard.press("Control+0");
  await page.waitForTimeout(400);
  // Control+0 while in viewport focus
  rec("arrow.afterCtrl0", await zoomNow(page));

  // --- SHIFT 15 with and without nearby geometry ---
  const c2 = await vpCenter(page);
  await pickTool(page, "line");
  await page.mouse.click(c2.x - 250, c2.y + 200);
  await page.keyboard.down("Shift");
  await page.mouse.move(c2.x - 100, c2.y + 215, { steps: 4 });
  await page.mouse.click(c2.x - 100, c2.y + 215);
  await page.keyboard.up("Shift");
  await page.waitForTimeout(300);
  const angleOfLast = () =>
    page.evaluate(() => {
      const p = [...document.querySelectorAll("[data-shape-id] path.shape-stroke")].at(-1);
      if (!p) return null;
      const m = p.getAttribute("d").match(/M([\-\d.]+) ([\-\d.]+) L([\-\d.]+) ([\-\d.]+)/);
      if (!m) return { d: p.getAttribute("d") };
      const [, x1, y1, x2, y2] = m.map(Number);
      const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      return { deg: Math.round(a * 100) / 100, remainderOf15: Math.round((((a % 15) + 15) % 15) * 100) / 100 };
    });
  rec("shift.awayFromGeometry", await angleOfLast());
  // now draw a shift line that STARTS near the previous line (snap will fire)
  await pickTool(page, "line");
  await page.mouse.click(c2.x - 248, c2.y + 202);
  await page.keyboard.down("Shift");
  await page.mouse.move(c2.x - 90, c2.y + 260, { steps: 4 });
  await page.mouse.click(c2.x - 90, c2.y + 260);
  await page.keyboard.up("Shift");
  await page.waitForTimeout(300);
  rec("shift.nearExistingGeometry", await angleOfLast());
  rec("shift.snapAperturePaperInches", await page.evaluate(() => {
    const p = document.querySelector(".paper");
    const zoom = p.getBoundingClientRect().width / (36 * 96);
    return { zoom: Math.round(zoom * 1e4) / 1e4, apertureIn: Math.round((16 / (96 * Math.max(zoom, 0.04))) * 1000) / 1000 };
  }));
  await shot(page, "shape-07-shift-15-two-cases");

  // --- RECTANGLE, CIRCLE, ARC, CLOUD, POLYLINE, POLYGON, TEXT, CALLOUT, PEN, FREEHAND ---
  const trial = async (tool, clicks, extra) => {
    const n = await countShapes(page);
    const r = await pickTool(page, tool);
    const h = await hint(page);
    const cc = await vpCenter(page);
    for (const [dx, dy] of clicks) {
      await page.mouse.move(cc.x + dx, cc.y + dy, { steps: 3 });
      await page.mouse.click(cc.x + dx, cc.y + dy);
      await page.waitForTimeout(140);
    }
    if (extra) await extra(page);
    await page.waitForTimeout(300);
    const after = await countShapes(page);
    const out = { tool, picked: r.ok, hint: h, shapes: `${n} -> ${after}`, drew: after > n, toast: await toast(page), hintAfter: await hint(page) };
    rec(`draw.${tool}`, out);
    return out;
  };
  await trial("rectangle", [[-330, -200], [-200, -110]]);
  await trial("circle", [[-330, 60], [-270, 60]]);
  await trial("arc", [[100, -200], [200, -160], [260, -220]]);
  await trial("cloud", [[300, 60], [420, 150]]);
  await trial("polyline", [[-330, 250], [-250, 300], [-160, 250]], async (p) => {
    await p.keyboard.press("Enter");
  });
  await trial("polygon", [[100, 250], [200, 300], [150, 360], [100, 250]]);
  await trial("text", [[420, -200], [560, -150]], async (p) => {
    const f = p.locator("[data-shape-text-field]");
    if ((await f.count()) > 0) {
      await f.fill("VERIFY IN FIELD");
      await clickFirst(p, "[data-shape-text-apply]");
    }
  });
  await shot(page, "shape-08-text-dialog-or-result");
  await trial("callout", [[600, 100], [660, 200], [820, 260]], async (p) => {
    const f = p.locator("[data-shape-text-field]");
    if ((await f.count()) > 0) {
      await f.fill("CONFIRM MOUNT HEIGHT");
      await clickFirst(p, "[data-shape-text-apply]");
    }
  });
  // pen + freehand are drag tools
  const penBefore = await countShapes(page);
  await pickTool(page, "pen");
  const cc = await vpCenter(page);
  await page.mouse.move(cc.x - 100, cc.y + 330);
  await page.mouse.down();
  for (let i = 1; i <= 10; i += 1) await page.mouse.move(cc.x - 100 + i * 14, cc.y + 330 + Math.sin(i) * 18, { steps: 2 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  rec("draw.pen", { shapes: `${penBefore} -> ${await countShapes(page)}`, hint: await hint(page) });
  const fhBefore = await countShapes(page);
  await pickTool(page, "freehand");
  await page.mouse.move(cc.x + 200, cc.y + 330);
  await page.mouse.down();
  for (let i = 1; i <= 10; i += 1) await page.mouse.move(cc.x + 200 + i * 14, cc.y + 330 - Math.sin(i) * 18, { steps: 2 });
  const fhPreview = await overlayKids(page);
  await page.mouse.up();
  await page.waitForTimeout(300);
  rec("draw.freehand", { shapes: `${fhBefore} -> ${await countShapes(page)}`, previewDuringDragWasPolyline: (fhPreview?.html || "").includes("polyline") || (fhPreview?.html || "").includes("path") });
  await shot(page, "shape-09-all-shapes-drawn");

  // --- SELECT + handles + hit tolerance ---
  await clickFirst(page, '[data-desk-tool="select"]');
  await page.waitForTimeout(200);
  // click exactly on the first line
  const lineBox = await page.evaluate(() => {
    const g = document.querySelector("[data-shape-id]");
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
  });
  if (lineBox) {
    await page.mouse.click(lineBox.cx, lineBox.cy);
    await page.waitForTimeout(250);
    rec("select.clickOnShape", {
      selectedCount: await page.evaluate(() => document.querySelectorAll(".shape-mark.is-selected, [data-shape-id].is-selected").length),
      handles: await page.evaluate(() => ({
        bend: document.querySelectorAll("[data-bend-handle]").length,
        resize: document.querySelectorAll("[data-resize-handle]").length,
      })),
    });
    await shot(page, "shape-10-selected-shape-handles");
    // measure real hit tolerance by walking away from the shape
    const tol = await page.evaluate(() => {
      const g = document.querySelector("[data-shape-id]");
      const hitPath = g.querySelector('path[stroke="transparent"], rect[stroke="transparent"], circle[stroke="transparent"]');
      return hitPath ? { hitStrokeWidthPaperPx: hitPath.getAttribute("stroke-width") } : null;
    });
    rec("select.hitStroke", tol);
  }
  // Delete key on a selected shape
  const nBeforeDel = await countShapes(page);
  await page.keyboard.press("Delete");
  await page.waitForTimeout(400);
  rec("select.deleteKey", { before: nBeforeDel, after: await countShapes(page), dialog: await page.locator("[data-delete-dialog]").count(), toast: await toast(page) });
  // Ctrl+Z
  const nBeforeUndo = await countShapes(page);
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(400);
  rec("select.ctrlZ", { before: nBeforeUndo, after: await countShapes(page), toast: await toast(page) });
  await shot(page, "shape-11-after-delete-and-ctrlz");

  // --- ERASE swipe across a Line (must not destroy it, per CONTEXT) ---
  const eraseTargets = await page.evaluate(() => document.querySelectorAll("[data-shape-id]").length);
  await clickFirst(page, '[data-desk-tool="erase"]');
  await page.waitForTimeout(150);
  rec("erase.hint", await hint(page));
  const anyShape = await page.evaluate(() => {
    const g = [...document.querySelectorAll("[data-shape-id]")].find((el) => el.getBoundingClientRect().width > 20);
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return { cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
  });
  if (anyShape) {
    await page.mouse.move(anyShape.cx - 25, anyShape.cy - 25);
    await page.mouse.down();
    await page.mouse.move(anyShape.cx + 25, anyShape.cy + 25, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(400);
  }
  rec("erase.swipeAcrossVector", { before: eraseTargets, after: await countShapes(page), toast: await toast(page) });
  await shot(page, "shape-12-after-erase-swipe");

  // --- TRIM ---
  const trimBefore = await countShapes(page);
  await pickTool(page, "trim");
  await page.waitForTimeout(150);
  rec("trim.hint", await hint(page));
  const t = await page.evaluate(() => {
    const g = [...document.querySelectorAll("[data-shape-id]")].find((el) => el.getBoundingClientRect().width > 20);
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return { cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
  });
  if (t) {
    await page.mouse.click(t.cx, t.cy);
    await page.waitForTimeout(400);
  }
  rec("trim.clickOnShape", { before: trimBefore, after: await countShapes(page), toast: await toast(page), hint: await hint(page) });
  await shot(page, "shape-13-after-trim-click");

  // --- Draw popover contents / anchoring / construction options ---
  await ensureOpen(page, '[data-toggle-chrome="draw"]', ".draw-popover");
  await page.waitForTimeout(150);
  rec("drawMenu.layout", await page.evaluate(() => {
    const pop = document.querySelector(".draw-popover:not([hidden])");
    if (!pop) return "closed";
    const r = pop.getBoundingClientRect();
    const cs = getComputedStyle(pop);
    return {
      box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      display: cs.display, gridCols: cs.gridTemplateColumns,
      onScreen: r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
      buttons: [...pop.querySelectorAll("button")].map((b) => b.textContent.trim()),
      selects: [...pop.querySelectorAll("select")].map((s) => s.dataset.strokeWeight !== undefined ? "weight" : s.dataset.strokeDash !== undefined ? "dash" : s.dataset.circleConstruction !== undefined ? "circleConstruction" : s.dataset.arcConstruction !== undefined ? "arcConstruction" : "?"),
      overflow: { sh: pop.scrollHeight, ch: pop.clientHeight },
    };
  }));
  await shot(page, "shape-14-draw-popover");
  rec("pageErrors", errors);
  writeFileSync(path.join(OUT, "measure-shapes-scroll.json"), JSON.stringify(notes, null, 2));
  await browser.close();
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
