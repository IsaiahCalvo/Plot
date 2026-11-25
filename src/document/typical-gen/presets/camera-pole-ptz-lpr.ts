import { cameraTypical, type CameraInput, type Step } from "../camera-typical.ts";
import type { CeilingView, TypicalSpec } from "../types.ts";
import { COL_O2 } from "./camera-columbia.ts";
import { RC_P3 } from "./camera-rock-center.ts";
import { swapDevices } from "./camera-swap.ts";

/**
 * EDC's outdoor pole, PTZ and license-plate typicals (ClickUp gap 3; sources
 * and Isaiah's questions in docs/ui/build-v3/typical-gen/pole-ptz-lpr.md).
 *
 * The only Schneider pole detail in the four sets is Columbia O2 (SEC-O02,
 * page 68: pendant kit, wall arm, back box on a pole, surge protector and
 * ground in the junction box). The PTZ on a pole is that page with only the
 * devices swapped: Verkada's CP63-E hangs from its own pendant cap on the
 * large arm (ACC-MNT-XLARM-1) on the pole mount (ACC-MNT-POLE-1), the same
 * three-piece stack. The PTZ on a wall is Rock Center P3 (pendant kit on a
 * wall arm) swapped the same way.
 *
 * The pole cameras with their cable runs (outdoor CAT6 A7, or fiber to an
 * outdoor PoE switch) and the LPR bullet have no Schneider page:
 * they are generated from Columbia O2's own inputs (words, boxes, surge and
 * ground) with EDC's parts in the chain.
 */

const MOUNTING = "Refer to camera mounting instructions for additional information";
/**
 * Which pole gets the NetWay (ruling 2026-10-02): a pole fed by fiber, or by
 * more than 295 ft of copper (TIA-568's 90 m link), gets the Altronix
 * NetWaySP4BTWPX (N13). A short copper pole keeps outdoor CAT6 into a NEMA
 * box with a surge protector (N12, Q3, S1).
 */
/**
 * A longer copper run (blind test set 2, job 06): EDC ran every Hillsdale pole camera home to one switch on Paige's
 * GameChanger direct-burial CAT6, which carries PoE to 656 ft (A8, cable-types.ts), not fiber and a pole switch. The
 * NetWay keeps fiber and runs past that. Owner's call logged in docs/research/rule-evidence-audit.md (fixes 35).
 */
export const SHORT_COPPER_POLE = "Copper run of 295 ft or less: outdoor CAT6 (A7) into the NEMA box with its surge protector. Up to 656 ft: extended-reach outdoor CAT6 (A8), with no pole switch. Fiber, or a longer run, gets the NetWay pole switch (Type N13).";
const DITEK = "Ditek, PoE Surge Protector, DTK-MRJPOE";
/** Pole switch (Isaiah, 2026-10-02): hardened outdoor PoE switch with an SFP uplink, on its pole mount kit. */
// Maker, what, part number: the Bill of Materials reads it in that order (bughunt 15).
const NETWAY = "Altronix, Outdoor PoE Switch with PMK2 Pole Mount Kit, NetWaySP4BTWPX";
const BOX = { id: "JB", label: "Weatherproof Junction Box (by others)", key: "Weatherproof Junction Box, NEMA 4X (by others)" };
const GROUND = { wire: "Ground Wire 14 AWG Min, Max. 25 Ohms", to: "To Pole Ground (by others)" };

/**
 * The NetWay is its own outdoor box (Isaiah, 2026-10-02): N13 draws it as the
 * enclosure, with no NEMA pole box around it.
 */
const NETWAY_BOX = { id: "NW", label: "Altronix NetWaySP4BTWPX, Outdoor Enclosure", key: NETWAY };

/** Surge protector in the pole box, its ground, and the patch cable down to the camera (Columbia O2's chain). */
const surgeToCamera = (rank: number, within = "JB"): Step[] => [
  { kind: "surge", label: "Surge Protector", within, feed: "Patch Cable (by Others)", key: DITEK, ports: ["OUT", "IN"], ground: GROUND, rank },
  { kind: "camera", feed: "Outdoor Patch Cable (3' Length Minimum, by Others)" },
];

const POLE_VIEW: CeilingView = { mount: "pole", caption: "Pole Mounted - Exterior", exterior: true, conduit: ["Network Cable", "In Conduit Up The Pole"] };

