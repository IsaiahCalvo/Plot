import type { Device } from "../device.ts";
import { feetBetween } from "../range-resolve.ts";
import { allSheets } from "../sheet.ts";
import { keyNumbers } from "../typical-gen/parts.ts";
import type { Typical } from "../typicals.ts";
import type { SetScheduleHost } from "./table.ts";

/**
 * One box a pole (bughunt 27). A pole camera's Typical (N12, N13, Q3, S1)
 * keys the box on the pole: the weatherproof junction box, or the NetWay that
 * is its own box. Two cameras on one pole share it, so the Bill of Materials
 * buys one box a pole, not one a camera. Each camera keeps its own surge
 * protector and mounts.
 */

/** Cameras this close on one scaled plan hang on one pole. A lot's light poles stand far further apart. */
export const ONE_POLE_FT = 5;

/** The key numbers of a pole Typical's box parts: its enclosures, when it draws a pole view. */
export function poleBoxKeys(typical: Typical): ReadonlySet<number> {
  const spec = typical.wiring;
  if (!spec || spec.context?.kind !== "ceiling" || !spec.context.views?.some((view) => view.mount === "pole")) return new Set();
  const keys = keyNumbers(spec);
  return new Set(spec.parts.flatMap((part) => (part.role === "enclosure" && keys.has(part.id) ? [keys.get(part.id)!] : [])));
}

/** How many poles the Devices stand on: those within ONE_POLE_FT of each other on one scaled plan share one. */
export function poleCount(host: SetScheduleHost, devices: readonly Device[]): number {
  const sheets = new Map(allSheets(host as never).map((sheet) => [sheet.id, sheet]));
  const parent = devices.map((_, index) => index);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  devices.forEach((a, i) => {
    if (a.placement.kind !== "placed") return;
    const sheet = sheets.get(a.placement.sheetId);
    if (!sheet) return;
    for (let j = 0; j < i; j += 1) {
      const feet = feetBetween(sheet, a, devices[j]!);
      if (feet !== null && feet <= ONE_POLE_FT) parent[find(i)] = find(j);
    }
  });
  return new Set(devices.map((_, index) => find(index))).size;
}

/**
 * A camera pole Block's Devices (device.ts CAMERA_POLE_BLOCK_ID, figure cameraPole) buy a pole and its base (blind test
 * 5 job 01, Red Bank Marine Park, gap 8: the poles were a loose BOM line with no symbol or Legend row). Plot's pole is
 * StrongPoles' SteadyMax 25 ft, the height the Red Bank bid asks for its camera poles: 6063-T6 aluminum, round tapered
 * from about 8 in at the base to 6 in at the top, .250 in wall, a 6.5 in top plate for a camera bracket, rated for
 * three cameras and a cabinet (StrongPoles 25ft SteadyMax Pole Specs, read 2026-11-25). Its base is the SteadyMax
 * 20/25/30 Anchor Basket Assembly, four 1 in galvanized anchor bolts set in a cast-in-place concrete base; the sheet
 * gives the basket no part number. A Model typed on a pole Device is the pole bought instead. A pole furnished by
 * others (the owner's electrician sets it) is listed, not bought.
 */
/**
 * The one command that makes the camera pole Block in a job. A new job ships no pole Block: test/device.test.ts pins
 * the default Block list, as for the GC's hand-hole (docs/research/rule-evidence-audit.md).
 */
export const CAMERA_POLE_ADD = 'plot block add <job> --name "Camera pole" --figure cameraPole --category "Camera poles" --prefix POLE';

/**
 * Where a pole goes beside its camera, in the words `block find` gives: the same rule view-cone-resolve.ts cameraPoleOf ties
 * by (POLE_TIE_SYMBOLS, two symbol widths), so the advice always lands inside the tie (Red Bank round 4 bug 2).
 */
export const POLE_PLACE_WORDS = "about one symbol off the camera's spot, so the two do not stack. A camera within two symbols of a pole hangs on it, at the pole's height";

export const POLE_PART = { maker: "StrongPoles", partNumber: "SP-SM25XH", description: "25 ft Round Tapered Aluminum Camera Pole, 8 in Base to 6 in Top, Anchor Base" } as const;
export const POLE_BASE = { maker: "StrongPoles", partNumber: "SP-SM25XH anchor basket", description: "SteadyMax 20/25/30 Anchor Basket Assembly: four 1 in galvanized anchor bolts with nuts and washers, set in the concrete base (concrete by others)" } as const;

export type PoleLine = { readonly others: boolean; readonly item: string; readonly description: string; readonly maker: string; readonly part: string; readonly qty: number; readonly devices: readonly Device[] };

/** The pole and base lines for these pole Devices: one pair for each pole model, a "by others" line apart. */
export function poleLines(devices: readonly Device[], byOthers: (device: Device) => boolean): PoleLine[] {
  const groups = new Map<string, Device[]>();
  for (const device of devices) {
    const model = (device.fields?.model ?? "").trim();
    const key = `${byOthers(device) ? "others" : "ours"}\u0000${model}`;
    groups.set(key, [...(groups.get(key) ?? []), device]);
  }
  const out: PoleLine[] = [];
  for (const [key, group] of groups) {
    const [who, model] = key.split("\u0000") as [string, string];
    if (who === "others") {
      out.push({ others: true, item: "Camera Pole", description: "Camera pole and base, furnished and set by others", maker: "", part: model, qty: group.length, devices: group });
      continue;
    }
    const maker = model ? "" : POLE_PART.maker;
    out.push({ others: false, item: "Camera Pole", description: model ? "Camera Pole" : POLE_PART.description, maker, part: model || POLE_PART.partNumber, qty: group.length, devices: group });
    out.push({ others: false, item: "Pole Base", description: model ? "Anchor bolts and base for the camera pole (concrete by others)" : POLE_BASE.description, maker: model ? maker : POLE_BASE.maker, part: model ? "" : POLE_BASE.partNumber, qty: group.length, devices: group });
  }
  return out;
}
