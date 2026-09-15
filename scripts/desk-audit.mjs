import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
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

function record(entry) {
  log.push(entry);
  const mark = entry.ok ? "OK" : "FAIL";
  console.log(`[${entry.viewport}] ${entry.phase} · ${entry.control} · ${mark}${entry.note ? ` · ${entry.note}` : ""}`);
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

async function visibleBox(locator) {
  if ((await locator.count()) === 0) {
    return null;
  }
  const first = locator.first();
  if (!(await first.isVisible())) {
    return null;
  }
  return first.boundingBox();
}

async function assertNoPageScroll(page, viewport, phase) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    overflow: getComputedStyle(document.documentElement).overflow,
    bodyOverflow: getComputedStyle(document.body).overflow,
  }));
  const ok = metrics.scrollWidth === metrics.innerWidth;
  record({
    viewport,
    phase,
    control: "page scrollWidth",
    ok,
    note: `scrollWidth=${metrics.scrollWidth} innerWidth=${metrics.innerWidth}`,
  });
}

function visible(page, selector) {
  return page.locator(`${selector} >> visible=true`);
}

async function ensureOpen(page, toggleSelector, popoverSelector) {
  const open = page.locator(`${popoverSelector}:not([hidden])`).first();
  if ((await open.count()) > 0 && (await open.isVisible())) {
    return true;
  }
  const toggle = visible(page, toggleSelector);
  if ((await toggle.count()) === 0 && toggleSelector !== '[data-toggle-chrome="more"]') {
    await ensureOpen(page, '[data-toggle-chrome="more"]', ".more-popover");
  }
  const again = visible(page, toggleSelector);
  if ((await again.count()) === 0) {
    return false;
  }
  await again.first().click();
  await page.waitForTimeout(80);
  return (await page.locator(`${popoverSelector}:not([hidden])`).first().isVisible().catch(() => false)) === true;
}

