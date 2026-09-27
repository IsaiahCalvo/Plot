import { writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import {
  OUT, BASE, floorPlanPng, shot, boxes, scrollState, clickFirst, ensureOpen, toast, vpCenter, pickTool,
} from "./lib.mjs";

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];
const notes = [];
const rec = (vp, k, v) => {
  notes.push({ vp, k, v });
  console.log(`[${vp}] ${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`);
};

const CHROME_MAP = `(() => {
  const pick = (sel) => [...document.querySelectorAll(sel)].map((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return null;
    const cs = getComputedStyle(el);
    return {
      label: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\\s+/g,' ').slice(0,40),
      tag: el.tagName.toLowerCase(),
      box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      onScreen: r.x >= 0 && r.y >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
      fontPx: parseFloat(cs.fontSize),
      transform: cs.textTransform,
      weight: cs.fontWeight,
      bg: cs.backgroundColor,
      color: cs.color,
      border: cs.borderTopWidth + ' ' + cs.borderTopColor,
      radius: cs.borderRadius,
      disabled: el.disabled === true,
      pressed: el.getAttribute('aria-pressed'),
    };
  }).filter(Boolean);
  return {
    topbar: pick('.topbar *:is(button,h1,span,.toast)'),
    sheetTools: pick('.sheet-tools > *'),
    viewportTools: pick('.viewport-tools > *'),
    sheetTabs: pick('.sheet-tabs > *'),
    popoversOpen: [...document.querySelectorAll('.popover:not([hidden])')].map((p) => ({ cls: p.className, box: (() => { const r = p.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })() })),
    fontSizesUsed: [...new Set([...document.querySelectorAll('.topbar *, .sheet-tools *, .viewport-tools *, .popover *, .sheet-tabs *')].map((el) => getComputedStyle(el).fontSize))].sort(),
    accentColorsUsed: [...new Set([...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => getComputedStyle(b).backgroundColor))],
  };
})()`;

