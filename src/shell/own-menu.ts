/**
 * The browser's own right-click menu never shows over Plot (owner 2026-11-12, for Survey: "I don't want that really
 * ever showing up"). A Schedule card, a Typical and the bars had it, with Back, Reload and View Source in it.
 *
 * Survey's guard decides, byte for byte the same: a menu of Plot's own that answered first stands; a text field keeps
 * the browser's, for its spelling; words the person picked get Copy; a link gets Open and Copy; anywhere else, nothing.
 */
import { APP_CONTEXT_MENU_EVENT, installNativeContextMenuGuard } from "../vendor/survey-feel/utils/nativeContextMenuGuard.js";
import { openManageMenu } from "../sheet/manage-ui.ts";
import { showStatus } from "./contracts.ts";
import { bindHeldRows } from "./held-row.ts";

type Answer = { kind: "selection"; text: string; x: number; y: number } | { kind: "link"; href: string; x: number; y: number };

async function copy(words: string, done: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(words);
    showStatus.peek()?.(done);
  } catch {
    showStatus.peek()?.("Your browser didn't let Plot copy that", "error");
  }
}

export function bindOwnMenu(): void {
  bindHeldRows();
  installNativeContextMenuGuard(window);
  window.addEventListener(APP_CONTEXT_MENU_EVENT, (event) => {
    const menu = (event as CustomEvent<Answer>).detail;
    if (menu.kind === "selection") openManageMenu(menu.x, menu.y, [{ label: "Copy", run: () => void copy(menu.text, "Copied the text") }]);
    else if (menu.kind === "link") {
      openManageMenu(menu.x, menu.y, [
        { label: "Open link", run: () => void window.open(menu.href, "_blank", "noopener,noreferrer") },
        { label: "Copy link", run: () => void copy(menu.href, "Copied the link") },
      ]);
    }
  });
}
