import { isIlluminatorTypical } from "./illuminator.ts";
import { PLAIN_SEC_N } from "./camera-note.ts";
import { EDC_N5, EDC_N39, EDC_N1, EDC_N7, EDC_N8, EDC_N9, EDC_N10, EDC_N14, EDC_N15, EDC_N17, EDC_P1, EDC_P3, EDC_P2, EDC_Q1, EDC_Q2, EDC_Q4, EDC_R1, EDC_R2, EDC_R3, EDC_R5, EDC_R6, EDC_R10, EDC_R11, EDC_N62, EDC_R16, EDC_N26, EDC_P4, EDC_Q5, EDC_Q6, EDC_Q7, EDC_Q18, EDC_R12, EDC_N20, EDC_N23, EDC_N24, EDC_R15, EDC_N11, EDC_N31, EDC_N32, EDC_R19, EDC_Q8, EDC_N35, EDC_Q13, EDC_N27, EDC_N28, EDC_N29, EDC_N30, EDC_P6, EDC_R4, EDC_N33, EDC_N34, EDC_Q11, EDC_Q12, EDC_R20, EDC_N36, EDC_N37, EDC_N45, EDC_P7, EDC_P10, EDC_P11, EDC_P12, EDC_P13, EDC_P14, EDC_N43, EDC_N44, EDC_Q15, EDC_R27, EDC_R29 } from "./typical-gen/presets/camera-library.ts";
import { EDC_N12, EDC_N13, EDC_Q3, EDC_Q16, EDC_Q17, EDC_S1, EDC_S2, EDC_S3, EDC_R17, EDC_R21, EDC_S4, EDC_S5, EDC_S6, EDC_Q10 } from "./typical-gen/presets/camera-pole-ptz-lpr.ts";
import { EDC_MOUNT_CAMERAS, EDC_N19, EDC_N40, EDC_N41, EDC_N42 } from "./typical-gen/presets/camera-mounts.ts";
import { EDC_KAL606_CAMERAS, EDC_P9, EDC_Q14 } from "./typical-gen/presets/camera-kal606.ts";
import { AXIS_CAMERAS } from "./typical-gen/presets/camera-axis.ts";
import { AVIGILON_CAMERAS, AVIGILON_CEILING_MULTISENSORS, withAvigilonExtras } from "./typical-gen/presets/camera-avigilon.ts";
import { PELCO_CAMERAS } from "./typical-gen/presets/camera-pelco.ts";
import { LIBRARY_550_CAMERAS } from "./typical-gen/presets/camera-550-library.ts";

/** A mount Typical as the library ships it (its home-run words to the switch), so a Block's Typical is that same one. */
const mountTypical = (code: string): TypicalSpec => EDC_MOUNT_CAMERAS.find((spec) => spec.code === code)!;
import type { TypicalSpec } from "./typical-gen/types.ts";
import { systemTypical } from "./typicals-builtin-systems.ts";
import type { Typical } from "./typicals.ts";

/**
 * EDC's Verkada cameras in the built-in library, one per Verkada camera Block
 * (2026-10-03): EDC mostly installs Verkada, so a dropped CD43 comes with its
 * dome detail, its key rows ("Verkada, Fixed Dome Camera, CD43") and its A1
 * cable, and nobody retypes the maker and model. Library ids say "vk" so they
 * never meet Schneider's Axis N1 (lib-camera-n1).
 */

