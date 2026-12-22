/**
 * Ctrl+drag (Cmd+drag on a Mac) drops a copy and leaves the original where it
 * was, as Visio and draw.io do:
 *
 * - Visio: "Press and hold the Ctrl key while you drag the shape that you want
 *   to duplicate. Visio creates a copy of the selected shape under the mouse
 *   pointer. Release the mouse button to place the duplicate shape."
 *   (support.microsoft.com, "Shape basics").
 * - draw.io: "Hold Ctrl and drag a shape that is already on the drawing canvas
 *   to clone (duplicate) it. This shortcut can also clone multiple selected
 *   shapes and connectors." macOS uses Cmd (drawio.com, "Modifier shortcuts
 *   in diagrams"). Its code: `Graph.isCloneEvent` is Ctrl, or Cmd on a Mac;
 *   `mxGraphHandler` reads it again on every keydown and keyup during the drag
 *   (so pressing or letting go of the key mid-drag swaps copy and move), and
 *   on the release, which decides. The copies come out in one model update
 *   (one undo step) and are left picked (`setSelectionCells`).
 *
 * The pointer wears the copy cursor (an arrow with a plus) while a drag
 * would copy, as Visio's pointer shows a plus.
 */

/** Ctrl, or Cmd on a Mac: draw.io's `isCloneEvent`. */
export function isCopyEvent(event: { readonly ctrlKey: boolean; readonly metaKey: boolean }): boolean {
  return event.ctrlKey || event.metaKey;
}

export type CopyWatch = {
  /** Copy right now. */
  readonly copy: () => boolean;
  /** A pointer event of the drag: its keys say copy or move too. */
  readonly see: (event: { readonly ctrlKey: boolean; readonly metaKey: boolean }) => void;
  readonly stop: () => void;
};

/**
 * Follow Ctrl/Cmd through one drag. `changed` runs when it flips, so the
 * preview can swap between the moved original and the copy.
 */
export function watchCopyKey(initial: boolean, changed: (copy: boolean) => void): CopyWatch {
  let copy = initial;
  const set = (next: boolean): void => {
    if (next === copy) return;
    copy = next;
    showCursor(copy);
    changed(copy);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Control" || event.key === "Meta" || event.type === "keydown") set(isCopyEvent(event));
  };
  // The window losing focus mid-drag (Cmd+Tab) never sends the keyup.
  const onBlur = (): void => set(false);
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", onKey, true);
  window.addEventListener("blur", onBlur);
  showCursor(copy);
  return {
    copy: () => copy,
    see: (event) => set(isCopyEvent(event)),
    stop: () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
      window.removeEventListener("blur", onBlur);
      showCursor(false);
    },
  };
}

function showCursor(on: boolean): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("is-copy-drag", on);
}

/**
 * Leave a still picture of the dragged things at home while a copy drag is
 * on: the original stays put and the thing under the pointer is the copy.
 * Each node is cloned into a sibling of its layer (the layers are repainted
 * whole during a drag, so a clone inside one would be thrown away). The
 * clones carry no ids, so nothing can pick or find them.
 */
export function homeClones(nodes: readonly Element[]): { readonly show: (on: boolean) => void; readonly drop: () => void } {
  const byLayer = new Map<Element, Element[]>();
  for (const node of nodes) {
    // A node inside another one listed comes along with it.
    if (nodes.some((other) => other !== node && other.contains(node))) continue;
    const layer = node.parentElement;
    if (!layer) continue;
    byLayer.set(layer, [...(byLayer.get(layer) ?? []), node]);
  }
  const made: { shell: Element; layer: Element; find: string | null }[] = [];
  for (const [layer, inside] of byLayer) {
    // A layer repainted whole is a new element: its own data attribute finds it again.
    const mark = layer.getAttributeNames().find((name) => name.startsWith("data-"));
    const shell = layer.cloneNode(false) as Element;
    for (const name of [...shell.getAttributeNames()]) {
      if (name.startsWith("data-")) shell.removeAttribute(name);
    }
    shell.removeAttribute("id");
    shell.setAttribute("data-copy-home", "");
    shell.setAttribute("aria-hidden", "true");
    for (const node of inside) {
      const copy = node.cloneNode(true) as Element;
      strip(copy);
      shell.append(copy);
    }
    made.push({ shell, layer, find: mark ? `[${mark}]` : null });
  }
  const root = nodes[0]?.closest("[data-desk]") ?? document;
  let on = false;
  const show = (next: boolean): void => {
    if (next === on) return;
    on = next;
    for (const one of made) {
      if (!on) { one.shell.remove(); continue; }
      const layer = one.layer.isConnected ? one.layer : one.find ? root.querySelector(one.find) : null;
      if (layer) {
        one.layer = layer;
        layer.before(one.shell);
      }
    }
  };
  return { show, drop: () => show(false) };
}

/** A pick's grips and frame never stay home: the copy under the pointer is what is picked. */
const PICK_MARKS = "[data-handle-layer], .handle-layer, .select-frame, [data-handle], .handle-pad, [data-resize-layer]";

/** What only sets a mark's look: which side its tag sits, and how a Device that is not new draws. */
const LOOKS = new Set(["data-tag-side", "data-tag-laid", "data-status"]);
export const keepsLook = (name: string): boolean => LOOKS.has(name);

function strip(node: Element): void {
  node.querySelectorAll(PICK_MARKS).forEach((mark) => mark.remove());
  for (const el of [node, ...node.querySelectorAll("*")]) {
    el.removeAttribute("id");
    for (const name of [...el.getAttributeNames()]) {
      if (name.startsWith("data-") && !keepsLook(name)) el.removeAttribute(name);
    }
    el.classList.remove("is-selected", "is-picked", "is-dragging");
  }
}
