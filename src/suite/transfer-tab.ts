import { inDesktopApp } from "../shell/desktop-words.ts";

/**
 * Send to Survey and Send to Walkthru keep the drawing open (Survey's
 * suiteTransferTab.js): the other app opens in a new tab. On the web the tab
 * opens at the click, because the upload takes seconds and a tab opened after
 * it is blocked as a popup. The desktop app hands the address to the browser
 * once it is known.
 */
export interface TransferTab {
  /** Show the other app. False when the browser blocked the tab or it was shut. */
  open(url: string): boolean;
  /** The send failed: close the waiting tab. */
  cancel(): void;
}

export function openTransferTab(appName: string, browser: Pick<Window, "open"> = window, desktop = inDesktopApp()): TransferTab {
  let tab: Window | null = null;
  if (!desktop) {
    try {
      tab = browser.open("", "_blank");
      if (tab) {
        tab.opener = null;
        tab.document.title = `${appName} | Plot`;
        tab.document.body.style.cssText = "margin:0;background:#131315;color:#d2d1cc;font:14px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh";
        tab.document.body.textContent = `Sending to ${appName}…`;
      }
    } catch {
      // A blank tab still works.
    }
  }
  return {
    open(url) {
      try {
        if (desktop) {
          browser.open(url, "_blank", "noopener");
          return true;
        }
        if (!tab || tab.closed) return false;
        tab.location.replace(url);
        return true;
      } catch {
        return false;
      }
    },
    cancel() {
      try {
        tab?.close();
      } catch {
        // Already closed.
      }
    },
  };
}
