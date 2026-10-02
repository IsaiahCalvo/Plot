import { existsSync } from "node:fs";
import { chromium, type Browser } from "playwright";

/**
 * Start Chromium for a browser test on any machine: PLOT_CHROMIUM, then the
 * Cloud VM's /opt/pw-browsers/chromium, then installed Chrome (Isaiah's PC),
 * then Playwright's own download.
 */
export async function launchChromium(): Promise<Browser> {
  for (const executablePath of [process.env.PLOT_CHROMIUM, "/opt/pw-browsers/chromium"]) {
    if (executablePath && existsSync(executablePath)) return chromium.launch({ executablePath });
  }
  return chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
}