/** Columbia O2's inputs: its words, its label, its pole view. */
function pole(code: string, title: string, more: Partial<CameraInput> & Pick<CameraInput, "camera" | "chain">): TypicalSpec {
  return cameraTypical({
    code,
    title: `Camera Type ${code}: ${title}`,
    cameraLabel: "Camera",
    views: [POLE_VIEW],
    enclosures: [BOX],
    home: "To PoE Network Switch",
    label: "C-YY-ZZ",
    labelLegend: false,
    homeCallout: ["To Network Switch", "(by others)"],
    noteHeading: "Mounting Details:",
    notes: [MOUNTING],
    ...more,
  });
}

const DOME_MOUNTS = ["ACC-MNT-PEND-1", "ACC-MNT-ARM-1", "ACC-MNT-POLE-1"];
/** A lot pole dome mounts at 14 ft (UI audit 20): a usual light-pole camera height, and the sample site plan's note. */
const POLE_DOME_HEIGHT_IN = 168;

/** N12: outdoor dome on a pole, outdoor-rated CAT6 (A7) home run, surge and ground in the pole box. */
export const EDC_N12 = pole("N12", "Verkada Outdoor Dome – Pole, Outdoor CAT6", {
  camera: "CD63-E",
  mounts: DOME_MOUNTS,
  mountHeightIn: POLE_DOME_HEIGHT_IN,
  cableCode: "A7",
  homeCallout: ["Outdoor CAT6 (A7)", "In Conduit, 295 ft Max."],
  chain: [{ kind: "outlet", label: "Data Outlet (by others)", within: "JB" }, ...surgeToCamera(20)],
  notes: [MOUNTING, SHORT_COPPER_POLE],
});

/**
 * N13: the same pole camera on a long run, fed by fiber. Isaiah's ruling
 * (2026-10-02): poles get an Altronix NetWaySP4BTWPX outdoor PoE switch on the
 * PMK2 pole kit, not a generic media converter. The NetWay has its own power
 * supply, so 120VAC lands on the switch and no separate supply is drawn. It is
 * its own outdoor box too, so no NEMA pole box is drawn round it; the surge
 * protector sits inside the NetWay's box.
 */
export const EDC_N13 = pole("N13", "Verkada Outdoor Dome – Pole, Fiber", {
  camera: "CD63-E",
  mounts: DOME_MOUNTS,
  mountHeightIn: POLE_DOME_HEIGHT_IN,
  cableCode: "N1",
  home: "To Fiber Switch SFP Port",
  homeCallout: ["Fiber (N1 or N2)", "In Conduit"],
  enclosures: [NETWAY_BOX],
  chain: [
    { kind: "converter", label: "PoE Switch", within: "NW", connector: "lc", ports: ["SFP", "PoE Out"], rank: 20 },
    ...surgeToCamera(21, "NW"),
  ],
  notes: [MOUNTING, "For a pole fed by fiber, or by more than 295 ft of copper. Up to 656 ft, extended-reach outdoor CAT6 (A8) needs no pole switch.", "120VAC to the NetWay switch by the electrician. The switch has its own power supply."],
});

/**
 * Q16 and Q17: Verkada's CB62-E bullet and CB62-TE telephoto bullet on a pole (blind test 3 job 01, Carteret Chrome
 * Park: the library had bullets on walls only, so N1 and N2 were built by hand from N12). Verkada's camera mount matrix
 * (help.verkada.com 10706965, read 2026-11-24): the Square Junction Box Mount ACC-MNT-SJBOX-1 is the bullet series'
 * junction box mount and pairs with the Pole Mount ACC-MNT-POLE-1. EDC's Carteret calculator (Verkada 3.7, Bill of
 * Materials) buys a pole mount at each of 18 pole cameras, an SJBOX at each of its 4 CB62-TE, and a DTK-MRJPOE at each
 * camera: N12's pole box with its surge protector and ground, at N12's height.
 */
const BULLET_POLE_MOUNTS = ["ACC-MNT-SJBOX-1", "ACC-MNT-POLE-1"];
const bulletPole = (code: string, title: string, camera: string): TypicalSpec =>
  pole(code, title, {
    camera,
    mounts: BULLET_POLE_MOUNTS,
    mountHeightIn: POLE_DOME_HEIGHT_IN,
    cableCode: "A7",
    homeCallout: ["Outdoor CAT6 (A7)", "In Conduit, 295 ft Max."],
    chain: [{ kind: "outlet", label: "Data Outlet (by others)", within: "JB" }, ...surgeToCamera(20)],
    notes: [MOUNTING, SHORT_COPPER_POLE],
  });
