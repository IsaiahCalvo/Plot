import type { CableConnector, TypicalSpec } from "./types.ts";

export type MediaChainLeg = {
  readonly id: string;
  readonly code: string;
  readonly from: string;
  readonly to: string;
  readonly startConnector?: CableConnector;
  readonly endConnector?: CableConnector;
  readonly byOthers?: boolean;
};

/** Local legs with explicit endpoints. Older typicals keep their existing schedule behavior. */
export function mediaChainLegs(wiring: TypicalSpec | undefined): MediaChainLeg[] {
  if (!wiring?.parts.some(({ kind }) => kind === "mediaConverter")) return [];
  if (!wiring.cables.some((leg) => leg.startConnector || leg.endConnector)) return [];
  const names = new Map(wiring.parts.map(({ id, label }) => [id, label]));
  return wiring.cables.flatMap((leg) => {
    if (!leg.from || !leg.plugTo || leg.home) return [];
    const from = names.get(leg.from) ?? leg.from;
    const to = names.get(leg.plugTo) ?? leg.plugTo;
    return [{ id: leg.id, code: leg.code, from, to, startConnector: leg.startConnector ?? leg.connector,
      endConnector: leg.endConnector ?? leg.connector, ...(leg.byOthers ? { byOthers: true } : {}) }];
  });
}
