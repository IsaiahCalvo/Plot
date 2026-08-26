import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.PLOT_AUDIT_URL ?? "http://127.0.0.1:5173";
const ARTIFACT_DIR = process.env.PLOT_AUDIT_DIR ?? path.join(process.cwd(), ".planning/ui-reviews");
const PUBLIC_DIR = "/opt/cursor/artifacts";
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

const log = [];
let failed = false;

function record(entry) {
  log.push(entry);
  console.log(`[${entry.viewport}] ${entry.control} · ${entry.ok ? "OK" : "FAIL"}${entry.note ? ` · ${entry.note}` : ""}`);
  if (!entry.ok) {
    failed = true;
  }
}

function boxesOverlap(a, b, pad = 0) {
  if (!a || !b) {
    return false;
  }
  return !(a.x + a.width - pad <= b.x || b.x + b.width - pad <= a.x || a.y + a.height - pad <= b.y || b.y + b.height - pad <= a.y);
}

async function shot(page, name) {
  for (const dir of [ARTIFACT_DIR, PUBLIC_DIR]) {
    mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: false });
  }
}

async function metrics(page) {
  return page.evaluate(() => {
    const box = (selector) => {
      const node = document.querySelector(selector);
      if (!(node instanceof HTMLElement) || node.hidden) {
        return null;
      }
      const r = node.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) {
        return null;
      }
      return { x: r.x, y: r.y, width: r.width, height: r.height, text: node.innerText.trim().slice(0, 80) };
    };
    return {
      hud: box(".sheet-tools"),
      file: box('[data-toggle-chrome="file"]'),
      create: box("[data-empty-create]"),
      open: box("[data-empty-open]"),
      createDialog: box("[data-create-dialog] .dialog"),
      openDialog: box("[data-open-dialog] .dialog"),
      filePopover: box(".file-popover:not([hidden])"),
      paper: box(".desk-paper-ghost"),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      copy: document.body.innerText,
    };
  });
}

