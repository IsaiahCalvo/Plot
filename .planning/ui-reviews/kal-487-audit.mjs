import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.PLOT_AUDIT_URL ?? "http://127.0.0.1:5173";
const OUT = process.env.PLOT_AUDIT_DIR ?? path.resolve(".planning/ui-reviews");
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

const log = [];
let failed = false;

function record(entry) {
  log.push(entry);
  console.log(
    `[${entry.viewport}] ${entry.phase} · ${entry.control} · ${entry.ok ? "OK" : "FAIL"}${entry.note ? ` · ${entry.note}` : ""}`,
  );
  if (!entry.ok) failed = true;
}

function boxesOverlap(a, b, pad = 0) {
  if (!a || !b) return false;
  return !(a.x + a.width - pad <= b.x || b.x + b.width - pad <= a.x || a.y + a.height - pad <= b.y || b.y + b.height - pad <= a.y);
}

async function visibleBox(locator) {
  if ((await locator.count()) === 0) return null;
  const first = locator.first();
  if (!(await first.isVisible())) return null;
  return first.boundingBox();
}

function visible(page, selector) {
  return page.locator(`${selector} >> visible=true`);
}

async function shot(page, name) {
  mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function visualMetrics(page) {
  return page.evaluate(() => {
    const desk = document.querySelector(".desk") ?? document.body;
    const tools = document.querySelector(".sheet-tools");
    const paper = document.querySelector(".paper, .desk-paper-ghost");
    const empty = document.querySelector("[data-empty-desk]");
    const hud = document.querySelector(".desk-hud");
    const cs = getComputedStyle(desk);
    const ts = tools ? getComputedStyle(tools) : null;
    const root = getComputedStyle(document.documentElement);
    return {
      deskBg: cs.backgroundColor,
      deskBgImage: cs.backgroundImage.slice(0, 160),
      deskColor: root.getPropertyValue("--desk").trim(),
      paperColor: root.getPropertyValue("--paper").trim(),
      hudColor: root.getPropertyValue("--hud").trim(),
      toolsRadius: ts?.borderRadius ?? "none",
      toolsWidth: tools ? Math.round(tools.getBoundingClientRect().width) : 0,
      toolsHeight: tools ? Math.round(tools.getBoundingClientRect().height) : 0,
      toolsX: tools ? Math.round(tools.getBoundingClientRect().x) : 0,
      toolsY: tools ? Math.round(tools.getBoundingClientRect().y) : 0,
      hudAlign: hud ? getComputedStyle(hud).alignItems : "none",
      paperPresent: Boolean(paper),
      paperBox: paper ? (() => {
        const b = paper.getBoundingClientRect();
        return { w: Math.round(b.width), h: Math.round(b.height), y: Math.round(b.y) };
      })() : null,
      emptyText: empty?.innerText ?? "",
      bodyText: document.body.innerText.slice(0, 400),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflow: getComputedStyle(document.documentElement).overflow,
    };
  });
}

async function ensureOpen(page, toggleSelector, popoverSelector) {
  const open = page.locator(`${popoverSelector}:not([hidden])`).first();
  if ((await open.count()) > 0 && (await open.isVisible())) return true;
  const toggle = visible(page, toggleSelector);
  if ((await toggle.count()) === 0 && toggleSelector !== '[data-toggle-chrome="more"]') {
    await ensureOpen(page, '[data-toggle-chrome="more"]', ".more-popover");
  }
  const again = visible(page, toggleSelector);
  if ((await again.count()) === 0) return false;
  await again.first().click();
  await page.waitForTimeout(80);
  return (await page.locator(`${popoverSelector}:not([hidden])`).first().isVisible().catch(() => false)) === true;
}

async function visibleOrInMore(page, selector) {
  const direct = visible(page, selector);
  if ((await direct.count()) > 0) return direct;
  await ensureOpen(page, '[data-toggle-chrome="more"]', ".more-popover");
  return visible(page, selector);
}

async function popoverOnScreen(page, selector) {
  const popover = page.locator(`${selector}:not([hidden])`).first();
  if ((await popover.count()) === 0 || !(await popover.isVisible())) {
    return { ok: false, note: "popover not visible" };
  }
  const parent = await popover.evaluate((node) => node.parentElement?.tagName ?? "");
  const box = await popover.boundingBox();
  const hud = await page.locator(".sheet-tools").boundingBox();
  if (!box) return { ok: false, note: "no bounding box" };
  const inViewport = box.y >= 0 && box.x >= 0 && box.width > 40;
  const escapedHud = parent === "BODY" || !hud || box.height > (hud.height ?? 0) + 8;
  return {
    ok: inViewport && escapedHud && box.height > 40,
    note: `parent=${parent} box=${Math.round(box.width)}x${Math.round(box.height)}@${Math.round(box.x)},${Math.round(box.y)}`,
  };
}

async function clickControl(page, input) {
  const { viewport, phase, control, locator, expect: expectFn, allowDisabled = false } = input;
  if ((await locator.count()) === 0) {
    record({ viewport, phase, control, ok: false, note: "not in the DOM" });
    return false;
  }
  const target = locator.first();
  if (!(await target.isVisible())) {
    record({ viewport, phase, control, ok: false, note: "not visible" });
    return false;
  }
  if (await target.isDisabled()) {
    record({ viewport, phase, control, ok: allowDisabled, note: allowDisabled ? "disabled (allowed)" : "disabled" });
    return allowDisabled;
  }
  try {
    await target.click({ timeout: 5000 });
  } catch (error) {
    record({
      viewport,
      phase,
      control,
      ok: false,
      note: error instanceof Error ? error.message.split("\n")[0] : "click failed",
    });
    return false;
  }
  await page.waitForTimeout(80);
  if (expectFn) {
    const result = await expectFn();
    record({ viewport, phase, control, ok: result.ok, note: result.note });
    return result.ok;
  }
  record({ viewport, phase, control, ok: true, note: "clicked" });
  return true;
}

async function auditViewport(browser, viewport, pass) {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='empty']");

  const metrics = await visualMetrics(page);
  record({
    viewport: viewport.name,
    phase: "empty desk",
    control: "page overflow hidden",
    ok: metrics.overflow.includes("hidden") && metrics.scrollWidth === metrics.innerWidth,
    note: `overflow=${metrics.overflow} scrollWidth=${metrics.scrollWidth}`,
  });
  record({
    viewport: viewport.name,
    phase: "empty desk",
    control: "paper or pad on desk",
    ok: Boolean(metrics.paperPresent),
    note: metrics.paperPresent ? JSON.stringify(metrics.paperBox) : "no .paper or .desk-paper-ghost",
  });
  record({
    viewport: viewport.name,
    phase: "empty desk",
    control: "HUD is not a capsule",
    ok: metrics.toolsRadius !== "999px" && !metrics.toolsRadius.includes("999"),
    note: `radius=${metrics.toolsRadius} size=${metrics.toolsWidth}x${metrics.toolsHeight}@${metrics.toolsX},${metrics.toolsY}`,
  });
  record({
    viewport: viewport.name,
    phase: "empty desk",
    control: "labeled empty actions",
    ok: /Create Project|Add Sheet|Open/.test(metrics.emptyText),
    note: JSON.stringify(metrics.emptyText),
  });
  writeFileSync(path.join(OUT, `${pass}-metrics-${viewport.name}.json`), JSON.stringify(metrics, null, 2));
  await shot(page, `${pass}-empty-${viewport.name}`);

  const hud = await page.locator(".sheet-tools").boundingBox();
  const createBtn = page.locator("[data-empty-create]");
  const openBtn = page.locator("[data-empty-open]");
  const createBox = await visibleBox(createBtn);
  const openBox = await visibleBox(openBtn);
  record({
    viewport: viewport.name,
    phase: "empty desk",
    control: "Create Project vs HUD overlap",
    ok: !boxesOverlap(hud, createBox, 1),
    note: boxesOverlap(hud, createBox, 1) ? "overlaps HUD" : "clear",
  });
  record({
    viewport: viewport.name,
    phase: "empty desk",
    control: "Open vs HUD overlap",
    ok: !boxesOverlap(hud, openBox, 1),
    note: boxesOverlap(hud, openBox, 1) ? "overlaps HUD" : "clear",
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: "empty desk",
    control: "File",
    locator: page.locator('[data-toggle-chrome="file"]'),
    expect: () => popoverOnScreen(page, ".file-popover"),
  });
  await shot(page, `${pass}-empty-file-${viewport.name}`);
  const fileBox = await visibleBox(page.locator(".file-popover:not([hidden])"));
  const deskActions = await visibleBox(page.locator("[data-empty-desk]"));
  record({
    viewport: viewport.name,
    phase: "empty desk",
    control: "File menu vs desk actions",
    ok: !boxesOverlap(fileBox, deskActions, 1),
    note: boxesOverlap(fileBox, deskActions, 1) ? "File covers Create/Open" : "clear",
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: "empty desk",
    control: "Open (File menu)",
    locator: visible(page, "#list-plots"),
    expect: async () => ({ ok: await page.locator("#job-folder").isVisible(), note: "File form still up" }),
  });

  await page.locator('[data-toggle-chrome="file"]').click();
  await page.waitForTimeout(80);

  await clickControl(page, {
    viewport: viewport.name,
    phase: "empty desk",
    control: "Create Project",
    locator: createBtn,
    expect: () => popoverOnScreen(page, ".file-popover"),
  });

  const stamp = `${Date.now()}`.slice(-6);
  const job = `Audit${viewport.name}${stamp}`;
  const name = `Desk${viewport.name}${stamp}`;
  await page.locator("#job-folder").fill(job);
  await page.locator("#project-name").fill(name);
  await clickControl(page, {
    viewport: viewport.name,
    phase: "empty desk",
    control: "Create (File menu)",
    locator: page.locator("#create"),
    expect: async () => {
      await page.waitForSelector("[data-empty-desk] [data-add-sheet], [data-desk='sheet']", { timeout: 8000 });
      return { ok: (await page.locator(".app.has-project").count()) > 0, note: "Project on desk" };
    },
  });
  await shot(page, `${pass}-after-create-${viewport.name}`);
  const afterCreateMetrics = await visualMetrics(page);
  record({
    viewport: viewport.name,
    phase: "after create",
    control: "paper or pad on empty project desk",
    ok: Boolean(afterCreateMetrics.paperPresent),
    note: afterCreateMetrics.paperPresent ? JSON.stringify(afterCreateMetrics.paperBox) : "still no paper ghost",
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: "project, no sheet",
    control: "File",
    locator: visible(page, '[data-toggle-chrome="file"]'),
    expect: () => popoverOnScreen(page, ".file-popover"),
  });
  for (const [control, selector] of [
    ["Save", "#save-plot"],
    ["Rename", "#rename-save"],
    ["Open", "#list-plots"],
    ["Issue", "#print-set"],
  ]) {
    await ensureOpen(page, '[data-toggle-chrome="file"]', ".file-popover");
    await clickControl(page, {
      viewport: viewport.name,
      phase: "project, no sheet",
      control,
      locator: visible(page, selector),
      expect: async () => {
        if (control === "Issue") {
          const dialog = page.locator("[data-print-dialog], #print-set-title");
          const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
          if (shown) await visible(page, "[data-print-cancel]").click().catch(() => {});
          return { ok: shown, note: shown ? "Issue dialog" : "no Issue dialog" };
        }
        return { ok: true, note: "clicked" };
      },
    });
  }

  const stencilToggle = visible(page, '[data-toggle-chrome="stencil"]');
  if ((await stencilToggle.count()) > 0) {
    await clickControl(page, {
      viewport: viewport.name,
      phase: "project, no sheet",
      control: "Stencil",
      locator: stencilToggle,
      expect: async () => ({ ok: await page.locator("[data-stencil]").isVisible(), note: "Stencil rail" }),
    });
    await shot(page, `${pass}-stencil-empty-project-${viewport.name}`);
    if (await page.locator("[data-stencil]").isVisible()) {
      await clickControl(page, {
        viewport: viewport.name,
        phase: "project, no sheet",
        control: "Stencil · Close",
        locator: visible(page, ".stencil-close, .stencil-backdrop"),
        expect: async () => ({ ok: (await page.locator(".app.stencil-open").count()) === 0, note: "closed" }),
      });
    }
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: "project, no sheet",
    control: "Add Sheet",
    locator: visible(page, "[data-empty-desk] [data-add-sheet], .sheet-tab-add"),
    expect: async () => {
      await page.waitForSelector("[data-desk='sheet']", { timeout: 8000 });
      return { ok: true, note: "Sheet on desk" };
    },
  });
  await shot(page, `${pass}-after-sheet-${viewport.name}`);
  const sheetMetrics = await visualMetrics(page);
  record({
    viewport: viewport.name,
    phase: "sheet",
    control: "Arch D paper larger than HUD",
    ok: Boolean(sheetMetrics.paperBox && sheetMetrics.paperBox.w > sheetMetrics.toolsWidth && sheetMetrics.paperBox.h > 200),
    note: `paper=${JSON.stringify(sheetMetrics.paperBox)} hud=${sheetMetrics.toolsWidth}x${sheetMetrics.toolsHeight}`,
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: "sheet",
    control: "Select",
    locator: visible(page, '[data-desk-tool="select"]'),
    expect: async () => ({
      ok: (await page.locator('[data-desk-tool="select"]').getAttribute("aria-pressed")) === "true",
      note: "pressed",
    }),
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: "sheet",
    control: "Draw",
    locator: visible(page, '[data-toggle-chrome="draw"]'),
    expect: () => popoverOnScreen(page, ".draw-popover"),
  });
  await shot(page, `${pass}-draw-${viewport.name}`);
  for (const tool of ["line", "arrow", "polyline", "polygon", "rectangle", "circle", "arc", "pen", "freehand", "cloud", "text", "callout"]) {
    await ensureOpen(page, '[data-toggle-chrome="draw"]', ".draw-popover");
    await clickControl(page, {
      viewport: viewport.name,
      phase: "sheet",
      control: `Draw · ${tool}`,
      locator: visible(page, `.draw-popover [data-desk-tool="${tool}"]`),
      expect: async () => {
        const pressed = await page.locator(`[data-desk-tool="${tool}"]`).first().getAttribute("aria-pressed");
        return { ok: pressed === "true", note: `aria-pressed=${pressed}` };
      },
    });
  }
  if ((await visible(page, '[data-desk-tool="select"]').count()) > 0) {
    await visible(page, '[data-desk-tool="select"]').click();
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: "sheet",
    control: "Notes",
    locator: await visibleOrInMore(page, "[data-add-notes], [data-toggle-chrome='notes']"),
    expect: async () => {
      const opened = await popoverOnScreen(page, ".notes-popover");
      if (opened.ok) return opened;
      const openedNow = await ensureOpen(page, '[data-toggle-chrome="notes"]', ".notes-popover");
      return openedNow ? await popoverOnScreen(page, ".notes-popover") : { ok: false, note: "Notes did not open" };
    },
  });
  await shot(page, `${pass}-notes-${viewport.name}`);

  await clickControl(page, {
    viewport: viewport.name,
    phase: "sheet",
    control: "Layers",
    locator: await visibleOrInMore(page, "[data-toggle-chrome='layers']"),
    expect: () => popoverOnScreen(page, ".layers-palette"),
  });
  await shot(page, `${pass}-layers-${viewport.name}`);
  await ensureOpen(page, '[data-toggle-chrome="layers"]', ".layers-palette");
  await clickControl(page, {
    viewport: viewport.name,
    phase: "sheet",
    control: "Layers · eye",
    locator: visible(page, ".layer-eye"),
    expect: async () => {
      await page.waitForTimeout(160);
      await ensureOpen(page, '[data-toggle-chrome="layers"]', ".layers-palette");
      return { ok: (await visible(page, ".layer-eye").first().getAttribute("aria-pressed")) === "true", note: "eye" };
    },
  });
  await ensureOpen(page, '[data-toggle-chrome="layers"]', ".layers-palette");
  await clickControl(page, {
    viewport: viewport.name,
    phase: "sheet",
    control: "Layers · lock",
    locator: visible(page, ".layer-lock"),
    expect: async () => {
      await page.waitForTimeout(160);
      await ensureOpen(page, '[data-toggle-chrome="layers"]', ".layers-palette");
      return { ok: (await visible(page, ".layer-lock").first().getAttribute("aria-pressed")) === "true", note: "lock" };
    },
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: "sheet",
    control: "Stencil",
    locator: visible(page, "[data-toggle-chrome='stencil']"),
    expect: async () => ({ ok: await page.locator("[data-stencil]").isVisible(), note: "rail" }),
  });
  await shot(page, `${pass}-stencil-sheet-${viewport.name}`);
  const stencilBox = await visibleBox(page.locator("[data-stencil]"));
  const paperBox = await visibleBox(page.locator(".paper"));
  record({
    viewport: viewport.name,
    phase: "sheet",
    control: "Stencil vs paper (allowed overlay rail)",
    ok: Boolean(stencilBox && stencilBox.width < 280),
    note: stencilBox ? `rail ${Math.round(stencilBox.width)}px` : "no rail",
  });
  await clickControl(page, {
    viewport: viewport.name,
    phase: "sheet",
    control: "Stencil · block",
    locator: visible(page, "[data-block-id]"),
    expect: async () => {
      await page.waitForTimeout(160);
      const closed = (await page.locator(".app.stencil-open").count()) === 0;
      const pressed = await page.locator("[data-block-id][aria-pressed='true']").count();
      return { ok: closed || pressed > 0, note: closed ? "closed after pick" : `pressed=${pressed}` };
    },
  });
  if ((await page.locator(".app.stencil-open").count()) > 0) {
    await clickControl(page, {
      viewport: viewport.name,
      phase: "sheet",
      control: "Stencil · Close",
      locator: visible(page, ".stencil-close, .stencil-backdrop"),
      expect: async () => ({ ok: (await page.locator(".app.stencil-open").count()) === 0, note: "closed" }),
    });
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: "sheet",
    control: "Sheets",
    locator: await visibleOrInMore(page, "[data-toggle-chrome='sheets']"),
    expect: () => popoverOnScreen(page, ".sheet-popover"),
  });

  const moreOpened = await ensureOpen(page, '[data-toggle-chrome="more"]', ".more-popover");
  record({
    viewport: viewport.name,
    phase: "sheet",
    control: "More",
    ...(moreOpened ? await popoverOnScreen(page, ".more-popover") : { ok: false, note: "More did not open" }),
  });
  await shot(page, `${pass}-more-${viewport.name}`);
  for (const [control, selector] of [
    ["Erase", '[data-desk-tool="erase"]'],
    ["Trim", '[data-desk-tool="trim"]'],
    ["Group", "[data-group-pick]"],
    ["Ungroup", "[data-ungroup-pick]"],
    ["Duplicate", "[data-duplicate-sheet]"],
  ]) {
    await ensureOpen(page, '[data-toggle-chrome="more"]', ".more-popover");
    await clickControl(page, {
      viewport: viewport.name,
      phase: "sheet",
      control: `More · ${control}`,
      locator: visible(page, `.more-popover ${selector}, ${selector}`),
      allowDisabled: control === "Group" || control === "Ungroup",
      expect:
        control === "Duplicate"
          ? async () => {
              const dialog = page.locator("[data-duplicate-dialog]");
              const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
              if (shown) await visible(page, "[data-duplicate-cancel]").click().catch(() => {});
              return { ok: shown, note: shown ? "Duplicate dialog" : "no dialog" };
            }
          : async () => ({ ok: true, note: "clicked" }),
    });
  }

  await ensureOpen(page, '[data-toggle-chrome="more"]', ".more-popover");
  await clickControl(page, {
    viewport: viewport.name,
    phase: "sheet",
    control: "Schedules",
    locator: visible(page, "[data-toggle-chrome='schedules']"),
    expect: () => popoverOnScreen(page, ".schedules-popover"),
  });
  for (const kind of ["camera", "door", "patching"]) {
    await ensureOpen(page, '[data-toggle-chrome="schedules"]', ".schedules-popover");
    await clickControl(page, {
      viewport: viewport.name,
      phase: "sheet",
      control: `Schedules · ${kind}`,
      locator: visible(page, `[data-open-schedule="${kind}"]`),
      expect: async () => {
        const dock = page.locator(".schedule-dock");
        return { ok: (await dock.count()) > 0 && (await dock.first().isVisible()), note: "dock" };
      },
    });
  }
  await shot(page, `${pass}-schedule-${viewport.name}`);

  await clickControl(page, {
    viewport: viewport.name,
    phase: "sheet",
    control: "File",
    locator: visible(page, '[data-toggle-chrome="file"]'),
    expect: () => popoverOnScreen(page, ".file-popover"),
  });
  await clickControl(page, {
    viewport: viewport.name,
    phase: "sheet",
    control: "Issue",
    locator: visible(page, "#print-set"),
    expect: async () => {
      const dialog = page.locator("[data-print-dialog], #print-set-title");
      const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
      if (shown) await visible(page, "[data-print-cancel]").click().catch(() => {});
      return { ok: shown, note: shown ? "Issue dialog" : "no Issue dialog" };
    },
  });

  const addSheet = visible(page, ".sheet-tab-add");
  if ((await addSheet.count()) > 0) {
    await clickControl(page, {
      viewport: viewport.name,
      phase: "sheet",
      control: "Add Sheet",
      locator: addSheet,
      expect: async () => ({ ok: true, note: "clicked" }),
    });
  }

  const finalMetrics = await visualMetrics(page);
  record({
    viewport: viewport.name,
    phase: "sheet",
    control: "page scrollWidth",
    ok: finalMetrics.scrollWidth === finalMetrics.innerWidth,
    note: `scrollWidth=${finalMetrics.scrollWidth}`,
  });
  await shot(page, `${pass}-final-${viewport.name}`);
  await context.close();
}

