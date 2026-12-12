import { existsSync } from "node:fs";
import { chromium, type Browser } from "playwright";

/**
 * Start Chromium for a browser test on any machine: PLOT_CHROMIUM, then the
 * Cloud VM's /opt/pw-browsers/chromium, then Playwright's own download, and
 * installed Chrome only when none of those is there, so a test run never opens
 * the Chrome someone browses with.
 */
export async function launchChromium(): Promise<Browser> {
  for (const executablePath of [process.env.PLOT_CHROMIUM, "/opt/pw-browsers/chromium"]) {
    if (executablePath && existsSync(executablePath)) return chromium.launch({ executablePath });
  }
  return chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
}
