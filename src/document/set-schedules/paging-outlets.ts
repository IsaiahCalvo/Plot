import type { Device } from "../device.ts";
import { deviceField } from "../device.ts";
import { isWork, statusOf } from "../device-status.ts";
import { isDataCode } from "../links/slots.ts";
import { jobOwnerFurnishes } from "../owner-furnish.ts";
import type { PartSpec } from "../typical-gen/types.ts";
import { cableRunsOf } from "./cable.ts";
import { cableTypeOf, typicalOf, type SetScheduleHost } from "./table.ts";

/** One part a network paging device's end of its cable buys. */
export type PagingOutletPart = { readonly maker: string; readonly part: string; readonly description: string; readonly qty: number; readonly ids: readonly string[] };
type Product = { readonly maker: string; readonly part: string; readonly description: string };

// The jacks fix 176 buys at an access point (ap-outlets.ts), and Leviton's QuickPort plate they snap into.
const JACK_6: Product = { maker: "Leviton", part: "61110-RW6", description: "eXtreme CAT6 QuickPort Jack" };
const JACK_6A: Product = { maker: "Leviton", part: "6AUJK-RW6", description: "Atlas-X1 CAT6A QuickPort Jack" };
const PLATE_1: Product = { maker: "Leviton", part: "41080-1WP", description: "QuickPort Wallplate, Single Gang, 1-Port, White" };
const PLATE_2: Product = { maker: "Leviton", part: "41080-2WP", description: "QuickPort Wallplate, Single Gang, 2-Port, White" };

/** A parts row that already buys the jack or the plate at the device. */
const OUTLET_ROW = /\b(jack|keystone|quickport|insert|surface[\s-]?(mount(ed)?\s+)?box|biscuit|faceplate|wallplate)\b/i;
const EXTERIOR = /\b(exterior|outside|outdoor)\b/i;

/** An Axis network paging part: PoE on its own CAT 6, no amplifier (av-axis.ts, V42 to V44 and the console). */
const axisNetworkPart = (part: PartSpec): boolean => !!part.poe && part.role !== "remote" && !part.byOthers && /^Axis\b/i.test(part.productId ?? "");

/** A back box the Typical draws for the Device and leaves to others (av-parts.ts backBox). */
const drawnBox = (part: PartSpec): boolean => part.kind === "mountKit" && (part.art === "backBox" || part.art === "weatherBox") && !!part.byOthers && part.role !== "remote";

/** The box's words with its size: "4 in. square box, 2-1/8 in. deep", "Single gang box, 2-1/2 in. deep". */
function boxWords(part: PartSpec, outside: boolean): string {
  const inch = (n: number): string => (n === 2.125 ? "2-1/8" : n === 2.5 ? "2-1/2" : String(n));
  const deep = part.size?.d ? `, ${inch(part.size.d)} in. deep` : "";
  const name = /single gang/i.test(part.label) ? "Single gang box" : part.size && part.size.w >= 4 && part.size.h >= 4 ? "4 in. square box" : part.label;
  const ring = name.startsWith("4 in.") && !outside ? ", with single gang mud ring" : "";
  return outside ? `Weatherproof box, IP66 / NEMA 4X${deep}, with sealed cable entry` : `${name}${deep}${ring}`;
}

/**
 * The jack, plate and back boxes at each network paging device's end of its new data cable, when its Typical's parts
 * list buys none: one jack a cable, a 1-port plate for one cable (2-port for two), none outside, where the cable ends in
 * the weatherproof box. On a job the owner furnishes, the contractor also buys the back boxes the Typical draws by others
 * (owner-furnish.ts contractorBox; Yonkers spec 1.01 b.1). Worcester's bid (blind test set 11 job 02, bid pages 66 to 69)
 * has the contractor furnish "any required installation hardware not included with each device", keystone jacks and
 * wall faceplates, and IP66 / NEMA boxes outside; the C8310 is "Recessed-mounted in single gangbox" (Axis datasheet).
 * Round 2 gap G2: the BOM bought none of them, and the tester typed 365 jacks, 365 plates and 562 boxes.
 */
export function pagingOutletParts(host: SetScheduleHost, devices: readonly Device[]): PagingOutletPart[] {
  const want = new Set(devices.filter((device) => isWork(device) && statusOf(device) !== "relocate" && (typicalOf(host, device)?.wiring?.parts ?? []).some(axisNetworkPart)).map((device) => device.id));
  if (want.size === 0) return [];
  const runs = new Map<string, Map<string, boolean>>();
  cableRunsOf(host).forEach((run, at) => {
    if (!want.has(run.deviceId) || run.existing || run.byOthers || !isDataCode(run.code)) return;
    const type = cableTypeOf(host, run.composite || run.code);
    if (type?.byOthers) return;
    const words = `${type?.code ?? run.code} ${type?.description ?? ""} ${type?.application ?? ""}`;
    const mine = runs.get(run.deviceId) ?? new Map<string, boolean>();
    mine.set(run.part ? run.composite : `#${at}`, /\bCAT ?6A\b|\b6A\b/i.test(words));
    runs.set(run.deviceId, mine);
  });
  const out = new Map<string, { maker: string; part: string; description: string; qty: number; ids: string[] }>();
  const add = (product: Product, qty: number, id: string) => {
    const key = `${product.maker}\u0000${product.part}\u0000${product.description}`;
    const entry = out.get(key) ?? { ...product, qty: 0, ids: [] };
    entry.qty += qty;
    if (!entry.ids.includes(id)) entry.ids.push(id);
    out.set(key, entry);
  };
  const installOnly = jobOwnerFurnishes(host as never);
  for (const device of devices) {
    const cables = runs.get(device.id);
    if (!cables || cables.size === 0) continue;
    const typical = typicalOf(host, device);
    const outside = EXTERIOR.test(deviceField(device, "location"));
    if (!(typical?.parts ?? []).some((part) => OUTLET_ROW.test(`${part.description} ${part.partNumber}`))) {
      const six = [...cables.values()].filter((a) => !a).length;
      if (six) add(JACK_6, six, device.id);
      if (cables.size - six) add(JACK_6A, cables.size - six, device.id);
      if (!outside) add(cables.size === 1 ? PLATE_1 : PLATE_2, Math.ceil(cables.size / 2), device.id);
    }
    if (!installOnly || statusOf(device) !== "owner") continue;
    for (const part of (typical?.wiring?.parts ?? []).filter(drawnBox)) add({ maker: "", part: "", description: boxWords(part, outside && part.art === "weatherBox") }, 1, device.id);
  }
  return [...out.values()];
}
