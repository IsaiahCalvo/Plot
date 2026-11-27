import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { afterEach, describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";
import { focusLength, resetCalibrateFocus } from "../src/sheet/calibrate-focus.ts";
import { calibrateFormHtml } from "../src/sheet/calibrate-form.ts";
import { calibrate, clearCalibrate, type CalibrateSession } from "../src/sheet/calibrate-ui.ts";
import { renderWalkReviewHtml } from "../src/sheet/walk-review.ts";
import { saveState } from "../src/shell/contracts.ts";
import { renderSaveStateHtml, saveDetailsShown, setSaveDetailsOpen } from "../src/shell/title-bar.ts";

async function tinyPdf(): Promise<Uint8Array> {
  const made = await PDFDocument.create();
  made.addPage([1224, 792]).drawText("Plan", { x: 72, y: 700, size: 18 });
  return made.save();
}

async function makeWalk(items: readonly Record<string, unknown>[], pageId = "P1", nativePageId = "page-1"): Promise<ReturnType<typeof readWalkFile>> {
  const pkg = {
    format: "kalvoe.job",
    version: 1,
    sourceApp: "walkthru",
    exportedAt: "2026-11-26T12:00:00Z",
    job: { suiteJobId: "walk-1", name: "South Amboy QA", source: { app: "walkthru", nativeId: "walk-1" } },
    pages: [
      {
        pageId,
        file: "pages/plan.pdf",
        pageIndex: 0,
        widthPt: 1224,
        heightPt: 792,
        floor: "1",
        title: "east-first-floor",
        source: { app: "walkthru", nativeId: nativePageId },
      },
    ],
    items,
    annotations: [],
    media: [],
  };
  return readWalkFile(zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "pages/plan.pdf": await tinyPdf() }));
}

afterEach(() => {
  setSaveDetailsOpen(false);
  saveState.set("saved");
  clearCalibrate();
  resetCalibrateFocus();
});

describe("#598: walk import review lists auto-added discipline Sheets", () => {
  it("reports discipline/detail Sheets added alongside a walk import, and omits them when none are added", async () => {
    const start = newProjectDocument({ name: "From Walkthru" });

    // 1. First import: Camera adds a plan Sheet (B02) PLUS discipline/detail Sheets (G01, O01).
    const firstWalk = await makeWalk([
      {
        suiteId: "cam-1",
        tag: "C-1-01",
        library: { categoryName: "Cameras", typeName: "Verkada CD43" },
        pageId: "P1",
        position: { x: 0.4, y: 0.4 },
        mediaIds: [],
        source: { app: "walkthru", nativeId: "n-1" },
      },
    ]);
    const plan1 = await planWalkImport(start, firstWalk);
    const addedCodes1 = (plan1.addedSheets ?? []).map((s) => s.sheet);
    expect(addedCodes1).toContain("G01");
    expect(addedCodes1).toContain("O01");
    const html1 = renderWalkReviewHtml({ plan: plan1, source: "South Amboy QA" });
    expect(html1).toContain("Other Sheets added");
    for (const code of addedCodes1) expect(html1).toContain(code);

    // Apply first import so P1 is now already in the job.
    const afterFirst = plan1.actions.reduce((doc, action) => applyAction({ document: doc, action }), start);

    // 2. Second import on the same page with an Intercom: 0 new plan Sheets, but adds discipline Sheets (C01, L01).
    const secondWalk = await makeWalk([
      {
        suiteId: "cam-1",
        tag: "C-1-01",
        library: { categoryName: "Cameras", typeName: "Verkada CD43" },
        pageId: "P1",
        position: { x: 0.4, y: 0.4 },
        mediaIds: [],
        source: { app: "walkthru", nativeId: "n-1" },
      },
      {
        suiteId: "ic-1",
        tag: "IC-1-01",
        library: { categoryName: "Intercoms", typeName: "IC" },
        pageId: "P1",
        position: { x: 0.6, y: 0.5 },
        mediaIds: [],
        source: { app: "walkthru", nativeId: "n-2" },
      },
    ]);
    const plan2 = await planWalkImport(afterFirst, secondWalk);
    expect(plan2.pages.filter((p) => p.isNew)).toHaveLength(0);
    const addedCodes2 = (plan2.addedSheets ?? []).map((s) => s.sheet);
    expect(addedCodes2.length).toBeGreaterThan(0);
    expect(addedCodes2).toContain("L01");
    const html2 = renderWalkReviewHtml({ plan: plan2, source: "South Amboy QA" });
    // Must never misleadingly say "Adds 0 plan Sheets" while adding discipline sheets.
    expect(html2).not.toContain("Adds 0 plan Sheets");
    expect(html2).toContain("Other Sheets added");
    for (const extra of plan2.addedSheets ?? []) expect(html2).toContain(extra.sheet);

    // 3. Door-only import on a new page adds no discipline Sheets, so review keeps the clean plan-sheet summary.
    const doorWalk = await makeWalk(
      [
        {
          suiteId: "door-1",
          tag: "D-1-01",
          library: { categoryName: "Doors", typeName: "D" },
          pageId: "P2",
          position: { x: 0.5, y: 0.5 },
          mediaIds: [],
          source: { app: "walkthru", nativeId: "n-3" },
        },
      ],
      "P2",
      "page-2",
    );
    const plan3 = await planWalkImport(afterFirst, doorWalk);
    expect(plan3.addedSheets).toEqual([]);
    const html3 = renderWalkReviewHtml({ plan: plan3, source: "Door Walk" });
    expect(html3).toContain("Adds 1 plan Sheet and 1 device");
    expect(html3).not.toContain("Other Sheets added");
  });
});

