import { customSymbolSvg } from "../document/custom-symbol.ts";
import { dropSizeInches, findBlock } from "../document/device.ts";
import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { PX_PER_IN } from "./camera.ts";
import { blockFigureKey, figureSvg } from "./figures.ts";

/**
 * While a Block is armed, its symbol rides the pointer at the size it will
 * drop, faded, as Rayon's block does: he sees where the next one lands
 * before he clicks. It sits in the Device layer, takes no clicks, and goes
 * when the pointer leaves the plan or placing ends.
 */

const GHOST = "data-place-ghost";

export function paintPlaceGhost(input: { viewport: HTMLElement; document: PlotDocument | undefined; sheet: Sheet; blockId: string; xIn: number; yIn: number }): void {
  const layer = input.viewport.querySelector<HTMLElement>("[data-device-layer]");
  const block = input.document ? findBlock(input.document.stencil, input.blockId) : undefined;
  if (!layer || !block || !input.document) {
    clearPlaceGhost(input.viewport);
    return;
  }
  let ghost = layer.querySelector<HTMLElement>(`[${GHOST}]`);
  if (!ghost || ghost.dataset.blockId !== block.id) {
    ghost?.remove();
    const size = dropSizeInches(block, input.sheet, input.document.symbolSizeIn);
    ghost = document.createElement("div");
    ghost.setAttribute(GHOST, "");
    ghost.dataset.blockId = block.id;
    ghost.className = "place-ghost";
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.setProperty("--w", `${size.widthIn * PX_PER_IN}px`);
    ghost.style.setProperty("--h", `${size.heightIn * PX_PER_IN}px`);
    ghost.innerHTML = (block.customArt ? customSymbolSvg(block.customArt) : figureSvg(blockFigureKey(block)));
    layer.append(ghost);
  }
  ghost.style.left = `${input.xIn * PX_PER_IN}px`;
  ghost.style.top = `${input.yIn * PX_PER_IN}px`;
}

export function clearPlaceGhost(root: ParentNode): void {
  root.querySelector(`[${GHOST}]`)?.remove();
}
