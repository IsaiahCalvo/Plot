// AV / paging regions of the review set (family V). Schneider drew no paging
// typicals, so each region's reference is what it was built from: Bogen's own
// connectivity drawing (BOGEN_DIR), Elyon's AV set for Schneider at Rock
// Center (RCH_AV_PDF), or SE-011's PoE camera detail SEC-O01 N1 (page 95), whose
// junction box, telecom outlet and patch cord every PoE device follows.
// `plot` is the part of Plot's typical shown: "views" (sections and
// elevations, down to the key list) or "wiring" (the diagram alone).

const bogen = (file, rect) => ({ src: "bogen", file, page: 1, rect });
const rch = (page, rect) => ({ src: "rch", page, rect });
const se011 = (page, rect) => ({ src: "se011", page, rect });

const SERIES_PARALLEL = bogen("Series_Parallel_Speaker_Wiring.pdf", [30, 0, 650, 520]);
const SPEAKER_ART = bogen("24V_Self-Amplified_System.pdf", [40, 40, 760, 500]);
const T725 = bogen("Speaker_with_Recessed_Volume_Conttrol_Assembly.pdf", [40, 160, 760, 520]);
const SPT15A = bogen("SPT15A_&_5A_Tap_Settings.pdf", [0, 60, 792, 560]);
const N1 = se011(95, [40, 20, 610, 760]);
const M3 = se011(89, [575, 25, 860, 400]);
const N1_SECTION = se011(95, [40, 20, 600, 200]);
const N2_SECTION = se011(95, [600, 20, 1000, 300]);
const TERRACE = rch(14, [410, 300, 740, 565]);
const RENDER = "Bogen's drawings are colored and partly raster (speaker pictures); Plot's are line work only, in Schneider's weights. The reference is shown for what is wired and how, not for a line-by-line overlay.";

