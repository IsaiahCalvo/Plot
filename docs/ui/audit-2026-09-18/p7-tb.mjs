// Pass 7 — title block (items 31-37) and Esc unwinding.
import { open, newJob, addSheet, log, SHOTS, clickFirst, camera } from "./p-lib.mjs";

const { browser, page, errors } = await open(1440, 900);
await newJob(page);
await addSheet(page, "B");

const strip = "[data-title-block], .titleblock, .title-strip, .tb-inner";
log(
  "stripSel",
  await page.evaluate(() =>
    ["[data-title-block]", ".titleblock", ".title-strip", ".tb-inner", "[data-field]"].map((s) => `${s}: ${document.querySelectorAll(s).length}`),
  ),
);

const snapshot = () =>
  page.evaluate(() => {
    const out = {};
    for (const el of document.querySelectorAll("[data-field]")) {
      const c = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      out[el.getAttribute("data-field")] = {
        fs: c.fontSize,
        fw: c.fontWeight,
        ff: c.fontFamily.split(",")[0],
        lh: c.lineHeight,
        ls: c.letterSpacing,
        ta: c.textAlign,
        pad: c.padding,
        bd: c.border,
        bg: c.backgroundColor,
        ov: c.overflow,
        to: c.textOverflow,
        box: [+r.x.toFixed(3), +r.y.toFixed(3), +r.width.toFixed(3), +r.height.toFixed(3)],
        ce: el.getAttribute("contenteditable"),
      };
    }
    const d = document.querySelector(".desk");
    return { fields: out, cam: { z: getComputedStyle(d).getPropertyValue("--desk-zoom"), l: d.scrollLeft, t: d.scrollTop }, mode: document.querySelector("[data-region='status-strip']")?.innerText.split("\n")[0] };
  });

// Set a long Systems Description first via the rail if possible, else just enter.
const stripBox = await page.evaluate(() => {
  const s = document.querySelector("[data-title-block], .titleblock, .title-strip");
  if (!s) return null;
  const r = s.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
});
log("stripBox", stripBox);

const view = await snapshot();
log("viewMode", view.mode);
log("viewCam", view.cam);
log("fieldCount", Object.keys(view.fields).length);

// Enter Title block mode by double-clicking the strip, without moving afterwards.
await page.mouse.dblclick(stripBox.x + stripBox.w / 2, stripBox.y + stripBox.h / 2);
await page.waitForTimeout(400);
const edit = await snapshot();
log("editMode", edit.mode);
log("editCam", edit.cam);
log(
  "camDelta",
  { dz: Number(edit.cam.z) - Number(view.cam.z), dl: edit.cam.l - view.cam.l, dt: edit.cam.t - view.cam.t },
);

// item 31 / 34 — property and geometry equality
{
  const diffs = [];
  for (const [k, v] of Object.entries(view.fields)) {
    const e = edit.fields[k];
    if (!e) {
      diffs.push(`${k}: gone in edit`);
      continue;
    }
    for (const p of ["fs", "fw", "ff", "lh", "ls", "ta", "pad", "bd", "bg", "ov", "to"])
      if (v[p] !== e[p]) diffs.push(`${k}.${p}: ${v[p]} -> ${e[p]}`);
    for (let i = 0; i < 4; i += 1)
      if (Math.abs(v.box[i] - e.box[i]) > 0.01) diffs.push(`${k}.box[${i}]: ${v.box[i]} -> ${e.box[i]}`);
  }
  log("fieldDiffs", diffs.length ? diffs.slice(0, 25) : "none — identical");
  log(
    "banned",
    Object.entries(edit.fields)
      .filter(([, v]) => v.to === "ellipsis" || v.ov === "hidden" || v.ov === "clip")
      .map(([k, v]) => `${k}: ov=${v.ov} to=${v.to}`),
  );
  log("editableCount", Object.values(edit.fields).filter((v) => v.ce).length);
  log("focused", await page.evaluate(() => ({ tag: document.activeElement.tagName, field: document.activeElement.getAttribute?.("data-field") })));
}

