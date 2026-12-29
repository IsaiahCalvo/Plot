import { afterEach, describe, expect, it, vi } from "vitest";
import { createProject } from "../src/document/index.ts";
import { issueButtonHtml } from "../src/shell/context-rail.ts";
import { exportMenuHtml, setAccountSource, shareExportItems } from "../src/shell/head-menus.ts";
import { viewsOnly } from "../src/suite/suite-jobs.ts";
import { openTransferTab } from "../src/suite/transfer-tab.ts";

// What a new customer and the teammate they invite meet first (KAL-1046).

const VIEWER = { available: true, email: "ben@example.com", viewOnly: true };
afterEach(() => setAccountSource(() => ({ available: false, email: null })));

describe("a job shared with a Viewer", () => {
  const projects = [{ id: "p1", name: "School", role: "viewer" as const }, { id: "p2", name: "Gym", role: "editor" as const }, { id: "p3", name: "Mine", role: "owner" as const }];

  it("is view only by the role in its Project, and only when the role is known", () => {
    expect(viewsOnly({ projects }, "p1")).toBe(true);
    expect(viewsOnly({ projects }, "p2")).toBe(false);
    expect(viewsOnly({ projects }, "p3")).toBe(false);
    expect(viewsOnly({ projects }, "gone")).toBe(false);
    expect(viewsOnly({ projects: [] }, "p1")).toBe(false);
    expect(viewsOnly({ projects }, undefined)).toBe(false);
  });

  it("keeps the exports and leaves Share, Send, Excel sync and the job file to editors", () => {
    const rows = shareExportItems(VIEWER).map((item) => (item === "rule" ? "—" : item.label));
    expect(rows).toEqual([
      "Export PDF…", "Print…", "Export PowerPoint (.pptx)", "Export Excel (.xlsx)", "Export Visio (.vsdx)", "Export CAD (.dxf)", "—",
      "Save to OneDrive…", "Save to Google Drive…",
    ]);
    expect(exportMenuHtml(true, true)).not.toMatch(/Send to|job file|Save backup|Sync Excel/);
  });

  it("can't be Issued", () => {
    const job = createProject({ name: "School" });
    setAccountSource(() => VIEWER);
    expect(issueButtonHtml(job, false)).toContain("Only people who can edit this job can Issue it");
    expect(issueButtonHtml(job, false)).toMatch(/id="print-set" disabled/);
  });
});

describe("Send opens the other app in a new tab", () => {
  const tab = () => ({ opener: {} as unknown, closed: false, close: vi.fn(), location: { replace: vi.fn() }, document: { title: "", body: { style: { cssText: "" }, textContent: "" } } });

  it("opens at the click and goes to the address once it is known", () => {
    const made = tab();
    const open = vi.fn(() => made as unknown as Window);
    const send = openTransferTab("Survey", { open }, false);
    expect(open).toHaveBeenCalledTimes(1);
    expect(made.document.body.textContent).toBe("Sending to Survey…");
    expect(send.open("https://survey.example/x")).toBe(true);
    expect(made.location.replace).toHaveBeenCalledWith("https://survey.example/x");
  });

  it("says so when the browser blocked the tab, and shuts it when the send fails", () => {
    expect(openTransferTab("Survey", { open: () => null }, false).open("https://survey.example/x")).toBe(false);
    const made = tab();
    openTransferTab("Survey", { open: () => made as unknown as Window }, false).cancel();
    expect(made.close).toHaveBeenCalled();
  });

  it("waits for the address in the desktop app", () => {
    const open = vi.fn(() => null);
    const send = openTransferTab("Walkthru", { open }, true);
    expect(open).not.toHaveBeenCalled();
    expect(send.open("https://walkthru.example/x")).toBe(true);
    expect(open).toHaveBeenCalledWith("https://walkthru.example/x", "_blank", "noopener");
  });
});

describe("the view-only banner", () => {
  afterEach(() => vi.unstubAllGlobals());

  // An Editor invite accepted on Free is a Viewer until they have Pro: "ask its owner" would send them the wrong way.
  it("names the plan and shows the way to it on a Free account, also when the plan is read after the job opens", async () => {
    const guard = await import("../src/shell/save-guard.ts");
    const banner = await import("../src/shell/save-banner.ts");
    const shown = vi.spyOn(banner, "showBanner").mockImplementation(() => undefined);
    vi.stubGlobal("window", Object.assign(new EventTarget(), { setInterval: vi.fn(), clearInterval, clearTimeout, setTimeout }));
    vi.stubGlobal("document", Object.assign(new EventTarget(), { querySelectorAll: () => [], querySelector: () => null }));
    let free = false;
    const seePlans = vi.fn();
    const job = createProject({ name: "School" });
    guard.configureSaveGuard({
      retry: vi.fn(), flush: async () => {}, reopen: async () => {}, adopt: vi.fn(), toast: vi.fn(),
      current: () => ({ document: job, path: "school.plt" }) as never,
      viewOnly: () => true, freePlan: () => free, seePlans,
    });
    guard.opened("school.plt", "1", job);
    expect(shown.mock.lastCall?.[0]).toMatchObject({ kind: "viewing", text: guard.VIEW_ONLY_WORDS, actions: [] });
    free = true;
    guard.followLock();
    const last = shown.mock.lastCall?.[0];
    expect(last?.text).toBe("You can view this job, but not change it. To edit it, you need an Editor role and a Pro plan.");
    expect(last?.actions.map((action) => action.label)).toEqual(["See plans"]);
    last?.actions[0]?.run();
    expect(seePlans).toHaveBeenCalledOnce();
    guard.closed();
  });
});
