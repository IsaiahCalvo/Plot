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
export { CARD_READER, CARD_READER_OSDP, CARD_READER_SE011, CARD_READER_WIEGAND, DOOR_A1, DOOR_A1_OSDP, L1_WIEGAND, withDoorSize, withWiegandReader } from "./presets/door-a1.ts";
export { DOOR_STRIKE } from "./presets/door-strike.ts";
export { CAMERA_N1 } from "./presets/camera-n1.ts";
export { ELECTRIC_STRIKE, MORTISE_LOCK_REX, exitDevice, maglock, powerTransfer, type ExitDeviceOptions, type MaglockOptions } from "./presets/hardware-locks.ts";
export { adaActuator, doorContact, glassBreak, rexMotion, rexPushButton } from "./presets/hardware-devices.ts";
export { doorOperator, overheadContact, powerSupplyPs914, turnstileController } from "./presets/hardware-more.ts";
export { DOOR_MAGLOCK, DOOR_STRIKE_MOTION } from "./presets/door-separate.ts";
export { DOOR_PAIR_EXIT } from "./presets/door-pair.ts";
export { DOOR_CAGE, DOOR_OVERHEAD, DOOR_SLIDER } from "./presets/openings.ts";
export { TURNSTILE } from "./presets/turnstile.ts";
export { cameraTypical, type CameraInput, type Side, type Step } from "./camera-typical.ts";
export { CAMERAS, MOUNTS, type CameraForm, type Product } from "./camera-catalog.ts";
export { chainWiring } from "./camera-wiring.ts";
export { cameraHeightProblems } from "./camera-heights.ts";
export { ROCK_CENTER_CAMERAS } from "./presets/camera-rock-center.ts";
export { MADISON_550_CAMERAS } from "./presets/camera-550-madison.ts";
export { COLUMBIA_CAMERAS } from "./presets/camera-columbia.ts";
export { GALAXY_CAMERAS } from "./presets/camera-galaxy.ts";
export { EDC_CAMERAS } from "./presets/camera-library.ts";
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
