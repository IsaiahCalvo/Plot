import { afterEach, describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import { renderPropsHeaderHtml } from "../src/shell/context-rail.ts";
import { accountMenuItems, avatarLetter, exportMenuHtml, headAccountHtml, headShareHtml, setAccountSource, shareMenuItems, type HeadItem } from "../src/shell/head-menus.ts";
import { iconNames } from "../src/shell/icons.ts";

// The header's Share and account menus (docs/suite/SUITE-RULES.md "Where things sit"): Share with
// the exports inside it left of Issue, and your picture at the right end.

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
    expect(headShareHtml(DEMO)).toContain("data-open-export");
    const menu = exportMenuHtml(false);
    for (const label of ["PDF", "PowerPoint (.pptx)", "Excel Schedules (.xlsx)", "CAD (.dxf)", "Send to Survey", "Send to Walkthru", "Download Survey package (.kvjob)", "Save backup"]) {
      expect(menu).toContain(`>${label}</span>`);
    }
  });

  it("is one icon-only button with Lucide share-2 and a separate Export button", () => {
    const html = headShareHtml(IN);
    expect(iconNames()).toContain("share");
    expect(html).toContain('href="#ic-share"');
    expect(html).toContain('data-tip="Share"');
    expect(html).toMatch(/aria-haspopup="menu" aria-expanded="false" aria-controls="head-menu-share"/);
    expect(html).toMatch(/id="head-menu-share" role="menu"[^>]*hidden/);
  });
});

describe("the account menu", () => {
  it("signed out: Sign in, then Settings", () => {
    expect(labels(accountMenuItems(OUT))).toEqual(["Sign in…", "Settings…"]);
    expect(labels(accountMenuItems(DEMO))).toEqual(["Settings…"]);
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
  it("reads Project name, save state, Share, Issue, then your picture at the end", () => {
    setAccountSource(() => IN);
    const html = renderPropsHeaderHtml({ document: createProject({ name: "Maple" }), busy: false });
    const at = (needle: string): number => html.indexOf(needle);
    expect(at("project-name")).toBeGreaterThan(-1);
    expect(at("project-name")).toBeLessThan(at('data-head-menu="share"'));
    expect(at('data-head-menu="share"')).toBeLessThan(at('id="print-set"'));
    expect(at('id="print-set"')).toBeLessThan(at('data-head-menu="account"'));
    expect(html.slice(at('data-head-menu="account"'))).not.toContain("<button type=\"button\" class=\"p-btn");
  });
});