async function auditViewport(browser, viewport) {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
  const page = await context.newPage();
  const clicks = [];
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='empty']");

  const empty = await metrics(page);
  record({
    viewport: viewport.name,
    control: "File on empty desk",
    ok: empty.file === null,
    note: empty.file ? "File is still next to Plot" : "Plot only",
  });
  record({
    viewport: viewport.name,
    control: "Create Project visible",
    ok: Boolean(empty.create),
    note: empty.create ? `${Math.round(empty.create.width)}x${Math.round(empty.create.height)}@${Math.round(empty.create.x)},${Math.round(empty.create.y)}` : "missing",
  });
  record({
    viewport: viewport.name,
    control: "Open visible",
    ok: Boolean(empty.open),
    note: empty.open ? `${Math.round(empty.open.width)}x${Math.round(empty.open.height)}` : "missing",
  });
  record({
    viewport: viewport.name,
    control: "Create vs HUD overlap",
    ok: !boxesOverlap(empty.hud, empty.create, 1),
    note: boxesOverlap(empty.hud, empty.create, 1) ? "Create sits on Plot" : "clear",
  });
  record({
    viewport: viewport.name,
    control: "Open vs HUD overlap",
    ok: !boxesOverlap(empty.hud, empty.open, 1),
    note: boxesOverlap(empty.hud, empty.open, 1) ? "Open sits on Plot" : "clear",
  });
  record({
    viewport: viewport.name,
    control: "page scroll",
    ok: empty.scrollWidth === empty.innerWidth,
    note: `scrollWidth=${empty.scrollWidth}`,
  });
  await shot(page, `kal-488-empty-${viewport.name}`);

  const emptyButtons = await page.locator("[data-empty-desk] button").allInnerTexts();
  clicks.push(...emptyButtons.map((label) => `empty:${label}`));
  await page.locator("[data-empty-open]").click();
  await page.waitForSelector("[data-open-dialog]");
  const afterOpen = await metrics(page);
  record({
    viewport: viewport.name,
    control: "Open opens PLT list",
    ok: Boolean(afterOpen.openDialog) && !afterOpen.createDialog && !afterOpen.filePopover,
    note: afterOpen.openDialog
      ? `dialog ${Math.round(afterOpen.openDialog.width)}x${Math.round(afterOpen.openDialog.height)}`
      : afterOpen.filePopover
        ? "opened File"
        : afterOpen.createDialog
          ? "opened Create"
          : "nothing",
  });
  await shot(page, `kal-488-open-${viewport.name}`);
  await page.locator("[data-open-cancel]").click();
  await page.waitForSelector("[data-empty-create]");

  await page.locator("[data-empty-create]").click();
  await page.waitForSelector("[data-create-dialog]");
  const afterCreate = await metrics(page);
  record({
    viewport: viewport.name,
    control: "Create Project opens its dialog",
    ok: Boolean(afterCreate.createDialog) && !afterCreate.filePopover && !afterCreate.openDialog,
    note: afterCreate.createDialog
      ? `dialog ${Math.round(afterCreate.createDialog.width)}x${Math.round(afterCreate.createDialog.height)}`
      : afterCreate.filePopover
        ? "opened File"
        : "nothing",
  });
  const createFields = await page.locator("[data-create-dialog]").innerText();
  record({
    viewport: viewport.name,
    control: "Create dialog fields",
    ok: /Job folder/.test(createFields) && /Project name/.test(createFields) && /\bCreate\b/.test(createFields),
    note: createFields.replaceAll("\n", " · ").slice(0, 160),
  });
  await shot(page, `kal-488-create-${viewport.name}`);

  await page.locator("#create").click();
  await page.waitForTimeout(200);
  const required = (await page.locator("#create-form .field-error").first().textContent().catch(() => "")) || "";
  record({
    viewport: viewport.name,
    control: "Create empty fields",
    ok: /required/i.test(required),
    note: required || "no field error",
  });

  const stamp = `${Date.now()}`.slice(-6);
  const job = `Kal488${viewport.name}${stamp}`;
  const name = `EmptyDesk${viewport.name}${stamp}`;
  await page.locator("#job-folder").fill(job);
  await page.locator("#project-name").fill(name);
  await page.locator("#create").click();
  await page.waitForSelector(".app.has-project", { timeout: 8000 });
  const afterProject = await metrics(page);
  record({
    viewport: viewport.name,
    control: "File after Project",
    ok: Boolean(afterProject.file) && !afterProject.createDialog,
    note: afterProject.file ? "File is back" : "File missing after Create",
  });
  await page.locator('[data-toggle-chrome="file"]').click();
  await page.waitForSelector(".file-popover:not([hidden])");
  const fileCopy = await page.locator(".file-popover:not([hidden])").innerText();
  record({
    viewport: viewport.name,
    control: "File is not a second Create",
    ok: /Save/.test(fileCopy) && /Rename/.test(fileCopy) && /Issue/.test(fileCopy) && /Open another/.test(fileCopy) && !/Job folder/.test(fileCopy) && !/Create Project/.test(fileCopy),
    note: fileCopy.replaceAll("\n", " · ").slice(0, 180),
  });
  await shot(page, `kal-488-file-after-${viewport.name}`);
  await page.locator("[data-open-another]").click();
  await page.waitForSelector("[data-open-dialog]");
  const reopen = await metrics(page);
  record({
    viewport: viewport.name,
    control: "Open another lists PLTs",
    ok: Boolean(reopen.openDialog) && !reopen.createDialog,
    note: reopen.openDialog ? "Open dialog" : "no Open dialog",
  });

  writeFileSync(path.join(ARTIFACT_DIR, `kal-488-metrics-${viewport.name}.json`), `${JSON.stringify({ empty, afterOpen, afterCreate, afterProject, clicks }, null, 2)}\n`);
  await context.close();
}

const browser = await chromium.launch({ channel: process.env.PLOT_AUDIT_CHANNEL || undefined });
try {
  for (const viewport of VIEWPORTS) {
    await auditViewport(browser, viewport);
  }
} finally {
  await browser.close();
}

const md = [
  "# KAL-488 empty-desk click log",
  "",
  ...log.map((entry) => `- ${entry.ok ? "OK" : "FAIL"} · ${entry.viewport} · ${entry.control} · ${entry.note ?? ""}`),
  "",
].join("\n");
writeFileSync(path.join(ARTIFACT_DIR, "kal-488-click-log.md"), md);
console.log(failed ? "AUDIT FAILED" : "AUDIT PASSED");
process.exit(failed ? 1 : 0);
