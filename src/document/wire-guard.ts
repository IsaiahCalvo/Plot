import { deviceField, type Device } from "./device.ts";
import type { SystemHost } from "./systems/host.ts";
import { typicalOfDevice } from "./systems/host.ts";
import { intrusionRole } from "./systems/intrusion-points.ts";

/** A wire guard or weather part the BOM buys for one Device. */
export type GuardPart = { readonly maker: string; readonly part: string; readonly description: string };

type Host = Pick<SystemHost, "stencil" | "typicals">;

/**
 * The wire guard cage over an Axis network speaker (KAL-612 fixes 182). Worcester's bid (blind test set 11 job 02, parts
 * list bid pages 60 and 61, cage rules bid page 67) cages strobes and display speakers in gyms with American Time's
 * Heavy-Duty Wire Guard: G2002 over the D4200-VE strobe speaker, G2018 over the C1710 display speaker, "center the
 * American Time cage (G2018/G2002) over the unit with 1-2 inches of clearance". American Time's sheets (read 2026-12-08):
 * G2002 is 11 x 11 x 6 in deep inside, 3 gauge, 2-3/4 in square openings (PS03040 Medium Multi-Purpose Guards); G2018 is
 * 20 x 17 x 7 in deep, 3 and 6 gauge (american-time.com/product/g2018). Axis sizes: the D4200-VE 7.2 x 7.2 x 5.7 in, the
 * C1710 15.9 x 11.1 x 4.2 in (av-axis.ts), so each fits its cage.
 */
const SPEAKER_GUARDS: readonly { readonly product: RegExp; readonly guard: GuardPart }[] = [
  { product: /\bD4200(-VE)?\b/i, guard: { maker: "American Time", part: "G2002", description: "Heavy-Duty Wire Guard, 11 x 11 x 6 in Deep, 3 Gauge Steel, over a Network Strobe Speaker" } },
  { product: /\bC1710\b/i, guard: { maker: "American Time", part: "G2018", description: "Heavy-Duty Wire Guard, 20 x 17 x 7 in Deep, 3 and 6 Gauge Steel, over a Network Display Speaker" } },
];

/**
 * AXIS TD4802-E Weathershield (03007-001), Axis's only weathershield for the D4200-VE: Axis's D4200-VE page says "an
 * optional sunshield is available for outdoor use" and marks the TD4802-E "Recommended for this product"; the TD4802-E
 * page lists the D4200-VE as its one compatible product and says it keeps the strobe seen in direct sun and shields it
 * from the sun's heat (axis.com, read 2026-12-08). Worcester's bid buys one for each of its 19 exterior strobes ("All
 * outdoor units must be equipped with the TD4802-E Weather Visor", bid page 66).
 */
export const AXIS_STROBE_VISOR: GuardPart = { maker: "Axis", part: "TD4802-E", description: "Weathershield for an Outdoor Network Strobe Speaker (03007-001)" };

const EXTERIOR = /\b(exterior|outside|outdoor)\b/i;

/** The product ids of the Device's own parts, and its typed Model. */
function productWords(host: Host, device: Device): string[] {
  const parts = typicalOfDevice(host, device)?.wiring?.parts ?? [];
  return [deviceField(device, "model"), ...parts.filter((part) => part.role !== "remote" && !part.byOthers).map((part) => part.productId ?? "")];
}

/** The cage that fits an Axis speaker, or null for any other Device. */
export function speakerGuardOf(host: Host, device: Device): GuardPart | null {
  const words = productWords(host, device);
  return SPEAKER_GUARDS.find((one) => words.some((word) => one.product.test(word)))?.guard ?? null;
}

/** True when an Axis D4200-VE hangs outside: its Location says so, or its Typical's subtitle names it exterior. */
export function outdoorAxisStrobe(host: Host, device: Device): boolean {
  if (!productWords(host, device).some((word) => /\bD4200(-VE)?\b/i.test(word))) return false;
  const typical = typicalOfDevice(host, device);
  return EXTERIOR.test(deviceField(device, "location")) || (!!typical?.subtitle && EXTERIOR.test(typical.subtitle) && !/\binterior or exterior\b/i.test(typical.subtitle));
}

/**
 * Why --wireGuard yes cannot go on this Device, or null when Plot buys a guard for it: an alarm motion sensor or glass
 * break (STI, KAL-612 fixes 155) or an Axis D4200-VE or C1710 speaker. Before fixes 182 a strobe speaker took the flag,
 * the reply said ok, and the BOM bought nothing (blind test set 11 job 02 round 3, bug B1).
 */
export function wireGuardRefusal(host: Host, device: Device): string | null {
  const role = intrusionRole(host, device);
  if (role === "ms" || role === "gb" || speakerGuardOf(host, device)) return null;
  const typical = typicalOfDevice(host, device);
  if (typical && /\bclock\b/i.test(`${typical.title} ${typical.subtitle ?? ""}`)) return `${device.name} is a clock. A clock gets its wire guard from its Typical: put it on the CWG Block, or on Z3, Z14 or Z15.`;
  return `Plot has no wire guard for ${device.name}. --wireGuard fits an alarm motion sensor or glass break, and the Axis D4200-VE strobe speaker and C1710 display speaker. To buy another guard, add it with plot bom add.`;
}
