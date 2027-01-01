/** True in Plot's desktop app (desktop/preload.cjs sets the mark), false in a browser. */
export function inDesktopApp(): boolean {
  return typeof window !== "undefined" && "kalvoeDesktop" in window;
}

/** Words that name the browser as the place jobs live. The desktop app has no browser or tab to name. */
export function placeWords(words: string): string {
  if (!inDesktopApp()) return words;
  return words
    .replaceAll("in this browser", "on this computer")
    .replaceAll("his browser", "his computer")
    .replaceAll("while this tab is open", "while Plot is open")
    .replaceAll("Keep this tab open", "Keep Plot open")
    // The desktop app has one window.
    .replaceAll("Open Plot in a new tab and delete jobs you no longer need, or free up space", "Free up space");
}
