import type { Typical } from "../typicals.ts";

/**
 * Man trap pairs (bughunt 19). A man-trap door Typical (A10) carries an
 * interlock contact whose cable ("IL") lands in the paired door's lock
 * trigger loop, so each such door needs exactly one partner on the same
 * panel. Plot pairs them in door order within each panel (or floor, with no
 * panel): the first with the second, the third with the fourth. The Access
 * Control Point Schedule's Notes name the partner; an odd one out says so.
 */

/** True when the Typical's wiring has a man-trap interlock run. */
export function isManTrapTypical(typical: Typical | null | undefined): boolean {
  return Boolean(typical?.wiring?.cables.some((cable) => cable.id === "IL"));
}

export type ManTrapDoor = { readonly key: string; readonly group: string; readonly door: string };

/** Each man-trap door's partner's key, or null when it has none. */
export function manTrapPartners(doors: readonly ManTrapDoor[]): Map<string, string | null> {
  const groups = new Map<string, ManTrapDoor[]>();
  for (const door of doors) groups.set(door.group, [...(groups.get(door.group) ?? []), door]);
  const out = new Map<string, string | null>();
  for (const list of groups.values()) {
    const sorted = [...list].sort((a, b) => a.door.localeCompare(b.door, undefined, { numeric: true }));
    for (let i = 0; i < sorted.length; i += 2) {
      const a = sorted[i]!;
      const b = sorted[i + 1];
      out.set(a.key, b?.key ?? null);
      if (b) out.set(b.key, a.key);
    }
  }
  return out;
}

/** The Notes words for a man-trap door: its partner, or what is missing. */
export function manTrapNote(partner: string | null): string {
  return partner
    ? `Man trap with door ${partner}: one opens only while the other is shut.`
    : "Man trap with no paired door. Give one other door on this panel Type A10.";
}

/** The typed Notes, then the man trap words. */
export function withManTrapNote(typed: string, partner: string | null | undefined): string {
  if (partner === undefined) return typed;
  // A cell typed back from the grid or Excel already holds the words: keep it as typed, never twice.
  if (/\bman trap\b/i.test(typed)) return typed;
  const words = manTrapNote(partner);
  return typed.trim() ? `${typed.trim()} ${words}` : words;
}

/** "IL(L3)-Door 1 COM (paired door)" becomes "IL(L3)-Door 2 COM, door 100B": the run lands on the partner's port. */
export function pairedBoardText(text: string, partnerPort: string, partnerDoor: string): string {
  return text.replace(/(IL\(L3\)-)[^/]*?COM \(paired door\)/, `$1${partnerPort ? `${partnerPort} ` : ""}COM, door ${partnerDoor}`);
}
