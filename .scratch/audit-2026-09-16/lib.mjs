import { mkdirSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";

export const OUT = "C:/Users/icalvo/Projects/Plot/docs/ui/audit-2026-09-16";
export const BASE = "http://127.0.0.1:5180";
mkdirSync(OUT, { recursive: true });

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i += 1) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}
/** A fake floor plan: white ground, black walls, a few rooms. 1200x800. */
export function floorPlanPng() {
  const width = 1200;
  const height = 800;
  const stride = width * 3 + 1;
  const raw = new Uint8Array(stride * height);
  const set = (x, y, v) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = y * stride + 1 + x * 3;
    raw[i] = v;
    raw[i + 1] = v;
    raw[i + 2] = v;
  };
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0;
    for (let x = 0; x < width; x += 1) set(x, y, 250);
  }
  const rect = (x0, y0, x1, y1, t = 5) => {
    for (let t2 = 0; t2 < t; t2 += 1) {
      for (let x = x0; x <= x1; x += 1) {
        set(x, y0 + t2, 20);
        set(x, y1 - t2, 20);
      }
      for (let y = y0; y <= y1; y += 1) {
        set(x0 + t2, y, 20);
        set(x1 - t2, y, 20);
      }
    }
  };
  rect(40, 40, 1160, 760, 7);
  rect(80, 80, 460, 380);
  rect(500, 80, 800, 380);
  rect(840, 80, 1120, 380);
  rect(80, 420, 560, 720);
  rect(600, 420, 1120, 720);
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, width);
  v.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const sig = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
  const parts = [sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", deflateSync(raw)), pngChunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return Buffer.from(out);
}

export async function shot(page, name) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false }).catch((e) => console.warn(`shot ${name}: ${e.message}`));
  return `${name}.png`;
}

export async function boxes(page, selectors) {
  return page.evaluate((sels) => {
    const out = {};
    for (const sel of sels) {
      const el = document.querySelector(sel);
      if (!el) {
        out[sel] = null;
        continue;
      }
      const r = el.getBoundingClientRect();
      out[sel] = {
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.width),
        h: Math.round(r.height),
        sw: el.scrollWidth,
        sh: el.scrollHeight,
        cw: el.clientWidth,
        ch: el.clientHeight,
      };
    }
    return out;
  }, selectors);
}

export async function scrollState(page) {
  return page.evaluate(() => ({
    docSW: document.documentElement.scrollWidth,
    docSH: document.documentElement.scrollHeight,
    winW: window.innerWidth,
    winH: window.innerHeight,
  }));
}

export async function clickFirst(page, selector, opts = {}) {
  const loc = page.locator(`${selector} >> visible=true`);
  if ((await loc.count()) === 0) {
    const more = page.locator('[data-toggle-chrome="more"] >> visible=true');
    if ((await more.count()) > 0) {
      await more.first().click().catch(() => {});
      await page.waitForTimeout(90);
    }
  }
  const again = page.locator(`${selector} >> visible=true`);
  if ((await again.count()) === 0) return { ok: false, note: `not visible: ${selector}` };
  try {
    await again.first().click({ timeout: 5000, ...opts });
    await page.waitForTimeout(140);
    return { ok: true, note: "clicked" };
  } catch (e) {
    return { ok: false, note: e.message.split("\n")[0] };
  }
}

export async function ensureOpen(page, toggle, popover) {
  const open = page.locator(`${popover}:not([hidden])`).first();
  if ((await open.count()) > 0 && (await open.isVisible().catch(() => false))) return true;
  await clickFirst(page, toggle);
  await page.waitForTimeout(110);
  return (await page.locator(`${popover}:not([hidden])`).first().isVisible().catch(() => false)) === true;
}

export async function toast(page) {
  const t = page.locator(".toast");
  if ((await t.count()) === 0) return "";
  return ((await t.first().innerText().catch(() => "")) || "").trim();
}

export async function vpCenter(page) {
  const b = await page.locator("[data-viewport]").boundingBox();
  if (!b) return null;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, box: b };
}

export async function createProject(page, job, name) {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='empty']");
  await clickFirst(page, "[data-empty-create]");
  await page.locator("#job-folder").fill(job);
  await page.locator("#project-name").fill(name);
  await page.locator("#create").click();
  await page.waitForTimeout(700);
}

export async function addSheetB(page) {
  const r = await clickFirst(page, '[data-add-sheet="B"]');
  if (!r.ok) {
    await ensureOpen(page, '[data-toggle-chrome="sheets"]', ".sheet-popover");
    await clickFirst(page, '[data-add-sheet="B"]');
  }
  await page.waitForTimeout(600);
}

export async function pickTool(page, tool) {
  if (tool === "select" || tool === "erase") return clickFirst(page, `[data-desk-tool="${tool}"]`);
  const opened = await ensureOpen(page, '[data-toggle-chrome="draw"]', ".draw-popover");
  if (!opened) return { ok: false, note: "Draw menu did not open" };
  const r = await clickFirst(page, `.draw-popover [data-desk-tool="${tool}"]`);
  await page.waitForTimeout(120);
  return r;
}
