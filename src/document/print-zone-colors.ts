import type { Device } from "./device.ts";
import { pagingPlanOf, paleOf, zoneColorAt } from "./paging-plan.ts";
import { pagingZones } from "./systems/paging-zones.ts";

/**
 * The pale zone color each paging speaker prints on when the job shows zone colors (`plot paging colors on`), by
 * Device id, as EDC's zone diagrams color each speaker by its zone (Hawthorne, blind test set 3 job 04, diagram
 * pp.1 to 5). Empty when the colors are off. Zones take their colors in the Zone Schedule's order.
 */
export function zoneDiscColors(document: { readonly devices: readonly Device[]; readonly overrides?: Readonly<Record<string, { readonly value: unknown }>> }): Map<string, string> {
  const out = new Map<string, string>();
  if (!pagingPlanOf(document).zoneColors) return out;
  let zones: ReturnType<typeof pagingZones>;
  try {
    zones = pagingZones(document as never);
  } catch {
    return out;
  }
  zones.forEach((zone, at) => {
    const pale = `#${paleOf(zoneColorAt(at).rgb).map((c) => Math.round(c * 255).toString(16).padStart(2, "0")).join("")}`;
    for (const speaker of zone.speakers) out.set(speaker.device.id, pale);
  });
  return out;
}

/** How far the disc reaches past the symbol: its radius is this times the symbol's larger side. */
export const ZONE_DISC_REACH = 0.75;
