import type { CableSpec, DoorContext, TypicalSpec } from "../types.ts";
import { CARD_READER, DOOR_A1, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX, DOOR_MAGLOCK } from "./door-separate.ts";
import { maglock } from "./hardware-locks.ts";
import { rexPushButton } from "./hardware-devices.ts";
import { controllerTerminations, sensorPowerNote, SHIELD_NOTE, VERKADA_DOOR_CONTACT, VERKADA_READER, verkadaDs160, VK_FIRE_RELEASE, VK_L1, VK_L3, vkLock, vkRex } from "./door-verkada-parts.ts";

/**
 * B5: a Verkada maglock door, wired the safe way, as B4 is. The maglock is
 * fail safe, powered wet from the controller's door relay (LOCK (+) to NC,
 * LOCK (-) to COM: AC12 install guide page 19). In the junction box the lock's
 * + runs through the motion sensor's relay 2 (NC) and the push button's NC
 * pole, so either one drops the lock with no help from the controller:
 * Verkada's "wire the REX directly to the maglock" (AC12 guide page 23,
 * AC42 page 17). Relay 1 and the button's NO pole both tell REX1 (the DPDT rule).
 */

const lands = (part: string, ...terms: string[]) => terms.map((terminal) => ({ part, terminal }));
const b4 = (id: string) => DOOR_MAGLOCK.cables.find((c) => c.id === id)!;

const B5_CABLES: CableSpec[] = [
  VK_L1,
  vkRex(
    [
      { color: "Black", to: lands("REX", "Power -") },
      { color: "Red", to: lands("REX", "Power +") },
      { color: "Green", to: lands("REX", "Relay 1 C") },
      { color: "White", to: lands("REX", "Relay 1 NO") },
    ],
    // B4's way: Red/Black (sensor power) run through the box unspliced, left of the Green/White REX pair the button joins.
    { columnOver: lands("REX", "Relay 1 C", "Relay 1 NO"), topTickSide: "right", boxConductors: ["Black", "Red", "Green", "White"], boxCenter: ["Green", "White"] },
  ),
  b4("E1"),
  b4("D1"),
  // A fire alarm drops the maglock at the controller (FAI on the AC42 and AC62, a relay by others on the AC12).
  vkLock("ML", "Lock +", "Lock -", true, { fireRelease: VK_FIRE_RELEASE }),
  VK_L3,
];

export const DOOR_VERKADA_MAGLOCK: TypicalSpec = {
  code: "B5",
  title: "Door Type B5 Layout and Wiring",
  context: DOOR_CTX,
  parts: [
    // The maglock sits on the head at the latch corner, so the contact moves toward the hinge.
    { ...VERKADA_DOOR_CONTACT, elevation: { fromCenterIn: -16 } },
    VERKADA_READER,
    // One name for the lock in the key and the wiring box.
    { ...maglock({ id: "ML" }), keyText: "Magnetic Lock, fail-safe", elevation: { fromCenterIn: 9 } },
    {
      ...verkadaDs160("REX"),
      // As B4: relay 2 breaks maglock power with a 4 s hold that restarts while someone is in view.
      dipSwitch: [1, 2, 3, 5, 6, 7],
      dipNote: "DIP 1, 2, 3, 5, 6, 7 ON: LED on, timer restarts, fail safe, 4 sec, high sensitivity",
      // Over the door a little to the hinge side, between the contact and the maglock's bubble.
      elevation: { fromCenterIn: -4 },
    },
    // Manual release 40 to 48 in above the floor (IBC 1010.2.14); 42 in as SE-011 B4, dimensioned on the exit side.
    { ...rexPushButton("PB"), dimension: true },
    junctionBox(),
  ],
  cables: B5_CABLES,
  // The maglock and the contact share the frame head side by side (9 in to the latch side, 16 in to the hinge side), so they only need
  // to clear each other's height by half an inch.
  clearanceIn: 0.5,
  // B4's splices: L4 Red stops at relay 2 NC, relay 2 C goes on to the button's NC pole, and its far end resumes L4 Red to
  // the lock. The button's NO pole joins the REX pair (Green/White), never the sensor's power (Red/Black).
  // Unlike B4, the button's pole joins the REX pair like color to like color (L2 White to D1 White, Green to Green), so the two jumpers do not cross.
  boxSplices: [
    ...DOOR_MAGLOCK.boxSplices!.filter((s) => !s.ends.some((e) => e.cable === "L2")),
    { y: 131.13, ends: [{ cable: "L2", color: "Green" }, { cable: "D1", color: "Green", dot: false }] },
    { y: 135.2, ends: [{ cable: "L2", color: "White" }, { cable: "D1", color: "White", dot: false }] },
  ],

  deviceOrder: ["CR", "REX", "PB", "ML", "DC"],
  // The key list sits clear of the push button's 42" dimension on the exit side.
  layout: { columnGap: 10, keysAt: [214, 71.37], keysWidth: 140 },
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the Verkada reader opens the controller's door relay and releases the magnetic lock.",
      "Egress: Request-to-exit motion sensor and/or request-to-exit push button break power to the magnetic lock directly, provide request-to-exit signal to the controller's REX1 input and allow egress.",
      "Fire Alarm Condition: The fire alarm cuts the magnetic lock's power, so the door is free both ways. " + VK_FIRE_RELEASE,
      controllerTerminations(B5_CABLES),
      sensorPowerNote("With no power, the sensor reads as motion all the time, so the magnetic lock stays released."),
      SHIELD_NOTE,
    ],
  },
};