describe("#601: green save dot opens Save status details and aria-controls matches DOM", () => {
  it("opens a titled Save status details dialog in the green Up to date state and omits aria-controls while closed", () => {
    saveState.set("saved");
    setSaveDetailsOpen(false);
    expect(saveDetailsShown()).toBe(false);
    const closed = renderSaveStateHtml();
    expect(closed).toContain('aria-expanded="false"');
    expect(closed).not.toContain('aria-controls="save-details"');
    expect(closed).not.toContain('id="save-details"');

    setSaveDetailsOpen(true);
    expect(saveDetailsShown()).toBe(true);
    const open = renderSaveStateHtml();
    expect(open).toContain('aria-expanded="true"');
    expect(open).toContain('aria-controls="save-details"');
    expect(open).toContain('id="save-details"');
    expect(open).toContain('role="dialog"');
    expect(open).toContain('aria-label="Save status details"');
    expect(open).toContain('aria-labelledby="save-details-title"');
    expect(open).toContain('<h2 class="save-details-title" id="save-details-title">Save status details</h2>');
    expect(open).toContain("data-save-close");
    expect(open).toContain('aria-label="Close"');
    expect(open).toContain('<span class="save-details-word">Up to date</span>');
    expect(open).toContain("Plot saves every change to the job file as you work.");
    expect(open).not.toContain("data-save-retry");
  });

  it("renders the same titled Save status details dialog across saving, failed, conflict, and readonly states", () => {
    setSaveDetailsOpen(true);

    saveState.set("saving");
    const saving = renderSaveStateHtml();
    expect(saving).toContain(">Save status details</h2>");
    expect(saving).toContain('<span class="save-details-word">Saving...</span>');
    expect(saving).toContain("save-spin");
    expect(saving).not.toContain("data-save-retry");

    saveState.set("failed");
    const failed = renderSaveStateHtml();
    expect(failed).toContain(">Save status details</h2>");
    expect(failed).toContain('<span class="save-details-word">Not saved</span>');
    expect(failed).toContain("save-dot is-failed");
    expect(failed).toContain("data-save-retry");

    saveState.set("conflict");
    const conflict = renderSaveStateHtml();
    expect(conflict).toContain(">Save status details</h2>");
    expect(conflict).toContain('<span class="save-details-word">Not saved</span>');
    expect(conflict).toContain("The job file changed in another window.");
    expect(conflict).not.toContain("data-save-retry");

    saveState.set("readonly");
    const readonly = renderSaveStateHtml();
    expect(readonly).toContain(">Save status details</h2>");
    expect(readonly).toContain('<span class="save-details-word">Read-only</span>');
    expect(readonly).toContain("This job is open in another tab.");
    expect(readonly).not.toContain("data-save-retry");
  });

  it("wires save-guard click and Escape handlers for chip toggle, close button, and outside click", async () => {
    const { readFileSync } = await import("node:fs");
    const guard = readFileSync("src/shell/save-guard.ts", "utf8");
    expect(guard).toContain('target?.closest("[data-save-close]")');
    expect(guard).toContain('target?.closest("[data-save-chip]")');
    expect(guard).toContain('!target?.closest(".save-details")');
    expect(guard).toContain('event.key !== "Escape" || !saveDetailsShown()');
  });
});

describe("#604: Set the scale focuses Length after the second click", () => {
  it("renders autofocus on the Length input and reclaims focus after pointerup steals it", async () => {
    const doc = applyAction({
      document: createProject({ name: "Scale Focus" }),
      action: { type: "createSheet", section: "B", buildingFloor: 1 },
    });
    const sheet = allSheets(doc).find((s) => s.id === "B1")!;
    const session: CalibrateSession = {
      sheetId: sheet.id,
      step: "length",
      a: { xIn: 1, yIn: 1 },
      b: { xIn: 5, yIn: 1 },
      length: "",
      error: "",
      applyKind: "thisPage",
      rangeFrom: "1",
      rangeTo: "1",
    };

    const html = calibrateFormHtml(sheet, session);
    expect(html).toMatch(/<input[^>]*data-calibrate-length[^>]*autofocus/);

    // Simulate pointerdown setting step="length", followed by pointerup stealing focus to the canvas.
    const savedWindow = globalThis.window;
    const savedDoc = globalThis.document;
    const listeners = new Map<string, Set<() => void>>();
    let active: unknown = null;
    const canvas = { closest: () => null };
    const input = {
      isConnected: true,
      value: "",
      closest: (sel: string) => (sel === "[data-calibrate-form]" ? {} : null),
      focus: () => {
        active = input;
      },
      setSelectionRange: () => {},
    };
    const root = { querySelector: <T extends Element>(sel: string) => (sel === "[data-calibrate-length]" ? (input as unknown as T) : null) };
    (globalThis as unknown as Record<string, unknown>).document = {
      get activeElement() {
        return active;
      },
    };
    (globalThis as unknown as Record<string, unknown>).window = {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      addEventListener: (type: string, fn: () => void) => {
        const set = listeners.get(type) ?? new Set();
        set.add(fn);
        listeners.set(type, set);
      },
      removeEventListener: (type: string, fn: () => void) => {
        listeners.get(type)?.delete(fn);
      },
    };
    try {
      calibrate.session = session;
      focusLength(root);
      expect(active).toBe(input);

      // Simulate pointerup stealing focus back to the sheet/canvas AFTER initial focus + 0ms tick.
      active = canvas;
      for (const fn of [...(listeners.get("pointerup") ?? [])]) fn();
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(active).toBe(input);
    } finally {
      (globalThis as unknown as Record<string, unknown>).window = savedWindow;
      (globalThis as unknown as Record<string, unknown>).document = savedDoc;
    }
  });
});
