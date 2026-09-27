import { chromium } from "playwright";

const base = "http://127.0.0.1:5410";
const SYSTEMS_65 = "ACCESS CONTROL, VIDEO SURVEILLANCE AND INTRUSION DETECTION SYSTEM";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(base, { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector("[data-desk='empty']");
await page.click("[data-empty-create]");
await page.fill("#job-folder", `probe-tb-${Date.now()}`);
await page.fill("#project-name", "Woodland Park Public Library");
await page.click("#create");
await page.waitForTimeout(500);
const addSheet = '[data-add-sheet="B"] >> visible=true';
if ((await page.locator(addSheet).count()) === 0) {
  await page.locator('[data-toggle-chrome="sheets"] >> visible=true').first().click();
  await page.waitForTimeout(200);
}
await page.locator(addSheet).first().click();
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(400);
await page.locator("[data-title-block]").dblclick({ force: true });
await page.waitForSelector(".title-strip.is-editing");
await page.fill('.title-edit [data-tb-field="systemsDescription"]', SYSTEMS_65);
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

const reveal = async () => {
  await page.evaluate(() => {
    const desk = document.querySelector(".desk");
    const strip = document.querySelector(".title-strip");
    if (!(desk instanceof HTMLElement) || !(strip instanceof HTMLElement)) return;
    const view = desk.getBoundingClientRect();
    const box = strip.getBoundingClientRect();
    desk.scrollLeft += Math.max(0, box.right + 12 - view.right) - Math.max(0, view.left + 12 - box.left);
    desk.scrollTop += Math.max(0, box.bottom + 12 - view.bottom) - Math.max(0, view.top + 12 - box.top);
  });
  await page.waitForTimeout(150);
};
await reveal();

const pick = () =>
  page.evaluate(() => {
    const desk = document.querySelector(".desk");
    const strip = document.querySelector(".title-strip");
    if (!(desk instanceof HTMLElement) || !(strip instanceof HTMLElement)) throw new Error("no desk");
    const view = desk.getBoundingClientRect();
    const away = strip.getBoundingClientRect();
    for (let down = 0.1; down < 0.95; down += 0.1) {
      for (let across = 0.5; across > 0.05; across -= 0.05) {
        const x = Math.round(view.left + view.width * across);
        const y = Math.round(view.top + view.height * down);
        const hit = document.elementFromPoint(x, y);
        if (hit?.closest(".desk") && !hit.closest("[data-title-block]") && !hit.closest("[data-viewport]") && x < away.left - 8) {
          return { x, y, tag: hit.className };
        }
      }
    }
    throw new Error("no point");
  });

const where = (p) =>
  page.evaluate((pt) => {
    const hit = document.elementFromPoint(pt.x, pt.y);
    const vp = document.querySelector("[data-viewport]");
    const desk = document.querySelector(".desk");
    return {
      hit: hit ? `${hit.tagName}.${hit.className}` : null,
      inViewport: Boolean(hit?.closest("[data-viewport]")),
      viewportBox: vp ? JSON.parse(JSON.stringify(vp.getBoundingClientRect())) : null,
      deskBox: desk ? JSON.parse(JSON.stringify(desk.getBoundingClientRect())) : null,
      focus: desk?.dataset.focus,
      scroll: desk ? { l: desk.scrollLeft, t: desk.scrollTop } : null,
    };
  }, p);

page.on("console", (m) => console.log("PAGE:", m.text()));
await page.evaluate(() => {
  const desk = () => document.querySelector(".desk");
  const log = (tag, event) => {
    const t = event.target;
    const name = t instanceof Element ? `${t.tagName}.${t.className}` : String(t);
    console.log(`${tag} target=${name} vp=${t instanceof Element ? Boolean(t.closest("[data-viewport]")) : "-"} focus=${desk()?.dataset.focus} key=${event.key ?? ""}`);
  };
  for (const type of ["pointerdown", "click", "dblclick", "keydown"]) {
    window.addEventListener(type, (event) => log(type, event), true);
    window.addEventListener(type, (event) => log(`${type}/bubble`, event));
  }
});

const outside = await pick();
console.log("picked", outside);
console.log("view mode", await where(outside));
await page.locator('.title-strip [data-field="drawingTitle"]').dblclick();
await page.waitForSelector(".title-strip.is-editing");
await page.waitForTimeout(250);
console.log("edit mode", await where(outside));
await page.mouse.dblclick(outside.x, outside.y);
await page.waitForTimeout(350);
console.log("after dblclick", await where(outside));
await browser.close();
