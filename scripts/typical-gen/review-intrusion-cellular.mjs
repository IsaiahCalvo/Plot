// The intrusion alarm (M6) and cellular booster (M7) in the review set
// (review.mjs). Sources and open questions:
// docs/ui/build-v3/typical-gen/intrusion-cellular.md. Neither has a Schneider
// page, so both are reviewed whole.

/** Review job key to the generator preset's export name in typical-gen/index.ts. */
export const IC_JOBS = { "lib-m6": "INTRUSION_M6", "lib-m7": "CELLULAR_M7" };

export const IC_PLOT_ONLY = [
  {
    job: "lib-m6",
    name: "lib-m6-intrusion",
    title: "Miscellaneous Type M6 (Honeywell VISTA-21iP intrusion alarm: keypad, door contact, motion, glass break, siren)",
    changed: "EDC library typical drawn from Honeywell's sheets: the room wall and the panel backboard at 1/2\" = 1'-0\" with each part's stencil at its published size; the wiring from the VISTA-21iP's numbered screws (quick install guide 800-25360V1A p. 2) to each device. Zones 2, 3 and 5 close through a 2000 ohm resistor at the device (guide 800-25358V1A p. 8); the bell output through 820 ohms across the siren (p. 6). Keypad on D3, detectors on D4, door contact on L3, transformer and siren on E2, IP on A1.",
    justified: ["No Schneider counterpart: none of the four Schneider sets has a hardwired alarm panel; the Honeywell and Interlogix sources are in intrusion-cellular.md."],
  },
  {
    job: "lib-m7",
    name: "lib-m7-cellular",
    title: "Miscellaneous Type M7 (WilsonPro Enterprise 1300 cellular booster, common mode, three domes)",
    changed: "EDC library typical: a building section at 1/4\" = 1'-0\" (donor on a roof mast, surge protector at the point of entry, amplifier on the IDF backboard, tap and splitter above the ceiling, three domes) and the RF wiring port to port on J2 (1/2\" 50 ohm), the surge protector's ground on #10 AWG to the telecom ground bar (Wilson guide GDE000151 p. 5). 2026-10-03: the amplifier's AC adapter goes \"To 120 VAC UPS Receptacle\", its voltage on the legend row.",
    justified: ["No Schneider counterpart: no cellular booster in the four Schneider sets; Wilson sources in intrusion-cellular.md."],
  },
];
