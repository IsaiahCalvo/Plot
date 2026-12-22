import { describe, expect, it, vi } from "vitest";
import { applyAction } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { nextStep } from "../src/document/next-step.ts";
import { serializePatchingXlsx } from "../src/document/patching.ts";
import { readXlsxSheet } from "../src/document/xlsx.ts";
import { shortcutGroups, renderShortcutSheetHtml } from "../src/shell/shortcuts.ts";
import { renderPhoneFileDrawerHtml } from "../src/shell/phone-bar.ts";
import { renderScheduleHtml } from "../src/sheet/schedule-ui.ts";
import { inspectPdfBytes } from "../src/sheet/underlay-source.ts";
import { allSheets } from "../src/document/sheet.ts";
import { renderSheetTabsHtml } from "../src/shell/title-bar.ts";

const pdf = vi.hoisted(() => ({ getDocument: vi.fn(), destroy: vi.fn(async () => {}) }));
vi.mock("../src/sheet/pdfjs.ts", () => ({ pdfjs: pdf }));

describe("Plot Grok audit regressions", () => {
  const project = newProjectDocument({ name: "Audit job" });

  it("exports the grid's typed description and its Cable and Typical columns (#794)", async () => {
    const withCamera = applyAction({ document: project, action: { type: "dropDevice", blockId: "block-c", sheetId: "B1", xIn: 5, yIn: 5 } });
    const [header, row] = await readXlsxSheet(serializePatchingXlsx(withCamera));
    expect(header).toEqual(expect.arrayContaining(["Description", "Cable", "Typical"]));
    expect(row?.[header!.indexOf("Description")]).toBe("");
    expect(row?.[header!.indexOf("Cable")]).toBeTruthy();
    const withTypical = applyAction({ document: withCamera, action: { type: "addTypical", kind: "door", family: "A", id: "detail-a1" } });
    const cable = withTypical.cableTypes.find((type) => type.code === "L")!;
    const edited = {
      ...withTypical,
      devices: withTypical.devices.map((device) => ({
        ...device,
        description: "Lobby camera",
        cable: { kind: "list" as const, items: [{ cableTypeId: cable.id, count: 1 }] },
        typical: { kind: "ref" as const, typicalId: "detail-a1" },
      })),
    };
    const [, second] = await readXlsxSheet(serializePatchingXlsx(edited));
    expect(second?.[header!.indexOf("Description")]).toBe("Lobby camera");
    expect(second?.[header!.indexOf("Cable")]).toBe("L");
    expect(second?.[header!.indexOf("Typical")]).toBe("A1");
  });

  it("shows either the pending Excel edits or the matching status (#799)", () => {
    const input = { document: project, kind: "patching" as const, selectedDeviceId: null };
    const pending = renderScheduleHtml({ ...input, jobExcelEdits: true });
    expect(pending.match(/data-apply-job-patching/g)).toHaveLength(1);
    expect(pending).toContain("Apply Excel edits");
    expect(pending).not.toContain("Matches the plan");
    expect(renderScheduleHtml(input)).toContain("Matches the plan");
  });

  it("leaves the scale prompt on the active plan only (#801)", () => {
    const base = allSheets(project).find((sheet) => sheet.id === "B1")!;
    const plan = { ...base, viewport: { ...base.viewport, underlay: {} as NonNullable<typeof base.viewport.underlay>, drawingScale: "" } };
    const next = { ...plan, id: "B2" };
    const generated = { ...base, id: "G1", kind: "schedule" as const };
    const input = { sheets: [plan, next, generated], deviceCount: 3, closetCount: 1 };
    expect(nextStep({ ...input, openSheetId: "B1" })).toMatchObject({ kind: "scale", sheetId: "B1" });
    expect(nextStep({ ...input, openSheetId: "B2" })).toMatchObject({ kind: "scale", sheetId: "B2" });
    expect(nextStep({ ...input, openSheetId: "G1" })?.kind).toBe("issue");
  });

  it("names Page tabs and gives the current Page the tab stop (#795)", () => {
    const html = renderSheetTabsHtml({ document: project, selectedSheetId: "B1", busy: false });
    expect(html).toMatch(/role="tab" tabindex="0"[^>]*data-sheet-tab="B1"[^>]*aria-label="B01 /);
  });

  it("explains active-tool Finish separately from Repeat and names the schedule keys (#784)", () => {
    expect(shortcutGroups().flatMap((group) => group.rows)).toEqual(expect.arrayContaining([
      ["Repeat the last command in Select mode", "Enter or Space"],
      ["Go To Special", expect.stringMatching(/G.*F5/i)],
      ["Pick from list", expect.stringMatching(/↓/)],
      [expect.stringContaining("rename the open Page"), "F2"],
    ]));
    expect(renderShortcutSheetHtml()).toContain('tabindex="0" aria-label="Shortcut list"');
  });

  it.each([
    ["PasswordException", /password-protected/],
    ["InvalidPDFException", /can't read that PDF/],
  ])("describes %s and tears down the PDF task (#802)", async (name, message) => {
    pdf.destroy.mockClear();
    pdf.getDocument.mockImplementation(() => ({ promise: Promise.reject(Object.assign(new Error("Read failed"), { name })), destroy: pdf.destroy }));
    await expect(inspectPdfBytes({ bytes: new Uint8Array([1]), fileName: "Plan.pdf", mimeType: "application/pdf", page: 1 })).rejects.toThrow(message);
    expect(pdf.destroy).toHaveBeenCalledOnce();
  });

  it("gives phone users direct Camera, Patching and PDF actions (#803)", () => {
    const html = renderPhoneFileDrawerHtml({ document: project });
    expect(html).toContain('data-phone-schedule="camera"');
    expect(html).toContain('data-phone-schedule="patching"');
    expect(html).toContain("data-phone-export-pdf");
  });

  it("gives phone users a way to Settings from the File drawer (#814)", () => {
    expect(renderPhoneFileDrawerHtml({ document: project })).toContain("data-phone-settings");
  });
});

it("releases only the schedule grid whose host is removed (#789)", async () => {
  const { claimGridKeys, installGridKeys, releaseGridKeys } = await import("../src/sheet/schedule-grid-keys.ts");
  const doc = new EventTarget();
  const release = vi.fn();
  const host = { contains: () => false } as unknown as HTMLElement;
  const target = { host, sink: new EventTarget(), active: () => true, release } as unknown as Parameters<typeof installGridKeys>[0];
  vi.stubGlobal("window", { document: doc });
  vi.stubGlobal("Element", class {});
  vi.stubGlobal("Node", EventTarget);
  try {
    installGridKeys(target);
    releaseGridKeys({} as HTMLElement);
    doc.dispatchEvent(new Event("pointerdown"));
    expect(release).toHaveBeenCalledOnce();
    claimGridKeys(target);
    releaseGridKeys(host);
    doc.dispatchEvent(new Event("pointerdown"));
    expect(release).toHaveBeenCalledOnce();
  } finally {
    releaseGridKeys(host);
    Reflect.deleteProperty(globalThis, "__plotGridOutside");
    vi.unstubAllGlobals();
  }
});

it("starts a desk Tab walk at the active Page instead of Home (#795)", async () => {
  const { installTabStart } = await import("../src/shell/tab-start.ts");
  const control = (matches: boolean) => ({
    tabIndex: 0,
    closest: () => null,
    getBoundingClientRect: () => ({ width: 100, height: 32 }),
    matches: () => matches,
    focus: vi.fn(),
  });
  const home = control(false);
  const page = control(true);
  const desk = { dataset: { tool: "select", autoFocus: "" } };
  const addEventListener = vi.fn();
  vi.stubGlobal("window", { addEventListener });
  vi.stubGlobal("getComputedStyle", () => ({ visibility: "visible" }));
  vi.stubGlobal("document", {
    querySelector: (selector: string) => selector === "[data-app-frame]" ? { querySelectorAll: () => [home, page] } : desk,
    addEventListener: vi.fn(),
    body: {},
  });
  try {
    installTabStart();
    const key = addEventListener.mock.calls.find(([name]) => name === "keydown")?.[1];
    const preventDefault = vi.fn();
    key({ key: "Tab", target: desk, preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(page.focus).toHaveBeenCalledOnce();
    expect(home.focus).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("gives the desk its keys back after a press that never ended (#986)", async () => {
  const addEventListener = vi.fn();
  vi.resetModules();
  const field = { isConnected: true, closest: (selector: string) => (selector.startsWith("input") ? field : null), attributes: [], localName: "input" } as Record<string, unknown>;
  class FakeElement {}
  Object.setPrototypeOf(field, FakeElement.prototype);
  const desk = { dataset: {} as Record<string, string>, contains: () => false, focus: vi.fn() };
  vi.stubGlobal("window", { addEventListener, setTimeout });
  vi.stubGlobal("Element", FakeElement);
  vi.stubGlobal("document", { activeElement: null, addEventListener: vi.fn(), querySelector: () => null });
  try {
    const { focusDeskForKeys, installTabStart } = await import("../src/shell/tab-start.ts");
    installTabStart();
    const on = (name: string) => addEventListener.mock.calls.filter(([event]) => event === name).map(([, run]) => run);
    for (const run of on("pointerdown")) run({ target: field });
    focusDeskForKeys(desk as unknown as HTMLElement);
    expect(desk.focus).not.toHaveBeenCalled();
    for (const run of on("keydown")) run({ key: "Escape", target: field });
    focusDeskForKeys(desk as unknown as HTMLElement);
    expect(desk.focus).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
    vi.resetModules();
  }
});

it("skips the unused engine menu and its global wheel listener (#789)", async () => {
  const { plotGridContextMenu } = await import("../src/sheet/schedule-grid-engine-menu.ts");
  const vendor = vi.fn();
  const mount = plotGridContextMenu(vendor);
  const gridMenu = { classList: { contains: (name: string) => name === "jss_contextmenu" } } as unknown as HTMLElement;
  const options = { items: [], onclick: null };
  const menu = mount(gridMenu, options);
  expect(gridMenu).toHaveProperty("contextmenu", menu);
  expect(() => menu.close()).not.toThrow();
  expect(vendor).not.toHaveBeenCalled();
  const otherMenu = { classList: { contains: () => false } } as unknown as HTMLElement;
  mount(otherMenu, options);
  expect(vendor).toHaveBeenCalledOnce();
});
