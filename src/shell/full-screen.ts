import { sheetHost } from "../sheet/sheet-manage.ts";

/**
 * Full screen, Survey's (focusMode.js): the browser and system bars go, the tabs, rails and tool bar
 * stay. Ctrl+Shift+F turns it on and off, and Esc leaves it too, as the browser has it.
 */
export async function toggleFullScreen(): Promise<void> {
  const page = document.documentElement;
  if (document.fullscreenElement) {
    await document.exitFullscreen().catch(() => undefined);
    return;
  }
  try {
    if (!page.requestFullscreen) throw new Error("no full screen here");
    await page.requestFullscreen({ navigationUI: "hide" });
  } catch {
    sheetHost.peek()?.say("Your browser can't show Plot full screen here.");
  }
}
