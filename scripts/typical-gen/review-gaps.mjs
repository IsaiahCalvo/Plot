// The typicals that had no drawing (C1, M4, M8, M9) and the amplifier on its
// own (V18), in the review set (review.mjs). Sources and rulings:
// docs/ui/build-v4/TYPICALS-GAPS.md. None has a Schneider page, so each is
// reviewed whole.

/** Review job key to the generator preset's export name in typical-gen/index.ts, or an AV code (V18, landed by av-index.ts). */
export const GAP_JOBS = { "lib-c1": "DOOR_WIRELESS_C1", "lib-m4": "GATEWAY_M4", "lib-m8": "RADIO_M8", "lib-m9": "RADIO_M9", "lib-v18": "V18" };

const NO_SCHNEIDER = "No Schneider counterpart; makers' sources in docs/ui/build-v4/TYPICALS-GAPS.md.";

export const GAP_PLOT_ONLY = [
  {
    job: "lib-c1",
    name: "lib-c1-wireless-lock",
    title: "Door Type C1 (Schlage AD-400 wireless lock on its gateway, Type M4)",
    changed: "Was a form with no drawing. Now the AD-400 at the door with its DPS option, as C2 draws it, with no PIM and no cable: the lock runs on four AA batteries (6 VDC) and talks to its gateway (M4) by 900 MHz radio. Notes give the 200 ft, same-floor rule.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-m4",
    name: "lib-m4-wireless-lock-gateway",
    title: "Miscellaneous Type M4 (Schlage PIM400-485 wireless lock gateway)",
    changed: "Was a form with no drawing (\"Zigbee Gateway\"). Now the PIM400-485 on the wall at 7'-0\" to center, drawn to its 6.3 x 3.2 x 2.2 in, with C2's L6 to the panel's reader port (White A to TDA-, Green B to RDB+, Red + and Black - to POWER).",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-m8",
    name: "lib-m8-ptp-radio",
    title: "Miscellaneous Type M8 (point-to-point radio, no product named)",
    changed: "Was a form with no drawing. Now M7's building section: a generic panel radio on a roof mast, a grounded Ubiquiti ETH-SP-G2 surge protector, outdoor CAT6 (A7) to a PoE injector on the IDF backboard. The radio, its injector and its beam are left for the maker's.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-m9",
    name: "lib-m9-af60-lr",
    title: "Miscellaneous Type M9 (Ubiquiti airFiber 60 LR)",
    changed: "Was a form with no drawing. Now the AF60-LR drawn to Ø16.3 x 14.2 in on a roof mast, an ETH-SP-G2 surge protector grounded to the telecom ground bar, outdoor CAT6 (A7) to the 48 VDC PoE adapter from its box on the IDF backboard (passive PoE, 18 W).",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v18",
    name: "lib-v18-nyquist-amplifier",
    title: "Paging Type V18 (Bogen NQ-A4060-G2 amplifier on its own, 10U wall cabinet)",
    changed: "New, for the AMP Block, which had no Typical. V17's amplifier on its own in a 10U wall cabinet: CAT6 (A1) to the paging switch, CH 1 and CH 2 bridged on two existing 70 V zones (U1, Type V11), the line cord to a UPS.",
    justified: [NO_SCHNEIDER],
  },
];
