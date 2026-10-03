// EDC's school systems in the review set (review.mjs): LENS lockdown (X1–X12),
// the new paging typicals (V11–V17) and clocks (Z family). Sources:
// docs/reference/lens-design.md, paging-design.md, clock-design.md and
// docs/ui/build-v4/SYSTEMS-LENS-PAGING-CLOCK.md. None has a Schneider page,
// so each is reviewed whole.

const LENS = [
  ["x1", "IP lockdown button (CyberData 011049 under an STI cover), CAT6 on its own PoE port", "T1"],
  ["x2", "Wired STI Stopper on an IP-1522LR input, wetted from Vout; LED on strobe circuit A", "T2"],
  ["x3", "2-button box (Strobes On, Reset) on the \"Reset and Strobes\" IP-1522LR", "T3"],
  ["x4", "4-button box (Evacuate, Shelter, Strobes On, Reset) on two IP-1522LRs", "T4"],
  ["x5", "Interior strobe (Tomar RECT-37, blue) on a head-end relay and D-1384 fuse", "T5"],
  ["x6", "Exterior strobe on the LENS expansion's ACM8, triggered from the head end", "T6"],
  ["x7", "Backup police dialer (Viking K-202-DVA) on the \"AC Power and Battery\" relay 2", "T7"],
  ["x8", "ATS EverAlert Integrator on relay 1, 18/2 at 15 ft or less", "T8"],
  ["x9", "Power supervision: AL400ULXB2 AC fail and battery fail into the I/O module", "T9"],
  ["x10", "Wired Stopper on the LENS-2 66 block, pairs 26 and 27", "T10"],
  ["x11", "Strobe on the LENS-2 66 block, circuit A pair 37", "T11"],
  ["x12", "PA tie-in: Viking DNA-510 audio and page relay into the paging head end", "T12"],
];

const PAGING = [
  ["v11", "Nyquist amplifier channel driving one existing 70 V zone", "V11"],
  ["v12", "Algo 8301 into a PCM2000's page port (contact start)", "4i"],
  ["v13", "Algo 8373 switching one TPU into three zones", "4j"],
  ["v14", "Classroom station on an NQ-E7030: 25 V speaker and call switch on U5", "4l"],
  ["v15", "LENS relay into an NQ-E7010 input: emergency all-call routine", "V15"],
  ["v16", "LENS-2's DNA-510 into the PCM2000 OVERRIDE and EM/SC", "4m"],
  ["v17", "Nyquist C4000 head end in a 10U wall cabinet (EDC's default)", "V17"],
];

const CLOCK = [
  ["z1", "Sapling SMA 3000 master clock on the MDF backboard, CAT6 and a UPS outlet"],
  ["z2", "Classroom wireless clock, 16 in, 8'-0\" to center"],
  ["z3", "Gym clock at 10'-0\" with the SAG-1200 wire guard"],
  ["z4", "Two-sided corridor clock, lowest edge 7'-0\" (ADA)"],
  ["z5", "IP clock on one CAT6 drop, PoE Class 1"],
  ["z6", "Wireless repeater on its 120 VAC outlet"],
  ["z7", "2-wire run from the converter box, clocks daisy-chained"],
  ["z8", "Bell tie-in: master relay zone 1 to a PCM2000's EM/SC on 18/2"],
];

/** Review job key to [module export, code] in typical-gen/index.ts's system lists. */
export const SYS_JOBS = Object.fromEntries([
  ...LENS.map(([key]) => [`lib-${key}`, ["LENS_TYPICALS", key.toUpperCase()]]),
  ...PAGING.map(([key]) => [`lib-${key}`, ["AV_TYPICALS", key.toUpperCase()]]),
  ...CLOCK.map(([key]) => [`lib-${key}`, ["CLOCK_TYPICALS", key.toUpperCase()]]),
]);

/** The head-end cabinet drawn from the front with its boards (typical-gen/av-cabinet.ts). */
const LENS2_BOARDS = "The LENS-2 cabinet is drawn from the front, door off, with its boards as EDC's demo wall has them (lens-demo-wall.md 1.1 and 4.3): AL1012ULXB, 66 block, DNA-510, K-202-DVA, LENS-2 Rev 3 with TDR1 and TDR2, fuse block; this detail's part bold.";
const HEAD_BOARDS = "The LENS IP cabinet is drawn from the front, door off, with its boards (lens-demo-wall.md 1.3); this detail's parts bold.";
const CABINET = { x7: HEAD_BOARDS, x8: HEAD_BOARDS, x9: HEAD_BOARDS, x10: LENS2_BOARDS, x11: LENS2_BOARDS, x12: LENS2_BOARDS };

