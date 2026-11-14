import { deviceHome, type HomeHost } from "../closet-homes.ts";
import type { Backbone, ClosetPlan } from "../closets.ts";
import { deviceField, findBlock, findCategory, type Device } from "../device.ts";
import { isOffJob } from "../device-status.ts";
import { deviceTypical } from "../view-cone-resolve.ts";

/**
 * Wireless links between closets (Paramus camera poles, gap 5): a point-to-point radio homed to one
 * closet talks to its mate homed to another, so the riser draws the pair as a dashed backbone, "Wireless
 * Link: PTP-1-01 to PTP-1-02", where it drew the school's IDF and the pole as two islands. Schneider and
 * the makers' own diagrams draw a radio hop as a dashed run between the two ends.
 *
 * A radio's mate is the nearest other radio on its own plan Sheet homed to a different closet. A radio
 * with no such mate draws nothing.
 */

/** A wireless bridge by its words: the same test the System Diagram uses (system-page/diagram-model.ts RADIO). */
const RADIO = /\bptp\b|point[- ]to[- ]point|wireless bridge|nanostation|\bns-5ac\b|airfiber/i;

export const WIRELESS_ID = "wireless:";

export function isWirelessBackbone(backbone: Pick<Backbone, "id">): boolean {
  return backbone.id.startsWith(WIRELESS_ID);
}

function isRadio(host: HomeHost, device: Device): boolean {
  const block = findBlock(host.stencil, device.blockId);
  const category = block?.categoryId ? findCategory(host.stencil, block.categoryId) : undefined;
  const typical = deviceTypical(host as Parameters<typeof deviceTypical>[0], device);
  const words = `${block?.name ?? ""} ${category?.name ?? ""} ${deviceField(device, "model")} ${typical?.title ?? ""} ${typical?.subtitle ?? ""}`;
  return RADIO.test(words);
}

export function wirelessLinks(host: HomeHost, plan: ClosetPlan): Backbone[] {
  if (plan.closets.length < 2) return [];
  const radios = (host.devices as readonly Device[]).flatMap((device) => {
    if (device.placement.kind !== "placed" || isOffJob(device) || !isRadio(host, device)) return [];
    const home = deviceHome(host, device);
    return home ? [{ device, closetId: home.closet.id, sheetId: device.placement.sheetId, x: device.placement.xIn, y: device.placement.yIn }] : [];
  });
  const links = new Map<string, { a: string; b: string; tags: [string, string][] }>();
  for (const radio of radios) {
    const mate = radios
      .filter((other) => other.sheetId === radio.sheetId && other.closetId !== radio.closetId)
      .sort((p, q) => Math.hypot(p.x - radio.x, p.y - radio.y) - Math.hypot(q.x - radio.x, q.y - radio.y))[0];
    if (!mate) continue;
    // One link per pair of closets, from the closet listed first (the main closet's side reads as the sender).
    const [from, to] = plan.closets.findIndex((c) => c.id === radio.closetId) <= plan.closets.findIndex((c) => c.id === mate.closetId) ? [radio, mate] : [mate, radio];
    const key = `${from.closetId}|${to.closetId}`;
    const link = links.get(key) ?? { a: from.closetId, b: to.closetId, tags: [] };
    if (!link.tags.some(([x, y]) => x === from.device.name && y === to.device.name)) link.tags.push([from.device.name, to.device.name]);
    links.set(key, link);
  }
  return [...links.entries()].map(([key, link]) => ({
    id: `${WIRELESS_ID}${key}`,
    fromClosetId: link.a,
    toClosetId: link.b,
    cables: [],
    wireless: { pairs: link.tags.sort((p, q) => p[0].localeCompare(q[0], undefined, { numeric: true })) },
  }));
}

/** "PTP-1-01 to PTP-1-02", or two pairs split by a semicolon. */
export function wirelessWords(backbone: Backbone): string {
  return (backbone.wireless?.pairs ?? []).map(([a, b]) => `${a} to ${b}`).join("; ");
}