/** The Block, its Verkada model, and the detail it takes. */
export const VERKADA_CAMERA_BLOCKS: readonly { readonly blockId: string; readonly model: string; readonly spec: TypicalSpec }[] = [
  { blockId: "block-vk-cd43", model: "CD43", spec: EDC_N1 },
  { blockId: "block-vk-cd53", model: "CD53", spec: EDC_N14 },
  { blockId: "block-vk-cd63", model: "CD63", spec: EDC_N15 },
  // Outdoor domes on a wall (Englewood Parks, Kent Place, 2026-11-03): the CD43-E on its L-bracket (N16, as Davion), the
  // CD63-E on it too (N18, Cape May's calculators), the older CD52-E on the arm with the pendant cap (N20, Kent Place's order),
  // the CD53-E on its junction box (N19, as Varisco).
  { blockId: "block-vk-cd43e", model: "CD43-E", spec: mountTypical("N16") },
  { blockId: "block-vk-cd52e", model: "CD52-E", spec: EDC_N20 },
  { blockId: "block-vk-cd53e", model: "CD53-E", spec: EDC_N19 },
  { blockId: "block-vk-cd63e", model: "CD63-E", spec: mountTypical("N18") },
  { blockId: "block-vk-cm42", model: "CM42", spec: EDC_N7 },
  { blockId: "block-vk-cm41e", model: "CM41-E", spec: EDC_N23 },
  { blockId: "block-vk-cb53", model: "CB53-E", spec: EDC_Q1 },
  { blockId: "block-vk-cb52", model: "CB52-E", spec: EDC_Q6 },
  { blockId: "block-vk-cb62", model: "CB62-E", spec: EDC_Q5 },
  { blockId: "block-vk-cb62te", model: "CB62-TE", spec: EDC_Q7 },
  { blockId: "block-vk-cb63", model: "CB63-E", spec: EDC_Q4 },
  { blockId: "block-vk-ch52", model: "CH52-E", spec: EDC_R12 },
  { blockId: "block-vk-ch53", model: "CH53-E", spec: EDC_R1 },
  { blockId: "block-vk-ch63", model: "CH63-E", spec: EDC_R5 },
  { blockId: "block-vk-cy53", model: "CY53-E", spec: EDC_R2 },
  { blockId: "block-vk-cy63", model: "CY63-E", spec: EDC_R6 },
  { blockId: "block-vk-cp63", model: "CP63-E", spec: EDC_S2 },
  { blockId: "block-vk-cp52", model: "CP52-E", spec: EDC_S3 },
  { blockId: "block-vk-cf83", model: "CF83-E", spec: EDC_P1 },
];

export function verkadaCameraLibraryId(spec: Pick<TypicalSpec, "code">): string {
  return `lib-camera-vk-${spec.code.toLowerCase()}`;
}

const SEC_N = "Reference to SEC-N series drawings for mounting type.";
export { PLAIN_SEC_N };

/**
 * The mounts EDC's Verkada calculators buy that the traced details do not draw (Haven at Davidson, Sea Girt Library and
 * Fuel One, hub jobs 119 to 121): a wall bullet on ACC-MNT-SJBOX-1 and no Ditek surge (EDC's Verkada jobs buy none),
 * an L-bracket dome on an SJBOX, the CM42 on its MJBOX. An extra row prints in the key past the drawn parts and the
 * Bill of Materials buys it (typical-gen-input keyExtras); the drawn Ditek row stays keyed with qty 0, "(not used)".
 */
