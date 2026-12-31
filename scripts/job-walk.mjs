import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { chromium } from "playwright";
import { clickFirst, dismissDialogs, ensureOpen, onScreen, openerFor, visible } from "./lib/chrome-doors.mjs";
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

/**
 * Every tool is at one address in the tool bar now: either the face of its split
 * button or a row in that button's flyout. `clickFirst` opens the flyout, or the
 * phone's Tools drawer, on its own.
 */
async function pickTool(page, tool) {
  const picked = await clickFirst(page, `[data-desk-tool="${tool}"]`);
  await page.waitForTimeout(120);
  return picked;
}

/**
 * §2.8 — chrome may stand on graphite, never on paper. Names whatever is
 * currently covering the Sheet, with a 2px allowance for a shared border.
 */
async function coversPaper(page) {
  return page.evaluate(() => {
    const paper = document.querySelector(".paper");
    if (!paper) {
      return [];
    }
    const sheet = paper.getBoundingClientRect();
    const names = [];
    const surfaces = ".title-bar, .tool-bar, .rail, .status-strip, .phone-bottom, .phone-drawer";
    for (const node of document.querySelectorAll(surfaces)) {
      const box = node.getBoundingClientRect();
      if (box.width === 0 || box.height === 0 || getComputedStyle(node).visibility === "hidden") {
        continue;
      }
      const over =
        box.x + box.width - 2 > sheet.x &&
        box.x + 2 < sheet.x + sheet.width &&
        box.y + box.height - 2 > sheet.y &&
        box.y + 2 < sheet.y + sheet.height;
      if (over) {
        names.push(node.className.split(" ")[0] || node.tagName.toLowerCase());
      }
    }
    return names;
  });
}

/**
 * Put the open phone drawer away by tapping its own stop again, the way he would.
 * Esc would do it too, but Esc also lets go of the tool he just picked.
 */
/**
 * How many Shapes the desk shows: distinct ids, not nodes. One Shape's id can sit on more than one node
 * (with handles v2 a just-drawn, picked Rectangle counted twice before and once after), so a node count
 * rose and fell with the pick, not the drawing.
 */
function shapeCount(page) {
  return page.evaluate(() => new Set([...document.querySelectorAll("[data-shape-id], [data-text-shape]")].map((node) => node.getAttribute("data-shape-id") ?? node.getAttribute("data-text-shape"))).size);
}