// item 36 — Tab order in printed reading order
{
  const order = [];
  for (let i = 0; i < 20; i += 1) {
    order.push(await page.evaluate(() => document.activeElement.getAttribute?.("data-field") ?? document.activeElement.tagName));
    await page.keyboard.press("Tab");
    await page.waitForTimeout(60);
  }
  log("tabOrder", order);
}

// item 37 — a 65-character Systems Description renders in full
{
  const long = "ACCESS CONTROL, VIDEO SURVEILLANCE AND INTRUSION DETECTION SYSTEM";
  const ok = await page.evaluate((text) => {
    const el = document.querySelector("[data-field='systemsDescription'], [data-field*='ystems']");
    if (!el) return "no systems field";
    el.focus();
    el.textContent = text;
    el.dispatchEvent(new InputEvent("input", { bubbles: true }));
    return el.getAttribute("data-field");
  }, long);
  await page.waitForTimeout(500);
  log("longSystems", {
    field: ok,
    measured: await page.evaluate(() => {
      const el = document.querySelector("[data-field='systemsDescription'], [data-field*='ystems']");
      if (!el) return null;
      const c = getComputedStyle(el);
      return { chars: el.textContent.length, sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight, ov: c.overflow, to: c.textOverflow };
    }),
    statusStrip: await page.evaluate(() => document.querySelector("[data-region='status-strip']")?.innerText.replace(/\n/g, " | ")),
    warnColour: await page.evaluate(() => {
      const s = document.querySelector("[data-region='status-strip']");
      for (const el of s.querySelectorAll("*"))
        if (getComputedStyle(el).color.replace(/\s/g, "") === "rgb(154,91,0)") return el.innerText.slice(0, 90);
      return "no --warn text in the strip";
    }),
  });
}

// item 35 — every way out of Title block mode
const modeWord = () => page.evaluate(() => document.querySelector("[data-region='status-strip']")?.innerText.split("\n")[0]);
const paperPoint = await page.evaluate(() => {
  const p = document.querySelector(".paper").getBoundingClientRect();
  return { x: p.x + 40, y: p.y + 40 };
});
log("mode.inEdit", await modeWord());
await page.mouse.dblclick(paperPoint.x, paperPoint.y);
await page.waitForTimeout(350);
log("mode.afterDblclickOnPaper", await modeWord());
log("camAfterExit", await camera(page));

await page.mouse.dblclick(stripBox.x + stripBox.w / 2, stripBox.y + stripBox.h / 2);
await page.waitForTimeout(300);
log("mode.reEntered", await modeWord());
await page.mouse.click(paperPoint.x, paperPoint.y);
await page.waitForTimeout(300);
log("mode.afterSingleClickOnPaper", await modeWord());

await page.mouse.dblclick(stripBox.x + stripBox.w / 2, stripBox.y + stripBox.h / 2);
await page.waitForTimeout(300);
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
log("mode.afterEsc", await modeWord());

await page.mouse.dblclick(stripBox.x + stripBox.w / 2, stripBox.y + stripBox.h / 2);
await page.waitForTimeout(300);
await page.keyboard.press("Enter");
await page.waitForTimeout(300);
log("mode.afterEnter", await modeWord());

// double-click inside the Viewport from Title block mode: one gesture, two things
await page.mouse.dblclick(stripBox.x + stripBox.w / 2, stripBox.y + stripBox.h / 2);
await page.waitForTimeout(300);
{
  const vp = await page.locator("[data-viewport]").boundingBox();
  await page.mouse.dblclick(vp.x + vp.width / 2, vp.y + vp.height / 2);
  await page.waitForTimeout(350);
  log("mode.afterDblclickViewport", await modeWord());
}

// Esc unwinding, one layer at a time
await page.keyboard.press("Escape");
await page.waitForTimeout(200);
log("mode.afterEscFromViewport", await modeWord());

log("errors", errors);
await browser.close();
