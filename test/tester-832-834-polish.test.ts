import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import { renderFileMenuHtml } from "../src/sheet/chrome-ui.ts";
import { docMenuHtml } from "../src/shell/home-docs.ts";
import { exportMenuHtml, shareExportItems, type HeadItem } from "../src/shell/head-menus.ts";
import { iconNames } from "../src/shell/icons.ts";
import { renderPhoneFileDrawerHtml } from "../src/shell/phone-bar.ts";

// The Claude tester's polish pass, Dec 8 2026, against docs/suite/SUITE-RULES.md.

/** Each row's words and the icon it wears, in order. */
function rowIcons(html: string, rowClass: string): { words: string; icon: string }[] {
  const rows = [...html.matchAll(new RegExp(`<button[^>]*class="${rowClass}"[^>]*>([\\s\\S]*?)</button>`, "g"))];
  return rows.map(([, inner]) => ({
    icon: /(?:href="#ic-|data-logo=")([\w-]+)"/.exec(inner!)?.[1] ?? "",
    words: inner!.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
  }));
}

function sharedIcons(rows: { words: string; icon: string }[]): string[] {
  const by = new Map<string, string[]>();
  // Export Excel and Sync Excel workbook both wear Excel's own logo (KAL-1072).
  for (const row of rows) if (row.words !== "Sync Excel workbook") by.set(row.icon, [...(by.get(row.icon) ?? []), row.words]);
  return [...by].filter(([, words]) => words.length > 1).map(([glyph, words]) => `${glyph}: ${words.join(", ")}`);
}

describe("#832 every File menu row has its own icon", () => {
  const html = renderFileMenuHtml({ open: true, projectName: "Job", renameName: "Job", renameError: "", busy: false });

  it("no two rows share one", () => {
    const rows = rowIcons(html, "menu-item");
    expect(rows.length).toBeGreaterThan(10);
    expect(sharedIcons(rows)).toEqual([]);
    expect(rows.map((row) => row.icon)).not.toContain("file");
  });

  it("Project settings never wears Settings' gear", () => {
    const rows = rowIcons(html, "menu-item");
    const icon = (words: string): string => rows.find((row) => row.words.startsWith(words))!.icon;
    expect(icon("Project settings")).not.toBe(icon("Settings"));
    expect(icon("New / Import")).not.toBe(icon("Open another Document"));
  });

  it("the phone File sheet's imports and New / Import match the desk's", () => {
    const phone = renderPhoneFileDrawerHtml({ document: createProject({ name: "School" }) });
    const desk = rowIcons(html, "menu-item");
    const deskIcon = (words: string): string => desk.find((row) => row.words.startsWith(words))!.icon;
    for (const [words, desktopWords] of [["Import job file", "Import job file"], ["Import field changes", "Import field changes"], ["New / Import", "New / Import"]] as const) {
      const at = phone.indexOf(`<b>${words}`);
      expect(at, words).toBeGreaterThan(-1);
      const glyph = [...phone.slice(0, at).matchAll(/href="#ic-([\w-]+)"/g)].pop()![1];
      expect(glyph, words).toBe(deskIcon(desktopWords));
    }
  });
});

describe("the phone File sheet: one icon for one thing", () => {
  it("Camera Schedule and Patching Schedule wear different icons", () => {
    const phone = renderPhoneFileDrawerHtml({ document: createProject({ name: "School" }) });
    const glyph = (kind: string): string => new RegExp(`data-phone-schedule="${kind}">[^]*?href="#ic-([\\w-]+)"`).exec(phone)![1]!;
    expect(glyph("camera")).not.toBe(glyph("patching"));
  });
});

describe("Escape on Export goes back to the button that opened its menu", () => {
  it("falls back to the rail's Menu, then the phone bar's File, once the trigger is hidden", () => {
    const source = readFileSync(new URL("../src/shell/head-menus.ts", import.meta.url), "utf8");
    expect(source).toContain(`[trigger, document.querySelector<HTMLElement>("[data-rail-file]"), document.querySelector<HTMLElement>('[data-phone-stop="file"]')].find(shown)`);
  });
});

