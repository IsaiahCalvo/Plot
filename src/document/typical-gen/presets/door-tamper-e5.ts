import type { TypicalSpec } from "../types.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { TS20 } from "./alarm-field-parts.ts";

/**
 * Type E5: a tamper switch on an enclosure or rack door, home run to one input of the access control panel, as a door
 * monitor point lands (E1), but drawn on the cabinet and priced as a monitor point, not a door (KAL-612 fixes 128).
 * Blind test set 8 job 04: the engineer asks for an "intrusion detection tamper switch" on the security panel, both
 * network racks and the fiber patch panel, "2#18 shielded" to a Lenel controller (SC1-100 note 1, SC1-101 note 14,
 * SC1-103 note 4). The blind run built it on a copy of E1, which printed "Door Type", priced each one as a door and drew
 * the riser's "To Doors" (gaps.md rank 8). The GRI TS-20 is closed while its plunger is held in by the shut door (data
 * sheet: "Closed loop, N/O"), so opening the door opens the input.
 */
export const DOOR_TAMPER_E5: TypicalSpec = landed({
  code: "E5",
  title: "Tamper Switch Type E5 Detail",
  font: "arial",
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Device Number"],
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Enclosure or Rack Door - Elevation", widthIn: 36, parts: ["TS"] }], cableCallout: ["22/2 Cable (L3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["TS"],
  parts: [TS20],
  cables: [{ id: "L3", code: "L3", label: "TS-xx-yy", home: "To Access Control Panel (Input)", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] }],
  avLines: [{ cable: "L3", drops: [{ part: "TS", lands: ["1", "2"] }] }],
  operation: { heading: "Tamper Switch", paragraphs: ["The switch is closed while the enclosure or rack door is shut. Opening the door opens the panel input, and the access control system reports a tamper alarm."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the switch inside the enclosure or rack, on the frame beside the door's latch edge, so the shut door holds its plunger in. Set the plunger 1/4 to 1/2 in (GRI data sheet). Use the box tamper bracket on a cabinet with no flat frame.",
    "2. 22/2 (L3): Red and Black to one supervised input on the panel, with the end-of-line resistors the panel names at the switch.",
    "3. Give each enclosure or rack its own input, so the system names the one that was opened. Program it as a 24-hour tamper input.",
  ] },
});
