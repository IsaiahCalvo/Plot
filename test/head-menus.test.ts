import { afterEach, describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import { headActionsHtml, renderPropsHeaderHtml } from "../src/shell/context-rail.ts";
import { accountMenuItems, avatarLetter, exportMenuHtml, headAccountHtml, headShareHtml, setAccountSource, shareExportItems, shareMenuItems, type HeadItem } from "../src/shell/head-menus.ts";
import { iconNames } from "../src/shell/icons.ts";

// The header's Share and account menus (docs/suite/SUITE-RULES.md "Where things sit"): Share with
// the exports inside it left of Issue, and your picture at the right end.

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

  it("reads Share…, the sends, the exports, the drives, then the job file", () => {
    expect(labels(shareExportItems(IN))).toEqual(["Share…", "—", ...EXPORTS]);
    // Signed out the row keeps its name: Share asks for the sign-in itself.
    expect(labels(shareExportItems(OUT))).toEqual(["Share…", "—", ...EXPORTS]);
    expect(labels(shareMenuItems(OUT))).toEqual(["Share…"]);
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

describe("the account menu", () => {
  it("signed out: offers Connected Accounts and Settings, plus Sign in when available", () => {
    expect(labels(accountMenuItems(OUT))).toEqual(["Sign in…", "Connected Accounts…", "Settings…"]);
    expect(labels(accountMenuItems(DEMO))).toEqual(["Connected Accounts…", "Settings…"]);
  });

  it("signed in: Settings, then Sign out, under the email", () => {
    expect(labels(accountMenuItems(IN))).toEqual(["Connected Accounts…", "Settings…", "—", "Sign out"]);
    expect(headAccountHtml(IN)).toContain('<p class="popover-head head-email" title="isaiah@example.com">isaiah@example.com</p>');
  });

  it("shows the email's first letter, or a person when signed out", () => {
    expect(avatarLetter("isaiah@example.com")).toBe("I");
    expect(avatarLetter(" ")).toBe("");
    expect(headAccountHtml(IN)).toMatch(/class="head-avatar is-signed-in"[^>]*>.*>I</);
    expect(headAccountHtml(OUT)).toContain('href="#ic-person"');
    expect(headAccountHtml(OUT)).not.toContain("is-signed-in");
  });
});

describe("the right panel header", () => {
  // Owner 2026-12-08: no separate save chip; the save state is the dot on your picture.
  it("reads Share, Issue, then your picture with the save dot on it, at the tab strip's right end", () => {
    setAccountSource(() => IN);
    const html = headActionsHtml({ document: createProject({ name: "Maple" }), busy: false });
    const at = (needle: string): number => html.indexOf(needle);
    expect(at('data-head-menu="share"')).toBeLessThan(at('id="print-set"'));
    expect(at('id="print-set"')).toBeLessThan(at('class="head-face"'));
    const face = html.slice(at('class="head-face"'));
    expect(face.indexOf('data-head-menu="account"')).toBeGreaterThan(-1);
    expect(face.indexOf('data-head-menu="account"')).toBeLessThan(face.indexOf("data-save-state"));
    expect(face).not.toContain("<button type=\"button\" class=\"p-btn");
  });

  it("keeps the actions to four controls, and the panel's head to the name and Collapse", () => {
    setAccountSource(() => IN);
    const actions = headActionsHtml({ document: createProject({ name: "Maple" }), busy: false });
    expect(actions).toContain("data-save-state");
    expect(actions).not.toContain("head-export");
    expect(actions).not.toContain("data-props-");
    const head = renderPropsHeaderHtml({ document: createProject({ name: "Maple" }), busy: false });
    const top = head.slice(head.indexOf('class="props-head-top"'), head.indexOf('class="props-head-actions"'));
    expect(top).toContain("project-name");
    expect(top).toContain("data-props-collapse");
    // The phone's drawer takes the actions back into this empty line (bind-chrome.ts).
    expect(head).toContain('<div class="props-head-actions" data-head-actions-phone></div>');
  });
});