export const SYS_PLOT_ONLY = LENS.map(([key, what, t]) => ({
  job: `lib-${key}`,
  name: `lib-${key}-lens`,
  title: `LENS Type ${key.toUpperCase()} (${what})`,
  changed: `EDC library typical built from lens-design.md section 7 (${t}): the wall or backboard view, the key list, operation and notes, and the wiring terminal to terminal with the makers' printed terminal names. Field cables land on the cabinet's terminal strip; short "In Cabinet" wires carry each conductor to its board.${CABINET[key] ? ` ${CABINET[key]}` : ""}${key === "x7" ? " The 12 VDC barrel cord now runs down onto the fuse block's V4+ terminal (audit 2, 2026-10-02)." : ""}`,
  justified: ["No Schneider counterpart: no LENS in the four Schneider sets. Sources: docs/reference/lens-design.md and lens-demo-wall.md (EDC's demo wall)."],
}));

SYS_PLOT_ONLY.push(...CLOCK.map(([key, what]) => ({
  job: `lib-${key}`,
  name: `lib-${key}-clock`,
  title: `Clock Type ${key.toUpperCase()} (${what})`,
  changed: "EDC library typical built from clock-design.md 2 to 4: Sapling's sizes, Plot's heights (classroom 8'-0\", gym 10'-0\" with a guard, pole clock bottom 7'-0\"), the key list and notes; wiring where the clock has any.",
  justified: ["No Schneider counterpart: no clock system in the four Schneider sets. Sources in docs/reference/clock-design.md."],
})));

SYS_PLOT_ONLY.push(...PAGING.map(([key, what]) => ({
  job: `lib-${key}`,
  name: `lib-${key}-paging`,
  title: `Paging Type ${key.toUpperCase()} (${what})`,
  changed: "EDC library typical built from paging-design.md 5e and paging-demo-wall.md: the view, the key list, operation and notes, and the wiring terminal to terminal with Bogen's, Algo's and Viking's printed terminal names. Terminal order is chosen so no two lines cross.",
  justified: ["No Schneider or Bogen connectivity page for this exact hookup; sources in docs/reference/paging-design.md and paging-demo-wall.md."],
})));

// 2026-10-02 systems fixes: the head-end details draw the cabinet from the front with its boards
// (av-cabinet.ts), and Z3 draws the SAG-1200 guard over the gym clock (av-wall.ts guardArt).
const REDRAWN = {
  "lib-x7-lens": "Head-end view redrawn 2026-10-02: the LENS IP cabinet from the front, door removed, with every board as EDC's demo wall has it (supply, fuse block, Fusion server, two I/O modules, dialer, battery); this detail's parts bold, the rest thin.",
  "lib-x8-lens": "Head-end view redrawn 2026-10-02: the LENS IP cabinet from the front with its boards, this detail's I/O module bold, and the EverAlert Integrator beside the cabinet.",
  "lib-x9-lens": "Head-end view redrawn 2026-10-02: the LENS IP cabinet from the front with its boards, the AL400ULXB2 and the I/O module it supervises bold.",
  "lib-v17-paging": "Cabinet view redrawn 2026-10-02: the 10U wall cabinet from the front, door removed, rack space by rack space (switch, controller and preamp, I/O and ATA, vent, amplifier, room for a second), the UPS on its wall shelf under it.",
  "lib-z3-clock": "Gym wall section redrawn 2026-10-02: the SAG-1200 wire guard drawn over the clock from the side (22.4 x 19.4 x 4.8 in, Sapling), keyed 2.",
  "lib-z4-clock": "Key list 2026-10-03: the two clocks in the SAH-1BD-12R-0 housing are named battery clocks (Sapling SAL), their voltage on the legend row.",
};
for (const r of SYS_PLOT_ONLY) if (REDRAWN[r.name]) r.changed = `${REDRAWN[r.name]} ${r.changed}`;