const SJBOX_ROW = { description: "Square Junction Box Mount", maker: "Verkada", partNumber: "ACC-MNT-SJBOX-1" };
const MJBOX_ROW = { description: "Mini Junction Box Mount", maker: "Verkada", partNumber: "ACC-MNT-MJBOX-1" };
// The multisensor's pendant cap: Verkada's four-camera cap, Ø 262 x 53 mm, 1.5 in NPT on top for the pipe (accessories
// catalog p.24; HPEND-1 install guide). Rocket arena's design buys it for each pendant CH63-E (hub job 146 gap 7).
const HPEND_ROW = { description: "Four-Camera Multisensor Pendant Cap Mount", maker: "Verkada", partNumber: "ACC-MNT-HPEND-1" };
// VMP's I-beam adapter for a 1.5 in NPT pendant pipe; Rocket arena's design buys one per pendant CH63-E (hub job 146 gap 7).
const IBEAM_ROW = { description: "I-Beam Adapter, 1.5 in NPT", maker: "Video Mount Products", partNumber: "IBA1" };
const EDC_MOUNT_ROWS: Readonly<Record<string, { readonly add?: typeof SJBOX_ROW | readonly (typeof SJBOX_ROW)[]; readonly noDitek?: true; readonly boxIs?: typeof SJBOX_ROW; readonly anyBoxIs?: typeof SJBOX_ROW }>> = {
  Q1: { add: SJBOX_ROW, noDitek: true },
  Q4: { add: SJBOX_ROW, noDitek: true },
  Q5: { add: SJBOX_ROW, noDitek: true },
  Q6: { add: SJBOX_ROW, noDitek: true },
  Q7: { add: SJBOX_ROW, noDitek: true },
  // Q18, the CB63-TE on the wall, stands on the SJBOX as Q7's CB62-TE does: Verkada's mount matrix (help.verkada.com
  // 10706965) pairs the bullet with ACC-MNT-SJBOX-1 (KAL-612 fixes 159, owner OK 2026-12-02).
  Q18: { add: SJBOX_ROW, noDitek: true },
  N16: { add: SJBOX_ROW },
  N18: { add: SJBOX_ROW },
  N25: { add: SJBOX_ROW },
  N7: { add: MJBOX_ROW },
  // The large arm on a wall stands on Verkada's square box, as EDC buys it (First NJ Realty, hub job 122 gap 4); on a
  // corner (R13, R14) the corner mount takes the arm and no box is bought.
  R9: { anyBoxIs: SJBOX_ROW },
  // A dome on the wall arm with its pendant cap stands on the square box too: Lehmann School's calculator buys ten
  // ACC-MNT-SJBOX-1 for ten CD63-E on ACC-MNT-ARM-1 and ACC-MNT-PEND-1, and its scope says "Arm and Cap with Backbox"
  // (blind test 2, job 03 gap 4; Verkada Calc 3.7, 09.30.2025). Plot's arm details listed a field-supplied box.
  N20: { anyBoxIs: SJBOX_ROW },
  N24: { anyBoxIs: SJBOX_ROW },
  N39: { anyBoxIs: SJBOX_ROW },
  // The dome on an outside corner too: Lehmann's scope puts E-CAM-02 and -04 "on Corner, Arm and Cap with a Backbox",
  // and its ten SJBOX cover all ten arms, the two corners with them (SOW p.1 item 3a; Verkada Calc 3.7, 09.30.2025).
  // First NJ Realty's no box on a corner was the multisensor's large arm (R13, R14 above), which keeps none.
  N5: { anyBoxIs: SJBOX_ROW },
  // The pendant multisensors hang from the HPEND-1 cap (hub job 146 gap 7: R1 and R5 bought no cap).
  R1: { add: HPEND_ROW },
  R5: { add: HPEND_ROW },
  R26: { add: [HPEND_ROW, IBEAM_ROW] },
  P8: { add: { description: "Angle Mount", maker: "Verkada", partNumber: "ACC-MNT-ANGLE-1" } },
  // The generic bullet buys no Ditek, as EDC's Verkada bullets (Q1).
  Q14: { noDitek: true },
};

function withEdcMounts(code: string, parts: Typical["parts"]): Typical["parts"] {
  const rule = EDC_MOUNT_ROWS[code];
  if (!rule) return parts;
  let rows = parts.map((row) => {
    if (rule.noDitek && /ditek/i.test(`${row.maker} ${row.description}`)) return { ...row, qty: 0 };
    // The CM42's box by others is its own Verkada mini box, EDC's to buy.
    if (rule.boxIs && /junction box/i.test(row.description) && row.byOthers) return { ...row, ...rule.boxIs, byOthers: false };
    if (rule.anyBoxIs && /junction box/i.test(row.description) && !row.partNumber.trim()) return { ...row, ...rule.anyBoxIs, byOthers: false };
    return row;
  });
  for (const add of rule.add ? [rule.add].flat() : []) {
    // A row with no part number (a drop pipe cut on site) is the same row only by its words.
    if (!rows.some((row) => (add.partNumber ? row.partNumber === add.partNumber : row.description === add.description))) rows = [...rows, { key: Math.max(0, ...rows.map((row) => row.key)) + 1, ...add, byOthers: false }];
  }
  return rows;
}

