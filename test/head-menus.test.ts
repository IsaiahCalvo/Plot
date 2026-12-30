import { afterEach, describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import { headActionsHtml, renderPropsHeaderHtml } from "../src/shell/context-rail.ts";
import { exportMenuHtml, headShareHtml, setAccountSource, shareExportItems, shareMenuItems, type HeadItem } from "../src/shell/head-menus.ts";
import { iconNames } from "../src/shell/icons.ts";

// The header's Share menu (docs/suite/SUITE-RULES.md "Where things sit"): Share with the exports
// and Issue inside it. Your picture is at the foot of the left rail (rail-foot.test.ts).

const OUT = { available: true, email: null };
const IN = { available: true, email: "isaiah@example.com" };
const DEMO = { available: false, email: null };

const labels = (items: readonly HeadItem[]): string[] => items.map((item) => (item === "rule" ? "—" : item.label));

afterEach(() => setAccountSource(() => DEMO));

describe("the Share menu", () => {
  // The three apps share one list, one order and one set of words (KAL-1001 E45, E47, E48, E50).
  const EXPORTS = [
    "Send to Survey", "Send to Walkthru", "—",
    "Export PDF…", "Print…", "Export PowerPoint (.pptx)", "Export Excel (.xlsx)", "Export Visio (.vsdx)", "Export CAD (.dxf)", "—",
    "Save to OneDrive…", "Save to Google Drive…", "Sync Excel workbook", "—",
    "Download job file (.kvjob)", "Save backup",
  ];

  it("reads the invite and link row, the sends, the exports, the drives, then the job file", () => {
    expect(labels(shareExportItems(IN))).toEqual(["Invite people or copy link…", "—", ...EXPORTS]);
    // Signed out the row keeps its name: Share asks for the sign-in itself.
    expect(labels(shareExportItems(OUT))).toEqual(["Invite people or copy link…", "—", ...EXPORTS]);
    expect(labels(shareMenuItems(OUT))).toEqual(["Invite people or copy link…"]);
  });

  it("keeps Export available without a Suite account", () => {
    expect(labels(shareMenuItems(DEMO))).toEqual([]);
    expect(headShareHtml(DEMO)).toContain('data-head-menu="share"');
    expect(labels(shareExportItems(DEMO))).toEqual(EXPORTS);
  });

  it("gives File's Export… the same rows in the same order", () => {
    const menu = exportMenuHtml(false);
    const rows = [...menu.matchAll(/data-export-format="[^"]+"[^>]*>.*?<span>([^<]+)<\/span>/g)].map((row) => row[1]);
    expect(rows).toEqual(EXPORTS.filter((label) => label !== "—"));
    expect(menu).toContain('data-export-format="dxf" disabled data-tip="Open a drawing to export CAD"');
    expect(menu).not.toContain(" title=");
  });

  it("gives each row its one icon", () => {
    const icons = Object.fromEntries(shareExportItems(IN).flatMap((item) => (item === "rule" ? [] : [[item.id, item.icon]])));
    expect(icons).toMatchObject({ share: "share", "export-survey": "sendSurvey", "export-walkthru": "sendWalkthru", "export-pdf": "filePdf", "export-print": "print", "export-pptx": "presentation", "export-xlsx": "fileSpreadsheet", "export-microsoft": "cloudUpload", "export-google": "driveUpload", "export-kvjob": "package" });
    expect(new Set(Object.values(icons)).size).toBe(Object.keys(icons).length);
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

  it("greys the exports out while Plot is busy, but not Share", () => {
    const html = headShareHtml(IN, true);
    expect(html).toMatch(/disabled data-head-item="export-pdf"/);
    expect(html).not.toMatch(/disabled data-head-item="share"/);
  });
});

describe("the right panel header", () => {
  // Owner 2026-12-24: your picture is only at the bottom left, with the save dot on it.
  it("holds Share at the tab strip's right end with Issue over Export PDF in it, and never your picture", () => {
    setAccountSource(() => IN);
    const html = headActionsHtml({ document: createProject({ name: "Maple" }), busy: false });
    expect(html.indexOf('data-head-menu="share"')).toBeGreaterThan(-1);
    expect(html.indexOf('data-head-menu="share"')).toBeLessThan(html.indexOf('id="print-set"'));
    expect(html.indexOf('id="print-set"')).toBeLessThan(html.indexOf('data-head-item="export-pdf"'));
    expect(html.indexOf('id="print-set"')).toBeGreaterThan(html.indexOf('data-head-item="export-walkthru"'));
    expect(html).toContain('href="#ic-issue"');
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
