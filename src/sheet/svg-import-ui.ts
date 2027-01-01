import { blocksEdits } from "../shell/save-guard.ts";
import type { Point } from "../document/geom.ts";
import { isSvgFileName, svgImport } from "../document/svg-import.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { editDesk, say, send, setPicks } from "./edit-command.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";

/**
 * The desk's Import SVG (Rayon, Sep '26): an .svg file becomes Annotations
 * you can edit, grouped and picked so they move as one, in one undo step
 * (document/svg-import.ts). It comes in by a drop on the Page (where it is
 * dropped) or the Import SVG command (the middle of the Viewport).
 */

/** Where the last file drop landed, so the drawing goes under the pointer. */
let lastDrop: { x: number; y: number; at: number } | null = null;

function rememberDrops(): void {
  if (typeof document === "undefined") return;
  // Capture phase: the Viewport's own drop handler hands on the file, not the spot.
  document.addEventListener("drop", (event) => {
    lastDrop = { x: event.clientX, y: event.clientY, at: Date.now() };
  }, { capture: true });
}

function dropPoint(): Point | undefined {
  const d = editDesk();
  const drop = lastDrop;
  lastDrop = null;
  if (!d || !drop || Date.now() - drop.at > 5000) return undefined;
  const p = d.pointFromEvent({ clientX: drop.x, clientY: drop.y } as PointerEvent);
  return Number.isFinite(p.xIn) && Number.isFinite(p.yIn) ? p : undefined;
}

function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".svg,image/svg+xml";
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener("cancel", () => resolve(null), { once: true });
    input.click();
  });
}

export { isSvgFileName };

/**
 * Import an SVG onto the open Page. `file` from a drop or a picker; none asks
 * for one. Returns the words to show, with "error" when nothing landed.
 */
export async function importSvg(file?: File | null): Promise<{ words: string; tone?: "error" } | null> {
  const at = file ? dropPoint() : undefined;
  const d = editDesk();
  if (!d) return { words: "Open a Page with a Viewport to import an SVG.", tone: "error" };
  const picked = file ?? (await pickFile());
  if (!picked) return null;
  if (!isSvgFileName(picked.name, picked.type)) return { words: `${picked.name} is not an SVG. Pick a file that ends in .svg.`, tone: "error" };
  let text: string;
  try {
    text = await picked.text();
  } catch {
    return { words: `Plot can't read ${picked.name}.`, tone: "error" };
  }
  const desk = editDesk();
  if (!desk) return null;
  try {
    const imported = svgImport({ text, fileName: picked.name, sheet: desk.sheet, at });
    const placed = send(imported.action, "Import SVG", true);
    if (!placed) return { words: `Plot can't place ${picked.name} on this Page.`, tone: "error" };
    setPicks(imported.action.shapes.map((shape) => ({ kind: "shape" as const, id: shape.id })));
    return { words: imported.words };
  } catch (error) {
    return { words: failureWords(`Plot can't import ${picked.name}.`, error), tone: "error" };
  }
}

let installed = false;

export function installImportSvg(): void {
  if (installed) return;
  installed = true;
  rememberDrops();
  const run = (): void => {
    if (blocksEdits()) return;
    void importSvg().then((said) => {
      if (said) say(said.words, said.tone);
    });
  };
  registerCommand({
    id: "import-svg",
    label: "Import SVG",
    icon: "file",
    alias: "IMPORT",
    words: "svg vector drawing logo icon import insert illustrator inkscape figma lines",
    run,
    enabled: () => editDesk() !== null,
  });
  // The Place menu's row (shell/tool-bar.ts): the dock is painted again often, so listen once on the page.
  if (typeof document !== "undefined") {
    document.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("[data-import-svg]")) run();
    });
  }
}
