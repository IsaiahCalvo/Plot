// The typicals that had no drawing (C1, M4, M8, M9) and the amplifier on its
// own (V18), in the review set (review.mjs). Sources and rulings:
// docs/ui/build-v4/TYPICALS-GAPS.md. None has a Schneider page, so each is
// reviewed whole.

/** Review job key to the generator preset's export name in typical-gen/index.ts, or an AV code (V18, landed by av-index.ts). */
export const GAP_JOBS = { "lib-c1": "DOOR_WIRELESS_C1", "lib-m4": "GATEWAY_M4", "lib-m8": "RADIO_M8", "lib-m9": "RADIO_M9", "lib-v18": "V18", "lib-v19": "V19", "lib-v20": "V20", "lib-v21": "V21", "lib-v22": "V22", "lib-v23": "V23", "lib-v24": "V24", "lib-v25": "V25", "lib-v26": "V26", "lib-v27": "V27", "lib-v28": "V28", "lib-v29": "V29", "lib-v30": "V30", "lib-v31": "V31", "lib-v32": "V32", "lib-v33": "V33", "lib-v34": "V34", "lib-v35": "V35", "lib-v36": "V36", "lib-v37": "V37", "lib-v38": "V38", "lib-v39": "V39", "lib-v40": "V40", "lib-v41": "V41", "lib-v42": "V42", "lib-v43": "V43", "lib-v44": "V44", "lib-v45": "V45", "lib-v46": "V46", "lib-v47": "V47", "lib-v48": "V48", "lib-v49": "V49", "lib-v50": "V50", "lib-v92": "V92" };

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
  {
    job: "lib-v19",
    name: "lib-v19-bdt30a-horn",
    title: "Paging Type V19 (Bogen BDT30A bi-directional horn)",
    changed: "New (Specialty Steel gap 9). The BDT30A at Bogen's size (9-5/8 in horns, 12-1/8 in deep) on a wall or column at 12 ft, taps 30 to 1.8 W at 70 V, the line looped under its TCSPT1 terminal cover.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v20",
    name: "lib-v20-csd2x2-drop-in",
    title: "Paging Type V20 (Bogen CSD2X2VRU 2' x 2' drop-in speaker)",
    changed: "New (Fort Lee gap 2, Hazlet 7). Bogen's 24 x 24 x 4-7/8 in drop-in in place of a whole tile with its own back can, rotary taps 4 to 1/4 W, Red 70 V and Black COM leads spliced with wire nuts in its own box, seismic points wired to structure.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v21",
    name: "lib-v21-algo-8180",
    title: "Paging Type V21 (Algo 8180 PoE IP speaker)",
    changed: "New (CPC High Point gap 1), for the IPS Block. The 8180 on its wall bracket over a single gang box, CAT6 (A1) to a PoE switch, 802.3af Class 0 at 12.95 W.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v22",
    name: "lib-v22-mb8tslvr-metal-box",
    title: "Paging Type V22 (Bogen MB8TSLVR angled metal box wall speaker)",
    changed: "New (Hazlet 7, Saddle River S19-4). Bogen's 11-5/8 in square metal box, 5-3/8 in deep at the top, face 12.5 degrees down, taps 4 to 1/8 W, surface on the wall over a single gang box.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v23",
    name: "lib-v23-control-126wt",
    title: "Paging Type V23 (JBL Control 126WT in-wall speaker)",
    changed: "New (Saddle River S19-5). JBL's 8.5 x 11 in in-wall speaker, 4.1 in deep, 70 V taps 30/15/7.5/3.7 W (set 3.7 W), +/- terminals, single gang box below.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v24",
    name: "lib-v24-shs-3t2",
    title: "Paging Type V24 (AtlasIED SHS-3T2 hidden speaker)",
    changed: "New (Saddle River S19-5). AtlasIED's 3.62 x 4.3 x 6.2 in surface speaker, sold in pairs, 70 V taps 4/2/1/0.5 W (set 1 W).",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v25",
    name: "lib-v25-bogen-a6t",
    title: "Paging Type V25 (Bogen A6T outdoor cabinet speaker)",
    changed: "New (Saddle River S19-5). Bogen's 7-1/8 x 13-7/16 x 7-11/16 in outdoor cabinet speaker, 70 V taps 32/16/8 W (set 8 W), weatherproof box.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v26",
    name: "lib-v26-bogen-a2t",
    title: "Paging Type V26 (Bogen A2T outdoor cabinet speaker)",
    changed: "New (Saddle River S19-5). Bogen's 9 x 8 x 8-1/4 in outdoor cabinet speaker, 70 V taps 16/8/4 W (set 4 W), weatherproof box.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v27",
    name: "lib-v27-bogen-s5t",
    title: "Paging Type V27 (Bogen S5T foreground speaker on its wall bracket)",
    changed: "New (Saddle River SPK-2-19, SPK-2-29: S5TW). Bogen's 6-7/8 x 9-3/4 x 8-1/8 in foreground speaker on its own bracket, 70 V taps 32/16/8/4/2/1 W, pressure clamp terminals (S5T owner's guide).",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v28",
    name: "lib-v28-jbl-ac599-hung",
    title: "Paging Type V28 (JBL AC599 loudspeaker hung from the steel)",
    changed: "New (ClickUp job 39, City of Elizabeth gym). 15 in two-way, 8 Ω, on its own amplifier channel by 12/2 (U6); hung by two cables from beam clamps, a safety cable from its own clamp, drip loop into the rear input (docs/reference/products/sound-systems.md).",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v29",
    name: "lib-v29-mic-plate",
    title: "Paging Type V29 (wall mic input plate)",
    changed: "New (job 39). Two XLR mic jacks and a line pair (RCA and 3.5 mm) in a two-gang box, each on its own shielded pair (U7) to the sound rack's mixer.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v30",
    name: "lib-v30-gym-sound-rack",
    title: "Paging Type V30 (gym sound rack)",
    changed: "New (job 39). Middle Atlantic EWR-16 with two Shure SLXD4D, Alesis MultiMix 12R, QSC Core 8 Flex, QSC CX-Q 2K4, UD-3 drawer, EB-1 blanks and power; UA820 antennas; four U6 speaker home runs.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v31",
    name: "lib-v31-verkada-bz11-horn",
    title: "Paging Type V31 (Verkada BZ11 network horn)",
    changed: "New (jobs 68, 69, 83). The BZ11 on its bracket on an outside wall, outdoor CAT6 from a weatherproof box through the horn's gland onto its inside RJ45, PoE+ from the closet switch.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v35",
    name: "lib-v35-phone-paging-head-end",
    title: "Paging Type V35 (Algo 8301 into a Bogen TPU600-G2)",
    changed: "New (job 09 gaps 1 and 9). The 8301's LINE OUT onto the TPU600-G2's TEL INPUT and its relay onto MUTE, on the head end backboard; the TPU's 70 V output runs the speaker loop.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v36",
    name: "lib-v36-var1-strobe",
    title: "Paging Type V36 (Bogen VAR1 strobe on the 70 V loop)",
    changed: "New (job 09 gaps 8 and 9). The VAR1 listens on the 70 V loop; its two form C contacts switch the PRS40C's 12 VDC to a strobe on its box, lens wholly between 80 and 96 in AFF.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v37",
    name: "lib-v37-plain-drop-in",
    title: "Paging Type V37 (Bogen CSD2X2 2' x 2' drop-in speaker, no volume control)",
    changed: "New (blind test set 9 job 01, Fox Lane MS E5.01 names the plain CSD2X2). V20's drawing with the plain CSD2X2 and no volume control note.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v38",
    name: "lib-v38-ip-module-existing-box",
    title: "Paging Type V38 (Bogen NQ-GA10P on an existing speaker back box)",
    changed: "New (blind test set 9 job 02, Baxter ES E402 note 3). The NQ-GA10P on the kept back box drives a new 8 ohm S86 speaker; its CAN block feeds the NQ-E7020 call switch on U2.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v39",
    name: "lib-v39-call-switch-alone",
    title: "Paging Type V39 (Bogen NQ-E7020 call switch on its own)",
    changed: "New (blind test set 9 job 02). The call switch on the CAN bus of a speaker drawn on its own Type.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v40",
    name: "lib-v40-vandal-call-switch",
    title: "Paging Type V40 (AtlasIED VPB-1A vandal-resistant call switch)",
    changed: "New (blind test set 9 job 02, Baxter ES E402 note 9). A dry contact on 18/2 (U3) to the module's analog call switch input.",
    justified: [NO_SCHNEIDER],
  },
  {
    job: "lib-v92",
    name: "lib-v92-ip-clock-speaker",
    title: "Paging Type V92 (Bogen NQ-S1810WBC Nyquist IP speaker with clock and flasher)",
    changed: "New (PR 707). V33's wall drawing with the NQ-S1810WBC on its wall outlet box, one CAT6 (A1) home run to an 802.3af Class 3 PoE port. Notes give the 15.4 W budget and set the clock, zone and flasher in Nyquist. PR 707 rendered and inspected a V92 detail proof with the Issue PDF vector renderer; source: Bogen's NQ-S1810WBC Installation & Use Guide.",
    justified: [NO_SCHNEIDER],
  },
];