const pass = process.argv[2] ?? "pass-a";

const browser = await chromium.launch({ channel: "chrome", headless: true }).catch(() => chromium.launch({ headless: true }));
try {
  for (const viewport of VIEWPORTS) {
    try {
      await auditViewport(browser, viewport, pass);
    } catch (error) {
      failed = true;
      record({
        viewport: viewport.name,
        phase: "audit",
        control: "runner",
        ok: false,
        note: error instanceof Error ? error.message : String(error),
      });
    }
  }
} finally {
  await browser.close();
}

mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, `${pass}-click-log.json`), JSON.stringify({ failed, log }, null, 2));
const md = [
  `# ${pass} click log`,
  "",
  failed ? "Result: FAIL" : "Result: clean pass",
  "",
  "| Viewport | Phase | Control | Result | Note |",
  "| --- | --- | --- | --- | --- |",
  ...log.map((row) => `| ${row.viewport} | ${row.phase} | ${row.control} | ${row.ok ? "OK" : "FAIL"} | ${(row.note ?? "").replaceAll("|", "/")} |`),
  "",
].join("\n");
writeFileSync(path.join(OUT, `${pass}-click-log.md`), md);
console.log(`\nWrote ${path.join(OUT, `${pass}-click-log.md`)}`);
if (failed) process.exit(1);
