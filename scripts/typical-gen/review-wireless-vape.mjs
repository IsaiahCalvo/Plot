// The wireless lock door (C2) and the vape sensor (M5) in the review set
// (review.mjs). Sources and open questions:
// docs/ui/build-v3/typical-gen/wireless-lock-vape.md. Neither has a Schneider
// page, so both are reviewed whole.

/** Review job key to the generator preset's export name in typical-gen/index.ts. */
export const WV_JOBS = { "lib-c2": "DOOR_WIRELESS_PIM", "lib-m5": "SENSOR_VAPE_M5" };

export const WV_PLOT_ONLY = [
  {
    job: "lib-c2",
    name: "lib-c2-wireless-lock-pim",
    title: "Door Type C2 (Schlage AD-400 wireless lock on a PIM400-485, Verkada AC12 or AC42)",
    changed: "EDC library typical: the AD-400 carries its reader, REX switch and door position switch and runs on four AA batteries, so no wire goes to the door. The PIM400-485 is the only wired part, one L6 from the controller's reader block, a composite of a 22/2 shielded twisted pair and an 18/2 in one jacket (no part number): White A to TDA-, Green B to RDB+, Red + and Black - to POWER (Verkada's AD Series Wireless Lock Setup page). The PIM shows in the wiring only; its mounting, range and jumper rules are notes.",
    justified: ["No Schneider counterpart: SE-011's C1 is an ASSA lock with no drawing; Schlage and Verkada sources in wireless-lock-vape.md."],
  },
  {
    job: "lib-m5",
    name: "lib-m5-vape-sensor",
    title: "Miscellaneous Type M5 (Verkada SV23 vape and air quality sensor, grid and hard lid)",
    changed: "Generated in W1's way (slab, J-hooked CAT6, outlet in a 4\" box above the ceiling, patch cord down). Grid: the mount plate screwed through the tile with the three M4 x 50 mm machine screws, wing nuts and washers from the box. Hard lid: the plate on a single-gang mud ring over the box. A1 home run, N1's wiring. Verkada's 8 to 9 ft ceiling limit as a callout and a note.",
    justified: ["No vape sensor in the four Schneider sets; the install steps are Verkada's SV21/SV23/SV25 install guide."],
  },
];