export const EDC_Q16 = bulletPole("Q16", "Verkada CB62-E Bullet – Pole, Outdoor CAT6", "CB62-E");
export const EDC_Q17 = bulletPole("Q17", "Verkada CB62-TE Telephoto Bullet – Pole, Outdoor CAT6", "CB62-TE");

/** Q3: Verkada telephoto bullet for license plates on a pole, at Verkada's 8 to 10 ft. */
export const EDC_Q3 = pole("Q3", "Verkada License Plate Camera – Pole", {
  camera: "CB63-TE",
  mounts: ["ACC-MNT-POLE-1"],
  mountHeightIn: 108,
  // The height is part of the LPR rule (8 to 10 ft), so the view dimensions it.
  views: [{ ...POLE_VIEW, heightDim: true }],
  cableCode: "A7",
  homeCallout: ["Outdoor CAT6 (A7)", "In Conduit, 295 ft Max."],
  chain: [{ kind: "outlet", label: "Data Outlet (by others)", within: "JB" }, ...surgeToCamera(20)],
  noteHeading: "LPR Mounting (Verkada):",
  notes: [
    "Mount the camera 8 to 10 ft above the ground, upright, not rotated.",
    "Aim within 30° of the plate, up and down and side to side; 45° is fine in parking lots, 15° on highways.",
    "Keep plates within 115 ft (35 m); up to three lanes at speeds to 80 mph.",
    "Do not face east or west along the horizon (sun glare). No overhang in front of the IR.",
    "Add a context camera for a wide view; LPR mode turns off people and vehicle analytics.",
    SHORT_COPPER_POLE,
  ],
});

/**
 * Q10: the LPR bullet on a pole with no network cable, on a Verkada GC31-E cellular gateway (Haledon ALPR, job 88:
 * two CB63s per intersection pole, each pole on its own gateway). GC31-E web page: IP66, 2 PoE++ out ports with 60 W
 * between them, powered by 802.3bt PoE++ (ACC-POE-90W-E outdoor injector, which it can mount on), 54 V DC or 12 to 36 V
 * DC. So no NEMA box, no surge protector and no copper home run: 120 V at the pole feeds the injector. The pole mount
 * is the bullet's own ACC-CAM-MNT-CBPOLE-1 (straps 1.9 to 6.0 in, install guide V1.1).
 */
const GC31 = { id: "GW", label: "Verkada GC31-E Cellular Gateway (IP66)", key: "Verkada, Outdoor Cellular Gateway, GC31-E" };
export const EDC_Q10 = pole("Q10", "Verkada License Plate Camera – Pole, Cellular Gateway", {
  camera: "CB63-TE",
  mounts: ["ACC-CAM-MNT-CBPOLE-1"],
  mountHeightIn: 108,
  views: [{ ...POLE_VIEW, heightDim: true, conduit: ["Outdoor Patch Cable", "Up The Pole"] }],
  cableCode: "PWR",
  label: "",
  home: "To 120VAC Pole Power (by others)",
  homeCallout: ["120VAC Pole Power", "(by others)"],
  enclosures: [GC31],
  chain: [
    { kind: "converter", label: "PoE++ Injector", connector: "none", key: "Verkada, Outdoor PoE++ Injector, 90 W, ACC-POE-90W-E", ports: ["AC In", "PoE Out"], rank: 20 },
    { kind: "converter", label: "Cellular Gateway", within: "GW", feed: "Outdoor Patch Cable (by Others)", ports: ["PoE In", "PoE Out"], rank: 21 },
    { kind: "camera", feed: "Outdoor Patch Cable (3' Length Minimum, by Others)" },
  ],
  noteHeading: "LPR Mounting (Verkada):",
  notes: [
    "Mount the camera 8 to 10 ft above the ground, upright, not rotated.",
    "Aim within 30° of the plate, up and down and side to side; 45° is fine in parking lots, 15° on highways.",
    "Keep plates within 115 ft (35 m); up to three lanes at speeds to 80 mph.",
    "Do not face east or west along the horizon (sun glare). No overhang in front of the IR.",
    "One gateway feeds up to two cameras from its two PoE++ ports (60 W between them). Each camera needs a video data license on the gateway.",
    "Mount the gateway high on the pole, antennas up; check the cell signal in Command before the camera goes up.",
  ],
});

