import type { TypicalSpec } from "../types.ts";

/**
 * An outdoor camera's surge protector in its own junction box, between the telecom outlet and the camera, the way i-PRO
 * asks for it: "When cables are used outdoors, there is a chance that they may be affected by lightning. In such a case,
 * install a lightning arrestor close to the camera, and make the length of the network cable between the camera and
 * lightning arrestor as short as possible" (i-PRO WV-S25 outdoor dome Installation Guide, PGQX2433YAC6, "Protection
 * from lightning"), and "A surge protector and a wiring box need to be installed close to the camera body" (i-PRO
 * knowledge base, "Countermeasure for lightning surge"). N9, the same WV-S25500-V3LN on a wall, already buys and draws
 * Ditek's DTK-MRJPOES; N62 on the corner bought none (KAL-612 set 10 job 01, round 2 gaps: one outdoor camera
 * protected, four not).
 *
 * The protector is appended as the last keyed part (so the key numbers before it stay put), sits in `box` with the
 * outlet, takes the outlet's patch cord on IN and feeds the camera from OUT, and grounds as N9's does. `note` is its
 * note's number. The home run then reads "To PoE Network Switch".
 */
export function withSurgeInBox(spec: TypicalSpec, box: string, note: number): TypicalSpec {
  const outlet = spec.parts.find((part) => part.kind === "telecomOutlet" && part.within === box);
  const toCamera = spec.cables.find((cable) => cable.from === outlet?.id && cable.plugTo === "CAM");
  if (!outlet || !toCamera) throw new Error(`${spec.code}: no outlet in ${box} patched to the camera`);
  const id = "SP";
  const surge: TypicalSpec["parts"][number] = {
    ...outlet,
    id,
    kind: "surgeProtector",
    label: `Surge Protector (See Note ${note})`,
    productId: `Surge Protector (See Note ${note})`,
    keyed: true,
    keyText: "Ditek, Surge Protector, DTK-MRJPOES",
    terminals: [{ name: "OUT", role: "data" }, { name: "IN", role: "data" }, { name: "GND", role: "ground" }],
  };
  // The run now lands on the switch: the protector is at the camera, not in the IT room (P3's own home words).
  const cables = spec.cables.flatMap((cable) =>
    cable !== toCamera
      ? [cable.home && /^To Ditek Surge Protector/.test(cable.home) ? { ...cable, home: "To PoE Network Switch" } : cable]
      : [
          { ...cable, plugTo: id },
          { id: "GSP", code: "GND", tickText: `Ground Wire (Min. 14AWG) See note ${note}`, from: id, home: "To Ground (Max Resistance 25 Ohms)", conductors: [{ color: "Green", to: [{ part: id, terminal: "GND" }] }] },
          { id: "CSP", code: "PC", tickText: cable.tickText ?? "CAT6 Patch Cord", from: id, plugTo: "CAM", conductors: [] },
        ],
  ) as TypicalSpec["cables"];
  const notes = spec.notes ? { ...spec.notes, paragraphs: [...spec.notes.paragraphs, `${note}. Install the surge protector in the junction box, as close to the camera as you can, and ground it.`] } : spec.notes;
  return { ...spec, parts: [...spec.parts, surge], cables, notes };
}

/**
 * Rock Center P3's wiring column (scene rc-p3) with that surge protector drawn in the junction box, under the outlet:
 * plug, box with its two jacks and its label, plug, then the patch cord to the camera, as N9's column draws its Ditek.
 * The camera and its patch cord tick move 0.25 in down to make room; the dashed junction box reaches past the
 * protector's lower plug. Item numbers are scene rc-p3's: 8 to 19 the camera and its plug, 31 and 32 the box and its
 * word, 33 and 34 the outlet and its jack, 35 to 43 the outlet's plug, 44 the patch cord, 45 to 47 its tick and words,
 * 48 the outlet's label, 86 and 87 bubble 4 on the elevation. The key row is the caller's (it knows its number).
 */
export function p3SurgeColumn(note: number, keyNo: string): Required<Pick<TypicalSpec, "sceneCopy" | "scenePaths">> & { moves: NonNullable<TypicalSpec["sceneMove"]> } {
  const down = 1.9375; // the outlet's box (top 5.4444) to the protector's (top 7.3819)
  return {
    moves: [
      { items: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 45, 46, 47], by: [0, 0.25] },
      { items: [32], by: [0, 1.565] },
    ],
    scenePaths: {
      31: "M0.875 4.6944L4 4.6944L4 8.7594L0.875 8.7594Z",
      // The outlet's patch cord to the protector, then the protector's to the camera's plug (moved down 0.25 in).
      44: "M2.375 7.0694L2.375 6.7569M2.375 9.1319L2.375 8.6944",
    },
    sceneCopy: [
      // The plug into the protector's IN: the camera's plug, 1.8125 in up.
      { items: [11, 12, 13, 14, 15, 16, 17, 18, 19], by: [0, -1.8125] },
      // The protector: the outlet's box, a jack at its top and one at its foot, and the outlet's plug under it.
      { items: [33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43], by: [0, down] },
      { items: [34], by: [0, down - 0.625] },
      { items: [48], by: [0, down], text: { 48: `Surge Protector (See Note ${note})` }, bind: { 48: "label:SP" } },
      // The short patch cord's tick between the outlet and the protector (its words stay the patch cord's own).
      { items: [45, 46, 47], by: [0, -1.6877] },
      // The protector's bubble under the junction box's on the elevation, clear of the soffit.
      { items: [86, 87], by: [0, 0.13], text: { 87: keyNo } },
    ],
  };
}