function cameraTypical(spec: TypicalSpec): Typical {
  const base = systemTypical(spec, "camera", spec.title.replace(/^(?:Camera|IR Illuminator) Type \w+:\s*/, ""), ["Verkada", "Ditek", "Altronix"]);
  const id = verkadaCameraLibraryId(spec);
  // Plot's own words, not a Schneider copy: plain English, and EDC's camera label.
  const notes = base.notes.map((note) => (note === SEC_N ? PLAIN_SEC_N : note));
  return { ...base, id, library: { id, version: 1 }, notes, cableLabelRule: "C-yy-zz", parts: withEdcMounts(spec.code, base.parts) };
}

/**
 * EDC's pole cameras (ruled 2026-10-02): a short copper pole (N12), a pole fed
 * by fiber through the NetWay switch (N13), the license plate camera (Q3) and
 * the PTZ on a pole (S1). No Block takes them by default; a site job gives
 * them by `--typical N12` or the Device card (bughunt 14).
 */
const POLE_CAMERAS: readonly TypicalSpec[] = [EDC_N12, EDC_N13, EDC_Q3, EDC_S1, EDC_R17, EDC_R21, EDC_Q10, EDC_Q16, EDC_Q17];

/** Older jobs' pendant cap, ACC-MNT-8 (Kent Place): the CD52-E arm and the CH52-E large arm with it. A Device takes one by `--typical`. */
// N39 is Marine Park's CD63-E on the same cap (hub job 166 gap 4); it was built but never shipped in the library.
const OLD_CAP_CAMERAS: readonly TypicalSpec[] = [EDC_N24, EDC_R15, EDC_N39];

/**
 * The wall, corner and junction box mounts EDC buys for its outdoor Verkada
 * cameras (Davion plant, 2026-11-02): N16 CD43-E and N18 CD63-E on the L-bracket, R7 CY53-E on
 * its junction box, R8 CY53-E on a corner, R9 CH53-E on the large arm. No
 * Block takes them by default; a Device takes one by `--typical`.
 */
const MOUNT_CAMERAS: readonly TypicalSpec[] = EDC_MOUNT_CAMERAS;

// A mount Typical a Block also takes (N16 for the CD43-E) ships once, as the mount list has it (its home-run words).
const blockSpecs = VERKADA_CAMERA_BLOCKS.map((item) => MOUNT_CAMERAS.find((mount) => mount.code === item.spec.code) ?? item.spec);
/**
 * N5, the outdoor dome on an outside corner (corner mount, arm and pendant cap on its square box), as Lehmann School
 * bought two (blind test 2, job 03 gap 3: the library had no dome on a corner, only the multisensors). A Device takes
 * it by `--typical N5`.
 */
const CORNER_DOMES: readonly TypicalSpec[] = [EDC_N5];

/** Q18, the CB63-TE on the wall: no Block takes it by default; `block find CB63-TE` names it, and a Device takes it by `--typical Q18`. */
const WALL_TELEPHOTO: readonly TypicalSpec[] = [EDC_Q18];

export const BUILTIN_VERKADA_CAMERAS: readonly Typical[] = [...new Set([...blockSpecs, ...POLE_CAMERAS, ...MOUNT_CAMERAS, ...OLD_CAP_CAMERAS, ...EDC_KAL606_CAMERAS, ...CORNER_DOMES, ...WALL_TELEPHOTO])].map(cameraTypical);

/**
 * EDC's i-PRO cameras (Sakura Elite Partner), one per i-PRO camera Block, as
 * the Verkada line (Calvary Old Bridge, 2026-11-03: a whole job of i-PRO had
 * only the stock C Block). The S8543 multi-sensor's Block takes its wall
 * bracket (R10); R11, the same on an outside corner, is a Device's by
 * `--typical`, as the Verkada mounts.
 */
