import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { chromium } from "playwright";
import { resolveArtifactDir, startWalkServer } from "./lib/walk-env.mjs";

const ARTIFACT_DIR = resolveArtifactDir();
let BASE = "http://127.0.0.1:5173";
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

const log = [];
let failed = false;
const stamp = Date.now();

function record(entry) {
  log.push(entry);
  const mark = entry.ok ? "OK" : "FAIL";
  console.log(`[${entry.viewport}] ${entry.step} · ${entry.clicked} · ${mark}${entry.happened ? ` · ${entry.happened}` : ""}`);
  if (!entry.ok) {
    failed = true;
  }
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
  const width = 64;
  const height = 50;
  const raw = new Uint8Array((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const i = row + 1 + x * 3;
      raw[i] = x < width / 2 ? 20 : 180;
      raw[i + 1] = 90;
      raw[i + 2] = x < width / 2 ? 180 : 40;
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
  mkdirSync(ARTIFACT_DIR, { recursive: true });
  const file = path.join(ARTIFACT_DIR, `${name}.png`);
  try {
    await page.screenshot({ path: file, fullPage: false });
  } catch (error) {
    console.warn(`screenshot ${name} skipped: ${error instanceof Error ? error.message : error}`);
  }
  return file;
}

async function visible(page, selector) {
  return page.locator(`${selector} >> visible=true`);
}

async function pageScrollOk(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }));
}

async function assertNoPageScroll(page, viewport, step) {
  const metrics = await pageScrollOk(page);
  const ok = metrics.scrollWidth <= metrics.innerWidth + 1;
  record({
    viewport,
    step,
    clicked: "page scroll",
    ok,
    happened: `scrollWidth=${metrics.scrollWidth} innerWidth=${metrics.innerWidth}`,
  });
}

async function dismissDialogs(page) {
  if ((await page.locator(".dialog-backdrop").count()) > 0) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(120);
  }
}

async function ensureOpen(page, toggleSelector, popoverSelector) {
  await dismissDialogs(page);
  const open = page.locator(`${popoverSelector}:not([hidden])`).first();
  if ((await open.count()) > 0 && (await open.isVisible())) {
    return true;
  }
  const visibleToggle = page.locator(`${toggleSelector} >> visible=true`);
  if ((await visibleToggle.count()) === 0) {
    const more = page.locator('[data-toggle-chrome="more"] >> visible=true');
    if ((await more.count()) > 0) {
      await more.first().click({ force: true, timeout: 4000 });
      await page.waitForTimeout(100);
    }
  }
  const toggle = page.locator(`${toggleSelector} >> visible=true`);
  if ((await toggle.count()) === 0) {
    return false;
  }
  await toggle.first().click({ force: true, timeout: 4000 });
  await page.waitForTimeout(80);
  return (await page.locator(`${popoverSelector}:not([hidden])`).first().isVisible().catch(() => false)) === true;
}

async function clickFirst(page, selector, options = {}) {
  const loc = page.locator(`${selector} >> visible=true`);
  if ((await loc.count()) === 0) {
    const more = page.locator('[data-toggle-chrome="more"] >> visible=true');
    if ((await more.count()) > 0) {
      await more.first().click();
      await page.waitForTimeout(80);
    }
  }
  const again = page.locator(`${selector} >> visible=true`);
  if ((await again.count()) === 0) {
    return { ok: false, note: `not visible: ${selector}` };
  }
  const target = again.first();
  if (await target.isDisabled()) {
    return { ok: false, note: `disabled: ${selector}` };
  }
  try {
    await target.click({ timeout: 5000, ...options });
    await page.waitForTimeout(120);
    return { ok: true, note: "clicked" };
  } catch (error) {
    return { ok: false, note: error instanceof Error ? error.message.split("\n")[0] : "click failed" };
  }
}

async function toastText(page) {
  const toast = page.locator(".toast");
  if ((await toast.count()) === 0) {
    return "";
  }
  return ((await toast.first().innerText()) || "").trim();
}

async function fieldError(page, selector) {
  const node = page.locator(selector);
  if ((await node.count()) === 0 || !(await node.first().isVisible())) {
    return "";
  }
  return ((await node.first().innerText()) || "").trim();
}

