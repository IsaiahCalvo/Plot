import type { Sheet } from "./sheet.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import type { Typical } from "./typicals.ts";

type FreeAirHost = { readonly sections: readonly { readonly sheets: readonly Sheet[] }[] };

/**
 * A plan note that says the job runs its cable free air, with no conduit: "Route cable free-air above tile ceilings and
 * through walls; no conduit" (EDC's Norwood modular building, install note 6, and its scope's Pathway Options: "with no
 * conduit"). A note that asks for conduit somewhere ("in conduit where exposed") does not count.
 */
const FREE_AIR = /\bno conduit\b|\bfree[- ]air\b|\bwithout conduit\b/i;
const SOME_CONDUIT = /\b(in|use|run in|install) (\d\/\d"? ?)?conduit\b/i;

export function jobRunsFreeAir(host: FreeAirHost): boolean {
  return host.sections.some((section) => section.sheets.some((sheet) => (sheet.notes?.notes ?? []).some((note) => FREE_AIR.test(note.text) && !SOME_CONDUIT.test(note.text))));
}

/** The words a door detail prints where its Typical drew a conduit callout, on a free-air job. */
export const FREE_AIR_CALLOUT = "Cable, Free Air (No Conduit)";

/**
 * A door Typical's detail on a job whose plan notes say free air: its conduit callout says so, in place of the
 * Typical's "3/4" Conduit" (blind test set 4 job 02 gap 5: L01 and L02 drew conduit beside a plan note that says none).
 */
export function withFreeAirCable(host: FreeAirHost, typical: Typical): Typical {
  const wiring = typicalWiring(typical);
  const ctx = wiring?.context as { kind?: string; conduit?: string; conduitByFace?: { entry?: string; exit?: string } } | undefined;
  if (typical.kind !== "door" || !wiring || !ctx || ctx.kind !== "door" || (!ctx.conduit && !ctx.conduitByFace)) return typical;
  if (!jobRunsFreeAir(host)) return typical;
  const byFace = ctx.conduitByFace ? { conduitByFace: Object.fromEntries(Object.entries(ctx.conduitByFace).map(([face, words]) => [face, words ? FREE_AIR_CALLOUT : words])) } : {};
  return { ...typical, wiring: { ...wiring, context: { ...ctx, ...(ctx.conduit ? { conduit: FREE_AIR_CALLOUT } : {}), ...byFace } as typeof wiring.context } };
}
