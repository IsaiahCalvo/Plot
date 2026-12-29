/**
 * The parts of Plot that load only when a step needs them (the floor plan reader, the print fonts, the Excel, CAD and
 * Visio readers) come down quietly once Home or the desk has settled, so a step taken for the first time with no
 * internet still works (KAL-1016). A job opened from Home that way had no floor plan. The build lists them
 * (scripts/demo/later-files.mjs); each file keeps its address, so the browser keeps it until a release changes it.
 */

const LIST = "later-files.json";
/** After the first screen, its art and its first pictures. */
const SETTLE_MS = 4000;

export async function getLaterFiles(names: readonly string[], fetcher: typeof fetch = fetch): Promise<string[]> {
  const left = [...names];
  // One at a time, at the lowest priority: what he does next goes first.
  while (left.length > 0) {
    try {
      const response = await fetcher(new URL(left[0]!, document.baseURI), { priority: "low" });
      // Read to the end: only a whole file is kept.
      if (response.ok) await response.arrayBuffer();
    } catch {
      break;
    }
    left.shift();
  }
  return left;
}

export function keepLaterFiles(): void {
  // The desktop app keeps every file itself (desktop-sw.js).
  if ("kalvoeDesktop" in globalThis) return;
  const connection = (navigator as { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return;
  let left: readonly string[] | null = null;
  const go = async (): Promise<void> => {
    try {
      left ??= ((await (await fetch(new URL(LIST, document.baseURI))).json()) as string[]);
      left = await getLaterFiles(left);
    } catch {
      // No list, or no internet: asked again when it is back.
    }
    if (left === null || left.length > 0) window.addEventListener("online", () => void go(), { once: true });
  };
  window.setTimeout(() => void go(), SETTLE_MS);
}
