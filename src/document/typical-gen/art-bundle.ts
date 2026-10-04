import type { SymbolAsset } from "./symbols/types.ts";
import type { ProductStencil } from "./symbols/products/types.ts";
import type { Scene } from "./scenes/types.ts";
import { SCHNEIDER_SYMBOLS } from "./symbols/schneider-symbols.ts";
import { AXIS_SYMBOLS } from "./symbols/axis-symbols.ts";
import { BOGEN_SYMBOLS } from "./symbols/bogen-symbols.ts";
import { CAMERA_ART } from "./symbols/camera-art.ts";
import { CAMERA_ART_GX } from "./symbols/camera-art-gx.ts";
import { CAMERA_SHAPES } from "./camera-shape-set.ts";
import { STENCILS as VERKADA } from "./symbols/products/verkada/index.ts";
import { STENCILS as AXIS } from "./symbols/products/axis/index.ts";
import { STENCILS as SCHLAGE } from "./symbols/products/schlage/index.ts";
import { STENCILS as ALLEGION } from "./symbols/products/allegion/index.ts";
import { STENCILS as ASSA_ABLOY } from "./symbols/products/assa-abloy/index.ts";
import { STENCILS as MISC } from "./symbols/products/misc/index.ts";
import { STENCILS as BOGEN } from "./symbols/products/bogen/index.ts";
import { STENCILS as LENS } from "./symbols/products/lens/index.ts";
import { STENCILS as ALGO } from "./symbols/products/algo/index.ts";
import { STENCILS as HONEYWELL } from "./symbols/products/honeywell/index.ts";
import { STENCILS as WILSON } from "./symbols/products/wilson/index.ts";
import { STENCILS as UBIQUITI } from "./symbols/products/ubiquiti/index.ts";
import { STENCILS as HAND } from "./symbols/products/hand/index.ts";
import { SCENE_LIST } from "./scenes/all.ts";
import { VERKADA_BOARD_ART } from "../panel-layout/verkada-board-art.ts";

/**
 * All the drawing art in one module (art.ts says who loads it when). Data
 * only: a new maker's stencils, symbol set or scene list is added here.
 */
export interface ArtBundle {
  /** Symbols by id (symbols/index.ts `symbolAsset`), in the order later ids win. */
  readonly symbols: Readonly<Record<string, SymbolAsset>>;
  /** Product stencils in catalog order (symbols/products/index.ts). */
  readonly stencils: readonly ProductStencil[];
  /** The lifted Schneider scenes (scenes/index.ts). */
  readonly scenes: readonly Scene[];
  /** Verkada's board fronts (panel-layout/draw-verkada.ts). */
  readonly boards: typeof VERKADA_BOARD_ART;
}

export const ART: ArtBundle = {
  symbols: { ...SCHNEIDER_SYMBOLS, ...AXIS_SYMBOLS, ...CAMERA_ART, ...CAMERA_ART_GX, ...CAMERA_SHAPES, ...BOGEN_SYMBOLS },
  stencils: [...VERKADA, ...AXIS, ...SCHLAGE, ...ALLEGION, ...ASSA_ABLOY, ...MISC, ...BOGEN, ...LENS, ...ALGO, ...HONEYWELL, ...WILSON, ...UBIQUITI, ...HAND],
  scenes: SCENE_LIST,
  boards: VERKADA_BOARD_ART,
};