export const IPRO_CAMERA_BLOCKS: readonly { readonly blockId: string; readonly model: string; readonly spec: TypicalSpec }[] = [
  { blockId: "block-ip-s22500-f3l", model: "WV-S22500-F3L", spec: EDC_N17 },
  { blockId: "block-ip-s22500-v3l", model: "WV-S22500-V3L", spec: EDC_N8 },
  { blockId: "block-ip-s25500", model: "WV-S25500-V3LN", spec: EDC_N9 },
  { blockId: "block-ip-s35402", model: "WV-S35402-F2L", spec: EDC_N10 },
  { blockId: "block-ip-s4556", model: "WV-S4556L", spec: EDC_P2 },
  { blockId: "block-ip-s15500", model: "WV-S15500-V3LN", spec: EDC_Q2 },
  { blockId: "block-ip-s4176a", model: "WV-S4176A", spec: EDC_P3 },
  { blockId: "block-ip-s8543", model: "WV-S8543", spec: EDC_R10 },
  { blockId: "block-ip-s8544", model: "WV-S8544L", spec: EDC_R3 },
  { blockId: "block-ip-s4576", model: "WV-S4576L", spec: EDC_P4 },
  { blockId: "block-ip-u31401", model: "WV-U31401-F2L", spec: EDC_N31 },
  { blockId: "block-ip-u2540", model: "WV-U2540LA", spec: EDC_N32 },
  { blockId: "block-ip-u85402", model: "WV-U85402-V2L", spec: EDC_R19 },
  { blockId: "block-ip-u65301", model: "WV-U65301-Z1", spec: EDC_S4 },
  { blockId: "block-ip-s1536", model: "WV-S1536LA", spec: EDC_Q8 },
  { blockId: "block-ip-u22750", model: "WV-U22750-F3L", spec: EDC_N35 },
  { blockId: "block-ip-s66700", model: "WV-S66700-Z3", spec: EDC_S5 },
  { blockId: "block-ip-x15302", model: "WV-X15302-Z1L", spec: EDC_Q13 },
  { blockId: "block-ip-s2236", model: "WV-S2236LA", spec: EDC_N36 },
  { blockId: "block-ip-s2536", model: "WV-S2536LNA", spec: EDC_N37 },
  { blockId: "block-ip-s4556la", model: "WV-S4556LA", spec: EDC_P7 },
  { blockId: "block-ip-x66700", model: "WV-X66700-Z3S", spec: EDC_S6 },
  { blockId: "block-ip-s4576la", model: "WV-S4576LA", spec: EDC_P10 },
  { blockId: "block-ip-s32402", model: "WV-S32402-F2L", spec: EDC_N40 },
];

export function iproCameraLibraryId(spec: Pick<TypicalSpec, "code">): string {
  return `lib-camera-ip-${spec.code.toLowerCase()}`;
}

function iproTypical(spec: TypicalSpec): Typical {
  const base = cameraTypical(spec);
  const id = iproCameraLibraryId(spec);
  const keyed = systemTypical(spec, "camera", "", ["i-PRO", "Ditek", "Altronix"]).parts;
  return { ...base, id, library: { id, version: 1 }, parts: withEdcMounts(spec.code, keyed) };
}

export const BUILTIN_IPRO_CAMERAS: readonly Typical[] = [...IPRO_CAMERA_BLOCKS.map((item) => item.spec), EDC_R11, EDC_N62, EDC_R16, EDC_N26, EDC_N34, EDC_Q11, EDC_Q12, EDC_R20, EDC_N41, EDC_N42, EDC_N45, EDC_P11, EDC_P12, EDC_P13, EDC_P14, EDC_N43, EDC_N44, EDC_Q15, EDC_R27, EDC_R29].map(iproTypical);

/**
 * EDC's Hanwha cameras (Luxfer rebuild, job 47 gap 1): N11, the XND-C6083RV dome on the ceiling, and R4, the
 * PNM-7000VD multi-directional dome, as the circuit checker has had them. A Device takes one by `--typical`; a job
 * swaps its camera row to another Hanwha model with typical swap-part.
 */
