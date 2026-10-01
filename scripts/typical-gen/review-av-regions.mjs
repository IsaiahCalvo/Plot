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
    changed: "Bogen S86T725PG8WBR on an RE84 back can hung from structure on support wires (keyed): TB8 tile bridge (tile), or support rails on the ceiling framing (gypsum). Key bubbles on the parts, the support wires' beside the wire on a leader; cable words, and in the lay-in view the cable connector and terminal strip, named on leaders from a column left of the can, N1's way. Gypsum view: the word column, every leader and every left target (the cable, tapped left of the J-hook) stand left of the left framing's hanger wire, so no leader starts on or crosses framing, rails or hanger.",
    justified: [] },
  { job: "V1", plot: "wiring", name: "v1-wiring", title: "V1 wiring: 70 V line looped in and out on each speaker's screws", ref: SERIES_PARALLEL,
    changed: "Each speaker hangs below its dashed Back Can (the can the sections show the cable entering by its Cable Connector); the U1 cables open into conductors in it, the in and out conductors cross once on straight runs there (SE-011 M3), and drop clean onto the tap and COM, in and out on the same screws (Bogen's parallel drawing). No hop, no splice.",
    justified: [RENDER] },
  { job: "V1", plot: "wiring", device: "SPK", name: "v1-transformer", title: "V1 speaker box: BR terminal strip and T725 transformer", ref: T725,
    changed: "The two screws in use, named as Bogen's A&E specification labels the BR strip (4, 2, 1, 1/2, 1/4, 1/8 W and COM): 1W and COM, each wired from its screw to the T725 primary, the secondary to the cone. Tap: 1 W @ 70 V.",
    justified: [] },
  { job: "V2", plot: "views", name: "v2-elevation", title: "V2 wall baffle speaker: wall section", ref: TERRACE,
    changed: "SE-011 N2's construction at N2's sizes: thin gray wall capped by the finished ceiling, box through the wall, conduit in the cavity stopping under the ceiling with a break, cable over the ceiling and down to the speaker; speaker drawn N2's size with its bubble inside. Height in the notes (7'-6\" to center, Elyon's Terrace Speaker Height).",
    justified: [] },
  { job: "V3", plot: "views", name: "v3-elevations", title: "V3 horn: interior and exterior wall sections", ref: bogen("Horn_Speaker_Mounting_Strap.pdf", [30, 100, 590, 700]),
    changed: "Interior: N2's construction, 4\" square box through the wall. Exterior: N2's hatched surface view; the horn on the wall, the TCSPT1 terminal cover on its back, the wet-location conduit from the cover through the wall, cut with a break inside. 7'-8\" to center.",
    justified: [] },
  { job: "V3", plot: "wiring", name: "v3-wiring", title: "V3 wiring: horn screws 1 and 2, tap at selector position 4", ref: SPT15A,
    changed: "The SPT15A's screws 1 and 2 as Bogen prints them; Tap: Position 4 (7.5 W @ 70 V); the horn hangs below its Junction Box, the line looped in and out on its screws, every conductor named below the box. Inside the horn, screw 1 to the common end of the line transformer primary, screw 2 through the rotary tap selector (wiper on the position-4 tap) and the secondary to the driver (Bogen SPT15A tap sheet: selector picks the tap, screws 1 and 2).",
    justified: [] },
  { job: "V4", plot: "wiring", name: "v4-wiring", title: "V4 siren: UTI1 AUX dry contact to an Edwards 5530M-24N5", ref: M3,
    changed: "The UTI1 (head-end, Type V10) in the source rack: its AUX CONTACT strip as Bogen prints it, the relay wired to its screws; COM and N.O. on U3 to the siren's 24 V input board IN4 and +VS, N jumpered to GND (Edwards installation sheet, Figure 6, method 2). The siren hangs below its Signal Box, where the 120 VAC (Black, White, Green) is spliced to its two black leads and green/yellow earth ground (Edwards Figure 4). Tone trigger set to Tone Follow Contact; AUX enabled for the tone trigger event only (UTI1 manual), so voice pages never sound it.",
    justified: [] },
  { job: "V4", plot: "views", name: "v4-elevation", title: "V4 siren: wall section, SEC-M01 M3 height", ref: M3,
    changed: "N2's hatched surface view; the Edwards 5530M-24N5 as Edwards' Figure 1 mounts it: signal box flat on the wall, horn on top, two raceways into the 1/2\" knockouts in the box bottom (signal, and 120 VAC with earth ground). M3's note (18\" below the finished ceiling) and an Operation block.", justified: [] },
  { job: "V5", plot: "views", name: "v5-elevation", title: "V5 strobe: wall section (NFPA 72 lens 80–96 in)", ref: N2_SECTION,
    changed: "Algo 8128 at 86\" to center (in the notes); its own 4.8 in lens (Algo's sheet) must stay wholly within 80–96\". N2's construction at N2's sizes: Telecom Outlet drawn in the box, patch cord out to the strobe, bubble inside the strobe.", justified: [] },
  { job: "V6", plot: "views", name: "v6-elevation", title: "V6 horn and strobe: wall section", ref: N2_SECTION,
    changed: "Algo 8186 horn over an Algo 8128 strobe, each on its own double gang box through N2's wall, conduit between the boxes, outlet and patch cord drawn in each; heights in the notes.", justified: [] },
  { job: "V6", plot: "wiring", name: "v6-wiring", title: "V6 wiring: two PoE home runs, each to a telecom outlet and patch cord", ref: N1,
    changed: "Each CAT6 (A1) lands on a Telecom Outlet in the device's Junction Box; a CAT6 patch cord runs down to the device below it, as SEC-O01 N1.", justified: [] },
  { job: "V7", plot: "views", name: "v7-sections", title: "V7 IP ceiling speaker sections", ref: N1_SECTION,
    changed: "Bogen NQ-S1810CT-T1 in the V1 sections; the CAT6 lands on a telecom outlet above the ceiling and a patch cord runs into the can, as N1; words left of the can on leaders that cross nothing, the cable words with a tap on the cable.", justified: [] },
  { job: "V8", plot: "wiring", name: "v8-wiring", title: "V8 call switch on the speaker's CAN bus", ref: N1,
    changed: "Section: N2's construction, speaker box with Telecom Outlet and patch cord drawn, conduit down to the call switch's box, both devices N2's size with bubbles inside. Speaker: CAT6 to a telecom outlet in its Junction Box, patch cord to the speaker below. CANH to CH, CANL to CL, 5V and GND (U2, labelled, tagged at both boxes) to the call switch below its Junction Box; screws GND, CL, CH, 5V as Bogen's NQ-E7020 Application Manual names them.",
    justified: [] },
  { job: "V9", plot: "wiring", name: "v9-wiring", title: "V9 volume control (attenuator) on the 70 V line", ref: bogen("Speaker_Line_Attenuator.pdf", [60, 150, 750, 420]),
    changed: "The AT35A's leads 70V RED, COM BLACK and GREEN spliced in its Junction Box, every conductor there named by color; U1 in, U1 out (its own label and code tag) to the V1 speakers' taps in their back cans, looped in and out on each speaker's screws, the crossing inside the can's box.", justified: [RENDER] },
  { job: "V10", plot: "wiring", name: "v10-wiring", title: "V10 head-end: UTI1 and MVP130BG pair to the TPU60B", ref: bogen("MVP130BG_to_TPU_Series_and_M-Class_Series_Amplifier.pdf", [40, 60, 792, 300]),
    changed: "Bogen's MVP130BG pair (mvp130.pdf pages 3, 6, 10, 12). Source rack: telephone system loop start trunk port into the UTI1's TRUNK/PAGE PORT; PAGE ONLY T and R onto the source MVP130BG's FXS/FXO cord, Blue and Green (Bogen's UTI1 to MVP130BG); alert contact on TN (Red) and C (Black); AUX COM and N.O. to the siren. Interface: PBX loop start trunk port, slide switches LS and TRUNK (UTI1 manual p. 7; Bogen's UTI1 to MVP130BG and PBX to UTI1 switch set up), GND STRT left unconnected (ground start only), note 7. Far-end rack: the other MVP130BG's FXS/FXO cord, Blue and Green, onto the TPU60B's TEL T and R (Bogen's MVP130BG to TPU drawing); 70 V and COM to the zone; the shorting clip named and left in place (note 4); GND to the ground bar. Both MVP130BGs show POWER, ETHERNET, COMMAND, FXS/FXO; LAN on each rack's patch panel.",
    justified: [RENDER] },
  { job: "V10", plot: "views", name: "v10-rack", title: "V10 head-end rack elevation", ref: rch(15, [290, 170, 460, 745]),
    changed: "Two rack elevations, as Elyon's: source (patch panel, shelf with the UTI1 and MVP130BG, power strip) and far end (patch panel, shelf with the MVP130BG, TPU60B between the RPK82's two brackets, power strip, ground bar in its own space below it on the left rail); power strip cords to the receptacles, field cables to the ceiling, rack and receptacle heights. Bubbles for small equipment sit in a column beside the rack on leaders.", justified: [] },
];
