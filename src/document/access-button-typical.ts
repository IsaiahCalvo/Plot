import type { Block } from "./model.ts";
import type { Typical } from "./typicals.ts";

/**
 * A PB Device that says it is a door release or a lockdown button takes the access button Typical (A57, A58), not
 * the wired panic button `job alarm dsc|bosch` gives the PB Block (KAL-612 fixes 135). Blind test set 9 job 02 (Baxter
 * ES, KAL-612 fixes 142): on a Bosch job the office's door release and lockdown buttons turned into panic buttons on
 * intrusion zones, where the engineer's E501 wires them to the access control panel ("Door release pushbutton",
 * "Lockdown button ... Access control system"; note 7 "connect to input on door controller"). A panic, duress or
 * hold-up button stays the Block's Typical: those are alarm zones.
 */
const RELEASE = /\b(door\s+release|release\s+(push\s*)?button|unlock\s+(push\s*)?button|buzz(er)?\s+(in|button))\b/i;
const LOCKDOWN = /\b(lock\s*-?\s*down|re-?lock\s+all)\b/i;
const ALARM = /\b(panic|duress|hold\s*-?\s*up)\b/i;

export function accessButtonTwinCode(block: Pick<Block, "id">, text: string): "A57" | "A58" | null {
  if (block.id !== "block-pb" || ALARM.test(text)) return null;
  if (LOCKDOWN.test(text)) return "A58";
  if (RELEASE.test(text)) return "A57";
  return null;
}

/** A Typical drawn from A57 or A58 (a job's copy keeps the library id, or draws the button): which button it is, or null. */
export function accessButtonKind(typical: Pick<Typical, "library" | "wiring"> | null | undefined): "release" | "lockdown" | null {
  const id = typical?.library?.id;
  const labels = new Set((typical?.wiring?.parts ?? []).map((part) => part.label));
  if (id === "lib-door-a58" || labels.has("Lockdown Button")) return "lockdown";
  if (id === "lib-door-a57" || labels.has("Door Release Button")) return "release";
  return null;
}