function hanwhaTypical(spec: TypicalSpec): Typical {
  const base = cameraTypical(spec);
  const id = `lib-camera-hw-${spec.code.toLowerCase()}`;
  const keyed = systemTypical(spec, "camera", "", ["Hanwha", "Ditek", "Altronix"]).parts;
  return { ...base, id, library: { id, version: 1 }, parts: keyed };
}

/** The Hanwha camera Blocks: one per model EDC buys, each taking its library Typical (Lake Parsippany FD, job 80 gap 1). */
export const HANWHA_CAMERA_BLOCKS: readonly { readonly blockId: string; readonly model: string; readonly spec: TypicalSpec }[] = [
  { blockId: "block-hw-xnd-c6083rv", model: "XND-C6083RV", spec: EDC_N11 },
  { blockId: "block-hw-qnv-c8011r", model: "QNV-C8011R", spec: EDC_N27 },
  { blockId: "block-hw-qnv-c9011r", model: "QNV-C9011R", spec: EDC_N28 },
  { blockId: "block-hw-qnv-6082r1", model: "QNV-6082R1", spec: EDC_N29 },
  { blockId: "block-hw-qnv-c8083r", model: "QNV-C8083R", spec: EDC_N30 },
  { blockId: "block-hw-qnf-c9010", model: "QNF-C9010", spec: EDC_P6 },
  { blockId: "block-hw-pnm-7000vd", model: "PNM-7000VD", spec: EDC_R4 },
];

export const BUILTIN_HANWHA_CAMERAS: readonly Typical[] = HANWHA_CAMERA_BLOCKS.map((item) => item.spec).map(hanwhaTypical);

/** N33, a camera the owner furnishes (hub job 101): `device add --block C --typical N33` cables it with no camera bought. */
export const BUILTIN_OFE_CAMERA: Typical = (() => {
  const base = cameraTypical(EDC_N33);
  const id = "lib-camera-ofe-n33";
  return { ...base, id, library: { id, version: 1 } };
})();

/**
 * P9 and Q14, the generic fisheye and bullet (hub job 165 gap 2): no maker, so their Blocks sit beside the generic C.
 * The id has no maker in it ("lib-camera-p9").
 */
export const BUILTIN_GENERIC_CAMERAS: readonly Typical[] = [EDC_P9, EDC_Q14].map((spec) => {
  const base = cameraTypical(spec);
  const id = `lib-camera-${spec.code.toLowerCase()}`;
  return { ...base, id, library: { id, version: 1 } };
});

/**
 * The Axis cameras Schneider's NYC shop drawings use (KAL-612 blind test set 6, fixes 91; presets/camera-axis.ts), in the
 * library only: a new job ships no Axis Block (test/device.test.ts pins the default Blocks), so `block find P3245-LV`
 * offers the Typical and the block add line that makes its Block.
 */
export function axisCameraLibraryId(spec: Pick<TypicalSpec, "code">): string {
  return `lib-camera-ax-${spec.code.toLowerCase()}`;
}

export const BUILTIN_AXIS_CAMERAS: readonly Typical[] = AXIS_CAMERAS.map((spec) => {
  const base = cameraTypical(spec);
  const id = axisCameraLibraryId(spec);
  const keyed = systemTypical(spec, "camera", "", ["Axis", "Ditek", "NVT Phybridge"]).parts;
  // N51's extension pipe goes in only past the telescopic mount's 2 m: keyed, not bought, as the Ditek rows EDC skips.
  // An IR illuminator (Q25) is tagged and labeled as one, IR-1-01, apart from the cameras (KAL-612 fixes 173 item 2).
  const rule = isIlluminatorTypical(base) ? { cableLabelRule: "IR-yy-zz" } : {};
  return { ...base, id, library: { id, version: 1 }, ...rule, parts: keyed.map((row) => (/^Extension Pipe\b/.test(row.description) ? { ...row, qty: 0 } : row)) };
});

