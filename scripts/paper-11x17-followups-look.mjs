// 11x17 follow-ups look (2026-10-04), on the built site (npm run site:build, serve dist-site) at 1440x900:
// a browser holding the old samples takes the 11x17 ones and keeps the old copy; the Sample School opens on
// 11x17; the title block lines follow the zoom; the Tags field shows the printed size; Add a view lands
// clear of the plan notes.
//   node scripts/paper-11x17-followups-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, jobs, sheetOf, viewportMapper, waitForJobs } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${w}-${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
const ready = async () => {
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
};

try {
  // 1. A browser that kept the samples from before: old paper, 9 pt tags, no edition mark.
  await page.goto(`${base}/index.html?reset`);
  await ready();
  await page.evaluate(async () => {
    const seed = await (await fetch("seed/sample-school.json")).json();
    const store = { "Sample School/Sample School.plt": seed };
    for (const doc of Object.values(store)) {
      delete doc.layout;
      delete doc.printPaper;
      doc.tagSizePt = 9;
    }
    localStorage.setItem("plot.site.plots.v1", JSON.stringify(store));
    localStorage.removeItem("plot.site.seed-edition");
    sessionStorage.clear();
  });
  await page.goto(`${base}/index.html`);
  await ready();
  const all = await jobs(page);
  say("jobs:", Object.keys(all).join(" | "));
  say("Sample School paper/tags/layout:", all[SCHOOL]?.printPaper, all[SCHOOL]?.tagSizePt, all[SCHOOL]?.layout);
  const kept = Object.entries(all).find(([p]) => p.startsWith("Sample School (before 11x17)/"));
  say("old copy kept:", kept ? `${kept[0]} paper ${kept[1].printPaper ?? "Arch D"} tags ${kept[1].tagSizePt}` : "no");
  await shot("1-school-b01");
  const size = await page.locator('[data-field="drawingSize"]').first().textContent();
  say("title block Drawing Size:", size?.trim());

  // 2. Title block lines at the printed weights, in paper inches: wider on screen as the zoom grows.
  const lines = async () =>
    page.evaluate(() => {
      const svg = document.querySelector(".tb-lines");
      const rect = svg?.querySelector("rect[fill=currentColor]");
      if (!svg || !rect) return null;
      const r = rect.getBoundingClientRect();
      const border = getComputedStyle(document.querySelector(".tb-meta")).borderRightColor;
      return { rulePx: Math.min(r.width, r.height).toFixed(2), cssBorder: border };
    });
  say("lines at Fit:", JSON.stringify(await lines()));
  const strip = await page.locator(".title-strip").boundingBox();
  await page.mouse.move(strip.x + strip.width / 2, strip.y + strip.height * 0.8);
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -240);
    await page.keyboard.up("Control");
    await wait(150);
  }
  await wait(500);
  say("lines zoomed in:", JSON.stringify(await lines()));
  await shot("2-title-block-zoomed");
  await page.reload();
  await ready();
  await wait(600);

  // 3. The Tags field shows the printed size on 11x17.
  await page.keyboard.press("Escape");
  await wait(300);
  const tags = page.locator('input[data-pp-edit="project-tag"]').first();
  say("Tags field:", await tags.inputValue().catch(() => "not shown"), await tags.getAttribute("aria-label").catch(() => ""));
  await tags.fill("6.2");
  await tags.press("Enter");
  const saved = await waitForJobs(page, (j) => Math.abs((j[SCHOOL]?.tagSizePt ?? 0) - 13.527) < 0.01);
  say("after 6.2:", saved[SCHOOL]?.tagSizePt);
  await tags.fill("2");
  await tags.press("Enter");
  await wait(400);
  say("refusal:", (await page.locator(".pp-refuse, [role=alert], .toast").first().textContent().catch(() => ""))?.trim());
  await shot("3-tags-field");
  await tags.fill("6.19");
  await tags.press("Escape");

  // 4. Add a view around the MDF: it lands clear of the plan notes.
  await page.reload();
  await ready();
  const school = (await jobs(page))[SCHOOL];
  const acp = school.devices.find((d) => d.name.startsWith("ACP-1"));
  const map = await viewportMapper(page);
  const a = map.at(acp.placement.xIn - 1.2, acp.placement.yIn - 0.8);
  const b = map.at(acp.placement.xIn + 0.6, acp.placement.yIn + 0.8);
  await page.keyboard.press("Control+k");
  await wait(250);
  await page.keyboard.type("viewport");
  await wait(250);
  await page.keyboard.press("Enter");
  await wait(500);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  const after = await waitForJobs(page, (j) => (sheetOf(j[SCHOOL], "B1").enlargedPlans ?? []).length > 0);
  const b1 = sheetOf(after[SCHOOL], "B1");
  const view = (b1.enlargedPlans ?? [])[0];
  const n = b1.notes;
  const hit = view && n && view.xIn < n.xIn + n.widthIn && n.xIn < view.xIn + view.widthIn && view.yIn < n.yIn + n.heightIn && n.yIn < view.yIn + view.heightIn + 0.5;
  say("view:", view && `${view.xIn.toFixed(2)},${view.yIn.toFixed(2)} ${view.widthIn.toFixed(2)}x${view.heightIn.toFixed(2)}`, "notes:", n && `${n.xIn.toFixed(2)},${n.yIn.toFixed(2)} ${n.widthIn.toFixed(2)}x${n.heightIn.toFixed(2)}`, "over the notes:", Boolean(hit));
  await page.mouse.click(5, h - 5).catch(() => {});
  await wait(500);
  await shot("4-view-added");
} catch (error) {
  say("walk stopped:", String(error).slice(0, 300));
  await shot("stopped");
}
say("errors:", errors.length ? errors : "none");
await browser.close();