async function closePhoneDrawers(page) {
  const open = await page.evaluate(() => {
    const frame = document.querySelector("[data-app-frame]");
    return frame?.classList.contains("is-phone") === true ? frame.getAttribute("data-phone-open") || "" : "";
  });
  if (open === "") {
    return;
  }
  // Properties, Notes and Schedules are tabs of the Layers drawer.
  const stop = ["props", "notes", "schedules"].includes(open) ? "layers" : open;
  await page.locator(`.phone-bottom [data-phone-stop="${stop}"]`).click({ force: true, timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(140);
}

/**
 * Rayon's Layers pane shows a row's eye and lock only while the pointer is on
 * that row, so he opens the pane from the icon rail, points at the row, then
 * presses the toggle.
 */
async function layerToggle(page, kind, layerId) {
  const row = `[data-layer-id="${layerId}"]`;
  // A phone can need two doors: the Layers stop, then the drawer's Layers tab.
  for (let pass = 0; pass < 3 && !(await onScreen(page, row)); pass += 1) {
    const opener = await openerFor(page, row);
    if (!opener) {
      break;
    }
    await page.locator("[data-walk-open]").first().click({ force: true, timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(160);
  }
  const shown = page.locator(`${row} >> visible=true`).first();
  if ((await shown.count()) === 0) {
    return { ok: false, note: `Layers row not on screen: ${layerId}` };
  }
  await shown.hover();
  await page.waitForTimeout(80);
  return clickFirst(page, `${row} [data-layer-${kind}="${layerId}"]`);
}

/**
 * Duplicate the open Sheet the way he would. On a laptop: right-click its tab
 * and pick Duplicate… on the Sheet menu. On a phone there are no tabs, so the
 * Properties tab's "Duplicate sheet" button (nothing selected) is the door.
 */
async function duplicateSheet(page) {
  await dismissDialogs(page);
  await page.keyboard.press("Escape");
  const tab = page.locator('.sheet-tab[aria-current="true"] >> visible=true');
  if ((await tab.count()) === 0) {
    // The rail's own button, behind "More about this Sheet" since the right rail redesign; clickFirst
    // opens the props drawer and More on the way (chrome-doors.mjs).
    return clickFirst(page, '[data-forward="[data-duplicate-sheet]"]');
  }
  await tab.first().click({ button: "right" });
  await page.waitForTimeout(160);
  const entry = page.locator('.sheet-menu [data-sheet-item="duplicate"] >> visible=true');
  if ((await entry.count()) === 0) {
    return { ok: false, note: "Sheet menu has no Duplicate" };
  }
  await entry.first().click();
  return { ok: true, note: "Sheet menu · Duplicate…" };
}

/** Esc steps out of Viewport or Title block mode back to the Sheet, the way he would. */
async function leaveViewport(page) {
  for (let i = 0; i < 3; i += 1) {
    const mode = await page.locator("[data-dock-slot]").getAttribute("data-edit-mode").catch(() => "sheet");
    if (!mode || mode === "sheet") {
      return;
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(160);
  }
}

/**
 * The Stencil is the left rail now: collapsed to a 44px strip on a laptop, a
 * drawer behind the Stencil stop on a phone. Both open from the same press.
 */
async function openStencil(page) {
  const shown = () => onScreen(page, "[data-stencil] [data-stencil-search]");
  if (await shown()) {
    return true;
  }
  await clickFirst(page, '.rail-left .rail-strip [data-toggle-rail="left"]');
  if (await shown()) {
    return true;
  }
  await clickFirst(page, '.phone-bottom [data-phone-stop="stencil"]');
  return shown();
}

/** The job saves each page has in flight, and when the last one started. */
const saveTraffic = new WeakMap();

function trackSaves(page) {
  const traffic = { inFlight: 0, lastStart: 0 };
  saveTraffic.set(page, traffic);
  const isSave = (request) => request.method() === "POST" && /\/api\/plots\/(save|rename)/.test(request.url());
  page.on("request", (request) => {
    if (!isSave(request)) return;
    traffic.inFlight += 1;
    traffic.lastStart = Date.now();
  });
  const done = (request) => {
    if (isSave(request)) traffic.inFlight = Math.max(0, traffic.inFlight - 1);
  };
  page.on("requestfinished", done);
  page.on("requestfailed", done);
}

/**
 * A fresh session: no job open in this tab. Every finished save writes the
 * tab's session (main.ts writeOpen), and a new Sheet's notes settle into their
 * corner and save about half a second after the desk first paints them
 * (b3a7b68). Clearing the session while that save is still on its way let it
 * write the session back, and the reload reopened the job. So wait until no
 * save has run for a while, then clear and reload.
 */
async function freshSession(page) {
  const traffic = saveTraffic.get(page);
  const stopAt = Date.now() + 20_000;
  while (traffic && Date.now() < stopAt && (traffic.inFlight > 0 || Date.now() - traffic.lastStart < 1500)) {
    await page.waitForTimeout(100);
  }
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
}

async function openFile(page) {
  const drawer = '.phone-drawer[data-phone-drawer="file"]';
  if (await onScreen(page, drawer)) {
    return true;
  }
  if (await onScreen(page, '.phone-bottom [data-phone-stop="file"]')) {
    await clickFirst(page, '.phone-bottom [data-phone-stop="file"]');
    return onScreen(page, drawer);
  }
  return ensureOpen(page, '[data-toggle-chrome="file"]', ".file-popover");
}

async function walkViewport(browser, viewport) {
  const job = `Adelphi-HS-${viewport.name}-${stamp}`;
  // The phone is a site kit (471f892, phone-bar.ts): no Calibrate, Group or
  // Excel import, a short list of draw tools, and no keyboard for Shift Z or
  // Shift. Those steps are desk only.
  const desk = viewport.name !== "phone";
  const nameA = `Adelphi Security ${viewport.name}`;
  const nameB = `Adelphi As-Built ${viewport.name}`;
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  trackSaves(page);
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
  const emptyOk = /empty|required|type the job folder/i.test(emptyJob) || /empty|required|type the job folder/i.test(await toastText(page));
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
  const pathOk = /path|can.t|cannot/i.test(pathErr);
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
  // Wait for the job to open, not a fixed 600 ms: a loaded machine took longer and failed here.
  await page.waitForSelector(".app.has-project", { timeout: 20000 }).catch(() => {});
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

  await freshSession(page);
  await page.waitForSelector("[data-desk='empty']");
  await clickFirst(page, "[data-empty-create]");
  await page.locator("#job-folder").fill(job);
  await page.locator("#project-name").fill(nameB);
  await page.locator("#create").click();
  await page.waitForSelector(".app.has-project", { timeout: 20000 }).catch(() => {});
  await openFile(page);
  const fileCreate = await page.locator("#create-form, #create").count();
  record({
    viewport: viewport.name,
    step: "1 file after project",
    clicked: "File after Create",
    ok: fileCreate === 0,
    happened: fileCreate === 0 ? "File is Save / Rename / Issue / Open another" : "File still has Create",
  });
  const openAnother = await clickFirst(page, "[data-open-another]");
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
    happened: `${plots} PLT button(s) listed · Open another: ${openAnother.note}`,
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
  const nameField = '[data-rail-window-pop="project"] [data-pp-edit="project-name"]';
  await clickFirst(page, '[data-menu-rename], [data-forward="[data-menu-rename]"]');
  if ((await page.locator(nameField).count()) > 0) {
    await page.locator(nameField).fill(renameTo);
    await page.locator(nameField).press("Enter");
    await page.waitForTimeout(400);
    const shown =
      (await page.locator(".title-project").innerText().catch(() => "")) ||
      (await page.locator(nameField).inputValue().catch(() => ""));
    const renamed = shown || (await toastText(page));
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
  await page.keyboard.press("Escape");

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
  // A new Project already opens on B01 (35b1ad3), so this adds B02. The tab
  // bar's + opens a small Add a Sheet card (Section, floor, title, each filled
  // in); the phone's File drawer adds one at once.
  const countSheets = () =>
    page.locator("[data-open-sheet]").evaluateAll((nodes) => new Set(nodes.map((n) => n.getAttribute("data-open-sheet"))).size);
  const sheetsAtStart = await countSheets();
  const addSheet = await clickFirst(page, '[data-add-sheet="B"]');
  await page.waitForTimeout(200);
  const addCard = page.locator('[data-add-sheet-card] button[type="submit"] >> visible=true');
  if ((await addCard.count()) > 0) {
    await addCard.first().click();
  }
  await page.waitForTimeout(500);
  const sheetsNow = await countSheets();
  const hasSheet = await page.locator("[data-desk='sheet']").count();
  record({
    viewport: viewport.name,
    step: "2 add Sheet B",
    clicked: "Add Sheet B / Add Sheet",
    ok: hasSheet > 0 && sheetsNow === sheetsAtStart + 1,
    happened: `${sheetsAtStart} → ${sheetsNow} Sheets · ${(await toastText(page)) || addSheet.note}`,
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

  const underlayInput = page.locator("[data-underlay-file]").first();
  if ((await page.locator("[data-underlay-file]").count()) > 0) {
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
    clicked: "Place floor plan adelphi-l1.png",
    ok: underlayPlaced,
    happened: (await toastText(page)) || (underlayPlaced ? "underlay node present" : "no underlay"),
  });

  // Setting the Drawing Scale is desk only. Since 471f892 the phone simply
  // does not offer it (phone-bar.ts DESK_ONLY), so the phone skips this step.
  const calStart = desk ? await clickFirst(page, "[data-calibrate-start]") : { ok: false, note: "desk only" };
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
  // The Drawing Scale reads on the zoom button in the bottom-right strip now
  // (471f892 dropped the status strip's own scale readout).
  const scaleText = ((await page.locator("[data-scale-word] >> visible=true").first().innerText().catch(() => "")) || "").trim();
  const scaleOk = Boolean(scaleText) && !/None|No scale/i.test(scaleText);
  if (desk && !scaleOk) {
    await shot(page, `broken-calibrate-${viewport.name}`);
  }
  if (desk) {
    record({
      viewport: viewport.name,
      step: "2 calibrate",
      clicked: "Calibrate Drawing Scale · two points · 20'",
      ok: scaleOk,
      happened: scaleText || (await toastText(page)) || calStart.note,
    });
  }

  // --- 3. Stencil drops at fit zoom ---
  const stencilOpen = await openStencil(page);
  await page.waitForTimeout(200);
  record({
    viewport: viewport.name,
    step: "3 stencil",
    clicked: "Stencil",
    ok: stencilOpen && (await onScreen(page, "[data-stencil] [data-stencil-body]")),
    happened: stencilOpen ? "rail open" : "the Stencil rail never opened",
  });

  async function dropBlock(blockId, label, offset) {
    await openStencil(page);
    const block = page.locator(`[data-block-id="${blockId}"] >> visible=true`);
    // A long group shows six tiles; the rest wait under "More cameras" (ruling 2026-10-03).
    if ((await block.count()) === 0) {
      const more = page.locator(`.cat:has(.tile[data-block-id="${blockId}"]) [data-cat-more] >> visible=true`);
      if ((await more.count()) > 0) await more.first().click();
      await page.waitForTimeout(120);
    }
    if ((await block.count()) === 0) {
      return { ok: false, note: `${label} missing` };
    }
    await block.first().click();
    await page.waitForTimeout(160);
    const placed = await clickViewport(page, offset.x, offset.y);
    await page.waitForTimeout(280);
    const toast = await toastText(page);
    const unplaced = await page.locator(".unplaced-link").allInnerTexts();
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

  await openStencil(page);
  const unplacedBefore = await page.locator(".unplaced-link").count();
  // §2.4 — an Unplaced Device comes from right-clicking the tile, not a menu bar.
  const wapTile = page.locator('[data-block-id="block-wap"] >> visible=true');
  let unplacedWap = { ok: false, note: "WAP tile missing" };
  if ((await wapTile.count()) > 0) {
    await wapTile.first().click({ button: "right" });
    await page.waitForTimeout(160);
    unplacedWap = await clickFirst(page, '[data-unplaced-block="block-wap"]');
  }
  await page.waitForTimeout(300);
  const unplacedAfter = await page.locator(".unplaced-link").count();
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

  // At fit zoom a Device is too small for resize squares and gets corner ticks
  // instead (02bf0d1), so he picks it and zooms to the selection (Shift Z)
  // before he drags a corner. Ctrl 0 fits the Sheet again. A Device is picked
  // in Viewport mode only (Isaiah, 2026-10-02): from the Sheet, a double-click
  // on it enters Viewport mode with it picked.
  await leaveViewport(page);
  const device = page.locator("[data-device-id][data-block-id]").first();
  if (desk && (await device.count()) > 0) {
    // He zooms the Sheet in over the Device first: the plan's own zoom in
    // Viewport mode stops at 320%, too little for squares on an Arch D Sheet.
    const spot = await device.boundingBox();
    if (spot) {
      await page.mouse.move(spot.x + spot.width / 2, spot.y + spot.height / 2);
      await page.keyboard.down("Control");
      for (let i = 0; i < 6; i += 1) {
        await page.mouse.wheel(0, -100);
        await page.waitForTimeout(40);
      }
      await page.keyboard.up("Control");
      await page.waitForTimeout(500);
    }
    await device.dblclick({ force: true });
    await page.waitForTimeout(700);
    await page.keyboard.press("Shift+Z");
    await page.waitForTimeout(700);
    const handle = page.locator("[data-resize-handle='se'] >> visible=true").first();
    const frame = () => page.locator("[data-resize-layer] rect").first().boundingBox().catch(() => null);
    const box = (await handle.count()) > 0 ? await handle.boundingBox() : null;
    let grew = false;
    let note = "handle missing after select and Zoom to selection";
    if (box) {
      const before = await frame();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + 30, box.y + 30, { steps: 6 });
      await page.mouse.up();
      await page.waitForTimeout(280);
      const after = await frame();
      grew = Boolean(before && after && after.width > before.width + 4);
      note = `frame ${Math.round(before?.width ?? 0)} → ${Math.round(after?.width ?? 0)} px`;
    }
    if (!grew) {
      await shot(page, `broken-resize-${viewport.name}`);
    }
    record({
      viewport: viewport.name,
      step: "3 resize",
      clicked: "select Device, Shift Z, drag the SE handle",
      ok: grew,
      happened: note,
    });
    await page.keyboard.press("Escape");
    await leaveViewport(page);
    await page.keyboard.press("Control+0");
    await page.waitForTimeout(250);
  }

  // --- 4. Notes, Markers, Layers, Select, Group, erase, Delete ---
  const notesBtn = await clickFirst(page, "[data-add-notes]");
  await page.waitForTimeout(300);
  const notesOn = (await page.locator("[data-notes-frame]").count()) > 0 || /Notes/i.test(await toastText(page));
  record({
    viewport: viewport.name,
    step: "4 Notes",
    clicked: "Notes",
    ok: notesOn,
    happened: (await toastText(page)) || notesBtn.note,
  });

  await clickFirst(page, "[data-place-marker]");
  await page.waitForTimeout(120);
  // §2.8 — a drawer may cover graphite but never the paper, so the Marker's own
  // spot on the Sheet has to be reachable with that drawer standing open.
  await closePhoneDrawers(page);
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

  // Wait for the button to answer, not a fixed time: under load a fixed 200 ms read it before the panel drew (UI audit 23).
  const pressed = async (selector, want) => {
    await page.waitForFunction(([sel, value]) => document.querySelector(sel)?.getAttribute("aria-pressed") === value, [selector, want], { timeout: 4000 }).catch(() => {});
    return page.locator(selector).first().getAttribute("aria-pressed");
  };
  const hideCam = await layerToggle(page, "hide", "layer-cameras");
  const hidden = await pressed('[data-layer-hide="layer-cameras"]', "true");
  await layerToggle(page, "hide", "layer-cameras");
  await pressed('[data-layer-hide="layer-cameras"]', "false");
  await layerToggle(page, "lock", "layer-doors");
  const locked = await pressed('[data-layer-lock="layer-doors"]', "true");
  await layerToggle(page, "lock", "layer-doors");
  await pressed('[data-layer-lock="layer-doors"]', "false");
  record({
    viewport: viewport.name,
    step: "4 Layers",
    clicked: "hide/show Cameras, lock/unlock Doors",
    ok: hideCam.ok && hidden === "true" && locked === "true",
    happened: `hide pressed=${hidden}; lock pressed=${locked}`,
  });

  // Group is desk only (phone-bar.ts DESK_ONLY). Plot no longer toasts
  // "Grouped" (Rayon stays quiet on routine edits), so the proof is the Undo
  // button naming the step.
  if (desk) {
    await clickFirst(page, '[data-desk-tool="select"]');
    const d1 = page.locator("[data-device-id][data-block-id]").nth(0);
    const d2 = page.locator("[data-device-id][data-block-id]").nth(1);
    if ((await d2.count()) > 0) {
      await d1.click({ force: true });
      await d2.click({ force: true, modifiers: ["Shift"] });
      await page.waitForTimeout(160);
      const grouped = await clickFirst(page, "[data-group-pick]");
      await page.waitForTimeout(300);
      const undoGroup = await page.locator('[data-history="undo"][data-tip="Undo Group"]').count();
      record({
        viewport: viewport.name,
        step: "4 Group",
        clicked: "Select two Devices then Group",
        ok: grouped.ok && undoGroup > 0,
        happened: undoGroup > 0 ? "Undo reads Undo Group" : grouped.note,
      });
      await page.keyboard.press("Escape");
    }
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
    // A Device is picked in Viewport mode; from the Sheet a double-click enters it with the Device picked.
    const inViewport = (await page.locator("[data-desk]").getAttribute("data-focus").catch(() => "sheet")) === "viewport";
    const mark = page.locator("[data-device-id][data-block-id]").first();
    if (inViewport) await mark.click({ force: true, timeout: 5000 });
    else await mark.dblclick({ force: true, timeout: 5000 });
    await page.waitForTimeout(inViewport ? 120 : 400);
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
    // Back to the Sheet if the double-click took him into Viewport mode.
    if (!inViewport) {
      await leaveViewport(page);
      await page.keyboard.press("Control+0");
      await page.waitForTimeout(250);
    }
  }

  // --- 5. Draw every tool + Shift 15° ---
  // A Line, an Arrow, a Rectangle, a Cloud, a Circle and a Text box are one drag
  // now, the way Survey draws them. Polyline, Arc and Callout are still clicks.
  const tools = [
    { id: "line", drag: true, phone: true },
    { id: "polyline", clicks: 3, enter: true },
    { id: "rectangle", drag: true },
    { id: "circle", drag: true },
    { id: "arc", clicks: 3 },
    { id: "arrow", drag: true },
    { id: "cloud", drag: true, phone: true },
    { id: "callout", clicks: 3, text: true, phone: true },
    { id: "text", drag: true, text: true, phone: true },
  ];
  let drawIndex = 0;
  for (const tool of tools.filter((item) => desk || item.phone)) {
    const picked = await pickTool(page, tool.id);
    const before = await shapeCount(page);
    const offsets = [
      { x: -40 + drawIndex * 6, y: -30 + drawIndex * 4 },
      { x: 20 + drawIndex * 6, y: 18 + drawIndex * 4 },
      { x: 50 + drawIndex * 4, y: -8 },
    ];
    await closePhoneDrawers(page);
    if (tool.drag) {
      await dragViewport(page, offsets[0], offsets[1]);
    } else {
      for (let i = 0; i < tool.clicks; i += 1) {
        await clickViewport(page, offsets[i].x, offsets[i].y);
      }
    }
    if (tool.enter) {
      await page.keyboard.press("Enter");
      await page.waitForTimeout(160);
    }
    if (tool.text) {
      // Text and Callout open an editor right on the Sheet now, Rayon's way:
      // he types, and Esc keeps what he typed.
      const editor = page.locator("textarea.shape-text-edit >> visible=true");
      if ((await editor.count()) > 0) {
        await editor.first().focus();
        await page.keyboard.type(tool.id === "callout" ? "Verify camera FOV" : "Lobby note");
        await page.keyboard.press("Escape");
        await page.waitForTimeout(160);
      }
    }
    await page.waitForTimeout(220);
    const after = await shapeCount(page);
    const ok = picked.ok && after > before;
    if (!ok) {
      await shot(page, `broken-draw-${tool.id}-${viewport.name}`);
    }
    record({
      viewport: viewport.name,
      step: `5 draw ${tool.id}`,
      clicked: `${tool.id} on Viewport`,
      ok,
      happened: (await toastText(page)) || `${before} → ${after} shapes; tool ${picked.note}`,
    });
    drawIndex += 1;
  }

  // Pen and Freehand are one drag each; each drag has to leave a Shape.
  for (const [id, from, to] of [
    ["pen", { x: -60, y: 40 }, { x: 10, y: 70 }],
    ["freehand", { x: 20, y: 50 }, { x: 70, y: 20 }],
  ].filter(([id]) => desk || id === "pen")) {
    const before = await shapeCount(page);
    const picked = await pickTool(page, id);
    await closePhoneDrawers(page);
    await dragViewport(page, from, to);
    await page.waitForTimeout(220);
    const after = await shapeCount(page);
    if (!(picked.ok && after > before)) {
      await shot(page, `broken-draw-${id}-${viewport.name}`);
    }
    record({
      viewport: viewport.name,
      step: `5 draw ${id}`,
      clicked: `${id} drag`,
      ok: picked.ok && after > before,
      happened: (await toastText(page)) || `${before} → ${after} shapes; tool ${picked.note}`,
    });
  }

  // A phone has no Shift key, so the 15° lock is a desk step.
  if (desk) {
    const linePick = await pickTool(page, "line");
    const snapCenter = await viewportCenter(page);
    let snapOk = false;
    let snapNote = "could not measure";
    if (snapCenter && linePick.ok) {
      await closePhoneDrawers(page);
      await page.keyboard.down("Shift");
      await page.mouse.move(snapCenter.x - 40, snapCenter.y + 30);
      await page.mouse.down();
      await page.mouse.move(snapCenter.x + 50, snapCenter.y + 42, { steps: 8 });
      await page.mouse.up();
      await page.keyboard.up("Shift");
      await page.waitForTimeout(280);
      snapNote = "the new Line's angle could not be read";
      // A Line paints as a path "M x1 y1 L x2 y2"; the one just drawn is selected.
      const angle = await page.evaluate(() => {
        const stroke =
          document.querySelector("[data-shape-id].is-selected .shape-stroke") ??
          [...document.querySelectorAll("[data-shape-id] .shape-stroke")].at(-1);
        const nums = (stroke?.getAttribute("d") ?? "").match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
        if (nums.length !== 4) {
          return null;
        }
        const [x1, y1, x2, y2] = nums;
        return (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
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
  }

  // --- 6. Duplicate, schedules, excel, issue ---
  // Duplicate is on the Sheet tab's menu (the Properties tab on a phone).
  // Count Sheets, not the controls that open them: every Sheet has a tab and
  // a Sheets-pane row.
  const sheetIds = () =>
    page.locator("[data-open-sheet]").evaluateAll((nodes) => [...new Set(nodes.map((n) => n.getAttribute("data-open-sheet")))]);
  const sheetsBefore = (await sheetIds()).length;
  const plans = async () => (await sheetIds()).filter((id) => /^B\d+$/.test(id ?? "")).length;
  const plansBefore = await plans();
  const dupOpen = await duplicateSheet(page);
  await page.waitForTimeout(200);
  if ((await page.locator("[data-duplicate-dialog]").count()) > 0) {
    await page.locator("[data-duplicate-floor]").fill("2");
    await page.locator("#duplicate-sheet-form").evaluate((form) => form.requestSubmit());
    await page.waitForTimeout(500);
  }
  const sheetsAfter = (await sheetIds()).length;
  const plansAfter = await plans();
  record({
    viewport: viewport.name,
    step: "6 Duplicate Sheet",
    clicked: "Duplicate… · floor 2",
    // One more floor plan. A Device the copy puts on floor 2 can open a closet there, and Section G
    // gives each closet its own wall Sheet (Schneider fidelity round 2), so count the plans.
    ok: dupOpen.ok && plansAfter === plansBefore + 1,
    happened: `${sheetsBefore} → ${sheetsAfter} Sheets (${plansBefore} → ${plansAfter} plans) · ${(await toastText(page)) || dupOpen.note}`,
  });

  const openSched = async (kind, label) => {
    await dismissDialogs(page);
    const click = await clickFirst(page, `[data-open-schedule="${kind}"]`);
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
      // Import .xlsx is desk only (phone-bar.ts DESK_ONLY).
      if (desk && (await importer.count()) > 0) {
        await importer.setInputFiles(dest);
        // The import reads the workbook first (the Excel reader loads on demand): wait for its word, up to 6 s.
        let said = "";
        for (let waited = 0; waited < 6000 && !/Imported|clash|changed on both/i.test(said); waited += 200) {
          await page.waitForTimeout(200);
          said = await toastText(page);
        }
        record({
          viewport: viewport.name,
          step: "6 Excel back",
          clicked: "Import .xlsx",
          ok: /Imported/i.test(said),
          happened: said || "no word back from the import",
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
  await clickFirst(page, '[data-head-menu="share"]');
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
    // The scope is a segmented control: the radio is hidden under its label,
    // so he presses the label.
    await page.locator('label:has([data-print-kind="range"])').click();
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
    await page.locator('label:has([data-print-kind="all"])').click();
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
  await freshSession(page);
  await page.waitForTimeout(300);
  await clickFirst(page, "[data-empty-open]");
  await page.waitForTimeout(300);
  const reopenOwn = page.locator(`[data-open-dialog] [data-open-path*="${job}"]`).first();
  if ((await reopenOwn.count()) > 0) {
    await reopenOwn.click();
    await page.waitForSelector("[data-desk='sheet']", { timeout: 20000 }).catch(() => {});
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
  const covering = await coversPaper(page);
  record({
    viewport: viewport.name,
    step: "7 overlap",
    clicked: "chrome vs paper",
    ok: covering.length === 0,
    happened: covering.length === 0 ? "no chrome stands on the paper" : `covers the paper: ${covering.join(", ")}`,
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
    // PLOT_WALK_ONLY=desktop walks one width while a step is being fixed.
    const only = process.env.PLOT_WALK_ONLY?.trim();
    for (const viewport of VIEWPORTS.filter((item) => !only || item.name === only)) {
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
