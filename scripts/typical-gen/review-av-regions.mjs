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
    changed: "Bogen S86T725PG8WBR on an RE84 back can hung from structure on support wires (keyed): TB8 tile bridge (tile), or support rails on the ceiling framing (gypsum). Key bubbles on the parts; cable connector and terminal strip named on leaders from a column left of the can, N1's way, crossing no other part.",
    justified: [] },
  { job: "V1", plot: "wiring", name: "v1-wiring", title: "V1 wiring: 70 V line looped in and out on each speaker's screws", ref: SERIES_PARALLEL,
    changed: "Each speaker hangs below its dashed Junction Box (SE-011 M3); the U1 cables pass through it with a code tag in and out, then land Red on the tap and Black on COM, in and out on the same screws (Bogen's parallel drawing). The in and out wires cross once, plainly, as Schneider draws a crossing; no hop, no splice.",
    justified: [RENDER] },
  { job: "V1", plot: "wiring", device: "SPK", name: "v1-transformer", title: "V1 speaker box: BR terminal strip and T725 transformer", ref: T725,
    changed: "The two screws in use, named as Bogen's A&E specification labels the BR strip (4, 2, 1, 1/2, 1/4, 1/8 W and COM): 1W and COM, each wired from its screw to the T725 primary, the secondary to the cone. Tap: 1 W @ 70 V.",
    justified: [] },
  { job: "V2", plot: "views", name: "v2-elevation", title: "V2 wall baffle speaker: wall section", ref: TERRACE,
    changed: "Wall section cropped and drawn large as SE-011 N2 (gray wall, Wall at its foot, no floor or dimension): box in the wall, conduit to above the finished ceiling, speaker standing off the wall. Height in the notes (7'-6\" to center, Elyon's Terrace Speaker Height).",
    justified: [] },
  { job: "V3", plot: "views", name: "v3-elevations", title: "V3 horn: interior and exterior wall sections", ref: bogen("Horn_Speaker_Mounting_Strap.pdf", [30, 100, 590, 700]),
    changed: "Interior: 4\" square box in the wall. Exterior: weatherproof box on the exterior wall, conduit with wet-location fittings into the TCSPT1 terminal cover. 7'-8\" to center.",
    justified: [] },
  { job: "V3", plot: "wiring", name: "v3-wiring", title: "V3 wiring: horn screws 1 and 2, tap at selector position 4", ref: SPT15A,
    changed: "The SPT15A's screws 1 and 2 as Bogen prints them; Tap: Position 4 (7.5 W @ 70 V); the horn hangs below its Junction Box, the line looped in and out on its screws.",
    justified: [] },
  { job: "V4", plot: "wiring", name: "v4-wiring", title: "V4 siren: UTI1 AUX dry contact to an Edwards 5530M-24N5", ref: M3,
    changed: "The UTI1 (head-end, Type V10) in the equipment rack: its AUX CONTACT strip as Bogen prints it; COM and N.O. on U3 to the siren's 24 V input board IN4 and +VS, N jumpered to GND (Edwards installation sheet, Figure 5, method 1). The siren hangs below its Junction Box as M3's horn/strobe does; its 120 VAC is by the electrical contractor. AUX enabled for the tone trigger event only (UTI1 manual), so voice pages never sound it.",
    justified: [] },
  { job: "V4", plot: "views", name: "v4-elevation", title: "V4 siren: wall section, SEC-M01 M3 height", ref: M3,
    changed: "Edwards 5530M-24N5 surface mounted, M3's hatched wall with Wall under it, section cropped and drawn large; M3's note (18\" below the finished ceiling) and an Operation block.", justified: [] },
  { job: "V5", plot: "views", name: "v5-elevation", title: "V5 strobe: wall section (NFPA 72 lens 80–96 in)", ref: N2_SECTION,
    changed: "Algo 8128 at 86\" to center (in the notes); its own 4.8 in lens (Algo's sheet) must stay wholly within 80–96\". N2's cropped gray wall section, outlet and patch cord in the box.", justified: [] },
  { job: "V6", plot: "views", name: "v6-elevation", title: "V6 horn and strobe: wall section", ref: N2_SECTION,
    changed: "Algo 8186 horn over an Algo 8128 strobe, each on its own double gang box, N2's cropped section with the words spaced in one column; heights in the notes.", justified: [] },
  { job: "V6", plot: "wiring", name: "v6-wiring", title: "V6 wiring: two PoE home runs, each to a telecom outlet and patch cord", ref: N1,
    changed: "Each CAT6 (A1) lands on a Telecom Outlet in the device's Junction Box; a CAT6 patch cord runs down to the device below it, as SEC-O01 N1.", justified: [] },
  { job: "V7", plot: "views", name: "v7-sections", title: "V7 IP ceiling speaker sections", ref: N1_SECTION,
    changed: "Bogen NQ-S1810CT-T1 in the V1 sections; the CAT6 lands on a telecom outlet above the ceiling and a patch cord runs into the can, as N1; words left of the can.", justified: [] },
  { job: "V8", plot: "wiring", name: "v8-wiring", title: "V8 call switch on the speaker's CAN bus", ref: N1,
    changed: "Speaker: CAT6 to a telecom outlet in its Junction Box, patch cord to the speaker below. CANH to CH, CANL to CL, 5V and GND (U2, labelled, tagged at both boxes) to the call switch below its Junction Box; screws GND, CL, CH, 5V as Bogen's NQ-E7020 Application Manual names them.",
    justified: [] },
  { job: "V9", plot: "wiring", name: "v9-wiring", title: "V9 volume control (attenuator) on the 70 V line", ref: bogen("Speaker_Line_Attenuator.pdf", [60, 150, 750, 420]),
    changed: "The AT35A's leads 70V RED, COM BLACK and GREEN spliced in its Junction Box; U1 in, U1 out (its own label and code tag) to the speakers' taps, looped in and out on each speaker's screws.", justified: [RENDER] },
  { job: "V10", plot: "wiring", name: "v10-wiring", title: "V10 head-end: MVP130BG, TPU60B and UTI1", ref: bogen("MVP130BG_to_TPU_Series_and_M-Class_Series_Amplifier.pdf", [40, 60, 792, 300]),
    changed: "LAN to the rack patch panel and a patch cord into ETHERNET; the FXS/FXO modular cord, Blue and Green, onto the TPU60B's TEL T and R (Bogen's MVP130BG to TPU drawing); 70 V and COM to the zone; the TPU's COM–GND shorting clip ringed, with the note to remove it for an ungrounded line; GND to the rack ground bar; the UTI1's AUX CONTACT and TONES strips as Bogen prints them, its alert contact on TN and C and AUX COM and N.O. to the siren; every line cord and the plug-in supply to the rack power strip.",
    justified: [RENDER] },
  { job: "V10", plot: "views", name: "v10-rack", title: "V10 head-end rack elevation", ref: rch(15, [290, 170, 460, 745]),
    changed: "A rack elevation, as Elyon's: patch panel, shelf with the MVP130BG and UTI1, TPU60B on its RPK82 kit, ground bar, rack power strip with its cord to the receptacle, field cables to the ceiling, rack and receptacle heights.", justified: [] },
];