async function walk(browser, vp) {
  const stamp = Date.now();
  const job = `Walk-${vp.name}-${stamp}`;
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const P = (k, v) => rec(vp.name, k, v);
  const S = (n) => shot(page, `${vp.name}-${n}`);

  // ---------- 1. EMPTY DESK ----------
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='empty']");
  await S("01-empty-desk");
  P("empty.scroll", await scrollState(page));
  P("empty.copy", await page.evaluate(() => document.body.innerText.replace(/\n+/g, " | ").slice(0, 500)));
  P("empty.clickables", await page.evaluate(() => [...document.querySelectorAll("button, a, input")].filter((e) => e.getBoundingClientRect().width > 0).map((e) => `${e.tagName}:${(e.textContent || e.placeholder || "").trim().slice(0, 30)}`)));
  P("empty.chromeMap", await page.evaluate(CHROME_MAP));

  // ---------- 2. CREATE PROJECT (errors first) ----------
  await clickFirst(page, "[data-empty-create]");
  await page.waitForTimeout(250);
  await S("02-create-dialog");
  P("create.dialogBox", await boxes(page, ["[data-create-dialog]", ".dialog-backdrop", "#job-folder", "#project-name", "#create"]));
  P("create.autofocus", await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName));
  await page.locator("#create").click();
  await page.waitForTimeout(300);
  P("create.emptyError", { field: await page.locator("#create-form .field-error").innerText().catch(() => ""), toast: await toast(page) });
  await S("03-create-empty-error");
  await page.locator("#job-folder").fill("bad/name");
  await page.locator("#project-name").fill("x");
  await page.locator("#create").click();
  await page.waitForTimeout(300);
  P("create.badNameError", { field: await page.locator("#create-form .field-error").innerText().catch(() => ""), toast: await toast(page) });
  await page.locator("#job-folder").fill(job);
  await page.locator("#project-name").fill("Woodland Library Security");
  await page.locator("#create").click();
  await page.waitForTimeout(800);
  await S("04-project-no-sheet");
  P("project.scroll", await scrollState(page));
  P("project.toast", await toast(page));
  P("project.emptyDeskCopy", await page.evaluate(() => (document.querySelector("[data-empty-desk], .desk")?.innerText || "").replace(/\n+/g, " | ").slice(0, 300)));
  P("project.chromeMap", await page.evaluate(CHROME_MAP));

  // ---------- 3. ADD SHEET ----------
  let add = await clickFirst(page, '[data-add-sheet="B"]');
  if (!add.ok) {
    await ensureOpen(page, '[data-toggle-chrome="sheets"]', ".sheet-popover");
    await S("05-sheets-popover");
    P("sheets.popover", await page.evaluate(() => {
      const p = document.querySelector(".sheet-popover:not([hidden])");
      if (!p) return "closed";
      const r = p.getBoundingClientRect();
      return { box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, onScreen: r.right <= innerWidth && r.bottom <= innerHeight, text: p.innerText.replace(/\n+/g, " | ") };
    }));
    add = await clickFirst(page, '[data-add-sheet="B"]');
  }
  await page.waitForTimeout(800);
  await S("06-sheet-b");
  P("sheet.scroll", await scrollState(page));
  P("sheet.boxes", await boxes(page, [".app", ".desk", ".paper", "[data-viewport]", ".sheet-tools", ".topbar", ".viewport-tools", ".sheet-tabs", ".title-strip"]));
  P("sheet.chromeMap", await page.evaluate(CHROME_MAP));
  P("sheet.zoom", await page.evaluate(() => Math.round((document.querySelector(".paper").getBoundingClientRect().width / (36 * 96)) * 1e4) / 1e4));
  P("sheet.pickerDuplication", await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.getBoundingClientRect().width > 0 && /^B1$/.test(b.textContent.trim())).length));

  // ---------- 4. VIEWPORT double-click gate ----------
  const c = await vpCenter(page);
  P("viewportGate.focusBefore", await page.evaluate(() => document.querySelector(".desk")?.getAttribute("data-focus")));
  await page.mouse.dblclick(c.x, c.y);
  await page.waitForTimeout(500);
  P("viewportGate.focusAfterDblclick", await page.evaluate(() => document.querySelector(".desk")?.getAttribute("data-focus")));
  P("viewportGate.dblclickTargetIsViewport", await page.evaluate(([x, y]) => {
    const el = document.elementFromPoint(x, y);
    return { tag: el?.tagName, cls: el?.className?.toString?.().slice(0, 60), closestViewport: Boolean(el?.closest?.("[data-viewport]")) };
  }, [c.x, c.y]));
  await S("07-after-viewport-dblclick");
  // draw a line WITHOUT viewport focus to prove the gate is decorative
  await pickTool(page, "line");
  await page.mouse.click(c.x - 100, c.y - 60);
  await page.mouse.click(c.x + 100, c.y - 60);
  await page.waitForTimeout(300);
  P("viewportGate.drawWorksInFocus", { focus: await page.evaluate(() => document.querySelector(".desk")?.getAttribute("data-focus")), toast: await toast(page) });

  // ---------- 5. TITLE BLOCK edit ----------
  await page.locator(".title-strip").dblclick({ force: true });
  await page.waitForTimeout(700);
  await S("08-title-block-edit");
  P("titleBlock.editZoom", await page.evaluate(() => Math.round((document.querySelector(".paper").getBoundingClientRect().width / (36 * 96)) * 1e4) / 1e4));
  P("titleBlock.inputScreenFontPx", await page.evaluate(() => {
    const el = document.querySelector('[data-tb-field="drawingTitle"]');
    if (!el) return null;
    const zoom = document.querySelector(".paper").getBoundingClientRect().width / (36 * 96);
    const fs = parseFloat(getComputedStyle(el).fontSize);
    const r = el.getBoundingClientRect();
    return { cssFontPx: fs, onScreenFontPx: Math.round(fs * zoom * 10) / 10, onScreenBox: { w: Math.round(r.width), h: Math.round(r.height) } };
  }));
  P("titleBlock.visibleInEditMode", await page.evaluate(() => ({
    logoStillVisible: getComputedStyle(document.querySelector(".tb-brand img")).visibility,
    revTableHeadersStillVisible: getComputedStyle(document.querySelector(".tb-rev th")).visibility,
    revTableCellsHidden: getComputedStyle(document.querySelector(".tb-rev td")).visibility,
    valuesHidden: getComputedStyle(document.querySelector(".proj-name")).visibility,
  })));
  P("titleBlock.escOnly", "double-click out is a no-op; see a1 measurements");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  P("titleBlock.zoomAfterEsc", await page.evaluate(() => Math.round((document.querySelector(".paper").getBoundingClientRect().width / (36 * 96)) * 1e4) / 1e4));
  await S("09-after-esc-from-title-block");

  // ---------- 6. UNDERLAY ----------
  const ui = page.locator("[data-underlay-file]");
  P("underlay.inputHidden", await page.evaluate(() => {
    const el = document.querySelector("[data-underlay-file]");
    if (!el) return "missing";
    const cs = getComputedStyle(el);
    return { display: cs.display, opacity: cs.opacity, box: el.getBoundingClientRect().width };
  }));
  if ((await ui.count()) > 0) {
    await ui.setInputFiles({ name: "woodland-l1.png", mimeType: "image/png", buffer: floorPlanPng() });
    await page.waitForTimeout(1200);
  }
  await S("10-underlay-placed");
  P("underlay.placed", { nodes: await page.locator("[data-underlay]").count(), toast: await toast(page) });
  P("underlay.fitInViewport", await page.evaluate(() => {
    const u = document.querySelector("[data-underlay]");
    const v = document.querySelector("[data-viewport]");
    if (!u || !v) return null;
    const ur = u.getBoundingClientRect();
    const vr = v.getBoundingClientRect();
    return { underlay: { w: Math.round(ur.width), h: Math.round(ur.height) }, viewport: { w: Math.round(vr.width), h: Math.round(vr.height) }, fillsPct: Math.round((ur.width * ur.height) / (vr.width * vr.height) * 100) };
  }));

  // ---------- 7. CALIBRATE ----------
  const cal = await clickFirst(page, "[data-calibrate-start]");
  await page.waitForTimeout(300);
  await S("11-calibrate-armed");
  P("calibrate.armedUi", await page.evaluate(() => {
    const f = document.querySelector(".calibrate-form");
    const hint = document.querySelector(".desk-hint");
    return { formPresent: Boolean(f), formText: f ? f.innerText.replace(/\n+/g, " | ") : "", hint: (hint?.textContent || "").trim(), cursor: getComputedStyle(document.querySelector("[data-viewport]")).cursor };
  }));
  const c2 = await vpCenter(page);
  if (cal.ok) {
    await page.mouse.click(c2.x - 120, c2.y);
    await page.waitForTimeout(200);
    await S("12-calibrate-one-point");
    await page.mouse.click(c2.x + 120, c2.y);
    await page.waitForTimeout(300);
    await S("13-calibrate-two-points");
    const len = page.locator("[data-calibrate-length]");
    if ((await len.count()) > 0) {
      P("calibrate.lengthFieldPlaceholder", await len.getAttribute("placeholder"));
      await len.fill("40'");
      await clickFirst(page, "[data-calibrate-apply-btn]");
      await page.waitForTimeout(600);
    }
  }
  P("calibrate.result", { chip: (await page.locator("[data-scale-chip]").innerText().catch(() => "")).trim(), toast: await toast(page) });
  await S("14-after-calibrate");

  // ---------- 8. STENCIL + DROP ----------
  await clickFirst(page, '[data-toggle-chrome="stencil"]');
  await page.waitForTimeout(350);
  await S("15-stencil-open");
  P("stencil.layout", await page.evaluate(() => {
    const st = document.querySelector("[data-stencil]");
    if (!st) return "missing";
    const r = st.getBoundingClientRect();
    const vr = document.querySelector("[data-viewport]")?.getBoundingClientRect();
    return {
      box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      internalScroll: { sh: st.scrollHeight, ch: st.clientHeight },
      coversViewportPct: vr ? Math.round(Math.max(0, Math.min(r.right, vr.right) - Math.max(r.x, vr.x)) * Math.max(0, Math.min(r.bottom, vr.bottom) - Math.max(r.y, vr.y)) / (vr.width * vr.height) * 100) : null,
      blocks: [...st.querySelectorAll("[data-block-id]")].map((b) => b.textContent.replace(/\s+/g, " ").trim()),
      unplacedButtons: st.querySelectorAll("[data-unplaced-block]").length,
      figuresArePlaceholders: [...st.querySelectorAll("[data-block-id] svg")].length,
    };
  }));
  const drop = async (id, dx, dy) => {
    const t = page.locator(`button.stencil-toggle[data-toggle-chrome='stencil']`);
    if ((await t.count()) > 0 && (await t.first().getAttribute("aria-expanded")) !== "true") {
      await clickFirst(page, "button.stencil-toggle[data-toggle-chrome='stencil']");
      await page.waitForTimeout(150);
    }
    const b = page.locator(`[data-block-id="${id}"]`);
    if ((await b.count()) === 0) return { ok: false, note: "missing" };
    await b.first().click();
    await page.waitForTimeout(200);
    const cc = await vpCenter(page);
    await page.mouse.click(cc.x + dx, cc.y + dy);
    await page.waitForTimeout(400);
    return { ok: true, toast: await toast(page), devices: await page.locator("[data-device-id]").count() };
  };
  P("stencil.armedFeedback", await page.evaluate(() => {
    const armed = document.querySelector('[data-block-id][aria-pressed="true"], [data-block-id].is-armed, [data-block-id].is-pending');
    return { armedMarkPresent: Boolean(armed), cursorOverViewport: getComputedStyle(document.querySelector("[data-viewport]")).cursor };
  }));
  P("drop.camera", await drop("block-c", -160, -90));
  P("drop.door", await drop("block-d", 80, 40));
  P("drop.switch", await drop("block-sw", -40, 120));
  await S("16-devices-dropped");
  P("devices.labelLegibility", await page.evaluate(() => {
    const d = document.querySelector("[data-device-id]");
    if (!d) return null;
    const t = d.querySelector("text, .device-tag, .device-label");
    const r = d.getBoundingClientRect();
    return { deviceBoxPx: { w: Math.round(r.width), h: Math.round(r.height) }, tagFontPx: t ? parseFloat(getComputedStyle(t).fontSize) : null, tagText: t?.textContent?.trim() };
  }));

  // ---------- 9. NOTES ----------
  let nb = await clickFirst(page, "[data-add-notes]");
  if (!nb.ok) {
    await ensureOpen(page, '[data-toggle-chrome="notes"]', ".notes-popover");
    await S("17-notes-popover");
    nb = await clickFirst(page, "[data-add-notes]");
  }
  await page.waitForTimeout(500);
  await S("18-notes-frame");
  P("notes.frame", await page.evaluate(() => {
    const f = document.querySelector("[data-notes-frame]");
    if (!f) return "missing";
    const r = f.getBoundingClientRect();
    const cs = getComputedStyle(f);
    return { box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, font: cs.fontFamily, text: f.innerText.replace(/\n+/g, " | ").slice(0, 200) };
  }));
  P("notes.popoverText", await page.evaluate(() => (document.querySelector(".notes-popover:not([hidden])")?.innerText || "").replace(/\n+/g, " | ")));

  // ---------- 10. LAYERS ----------
  await ensureOpen(page, '[data-toggle-chrome="layers"]', ".layers-palette, .layers-popover, .popover");
  await page.waitForTimeout(250);
  await S("19-layers");
  P("layers.palette", await page.evaluate(() => {
    const p = document.querySelector(".layers-palette:not([hidden]), .layers-popover:not([hidden])");
    if (!p) return "closed";
    const r = p.getBoundingClientRect();
    return { box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, onScreen: r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, rows: p.querySelectorAll("[data-layer-hide]").length, internalScroll: { sh: p.scrollHeight, ch: p.clientHeight, sw: p.scrollWidth, cw: p.clientWidth }, text: p.innerText.replace(/\n+/g, " | ").slice(0, 400) };
  }));
  await clickFirst(page, '[data-layer-hide="layer-cameras"]');
  await page.waitForTimeout(300);
  P("layers.hideCameras", { pressed: await page.locator('[data-layer-hide="layer-cameras"]').getAttribute("aria-pressed"), devicesVisible: await page.locator("[data-device-id]").count(), toast: await toast(page) });
  await S("20-layers-cameras-hidden");
  await clickFirst(page, '[data-layer-hide="layer-cameras"]');
  await page.waitForTimeout(200);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  // ---------- 11. MORE menu / Trim / Group ----------
  await ensureOpen(page, '[data-toggle-chrome="more"]', ".popover");
  await page.waitForTimeout(200);
  await S("21-more-menu");
  P("more.contents", await page.evaluate(() => {
    const pops = [...document.querySelectorAll(".popover:not([hidden])")];
    return pops.map((p) => ({ cls: p.className, text: p.innerText.replace(/\n+/g, " | ") }));
  }));
  const trimPick = await clickFirst(page, '[data-desk-tool="trim"]');
  await page.waitForTimeout(250);
  P("trim.picked", trimPick);
  P("trim.hint", await page.evaluate(() => (document.querySelector(".desk-hint")?.textContent || "").trim()));
  P("trim.pressedState", await page.evaluate(() => document.querySelector('[data-desk-tool="trim"]')?.getAttribute("aria-pressed")));
  const shapeBefore = await page.evaluate(() => document.querySelectorAll("[data-shape-id]:not([data-shape-id='draft'])").length);
  const sh = await page.evaluate(() => {
    const g = [...document.querySelectorAll("[data-shape-id]")].find((el) => el.getBoundingClientRect().width > 30);
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return { cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
  });
  if (sh) {
    await page.mouse.click(sh.cx, sh.cy);
    await page.waitForTimeout(400);
  }
  P("trim.clickResult", { before: shapeBefore, after: await page.evaluate(() => document.querySelectorAll("[data-shape-id]:not([data-shape-id='draft'])").length), toast: await toast(page) });
  await S("22-after-trim");

  // ---------- 12. CALLOUT retry inside bounds ----------
  await clickFirst(page, '[data-desk-tool="select"]');
  await pickTool(page, "callout");
  const c3 = await vpCenter(page);
  const nBefore = await page.evaluate(() => document.querySelectorAll("[data-shape-id]:not([data-shape-id='draft'])").length);
  await page.mouse.click(c3.x - 40, c3.y - 40);
  await page.mouse.click(c3.x + 20, c3.y + 20);
  await page.mouse.click(c3.x + 90, c3.y + 60);
  await page.waitForTimeout(400);
  const f = page.locator("[data-shape-text-field]");
  P("callout.textPrompt", { present: (await f.count()) > 0, dialogText: await page.evaluate(() => (document.querySelector(".dialog")?.innerText || "").replace(/\n+/g, " | ").slice(0, 200)) });
  await S("23-callout-text-prompt");
  if ((await f.count()) > 0) {
    await f.fill("CONFIRM MOUNT HEIGHT");
    await clickFirst(page, "[data-shape-text-apply]");
    await page.waitForTimeout(400);
  }
  P("callout.committed", { before: nBefore, after: await page.evaluate(() => document.querySelectorAll("[data-shape-id]:not([data-shape-id='draft'])").length), toast: await toast(page) });

  // ---------- 13. SCHEDULES / EXCEL ----------
  const openSched = async (kind) => {
    await page.keyboard.press("Escape");
    await ensureOpen(page, '[data-toggle-chrome="schedules"]', ".schedules-popover");
    await clickFirst(page, `[data-open-schedule="${kind}"]`);
    await page.waitForTimeout(500);
    return page.locator(`[data-schedule="${kind}"]`).count();
  };
  P("schedule.camera", await openSched("camera"));
  await S("24-camera-schedule");
  P("schedule.cameraLayout", await page.evaluate(() => {
    const d = document.querySelector(".schedule-dock");
    const desk = document.querySelector(".desk");
    const paper = document.querySelector(".paper");
    const tbl = document.querySelector(".schedule-dock table");
    const wrap = tbl?.parentElement;
    return {
      dock: d ? (() => { const r = d.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })() : null,
      deskH: desk ? Math.round(desk.getBoundingClientRect().height) : null,
      paper: paper ? (() => { const r = paper.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })() : null,
      tableOverflowX: wrap ? { sw: wrap.scrollWidth, cw: wrap.clientWidth } : null,
      tableFont: tbl ? getComputedStyle(tbl).fontFamily + " " + getComputedStyle(tbl).fontSize : null,
      editable: tbl ? tbl.querySelectorAll("input, [contenteditable]").length : 0,
      rows: tbl ? tbl.querySelectorAll("tbody tr").length : 0,
    };
  }));
  const [dl] = await Promise.all([
    page.waitForEvent("download", { timeout: 5000 }).catch(() => null),
    clickFirst(page, "[data-export-schedule-xlsx]"),
  ]);
  P("schedule.xlsxOut", dl ? dl.suggestedFilename() : "no download");
  if (dl) await dl.saveAs(path.join(OUT, `${vp.name}-${dl.suggestedFilename()}`));
  await clickFirst(page, "[data-close-schedule]");
  P("schedule.patching", await openSched("patching"));
  await S("25-patching-schedule");
  P("schedule.patchingLayout", await page.evaluate(() => {
    const tbl = document.querySelector(".schedule-dock table, .patching-table");
    const wrap = tbl?.parentElement;
    return wrap ? { sw: wrap.scrollWidth, cw: wrap.clientWidth, sh: wrap.scrollHeight, ch: wrap.clientHeight, font: getComputedStyle(tbl).fontFamily } : "no table";
  }));
  await clickFirst(page, "[data-close-schedule]");
  await page.waitForTimeout(300);

  // ---------- 14. DUPLICATE ----------
  await ensureOpen(page, '[data-toggle-chrome="more"]', ".popover");
  const dup = await clickFirst(page, "[data-duplicate-sheet]");
  await page.waitForTimeout(300);
  await S("26-duplicate-dialog");
  P("duplicate.dialog", await page.evaluate(() => {
    const d = document.querySelector("[data-duplicate-dialog]");
    if (!d) return "missing";
    const r = d.getBoundingClientRect();
    return { box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, onScreen: r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, text: d.innerText.replace(/\n+/g, " | ") };
  }));
  if ((await page.locator("[data-duplicate-dialog]").count()) > 0) {
    await page.locator("[data-duplicate-floor]").fill("2");
    await page.locator("#duplicate-sheet-form").evaluate((form) => form.requestSubmit());
    await page.waitForTimeout(800);
  }
  P("duplicate.result", { toast: await toast(page), tabs: await page.locator("[data-open-sheet]").count() });
  await S("27-after-duplicate");

  // ---------- 15. ISSUE PDF ----------
  await ensureOpen(page, '[data-toggle-chrome="file"]', ".file-popover");
  await S("28-file-popover");
  P("file.popover", await page.evaluate(() => {
    const p = document.querySelector(".file-popover:not([hidden])");
    if (!p) return "closed";
    const r = p.getBoundingClientRect();
    return { box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, onScreen: r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, text: p.innerText.replace(/\n+/g, " | ") };
  }));
  const iss = await clickFirst(page, "#print-set");
  await page.waitForTimeout(400);
  await S("29-issue-dialog");
  P("issue.dialog", await page.evaluate(() => {
    const d = document.querySelector("[data-print-dialog]");
    if (!d) return "missing";
    const r = d.getBoundingClientRect();
    const foot = d.querySelector(".dialog-actions, footer, .print-actions");
    return { box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, scroll: { sh: d.scrollHeight, ch: d.clientHeight }, footer: foot ? (() => { const fr = foot.getBoundingClientRect(); return { y: Math.round(fr.y), h: Math.round(fr.height), onScreen: fr.bottom <= innerHeight + 1 }; })() : null, text: d.innerText.replace(/\n+/g, " | ").slice(0, 400) };
  }));
  const [pdf] = await Promise.all([
    page.waitForEvent("download", { timeout: 9000 }).catch(() => null),
    page.locator("[data-print-confirm]").click().catch(() => {}),
  ]);
  P("issue.pdf", pdf ? pdf.suggestedFilename() : "no PDF");
  if (pdf) {
    const dest = path.join(OUT, `${vp.name}-issued.pdf`);
    await dl0(pdf, dest);
    P("issue.pdfPath", dest);
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);

  // ---------- 16. SAVE / RELOAD / REOPEN ----------
  await ensureOpen(page, '[data-toggle-chrome="file"]', ".file-popover");
  await clickFirst(page, "#save-plot");
  await page.waitForTimeout(600);
  P("save.toast", await toast(page));
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  await S("30-after-reload");
  P("reload.restored", { hasProject: await page.locator(".app.has-project").count(), hasSheet: await page.locator("[data-desk='sheet']").count(), toast: await toast(page), zoom: await page.evaluate(() => { const p = document.querySelector(".paper"); return p ? Math.round((p.getBoundingClientRect().width / (36 * 96)) * 1e4) / 1e4 : null; }) });
  P("reload.shapesSurvived", await page.evaluate(() => document.querySelectorAll("[data-shape-id]").length));
  P("reload.devicesSurvived", await page.locator("[data-device-id]").count());
  // fresh session reopen
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  await S("31-fresh-session-empty");
  await clickFirst(page, "[data-empty-open]");
  await page.waitForTimeout(500);
  await S("32-open-dialog");
  P("open.dialog", await page.evaluate(() => {
    const d = document.querySelector("[data-open-dialog]");
    return d ? { text: d.innerText.replace(/\n+/g, " | ").slice(0, 400), count: d.querySelectorAll("[data-open-path]").length } : "missing";
  }));
  const own = page.locator(`[data-open-dialog] [data-open-path*="${job}"]`).first();
  if ((await own.count()) > 0) {
    await own.click();
    await page.waitForTimeout(900);
  }
  await S("33-reopened");
  P("reopen.result", { hasSheet: await page.locator("[data-desk='sheet']").count(), toast: await toast(page), shapes: await page.evaluate(() => document.querySelectorAll("[data-shape-id]").length), devices: await page.locator("[data-device-id]").count() });

  // ---------- 17. RESIZE behaviour ----------
  await page.setViewportSize({ width: Math.round(vp.width * 0.62), height: vp.height });
  await page.waitForTimeout(700);
  await S("34-narrowed");
  P("resize.narrow", { scroll: await scrollState(page), boxes: await boxes(page, [".desk", ".paper", ".sheet-tools", ".viewport-tools"]) });
  await page.setViewportSize({ width: vp.width, height: vp.height });
  await page.waitForTimeout(700);
  P("resize.back", { scroll: await scrollState(page), zoom: await page.evaluate(() => { const p = document.querySelector(".paper"); return p ? Math.round((p.getBoundingClientRect().width / (36 * 96)) * 1e4) / 1e4 : null; }) });
  await S("35-restored-width");

  // ---------- 18. KEYBOARD ----------
  await page.locator(".desk").click({ position: { x: 20, y: 20 } }).catch(() => {});
  const keys = {};
  for (const k of ["ArrowRight", "ArrowDown", "Delete", "Control+z", "Control+y", "Escape"]) {
    const b = await page.evaluate(() => ({ shapes: document.querySelectorAll("[data-shape-id]").length, focus: document.querySelector(".desk")?.getAttribute("data-focus"), scrollL: document.querySelector(".desk")?.scrollLeft }));
    await page.keyboard.press(k);
    await page.waitForTimeout(250);
    const a = await page.evaluate(() => ({ shapes: document.querySelectorAll("[data-shape-id]").length, focus: document.querySelector(".desk")?.getAttribute("data-focus"), scrollL: document.querySelector(".desk")?.scrollLeft }));
    keys[k] = { before: b, after: a, changed: JSON.stringify(b) !== JSON.stringify(a), toast: await toast(page) };
  }
  P("keyboard", keys);

  // ---------- 19. FOCUS RINGS / HOVER ----------
  P("a11y.focusRing", await page.evaluate(() => {
    const b = [...document.querySelectorAll(".sheet-tools button")].find((x) => x.getBoundingClientRect().width > 0);
    if (!b) return null;
    b.focus();
    const cs = getComputedStyle(b);
    return { outline: cs.outlineStyle + " " + cs.outlineWidth + " " + cs.outlineColor, boxShadow: cs.boxShadow };
  }));
  P("a11y.contrast", await page.evaluate(() => {
    const grab = (sel) => { const e = document.querySelector(sel); return e ? { color: getComputedStyle(e).color, bg: getComputedStyle(e).backgroundColor, fontPx: getComputedStyle(e).fontSize } : null; };
    return { tool: grab(".sheet-tools button"), hint: grab(".desk-hint"), toast: grab(".toast"), tab: grab(".sheet-tabs button") };
  }));
  P("pageErrors", errors);
  await ctx.close();
}

async function dl0(download, dest) {
  await download.saveAs(dest);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const vp of VIEWPORTS) {
      await walk(browser, vp).catch((e) => rec(vp.name, "WALK CRASH", e.message.split("\n")[0]));
    }
  } finally {
    await browser.close();
  }
  writeFileSync(path.join(OUT, "measure-walk.json"), JSON.stringify(notes, null, 2));
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
