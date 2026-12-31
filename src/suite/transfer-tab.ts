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
  // Plot closed or loaded again in the middle of a send: the tab would say "Sending" for good.
  let left = false;
  const stopped = (): void => {
    left = true;
    try {
      if (tab && !tab.closed && tab.location.href === "about:blank") tab.document.body.textContent = "This stopped, because Plot was closed or loaded again. Go back to Plot and send it again.";
    } catch {
      // The other app is in the tab by now.
    }
  };
  const settled = (): void => {
    if (typeof window !== "undefined") window.removeEventListener("pagehide", stopped);
  };
  if (!desktop) {
    try {
      tab = browser.open("", "_blank");
      if (tab) {
        tab.opener = null;
        tab.document.title = `${appName} | Plot`;
        const look = typeof getComputedStyle === "function" ? getComputedStyle(document.documentElement) : null;
        const color = (name: string, dark: string): string => look?.getPropertyValue(name).trim() || dark;
        tab.document.body.style.cssText = `margin:0;padding:0 24px;box-sizing:border-box;text-align:center;background:${color("--desk", "#131315")};color:${color("--ink-body", "#d2d1cc")};font:14px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh`;
        tab.document.body.textContent = `Sending to ${appName}…`;
        if (typeof window !== "undefined") window.addEventListener("pagehide", stopped);
      }
    } catch {
      // A blank tab still works.
    }
  }
  return {
    open(url) {
      settled();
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
      // As Plot goes, the browser drops the upload, and that reads as a failed send. A moment later says which it
      // was: a page that is going has shown its words by then, and the tab keeps them.
      setTimeout(() => {
        settled();
        if (left) return;
        try {
          tab?.close();
        } catch {
          // Already closed.
        }
      }, 0);
    },
  };
}
