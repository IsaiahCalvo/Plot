/**
 * Short headed walkthrough for KAL-489 screen recording.
 * PLOT_HEADED=1 node scripts/kal-489-walkthrough.mjs
 */
import { deflateSync } from "node:zlib";
import { chromium } from "playwright";

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk[4] = type.charCodeAt(0);
  chunk[5] = type.charCodeAt(1);
  chunk[6] = type.charCodeAt(2);
  chunk[7] = type.charCodeAt(3);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}
function adelphiPng() {
  const width = 96;
  const height = 72;
  const raw = new Uint8Array((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const i = row + 1 + x * 3;
      raw[i] = x < width / 2 ? 30 : 200;
      raw[i + 1] = 100;
      raw[i + 2] = x < width / 2 ? 200 : 50;
    }
  }
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width);
  ihdrView.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
  const parts = [signature, pngChunk("IHDR", ihdr), pngChunk("IDAT", deflateSync(raw)), pngChunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return Buffer.from(out);
}

const browser = await chromium.launch({
  headless: false,
  channel: "chrome",
  args: ["--window-size=1440,900", "--window-position=40,40"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://127.0.0.1:5173", { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(600);
await page.locator("[data-empty-create]").first().click({ force: true });
await page.locator("#job-folder").fill("kal489-walk");
await page.locator("#project-name").fill("");
await page.locator("#create").click();
await page.waitForTimeout(500);
await page.locator("#project-name").fill("KAL-489 Walk");
await page.locator("#create").click();
await page.waitForSelector(".app.has-project");
await page.waitForTimeout(400);
await page.locator('[data-toggle-chrome="sheets"]').first().click({ force: true }).catch(() => {});
await page.waitForTimeout(200);
await page.locator('[data-add-sheet="B"]').first().click({ force: true });
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(500);
await page.locator("[data-underlay-file]").setInputFiles({
  name: "adelphi-l1.png",
  mimeType: "image/png",
  buffer: adelphiPng(),
});
await page.waitForSelector("[data-underlay]");
await page.waitForTimeout(700);
await page.locator('[data-toggle-chrome="draw"]').first().click({ force: true });
await page.waitForTimeout(300);
await page.locator('[data-desk-tool="line"]').first().click({ force: true });
await page.waitForTimeout(400);
const vp = await page.locator("[data-viewport]").boundingBox();
await page.mouse.dblclick(vp.x + vp.width * 0.4, vp.y + vp.height * 0.4);
await page.waitForTimeout(800);
await page.locator('[data-toggle-chrome="more"]').first().click({ force: true });
await page.waitForTimeout(500);
await page.keyboard.press("Escape");
await page.waitForTimeout(700);
await page.mouse.dblclick(vp.x + vp.width * 0.4, vp.y + vp.height * 0.4);
await page.waitForTimeout(400);
const before = await page.evaluate(() => {
  const el = document.querySelector("[data-underlay]");
  el?.setAttribute("data-prove-id", "walk-1");
  return el?.getAttribute("data-underlay-key");
});
await page.mouse.click(vp.x + vp.width * 0.45, vp.y + vp.height * 0.45);
await page.waitForTimeout(200);
await page.mouse.move(vp.x + vp.width * 0.3, vp.y + vp.height * 0.35);
await page.mouse.down();
await page.mouse.move(vp.x + vp.width * 0.55, vp.y + vp.height * 0.55, { steps: 12 });
await page.mouse.up();
await page.waitForTimeout(300);
await page.mouse.wheel(0, 200);
await page.waitForTimeout(300);
await page.mouse.move(vp.x + vp.width * 0.32, vp.y + vp.height * 0.4);
await page.mouse.down();
await page.mouse.move(vp.x + vp.width * 0.62, vp.y + vp.height * 0.48, { steps: 10 });
await page.mouse.up();
await page.waitForTimeout(600);
const after = await page.evaluate(() => {
  const el = document.querySelector("[data-underlay]");
  return { key: el?.getAttribute("data-underlay-key"), id: el?.getAttribute("data-prove-id") };
});
console.log(JSON.stringify({ before, after, same: before === after.key && after.id === "walk-1" }));
await page.waitForTimeout(1200);
await browser.close();
