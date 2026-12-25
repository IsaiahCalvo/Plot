import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { allSheets } from "../src/document/sheet.ts";
import { renderLandingDeskHtml, renderOpenPlotsDialogHtml } from "../src/sheet/chrome-ui.ts";
import { renderPhoneChipHtml } from "../src/shell/phone-bar.ts";

describe("#599: consistent Project wording on empty Projects screen and page chip accessible name", () => {
  it("uses Project consistently on the empty Projects screen and Open dialog without mixing jobs/job folder", () => {
    const landing = renderLandingDeskHtml({ plots: [] });
    // Survey's empty Home (KAL-907 round 5): one line, with New / Import in the page head above it.
    expect(landing).toContain("No documents yet");
    expect(landing).toMatch(/data-empty-create[^>]*>(?:(?!<\/button>)[^])*New \/ Import/);
    expect(landing).not.toContain("No Projects yet");
    expect(landing).not.toMatch(/jobs? folder/i);

    const openDialog = renderOpenPlotsDialogHtml({ plots: [], openPath: null, busy: false });
    expect(openDialog).toContain("No Documents yet. New Document makes one.");
    expect(openDialog).not.toMatch(/jobs? folder/i);
  });

  it("names the active page in the page chip aria-label", () => {
    const doc = applyAction({
      document: createProject({ name: "Chip Test" }),
      action: { type: "createSheet", section: "B", buildingFloor: 1 },
    });
    const b01 = allSheets(doc).find((s) => s.id === "B1")!;
    const withPage = renderPhoneChipHtml(b01);
    expect(withPage).toContain('aria-label="B01 · Pages"');

    const withoutPage = renderPhoneChipHtml(null);
    expect(withoutPage).toContain('aria-label="Pages"');
  });
});

describe("#602: enabled inspector placeholders use text-3 (--ink-faint) instead of disabled grey (--ink-off)", () => {
  it("uses --ink-faint (#666666 in light mode) for enabled input placeholders while keeping --ink-off on disabled inputs", () => {
    const tokens = readFileSync("src/styles/tokens.css", "utf8");
    const panels = readFileSync("src/styles/panels.css", "utf8");
    const states = readFileSync("src/styles/states.css", "utf8");

    expect(tokens).toMatch(/--ink-faint:\s*#666666\b/i);
    expect(panels).toMatch(
      /\.pp-input input::placeholder,\s*\.pp-input textarea::placeholder,\s*\.p-input::placeholder\s*\{\s*color:\s*var\(--ink-faint\);/,
    );
    expect(states).toMatch(/:disabled::placeholder\s*\{\s*color:\s*var\(--ink-off\);/);
  });
});

describe("#603: inspector Made by Plot Date row wraps like the Site row above it", () => {
  it("wraps plain .pp-static rows inside .made-card instead of clipping with ellipsis", () => {
    const css = readFileSync("src/styles/page-card.css", "utf8");
    const match = css.match(/\.made-card \.pp-static:not\(\.pc-link\)\s*\{([^}]+)\}/);
    expect(match).not.toBeNull();
    const block = match![1]!;
    expect(block).toContain("white-space: normal");
    expect(block).toContain("height: auto");
    expect(block).toContain("overflow: visible");
    expect(block).toContain("text-overflow: clip");
  });
});
