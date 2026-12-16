import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { homeLedgerSkeletonHtml, listRowsSkeletonHtml, SKELETON_SHOW_AFTER_MS, skeletonBlockHtml, skeletonHtml, skeletonWidth } from "../src/shell/skeleton.ts";
import { renderLandingDeskHtml, renderOpenPlotsDialogHtml } from "../src/sheet/chrome-ui.ts";
import { jobTemplateStartHtml } from "../src/shell/job-templates.ts";

const CSS = readFileSync("src/styles/skeleton.css", "utf8");

// Owner 2026-11-27: "the skeletons ... don't match survey ... Survey needs to be treated as the standard".
describe("loading skeletons match Survey's (src/components/Skeleton.jsx, skeleton.css)", () => {
  it("waits 300ms, then fades in over 240ms, with no shimmer", () => {
    expect(SKELETON_SHOW_AFTER_MS).toBe(300);
    expect(CSS).toMatch(/\.sk \{[^}]*animation: skIn 240ms ease-out both;[^}]*animation-delay: 300ms;/);
    expect(CSS.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/shimmer|linear-gradient|background-position/);
    expect(CSS).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.sk \{\s*animation-duration: 1ms;/);
  });

  it("paints blocks in raised-2 with 4px corners, and paper in raised-2 with 12% of text-3", () => {
    expect(CSS).toMatch(/\.sk-block \{[^}]*border-radius: 4px;[^}]*background-color: var\(--sk-base, var\(--fill-2\)\);/);
    expect(CSS).toMatch(/\.sk-block\.is-paper \{[^}]*color-mix\(in srgb, var\(--ink-muted\) 12%, var\(--fill-2\)\);[^}]*border-radius: 2px;/);
    expect(CSS).toMatch(/\.sk-block\.is-round \{\s*border-radius: 50%;/);
  });

  it("uses Survey's fixed widths, so rows never move between paints", () => {
    expect([0, 1, 2, 9, 10].map((i) => skeletonWidth(i))).toEqual(["62%", "48%", "71%", "60%", "62%"]);
    expect(skeletonWidth(3, 0.6)).toBe("33%");
  });

  it("announces one status for screen readers and hides the blocks", () => {
    const html = skeletonHtml({ label: "Loading Projects…", inner: skeletonBlockHtml({ w: 20, h: 9 }) });
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('<span class="sk-visually-hidden">Loading Projects…</span>');
    expect(html).toContain('<span aria-hidden="true" class="sk-block" style="width:20px;height:9px;"></span>');
    expect(listRowsSkeletonHtml({ rows: 3 }).match(/class="sk-list-row"/g)).toHaveLength(3);
  });

  it("shows skeleton rows on the Projects page until the job list comes back, never a false 'No Projects yet'", () => {
    const waiting = renderLandingDeskHtml({ plots: [], loading: true });
    expect(waiting).toContain('<div class="sk sk-home-ledger" role="status"');
    expect(waiting).toContain("Loading Documents…");
    expect(waiting).not.toContain("No Documents yet");
    const empty = renderLandingDeskHtml({ plots: [], loading: false });
    expect(empty).toContain("No Documents yet");
    expect(empty).not.toContain('data-skeleton="true"');
  });

  it("shows skeleton rows in the Open dialog while the list loads, with no New Project offer yet", () => {
    const waiting = renderOpenPlotsDialogHtml({ plots: [], loading: true, openPath: null, busy: false });
    expect(waiting).toContain('data-skeleton="true"');
    expect(waiting).not.toContain("data-open-create");
    expect(renderOpenPlotsDialogHtml({ plots: [], openPath: null, busy: false })).toContain("data-open-create");
  });

  it("draws the Job templates list's loading rows with Survey's blocks", () => {
    const html = jobTemplateStartHtml();
    expect(html).toContain('class="sk job-template-list is-loading"');
    expect(html).toContain("data-job-template-list");
    expect(html).toContain('<li class="sk-visually-hidden">Loading job templates…</li>');
    expect(html).toMatch(/class="sk-block is-round"/);
  });
});
