// AV / paging regions of the review set (family S). Schneider's SE-011 has no
// AV typicals, so each region's reference is the drawing it was built from:
// Bogen's own connectivity drawing (BOGEN_DIR) or, for wall heights and the
// head-end, Elyon's AV set for Schneider at Rock Center (RCH_AV_PDF).
// `plot` is the part of Plot's typical shown: "views" (sections and
// elevations, down to the key list) or "wiring" (the diagram alone).

const bogen = (file, rect) => ({ src: "bogen", file, page: 1, rect });
const rch = (page, rect) => ({ src: "rch", page, rect });

const SERIES_PARALLEL = bogen("Series_Parallel_Speaker_Wiring.pdf", [30, 0, 650, 520]);
const SPEAKER_ART = bogen("24V_Self-Amplified_System.pdf", [40, 40, 760, 500]);
const T725 = bogen("Speaker_with_Recessed_Volume_Conttrol_Assembly.pdf", [40, 160, 760, 520]);
const TERRACE = rch(14, [410, 300, 740, 565]);
const RENDER = "Bogen's drawings are colored and partly raster (speaker pictures); Plot's are line work only, in Schneider's weights. The reference is shown for what is wired and how, not for a line-by-line overlay.";

export const AV_REVIEW = [
  { job: "S1", plot: "views", name: "s1-sections", title: "S1 ceiling speaker: lay-in tile and hard-lid sections", ref: SPEAKER_ART,
    changed: "New. Bogen S86T725PG8WBR on an RE84 back can, TB8 tile bridge (tile) or support rails (hard lid), hung on its own wire; the cone is Bogen's own line drawing (24 V system sheet), placed at 1:16.",
    justified: ["No Schneider or Bogen ceiling-section drawing exists for this speaker; sizes are Bogen's (RE84 12-1/4 x 4-1/2 in, TB8 22-3/4 in, grille 13 in, depth 3-1/4 in).", RENDER] },
  { job: "S1", plot: "wiring", name: "s1-wiring", title: "S1 wiring: 70 V line in parallel, tap per speaker", ref: SERIES_PARALLEL,
    changed: "New. One P1 cable with a drop to each speaker: Red on the tap set on the plan (1 W, 2 W, 1/2 W shown), Black on COM, as Bogen's parallel drawing (bottom). Never the series drawing (top).",
    justified: ["Bogen loops + over the top and - under the speakers; Plot draws the cable as one line with a drop per speaker so no conductor crosses another (collision checker).", RENDER] },
  { job: "S1", plot: "wiring", device: "SPK", name: "s1-transformer", title: "S1 speaker box: T725 transformer and taps", ref: T725,
    changed: "New. The speaker box carries Bogen's T725 coils and cone (lifted with PyMuPDF), the BR terminal strip COM, 1/8, 1/4, 1/2, 1, 2, 4 W, and the tap under the name.",
    justified: ["The strip's printed words were not found; terminals are named by function (component primer)."] },
  { job: "S2", plot: "views", name: "s2-elevation", title: "S2 wall baffle speaker elevation", ref: TERRACE,
    changed: "New. Bogen WBS8T725BR at 90 in to centre; the dimension goes to the bottom (85 1/4 in) because the baffle is 5 1/4 in deep (ADA 307.2), like Elyon's Terrace Speaker Height elevation (7'-6\").",
    justified: ["Elyon draws a figure and furniture for scale; Plot keeps to floor, ceiling, part, box and dimension, as Schneider's typicals do."] },
  { job: "S3", plot: "views", name: "s3-elevations", title: "S3 horn: indoor and outdoor elevations", ref: bogen("Horn_Speaker_Mounting_Strap.pdf", [30, 100, 590, 700]),
    changed: "New. Bogen SPT15A on a 4 in square box with the HSES10 strap (indoor) and on a weatherproof box with the TCSPT1 terminal cover (outdoor); bottom 87 1/2 in AFF.",
    justified: ["Bogen's strap sheet is an exploded view; the elevation shows the horn face-on with the box dashed behind it."] },
  { job: "S3", plot: "wiring", name: "s3-wiring", title: "S3 wiring: horn on the 70 V line, tap on the selector", ref: SERIES_PARALLEL, changed: "New. Parallel drop; the tap is the horn's rotary selector (7.5 W shown).", justified: [RENDER] },
  { job: "S4", plot: "wiring", name: "s4-wiring", title: "S4 siren: 24 VDC switched by the paging relay", ref: bogen("UTI1_to_MVP130BG.pdf", [100, 60, 720, 560]),
    changed: "New. 18/2 (P3) from the 24 VDC supply through the paging relay (UTI1 AUX contact, 2 A at 30 VDC) to the siren's + and −.",
    justified: ["The siren is a placeholder product (by others); its terminals are named + and −."] },
  { job: "S5", plot: "views", name: "s5-elevation", title: "S5 strobe elevation (NFPA 72 lens 80–96 in)", ref: TERRACE,
    changed: "New. Algo 8128 at 86 in to the lens, inside NFPA 72's 80–96 in; a height outside that band is refused (codeBand).", justified: [] },
  { job: "S6", plot: "views", name: "s6-elevation", title: "S6 speaker-strobe elevation", ref: TERRACE,
    changed: "New. Algo 8186 horn over an Algo 8128 strobe on one centre line: strobe lens 84 in, horn bottom 94 3/4 in (ADA 307.2), 6 in clear between.", justified: [] },
  { job: "S6", plot: "wiring", name: "s6-wiring", title: "S6 wiring: two PoE home runs", ref: rch(16, [120, 10, 700, 300]),
    changed: "New. One CAT6 (A1) per device into its RJ45 jack, each a PoE 802.3af Class 0 port.", justified: [] },
  { job: "S7", plot: "views", name: "s7-sections", title: "S7 IP ceiling speaker sections", ref: SPEAKER_ART,
    changed: "New. Bogen NQ-S1810CT-G3 in the same RE84 / TB8 / rails sections as S1; one CAT6 instead of the 70 V line.", justified: [RENDER] },
  { job: "S8", plot: "wiring", name: "s8-wiring", title: "S8 call switch on the speaker's CAN bus", ref: rch(16, [120, 10, 700, 300]),
    changed: "New. CAN_H to CH, CAN_L to CL on one pair, 5V and GND on another (Bogen's NQ-E7020 terminals GND, CL, CH, 5V); termination switch ON at the last switch.",
    justified: ["Bogen publishes no connectivity drawing for Nyquist; terminal words are from the NQ-E7020 spec sheet and application manual (bogen.md)."] },
  { job: "S9", plot: "wiring", name: "s9-wiring", title: "S9 volume control (attenuator) on the 70 V line", ref: bogen("Speaker_Line_Attenuator.pdf", [60, 150, 750, 420]),
    changed: "New. As Bogen's attenuator drawing: Red lead to the 70 V, Black to COM, Green out to the speakers' taps; the speakers stay in parallel after it.", justified: [RENDER] },
  { job: "S10", plot: "wiring", name: "s10-wiring", title: "S10 head-end: MVP130BG into the TPU60B", ref: bogen("MVP130BG_to_TPU_Series_and_M-Class_Series_Amplifier.pdf", [40, 60, 792, 300]),
    changed: "New. As Bogen's drawing: LAN into the MVP130BG, its FXS/FXO port to the TPU's TEL terminals; 70 V and COM out to the zone; power by the supplied 24 VDC supply and the amplifier's cord.",
    justified: ["Bogen draws the equipment fronts; Plot draws terminal boxes in Schneider's style.", RENDER] },
  { job: "S10", plot: "views", name: "s10-backboard", title: "S10 head-end backboard", ref: rch(15, [290, 170, 460, 745]),
    changed: "New. TPU60B, MVP130BG and the receptacle on a 4 x 8 ft plywood backboard.", justified: ["EDC's head-ends are usually wall-mounted on the backboard (the TPU60B is made for the wall; rack kit RPK82 optional); Elyon's is a rack elevation."] },
];
