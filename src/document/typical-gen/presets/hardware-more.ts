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
      { name: "NO", lead: "Red", role: "relayNO" },
      { name: "C", lead: "Black", role: "relayC" },
      { name: "NC", lead: "White", role: "relayNC" },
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
      { name: "Open", text: "Open Input", role: "signal" },
      { name: "Open Com", text: "Common", role: "signal" },
    ],
  };
}

/**
 * Turnstile pedestal control I/O, every terminal word as 550 Madison SEC-T04
 * (page 76) prints it: the Gunnebo access card's Ground, Enter, Exit,
 * Invalid, FACP, Enter Disable, Exit Disable and General Alarm (a valid read
 * closes Enter or Exit to Ground for one passage; the fire alarm interface
 * opens FACP; General Alarm reports to the access control I/O module), and
 * the DTC card's 24VDC and Common.
 */
export function turnstileController(id = "TS"): PartSpec {
  return {
    id,
    kind: "turnstile",
    label: "Turnstile Controller",
    keyText: "Turnstile Pedestal Controller",
    productId: "Gunnebo access card and DTC card (by others)",
    byOthers: true,
    size: { w: 10, h: 8, d: 3 },
    mount: { heightIn: 24, ref: "floor" },
    slot: "wallHinge",
    face: "exit",
    showAllTerminals: true,
    terminals: [
      { name: "Ground", role: "signal" },
      { name: "Enter", role: "signal" },
      { name: "Exit", role: "signal" },
      { name: "Invalid", role: "signal" },
      { name: "FACP", role: "signal" },
      { name: "Enter Disable", role: "signal" },
      { name: "Exit Disable", role: "signal" },
      { name: "General Alarm", role: "signal" },
      // The DTC card's 24 VDC output and its common (Madison SEC-T04 lands nothing on them).
      { name: "24VDC", role: "source+" },
      { name: "Common", role: "source-" },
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
    // SC and I1/I2: dry-contact inputs from the panel; O1/O2: switched 24 VDC to the devices; GND their return.
    terminals: [{ name: "SC", role: "signal" }, { name: "I1", role: "signal" }, { name: "O1", role: "source+" }, { name: "I2", role: "signal" }, { name: "O2", role: "source+" }, { name: "GND", role: "source-" }],
  };
}
