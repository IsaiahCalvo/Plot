/**
 * Typical generator: builds Schneider-style typical details (door elevations
 * or ceiling sections, keyed list, operation notes, wiring diagram) from data.
 * Pure: no DOM, no Project model. Output is paper-inch geometry plus SVG.
 */
export type * from "./types.ts";
export { TERMINAL_KINDS } from "./types.ts";
export { LOCK_HOMES, isLockCable, isLockHome, type LockHome } from "./lock-home.ts";
export { WEIGHT, TEXT, type Drawing, type Prim, type Box } from "./geometry.ts";
export { ADA, adaProblem, mountToAff, resolveHeights, type Conflict, type HeightResult, type Move } from "./heights.ts";
export { generateTypical, type TypicalOut, type TypicalReport } from "./detail.ts";
export { wiringDiagram, type Segment, type WiringOut } from "./wiring.ts";
export { findCrossings, segmentEntersBox, segmentsCross } from "./check.ts";
export { findCollisions, leaderCrossings, textBox, type Collision } from "./collisions.ts";
export { drawingToSvg } from "./svg.ts";
export { CARD_READER, CARD_READER_OSDP, CARD_READER_SE011, CARD_READER_WIEGAND, DOOR_A1, DOOR_A1_OSDP, L5_WIEGAND, withDoorSize, withWiegandReader } from "./presets/door-a1.ts";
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
export { AV_TYPICALS, V1, V2, V3, V4, V5, V6, V7, V8, V9, V10 } from "./presets/av-index.ts";
export { DOOR_VERKADA_MORTISE, DOOR_VERKADA_NO_REX, DOOR_VERKADA_STRIKE } from "./presets/door-verkada.ts";
export { DOOR_VERKADA_MAGLOCK } from "./presets/door-verkada-maglock.ts";
export { DOOR_VERKADA_INTERCOM, VERKADA_TD53 } from "./presets/door-verkada-intercom.ts";
export { VERKADA_READER, controllerTerminations } from "./presets/door-verkada-parts.ts";
export { AD400_LOCK, DOOR_WIRELESS_PIM, PIM400 } from "./presets/door-wireless-pim.ts";
export { SENSOR_VAPE_M5, VERKADA_SV23 } from "./presets/sensor-vape.ts";
export { NET_TYPICALS, NET_J1, NET_J2, NET_J3, NET_J4, NET_W1, NET_W2, NET_W3, NET_W4, NET_U1, NET_U2 } from "./presets/net-index.ts";
export { INTRUSION_M6 } from "./presets/intrusion.ts";
export { LENS_TYPICALS } from "./presets/lens-index.ts";
export { CLOCK_TYPICALS } from "./presets/clock.ts";
export { CELLULAR_M7 } from "./presets/cellular.ts";
export { DOOR_WIRELESS_C1 } from "./presets/door-wireless-c1.ts";
export { GATEWAY_M4 } from "./presets/gateway-pim.ts";
export { GATEWAY_M12 } from "./presets/gateway-pim1501.ts";
export { SERVER_M13 } from "./presets/server-shelf.ts";
export { GATEWAY_M10, GWE } from "./presets/gateway-gwe.ts";
export { DOOR_WIRELESS_C3, LE_LOCK } from "./presets/door-wireless-le.ts";
export { RADIO_M8, RADIO_M9 } from "./presets/radio-ptp.ts";
export { NQ_AMP_V18 } from "./presets/av-nyquist-amp.ts";
