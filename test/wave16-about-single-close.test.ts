import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderAboutDialogHtml } from "../src/shell/about.ts";
import { ensureDialogX } from "../src/shell/dialog-close.ts";

describe("About Plot dialog single close control (#613)", () => {
  it("renders exactly one close button: the top-right dialog-x with aria-label Close", () => {
    const html = renderAboutDialogHtml();
    const buttons = html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) ?? [];
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toContain('class="p-btn is-icon dialog-x"');
    expect(buttons[0]).toContain("data-about-close");
    expect(buttons[0]).toContain('aria-label="Close"');
    expect(html.match(/data-about-close/g) ?? []).toHaveLength(1);
    expect(html).toContain('<div class="dialog-head">');
    expect(html).not.toContain("dialog-actions");
    expect(html).not.toContain('class="about-close"');
    expect(html).not.toContain('class="about-head"');
  });

  it("ensureDialogX does not inject a second close button onto About Plot", () => {
    const html = renderAboutDialogHtml();
    let queriedDialogX = false;
    const fakeModal = {
      classList: { contains: (name: string) => name === "dialog" },
      querySelector: (selector: string) => {
        if (selector === ".dialog-x") {
          queriedDialogX = true;
          return html.includes("dialog-x") ? ({} as Element) : null;
        }
        return null;
      },
      querySelectorAll: () => [],
    } as unknown as HTMLElement;

    ensureDialogX(fakeModal);
    expect(queriedDialogX).toBe(true);
  });

  it("focuses the single close button on open and still closes on Escape", () => {
    const src = readFileSync(new URL("../src/shell/about.ts", import.meta.url), "utf8");
    expect(src).toContain('root?.querySelector<HTMLButtonElement>("[data-about-close]")?.focus();');
    expect(src).not.toContain(".dialog-actions");
    expect(src).toContain('event.key === "Escape"');
  });
});
