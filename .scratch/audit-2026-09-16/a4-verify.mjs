import { writeFileSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { OUT, BASE, floorPlanPng, shot, clickFirst, ensureOpen, toast, vpCenter, createProject, addSheetB, pickTool } from "./lib.mjs";

const notes = [];
const rec = (k, v) => {
  notes.push({ k, v });
  console.log(`${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`);
};

const STATE = `(() => {
  const tabs = [...document.querySelectorAll('.sheet-tabs [data-open-sheet], .sheet-tabs button')].map((b) => ({ label: b.textContent.trim(), cls: b.className }));
  return {
    focus: document.querySelector('.desk')?.getAttribute('data-focus'),
    selectedTab: [...document.querySelectorAll('.sheet-tabs button')].find((b) => b.getAttribute('aria-current') === 'page' || b.classList.contains('is-current'))?.textContent.trim() ?? null,
    sheetPickerLabel: document.querySelector('[data-toggle-chrome="sheets"]')?.textContent.trim(),
    tabs,
    devicesInDom: document.querySelectorAll('[data-device-id]').length,
    shapesInDom: [...document.querySelectorAll('[data-shape-id]')].filter((g) => g.getAttribute('data-shape-id') !== 'draft').length,
    underlay: document.querySelectorAll('[data-underlay]').length,
    zoom: (() => { const p = document.querySelector('.paper'); return p ? Math.round((p.getBoundingClientRect().width / (36 * 96)) * 1e4) / 1e4 : null; })(),
    drawingTitleOnPaper: (document.querySelector('.proj-title')?.textContent || '').trim(),
  };
})()`;

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const job = `Verify-${Date.now()}`;
  await createProject(page, job, "Reload Proof");
  await addSheetB(page);
  await page.waitForTimeout(700);

  // underlay so the sheet has something
  const ui = page.locator("[data-underlay-file]");
  await ui.setInputFiles({ name: "plan.png", mimeType: "image/png", buffer: floorPlanPng() });
  await page.waitForTimeout(1200);
  // devices
  const dropOne = async (id, dx, dy) => {
    const t = page.locator("button.stencil-toggle[data-toggle-chrome='stencil']");
    if ((await t.count()) > 0 && (await t.first().getAttribute("aria-expanded")) !== "true") {
      await clickFirst(page, "button.stencil-toggle[data-toggle-chrome='stencil']");
      await page.waitForTimeout(150);
    }
    await page.locator(`[data-block-id="${id}"]`).first().click();
    await page.waitForTimeout(180);
    const c = await vpCenter(page);
    await page.mouse.click(c.x + dx, c.y + dy);
    await page.waitForTimeout(350);
  };
  await dropOne("block-c", -200, -80);
  await dropOne("block-c", -120, -80);
  await dropOne("block-d", 60, 40);
  // shapes
  await clickFirst(page, "button.stencil-toggle[data-toggle-chrome='stencil']").catch(() => {});
  await pickTool(page, "line");
  const c = await vpCenter(page);
  await page.mouse.click(c.x - 250, c.y + 150);
  await page.mouse.click(c.x + 150, c.y + 150);
  await page.waitForTimeout(300);
  await pickTool(page, "rectangle");
  await page.mouse.click(c.x - 250, c.y + 200);
  await page.mouse.click(c.x - 100, c.y + 280);
  await page.waitForTimeout(300);
  await clickFirst(page, '[data-desk-tool="select"]');
  rec("A.beforeSave", await page.evaluate(STATE));
  await shot(page, "verify-01-before-save");

  // ---- Duplicate: does it ask? ----
  await page.keyboard.press("Escape");
  const moreOpen = await ensureOpen(page, '[data-toggle-chrome="more"]', ".more-popover, .popover");
  rec("B.moreOpened", moreOpen);
  rec("B.morePopoverText", await page.evaluate(() => [...document.querySelectorAll(".popover:not([hidden])")].map((p) => ({ cls: p.className, text: p.innerText.replace(/\n+/g, " | ") }))));
  await shot(page, "verify-02-more-menu");
  const dupClick = await clickFirst(page, "[data-duplicate-sheet]");
  await page.waitForTimeout(600);
  rec("B.duplicateClick", dupClick);
  rec("B.duplicateDialogPresent", await page.locator("[data-duplicate-dialog]").count());
  rec("B.duplicateDialogText", await page.evaluate(() => (document.querySelector("[data-duplicate-dialog]")?.innerText || "").replace(/\n+/g, " | ")));
  rec("B.toastAfterDuplicate", await toast(page));
  rec("B.stateAfterDuplicate", await page.evaluate(STATE));
  await shot(page, "verify-03-after-duplicate-click");
  if ((await page.locator("[data-duplicate-dialog]").count()) > 0) {
    await page.locator("[data-duplicate-floor]").fill("2");
    await page.locator("#duplicate-sheet-form").evaluate((f) => f.requestSubmit());
    await page.waitForTimeout(800);
    rec("B.afterDuplicateSubmit", await page.evaluate(STATE));
  }

  // ---- Save ----
  await page.keyboard.press("Escape");
  await ensureOpen(page, '[data-toggle-chrome="file"]', ".file-popover");
  await clickFirst(page, "#save-plot");
  await page.waitForTimeout(900);
  rec("C.saveToast", await toast(page));
  rec("C.stateAfterSave", await page.evaluate(STATE));

  // ---- Reload (session restore) ----
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  rec("D.afterReload", await page.evaluate(STATE));
  await shot(page, "verify-04-after-reload");
  // Are the devices actually gone, or is a different Sheet selected?
  rec("D.allTabs", await page.evaluate(() => [...document.querySelectorAll(".sheet-tabs button, [data-open-sheet]")].map((b) => b.textContent.trim())));
  // walk every sheet tab and count devices
  const tabCount = await page.locator(".sheet-tabs button[data-open-sheet]").count();
  const perSheet = [];
  for (let i = 0; i < tabCount; i += 1) {
    const b = page.locator(".sheet-tabs button[data-open-sheet]").nth(i);
    const label = (await b.textContent()).trim();
    await b.click({ force: true }).catch(() => {});
    await page.waitForTimeout(700);
    perSheet.push({ label, ...(await page.evaluate(STATE)) });
  }
  rec("D.perSheetAfterReload", perSheet);
  await shot(page, "verify-05-per-sheet-scan");

  // ---- Inspect the PLT on disk ----
  rec("E.pltOnDisk", (() => {
    const root = path.join(process.env.TEMP || "C:/Users/icalvo/AppData/Local/Temp", "plot-audit-jobs", job);
    try {
      const files = readdirSync(root);
      const out = {};
      for (const f of files) {
        const raw = readFileSync(path.join(root, f));
        const txt = raw.toString("utf8");
        out[f] = {
          bytes: raw.length,
          deviceCount: (txt.match(/"blockId"/g) || []).length,
          shapeMentions: (txt.match(/"kind":"line"|"kind":"rectangle"|"shapes"/g) || []).length,
          hasShapesKey: txt.includes('"shapes"'),
          sheetIds: [...new Set(txt.match(/"id":"(B\d+|PS\d+)"/g) || [])],
        };
      }
      return out;
    } catch (e) {
      return `could not read ${root}: ${e.message}`;
    }
  })());

  // ---- Real-Chrome scrollbar check ----
  rec("F.headlessScrollbarGutter", await page.evaluate(() => {
    const d = document.querySelector(".desk");
    return { offW: d.offsetWidth, clientW: d.clientWidth, offH: d.offsetHeight, clientH: d.clientHeight };
  }));

  rec("G.pageErrors", errors);
  writeFileSync(path.join(OUT, "measure-verify.json"), JSON.stringify(notes, null, 2));
  await browser.close();

  // Real installed Chrome, to rule out a headless-only scrollbar artifact
  try {
    const real = await chromium.launch({ headless: false, channel: "chrome", args: ["--window-position=-4000,0"] });
    const rc = await real.newContext({ viewport: { width: 1440, height: 900 } });
    const rp = await rc.newPage();
    await rp.goto(BASE, { waitUntil: "networkidle" });
    await rp.evaluate(() => sessionStorage.clear());
    await rp.reload({ waitUntil: "networkidle" });
    await clickFirst(rp, "[data-empty-open]");
    await rp.waitForTimeout(500);
    const own = rp.locator(`[data-open-dialog] [data-open-path*="${job}"]`).first();
    if ((await own.count()) > 0) {
      await own.click();
      await rp.waitForTimeout(1200);
    }
    const gutters = await rp.evaluate(() => {
      const d = document.querySelector(".desk");
      if (!d) return "no desk";
      return { offW: d.offsetWidth, clientW: d.clientWidth, gutterX: d.offsetWidth - d.clientWidth, offH: d.offsetHeight, clientH: d.clientHeight, gutterY: d.offsetHeight - d.clientHeight, sw: d.scrollWidth, sh: d.scrollHeight, overflow: getComputedStyle(d).overflow };
    });
    console.log(`realChrome.deskScrollbarGutter: ${JSON.stringify(gutters)}`);
    notes.push({ k: "realChrome.deskScrollbarGutter", v: gutters });
    await shot(rp, "verify-06-real-chrome-desk");
    await real.close();
  } catch (e) {
    console.log(`realChrome: skipped (${e.message.split("\n")[0]})`);
    notes.push({ k: "realChrome", v: `skipped: ${e.message.split("\n")[0]}` });
  }
  writeFileSync(path.join(OUT, "measure-verify.json"), JSON.stringify(notes, null, 2));
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
