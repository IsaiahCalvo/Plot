import { deviceHome, type HomeHost } from "../closet-homes.ts";
import type { Backbone, ClosetPlan } from "../closets.ts";
import { cableTypeByCode, type CableType } from "../cable-types.ts";
import { deviceField, findBlock, type Device } from "../device.ts";
import { isOffJob } from "../device-status.ts";

/**
 * A panel's subpanels in another closet (Mountain Lakes HS gap 2: one LP1502 in the MDF, its MR52s in a
 * second Trove in an IDF): the controller's RS-485 runs between the two closets, so the riser draws it as a
 * run of its own, "(1) G1, RS-485: ACP-1-01 to ACP-1-02". Plot finds it from the subpanel ACP's Panel field,
 * which names its controller; it is never stored, so it cannot be edited as a backbone.
 */

export const RS485_ID = "rs485:";

export function isRs485Backbone(backbone: Pick<Backbone, "id">): boolean {
  return backbone.id.startsWith(RS485_ID);
}

const isAcp = (host: HomeHost, device: Device): boolean => findBlock(host.stencil, device.blockId)?.figure === "acp";

export function rs485Links(host: HomeHost & { readonly cableTypes: readonly CableType[] }, plan: ClosetPlan): Backbone[] {
  if (plan.closets.length < 2) return [];
  const devices = host.devices as readonly Device[];
  const panels = devices.filter((device) => !isOffJob(device) && isAcp(host, device));
  const g1 = cableTypeByCode(host.cableTypes, "G1");
  const links = new Map<string, { a: string; b: string; pairs: [string, string][] }>();
  for (const sub of panels) {
    const named = deviceField(sub, "panel").trim().toLowerCase();
    const head = named ? panels.find((one) => one.id !== sub.id && one.name.toLowerCase() === named) : undefined;
    // One step only, as the panel build reads it: a controller that is itself a subpanel enclosure runs nothing.
    if (!head || panels.some((one) => one.id !== head.id && one.name.toLowerCase() === deviceField(head, "panel").trim().toLowerCase())) continue;
    const from = deviceHome(host, head)?.closet.id;
    const to = deviceHome(host, sub)?.closet.id;
    if (!from || !to || from === to) continue;
    const key = `${from}|${to}`;
    const link = links.get(key) ?? { a: from, b: to, pairs: [] };
    link.pairs.push([head.name, sub.name]);
    links.set(key, link);
  }
  return [...links.entries()].map(([key, link]) => ({
    id: `${RS485_ID}${key}`,
    fromClosetId: link.a,
    toClosetId: link.b,
    cables: g1 ? [{ cableTypeId: g1.id, count: link.pairs.length }] : [],
    rs485: { pairs: link.pairs.sort((p, q) => p[1].localeCompare(q[1], undefined, { numeric: true })) },
  }));
}

/** "RS-485: ACP-1-01 to ACP-1-02", two subpanels split by a semicolon. */
export function rs485Words(backbone: Backbone): string {
  return `RS-485: ${(backbone.rs485?.pairs ?? []).map(([a, b]) => `${a} to ${b}`).join("; ")}`;
}

/** The run's count when the job has no G1 cable code: Schneider's RS-485 cable, 22/1P shielded. */
export function rs485Count(backbone: Backbone): string {
  return `(${backbone.rs485?.pairs.length ?? 1}) 22/1P`;
}
