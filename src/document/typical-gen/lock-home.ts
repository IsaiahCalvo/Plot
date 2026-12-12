import type { CableSpec, TypicalSpec } from "./types.ts";

/**
 * Where a lock's home run goes (Isaiah, 2026-10-01). It depends on the
 * system: Verkada puts the access board and the lock power in one unit, so
 * the lock goes back to the access control panel. AMAG, Lenel and Genetec on
 * Mercury or AMAG boards keep the access board and the power supply separate
 * (EDC uses Altronix), so the lock goes to the lock power supply. The words
 * are printed over the cable's label box.
 */
export const LOCK_HOMES = ["To Access Control Panel", "To Lock Power Supply"] as const;
export type LockHome = (typeof LOCK_HOMES)[number];

const LOCK_KINDS = new Set(["lock", "strike", "maglock"]);

/** A cable that powers a lock: a home run whose conductors land on a lock, strike or maglock's power terminals. */
export function isLockCable(spec: TypicalSpec, cable: CableSpec): boolean {
  if (!cable.home) return false;
  return cable.conductors.some((k) =>
    k.to.some((t) => {
      const part = spec.parts.find((p) => p.id === t.part);
      return !!part && LOCK_KINDS.has(part.kind) && /(^|\s)[+-]$/.test(t.terminal);
    }),
  );
}

export function isLockHome(home: string): home is LockHome {
  return (LOCK_HOMES as readonly string[]).includes(home);
}
