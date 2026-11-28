import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { renderPhoneFileDrawerHtml } from "../src/shell/phone-bar.ts";

function tokenNumber(css: string, name: string): number {
  const match = css.match(new RegExp(`${name}:\\s*(\\d+);`));
  if (!match) throw new Error(`Missing token ${name}`);
  return Number(match[1]);
}

describe("phone File sheet export and read-only banner layering (#625, #626)", () => {
  it("exposes Export for Survey (.kvjob) as a 52px phone row with plain-English copy (#625)", () => {
    const doc = applyAction({
      document: createProject({ name: "Alpine Learning" }),
      action: { type: "createSheet", section: "B", buildingFloor: 1 },
    });
    const html = renderPhoneFileDrawerHtml({ document: doc });
    expect(html).toContain('class="phone-row" data-forward="[data-export-kvjob]"');
    expect(html).toContain("<b>Export for Survey (.kvjob)</b>");
    expect(html).toContain("<span>Download the job file for Survey</span>");
    // Export appears ahead of New Project so it is immediately reachable at 390px without scrolling.
    expect(html.indexOf("[data-export-kvjob]")).toBeLessThan(html.indexOf("[data-empty-create]"));
    const chrome = readFileSync("src/styles/chrome.css", "utf8");
    const rowMinHeight = chrome.match(/\.phone-row\s*\{[^}]*min-height:\s*(\d+)px;/);
    expect(rowMinHeight).not.toBeNull();
    expect(Number(rowMinHeight![1])).toBeGreaterThanOrEqual(44);
  });

  it("layers the read-only banner below phone drawers and modal dialog backdrops, and moves it clear of open phone drawers (#626)", () => {
    const tokens = readFileSync("src/styles/tokens.css", "utf8");
    const saveGuard = readFileSync("src/styles/save-guard.css", "utf8");
    const chrome = readFileSync("src/styles/chrome.css", "utf8");
    const panels = readFileSync("src/styles/panels.css", "utf8");

    const zRail = tokenNumber(tokens, "--z-rail");
    const zDrawer = tokenNumber(tokens, "--z-drawer");
    const zPopover = tokenNumber(tokens, "--z-popover");
    expect(zRail).toBeLessThan(zDrawer);
    expect(zDrawer).toBeLessThan(zPopover);

    // .save-banner sits strictly below --z-drawer (phone File sheet) and --z-popover (.dialog-backdrop / desktop File menu).
    const bannerBlock = saveGuard.match(/\.save-banner\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(bannerBlock).toContain("z-index: calc(var(--z-drawer) - 1);");
    expect(bannerBlock).not.toMatch(/z-index:\s*1000/);

    // Phone drawers use --z-drawer and dialog backdrops use --z-popover, both above the banner.
    expect(chrome).toContain("z-index: var(--z-drawer);");
    expect(panels).toMatch(/\.dialog-backdrop\s*\{[^}]*z-index:\s*var\(--z-popover\);/);

    // At phone width, opening any phone drawer moves the banner to the top (under the chip) so it never sits over the drawer.
    expect(saveGuard).toContain('body:has(.desk-stack.is-phone[data-phone-open]:not([data-phone-open=""])) .save-banner');
    expect(saveGuard).toMatch(/body:has\(\.desk-stack\.is-phone\[data-phone-open\]:not\(\[data-phone-open=""\]\)\)\s*\.save-banner\s*\{\s*top:\s*56px;\s*bottom:\s*auto;/);
  });
});
