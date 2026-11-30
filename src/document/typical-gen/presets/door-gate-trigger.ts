import type { CableSpec, TypicalSpec } from "../types.ts";
import { CARD_READER, DOOR_A1, SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_OVERHEAD } from "./door-galaxy-d2.ts";

/**
 * D4: a card reader that opens an existing gate or overhead door through its operator, on a dry-relay panel (Mercury,
 * Lenel, AMAG). Schneider's 550 Madison Door Type I1 (SEC-L09, p.63): "1 Long Range Card Reader", "4 Overhead Door
 * Controller (By Others)", "A valid card read triggers the existing Overhead Door Controller to open the existing vehicle
 * entrance gate and allows entry", Egress and Fire Alarm "Not Applicable"; the reader on its own cable to the panel
 * (C1) and the controller's "Open" input on D1 ("odc_D-xx-yy", "To Access Control Panel"). The door schedule (p.55) lists
 * the ramp readers LRR-C-01 and LRR-01-01 as I1 with no lock and no contact. Plot had only A38 (a gate lock by others on
 * the lock power supply) and Verkada's D1 to D3 (blind test set 6, job 04 round 4 gap 5).
 *
 * The opening and the operator are Galaxy's D2 (door-galaxy-d2.ts): the operator's Open Input on D1 (18/4, Red and Black
 * on the dry relay, White and Green spare). The reader is the OSDP reader on L1 (cable-codes.md), its maker the job's
 * pick: Madison names no long-range model, and Plot has no long-range reader's sheet, so none is drawn by model.
 */

const d2 = (id: string): CableSpec => DOOR_OVERHEAD.cables.find((cable) => cable.id === id)!;

export const DOOR_GATE_TRIGGER: TypicalSpec = {
  ...DOOR_OVERHEAD,
  code: "D4",
  title: "Door Type D4 Layout and Wiring",
  titleFont: undefined,
  titleAt: undefined,
  parts: [
    { ...CARD_READER, productId: "Long range card reader, OSDP (the job picks the model)", label: "Long Range Card Reader", keyText: "Long Range Card Reader", nameLines: ["Long Range", "Card Reader"], mount: { heightIn: 42, ref: "floor" }, elevation: { fromCenterIn: 57.1 } },
    { ...DOOR_OVERHEAD.parts.find((part) => part.id === "JB")! },
    {
      ...DOOR_OVERHEAD.parts.find((part) => part.id === "OP")!,
      keyText: "Existing Gate or Overhead Door Operator (by others)",
      nameLines: ["Existing Door", "Operator"],
      byOthers: true,
    },
  ],
  cables: [
    { ...DOOR_A1.cables[0]!, label: "CR-D-xx-yy", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR, columnShift: d2("L1").columnShift },
    { ...d2("D1"), label: "ODC-D-xx-yy" },
  ],
  deviceOrder: ["CR", "OP"],
  // A generated typical: no page to copy, so no measured layout (Galaxy's gaps are for its four devices).
  layout: { noWiringBox: true },
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: A valid card read closes the panel's door relay, which signals the existing door operator to open the gate or overhead door.",
      "Egress: The gate's own controls open it.",
      "Fire Alarm Condition: N/A.",
      "D1 (ODC-D): Red and Black to the operator's open input, on the panel's dry door relay. White and Green are spare. The relay puts no power on the operator.",
      "Set the door in the access control software with no lock and no door contact, so a read only opens the gate.",
    ],
  },
};
