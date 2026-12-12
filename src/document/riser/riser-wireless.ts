import { deviceHome, farEndRadio, typedHomeDevice, type HomeHost } from "../closet-homes.ts";
import type { Backbone, Closet, ClosetPlan } from "../closets.ts";
import type { Device } from "../device.ts";
import { isOffJob } from "../device-status.ts";
import { isRadioDevice } from "../radio-words.ts";

/**
 * Wireless links between closets (Paramus camera poles, gap 5): a point-to-point radio homed to one
 * closet talks to its mate homed to another, so the riser draws the pair as a dashed backbone, "Wireless
 * Link: PTP-1-01 to PTP-1-02", where it drew the school's IDF and the pole as two islands. Schneider and
 * the makers' own diagrams draw a radio hop as a dashed run between the two ends.
 *
 * A radio's mate is the radio it is aimed at (or that is aimed at it), else the nearest other radio on its own plan
 * Sheet homed to a different closet that is aimed at no other. A radio with no such mate draws nothing.
 */

export const WIRELESS_ID = "wireless:";

export function isWirelessBackbone(backbone: Pick<Backbone, "id">): boolean {
  return backbone.id.startsWith(WIRELESS_ID);
}

function isRadio(host: HomeHost, device: Device): boolean {
  return isRadioDevice(host, device);
}

export function wirelessLinks(host: HomeHost, plan: ClosetPlan): Backbone[] {
  if (plan.closets.length < 2) return [];
  const radios = (host.devices as readonly Device[]).flatMap((device) => {
    if (device.placement.kind !== "placed" || isOffJob(device) || !isRadio(host, device)) return [];
    const home = deviceHome(host, device);
    return home ? [{ device, closetId: home.closet.id, sheetId: device.placement.sheetId, x: device.placement.xIn, y: device.placement.yIn }] : [];
  });
  const links = new Map<string, { a: string; b: string; tags: [string, string][] }>();
  const devices = host.devices as readonly Device[];
  for (const radio of radios) {
    // A radio aimed at another (`device range --aim`), or aimed at, pairs with that one alone: the nearest radio was the
    // other building radio on the same wall, so the riser paired the two building radios (set 9 job 04 bug 2).
    const partner = devices.find((other) => other.id !== radio.device.id && (other.id === radio.device.range?.linkTo || other.range?.linkTo === radio.device.id));
    const aimed = partner ? radios.find((other) => other.device.id === partner.id && other.closetId !== radio.closetId) : undefined;
    const mate = partner
      ? aimed
      : radios
          .filter((other) => other.sheetId === radio.sheetId && other.closetId !== radio.closetId && !devices.some((one) => one.id !== other.device.id && (one.id === other.device.range?.linkTo || one.range?.linkTo === other.device.id)))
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

/** A Device the riser draws across a radio link: the closet the link lands in, the radio at its own end, and its mate. */
export type LinkHome = { readonly closet: Closet; readonly radio: Device; readonly mate: Device | null };

/**
 * Where the riser draws a Device that reaches its closet over a point-to-point link (Perth Amboy, hub job 151): the far
 * end radio itself, and a camera whose Switch names a radio (`--switch PTP-1-02`). Both hang on the closet the link
 * lands in, on a dashed branch that says which link, and no cable of theirs reaches that closet or its patch panel:
 * the camera lands on the radio, the radio on its own PoE adapter. Null for anything else.
 */
export function acrossLink(host: HomeHost, device: Device): LinkHome | null {
  const mate = farEndRadio(host, device);
  if (mate) {
    const home = deviceHome(host, mate);
    return home ? { closet: home.closet, radio: device, mate } : null;
  }
  const radio = typedHomeDevice(host, device);
  if (!radio || !isRadio(host, radio)) return null;
  const far = farEndRadio(host, radio);
  const home = deviceHome(host, far ?? radio);
  return home ? { closet: home.closet, radio, mate: far ?? linkedTo(host, radio) } : null;
}

/** The radio this one is aimed at, or that is aimed at it. */
function linkedTo(host: HomeHost, radio: Device): Device | null {
  const devices = host.devices as readonly Device[];
  return devices.find((other) => other.id !== radio.id && other.id === radio.range?.linkTo) ?? devices.find((other) => other.id !== radio.id && other.range?.linkTo === radio.id) ?? null;
}

/** "PTP-1-02 to PTP-1-01", the words a branch across a link adds after its tags. */
export function linkWords(link: LinkHome): string {
  return link.mate ? `Wireless Link ${link.radio.name} to ${link.mate.name}` : `Wireless Link ${link.radio.name}`;
}
