import { chromium } from "playwright";
import fs from "node:fs";

const base = process.env.PROBE_URL ?? "http://127.0.0.1:5410";
const width = Number(process.env.PROBE_W ?? 1440);
const height = Number(process.env.PROBE_H ?? 900);
const SYSTEMS_65 = "ACCESS CONTROL, VIDEO SURVEILLANCE AND INTRUSION DETECTION SYSTEM";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
await page.goto(base, { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector("[data-desk='empty']");
await page.click("[data-empty-create]");
await page.fill("#job-folder", `probe33-${Date.now()}`);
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
await page.fill('.title-edit [data-tb-field="drawingTitle"]', "FIRST FLOOR SECURITY PLAN");
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
await page.addStyleTag({ content: "*, *::before, *::after { caret-color: transparent !important; } [data-w4-shot-hidden] { visibility: hidden !important; }" });
await page.evaluate(() => {
  const desk = document.querySelector(".desk");
  const strip = document.querySelector(".title-strip");
  const view = desk.getBoundingClientRect();
  const box = strip.getBoundingClientRect();
  desk.scrollLeft += Math.max(0, box.right + 12 - view.right) - Math.max(0, view.left + 12 - box.left);
  desk.scrollTop += Math.max(0, box.bottom + 12 - view.bottom) - Math.max(0, view.top + 12 - box.top);
});
await page.waitForTimeout(200);

const measure = () =>
  page.evaluate(() => {
    const strip = document.querySelector(".title-strip");
    const desk = document.querySelector(".desk");
    const r = strip.getBoundingClientRect();
    const field = strip.querySelector('[data-field="drawingTitle"]').getBoundingClientRect();
    return {
      strip: { x: r.x, y: r.y, width: r.width, height: r.height },
      field: { x: field.x, y: field.y, width: field.width, height: field.height },
      zoom: Number.parseFloat(getComputedStyle(desk).getPropertyValue("--desk-zoom")) || 1,
    };
  });

const shot = async (clip, name) => {
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("[data-w4-shot-hidden]")) el.removeAttribute("data-w4-shot-hidden");
    for (let node = document.querySelector(".title-strip"); node && node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement?.children ?? []) if (sibling !== node) sibling.setAttribute("data-w4-shot-hidden", "");
    }
  });
  const buffer = await page.screenshot({ clip });
  fs.writeFileSync(`.scratch/tb33-${name}.png`, buffer);
  return buffer.toString("base64");
};

const view = await measure();
const clip = { x: Math.floor(view.strip.x) - 3, y: Math.floor(view.strip.y) - 3, width: Math.ceil(view.strip.width) + 6, height: Math.ceil(view.strip.height) + 6 };
const before = await shot(clip, `${width}-before`);
await page.locator('.title-strip [data-field="drawingTitle"]').dblclick();
await page.waitForSelector(".title-strip.is-editing");
await page.waitForTimeout(250);
const edit = await measure();
const during = await shot(clip, `${width}-during`);

const result = await page.evaluate(
  async ([first, second, box, clipBox]) => {
    const pixels = async (b64) => {
      const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(bitmap, 0, 0);
      return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    };
    const a = await pixels(first);
    const b = await pixels(second);
    const rel = { x: box.x - clipBox.x, y: box.y - clipBox.y, width: box.width, height: box.height };
    let differing = 0;
    let outside = 0;
    const rows = new Map();
    for (let i = 0; i < a.data.length; i += 4) {
      const p = i / 4;
      if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) {
        differing += 1;
        const x = p % a.width;
        const y = Math.floor(p / a.width);
        rows.set(x, (rows.get(x) ?? 0) + 1);
        if (!(x >= rel.x - 1 && x <= rel.x + rel.width + 1 && y >= rel.y - 1 && y <= rel.y + rel.height + 1)) outside += 1;
      }
    }
    return { total: a.width * a.height, differing, outside, cols: [...rows.entries()].sort((m, n) => n[1] - m[1]).slice(0, 12) };
  },
  [before, during, edit.field, clip],
);
console.log(JSON.stringify({ width, zoom: view.zoom, strip: view.strip, field: view.field, clip, ...result, ratio: result.differing / result.total }, null, 1));
await browser.close();