async function visibleOrInMore(page, selector) {
  const direct = visible(page, selector);
  if ((await direct.count()) > 0) {
    return direct;
  }
  await ensureOpen(page, '[data-toggle-chrome="more"]', ".more-popover");
  return visible(page, selector);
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

async function popoverOnScreen(page, selector) {
  const popover = page.locator(`${selector}:not([hidden])`).first();
  if ((await popover.count()) === 0 || !(await popover.isVisible())) {
    return { ok: false, note: "popover not visible" };
  }
  const parent = await popover.evaluate((node) => node.parentElement?.tagName ?? "");
  const box = await popover.boundingBox();
  const hud = await visibleBox(page.locator(".sheet-tools"));
  if (!box) {
    return { ok: false, note: "no bounding box" };
  }
  const inViewport = box.y >= 0 && box.x >= 0 && box.y + Math.min(box.height, 24) < 2000 && box.width > 40;
  const escapedHud = parent === "BODY" || !hud || box.height > (hud.height ?? 0) + 8;
  const ok = inViewport && escapedHud && box.height > 40;
  return {
    ok,
    note: `parent=${parent} box=${Math.round(box.width)}x${Math.round(box.height)}@${Math.round(box.x)},${Math.round(box.y)}`,
  };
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

async function auditViewport(browser, viewport) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
  });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='empty']");

  const phaseEmpty = "empty desk";
  const copy = await page.locator("body").innerText();
  record({
    viewport: viewport.name,
    phase: phaseEmpty,
    control: "hint under HUD",
    ok: !copy.includes("Empty desk. File creates or opens a Project."),
    note: copy.includes("Empty desk. File creates") ? "old hint still present" : "no dead hint",
  });

  // The HUD row only exists once a Project is on the desk, so measure it the
  // forgiving way instead of waiting 30 seconds for a row that is not there.
  const hud = await visibleBox(page.locator(".sheet-tools"));
  const createBtn = page.locator("[data-empty-create]");
  const openBtn = page.locator("[data-empty-open]");
  const createBox = await visibleBox(createBtn);
  const openBox = await visibleBox(openBtn);
  record({
    viewport: viewport.name,
    phase: phaseEmpty,
    control: "Create Project visible",
    ok: Boolean(createBox),
    note: createBox ? `${Math.round(createBox.y)}px from top` : "missing",
  });
  record({
    viewport: viewport.name,
    phase: phaseEmpty,
    control: "Open visible",
    ok: Boolean(openBox),
    note: openBox ? `${Math.round(openBox.y)}px from top` : "missing",
  });
  record({
    viewport: viewport.name,
    phase: phaseEmpty,
    control: "Create Project vs HUD overlap",
    ok: !boxesOverlap(hud, createBox, 1),
    note: boxesOverlap(hud, createBox, 1) ? "overlaps Plot/File pill" : "clear of pill",
  });
  record({
    viewport: viewport.name,
    phase: phaseEmpty,
    control: "Open vs HUD overlap",
    ok: !boxesOverlap(hud, openBox, 1),
    note: boxesOverlap(hud, openBox, 1) ? "overlaps Plot/File pill" : "clear of pill",
  });
  await shot(page, `empty-desk-${viewport.name}`);

  const fileOnEmpty = await page.locator('[data-toggle-chrome="file"]').count();
  record({
    viewport: viewport.name,
    phase: phaseEmpty,
    control: "File on empty desk",
    ok: fileOnEmpty === 0,
    note: fileOnEmpty === 0 ? "no File button" : "File is still next to Plot",
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseEmpty,
    control: "Open",
    locator: openBtn,
    expect: async () => {
      const dialog = page.locator("[data-open-dialog]");
      const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
      const create = await page.locator("[data-create-dialog]").isVisible().catch(() => false);
      return { ok: shown && !create, note: shown ? "Open dialog lists PLTs" : "Open did not open its own dialog" };
    },
  });
  await shot(page, `empty-open-${viewport.name}`);
  await visible(page, "[data-open-cancel]").click().catch(() => {});
  await page.waitForTimeout(80);

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseEmpty,
    control: "Create Project",
    locator: createBtn,
    expect: async () => {
      const dialog = page.locator("[data-create-dialog]");
      const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
      const file = await page.locator(".file-popover:not([hidden])").isVisible().catch(() => false);
      return { ok: shown && !file, note: shown ? "Create Project dialog on the paper" : "Create Project opened File" };
    },
  });
  await shot(page, `empty-create-${viewport.name}`);

  const stamp = `${Date.now()}`.slice(-6);
  const job = `Audit${viewport.name}${stamp}`;
  const name = `Desk${viewport.name}${stamp}`;
  await page.locator("#job-folder").fill(job);
  await page.locator("#project-name").fill(name);
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseEmpty,
    control: "Create",
    locator: page.locator("#create"),
    expect: async () => {
      await page.waitForSelector("[data-empty-desk] [data-add-sheet], [data-desk='sheet']", { timeout: 8000 });
      const hasProject = await page.locator(".app.has-project").count();
      return { ok: hasProject > 0, note: hasProject ? "Project on desk" : "no project" };
    },
  });
  await shot(page, `after-create-${viewport.name}`);
  const addBox = await visibleBox(page.locator("[data-empty-desk]"));
  const hudAfter = await visibleBox(page.locator(".sheet-tools"));
  record({
    viewport: viewport.name,
    phase: "after create",
    control: "Add Sheet vs HUD overlap",
    ok: !boxesOverlap(hudAfter, addBox, 1),
    note: boxesOverlap(hudAfter, addBox, 1) ? "overlaps Plot/File pill" : "clear of pill",
  });
  await assertNoPageScroll(page, viewport.name, "after create");

  const phaseProject = "project, no sheet";
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseProject,
    control: "File",
    locator: visible(page, '[data-toggle-chrome="file"]'),
    expect: () => popoverOnScreen(page, ".file-popover"),
  });
  for (const [control, selector] of [
    ["Save", "#save-plot"],
    ["Rename", "#rename-save"],
    ["Open another", "[data-open-another]"],
    ["Issue", "#print-set"],
  ]) {
    await ensureOpen(page, '[data-toggle-chrome="file"]', ".file-popover");
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseProject,
      control,
      locator: visible(page, selector),
      expect: async () => {
        if (control === "Issue") {
          const dialog = page.locator("[data-print-dialog], #print-set-title");
          const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
          if (shown) {
            await visible(page, "[data-print-cancel]").click().catch(() => {});
          }
          return { ok: shown, note: shown ? "Issue dialog" : "no Issue dialog" };
        }
        if (control === "Open another") {
          const dialog = page.locator("[data-open-dialog]");
          const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
          const create = await page.locator("[data-create-dialog]").isVisible().catch(() => false);
          if (shown) {
            await visible(page, "[data-open-cancel]").click().catch(() => {});
          }
          return { ok: shown && !create, note: shown ? "Open dialog lists PLTs" : "no Open dialog" };
        }
        const toast = await page.locator(".toast").textContent().catch(() => "");
        return { ok: true, note: toast || "clicked" };
      },
    });
  }

  const stencilToggle = visible(page, '[data-toggle-chrome="stencil"]');
  if ((await stencilToggle.count()) > 0) {
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseProject,
      control: "Stencil",
      locator: stencilToggle,
      expect: async () => {
        const rail = page.locator("[data-stencil]");
        const shown = await rail.isVisible();
        return { ok: shown, note: shown ? "Stencil rail" : "no Stencil" };
      },
    });
    if (await page.locator("[data-stencil]").isVisible()) {
      await clickControl(page, {
        viewport: viewport.name,
        phase: phaseProject,
        control: "Stencil · Close",
        locator: visible(page, ".stencil-close, .stencil-backdrop"),
        expect: async () => {
          const open = await page.locator(".app.stencil-open").count();
          return { ok: open === 0, note: open === 0 ? "Stencil closed" : "still open" };
        },
      });
    }
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseProject,
    control: "Add Sheet",
    locator: visible(page, "[data-empty-desk] [data-add-sheet], .sheet-tab-add"),
    expect: async () => {
      await page.waitForSelector("[data-desk='sheet']", { timeout: 8000 });
      return { ok: true, note: "Sheet on desk" };
    },
  });
  await shot(page, `after-sheet-${viewport.name}`);

  const phaseSheet = "sheet";
  if ((await page.locator("[data-desk='sheet']").count()) === 0) {
    record({ viewport: viewport.name, phase: phaseSheet, control: "Sheet desk", ok: false, note: "never reached a Sheet" });
    await assertNoPageScroll(page, viewport.name, phaseSheet);
    await context.close();
    return;
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Select",
    locator: visible(page, '[data-desk-tool="select"]'),
    expect: async () => {
      const pressed = await page.locator('[data-desk-tool="select"]').getAttribute("aria-pressed");
      return { ok: pressed === "true", note: `aria-pressed=${pressed}` };
    },
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Draw",
    locator: visible(page, '[data-toggle-chrome="draw"]'),
    expect: () => popoverOnScreen(page, ".draw-popover"),
  });
  const drawTools = [
    "line",
    "arrow",
    "polyline",
    "polygon",
    "rectangle",
    "circle",
    "arc",
    "pen",
    "freehand",
    "cloud",
    "text",
    "callout",
  ];
  for (const tool of drawTools) {
    await ensureOpen(page, '[data-toggle-chrome="draw"]', ".draw-popover");
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: `Draw · ${tool}`,
      locator: visible(page, `.draw-popover [data-desk-tool="${tool}"]`),
      expect: async () => {
        const toast = await page.locator(".toast").textContent().catch(() => "");
        const pressed = await page.locator(`[data-desk-tool="${tool}"]`).first().getAttribute("aria-pressed");
        return { ok: pressed === "true" || Boolean(toast), note: toast || `aria-pressed=${pressed}` };
      },
    });
  }
  if ((await visible(page, '[data-desk-tool="select"]').count()) > 0) {
    await visible(page, '[data-desk-tool="select"]').click();
    await page.waitForTimeout(60);
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Notes",
    locator: await visibleOrInMore(page, "[data-add-notes], [data-toggle-chrome='notes']"),
    expect: async () => {
      await page.waitForTimeout(200);
      const opened = await popoverOnScreen(page, ".notes-popover");
      if (opened.ok) {
        return opened;
      }
      const openedNow = await ensureOpen(page, '[data-toggle-chrome="notes"]', ".notes-popover");
      return openedNow
        ? await popoverOnScreen(page, ".notes-popover")
        : { ok: false, note: "Notes did not open" };
    },
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Layers",
    locator: await visibleOrInMore(page, "[data-toggle-chrome='layers']"),
    expect: () => popoverOnScreen(page, ".layers-palette"),
  });
  await ensureOpen(page, '[data-toggle-chrome="layers"]', ".layers-palette");
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Layers · eye",
    locator: visible(page, ".layer-eye"),
    expect: async () => {
      await page.waitForTimeout(200);
      await ensureOpen(page, '[data-toggle-chrome="layers"]', ".layers-palette");
      const pressed = await visible(page, ".layer-eye").first().getAttribute("aria-pressed");
      return { ok: pressed === "true", note: `aria-pressed=${pressed}` };
    },
  });
  await ensureOpen(page, '[data-toggle-chrome="layers"]', ".layers-palette");
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Layers · lock",
    locator: visible(page, ".layer-lock"),
    expect: async () => {
      await page.waitForTimeout(200);
      await ensureOpen(page, '[data-toggle-chrome="layers"]', ".layers-palette");
      const pressed = await visible(page, ".layer-lock").first().getAttribute("aria-pressed");
      return { ok: pressed === "true", note: `aria-pressed=${pressed}` };
    },
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Stencil",
    locator: visible(page, "[data-toggle-chrome='stencil']"),
    expect: async () => {
      const rail = page.locator("[data-stencil]");
      const visible = await rail.isVisible();
      return { ok: visible, note: visible ? "Stencil rail" : "no Stencil" };
    },
  });
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Stencil · block",
    locator: visible(page, "[data-block-id]"),
    expect: async () => {
      await page.waitForTimeout(200);
      const toast = await page.locator(".toast").textContent().catch(() => "");
      const closed = (await page.locator(".app.stencil-open").count()) === 0;
      const pressed = await page.locator("[data-block-id][aria-pressed='true']").count();
      return {
        ok: closed || pressed > 0 || /Viewport|Block/i.test(toast ?? ""),
        note: toast || (closed ? "Stencil closed after pick" : `pressed=${pressed}`),
      };
    },
  });
  if ((await page.locator(".app.stencil-open").count()) > 0) {
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: "Stencil · Close",
      locator: visible(page, ".stencil-close, .stencil-backdrop"),
      expect: async () => {
        const open = await page.locator(".app.stencil-open").count();
        return { ok: open === 0, note: open === 0 ? "Stencil closed" : "still open" };
      },
    });
  } else {
    record({
      viewport: viewport.name,
      phase: phaseSheet,
      control: "Stencil · Close",
      ok: true,
      note: "already closed after pick",
    });
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Sheets",
    locator: await visibleOrInMore(page, "[data-toggle-chrome='sheets']"),
    expect: () => popoverOnScreen(page, ".sheet-popover"),
  });

  const moreOpened = await ensureOpen(page, '[data-toggle-chrome="more"]', ".more-popover");
  record({
    viewport: viewport.name,
    phase: phaseSheet,
    control: "More",
    ...(moreOpened ? await popoverOnScreen(page, ".more-popover") : { ok: false, note: "More did not open" }),
  });
  const moreItems = [
    ["Erase", '[data-desk-tool="erase"]'],
    ["Trim", '[data-desk-tool="trim"]'],
    ["Group", "[data-group-pick]"],
    ["Ungroup", "[data-ungroup-pick]"],
    ["Duplicate", "[data-duplicate-sheet]"],
  ];
  for (const [control, selector] of moreItems) {
    await ensureOpen(page, '[data-toggle-chrome="more"]', ".more-popover");
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: `More · ${control}`,
      locator: visible(page, `.more-popover ${selector}, ${selector}`),
      allowDisabled: control === "Group" || control === "Ungroup",
      expect:
        control === "Duplicate"
          ? async () => {
              const dialog = page.locator("[data-duplicate-dialog]");
              const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
              if (shown) {
                await visible(page, "[data-duplicate-cancel]").click().catch(() => {});
              }
              return { ok: shown, note: shown ? "Duplicate dialog" : "no dialog" };
            }
          : async () => {
              const toast = await page.locator(".toast").textContent().catch(() => "");
              return { ok: true, note: toast || "clicked" };
            },
    });
  }

  await ensureOpen(page, '[data-toggle-chrome="more"]', ".more-popover");
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Schedules",
    locator: visible(page, "[data-toggle-chrome='schedules']"),
    expect: () => popoverOnScreen(page, ".schedules-popover"),
  });
  for (const kind of ["camera", "door", "patching"]) {
    await ensureOpen(page, '[data-toggle-chrome="schedules"]', ".schedules-popover");
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: `Schedules · ${kind}`,
      locator: visible(page, `[data-open-schedule="${kind}"]`),
      expect: async () => {
        const dock = page.locator(".schedule-dock");
        const shown = (await dock.count()) > 0 && (await dock.first().isVisible());
        return { ok: shown, note: shown ? "schedule dock" : "no dock" };
      },
    });
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "File",
    locator: visible(page, '[data-toggle-chrome="file"]'),
    expect: () => popoverOnScreen(page, ".file-popover"),
  });
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Issue",
    locator: visible(page, "#print-set"),
    expect: async () => {
      const dialog = page.locator("[data-print-dialog], #print-set-title");
      const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
      if (shown) {
        await visible(page, "[data-print-cancel]").click().catch(() => {});
      }
      return { ok: shown, note: shown ? "Issue dialog" : "no Issue dialog" };
    },
  });

  const addSheet = visible(page, ".sheet-tab-add");
  if ((await addSheet.count()) > 0) {
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: "Add Sheet",
      locator: addSheet,
      expect: async () => ({ ok: true, note: "clicked" }),
    });
  }

  await assertNoPageScroll(page, viewport.name, phaseSheet);
  await shot(page, `sheet-final-${viewport.name}`);
  await context.close();
}

async function main() {
  const server = await startWalkServer();
  BASE = server.baseUrl;
  const browser = await chromium.launch({ channel: "chrome", headless: true }).catch(() =>
    chromium.launch({ headless: true }),
  );
  try {
    for (const viewport of VIEWPORTS) {
      try {
        await auditViewport(browser, viewport);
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
    await server.stop();
  }
  mkdirSync(ARTIFACT_DIR, { recursive: true });
  const logPath = path.join(ARTIFACT_DIR, "kal-485-click-log.json");
  writeFileSync(logPath, JSON.stringify({ failed, log }, null, 2));
  const md = [
    "# KAL-485 click log",
    "",
    failed ? "Result: FAIL" : "Result: clean pass",
    "",
    "| Viewport | Phase | Control | Result | Note |",
    "| --- | --- | --- | --- | --- |",
    ...log.map((row) => `| ${row.viewport} | ${row.phase} | ${row.control} | ${row.ok ? "OK" : "FAIL"} | ${row.note ?? ""} |`),
    "",
  ].join("\n");
  writeFileSync(path.join(ARTIFACT_DIR, "kal-485-click-log.md"), md);
  console.log(`\nWrote ${logPath}`);
  if (failed) {
    process.exit(1);
  }
}

await main();
