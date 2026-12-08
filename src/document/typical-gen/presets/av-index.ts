import type { TypicalSpec } from "../types.ts";
import { HORN_V3, SPEAKER_V1, SPEAKER_V2 } from "./av-speakers.ts";
import { SIREN_V4, SPEAKER_STROBE_V6, STROBE_V5 } from "./av-alerts.ts";
import { CALL_SWITCH_V8, IP_CEILING_CALL_V34, IP_CLOCK_SPEAKER_V92, IP_SPEAKER_V7, IP_WALL_SPEAKER_V33 } from "./av-ip.ts";
import { ATTENUATOR_V9, HEAD_END_V10 } from "./av-head.ts";
import { LENS_NYQUIST_V15, NQ_ZONE_V11, STATION_V14 } from "./av-nyquist.ts";
import { ALGO_PCM_V12, ALGO_ZONES_V13, LENS2_PCM_V16 } from "./av-legacy.ts";
import { NQ_HEAD_V17 } from "./av-nyquist-head.ts";
import { NQ_AMP_V18 } from "./av-nyquist-amp.ts";
import { PHONE_HEAD_V35, VAR_STROBE_V36 } from "./av-phone-head.ts";
import { BIDIRECTIONAL_HORN_V19, CABINET_A2T_V26, CABINET_A6T_V25, FOREGROUND_S5T_V27, HIDDEN_SPEAKER_V24, HORN_BZ11_V31, IN_WALL_V23, IP_SPEAKER_V21 } from "./av-library-2.ts";
import { DROP_IN_V20, DROP_IN_V37, METAL_BOX_V22 } from "./av-speakers-2.ts";
import { CALL_SWITCH_V39, IP_RETROFIT_V38, VANDAL_CALL_SWITCH_V40 } from "./av-nyquist-retro.ts";
import { HUNG_SPEAKER_V28, MIC_PLATE_V29, SOUND_RACK_V30 } from "./av-gym.ts";
import { FIELD_SOUND_RACK_V32 } from "./av-field.ts";
import { DESK_MIC_V41 } from "./av-desk-mic.ts";
import { AXIS_CONSOLE_V49, AXIS_DISPLAY_V42, AXIS_MINI_DISPLAY_V43, AXIS_STROBE_SPEAKER_V44 } from "./av-axis.ts";
import { PURVIS_BEACON_V45, PURVIS_DORM_REMOTE_V46, PURVIS_HEAD_V48, PURVIS_MIC_V50, PURVIS_NOISE_SENSOR_V47 } from "./av-purvis.ts";

/**
 * The AV / paging typicals, family V (voice and paging), in code order. No
 * Schneider set (A–I, K, L, M, N–R, S) and not Elyon's Rock Center AV set
 * ("Speaker S7") uses V, so a V tag reads as paging only. Their field cables
 * use codes U1–U4, which appear in no Schneider or Elyon legend, and A1 (CAT6).
 */

/** Fill each conductor's landings from the lines that draw it, so the library and terminal editor see them. */
export function withLandings(spec: TypicalSpec): TypicalSpec {
  const cables = spec.cables.map((c) => {
    const lines = (spec.avLines ?? []).filter((l) => l.cable === c.id);
    if (!lines.length || !c.conductors.length) return c;
    const conductors = c.conductors.map((k, i) => ({
      ...k,
      to: lines.flatMap((l) => [...(l.from ? [l.from] : []), ...l.drops].filter((st) => st.lands[i]).map((st) => ({ part: st.part, terminal: st.lands[i]! }))),
    }));
    return { ...c, conductors };
  });
  return { ...spec, cables };
}

