import type { PartSpec } from "../types.ts";

/**
 * Hardware an opening other than a swing door needs: overhead door contacts,
 * door operators, turnstile control I/O, local power supplies. Sources in
 * docs/reference/typicals/component-primer.md.
 */

/**
 * Overhead door contact on armored cable, in the floor at the jamb (GRI 4532
 * class), form C leads as Galaxy SEC-L05 D1/D2 draw them: Red NO, Black C,
 * White NC ("When the door is open").
 */
export function overheadContact(id = "DC"): PartSpec {
  return {
    id,
    kind: "doorContact",
    label: "Overhead Door Contact",
    keyText: "Overhead Door Contact (floor mount, armored cable)",
    productId: "Overhead door contact, armored cable (e.g. GRI 4532)",
    size: { w: 3.5, h: 1, d: 1.5 },
    mount: { heightIn: 0.5, ref: "floor" },
    slot: "floor",
    face: "exit",
    boxNote: "When the door is open",
    terminals: [
      { name: "NO", lead: "Red" },
      { name: "C", lead: "Black" },
      { name: "NC", lead: "White" },
    ],
    internals: [
      { kind: "contactNO", terminals: ["NO", "C"] },
      { kind: "contactNC", terminals: ["NC", "C"] },
    ],
  };
}

/**
 * Door operator (by others), seen from the security side as one dry-contact
 * input: Galaxy SEC-L05 D2 "Roll-Up Door Operator: Open Input", SEC-L08 G5
 * "Automatic Door Operator". The operator's own wiring is by its installer.
 */
export function doorOperator(id = "OP", kind: "sliding" | "rollUp" | "swing" = "sliding"): PartSpec {
  const label = kind === "rollUp" ? "Roll-Up Door Operator" : kind === "sliding" ? "Sliding Door Operator" : "Automatic Door Operator";
  return {
    id,
    kind: "doorOperator",
    label,
    productId: `${label} (by others)`,
    byOthers: true,
    size: { w: 40, h: 6, d: 6 },
    // In the operator header over the opening (a roll-up operator rides the head the same way here).
    mount: { heightIn: 6, ref: "frameTop" },
    slot: "operatorHead",
    face: "exit",
    terminals: [
      { name: "Open", text: "Open Input" },
      { name: "Open Com", text: "Common" },
    ],
  };
}

/**
 * Turnstile pedestal control I/O. Inputs and power as 550 Madison SEC-T04
 * prints the Gunnebo access card and DTC card: Enter, Exit and Ground (a
 * valid read closes Enter or Exit to Ground for one passage), FACP (fire alarm
 * free-wheel), General Alarm, 24VDC and Common. Passage outputs (one dry
 * contact per direction after a person passes) are the generic form every
 * maker offers (dormakaba Alvarado, Boon Edam, 2M "Pass out"); the job's
 * turnstile sheet gives their printed words.
 */
export function turnstileController(id = "TS"): PartSpec {
  return {
    id,
    kind: "turnstile",
    label: "Turnstile Controller",
    keyText: "Turnstile Pedestal Controller (by others)",
    productId: "Turnstile pedestal controller (by others)",
    byOthers: true,
    size: { w: 10, h: 8, d: 3 },
    mount: { heightIn: 24, ref: "floor" },
    slot: "wallHinge",
    face: "exit",
    terminals: [
      { name: "Enter" },
      { name: "Exit" },
      { name: "Ground" },
      { name: "Entry Pass NO", text: "Entry Passage NO" },
      { name: "Entry Pass C", text: "Entry Passage C" },
      { name: "Exit Pass NO", text: "Exit Passage NO" },
      { name: "Exit Pass C", text: "Exit Passage C" },
      { name: "FACP" },
      { name: "General Alarm" },
      { name: "24VDC" },
      { name: "Common" },
    ],
  };
}

/**
 * Local power supply for electric latch retraction: Von Duprin PS914 with a
 * 900-2RS board (booklet page 4): SC and I1/I2 take the access panel's dry
 * contacts, O1/O2 and GND feed the devices, 24 VDC. In the local enclosure
 * over the ceiling, as 550 Madison SEC-L07 shows its "Local Power Supply".
 */
export function powerSupplyPs914(id = "PS"): PartSpec {
  return {
    id,
    kind: "powerSupply",
    label: "Power Supply",
    keyText: "Exit Device Power Supply, PS914 with 900-2RS",
    productId: "Von Duprin PS914-900-2RS (by others)",
    byOthers: true,
    size: { w: 12, h: 12, d: 4 },
    mount: { heightIn: -18, ref: "ceiling" },
    slot: "aboveCeiling",
    face: "exit",
    terminals: [{ name: "SC" }, { name: "I1" }, { name: "O1" }, { name: "I2" }, { name: "O2" }, { name: "GND" }],
  };
}
