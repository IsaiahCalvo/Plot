import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { clickFirst, dismissDialogs, onScreen, openerFor } from "./lib/chrome-doors.mjs";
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

/**
 * Press one control off the inventory and say what happened. The address is a
 * selector; whether it is sitting in the open, behind a split button's flyout, in
 * a collapsed rail or down a phone drawer is `clickFirst`'s problem, the same way
 * it is the job walk's. A control that is deliberately unwired is expected to be
 * disabled and to say why in its `title`, which is `allowDisabled`.
 */
async function clickControl(page, input) {
  const { viewport, phase, control, selector, expect: expectFn, allowDisabled = false, hover = null } = input;
  // While a command runs, the dock (and every tool face on it) is swapped for
  // the command bar, so a dock control can be missing until Done is pressed.
  if ((await page.locator(selector).count()) === 0 && !(await openerFor(page, selector))) {
    record({ viewport, phase, control, ok: false, note: "not in the DOM" });
    return false;
  }
  // A control inside a live dialog is part of the inventory too, so the dialog is
  // only cleared out of the way when it is standing between us and the control.
  if (!(await onScreen(page, selector))) {
    await dismissDialogs(page);
  }
  // Some controls show only while the pointer is on their row (a Layer's eye
  // and lock): open whatever door the row is behind, then point at it.
  if (hover) {
    for (let pass = 0; pass < 3 && !(await onScreen(page, hover)); pass += 1) {
      if (!(await openerFor(page, hover))) {
        break;
      }
      await page.locator("[data-walk-open]").first().click({ force: true, timeout: 4000 }).catch(() => {});
      await page.waitForTimeout(160);
    }
    await page.locator(`${hover} >> visible=true`).first().hover().catch(() => {});
  }
  const pressed = await clickFirst(page, selector, { keepDialogs: true });
  if (!pressed.ok) {
    const disabled = pressed.note.startsWith("disabled");
    if (disabled && allowDisabled) {
      const why = await page.locator(selector).first().getAttribute("title");
      record({ viewport, phase, control, ok: Boolean(why), note: why ? `disabled: ${why}` : "disabled with no reason" });
      return Boolean(why);
    }
    record({ viewport, phase, control, ok: false, note: pressed.note });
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

/** Sheets in the Project: each has a tab and a Sheets-pane row, so count ids. */
function sheetCount(page) {
  return page
    .locator("[data-open-sheet]")
    .evaluateAll((nodes) => new Set(nodes.map((n) => n.getAttribute("data-open-sheet"))).size);
}

/** The tab bar's + opens a small Add a Sheet card, every field filled in: press Add Sheet. */
async function confirmAddSheet(page, before) {
  const card = page.locator('[data-add-sheet-card] button[type="submit"] >> visible=true');
  if ((await card.count()) > 0) {
    await card.first().click();
  }
  await page.waitForTimeout(400);
  const after = await sheetCount(page);
  return { ok: after === before + 1, note: `${before} → ${after} Sheets` };
}

/** The tool the desk has armed, which it says on the desk itself. */
async function armedTool(page) {
  return (await page.locator("[data-desk]").first().getAttribute("data-tool").catch(() => null)) ?? "";
}

/**
 * A surface a control opens — a flyout, a rail pane, a phone drawer, a dock — is
 * on screen when it is showing, big enough to read, and inside the window rather
 * than half off the edge. Version 1's question, whether the popover escaped the
 * HUD pill, has no version 2 answer: there is no pill for it to escape.
 */
async function surfaceOnScreen(page, selector) {
  const surface = page.locator(`${selector}:not([hidden])`).first();
  if ((await surface.count()) === 0 || !(await surface.isVisible())) {
    return { ok: false, note: "did not open" };
  }
  const box = await surface.boundingBox();
  if (!box) {
    return { ok: false, note: "no bounding box" };
  }
  const size = await page.viewportSize();
  // A scrolling pane is allowed to be taller than the room it is in, so what has
  // to be on screen is the top of it: where it starts, and enough of it to read.
  const inside =
    box.x >= -1 &&
    box.y >= -1 &&
    box.x + box.width <= size.width + 1 &&
    box.y + Math.min(box.height, 48) <= size.height + 1;
  const ok = inside && box.width > 40 && box.height > 24;
  return {
    ok,
    note: `${Math.round(box.width)}x${Math.round(box.height)}@${Math.round(box.x)},${Math.round(box.y)}${inside ? "" : " off screen"}`,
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
    selector: "[data-empty-open]",
    expect: async () => {
      const dialog = page.locator("[data-open-dialog]");
      const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
      const create = await page.locator("[data-create-dialog]").isVisible().catch(() => false);
      return { ok: shown && !create, note: shown ? "Open dialog lists PLTs" : "Open did not open its own dialog" };
    },
  });
  await shot(page, `empty-open-${viewport.name}`);
  await clickFirst(page, "[data-open-cancel]");

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseEmpty,
    control: "Create Project",
    selector: "[data-empty-create]",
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
    selector: "#create",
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

  // A new Project opens on its first Sheet, B01 (35b1ad3), so this phase is
  // a Project with one Sheet, not one with none.
  const phaseProject = "project, one sheet";
  const phone = viewport.width < 768;
  const fileSurface = phone ? '.phone-drawer[data-phone-drawer="file"]' : ".file-popover";
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseProject,
    control: "File",
    selector: phone ? '[data-phone-stop="file"]' : '[data-toggle-chrome="file"]',
    expect: () => surfaceOnScreen(page, fileSurface),
  });
  for (const [control, selector] of [
    ["Save", "#save-plot"],
    ["Rename", phone ? '[data-forward="[data-menu-rename]"]' : "[data-menu-rename]"],
    ["Open another", "[data-open-another]"],
    ["Issue", "#print-set"],
  ]) {
    // Issue is a row of Share's menu (KAL-1071).
    if (control === "Issue") await clickFirst(page, '[data-head-menu="share"]');
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseProject,
      control,
      selector,
      expect: async () => {
        if (control === "Issue") {
          const dialog = page.locator("[data-print-dialog], #print-set-title");
          const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
          if (shown) {
            await clickFirst(page, "[data-print-cancel]");
          }
          return { ok: shown, note: shown ? "Issue dialog" : "no Issue dialog" };
        }
        if (control === "Open another") {
          const dialog = page.locator("[data-open-dialog]");
          const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
          const create = await page.locator("[data-create-dialog]").isVisible().catch(() => false);
          if (shown) {
            await clickFirst(page, "[data-open-cancel]");
          }
          return { ok: shown && !create, note: shown ? "Open dialog lists PLTs" : "no Open dialog" };
        }
        const toast = await page.locator(".toast").textContent().catch(() => "");
        if (control === "Rename") {
          // Rename opens Project settings with the name picked.
          await page.waitForTimeout(400);
          const at = await page.evaluate(() => document.activeElement?.getAttribute("data-pp-edit") ?? "");
          await page.keyboard.press("Escape");
          return { ok: at === "project-name", note: at === "project-name" ? "the name is picked" : "the caret is not in the name" };
        }
        return { ok: true, note: toast || "clicked" };
      },
    });
  }

  const sheetsBefore = await sheetCount(page);
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseProject,
    control: "Add Sheet",
    selector: "[data-add-sheet]",
    expect: () => confirmAddSheet(page, sheetsBefore),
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
    selector: '[data-desk-tool="select"]',
    expect: async () => ({ ok: (await armedTool(page)) === "select", note: `armed=${await armedTool(page)}` }),
  });

  // Rayon's dock (471f892): on a laptop the draw tools sit in 2 x 2 groups
  // with a caret that opens each group's menu; on a phone they are tiles in
  // the Tools drawer.
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Draw",
    selector: phone ? '[data-phone-stop="tools"]' : '[data-flyout="g-shapes"]',
    expect: () =>
      surfaceOnScreen(page, phone ? '[data-phone-drawer="tools"]' : '[data-dock-group="g-shapes"] .popover.flyout'),
  });
  // The phone's site kit is a short list (phone-bar.ts PHONE_TOOLS); the
  // others are desk only, so the phone presses only the ones it offers.
  const phoneTools = ["line", "pen", "cloud", "text", "callout"];
  const drawTools = ["line", "arrow", "polyline", "polygon", "rectangle", "circle", "arc", "pen", "cloud", "text", "callout"];
  for (const tool of drawTools.filter((item) => !phone || phoneTools.includes(item))) {
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: `Draw · ${tool}`,
      selector: `[data-desk-tool="${tool}"]`,
      expect: async () => {
        const armed = await armedTool(page);
        return { ok: armed === tool, note: `armed=${armed}` };
      },
    });
  }
  await clickFirst(page, '[data-desk-tool="select"]');

  // One left panel, switched from the icon rail; on a phone the same panes are
  // tabs in the Layers drawer.
  const paneControl = (name) => (phone ? `[data-phone-pane="${name}"]` : `[data-left-panel="${name}"]`);
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Notes",
    selector: paneControl("notes"),
    expect: () => surfaceOnScreen(page, '[data-left-pane="notes"]'),
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Layers",
    selector: paneControl("layers"),
    expect: () => surfaceOnScreen(page, '[data-left-pane="layers"]'),
  });
  // A row's eye and lock show while the pointer is on the row, Rayon's way.
  const firstRow = '[data-left-pane="layers"] [data-layer-id]';
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Layers · eye",
    selector: "[data-layer-hide]",
    hover: firstRow,
    expect: async () => {
      await page.waitForTimeout(200);
      const pressed = await page.locator("[data-layer-hide]").first().getAttribute("aria-pressed");
      return { ok: pressed === "true", note: `hidden=${pressed}` };
    },
  });
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Layers · lock",
    selector: "[data-layer-lock]",
    hover: firstRow,
    expect: async () => {
      await page.waitForTimeout(200);
      const pressed = await page.locator("[data-layer-lock]").first().getAttribute("aria-pressed");
      return { ok: pressed === "true", note: `locked=${pressed}` };
    },
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Stencil",
    selector: phone ? '[data-phone-stop="stencil"]' : '.icon-rail [data-left-panel="stencil"]',
    expect: () => surfaceOnScreen(page, "[data-stencil]"),
  });

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Stencil · block",
    selector: "[data-block-id]",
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
  await page.keyboard.press("Escape");
  // The Stencil closes from the same press that opened it. A phone puts its
  // drawer away by itself after a pick, so it is only pressed while it is up.
  const stencilShut = () =>
    page.evaluate(() => {
      const frame = document.querySelector("[data-app-frame]");
      if (!frame) {
        return false;
      }
      return frame.classList.contains("is-phone")
        ? (frame.getAttribute("data-phone-open") ?? "") !== "stencil"
        : !frame.classList.contains("is-left-open") || frame.getAttribute("data-open-pane") !== "stencil";
    });
  if (await stencilShut()) {
    record({ viewport: viewport.name, phase: phaseSheet, control: "Stencil · Close", ok: true, note: "closed itself after the pick" });
  } else {
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: "Stencil · Close",
      selector: phone ? '[data-phone-stop="stencil"]' : '.icon-rail [data-left-panel="stencil"]',
      expect: async () => {
        const shut = await stencilShut();
        return { ok: shut, note: shut ? "Stencil closed" : "still open" };
      },
    });
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Sheets",
    selector: phone ? '[data-phone-stop="sheets"]' : '[data-left-panel="sheets"]',
    expect: () => surfaceOnScreen(page, '[data-left-pane="sheets"]'),
  });

  // The Modify verbs are the dock's Modify and Edit groups on a laptop, each
  // with a caret menu. The phone keeps Erase in its Tools drawer; Trim, Group,
  // Ungroup and the rest are desk only (phone-bar.ts DESK_ONLY).
  if (!phone) {
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: "More",
      selector: '[data-flyout="g-modify"]',
      expect: () => surfaceOnScreen(page, '[data-dock-group="g-modify"] .popover.flyout'),
    });
  }
  const moreItems = [
    ["Erase", '[data-desk-tool="erase"]', true],
    ["Trim", '[data-desk-tool="trim"]', false],
    ["Group", "[data-group-pick]", false],
    ["Ungroup", "[data-ungroup-pick]", false],
    ["Duplicate", "[data-duplicate-sheet]", true],
  ];
  for (const [control, selector] of moreItems.filter((item) => !phone || item[2])) {
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: `More · ${control}`,
      selector,
      allowDisabled: control === "Group" || control === "Ungroup",
      expect:
        control === "Duplicate"
          ? async () => {
              const dialog = page.locator("[data-duplicate-dialog]");
              const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
              if (shown) {
                await clickFirst(page, "[data-duplicate-cancel]");
              }
              return { ok: shown, note: shown ? "Duplicate dialog" : "no dialog" };
            }
          : control === "Erase" || control === "Trim"
            ? async () => {
                const armed = await armedTool(page);
                return { ok: armed === selector.match(/"(\w+)"/)[1], note: `armed=${armed}` };
              }
            : async () => {
                const toast = await page.locator(".toast").textContent().catch(() => "");
                return { ok: true, note: toast || "clicked" };
              },
    });
  }
  await clickFirst(page, '[data-desk-tool="select"]');

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Schedules",
    selector: paneControl("schedules"),
    expect: () => surfaceOnScreen(page, '[data-left-pane="schedules"]'),
  });
  for (const kind of ["camera", "door", "patching"]) {
    await clickControl(page, {
      viewport: viewport.name,
      phase: phaseSheet,
      control: `Schedules · ${kind}`,
      selector: `[data-open-schedule="${kind}"]`,
      expect: async () => {
        const shown = await surfaceOnScreen(page, ".schedule-dock");
        await clickFirst(page, "[data-close-schedule]");
        return shown;
      },
    });
  }

  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "File",
    selector: phone ? '[data-phone-stop="file"]' : '[data-toggle-chrome="file"]',
    expect: () => surfaceOnScreen(page, fileSurface),
  });
  await clickFirst(page, '[data-head-menu="share"]');
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Issue",
    selector: "#print-set",
    expect: async () => {
      const dialog = page.locator("[data-print-dialog], #print-set-title");
      const shown = (await dialog.count()) > 0 && (await dialog.first().isVisible());
      if (shown) {
        await clickFirst(page, "[data-print-cancel]");
      }
      return { ok: shown, note: shown ? "Issue dialog" : "no Issue dialog" };
    },
  });

  const sheetsNow = await sheetCount(page);
  await clickControl(page, {
    viewport: viewport.name,
    phase: phaseSheet,
    control: "Add Sheet",
    selector: "[data-add-sheet]",
    expect: () => confirmAddSheet(page, sheetsNow),
  });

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