export const AV_TYPICALS: readonly TypicalSpec[] = [
  SPEAKER_V1,
  SPEAKER_V2,
  HORN_V3,
  SIREN_V4,
  STROBE_V5,
  SPEAKER_STROBE_V6,
  IP_SPEAKER_V7,
  CALL_SWITCH_V8,
  ATTENUATOR_V9,
  HEAD_END_V10,
  // School paging (2026-10-02, docs/reference/paging-design.md 5e): Nyquist C4000 on existing 70 V wire is EDC's default.
  NQ_ZONE_V11,
  ALGO_PCM_V12,
  ALGO_ZONES_V13,
  STATION_V14,
  LENS_NYQUIST_V15,
  LENS2_PCM_V16,
  NQ_HEAD_V17,
  // A Nyquist amplifier as its own Device (the AMP Block), 2026-10-03.
  NQ_AMP_V18,
  // From the ClickUp rebuilds (2026-11-03): BDT30A horn, CSD2X2VRU drop-in, Algo 8180 PoE speaker, MB8TSLVR metal box.
  BIDIRECTIONAL_HORN_V19,
  DROP_IN_V20,
  IP_SPEAKER_V21,
  METAL_BOX_V22,
  // Saddle River S19-4: JBL Control 126WT, AtlasIED SHS-3T2, Bogen A6T and A2T.
  IN_WALL_V23,
  HIDDEN_SPEAKER_V24,
  CABINET_A6T_V25,
  CABINET_A2T_V26,
  // Saddle River's two S5TW (Nov 10 content check).
  FOREGROUND_S5T_V27,
  // Gym sound (ClickUp job 39, City of Elizabeth, 2026-11-13): JBL AC599 hung speaker, wall mic plate, sound rack.
  HUNG_SPEAKER_V28,
  MIC_PLATE_V29,
  SOUND_RACK_V30,
  // Verkada BZ11 network horn (Trenton, hub jobs 68 and 69; Bunge, job 83).
  HORN_BZ11_V31,
  // Field sound rack (Crosby HS, hub job 104 gap 4): SCM800, Prism 4x4, Crown CDi 4|600 on 70 V lines.
  FIELD_SOUND_RACK_V32,
  // Newmark (hub job 142 gap 2): the Nyquist wall speaker with no call switch, and the ceiling speaker with one.
  IP_WALL_SPEAKER_V33,
  IP_CEILING_CALL_V34,
  IP_CLOCK_SPEAKER_V92,
  // Specialty Steel (hub job 09 gaps 8, 9): the 8301 and TPU600-G2 telephone head end, and the VAR1 strobe on its loop.
  PHONE_HEAD_V35,
  VAR_STROBE_V36,
  // Blind test set 9 (owner OK 2026-12-02): Fox Lane MS E5.01 schedules the plain CSD2X2 (V37); Baxter ES E402 notes 3
  // and 9 put an IP module on each kept speaker box (V38), call switches on their own (V39) and vandal-resistant ones (V40).
  DROP_IN_V37,
  IP_RETROFIT_V38,
  CALL_SWITCH_V39,
  VANDAL_CALL_SWITCH_V40,
  // The office's desk paging mic (KAL-612 set 10 job 03; EDC's OWNCS design, blind test set 2 job 08 Nyquist PA p.7).
  DESK_MIC_V41,
  // Axis network audio (blind test set 11 job 02: the parts list on bid pages 60 to 66 and Addendum 3 Q21; owner OK
  // 2026-12-02): the C1710 with its C8310 wired from the speaker (V42), the C1720 mini display (V43), the D4200-VE (V44).
  AXIS_DISPLAY_V42,
  AXIS_MINI_DISPLAY_V43,
  AXIS_STROBE_SPEAKER_V44,
  // Purvis station alerting with paging (blind test set 11 job 03: T-020, T-400, T-504; Purvis's FSAS page and bills;
  // owner OK 2026-12-02): beacon loudspeaker (V45), dorm remote (V46), noise sensor (V47), head end (V48).
  PURVIS_BEACON_V45,
  PURVIS_DORM_REMOTE_V46,
  PURVIS_NOISE_SENSOR_V47,
  PURVIS_HEAD_V48,
  // The Axis paging console and its gooseneck (blind test set 11 job 02, bid pages 64 and 67; fix 180).
  AXIS_CONSOLE_V49,
  // Purvis's paging mic for its SCU (blind test set 11 job 03 gap 8; Purvis bills, Washoe County 2021 and 2024; fix 181).
  PURVIS_MIC_V50,
].map(withLandings);

const byCode = (code: string) => AV_TYPICALS.find((t) => t.code === code)!;
export const V1 = byCode("V1");
export const V2 = byCode("V2");
export const V3 = byCode("V3");
export const V4 = byCode("V4");
export const V5 = byCode("V5");
export const V6 = byCode("V6");
export const V7 = byCode("V7");
export const V8 = byCode("V8");
export const V9 = byCode("V9");
export const V10 = byCode("V10");
export const V11 = byCode("V11");
export const V14 = byCode("V14");
export const V15 = byCode("V15");
export const V16 = byCode("V16");
export const V17 = byCode("V17");
export const V18 = byCode("V18");
export const V19 = byCode("V19");
export const V20 = byCode("V20");
export const V21 = byCode("V21");
export const V22 = byCode("V22");
export const V23 = byCode("V23");
export const V24 = byCode("V24");
export const V25 = byCode("V25");
export const V26 = byCode("V26");
export const V27 = byCode("V27");
export const V28 = byCode("V28");
export const V29 = byCode("V29");
export const V30 = byCode("V30");
