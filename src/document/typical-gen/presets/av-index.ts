import type { TypicalSpec } from "../types.ts";
import { HORN_S3, SPEAKER_S1, SPEAKER_S2 } from "./av-speakers.ts";
import { SIREN_S4, SPEAKER_STROBE_S6, STROBE_S5 } from "./av-alerts.ts";
import { CALL_SWITCH_S8, IP_SPEAKER_S7 } from "./av-ip.ts";
import { ATTENUATOR_S9, HEAD_END_S10 } from "./av-head.ts";

/**
 * The AV / paging typicals, family S (speakers and paging), in code order.
 * S keeps clear of Schneider's door (A–G), intercom (K), misc (M) and camera
 * (N–R) families; their field cables use codes P1–P4 (paging) and A1 (CAT6).
 */
export const AV_TYPICALS: readonly TypicalSpec[] = [
  SPEAKER_S1,
  SPEAKER_S2,
  HORN_S3,
  SIREN_S4,
  STROBE_S5,
  SPEAKER_STROBE_S6,
  IP_SPEAKER_S7,
  CALL_SWITCH_S8,
  ATTENUATOR_S9,
  HEAD_END_S10,
];

export { ATTENUATOR_S9, CALL_SWITCH_S8, HEAD_END_S10, HORN_S3, IP_SPEAKER_S7, SIREN_S4, SPEAKER_S1, SPEAKER_S2, SPEAKER_STROBE_S6, STROBE_S5 };
