import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderLandingDeskHtml, renderOpenPlotsDialogHtml } from "../src/sheet/chrome-ui.ts";

describe("Plot Wave 5 UX fixes (#561, #563, #564)", () => {
  it("renders Delete job buttons on Open a job and Landing rows only when canDelete is true (#564)", () => {
    const plots = [
      { name: "Chip Test Job.plt", path: "Chip Test Job/Chip Test Job.plt", jobFolder: "Chip Test Job" },
    ];

    const webOpen = renderOpenPlotsDialogHtml({ plots, openPath: null, busy: false, canDelete: true });
    expect(webOpen).toContain('data-delete-plot="Chip Test Job/Chip Test Job.plt"');
    expect(webOpen).toContain('aria-label="Delete Chip Test Job"');

    const desktopOpen = renderOpenPlotsDialogHtml({ plots, openPath: null, busy: false });
    expect(desktopOpen).not.toContain("data-delete-plot");

    const webLanding = renderLandingDeskHtml({ plots, canDelete: true });
    expect(webLanding).toContain('data-delete-plot="Chip Test Job/Chip Test Job.plt"');

    const desktopLanding = renderLandingDeskHtml({ plots });
    expect(desktopLanding).not.toContain("data-delete-plot");
  });

  it("exposes POST /api/plots/delete and canDelete: true in demo-api.ts (#564)", () => {
    const src = readFileSync(new URL("../src/demo/demo-api.ts", import.meta.url), "utf8");
    expect(src).toContain('return json(200, { plots, canDelete: true })');
    expect(src).toContain('if (method === "POST" && url === "/api/plots/delete")');
  });

  it("selects auto-copied Project name on focus so typing replaces instead of doubling (#561)", () => {
    const src = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    expect(src).toContain('if (nameFollowsFolder && projectName.value !== "")');
    expect(src).toContain("projectName.select()");
  });

  it("keeps symbol hits moving the Device and clarifies tag/symbol-only moves (#563)", () => {
    const dragSrc = readFileSync(new URL("../src/sheet/device-drag.ts", import.meta.url), "utf8");
    expect(dragSrc).toContain('if (node.closest(".figure-svg")) return null;');
    const closetSrc = readFileSync(new URL("../src/sheet/closets-bind.ts", import.meta.url), "utf8");
    expect(closetSrc).toContain("Symbol moved off its spot — device stayed put");
  });
});
