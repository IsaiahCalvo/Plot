import { isDcSignalTypical } from "../dc-signal.ts";
import type { Device } from "../device.ts";
import { CELLULAR_WORDS, deviceSystem as riserSystem, systemFromWords } from "../closet-homes.ts";
import type { RiserSystem } from "../closets.ts";
import { typicalLabel, type Typical, type TypicalKind } from "../typicals.ts";
import { blockOf, typicalOf, type SetRow, type SetScheduleHost } from "./table.ts";

/**
 * The system each Bill of Materials line belongs to. EDC's own sales
 * calculators split their BOM this way ("Access Control Hardware", "Alarms
 * Hardware", the Verkada calculator's camera lines; Davion check, Nov 3), so a
 * BOM can be filtered or summed by system in Excel. The words are the ones the
 * Typical kinds and Sections already print (typicals.ts).
 */
export const SYSTEM_ORDER = ["Access Control", "Intercom", "Video", "Intrusion", "Paging", "AV", "LENS", "Clocks", "Network", "Cellular"] as const;
export type BomSystem = (typeof SYSTEM_ORDER)[number] | "";

const BY_KIND: { readonly [Kind in TypicalKind]: BomSystem } = {
  door: "Access Control",
  camera: "Video",
  intercom: "Intercom",
  misc: "",
  av: "Paging",
  network: "Network",
  lens: "LENS",
  clock: "Clocks",
  alarm: "Intrusion",
};

/** A Device with no Typical (or a Miscellaneous one) goes by its Block's category. */
const BY_CATEGORY: Readonly<Record<string, BomSystem>> = {
  acp: "Access Control",
  doors: "Access Control",
  buttons: "Access Control",
  motions: "Access Control",
  cameras: "Video",
  intercoms: "Intercom",
  intrusion: "Intrusion",
  paging: "Paging",
  lens: "LENS",
  clocks: "Clocks",
  switches: "Network",
  waps: "Network",
  network: "Network",
  "wireless-locks": "Access Control",
  "desk-stations": "Intercom",
  "viewing-stations": "Video",
  cellular: "Cellular",
  data: "Network",
};

const BY_RISER: Readonly<Record<RiserSystem, BomSystem>> = {
  access: "Access Control", video: "Video", intercom: "Intercom", paging: "Paging", network: "Network", lens: "LENS", clock: "Clocks", intrusion: "Intrusion", cellular: "Cellular",
};

/**
 * A Miscellaneous Typical reads by its own words, as the riser does: "Solar Camera Pole" is Video
 * (Camden gap 9, where the Gridless gear printed no System).
 */
/** Point-to-point and point-to-multipoint radios: Ubiquiti airMAX, NanoStation, LiteAP, LOCO and Wave; Cambium; Siklu. */
const RADIO_WORDS = /\b(radio|airmax|nanostation|nanobeam|liteap|litebeam|loco5ac|lap-120|powerbeam|airfiber|cambium|siklu|point-to-(?:multi)?point|ptmp|ptp)\b/i;

export function typicalSystem(typical: Typical | null): BomSystem {
  if (!typical) return "";
  // A 24 VDC gate horn on a relay buys under Access Control, not Paging (Covenant House, hub job 70).
  if (isDcSignalTypical(typical)) return BY_RISER.access ?? "";
  // A board room AV cabinet or a PTZ on a matrix (video on its terminals) is AV, not Paging (Riverdale, hub job 108 gap 3).
  if (typicalLabel(typical) === "AV") return "AV";
  const byKind = BY_KIND[typical.kind] ?? "";
  if (byKind || typical.kind !== "misc") return byKind;
  // A cellular booster is its own system on the BOM, as WilsonPro's calculator buys it (hub job 106 gap 3).
  if (CELLULAR_WORDS.test(`${typical.title} ${typical.subtitle ?? ""}`)) return "Cellular";
  // A wireless bridge radio carries the network, whatever it feeds (Hillside rec, hub job 130 gap 8: Ubiquiti radios
  // printed under Access Control on a video job).
  if (RADIO_WORDS.test(`${typical.title} ${typical.subtitle ?? ""} ${typical.parts.map((p) => p.partNumber).join(" ")}`)) return "Network";
  const words = systemFromWords(`${typical.title} ${typical.subtitle ?? ""}`);
  return words ? BY_RISER[words] : "";
}

/** A Category the job named for AV: "AV", "A/V", "Audio Visual", "Audiovisual". */
const AV_WORDS = /^(?:AV|A\/V|audio[ -]?visual)\b/i;

export function deviceSystem(host: SetScheduleHost, device: Device): BomSystem {
  const known = typicalSystem(typicalOf(host, device)) || BY_CATEGORY[blockOf(host, device)?.categoryId ?? ""];
  if (known) return known;
  const block = blockOf(host, device);
  const category = host.stencil.categories.find((one) => one.id === block?.categoryId);
  if (CELLULAR_WORDS.test(`${category?.name ?? ""} ${block?.name ?? ""}`)) return "Cellular";
  if (AV_WORDS.test(category?.name ?? "")) return "AV";
  // A Category the job made itself ("Wireless Locks" for Manchester's gateways) reads by its words, as the riser does (Manchester 12).
  const words = riserSystem(host, device);
  return words ? BY_RISER[words] : "";
}

/** "Access Control, Intrusion": the systems a shared line serves, in the BOM's order. */
export function systemsText(systems: Iterable<BomSystem>): string {
  const set = new Set([...systems].filter(Boolean));
  return SYSTEM_ORDER.filter((system) => set.has(system)).join(", ");
}

function rank(text: string): number {
  const first = text.split(", ")[0] ?? "";
  const at = (SYSTEM_ORDER as readonly string[]).indexOf(first);
  return at < 0 ? SYSTEM_ORDER.length : at;
}

/** Rows by system, each system's rows in the order they came (a stable sort). */
export function bySystem(rows: readonly SetRow[], at: number): SetRow[] {
  return rows.map((row, index) => ({ row, index })).sort((a, b) => rank(a.row.cells[at] ?? "") - rank(b.row.cells[at] ?? "") || a.index - b.index).map(({ row }) => row);
}
