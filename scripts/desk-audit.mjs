import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.PLOT_AUDIT_URL ?? "http://127.0.0.1:5173";
const ARTIFACT_DIR = process.env.PLOT_AUDIT_DIR ?? "/opt/cursor/artifacts";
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
  await target.click();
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
  const hud = await page.locator(".sheet-tools").boundingBox();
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
  await page.screenshot({ path: file, fullPage: false });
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

  const hud = await page.locator(".sheet-tools").boundingBox();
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

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseEmpty,
    control: "File",
    locator: page.locator('[data-toggle-chrome="file"]'),
    expect: () => popoverOnScreen(page, ".file-popover"),
  });
  await shot(page, `empty-file-${viewport.name}`);

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseEmpty,
    control: "Open (File menu)",
    locator: page.locator("#list-plots"),
    expect: async () => {
      const toast = await page.locator(".toast").textContent().catch(() => "");
      const job = page.locator("#job-folder");
      const visible = await job.isVisible();
      return { ok: visible, note: toast || "File form still up" };
    },
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseEmpty,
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
    phase: phaseEmpty,
    control: "Create (File menu)",
    locator: page.locator("#create"),
    expect: async () => {
      await page.waitForSelector("[data-empty-desk] [data-add-sheet], [data-desk='sheet']", { timeout: 8000 });
      const hasProject = await page.locator(".app.has-project").count();
      return { ok: hasProject > 0, note: hasProject ? "Project on desk" : "no project" };
    },
  });
  await shot(page, `after-create-${viewport.name}`);
  await assertNoPageScroll(page, viewport.name, "after create");

  const phaseProject = "project, no sheet";
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseProject,
    control: "File",
    locator: page.locator('[data-toggle-chrome="file"]'),
    expect: () => popoverOnScreen(page, ".file-popover"),
  });
  for (const [control, selector] of [
    ["Save", "#save-plot"],
    ["Rename", "#rename-save"],
    ["Issue", "#print-set"],
    ["Open", "#list-plots"],
  ]) {
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseProject,
      control,
      locator: page.locator(selector),
      expect: async () => {
        if (control === "Issue") {
          const dialog = page.locator("[data-print-dialog], #print-set-title");
          const visible = (await dialog.count()) > 0 && (await dialog.first().isVisible());
          if (visible) {
            await page.locator("[data-print-cancel]").click().catch(() => {});
          }
          return { ok: visible, note: visible ? "Issue dialog" : "no Issue dialog" };
        }
        const toast = await page.locator(".toast").textContent().catch(() => "");
        return { ok: true, note: toast || "clicked" };
      },
    });
    if (control !== "Issue") {
      await page.locator('[data-toggle-chrome="file"]').click().catch(() => {});
      await page.waitForTimeout(60);
    }
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseProject,
    control: "Add Sheet",
    locator: page.locator("[data-add-sheet]").first(),
    expect: async () => {
      await page.waitForSelector("[data-desk='sheet']", { timeout: 8000 });
      return { ok: true, note: "Sheet on desk" };
    },
  });
  await shot(page, `after-sheet-${viewport.name}`);

  const phaseSheet = "sheet";
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Select",
    locator: page.locator('[data-desk-tool="select"]'),
    expect: async () => {
      const pressed = await page.locator('[data-desk-tool="select"]').getAttribute("aria-pressed");
      return { ok: pressed === "true", note: `aria-pressed=${pressed}` };
    },
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Draw",
    locator: page.locator('[data-toggle-chrome="draw"]'),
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
    if (!(await page.locator(".draw-popover:not([hidden])").isVisible())) {
      await page.locator('[data-toggle-chrome="draw"]').click();
      await page.waitForTimeout(60);
    }
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: `Draw · ${tool}`,
      locator: page.locator(`.draw-popover [data-desk-tool="${tool}"]`),
      expect: async () => {
        const toast = await page.locator(".toast").textContent().catch(() => "");
        const pressed = await page.locator(`[data-desk-tool="${tool}"]`).first().getAttribute("aria-pressed");
        return { ok: pressed === "true" || Boolean(toast), note: toast || `aria-pressed=${pressed}` };
      },
    });
  }
  await page.locator('[data-desk-tool="select"]').click();
  await page.waitForTimeout(60);

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Notes",
    locator: page.locator("[data-add-notes], [data-toggle-chrome='notes']").first(),
    expect: async () => {
      await page.waitForTimeout(200);
      const menu = page.locator("[data-toggle-chrome='notes']");
      const popover = page.locator(".notes-popover:not([hidden])");
      const added = (await menu.count()) > 0;
      const open = (await popover.count()) > 0 && (await popover.isVisible());
      return { ok: added || open, note: open ? "Notes menu" : added ? "Notes added" : "no Notes" };
    },
  });
  if ((await page.locator("[data-toggle-chrome='notes']").count()) > 0) {
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: "Notes menu",
      locator: page.locator("[data-toggle-chrome='notes']"),
      expect: () => popoverOnScreen(page, ".notes-popover"),
    });
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Layers",
    locator: page.locator("[data-toggle-chrome='layers']"),
    expect: () => popoverOnScreen(page, ".layers-palette"),
  });
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Layers · eye",
    locator: page.locator(".layer-eye").first(),
    expect: async () => {
      const pressed = await page.locator(".layer-eye").first().getAttribute("aria-pressed");
      return { ok: true, note: `aria-pressed=${pressed}` };
    },
  });
  await page.locator("[data-toggle-chrome='layers']").click().catch(() => {});
  await page.waitForTimeout(80);
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Layers · lock",
    locator: page.locator(".layer-lock").first(),
    expect: async () => {
      const pressed = await page.locator(".layer-lock").first().getAttribute("aria-pressed");
      return { ok: true, note: `aria-pressed=${pressed}` };
    },
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Stencil",
    locator: page.locator("[data-toggle-chrome='stencil']").first(),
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
    locator: page.locator("[data-block-id]").first(),
    expect: async () => {
      const pressed = await page.locator("[data-block-id]").first().getAttribute("aria-pressed");
      return { ok: pressed === "true", note: `aria-pressed=${pressed}` };
    },
  });
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Stencil · Close",
    locator: page.locator(".stencil-close, .stencil-backdrop").first(),
    expect: async () => {
      const open = await page.locator(".app.stencil-open").count();
      return { ok: open === 0, note: open === 0 ? "Stencil closed" : "still open" };
    },
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Sheets",
    locator: page.locator("[data-toggle-chrome='sheets']"),
    expect: () => popoverOnScreen(page, ".sheet-popover"),
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "More",
    locator: page.locator("[data-toggle-chrome='more']"),
    expect: () => popoverOnScreen(page, ".more-popover"),
  });
  const moreItems = [
    ["Erase", '[data-desk-tool="erase"]'],
    ["Trim", '[data-desk-tool="trim"]'],
    ["Group", "[data-group-pick]"],
    ["Ungroup", "[data-ungroup-pick]"],
    ["Duplicate", "[data-duplicate-sheet]"],
  ];
  for (const [control, selector] of moreItems) {
    if (!(await page.locator(".more-popover:not([hidden])").isVisible())) {
      await page.locator("[data-toggle-chrome='more']").click();
      await page.waitForTimeout(60);
    }
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: `More · ${control}`,
      locator: page.locator(`.more-popover ${selector}, ${selector}`).first(),
      allowDisabled: control === "Group" || control === "Ungroup",
      expect:
        control === "Duplicate"
          ? async () => {
              const dialog = page.locator("[data-duplicate-dialog]");
              const visible = (await dialog.count()) > 0 && (await dialog.first().isVisible());
              if (visible) {
                await page.locator("[data-duplicate-cancel]").click().catch(() => {});
              }
              return { ok: visible, note: visible ? "Duplicate dialog" : "no dialog" };
            }
          : async () => {
              const toast = await page.locator(".toast").textContent().catch(() => "");
              return { ok: true, note: toast || "clicked" };
            },
    });
  }

  if (!(await page.locator(".more-popover:not([hidden])").isVisible())) {
    await page.locator("[data-toggle-chrome='more']").click();
    await page.waitForTimeout(60);
  }
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Schedules",
    locator: page.locator("[data-toggle-chrome='schedules']"),
    expect: () => popoverOnScreen(page, ".schedules-popover"),
  });
  for (const kind of ["camera", "door", "patching"]) {
    if (!(await page.locator(".schedules-popover:not([hidden])").isVisible())) {
      await page.locator("[data-toggle-chrome='schedules']").click();
      await page.waitForTimeout(60);
    }
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: `Schedules · ${kind}`,
      locator: page.locator(`[data-open-schedule="${kind}"]`),
      expect: async () => {
        const dock = page.locator(".schedule-dock");
        const visible = (await dock.count()) > 0 && (await dock.first().isVisible());
        return { ok: visible, note: visible ? "schedule dock" : "no dock" };
      },
    });
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "File",
    locator: page.locator('[data-toggle-chrome="file"]'),
    expect: () => popoverOnScreen(page, ".file-popover"),
  });
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Issue",
    locator: page.locator("#print-set"),
    expect: async () => {
      const dialog = page.locator("[data-print-dialog], #print-set-title");
      const visible = (await dialog.count()) > 0 && (await dialog.first().isVisible());
      if (visible) {
        await page.locator("[data-print-cancel]").click().catch(() => {});
      }
      return { ok: visible, note: visible ? "Issue dialog" : "no Issue dialog" };
    },
  });

  const addSheet = page.locator(".sheet-tab-add, [data-add-sheet]").first();
  if ((await addSheet.count()) > 0 && (await addSheet.isVisible())) {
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
  const browser = await chromium.launch({ channel: "chrome", headless: true }).catch(() =>
    chromium.launch({ headless: true }),
  );
  try {
    for (const viewport of VIEWPORTS) {
      await auditViewport(browser, viewport);
    }
  } finally {
    await browser.close();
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