/**
 * A camera on a pole runs outdoors: its home run is the outdoor, direct-burial CAT6 (A7) that N12 and Q3 take, never
 * the indoor A1 O2's swaps kept (blind test set 2, job 06 bug 3: R17, S1, R21 and R25 defaulted to A1).
 */
export function outdoorHomeRun(spec: TypicalSpec): TypicalSpec {
  return { ...spec, cables: spec.cables.map((cable) => (cable.code === "A1" ? { ...cable, code: "A7" } : cable)) };
}

const PTZ = { CAM: "CP63-E", MK1: "CP63-CAP", MK2: "ACC-MNT-XLARM-1" };
const PTZ_KEYS = { MK1: "Verkada, Pendant Cap (included with Camera)" };
/**
 * CP63-E datasheet p.2: 802.3bt Type 3, 48 W with IR, 51 W extended temperature; p.6 lists the ACC-POE-90W-NA. EDC buys
 * the 60 W ACC-POE-60W for a PTZ (Hardyston, hub job 129 gap 4), and the closet hangs that one (poe-injectors.ts), so the
 * note names it: a note that named another injector than the closet bought misled (blind test 2, job 03 bug 4).
 */
const PTZ_POE =
  "The camera needs 802.3bt power: a 60 W PoE switch port or Verkada's ACC-POE-60W injector. Any surge protector on its cable must be rated for 802.3bt.";

/**
 * S1: PTZ on a pole, Columbia O2 with only the devices swapped. The pole mount
 * ends at the pole's face; the large arm fixes to it (XLARM guide p.4), the
 * pendant cap screws onto the arm's 1.5 in NPT thread (XLARM guide p.5) and
 * the camera hangs from the cap, all at Verkada's sizes. The stack sits a
 * little higher than O2's dome so the taller PTZ clears the key list; the
 * bubbles follow their parts. O2's own pendant canopy and arm underside
 * lines go with the parts they drew.
 */
const S1_BASE = outdoorHomeRun(swapDevices(COL_O2, "S1", "Verkada PTZ – Pole", { ...PTZ, MK3: "ACC-MNT-POLE-1" }, PTZ_KEYS));
export const EDC_S1: TypicalSpec = {
  ...S1_BASE,
  sceneStack: { parts: ["MK3", "MK2", "MK1", "CAM"], box: [1.82, 1.28, 0.2644, 0.5278] },
  // O2's arm underside (135, 139) and pendant canopy (427 to 445); the surge protector's bubble "2" (50, 51) named the
  // pendant kit on O2 and would name the pendant cap here, so it goes (Isaiah to confirm).
  sceneDrop: [135, 139, 427, 430, 431, 432, 442, 443, 444, 445, 50, 51],
  sceneMove: [
    { items: [245, 246], by: [-0.05, -0.18] },
    { items: [243, 244], by: [0.05, -0.28] },
    { items: [448, 449], by: [0.221, -0.235] },
    { items: [241, 242], by: [0.221, -0.014] },
  ],
  notes: { heading: S1_BASE.notes!.heading, paragraphs: [...S1_BASE.notes!.paragraphs, PTZ_POE, SHORT_COPPER_POLE] },
  // Under the key list, clear of the elevation (O2's one note line has no room under it).
  sceneNotesAt: [0.4286, 3.75],
};

/**
 * R17: the CH63-E multisensor on a pole (Perth Amboy Marina, hub job 79; jobs 74 and 76 too): S1's stack with
 * the four-camera pendant cap (ACC-MNT-HPEND-1) on the large arm, on the pole mount, as Verkada's mount
 * matrix pairs them. The CH63-E takes 802.3bt Type 3 power, as the PTZ does.
 */
