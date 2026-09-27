import { writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { OUT, BASE, shot, boxes, scrollState, clickFirst, ensureOpen, toast, createProject, addSheetB } from "./lib.mjs";

const notes = [];
const rec = (k, v) => {
  notes.push({ k, v });
  console.log(`${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`);
};

/** Measure everything in PAPER INCHES so camera zoom cannot confuse before/after. */
const MEASURE = `(() => {
  const paper = document.querySelector('.paper');
  const strip = document.querySelector('.title-strip');
  if (!paper || !strip) return null;
  const pr = paper.getBoundingClientRect();
  const pxPerIn = pr.width / 36;
  const inch = (n) => Math.round((n / pxPerIn) * 1000) / 1000;
  const pt = (px) => Math.round((px / pxPerIn) * 72 * 10) / 10;
  const probe = (sel, label) => {
    const el = document.querySelector(sel);
    if (!el) return { label, sel, missing: true };
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      label, sel,
      textIn: { x: inch(r.x - pr.x), y: inch(r.y - pr.y), w: inch(r.width), h: inch(r.height) },
      fontPt: pt(parseFloat(cs.fontSize)),
      family: cs.fontFamily.split(',')[0].replace(/"/g,''),
      weight: cs.fontWeight,
      align: cs.textAlign,
      color: cs.color,
      bg: cs.backgroundColor,
      border: cs.borderTopWidth + ' ' + cs.borderTopStyle + ' ' + cs.borderTopColor,
      padding: cs.paddingTop + ' ' + cs.paddingRight + ' ' + cs.paddingBottom + ' ' + cs.paddingLeft,
      lineHeight: cs.lineHeight,
      visibility: cs.visibility,
      overflow: cs.overflow,
      textOverflow: cs.textOverflow,
      text: (el.value !== undefined ? el.value : el.textContent || '').trim().slice(0, 60),
    };
  };
  const desk = document.querySelector('.desk');
  return {
    pxPerIn: Math.round(pxPerIn * 100) / 100,
    zoom: Math.round((pr.width / (36 * 96)) * 10000) / 10000,
    deskScroll: desk ? { left: desk.scrollLeft, top: desk.scrollTop, sw: desk.scrollWidth, sh: desk.scrollHeight, cw: desk.clientWidth, ch: desk.clientHeight } : null,
    stripIn: { x: inch(strip.getBoundingClientRect().x - pr.x), y: inch(strip.getBoundingClientRect().y - pr.y), w: inch(strip.getBoundingClientRect().width), h: inch(strip.getBoundingClientRect().height) },
    fields: [
      probe('.systems .val', 'Systems Description value'),
      probe('.systems .lab', 'Systems Description label'),
      probe('.proj-name', 'Project name value'),
      probe('.proj-site', 'Site value'),
      probe('.proj-addr', 'Address value'),
      probe('.proj-title', 'Drawing Title value'),
      probe('.tb-brand .contact', 'Company contact'),
      probe('.tb-brand .legal', 'Legal line'),
      probe('.tb-rev .revision', 'REVISION heading'),
      probe('.meta-cell .val', 'first meta value (Sheet in Set)'),
      // edit-mode counterparts
      probe('[data-tb-field="systemsDescription"]', 'EDIT Systems Description input'),
      probe('[data-tb-field="projectName"]', 'EDIT Project name input'),
      probe('[data-tb-field="site"]', 'EDIT Site input'),
      probe('[data-tb-field="address"]', 'EDIT Address input'),
      probe('[data-tb-field="drawingTitle"]', 'EDIT Drawing Title input'),
      probe('[data-tb-field="companyAddress"]', 'EDIT Company address input'),
      probe('[data-tb-field="legalLine"]', 'EDIT Legal input'),
      probe('.tb-rev-label', 'EDIT REVISION label'),
      probe('[data-tb-rev-row="0"][data-tb-rev-col="description"]', 'EDIT revision row1 description'),
      probe('.tb-for-record', 'EDIT For Record toggle'),
      probe('.tb-field span', 'EDIT first micro-label'),
    ].filter(Boolean),
  };
})()`;

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });

  await createProject(page, `TB-Audit-${Date.now()}`, "Woodland Library Security");
  await addSheetB(page);
  await page.waitForTimeout(700);

  // ---- VIEW state ----
  rec("view.scroll", await scrollState(page));
  await shot(page, "tb-01-view-desk-1440");
  const viewMeasure = await page.evaluate(MEASURE);
  rec("view.measure", viewMeasure);
  const stripEl = page.locator(".title-strip");
  await stripEl.screenshot({ path: path.join(OUT, "tb-02-view-strip-clip.png") }).catch((e) => console.warn(e.message));

  // ---- Enter edit by double-click ----
  await stripEl.dblclick({ force: true });
  await page.waitForTimeout(700);
  await shot(page, "tb-03-edit-desk-1440");
  const editMeasure = await page.evaluate(MEASURE);
  rec("edit.measure", editMeasure);
  await stripEl.screenshot({ path: path.join(OUT, "tb-04-edit-strip-clip.png") }).catch((e) => console.warn(e.message));
  rec("edit.toast", await toast(page));
  rec("edit.focusedElement", await page.evaluate(() => {
    const a = document.activeElement;
    return a ? `${a.tagName}${a.getAttribute("data-tb-field") ? `[${a.getAttribute("data-tb-field")}]` : ""}` : "none";
  }));

  // ---- Can you double-click OUT? ----
  const before = await page.evaluate(() => document.querySelector(".title-strip")?.classList.contains("is-editing"));
  await stripEl.dblclick({ force: true });
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => document.querySelector(".title-strip")?.classList.contains("is-editing"));
  rec("dblclickOut.stillEditing", { before, after });
  await shot(page, "tb-05-after-second-dblclick");

  // dbl-click on the paper OUTSIDE the strip (per CONTEXT: "double-click outside to work the title block")
  const paperBox = await page.locator(".paper").boundingBox();
  const stripBox = await stripEl.boundingBox();
  if (paperBox) {
    await page.mouse.dblclick(paperBox.x + 40, paperBox.y + paperBox.height - 30);
    await page.waitForTimeout(400);
  }
  rec("dblclickOnPaperOutsideStrip.stillEditing", await page.evaluate(() => document.querySelector(".title-strip")?.classList.contains("is-editing")));
  rec("focusAfterOutsideDblclick", await page.evaluate(() => document.querySelector(".desk")?.getAttribute("data-focus")));
  await shot(page, "tb-06-after-dblclick-outside-strip");

  // ---- Typing: does the paper text update live? Does it save on every keystroke? ----
  const stillEditing = await page.evaluate(() => document.querySelector(".title-strip")?.classList.contains("is-editing"));
  if (!stillEditing) {
    await stripEl.dblclick({ force: true });
    await page.waitForTimeout(500);
  }
  const title = page.locator('[data-tb-field="drawingTitle"]');
  await title.click();
  await title.fill("");
  await title.type("FIRST FLOOR SECURITY PLAN", { delay: 45 });
  await page.waitForTimeout(120);
  rec("typing.viewTextWhileTyping", await page.evaluate(() => (document.querySelector(".proj-title")?.textContent || "").trim()));
  rec("typing.toast", await toast(page));
  await shot(page, "tb-07-typed-drawing-title");
  await page.waitForTimeout(700);
  rec("typing.toastAfterPause", await toast(page));

  // measure the typed input vs where it will land
  const typedInput = await page.evaluate(MEASURE);
  rec("typed.measure", { drawingTitleInput: typedInput.fields.find((f) => f.label === "EDIT Drawing Title value" || f.label === "EDIT Drawing Title input") });

  // ---- Escape out, compare where the text landed ----
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700);
  rec("escape.focus", await page.evaluate(() => document.querySelector(".desk")?.getAttribute("data-focus")));
  rec("escape.cameraZoomBackToSheet", await page.evaluate(() => {
    const p = document.querySelector(".paper");
    return p ? Math.round((p.getBoundingClientRect().width / (36 * 96)) * 10000) / 10000 : null;
  }));
  await shot(page, "tb-08-after-escape");
  const afterEscape = await page.evaluate(MEASURE);
  rec("afterEscape.measure", afterEscape);
  await stripEl.screenshot({ path: path.join(OUT, "tb-09-after-escape-strip-clip.png") }).catch(() => {});

  // ---- Long value overflow test: does typed text ellipsize / clip on the paper? ----
  await stripEl.dblclick({ force: true });
  await page.waitForTimeout(500);
  const sys = page.locator('[data-tb-field="systemsDescription"]');
  await sys.click();
  await sys.fill("ACCESS CONTROL, VIDEO SURVEILLANCE AND INTRUSION DETECTION SYSTEM");
  await page.waitForTimeout(400);
  await stripEl.screenshot({ path: path.join(OUT, "tb-10-long-systems-edit.png") }).catch(() => {});
  rec("longValue.inputScrollVsClient", await page.evaluate(() => {
    const el = document.querySelector('[data-tb-field="systemsDescription"]');
    return el ? { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth } : null;
  }));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600);
  await stripEl.screenshot({ path: path.join(OUT, "tb-11-long-systems-view.png") }).catch(() => {});
  rec("longValue.viewOverflow", await page.evaluate(() => {
    const el = document.querySelector(".systems .val");
    if (!el) return null;
    const parent = el.parentElement;
    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, parentSW: parent?.scrollWidth, parentCW: parent?.clientWidth, text: el.textContent };
  }));

  // ---- Tab order through the edit fields ----
  await stripEl.dblclick({ force: true });
  await page.waitForTimeout(500);
  await page.locator('[data-tb-field="systemsDescription"]').click();
  const tabOrder = [];
  for (let i = 0; i < 10; i += 1) {
    await page.keyboard.press("Tab");
    tabOrder.push(await page.evaluate(() => {
      const a = document.activeElement;
      if (!a) return "none";
      return a.getAttribute("data-tb-field") || a.getAttribute("data-tb-rev-col") || a.className || a.tagName;
    }));
  }
  rec("tabOrder", tabOrder);

  // ---- Are the disabled metadata inputs discoverable as read-only? ----
  rec("disabledFields", await page.evaluate(() => [...document.querySelectorAll(".tb-field input")].map((el) => ({
    v: el.value.slice(0, 24),
    disabled: el.disabled,
    label: el.parentElement?.querySelector("span")?.textContent,
    bg: getComputedStyle(el).backgroundColor,
    color: getComputedStyle(el).color,
    cursor: getComputedStyle(el).cursor,
  }))));

  // ---- rotation check ----
  rec("rotation", await page.evaluate(() => {
    const inner = document.querySelector(".tb-inner");
    const edit = document.querySelector(".title-edit");
    return { innerTransform: inner ? getComputedStyle(inner).transform : null, editTransform: edit ? getComputedStyle(edit).transform : null };
  }));

  rec("pageErrors", errors);
  writeFileSync(path.join(OUT, "measure-titleblock.json"), JSON.stringify(notes, null, 2));
  await browser.close();
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
