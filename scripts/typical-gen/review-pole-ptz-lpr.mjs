// Pole, PTZ and LPR camera typicals in the review set (review.mjs), sources in
// docs/ui/build-v3/typical-gen/pole-ptz-lpr.md. The two PTZs are Schneider
// pages with only the devices swapped, so they stand beside the page they
// copy, cropped and anchored as review-cameras.mjs does for that page. The
// pole runs and the LPR bullet have no Schneider page: reviewed whole.

/** Review job key to EDC library camera code. Keys never look like "S1": review.mjs's AV-only run drops typicals named that way. */
export const POLE_JOBS = { "lib-n12": "N12", "lib-n13": "N13", "lib-q3": "Q3", "lib-s1": "S1", "lib-s2": "S2", "lib-n4": "N4", "lib-n5": "N5", "lib-n6": "N6", "lib-r2": "R2", "lib-r3": "R3" };

const SWAP = "EDC library typical: the Schneider page with only the devices swapped (Verkada CP63-E PTZ on its own pendant cap, ACC-MNT-XLARM-1 large arm";
const SWAP_WHY = "Device art: the CP63-E, its cap and the large arm are drawn from Verkada's published sizes (no vector drawing), fitted to Schneider's device boxes, so the PTZ reads small in his dome's box.";

const AE_MOUNTS = "Mounts drawn from Verkada's A&E mechanical drawings (pendant cap, corner mount; docs/ui/build-v4/VERKADA-AE.md). ";
const CP63_ART = "The CP63-E is Verkada's own front view from its A&E CP63E.dxf (docs/ui/build-v4/VERKADA-AE.md).";

export const POLE_REVIEW = [
  {
    pdf: "columbia", page: 68, job: "lib-s1", name: "lib-s1-ptz-pole", title: "Camera Type S1 (Verkada PTZ on a pole) beside Columbia O2",
    rect: [58, 22, 363.4, 782], s: [201.04, 41.88], ours: { tag: "title", at: "anchor" },
    changed: `${SWAP}, ACC-MNT-POLE-1 pole mount) on Columbia Site O SEC-O02's pole, box, surge protector and ground. ${CP63_ART}`,
    justified: [SWAP_WHY],
  },
  {
    pdf: "se011", page: 97, job: "lib-s2", name: "lib-s2-ptz-wall", title: "Camera Type S2 (Verkada PTZ on a wall arm) beside Rock Center P3",
    rect: [477, 22, 828, 782], s: [652.49, 34.51], ours: { tag: "title", at: "anchor" },
    changed: `${SWAP}) on SE-011 P3's stone wall, junction box and notes. ${CP63_ART}`,
    justified: [SWAP_WHY],
  },
];


