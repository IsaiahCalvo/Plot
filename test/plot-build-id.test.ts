import { describe, expect, it } from "vitest";
import { plotBuildId } from "../build-id.config.ts";
import { plotBuild } from "../src/shell/build-id.ts";
import { settingsWindowHtml } from "../src/shell/settings-window.ts";

// Grok, Dec 6: plot.kalvoe.com showed no build id, so a tester couldn't confirm which commit it served.
describe("Plot's build id", () => {
  it("names the host's commit, else git's, in seven characters", () => {
    const was = process.env.CF_PAGES_COMMIT_SHA;
    process.env.CF_PAGES_COMMIT_SHA = "3991274f0f978621fbb7b12057471766dc31f2e";
    try {
      expect(plotBuildId()).toBe("3991274");
    } finally {
      if (was === undefined) delete process.env.CF_PAGES_COMMIT_SHA;
      else process.env.CF_PAGES_COMMIT_SHA = was;
    }
    expect(plotBuild()).toMatch(/^([0-9a-f]{7}|dev)$/);
  });

  it("shows in Settings, under the section list", () => {
    const html = settingsWindowHtml();
    expect(html).toContain(`Build <code class="settings-build" data-plot-build-id>${plotBuild()}</code>`);
    expect(html.indexOf("data-plot-build-id")).toBeLessThan(html.indexOf("settings-panes"));
  });
});