const R17_BASE = outdoorHomeRun(swapDevices(COL_O2, "R17", "Verkada CH63-E Multisensor – Pole", { CAM: "CH63-E", MK1: "ACC-MNT-HPEND-1", MK2: "ACC-MNT-XLARM-1", MK3: "ACC-MNT-POLE-1" }));
const CH_POE = "The camera needs 802.3bt Type 3 power: a 60 W PoE switch port or an 802.3bt injector. Any surge protector on its cable must be rated for 802.3bt.";
export const EDC_R17: TypicalSpec = {
  ...R17_BASE,
  sceneStack: EDC_S1.sceneStack!,
  sceneDrop: EDC_S1.sceneDrop!,
  // Bubble 1 on the dome: the CH63-E hangs higher than the PTZ, whose bubble sits under it on S1.
  sceneMove: EDC_S1.sceneMove!.map((move) => (move.items[0] === 241 ? { ...move, by: [0.221, -0.46] as [number, number] } : move)),
  notes: { heading: R17_BASE.notes!.heading, paragraphs: [...R17_BASE.notes!.paragraphs, CH_POE, SHORT_COPPER_POLE] },
  sceneNotesAt: EDC_S1.sceneNotesAt!,
};

/**
 * R21: the CY63-E dual-sensor on a pole (Ladacin Schroth, hub job 74 gap 3: the calculator buys the pole mount, the
 * large arm and the YPEND cap): R17's stack with the two-camera pendant cap (ACC-MNT-YPEND-1), as Verkada's mount
 * matrix pairs them.
 */
const R21_BASE = outdoorHomeRun(swapDevices(COL_O2, "R21", "Verkada CY63-E – Pole", { CAM: "CY63-E", MK1: "ACC-MNT-YPEND-1", MK2: "ACC-MNT-XLARM-1", MK3: "ACC-MNT-POLE-1" }, { MK1: "Verkada, Pendant Cap, ACC-MNT-YPEND-1" }));
export const EDC_R21: TypicalSpec = {
  ...R21_BASE,
  sceneStack: EDC_R17.sceneStack!,
  sceneDrop: EDC_R17.sceneDrop!,
  sceneMove: EDC_R17.sceneMove!,
  notes: { heading: R21_BASE.notes!.heading, paragraphs: [...R21_BASE.notes!.paragraphs, SHORT_COPPER_POLE] },
  sceneNotesAt: EDC_R17.sceneNotesAt!,
};

/**
 * S2: PTZ on a wall arm, Rock Center P3 with only the devices swapped. The
 * large arm's plate sits on the stone wall's outer face (x 1.8125 in), the
 * cap on its thread and the camera on the cap, at Verkada's sizes. P3's
 * white masks behind his rasters (54, 55, 59) would hide them, so they go.
 * The patch cord enters the plate's back through the wall (XLARM guide p.3)
 * instead of dropping to P3's camera top; the bubbles follow their parts.
 */
const S2_BASE = swapDevices(RC_P3, "S2", "Verkada PTZ – Wall Arm", PTZ, PTZ_KEYS);
export const EDC_S2: TypicalSpec = {
  ...S2_BASE,
  sceneStack: { parts: ["MK2", "MK1", "CAM"], rot: 0, box: [0.85, 0.9807, 0.9625, 0.5837] },
  sceneDrop: [54, 55, 59],
  scenePaths: {
    99: "M1.8125 1.2045C1.8864 1.2089 1.9879 1.2486 2.0446 1.2219C2.121 1.186 2.116 1.0294 2.1075 0.8975C2.1029 0.8276 2.0974 0.7647 2.1207 0.725C2.1539 0.6689 2.2447 0.659 2.3322 0.6558C2.494 0.6499 2.6439 0.6665 2.8047 0.6593C2.8939 0.6554 2.9864 0.6442 3.0703 0.6554C3.1288 0.6632 3.1831 0.6819 3.2383 0.6867C3.3549 0.6964 3.4761 0.6435 3.5938 0.6632",
  },
  sceneMove: [
    { items: [83, 84], by: [0.044, -0.162] },
    { items: [81, 82], by: [0.1575, -0.222] },
    { items: [57, 58], by: [0.1575, -0.232] },
  ],
  notes: { heading: S2_BASE.notes!.heading, paragraphs: [...S2_BASE.notes!.paragraphs, `3. ${PTZ_POE}`] },
};

/** CP52-E-F datasheet p.2: 802.3bt Type 3, 42.3 W with IR, 44 W extended temperature; 802.3at (23.3 W) with IR off. */
const CP52_POE =
  "The camera needs 802.3bt power with IR on: a 60 W PoE switch port or Verkada's ACC-POE-60W injector (802.3at is enough with IR off). Any surge protector on its cable must be rated for 802.3bt.";