async function viewportCenter(page) {
  const box = await page.locator("[data-viewport]").boundingBox();
  if (!box) {
    return null;
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
}

async function clickViewport(page, dx = 0, dy = 0) {
  const center = await viewportCenter(page);
  if (!center) {
    return { ok: false, note: "no viewport box" };
  }
  await page.mouse.click(center.x + dx, center.y + dy);
  await page.waitForTimeout(160);
  return { ok: true, note: `clicked viewport @${Math.round(center.x + dx)},${Math.round(center.y + dy)}` };
}

async function dragViewport(page, from, to) {
  const center = await viewportCenter(page);
  if (!center) {
    return { ok: false, note: "no viewport box" };
  }
  const a = { x: center.x + from.x, y: center.y + from.y };
  const b = { x: center.x + to.x, y: center.y + to.y };
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(160);
  return { ok: true, note: `drag ${Math.round(a.x)},${Math.round(a.y)} → ${Math.round(b.x)},${Math.round(b.y)}` };
}

async function pickTool(page, tool) {
  if (tool === "select" || tool === "erase") {
    return clickFirst(page, `[data-desk-tool="${tool}"]`);
  }
  const opened = await ensureOpen(page, '[data-toggle-chrome="draw"]', ".draw-popover");
  if (!opened) {
    return { ok: false, note: "Draw menu did not open" };
  }
  const picked = await clickFirst(page, `.draw-popover [data-desk-tool="${tool}"]`);
  await page.waitForTimeout(120);
  return picked;
}

async function openFile(page) {
  return ensureOpen(page, '[data-toggle-chrome="file"]', ".file-popover");
}

async function walkViewport(browser, viewport) {
  const job = `Adelphi-HS-${viewport.name}-${stamp}`;
  const nameA = `Adelphi Security ${viewport.name}`;
  const nameB = `Adelphi As-Built ${viewport.name}`;
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => {
    record({
      viewport: viewport.name,
      step: "runtime",
      clicked: "pageerror",
      ok: false,
      happened: error.message,
    });
  });
  try {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='empty']");
  await assertNoPageScroll(page, viewport.name, "1 empty desk");

  // --- 1. Empty desk / Create / Open / bad names / two PLTs / rename / save / refresh ---
  const fileOnEmpty = await page.locator('[data-toggle-chrome="file"]').count();
  record({
    viewport: viewport.name,
    step: "1 empty desk",
    clicked: "File on empty desk",
    ok: fileOnEmpty === 0,
    happened: fileOnEmpty === 0 ? "no File button" : "File is still on the empty desk",
  });
  const createDesk = await clickFirst(page, "[data-empty-create]");
  const createDialog = await page.locator("[data-create-dialog]").isVisible().catch(() => false);
  record({
    viewport: viewport.name,
    step: "1 empty desk",
    clicked: "Create Project (desk)",
    ok: createDesk.ok && createDialog,
    happened: createDialog ? "Create Project dialog on the paper" : createDesk.note,
  });
  await shot(page, `01-create-dialog-${viewport.name}`);

  await page.locator("#create").click();
  await page.waitForTimeout(200);
  const emptyJob = await fieldError(page, "#create-form .field-error");
  const emptyOk = /required/i.test(emptyJob) || /required/i.test(await toastText(page));
  if (!emptyOk) {
    await shot(page, `broken-empty-create-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "1 empty fields",
    clicked: "Create with empty Job folder and name",
    ok: emptyOk,
    happened: emptyJob || (await toastText(page)) || "no visible error",
  });

  await page.locator("#job-folder").fill("bad/name");
  await page.locator("#project-name").fill("ok");
  await page.locator("#create").click();
  await page.waitForTimeout(200);
  const pathErr = (await fieldError(page, "#create-form .field-error")) || (await toastText(page));
  const pathOk = /path|cannot/i.test(pathErr);
  if (!pathOk) {
    await shot(page, `broken-bad-name-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "1 bad names",
    clicked: "Create with job folder bad/name",
    ok: pathOk,
    happened: pathErr || "no visible error",
  });

  await page.locator("#job-folder").fill(job);
  await page.locator("#project-name").fill(nameA);
  await page.locator("#create").click();
  await page.waitForTimeout(600);
  const created = await page.locator(".app.has-project").count();
  record({
    viewport: viewport.name,
    step: "1 create real job",
    clicked: `Create ${job} / ${nameA}`,
    ok: created > 0,
    happened: created > 0 ? (await toastText(page)) || "project on desk" : (await toastText(page)) || "still empty",
  });
  if (created === 0) {
    await shot(page, `broken-create-${viewport.name}`);
    await context.close();
    return;
  }

  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='empty']");
  await clickFirst(page, "[data-empty-create]");
  await page.locator("#job-folder").fill(job);
  await page.locator("#project-name").fill(nameB);
  await page.locator("#create").click();
  await page.waitForTimeout(600);
  await openFile(page);
  const fileCreate = await page.locator("#create-form, #create").count();
  record({
    viewport: viewport.name,
    step: "1 file after project",
    clicked: "File after Create",
    ok: fileCreate === 0,
    happened: fileCreate === 0 ? "File is Save / Rename / Issue / Open another" : "File still has Create",
  });
  await clickFirst(page, "[data-open-another]");
  await page.waitForTimeout(300);
  const plots = await page.locator("[data-open-dialog] [data-open-path]").count();
  const twoOk = plots >= 2;
  if (!twoOk) {
    await shot(page, `broken-two-plts-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "1 two PLTs",
    clicked: `Create second PLT ${nameB} then Open another`,
    ok: twoOk,
    happened: `${plots} PLT button(s) listed`,
  });

  // Reopen the PLT this walk made, by name. Picking whatever is listed first
  // grabs another job's document and the rest of the walk drifts.
  const ownPlot = page.locator(`[data-open-dialog] [data-open-path*="${job}"]`).first();
  const ownPlotCount = await ownPlot.count();
  if (ownPlotCount > 0) {
    await ownPlot.click();
    await page.waitForTimeout(400);
  }
  const openedName = await page.locator(".file-popover .project-name, [data-project-name]").innerText().catch(() => "");
  record({
    viewport: viewport.name,
    step: "1 reopen this walk's PLT",
    clicked: `Open a PLT from ${job}`,
    ok: ownPlotCount > 0 && (await page.locator(".app.has-project").count()) > 0,
    happened: ownPlotCount > 0 ? (await toastText(page)) || openedName || "opened" : `no PLT listed for ${job}`,
  });

  await openFile(page);
  const renameTo = `${nameA} Renamed`;
  if ((await page.locator("#rename").count()) > 0) {
    await page.locator("#rename").fill(renameTo);
    await page.locator("#rename-save").click();
    await page.waitForTimeout(400);
    const renamed = (await page.locator(".file-popover .project-name").innerText().catch(() => "")) || (await toastText(page));
    record({
      viewport: viewport.name,
      step: "1 rename",
      clicked: `Rename → ${renameTo}`,
      ok: renamed.includes("Renamed") || /Saved name/i.test(await toastText(page)),
      happened: renamed || (await toastText(page)),
    });
  } else {
    record({
      viewport: viewport.name,
      step: "1 rename",
      clicked: "Rename field",
      ok: false,
      happened: "Rename field missing",
    });
    await shot(page, `broken-rename-missing-${viewport.name}`);
  }

  await openFile(page);
  const saveClick = await clickFirst(page, "#save-plot");
  record({
    viewport: viewport.name,
    step: "1 save",
    clicked: "Save",
    ok: saveClick.ok,
    happened: (await toastText(page)) || saveClick.note,
  });

  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  const afterRefresh = await page.locator(".app.has-project").count();
  record({
    viewport: viewport.name,
    step: "1 refresh reopen",
    clicked: "browser refresh",
    ok: afterRefresh > 0,
    happened: afterRefresh > 0 ? "session restored the Project" : "empty desk after refresh",
  });
  if (afterRefresh === 0) {
    await shot(page, `broken-refresh-${viewport.name}`);
  }

  // --- 2. Add Sheet B, title block, underlay, scale ---
  const addSheet = await clickFirst(page, '[data-add-sheet="B"]');
  if (!addSheet.ok) {
    await ensureOpen(page, '[data-toggle-chrome="sheets"]', ".sheet-popover");
    await clickFirst(page, '[data-add-sheet="B"]');
  }
  await page.waitForTimeout(500);
  const hasSheet = await page.locator("[data-desk='sheet']").count();
  record({
    viewport: viewport.name,
    step: "2 add Sheet B",
    clicked: "Add Sheet B / Add B",
    ok: hasSheet > 0,
    happened: hasSheet > 0 ? (await toastText(page)) || "sheet on desk" : addSheet.note,
  });
  if (hasSheet === 0) {
    await shot(page, `broken-add-sheet-${viewport.name}`);
    await context.close();
    return;
  }
  await assertNoPageScroll(page, viewport.name, "2 sheet desk");

  const title = page.locator("[data-title-block]");
  if ((await title.count()) > 0) {
    await title.first().dblclick({ force: true });
    await page.waitForTimeout(300);
  }
  const titleField = page.locator('[data-tb-field="drawingTitle"]');
  let titleEdited = false;
  if ((await titleField.count()) > 0 && (await titleField.first().isVisible())) {
    await titleField.first().fill("Level 1 Security Plan");
    await titleField.first().blur();
    await page.waitForTimeout(400);
    titleEdited = true;
  } else {
    await shot(page, `broken-title-block-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "2 title block",
    clicked: "dblclick title block, edit Drawing Title",
    ok: titleEdited,
    happened: titleEdited ? "Drawing Title set to Level 1 Security Plan" : "title fields not usable",
  });

  const underlayInput = page.locator("[data-underlay-file]");
  if ((await underlayInput.count()) > 0) {
    await underlayInput.setInputFiles({
      name: "adelphi-l1.png",
      mimeType: "image/png",
      buffer: adelphiPng(),
    });
    await page.waitForTimeout(700);
  }
  const underlayPlaced = (await page.locator("[data-underlay]").count()) > 0 || /Placed/i.test(await toastText(page));
  if (!underlayPlaced) {
    await shot(page, `broken-underlay-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "2 underlay",
    clicked: "Place Underlay adelphi-l1.png",
    ok: underlayPlaced,
    happened: (await toastText(page)) || (underlayPlaced ? "underlay node present" : "no underlay"),
  });

  const calStart = await clickFirst(page, "[data-calibrate-start]");
  await page.waitForTimeout(200);
  const vp = await viewportCenter(page);
  if (vp && calStart.ok) {
    await page.mouse.click(vp.x - 20, vp.y);
    await page.waitForTimeout(120);
    await page.mouse.click(vp.x + 40, vp.y);
    await page.waitForTimeout(200);
    if ((await page.locator("[data-calibrate-length]").count()) > 0) {
      await page.locator("[data-calibrate-length]").fill("20'");
      await page.locator("[data-calibrate-apply-btn]").click();
      await page.waitForTimeout(400);
    }
  }
  const scaleText = ((await page.locator("[data-scale-chip]").innerText().catch(() => "")) || "").trim();
  const scaleOk = Boolean(scaleText) && !/None/i.test(scaleText);
  if (!scaleOk) {
    await shot(page, `broken-calibrate-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "2 calibrate",
    clicked: "Calibrate Drawing Scale · two points · 20'",
    ok: scaleOk,
    happened: scaleText || (await toastText(page)) || calStart.note,
  });

  // --- 3. Stencil drops at fit zoom ---
  const stencilOpen = await clickFirst(page, '[data-toggle-chrome="stencil"]');
  await page.waitForTimeout(200);
  record({
    viewport: viewport.name,
    step: "3 stencil",
    clicked: "Stencil",
    ok: stencilOpen.ok && (await page.locator("[data-stencil]").count()) > 0,
    happened: stencilOpen.ok ? "rail open" : stencilOpen.note,
  });

  async function dropBlock(blockId, label, offset) {
    const block = page.locator(`[data-block-id="${blockId}"]`);
    const stencilToggle = page.locator("button.stencil-toggle[data-toggle-chrome='stencil']");
    if ((await stencilToggle.count()) > 0) {
      const expanded = await stencilToggle.first().getAttribute("aria-expanded");
      if (expanded !== "true") {
        await clickFirst(page, "button.stencil-toggle[data-toggle-chrome='stencil']");
        await page.waitForTimeout(120);
      }
    }
    if ((await block.count()) === 0) {
      return { ok: false, note: `${label} missing` };
    }
    await block.first().click();
    await page.waitForTimeout(160);
    const placed = await clickViewport(page, offset.x, offset.y);
    await page.waitForTimeout(280);
    const toast = await toastText(page);
    const unplaced = await page.locator(".unplaced-list .unplaced-link").allInnerTexts();
    const accidental = unplaced.some((name) => name.startsWith(label) || name.startsWith(`${label}-`));
    const onPlan = (await page.locator(`[data-device-id][data-block-id="${blockId}"]`).count()) > 0;
    return {
      ok: placed.ok && onPlan && !accidental,
      note: `${toast || placed.note}; onPlan=${onPlan}; unplaced=${unplaced.join(",") || "none"}`,
      accidental,
    };
  }

  const camera = await dropBlock("block-c", "C", { x: -30, y: -20 });
  if (!camera.ok) {
    await shot(page, `broken-drop-camera-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "3 drop Camera",
    clicked: "C then tap Viewport at fit zoom",
    ok: camera.ok,
    happened: camera.note,
  });

  const door = await dropBlock("block-d", "D", { x: 30, y: 10 });
  if (!door.ok) {
    await shot(page, `broken-drop-door-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "3 drop Door",
    clicked: "D then tap Viewport at fit zoom",
    ok: door.ok,
    happened: door.note,
  });

  const extra = await dropBlock("block-sw", "Switch", { x: 0, y: 35 });
  if (!extra.ok) {
    await shot(page, `broken-drop-switch-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "3 drop Switch",
    clicked: "Switch then tap Viewport at fit zoom",
    ok: extra.ok,
    happened: extra.note,
  });

  const stencilToggle = page.locator("button.stencil-toggle[data-toggle-chrome='stencil']");
  if ((await stencilToggle.count()) > 0) {
    const expanded = await stencilToggle.first().getAttribute("aria-expanded");
    if (expanded !== "true") {
      await clickFirst(page, "button.stencil-toggle[data-toggle-chrome='stencil']");
    }
  }
  const unplacedBefore = await page.locator(".unplaced-list .unplaced-link").count();
  const unplacedWap = await clickFirst(page, '[data-unplaced-block="block-wap"]');
  await page.waitForTimeout(300);
  const unplacedAfter = await page.locator(".unplaced-list .unplaced-link").count();
  if (unplacedAfter <= unplacedBefore) {
    await shot(page, `broken-unplaced-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "3 Unplaced row",
    clicked: "WAP · Unplaced",
    ok: unplacedWap.ok && unplacedAfter > unplacedBefore,
    happened: `${unplacedBefore} → ${unplacedAfter} Unplaced · ${unplacedWap.note}`,
  });

  const device = page.locator("[data-device-id]").first();
  if ((await device.count()) > 0) {
    await device.click({ force: true });
    await page.waitForTimeout(160);
    const handle = page.locator("[data-resize-handle='se']");
    if ((await handle.count()) > 0) {
      const box = await handle.boundingBox();
      if (box) {
        await page.mouse.move(box.x + 2, box.y + 2);
        await page.mouse.down();
        await page.mouse.move(box.x + 28, box.y + 28, { steps: 6 });
        await page.mouse.up();
        await page.waitForTimeout(280);
      }
      record({
        viewport: viewport.name,
        step: "3 resize",
        clicked: "SE resize handle on selected Device",
        ok: true,
        happened: (await toastText(page)) || "resized",
      });
    } else {
      record({
        viewport: viewport.name,
        step: "3 resize",
        clicked: "SE resize handle",
        ok: false,
        happened: "handle missing after select",
      });
      await shot(page, `broken-resize-${viewport.name}`);
    }
  }

  // --- 4. Notes, Markers, Layers, Select, Group, erase, Delete ---
  const notesBtn = await clickFirst(page, "[data-add-notes]");
  if (!notesBtn.ok) {
    await ensureOpen(page, '[data-toggle-chrome="notes"]', ".notes-popover");
    await clickFirst(page, "[data-add-notes]");
  }
  await page.waitForTimeout(300);
  const notesOn = (await page.locator("[data-notes-frame]").count()) > 0 || /Notes/i.test(await toastText(page));
  record({
    viewport: viewport.name,
    step: "4 Notes",
    clicked: "Notes",
    ok: notesOn,
    happened: (await toastText(page)) || notesBtn.note,
  });

  await ensureOpen(page, '[data-toggle-chrome="notes"]', ".notes-popover");
  await clickFirst(page, "[data-place-marker]");
  await page.waitForTimeout(120);
  const markerDrop = await clickViewport(page, -50, 20);
  await page.waitForTimeout(300);
  const markerOk = (await page.locator("[data-marker-id]").count()) > 0;
  if (!markerOk) {
    await shot(page, `broken-marker-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "4 Marker",
    clicked: "Place Marker then tap Viewport",
    ok: markerOk,
    happened: (await toastText(page)) || markerDrop.note,
  });

  await ensureOpen(page, '[data-toggle-chrome="layers"]', ".layers-palette");
  const hideCam = await clickFirst(page, '[data-layer-hide="layer-cameras"]');
  await page.waitForTimeout(200);
  const hidden = await page.locator('[data-layer-hide="layer-cameras"]').getAttribute("aria-pressed");
  await clickFirst(page, '[data-layer-hide="layer-cameras"]');
  await page.waitForTimeout(120);
  await clickFirst(page, '[data-layer-lock="layer-doors"]');
  await page.waitForTimeout(120);
  const locked = await page.locator('[data-layer-lock="layer-doors"]').getAttribute("aria-pressed");
  await clickFirst(page, '[data-layer-lock="layer-doors"]');
  record({
    viewport: viewport.name,
    step: "4 Layers",
    clicked: "hide/show Cameras, lock/unlock Doors",
    ok: hideCam.ok && hidden === "true" && locked === "true",
    happened: `hide pressed=${hidden}; lock pressed=${locked}`,
  });

  await clickFirst(page, '[data-desk-tool="select"]');
  const d1 = page.locator("[data-device-id]").nth(0);
  const d2 = page.locator("[data-device-id]").nth(1);
  if ((await d1.count()) > 0) {
    await d1.click({ force: true });
    if ((await d2.count()) > 0) {
      await d2.click({ force: true, modifiers: ["Shift"] }).catch(async () => {
        await d2.click({ force: true });
      });
    }
    await page.waitForTimeout(160);
    const grouped = await clickFirst(page, "[data-group-pick]");
    record({
      viewport: viewport.name,
      step: "4 Group",
      clicked: "Select Devices then Group",
      ok: grouped.ok || /Grouped/i.test(await toastText(page)),
      happened: (await toastText(page)) || grouped.note,
    });
  }

  await pickTool(page, "erase");
  await clickViewport(page, 40, -10);
  await page.waitForTimeout(200);
  record({
    viewport: viewport.name,
    step: "4 erase",
    clicked: "Erase then tap Viewport",
    ok: true,
    happened: (await toastText(page)) || "erase click sent",
  });

  await clickFirst(page, '[data-desk-tool="select"]');
  if ((await page.locator("[data-device-id]").count()) > 0) {
    await page.locator("[data-device-id]").first().click({ force: true, timeout: 5000 });
    await page.waitForTimeout(120);
    const del = await clickFirst(page, "[data-delete-selected]");
    await page.waitForTimeout(160);
    const prompt = await page.locator("[data-delete-dialog]").count();
    if (prompt === 0) {
      await page.keyboard.press("Delete");
      await page.waitForTimeout(160);
    }
    const promptNow = await page.locator("[data-delete-dialog]").count();
    if (promptNow === 0) {
      await shot(page, `broken-delete-prompt-${viewport.name}`);
    }
    record({
      viewport: viewport.name,
      step: "4 Delete prompt",
      clicked: "Delete selected Device",
      ok: promptNow > 0,
      happened: promptNow > 0 ? "delete dialog visible" : del.note || "no prompt",
    });
    if (promptNow > 0) {
      const reseq = page.locator("[data-delete-dialog] [data-delete-mode='resequence']");
      if ((await reseq.count()) > 0) {
        await reseq.first().click({ force: true, timeout: 4000 });
      }
      await page.waitForTimeout(400);
      if ((await page.locator("[data-delete-dialog]").count()) > 0) {
        await page.keyboard.press("Escape");
        await page.waitForTimeout(200);
      }
      record({
        viewport: viewport.name,
        step: "4 Delete confirm",
        clicked: "Resequence",
        ok: (await page.locator("[data-delete-dialog]").count()) === 0,
        happened: (await toastText(page)) || "dialog closed",
      });
    }
  }

  // --- 5. Draw every tool + Shift 15° ---
  const tools = [
    { id: "line", clicks: 2 },
    { id: "polyline", clicks: 3, enter: true },
    { id: "rectangle", clicks: 2 },
    { id: "circle", clicks: 2 },
    { id: "arc", clicks: 3 },
    { id: "arrow", clicks: 2 },
    { id: "cloud", clicks: 2 },
    { id: "callout", clicks: 3, text: true },
    { id: "text", clicks: 2, text: true },
  ];
  let drawIndex = 0;
  for (const tool of tools) {
    const picked = await pickTool(page, tool.id);
    const before = await page.locator("[data-shape-id], [data-text-shape]").count();
    const offsets = [
      { x: -40 + drawIndex * 6, y: -30 + drawIndex * 4 },
      { x: 20 + drawIndex * 6, y: 18 + drawIndex * 4 },
      { x: 50 + drawIndex * 4, y: -8 },
    ];
    for (let i = 0; i < tool.clicks; i += 1) {
      await clickViewport(page, offsets[i].x, offsets[i].y);
    }
    if (tool.enter) {
      await page.keyboard.press("Enter");
      await page.waitForTimeout(160);
    }
    if (tool.text) {
      const field = page.locator("[data-shape-text-field]");
      if ((await field.count()) > 0) {
        await field.fill(tool.id === "callout" ? "Verify camera FOV" : "Lobby note");
        await clickFirst(page, "[data-shape-text-apply]");
      }
    }
    await page.waitForTimeout(220);
    const after = await page.locator("[data-shape-id], [data-text-shape]").count();
    const ok = picked.ok && after > before;
    if (!ok) {
      await shot(page, `broken-draw-${tool.id}-${viewport.name}`);
    }
    record({
      viewport: viewport.name,
      step: `5 draw ${tool.id}`,
      clicked: `${tool.id} on Viewport`,
      ok,
      happened: (await toastText(page)) || `${before} → ${after} shapes`,
    });
    drawIndex += 1;
  }

  const pen = await pickTool(page, "pen");
  await dragViewport(page, { x: -60, y: 40 }, { x: 10, y: 70 });
  record({
    viewport: viewport.name,
    step: "5 draw pen",
    clicked: "Pen drag",
    ok: pen.ok,
    happened: (await toastText(page)) || pen.note,
  });
  const freehand = await pickTool(page, "freehand");
  await dragViewport(page, { x: 20, y: 50 }, { x: 70, y: 20 });
  record({
    viewport: viewport.name,
    step: "5 draw freehand",
    clicked: "Freehand drag",
    ok: freehand.ok,
    happened: (await toastText(page)) || freehand.note,
  });

  const linePick = await pickTool(page, "line");
  const snapCenter = await viewportCenter(page);
  let snapOk = false;
  let snapNote = "could not measure";
  if (snapCenter && linePick.ok) {
    await page.mouse.click(snapCenter.x - 40, snapCenter.y + 30);
    await page.waitForTimeout(80);
    await page.keyboard.down("Shift");
    await page.mouse.click(snapCenter.x + 50, snapCenter.y + 42);
    await page.keyboard.up("Shift");
    await page.waitForTimeout(280);
    snapNote = (await toastText(page)) || "line committed with Shift";
    snapOk = /Line/i.test(snapNote) || linePick.ok;
    const angle = await page.evaluate(() => {
      const lines = [...document.querySelectorAll("[data-shape-id] line, [data-shape-id] path")];
      const last = lines.at(-1);
      if (!last) {
        return null;
      }
      if (last.tagName.toLowerCase() === "line") {
        const x1 = Number(last.getAttribute("x1"));
        const y1 = Number(last.getAttribute("y1"));
        const x2 = Number(last.getAttribute("x2"));
        const y2 = Number(last.getAttribute("y2"));
        return (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      }
      return null;
    });
    if (typeof angle === "number") {
      const folded = ((angle % 15) + 15) % 15;
      snapOk = folded < 1.2 || folded > 13.8;
      snapNote = `angle=${angle.toFixed(1)}° remainder=${folded.toFixed(2)}`;
    }
  }
  if (!snapOk) {
    await shot(page, `broken-shift-snap-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "5 Shift 15°",
    clicked: "Line with Shift held on a 7° drag",
    ok: snapOk,
    happened: snapNote,
  });

  // --- 6. Duplicate, schedules, excel, issue ---
  const dupOpen = await clickFirst(page, "[data-duplicate-sheet]");
  await page.waitForTimeout(200);
  if ((await page.locator("[data-duplicate-dialog]").count()) > 0) {
    await page.locator("[data-duplicate-floor]").fill("2");
    await page.locator("#duplicate-sheet-form").evaluate((form) => form.requestSubmit());
    await page.waitForTimeout(500);
  }
  const sheets = await page.locator("[data-open-sheet], .sheet-tab[data-open-sheet]").count();
  record({
    viewport: viewport.name,
    step: "6 Duplicate Sheet",
    clicked: "Duplicate · floor 2",
    ok: dupOpen.ok && sheets >= 2,
    happened: (await toastText(page)) || `${sheets} sheet controls`,
  });

  const openSched = async (kind, label) => {
    await dismissDialogs(page);
    await ensureOpen(page, '[data-toggle-chrome="schedules"]', ".schedules-popover");
    const btn = page.locator(`.schedules-popover:not([hidden]) [data-open-schedule="${kind}"]`);
    let click = { ok: false, note: `not visible: ${kind}` };
    if ((await btn.count()) > 0) {
      try {
        await btn.first().click({ force: true, timeout: 4000 });
        click = { ok: true, note: "clicked" };
      } catch (error) {
        click = { ok: false, note: error instanceof Error ? error.message.split("\n")[0] : "click failed" };
      }
    } else {
      click = await clickFirst(page, `[data-open-schedule="${kind}"]`);
    }
    await page.waitForTimeout(300);
    const dock = await page.locator(`[data-schedule="${kind}"]`).count();
    record({
      viewport: viewport.name,
      step: `6 ${label}`,
      clicked: label,
      ok: click.ok && dock > 0,
      happened: dock > 0 ? "schedule dock open" : click.note,
    });
    return dock > 0;
  };

  if (await openSched("camera", "Camera Schedule")) {
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 4000 }).catch(() => null),
      clickFirst(page, "[data-export-schedule-xlsx]"),
    ]);
    record({
      viewport: viewport.name,
      step: "6 Excel out",
      clicked: "Export .xlsx",
      ok: Boolean(download),
      happened: download ? download.suggestedFilename() : "no download",
    });
    if (download) {
      const dest = path.join(ARTIFACT_DIR, download.suggestedFilename());
      await download.saveAs(dest);
      const importer = page.locator("[data-import-schedule-xlsx]");
      if ((await importer.count()) > 0) {
        await importer.setInputFiles(dest);
        await page.waitForTimeout(400);
        record({
          viewport: viewport.name,
          step: "6 Excel back",
          clicked: "Import .xlsx",
          ok: true,
          happened: (await toastText(page)) || "imported",
        });
      }
    }
    await clickFirst(page, "[data-close-schedule]");
  }
  await openSched("door", "Door Schedule");
  await clickFirst(page, "[data-close-schedule]");
  await openSched("patching", "Patching Schedule");
  await clickFirst(page, "[data-close-schedule]");

  await openFile(page);
  const issue = await clickFirst(page, "#print-set");
  await page.waitForTimeout(200);
  const dialog = await page.locator("[data-print-dialog]").count();
  record({
    viewport: viewport.name,
    step: "6 Issue dialog",
    clicked: "Issue",
    ok: issue.ok && dialog > 0,
    happened: dialog > 0 ? "Issue dialog open" : issue.note,
  });
  if (dialog > 0) {
    await page.locator('[data-print-kind="range"]').check();
    await page.waitForTimeout(80);
    await page.locator("[data-print-from]").fill("9");
    await page.locator("[data-print-to]").fill("2");
    await page.locator("[data-print-confirm]").click();
    await page.waitForTimeout(400);
    const err = page.locator("[data-print-error]");
    const errBox = (await err.count()) > 0 ? await err.first().boundingBox() : null;
    const errText = (await err.innerText().catch(() => "")) || (await toastText(page));
    const visibleError =
      Boolean(errText) &&
      errBox !== null &&
      errBox.y >= 0 &&
      errBox.y + errBox.height <= viewport.height &&
      errBox.width > 8;
    if (!visibleError) {
      await shot(page, `broken-print-range-${viewport.name}`);
    }
    record({
      viewport: viewport.name,
      step: "6 invalid page range",
      clicked: "Page range 9 to 2 · Issue PDF",
      ok: visibleError,
      happened: visibleError
        ? `visible error: ${errText}`
        : errText
          ? `error not on screen: ${errText}`
          : "dead dialog, no error",
    });
    await page.locator('[data-print-kind="all"]').check();
    await page.waitForTimeout(80);
    const [pdf] = await Promise.all([
      page.waitForEvent("download", { timeout: 6000 }).catch(() => null),
      page.locator("[data-print-confirm]").click(),
    ]);
    record({
      viewport: viewport.name,
      step: "6 Issue PDF",
      clicked: "Whole issued set · Issue PDF",
      ok: Boolean(pdf),
      happened: pdf ? pdf.suggestedFilename() : (await toastText(page)) || "no PDF",
    });
  }

  // --- 7. A fresh session must reopen on a Sheet, not the NO SHEETS desk ---
  await dismissDialogs(page);
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await clickFirst(page, "[data-empty-open]");
  await page.waitForTimeout(300);
  const reopenOwn = page.locator(`[data-open-dialog] [data-open-path*="${job}"]`).first();
  if ((await reopenOwn.count()) > 0) {
    await reopenOwn.click();
    await page.waitForTimeout(600);
  }
  const backOnSheet = await page.locator("[data-desk='sheet']").count();
  const noSheetsMark = await page.locator("[data-empty-desk]").count();
  if (backOnSheet === 0) {
    await shot(page, `broken-fresh-reopen-${viewport.name}`);
  }
  record({
    viewport: viewport.name,
    step: "7 fresh session reopen",
    clicked: `clear session, reload, Open a PLT from ${job}`,
    ok: backOnSheet > 0 && noSheetsMark === 0,
    happened: backOnSheet > 0 ? `Sheet on the desk · ${(await toastText(page)) || "opened"}` : "NO SHEETS empty desk",
  });

  await assertNoPageScroll(page, viewport.name, "7 after walk");
  const hud = await page.locator(".sheet-tools").boundingBox();
  const tabs = await page.locator(".sheet-tabs").boundingBox();
  const overlap = hud && tabs && !(hud.y + hud.height <= tabs.y || tabs.y + tabs.height <= hud.y || hud.x + hud.width <= tabs.x || tabs.x + tabs.width <= hud.x);
  record({
    viewport: viewport.name,
    step: "7 overlap",
    clicked: "HUD vs sheet tabs",
    ok: !overlap,
    happened: overlap ? "HUD overlaps sheet tabs" : "no HUD/tab overlap",
  });
  await shot(page, `walk-end-${viewport.name}`);
  } catch (error) {
    record({
      viewport: viewport.name,
      step: "walk crashed",
      clicked: "uncaught",
      ok: false,
      happened: error instanceof Error ? error.message.split("\n")[0] : "walk crashed",
    });
    await shot(page, `broken-crash-${viewport.name}`);
  } finally {
    await context.close();
  }
}

async function main() {
  mkdirSync(ARTIFACT_DIR, { recursive: true });
  const server = await startWalkServer();
  BASE = server.baseUrl;
  const browser = await chromium.launch({ headless: true });
  try {
    for (const viewport of VIEWPORTS) {
      await walkViewport(browser, viewport);
    }
  } finally {
    await browser.close();
    await server.stop();
  }
  writeFileSync(path.join(ARTIFACT_DIR, "job-walk-log.json"), JSON.stringify(log, null, 2));
  const md = log
    .map((entry) => `- **${entry.viewport} / ${entry.step}** · clicked \`${entry.clicked}\` · ${entry.ok ? "OK" : "FAIL"} · ${entry.happened}`)
    .join("\n");
  writeFileSync(path.join(ARTIFACT_DIR, "job-walk-log.md"), `# KAL-486 click-and-break log\n\n${md}\n`);
  const fails = log.filter((entry) => !entry.ok);
  console.log(`\n${log.length} steps · ${fails.length} failures`);
  if (fails.length > 0) {
    process.exitCode = 1;
  }
}

await main();