/**
 * The Avigilon cameras an engineer's school bid names (KAL-612 blind test 7, fixes 111; presets/camera-avigilon.ts), in
 * the library only, as the Axis ones: `block find 4.0C-H6A-D1` offers the Typical and the block add line that makes its
 * Block. Each buys the parts its drawing shows, and the H5A multisensor its dome cover and, on a ceiling, its surface
 * adapter, keyed past the drawing (AVIGILON_EXTRA_ROWS, presets/camera-avigilon.ts).
 */
export const BUILTIN_AVIGILON_CAMERAS: readonly Typical[] = AVIGILON_CAMERAS.map((spec) => {
  const base = cameraTypical(spec);
  const id = `lib-camera-av-${spec.code.toLowerCase()}`;
  return { ...base, id, library: { id, version: 1 }, parts: withAvigilonExtras(spec.code, systemTypical(spec, "camera", "", ["Avigilon", "Ditek"]).parts) };
});

/**
 * The Pelco Optera 270 cameras (KAL-612 fixes 130; presets/camera-pelco.ts), in the library only, as the Axis ones:
 * `block find IMM12027-1EP` offers the Typical and the block add line that makes its Block.
 */
export const BUILTIN_PELCO_CAMERAS: readonly Typical[] = PELCO_CAMERAS.map((spec) => {
  const base = cameraTypical(spec);
  const id = `lib-camera-pe-${spec.code.toLowerCase()}`;
  return { ...base, id, library: { id, version: 1 }, parts: systemTypical(spec, "camera", "", ["Pelco", "Ditek"]).parts };
});

/** The 15 MP and 20 MP multisensors on a ceiling (R46, R47; fixes 120), under their own library ids. */
export const BUILTIN_AVIGILON_CEILING_CAMERAS: readonly Typical[] = AVIGILON_CEILING_MULTISENSORS.map((spec) => {
  const base = cameraTypical(spec);
  const id = `lib-camera-avc-${spec.code.toLowerCase()}`;
  return { ...base, id, library: { id, version: 1 }, parts: withAvigilonExtras(spec.code, systemTypical(spec, "camera", "", ["Avigilon", "Ditek"]).parts) };
});

const PART_NUMBER = /^[A-Za-z0-9][A-Za-z0-9-]*\d[A-Za-z0-9-]*$/;

/**
 * Schneider's 550 Madison Hanwha multisensors and Axis split cameras (KAL-612 blind test set 6, fixes 95;
 * presets/camera-550-library.ts), in the library only, as the Axis ones above: `block find PNM-9080VQ` offers the
 * Typical and the block add line that makes its Block.
 */
export const BUILTIN_550_CAMERAS: readonly Typical[] = LIBRARY_550_CAMERAS.map((spec) => {
  const base = cameraTypical(spec);
  const id = `lib-camera-sc-${spec.code.toLowerCase()}`;
  const keyed = systemTypical(spec, "camera", "", ["Axis", "Hanwha", "Altronix"]).parts;
  return { ...base, id, library: { id, version: 1 }, parts: keyed.map(schneiderKeyRow) };
});

/**
 * 550 Madison keys a part "Maker, Model, What" ("Hanwha, PNM-9080VQ, Multi-Sensor ..."), where EDC's library keys read
 * "Maker, What, Model": the row's part number is the model, not the words. "Altronix Media Converter (...), eBridge100TM" names its maker first.
 */
function schneiderKeyRow(row: Typical["parts"][number]): Typical["parts"][number] {
  if (PART_NUMBER.test(row.description.trim()) && /\s/.test(row.partNumber.trim())) return { ...row, partNumber: row.description.trim(), description: row.partNumber.trim() };
  const lead = /^(Axis|Altronix|Hanwha),?\s+(.+?)(?:,\s*([A-Za-z0-9-]+))?$/.exec(row.description.trim());
  if (!row.maker && lead) {
    return { ...row, maker: lead[1]!, partNumber: lead[3] ?? "", description: lead[2]! };
  }
  return row;
}
