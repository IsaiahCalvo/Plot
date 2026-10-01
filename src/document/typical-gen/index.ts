/**
 * Typical generator: builds Schneider-style typical details (door elevations
 * or ceiling sections, keyed list, operation notes, wiring diagram) from data.
 * Pure: no DOM, no Project model. Output is paper-inch geometry plus SVG.
 */
export type * from "./types.ts";
export { TERMINAL_KINDS } from "./types.ts";
export { WEIGHT, TEXT, type Drawing, type Prim, type Box } from "./geometry.ts";
export { ADA, adaProblem, mountToAff, resolveHeights, type Conflict, type HeightResult, type Move } from "./heights.ts";
export { generateTypical, type TypicalOut, type TypicalReport } from "./detail.ts";
export { wiringDiagram, type Segment, type WiringOut } from "./wiring.ts";
export { findCrossings, segmentEntersBox, segmentsCross } from "./check.ts";
export { findCollisions, textBox, type Collision } from "./collisions.ts";
export { drawingToSvg } from "./svg.ts";
export { CARD_READER, CARD_READER_OSDP, CARD_READER_WIEGAND, DOOR_A1, L1_WIEGAND, withDoorSize, withWiegandReader } from "./presets/door-a1.ts";
export { DOOR_STRIKE } from "./presets/door-strike.ts";
export { CAMERA_N1 } from "./presets/camera-n1.ts";
export { avViews, viewParts } from "./av-view.ts";
export { avWiringDiagram } from "./av-wiring.ts";
export {
  AV_TYPICALS,
  ATTENUATOR_S9,
  CALL_SWITCH_S8,
  HEAD_END_S10,
  HORN_S3,
  IP_SPEAKER_S7,
  SIREN_S4,
  SPEAKER_S1,
  SPEAKER_S2,
  SPEAKER_STROBE_S6,
  STROBE_S5,
} from "./presets/av-index.ts";
