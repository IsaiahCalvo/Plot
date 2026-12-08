import type { Device } from "../device.ts";
import { isWork, statusOf } from "../device-status.ts";
import { isDataCode } from "../links/slots.ts";
import { cableRunsOf } from "./cable.ts";
import { blockOf, cableTypeOf, typicalOf, type SetScheduleHost } from "./table.ts";

/** One part the jack end of a Wi-Fi access point's cable buys. */
export type ApOutletPart = { readonly maker: string; readonly part: string; readonly description: string; readonly qty: number; readonly ids: readonly string[] };

const JACK_6 = { maker: "Leviton", part: "61110-RW6", description: "eXtreme CAT6 QuickPort Jack" };
const JACK_6A = { maker: "Leviton", part: "6AUJK-RW6", description: "Atlas-X1 CAT6A QuickPort Jack" };
const BOX_1 = { maker: "Leviton", part: "41089-1WP", description: "QuickPort Surface Mount Box, Plenum, 1-Port" };
const BOX_2 = { maker: "Leviton", part: "41089-2WP", description: "QuickPort Surface Mount Box, Plenum, 2-Port" };

/** A parts row that already buys the jack or the box at the access point. */
const OUTLET_ROW = /\b(jack|keystone|quickport|insert|surface[\s-]?(mount(ed)?\s+)?box|biscuit|faceplate|wallplate)\b/i;

/**
 * The jack and surface box at each Wi-Fi access point's end of its new data cable, when its Typical's parts list buys
 * neither: one jack a cable, a 1-port surface box for one cable and a 2-port box for two. W1 to W4 draw a telecom
 * outlet but list only the AP and its mounts, so the BOM bought nothing at the AP end. EDC's Copper Calculator buys a
 * single-port surface-mount box and a CAT6A keystone insert at each WAP (Trenton McKnight, 6-11-2026, Bill of Materials
 * tab: 57 boxes and 57 inserts for 57 WAPs), Worcester South Division's T-010 hangs each WAP's outlet in a SURF-1
 * surface box (blind test set 11 job 03), and the library's W5 buys the same Leviton 41089-1WP (ClickUp rebuild 172).
 * A run another trade pulls, or an old cable kept, buys nothing.
 */
export function apOutletParts(host: SetScheduleHost, devices: readonly Device[]): ApOutletPart[] {
  const want = new Set(devices.filter((device) => isWork(device) && statusOf(device) !== "relocate" && blockOf(host, device)?.categoryId === "waps").map((device) => device.id));
  if (want.size === 0) return [];
  const runs = new Map<string, Map<string, boolean>>();
  cableRunsOf(host).forEach((run, at) => {
    if (!want.has(run.deviceId) || run.existing || run.byOthers || !isDataCode(run.code)) return;
    const type = cableTypeOf(host, run.composite || run.code);
    if (type?.byOthers) return;
    const words = `${type?.code ?? run.code} ${type?.description ?? ""} ${type?.application ?? ""}`;
    const key = run.part ? run.composite : `#${at}`;
    const mine = runs.get(run.deviceId) ?? new Map<string, boolean>();
    mine.set(key, /\bCAT ?6A\b|\b6A\b/i.test(words));
    runs.set(run.deviceId, mine);
  });
  const out = new Map<string, { maker: string; part: string; description: string; qty: number; ids: string[] }>();
  const add = (product: typeof JACK_6, qty: number, id: string) => {
    const entry = out.get(product.part) ?? { ...product, qty: 0, ids: [] };
    entry.qty += qty;
    entry.ids.push(id);
    out.set(product.part, entry);
  };
  for (const device of devices) {
    const cables = runs.get(device.id);
    if (!cables || cables.size === 0) continue;
    const typical = typicalOf(host, device);
    if ((typical?.parts ?? []).some((part) => OUTLET_ROW.test(`${part.description} ${part.partNumber}`))) continue;
    const six = [...cables.values()].filter((a) => !a).length;
    const sixA = cables.size - six;
    if (six) add(JACK_6, six, device.id);
    if (sixA) add(JACK_6A, sixA, device.id);
    if (cables.size === 1) add(BOX_1, 1, device.id);
    else add(BOX_2, Math.ceil(cables.size / 2), device.id);
  }
  return [...out.values()];
}