describe("#755 Share's rows: one icon for one thing", () => {
  const icons = (items: readonly HeadItem[]): { words: string; icon: string }[] =>
    items.filter((item): item is Exclude<HeadItem, "rule"> => item !== "rule").map((item) => ({ words: item.label, icon: item.icon }));

  // KAL-1001: signed in, the first row is Share…, and it wears share as in Survey and Walkthru.
  it("no two rows share one, and only Share… wears the Share button's own", () => {
    for (const view of [{ available: true, email: "a@example.com" }, { available: true, email: null }, { available: false, email: null }]) {
      const rows = icons(shareExportItems(view));
      expect(rows.filter((row) => row.icon === "share").map((row) => row.words)).toEqual(view.available ? ["Invite people or copy link…"] : []);
      expect(sharedIcons(rows)).toEqual([]);
    }
  });

  it("Share… is the first row, signed in or not", () => {
    for (const email of [null, "a@example.com"]) expect(icons(shareExportItems({ available: true, email }))[0]).toEqual({ words: "Invite people or copy link…", icon: "share" });
  });

  it("Home's ⋯ menu names each app with the app's own mark, as Share's menu does (KAL-1072)", () => {
    const menu = docMenuHtml({ path: "Job/Job.plt", name: "Job" } as never, { canDelete: false, suite: { sharedIn: () => "" } as never });
    expect(menu).toMatch(/href="#ic-surveyApp"[^]*?Send to Survey/);
    expect(menu).toMatch(/href="#ic-walkthruApp"[^]*?Send to Walkthru/);
    expect(menu).not.toContain('href="#ic-share"');
  });

  it("every icon it names is in the sprite", () => {
    const all = new Set(iconNames());
    for (const row of icons(shareExportItems({ available: true, email: "a@example.com" }))) expect(all.has(row.icon as never), row.icon).toBe(true);
  });
});

describe("#834 and #752 Export is a Plot dialog of menu rows", () => {
  const html = exportMenuHtml(true);

  it("sits on the grey backdrop, so it opens and closes with dialog motion", () => {
    expect(html.trim().startsWith('<div class="dialog-backdrop" data-export-backdrop>')).toBe(true);
    expect(html).toContain('class="dialog export-menu" role="dialog" aria-modal="true" aria-labelledby="export-menu-title"');
    expect(html).not.toContain("<dialog");
    expect(html).toContain('data-export-close aria-label="Close Export"');
  });

  it("its rows are menu rows with their own icons, no blue buttons", () => {
    const rows = rowIcons(html, "menu-item");
    expect(rows).toHaveLength(12);
    expect(sharedIcons(rows)).toEqual([]);
    const chrome = readFileSync(new URL("../src/styles/chrome.css", import.meta.url), "utf8");
    // The menu row look (transparent, --ink words, Survey's menu text) reaches the picker's rows.
    expect(chrome).toMatch(/#app \.menu-item,\n\.popover \.menu-item,\n\.export-menu \.menu-item \{\n[^}]*background: transparent;/);
    expect(chrome).toMatch(/\.export-menu \.menu-item:hover:not\(:disabled\) \{\n  background: var\(--fill-2\);/);
    expect(chrome).not.toContain(".export-menu::backdrop");
  });
});

describe("#833 an idle tab hovers and presses on ground's own colours", () => {
  const chrome = readFileSync(new URL("../src/styles/chrome.css", import.meta.url), "utf8");

  it("uses --hover-ground and --pressed-ground", () => {
    expect(chrome).toMatch(/#app \.app-tab:not\(\[aria-current="page"\]\):hover \{\n    background: var\(--hover-ground\);/);
    expect(chrome).toMatch(/#app \.app-tab:not\(\[aria-current="page"\]\):active \{\n  background: var\(--pressed-ground\);/);
  });
});
