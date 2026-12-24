import { afterEach, describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import { headActionsHtml, renderPropsHeaderHtml } from "../src/shell/context-rail.ts";
import { exportMenuHtml, headShareHtml, setAccountSource, shareExportItems, shareMenuItems, type HeadItem } from "../src/shell/head-menus.ts";
import { iconNames } from "../src/shell/icons.ts";

// The header's Share menu (docs/suite/SUITE-RULES.md "Where things sit"): Share with the exports
// inside it, left of Issue. Your picture is at the foot of the left rail (rail-foot.test.ts).

const OUT = { available: true, email: null };
const IN = { available: true, email: "isaiah@example.com" };
const DEMO = { available: false, email: null };

const labels = (items: readonly HeadItem[]): string[] => items.map((item) => (item === "rule" ? "—" : item.label));

afterEach(() => setAccountSource(() => DEMO));

describe("the Share menu", () => {
  it("offers the shared project action", () => {
    expect(labels(shareMenuItems(IN))).toEqual(["Share in a Survey Project…"]);
  });

  it("offers Sign in when nobody is signed in", () => {
    expect(labels(shareMenuItems(OUT))).toEqual(["Sign in to share…"]);
  });

  it("keeps Export available without a Suite account", () => {
    expect(labels(shareMenuItems(DEMO))).toEqual([]);
    // No Survey account: Share still shows, holding the exports alone.
    expect(headShareHtml(DEMO)).toContain('data-head-menu="share"');
    expect(labels(shareExportItems(DEMO)).slice(0, 4)).toEqual(["Send to Survey", "Send to Walkthru", "—", "Export PDF"]);
    // File's Export… and the phone keep the format picker.
    const menu = exportMenuHtml(false);
    for (const label of ["PDF", "PowerPoint (.pptx)", "Excel Schedules (.xlsx)", "Visio (.vsdx)", "Sync Excel workbook", "CAD (.dxf)", "Save to OneDrive / SharePoint", "Send to Survey", "Send to Walkthru", "Download Survey package (.kvjob)", "Save backup"]) {
      expect(menu).toContain(`>${label}</span>`);
    }
  });

  it("is one icon-only button with Lucide share-2, Export inside it (Survey's share-export-one)", () => {
    const html = headShareHtml(IN);
    expect(iconNames()).toContain("share");
    expect(html).toContain('href="#ic-share"');
    expect(html).toContain('data-tip="Share or export"');
    expect(html).toMatch(/aria-haspopup="menu" aria-expanded="false" aria-controls="head-menu-share"/);
    expect(html).toMatch(/id="head-menu-share" role="menu"[^>]*hidden/);
    expect(html).not.toContain("head-export");
    expect(html).not.toContain("data-open-export");
  });

  it("groups the sends between project sharing and file exports", () => {
    expect(labels(shareExportItems(IN))).toEqual([
      "Share in a Survey Project…",
      "—",
      "Send to Survey",
      "Send to Walkthru",
      "—",
      "Export PDF",
      "Export PowerPoint (.pptx)",
      "Export Excel Schedules (.xlsx)",
      "Export Visio (.vsdx)",
      "Sync Excel workbook",
      "Export CAD (.dxf)",
      "Save to OneDrive / SharePoint",
      "Save to Google Drive",
      "Download Survey package (.kvjob)",
      "Save backup",
    ]);
    expect(headShareHtml(IN)).toContain('data-head-item="export-pdf"');
  });

  it("greys the exports out while Plot is busy, but not Share", () => {
    const html = headShareHtml(IN, true);
    expect(html).toMatch(/disabled data-head-item="export-pdf"/);
    expect(html).not.toMatch(/disabled data-head-item="share"/);
  });
});

describe("the right panel header", () => {
  // Owner 2026-12-24: your picture is only at the bottom left, with the save dot on it.
  it("holds Share and Issue at the tab strip's right end, and never your picture", () => {
    setAccountSource(() => IN);
    const html = headActionsHtml({ document: createProject({ name: "Maple" }), busy: false });
    expect(html.indexOf('data-head-menu="share"')).toBeGreaterThan(-1);
    expect(html.indexOf('data-head-menu="share"')).toBeLessThan(html.indexOf('id="print-set"'));
    expect(html).not.toContain("head-face");
    expect(html).not.toContain("data-home-profile");
    expect(html).not.toContain("data-save-state");
    expect(html).not.toContain("head-export");
    expect(html).not.toContain("data-props-");
  });

  it("keeps the panel's head to the name: the strip's button is the one that shuts the panel", () => {
    const head = renderPropsHeaderHtml({ document: createProject({ name: "Maple" }), busy: false });
    expect(head).toContain("project-name");
    expect(head).not.toContain("data-props-collapse");
    expect(head).not.toContain("data-props-toggle");
    // The phone's drawer takes the actions back into this empty line (bind-chrome.ts).
    expect(head).toContain('<div class="props-head-actions" data-head-actions-phone></div>');
  });
});