/** A cable with no Verkada controller landings: the panel's own reader port and inputs (Mercury, AMAG, i-PRO). */
const panelRun = (cable: CableSpec): CableSpec => {
  const { homeTerminals: _t, homeRatings: _r, fireRelease: _f, ...rest } = cable;
  return rest;
};

/** The fire alarm on a lock supply with a fire alarm input (Altronix AL600ULACM: FACP terminals drop the fail-safe outputs). */
const SUPPLY_FIRE_RELEASE = "Wire the fire alarm control panel's relay (by others) to the lock power supply's fire alarm input (Altronix AL600ULACM: FACP), which drops every fail-safe output.";

/**
 * The motion sensor's power on a dry-relay panel, in words that name no maker's controller: B6 printed the Verkada
 * AC12, AC42 and AC62 landings on Mercury and AMAG doors (blind test set 6, job 03 gap 6: library notes must name only
 * what the job uses). The DS160 takes 12 VDC (Bosch DS160 installation guide).
 */
const PANEL_SENSOR_POWER = "Motion Sensor Power: Land L2 Red and Black on a 12 VDC auxiliary output in the closet, the panel's or the lock power supply's. With no power, the sensor reads as motion all the time, so the magnetic lock stays released.";

/**
 * B6: B5's maglock door for a dry-relay panel (Mercury, AMAG, i-PRO): the maglock runs to a lock power supply output,
 * not to the controller (Linden PAL, hub job 97: B5 copied onto an MP1502 landed on no lock output). The reader is
 * A1's OSDP reader on the panel's reader port; the motion sensor's relay 2 and the push button still break the lock's
 * power in the junction box, so either drops it with no help from the panel.
 */
export const DOOR_MAGLOCK_SUPPLY: TypicalSpec = {
  ...DOOR_VERKADA_MAGLOCK,
  code: "B6",
  title: "Door Type B6 Layout and Wiring",
  parts: DOOR_VERKADA_MAGLOCK.parts.map((part) => (part.kind === "cardReader" ? CARD_READER : part)),
  cables: B5_CABLES.map((cable) =>
    cable.id === "L1"
      ? DOOR_A1.cables[0]!
      : cable.id === "L4"
        ? { ...panelRun(cable), home: "To Lock Power Supply", homeRoles: SUPPLY_PAIR, fireRelease: SUPPLY_FIRE_RELEASE }
        : cable.home
          ? panelRun(cable)
          : cable,
  ),
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the reader switches the lock power supply's output and releases the magnetic lock.",
      "Egress: Request-to-exit motion sensor and/or request-to-exit push button break power to the magnetic lock directly, provide request-to-exit signal to the panel's REX input and allow egress.",
      "Fire Alarm Condition: The fire alarm cuts the magnetic lock's power, so the door is free both ways. " + SUPPLY_FIRE_RELEASE,
      "L4: Red to the lock supply output's fail-safe (NC) side, Black to its COM. The panel's lock relay triggers that output.",
      PANEL_SENSOR_POWER,
    ],
  },
};

/**
 * B7: B6 on a pair of doors, a maglock on each leaf, both on the one lock supply output (Linden PAL, hub job 97: the
 * foyer pair's two MG600DTs, one reader, both leaves release together). The second maglock's leads are spliced to L4 in
 * the junction box, + to + and − to −, so the motion sensor and the push button break power to both at once.
 */
export const DOOR_MAGLOCK_SUPPLY_PAIR: TypicalSpec = {
  ...DOOR_MAGLOCK_SUPPLY,
  code: "B7",
  title: "Door Type B7 Layout and Wiring",
  context: { ...(DOOR_CTX as DoorContext), opening: "pair", widthIn: 72 },
  parts: DOOR_MAGLOCK_SUPPLY.parts.flatMap((part) =>
    part.kind === "maglock"
      ? [
          { ...part, leaf: "active" as const, nameLines: ["Magnetic Lock", "Active Leaf"], elevation: { fromCenterIn: 9 } },
          { ...part, id: "ML2", leaf: "inactive" as const, keyAs: "ML", nameLines: ["Magnetic Lock", "Inactive Leaf"], elevation: { fromCenterIn: -9 } },
        ]
      : [part],
  ),
  // The inactive leaf's lock takes its leads from the active leaf's, + to + and − to −, beside the locks.
  jumpers: [
    { a: { part: "ML", terminal: "Lock +" }, b: { part: "ML2", terminal: "Lock +" } },
    { a: { part: "ML", terminal: "Lock -" }, b: { part: "ML2", terminal: "Lock -" } },
  ],
  // The pair is wider than B5's door: the key list sits further right.
  layout: { columnGap: 10, keysAt: [250, 71.37], keysWidth: 140 },
  deviceOrder: ["CR", "REX", "PB", "ML", "ML2", "DC"],
  notes: {
    ...DOOR_MAGLOCK_SUPPLY.notes!,
    paragraphs: [
      ...DOOR_MAGLOCK_SUPPLY.notes!.paragraphs,
      "Magnetic Locks: One on the frame head over each leaf, both on L4, spliced in the junction box + to + and − to −. Size the lock supply output for both (two MG600DTs draw twice one).",
    ],
  },
};
