/**
 * Prove KAL-489: designed title strip, viewport dblclick, underlay no flash.
 * Run against a live Vite server: PLOT_AUDIT_URL=http://127.0.0.1:5173 node scripts/kal-489-prove.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { chromium } from "playwright";

const BASE = process.env.PLOT_AUDIT_URL ?? "http://127.0.0.1:5173";
const ARTIFACT_DIR = process.env.PLOT_AUDIT_DIR ?? "/opt/cursor/artifacts";
const HEADED = process.env.PLOT_HEADED === "1";
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

mkdirSync(ARTIFACT_DIR, { recursive: true });

const results = [];
let failed = false;

function record(entry) {
  results.push(entry);
  const mark = entry.ok ? "OK" : "FAIL";
  console.log(`[${entry.viewport}] ${entry.check} · ${mark}${entry.detail ? ` · ${entry.detail}` : ""}`);
  if (!entry.ok) failed = true;
}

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

async function shot(page, name) {
  const file = path.join(ARTIFACT_DIR, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function openSheetWithUnderlay(page, job, name) {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='empty']");

  await page.locator("[data-empty-create] >> visible=true").first().click({ force: true });
  await page.waitForSelector("[data-create-dialog]");
  await page.locator("#job-folder").fill(job);
  await page.locator("#project-name").fill(name);
  await page.locator("#create").click();
  await page.waitForSelector(".app.has-project", { timeout: 8000 });

  // Empty / bad-name probes on a fresh empty desk path already covered elsewhere;
  // still exercise rename-ish empty after create by opening Add Sheet.
  const add = page.locator('[data-add-sheet="B"] >> visible=true');
  if ((await add.count()) === 0) {
    const sheets = page.locator('[data-toggle-chrome="sheets"] >> visible=true');
    if ((await sheets.count()) > 0) await sheets.first().click({ force: true });
  }
  await page.locator('[data-add-sheet="B"] >> visible=true').first().click({ force: true });
  await page.waitForSelector("[data-desk='sheet']", { timeout: 8000 });

  const underlayInput = page.locator("[data-underlay-file]");
  await underlayInput.setInputFiles({
    name: "adelphi-l1.png",
    mimeType: "image/png",
    buffer: adelphiPng(),
  });
  await page.waitForSelector("[data-underlay]", { timeout: 8000 });
}

async function proveViewport(page, viewport) {
  const job = `kal489-${viewport.name}-${Date.now()}`;
  const name = `KAL489 ${viewport.name}`;
  await openSheetWithUnderlay(page, job, name);

  // --- Title strip structure ---
  const titleStructure = await page.evaluate(() => {
    const strip = document.querySelector("[data-title-block]");
    if (!strip) return { ok: false, detail: "no [data-title-block]" };
    const need = [".tb-inner", ".tb-main", ".tb-brand", ".tb-project", ".tb-blank", ".tb-rev", ".tb-meta"];
    const missing = need.filter((sel) => !strip.querySelector(sel));
    const hasLogo = Boolean(strip.querySelector(".tb-brand img"));
    const hasSvgBoxes = Boolean(strip.querySelector("svg text"));
    const text = strip.textContent || "";
    return {
      ok: missing.length === 0 && hasLogo && !hasSvgBoxes && /EASTERN DATACOMM/i.test(text) && /REVISION/i.test(text),
      detail: missing.length
        ? `missing ${missing.join(", ")}`
        : `logo=${hasLogo} svgText=${hasSvgBoxes} edc=${/EASTERN DATACOMM/i.test(text)}`,
      htmlSnippet: strip.querySelector(".tb-inner")?.outerHTML?.slice(0, 400) ?? "",
    };
  });
  record({
    viewport: viewport.name,
    check: "title strip HTML (tb-inner / tb-main / tb-brand)",
    ok: titleStructure.ok,
    detail: titleStructure.detail,
  });
  await shot(page, `kal489-title-strip-${viewport.name}`);
  writeFileSync(
    path.join(ARTIFACT_DIR, `kal489-title-snippet-${viewport.name}.html`),
    titleStructure.htmlSnippet || "",
  );

  // Zoom out a bit so the paper is usable
  const desk = page.locator(".desk, [data-desk]").first();
  const box = await page.locator("[data-viewport]").boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -400);
    await page.waitForTimeout(200);
  }

  // Select Line so draw handlers would eat dblclick without the capture-phase fix
  await page.locator('[data-toggle-chrome="draw"]').first().click({ force: true });
  await page.waitForTimeout(150);
  await page.locator('body [data-desk-tool="line"], [data-desk-tool="line"]').first().click({ force: true });
  try {
    await page.waitForFunction(() => document.querySelector("[data-desk]")?.getAttribute("data-tool") === "line", null, {
      timeout: 3000,
    });
  } catch {
    /* recorded below */
  }

  const tool = await page.evaluate(() => document.querySelector("[data-desk]")?.getAttribute("data-tool") || "unknown");
  record({
    viewport: viewport.name,
    check: "select Line tool before dblclick",
    ok: tool === "line",
    detail: `tool=${tool}`,
  });

  // Double-click viewport center
  const vp = await page.locator("[data-viewport]").boundingBox();
  if (!vp) {
    record({ viewport: viewport.name, check: "dblclick viewport", ok: false, detail: "no viewport box" });
    return;
  }
  await page.mouse.dblclick(vp.x + vp.width * 0.4, vp.y + vp.height * 0.4);
  await page.waitForTimeout(350);

  const focusAfterDbl = await page.evaluate(() => {
    const deskEl = document.querySelector(".desk[data-focus], [data-desk][data-focus]");
    const focus = deskEl?.getAttribute("data-focus") ?? null;
    const live = Boolean(document.querySelector(".viewport-hit.is-live, [data-viewport].is-live"));
    return { focus, live };
  });
  const entered = focusAfterDbl.focus === "viewport" && focusAfterDbl.live;
  record({
    viewport: viewport.name,
    check: `dblclick viewport with tool=${tool}`,
    ok: entered,
    detail: JSON.stringify(focusAfterDbl),
  });
  await shot(page, `kal489-viewport-focus-${viewport.name}`);

  // Steal focus like a phone HUD tap, then Esc must still return to sheet
  const more = page.locator('[data-toggle-chrome="more"] >> visible=true');
  if ((await more.count()) > 0) {
    await more.first().click({ force: true });
    await page.waitForTimeout(120);
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const focusAfterEsc = await page.evaluate(() => {
    const deskEl = document.querySelector(".desk[data-focus], [data-desk][data-focus]");
    const focus = deskEl?.getAttribute("data-focus") ?? null;
    const live = Boolean(document.querySelector(".viewport-hit.is-live, [data-viewport].is-live"));
    return { focus, live };
  });
  const left = focusAfterEsc.focus === "sheet" && !focusAfterEsc.live;
  record({
    viewport: viewport.name,
    check: "Esc returns to sheet (after HUD stole focus)",
    ok: left,
    detail: JSON.stringify(focusAfterEsc),
  });

  // Re-enter viewport for draw/scroll tests
  await page.mouse.dblclick(vp.x + vp.width * 0.4, vp.y + vp.height * 0.4);
  await page.waitForTimeout(250);

  // Underlay identity before paints
  const before = await page.evaluate(() => {
    const el = document.querySelector("[data-underlay]");
    return el
      ? { key: el.getAttribute("data-underlay-key"), id: el.getAttribute("data-prove-id") || null, tag: el.tagName }
      : null;
  });
  // Stamp the node so we can detect remount even if key is recopied
  await page.evaluate(() => {
    const el = document.querySelector("[data-underlay]");
    if (el) el.setAttribute("data-prove-id", `prove-${Date.now()}`);
  });
  const stamped = await page.evaluate(() => {
    const el = document.querySelector("[data-underlay]");
    return el ? { key: el.getAttribute("data-underlay-key"), id: el.getAttribute("data-prove-id") } : null;
  });

  // Click
  await page.mouse.click(vp.x + vp.width * 0.45, vp.y + vp.height * 0.45);
  await page.waitForTimeout(120);
  // Drag
  await page.mouse.move(vp.x + vp.width * 0.35, vp.y + vp.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(vp.x + vp.width * 0.55, vp.y + vp.height * 0.55, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  // Scroll (wheel over viewport)
  await page.mouse.move(vp.x + vp.width * 0.5, vp.y + vp.height * 0.5);
  await page.mouse.wheel(0, 180);
  await page.waitForTimeout(150);
  await page.mouse.wheel(0, -120);
  await page.waitForTimeout(150);

  // Draw a line if tool available
  const drawTool = page.locator('[data-tool="line"] >> visible=true');
  if ((await drawTool.count()) > 0) {
    await drawTool.first().click({ force: true });
    await page.waitForTimeout(80);
  }
  await page.mouse.move(vp.x + vp.width * 0.3, vp.y + vp.height * 0.35);
  await page.mouse.down();
  await page.mouse.move(vp.x + vp.width * 0.6, vp.y + vp.height * 0.5, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(300);

  const after = await page.evaluate(() => {
    const el = document.querySelector("[data-underlay]");
    return el
      ? {
          key: el.getAttribute("data-underlay-key"),
          id: el.getAttribute("data-prove-id"),
          tag: el.tagName,
          remountCountHint: el.getAttribute("data-prove-id"),
        }
      : null;
  });

  const sameKey = Boolean(stamped?.key) && stamped.key === after?.key;
  const sameNode = Boolean(stamped?.id) && stamped.id === after?.id;
  record({
    viewport: viewport.name,
    check: "underlay key stable across click/drag/scroll/draw",
    ok: sameKey,
    detail: `before=${before?.key} stamped=${stamped?.key} after=${after?.key}`,
  });
  record({
    viewport: viewport.name,
    check: "underlay DOM node not remounted (data-prove-id)",
    ok: sameNode,
    detail: `stampedId=${stamped?.id} afterId=${after?.id}`,
  });

  await shot(page, `kal489-after-draw-${viewport.name}`);

  // Title strip close-up: scroll sheet so strip is visible if possible
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  await shot(page, `kal489-sheet-${viewport.name}`);

  void desk;
}

async function main() {
  const browser = await chromium.launch({
    headless: !HEADED,
    args: HEADED ? ["--window-size=1440,900"] : undefined,
  });
  try {
    for (const viewport of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      page.on("pageerror", (error) => {
        record({ viewport: viewport.name, check: "pageerror", ok: false, detail: error.message });
      });
      try {
        await proveViewport(page, viewport);
      } catch (error) {
        record({
          viewport: viewport.name,
          check: "prove threw",
          ok: false,
          detail: error instanceof Error ? error.message : String(error),
        });
        await shot(page, `kal489-thrown-${viewport.name}`).catch(() => {});
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }

  const out = path.join(ARTIFACT_DIR, "kal489-prove-log.json");
  writeFileSync(out, JSON.stringify({ failed, results }, null, 2));
  console.log(`\nWrote ${out}`);
  if (failed) {
    process.exitCode = 1;
  }
}

main();