/**
 * S3: the older 5MP CP52-E PTZ on the wall arm, S2's drawing with the camera swapped (the CP52-E has the CP63-E's
 * housing, pendant cap and large arm: CP52-E-F datasheet, read 2026-11-14; Hopatcong PD HQ, hub job 67).
 */
const S3_BASE = swapDevices(RC_P3, "S3", "Verkada CP52-E PTZ – Wall Arm", { ...PTZ, CAM: "CP52-E" }, PTZ_KEYS);
export const EDC_S3: TypicalSpec = {
  ...S3_BASE,
  sceneStack: EDC_S2.sceneStack!,
  sceneDrop: EDC_S2.sceneDrop!,
  scenePaths: EDC_S2.scenePaths!,
  sceneMove: EDC_S2.sceneMove!,
  notes: { heading: S3_BASE.notes!.heading, paragraphs: [...S3_BASE.notes!.paragraphs, `3. ${CP52_POE}`] },
};

/**
 * S4: i-PRO's WV-U65301-Z1 PTZ on its 4-screw wall bracket (OneKey Omega, hub job 85: the library had no i-PRO PTZ),
 * S2's drawing with i-PRO's parts. The camera fixes to the bracket's plate itself, as on R3, so bubble 2 names that.
 */
const S4_BASE = swapDevices(RC_P3, "S4", "i-PRO WV-U65301-Z1 PTZ – Wall Bracket", { CAM: "WV-U65301-Z1", MK2: "WV-QWL506-W" }, { MK1: "i-PRO, Mounting Plate (included with Camera)" });
export const EDC_S4: TypicalSpec = {
  ...S4_BASE,
  sceneStack: EDC_S2.sceneStack!,
  sceneDrop: EDC_S2.sceneDrop!,
  scenePaths: EDC_S2.scenePaths!,
  sceneMove: EDC_S2.sceneMove!,
  notes: { heading: S4_BASE.notes!.heading, paragraphs: [...S4_BASE.notes!.paragraphs, "3. The camera takes 802.3at (PoE+) for its heater; 802.3af or 12 VDC runs it without."] },
};

/** S5: S4 with i-PRO's 4K 30x WV-S66700-Z3 on the same 4-screw wall bracket (OneKey Highland, hub job 133 gap 1). */
const S5_BASE = swapDevices(RC_P3, "S5", "i-PRO WV-S66700-Z3 4K PTZ – Wall Bracket", { CAM: "WV-S66700-Z3", MK2: "WV-QWL506-W" }, { MK1: "i-PRO, Mounting Plate (included with Camera)" });
export const EDC_S5: TypicalSpec = {
  ...S5_BASE,
  sceneStack: EDC_S2.sceneStack!,
  sceneDrop: EDC_S2.sceneDrop!,
  scenePaths: EDC_S2.scenePaths!,
  sceneMove: EDC_S2.sceneMove!,
  notes: { heading: S5_BASE.notes!.heading, paragraphs: [...S5_BASE.notes!.paragraphs, "3. The camera takes 802.3bt (PoE++ Class 6, 37.8 W): give it a PoE++ switch port or a 60 W injector."] },
};

/** S6: S5 with the salt-resistant WV-X66700-Z3S, the same body and power (KAL-606 gap 159-1). */
export const EDC_S6: TypicalSpec = { ...EDC_S5, ...swapDevices(EDC_S5, "S6", "i-PRO WV-X66700-Z3S 4K PTZ, Salt Resistant – Wall Bracket", { CAM: "WV-X66700-Z3S" }), sceneStack: EDC_S5.sceneStack!, sceneDrop: EDC_S5.sceneDrop!, scenePaths: EDC_S5.scenePaths!, sceneMove: EDC_S5.sceneMove!, notes: EDC_S5.notes! };

/** Pole, PTZ and LPR typicals in library order. */
export const EDC_POLE_PTZ_LPR: TypicalSpec[] = [EDC_N12, EDC_N13, EDC_Q3, EDC_S1, EDC_S2, EDC_S3, EDC_R17, EDC_S4, EDC_S5, EDC_S6, EDC_Q10];

/**
 * The bullets on a pole (Q16, Q17: fixes 45). Generated as N12 is, with no Schneider scene under them, so they join
 * the job library (typicals-builtin-cameras.ts POLE_CAMERAS) as R21 does, not the lifted-scene set EDC_CAMERAS.
 */
export const EDC_POLE_BULLETS: TypicalSpec[] = [EDC_Q16, EDC_Q17];
