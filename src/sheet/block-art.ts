import { pendingLibraryTypical } from "../document/block-defaults.ts";
import { customSymbolSvg } from "../document/custom-symbol.ts";
import type { Block, Device, PlotDocument } from "../document/model.ts";
import { drawnSymbol } from "../document/plan-symbols.ts";
import { blockFigureKey, figureSvg } from "./figures.ts";

/**
 * A Block as its tile and the ghosts under the pointer draw it: the symbol a
 * drop of it puts on the plan, in the job's own symbol set. They drew every
 * camera as one stock figure in the EDC set, so a Line job's tile and ghost
 * showed a triangle and the drop landed as a dome.
 */
export function blockArtSvg(document: PlotDocument, block: Block): string {
  if (block.customArt) return customSymbolSvg(block.customArt);
  // A drop copies the Block's library Typical into the job first (readyBlockDefault), and the Typical narrows the symbol.
  const pending = pendingLibraryTypical(block.defaultTypicalId, document.typicals);
  const host = pending ? { ...document, typicals: [...document.typicals, { ...pending, id: block.defaultTypicalId! }] } : document;
  const next = { id: "", name: "", blockId: block.id, placement: { kind: "unplaced" } } as unknown as Device;
  const drawn = drawnSymbol(host, next);
  return drawn ? figureSvg(drawn.key, "", drawn.style) : figureSvg(blockFigureKey(block));
}