export const AV_REVIEW = [
  { job: "V1", plot: "views", name: "v1-sections", title: "V1 ceiling speaker: lay-in tile and gypsum board sections", ref: N1_SECTION,
    changed: "Bogen S86T725PG8WBR on an RE84 back can: TB8 tile bridge (tile), or support rails resting on the ceiling framing above the board (gypsum). Key bubbles on the parts; cable connector and terminal strip named on leaders, N1's way.",
    justified: [] },
  { job: "V1", plot: "wiring", name: "v1-wiring", title: "V1 wiring: 70 V line looped in and out of each speaker's back can", ref: SERIES_PARALLEL,
    changed: "Each speaker in its dashed back can; the U1 line comes in, lands Red on the tap and Black on COM, and leaves from the same screws for the next speaker (Bogen's parallel drawing). No splice outside a can.",
    justified: [RENDER] },
  { job: "V1", plot: "wiring", device: "SPK", name: "v1-transformer", title: "V1 speaker box: T725 transformer and its 25 V and 70 V taps", ref: T725,
    changed: "The strip shows COM and all nine T725 taps (25 V 4, 2, 1 W; 70 V 4, 2, 1 W which are also 25 V 1/2, 1/4, 1/8 W; 70 V 1/2, 1/4, 1/8 W, per Bogen's T725 lead table). COM and the tap in use are wired to the primary, the secondary to the cone. Tap: 1 W @ 70 V.",
    justified: [] },
  { job: "V2", plot: "views", name: "v2-elevation", title: "V2 wall baffle speaker: wall section", ref: TERRACE,
    changed: "Wall section as SE-011 M3 and N2: box in the wall, conduit to above the finished ceiling, speaker standing off the wall, bubble on the speaker, 7'-6\" to center as Elyon's Terrace Speaker Height.",
    justified: [] },
  { job: "V3", plot: "views", name: "v3-elevations", title: "V3 horn: interior and exterior wall sections", ref: bogen("Horn_Speaker_Mounting_Strap.pdf", [30, 100, 590, 700]),
    changed: "Interior: 4\" square box in the wall. Exterior: weatherproof box on the exterior wall, conduit with wet-location fittings into the TCSPT1 terminal cover. 7'-8\" to center.",
    justified: [] },
  { job: "V3", plot: "wiring", name: "v3-wiring", title: "V3 wiring: horn screws 1 and 2, tap at selector position 4", ref: SPT15A,
    changed: "The SPT15A's screws 1 and 2 as Bogen prints them; Tap: Position 4 (7.5 W @ 70 V); horn and selector art; in its 4\" square box.",
    justified: [] },
  { job: "V4", plot: "wiring", name: "v4-wiring", title: "V4 siren: UTI1 AUX contact and 24 VDC in the head-end", ref: bogen("UTI1_to_MVP130BG.pdf", [100, 60, 720, 560]),
    changed: "The UTI1 (head-end, Type V10) in the equipment rack: AUX CONTACT N.C., COM, N.O. with its relay, PAGE & MUSIC + jumpered to COM, U3 from N.O. and − to the siren in its 4\" square box.",
    justified: [] },
  { job: "V4", plot: "views", name: "v4-elevation", title: "V4 siren: wall section, SEC-M01 M3 height", ref: M3,
    changed: "18\" below the 9'-0\" finished ceiling (7'-6\" to center), M3's note and an Operation block.", justified: [] },
  { job: "V5", plot: "views", name: "v5-elevation", title: "V5 strobe: wall section (NFPA 72 lens 80–96 in)", ref: N2_SECTION,
    changed: "Algo 8128 at 86\" to center; the whole lens must stay within 80–96\" (checked, not just its center). Telecom outlet and patch cord in the double gang box, as N2.", justified: [] },
  { job: "V6", plot: "views", name: "v6-elevation", title: "V6 horn and strobe: wall section", ref: N2_SECTION,
    changed: "Algo 8186 horn over an Algo 8128 strobe, each on its own double gang box, both dimensioned to center.", justified: [] },
  { job: "V6", plot: "wiring", name: "v6-wiring", title: "V6 wiring: two PoE home runs, each to a telecom outlet and patch cord", ref: N1,
    changed: "Each CAT6 (A1) lands on a Telecom Outlet in the device's double gang box; a CAT6 patch cord runs to the device, as SEC-O01 N1.", justified: [] },
  { job: "V7", plot: "views", name: "v7-sections", title: "V7 IP ceiling speaker sections", ref: N1_SECTION,
    changed: "Bogen NQ-S1810CT-G3 in the V1 sections; the CAT6 lands on a telecom outlet above the ceiling and a patch cord runs into the can, as N1.", justified: [] },
  { job: "V8", plot: "wiring", name: "v8-wiring", title: "V8 call switch on the speaker's CAN bus", ref: N1,
    changed: "Speaker: CAT6 to a telecom outlet in its 4\" square box, patch cord to the speaker. CAN_H to CH, CAN_L to CL, 5V and GND (U2, labelled) to the call switch in its single gang box; termination ON.",
    justified: [] },
  { job: "V9", plot: "wiring", name: "v9-wiring", title: "V9 volume control (attenuator) on the 70 V line", ref: bogen("Speaker_Line_Attenuator.pdf", [60, 150, 750, 420]),
    changed: "The AT35A's leads 70V RED, COM BLACK and GREEN spliced in the double gang box; U1 in, U1 out (its own label) to the speakers' taps, looped through each can.", justified: [RENDER] },
  { job: "V10", plot: "wiring", name: "v10-wiring", title: "V10 head-end: MVP130BG, UTI1 and TPU60B", ref: bogen("MVP130BG_to_TPU_Series_and_M-Class_Series_Amplifier.pdf", [40, 60, 792, 300]),
    changed: "LAN to a telecom outlet and patch cord into ETHERNET; POWER from its plug-in supply; FXS/FXO by modular cord to the UTI1's TRUNK/PAGE PORT; UTI1 PAGE ONLY T and R to the TPU60B's TEL (Bogen's UTI312 to TPU drawing); 70 V and COM to the zone; GND to equipment ground; sirens from the UTI1.",
    justified: [RENDER] },
  { job: "V10", plot: "views", name: "v10-rack", title: "V10 head-end rack elevation", ref: rch(15, [290, 170, 460, 745]),
    changed: "A rack elevation, as Elyon's: shelf with the MVP130BG and UTI1, TPU60B on its RPK82 kit, receptacle and line cord, field cables to the ceiling, rack and receptacle heights.", justified: [] },
];