// The other library copies of O2 and P3 (camera-library.ts), drawn as one joined stack the way S1 and S2 are
// (audit/edc-library-fixes-2.md), each beside the page it copies.
const STACK = "EDC library typical: the Schneider page with only the devices swapped, the mounts joined part to part at the maker's sizes";
const O2_AT = { pdf: "columbia", page: 68, rect: [58, 22, 363.4, 782], s: [201.04, 41.88], ours: { tag: "title", at: "anchor" } };
const P3_AT = { pdf: "se011", page: 97, rect: [477, 22, 828, 782], s: [652.49, 34.51], ours: { tag: "title", at: "anchor" } };
POLE_REVIEW.push(
  { ...P3_AT, job: "lib-n4", name: "lib-n4-dome-wall-arm", title: "Camera Type N4 (Verkada dome on a wall arm) beside Rock Center P3", changed: AE_MOUNTS + `${STACK}: ACC-MNT-ARM-1 on the stone wall's face, ACC-MNT-PEND-1 on its 1.5 in NPT end, the CD63-E on the cap (Verkada accessories catalog p.6, p.16).` },
  { ...P3_AT, job: "lib-n5", name: "lib-n5-dome-corner", title: "Camera Type N5 (Verkada dome on a corner mount) beside Rock Center P3", changed: AE_MOUNTS + `${STACK}: ACC-MNT-CORNER-1, then ACC-MNT-ARM-1 on its face plate, ACC-MNT-PEND-1 and the CD63-E (catalog p.6, p.14, p.16). The corner mount takes a fifth key line and bubble.` },
  { ...O2_AT, job: "lib-n6", name: "lib-n6-dome-pole", title: "Camera Type N6 (Verkada dome on a pole) beside Columbia O2", changed: AE_MOUNTS + `${STACK}: ACC-MNT-POLE-1 at the pole's face, ACC-MNT-ARM-1, ACC-MNT-PEND-1 and the CD63-E; O2's arm underside and pendant canopy lines go with his parts.` },
  { ...P3_AT, job: "lib-r2", name: "lib-r2-dual-wall-arm", title: "Camera Type R2 (Verkada dual-sensor on a wall arm) beside Rock Center P3", changed: `${STACK}: ACC-MNT-ARM-1, the two-camera pendant cap ACC-MNT-YPEND-1 (catalog p.23; PEND-1 fits domes only) and the CY53-E.` },
  { ...O2_AT, job: "lib-r3", name: "lib-r3-multi-pole", title: "Camera Type R3 (i-PRO multi-sensor on a pole) beside Columbia O2", changed: `${STACK}: WV-QPL500-W, WV-QWL500-W and the WV-S8544L on its own attachment plate (WV-QWL500-W instructions, step 5), no pendant kit.` },
);

export const POLE_PLOT_ONLY = [
  { job: "lib-n12", name: "lib-n12-pole-cat6", title: "Camera Type N12 (Verkada outdoor dome on a pole, outdoor CAT6)", changed: AE_MOUNTS + "Generated from Columbia O2's inputs (words, label, surge protector and ground in the box) with Verkada's pendant cap, arm and pole mount; home run A7, outdoor CAT6; a NEMA 4X weatherproof box. Pole ruling 2026-10-02: the NetWay goes on poles fed by fiber or past 295 ft of copper (N13); a short copper pole keeps outdoor CAT6 into the NEMA box with its surge protector, and the notes say so.", justified: ["No Schneider page carries an outdoor cable code; Columbia's lifted O2 prints A1, so this one is generated (N6 stays the one-to-one copy)."] },
  { job: "lib-n13", name: "lib-n13-pole-fiber", title: "Camera Type N13 (Verkada outdoor dome on a pole, fiber)", changed: AE_MOUNTS + "N12 on a long run: fiber (N1, LC into the SFP) to an Altronix NetWaySP4BTWPX outdoor PoE switch on its PMK2 pole kit (Isaiah, 2026-10-02), which has its own power supply on 120VAC by the electrician. The NetWay is its own outdoor box, so no NEMA pole box is drawn round it; the surge protector and its ground sit inside the NetWay's box (Isaiah, 2026-10-02). Pole ruling 2026-10-02: the NetWay goes on poles fed by fiber or past 295 ft of copper (N13); a short copper pole keeps outdoor CAT6 into the NEMA box with its surge protector, and the notes say so.", justified: ["No fiber pole in the four Schneider sets; Verkada's 'Use Verkada Cameras over Fiber' page gives the parts."] },
  { job: "lib-q3", name: "lib-q3-lpr-pole", title: "Camera Type Q3 (Verkada CB63-TE license plate camera on a pole)", changed: "The bullet's plate fixes straight to the pole mount (hole pattern 2, CB series) at 9'-0\", inside Verkada's 8 to 10 ft; A7 home run, surge and ground as N12; Verkada's LPR aiming rules as notes. The bullet is Verkada's own side view with its built-in visor (CB63-TE datasheet p.3). Pole ruling 2026-10-02: the NetWay goes on poles fed by fiber or past 295 ft of copper (N13); a short copper pole keeps outdoor CAT6 into the NEMA box with its surge protector, and the notes say so.", justified: ["No LPR camera in the four Schneider sets."] },
];
