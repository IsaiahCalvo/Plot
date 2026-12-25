import { ISTAR_ACM, ISTAR_ACM_SE, ISTAR_I8, ISTAR_R8 } from "./catalog.ts";
import { overridesOf, type OverrideHost } from "../overrides.ts";
import {
  AXIS_A1210, AXIS_A1210_GENETEC, ALTRONIX_AL175, ALTRONIX_BOARD, ALTRONIX_BOARD_10A, AMAG_2DBC, AMAG_AC244, AMAG_DBU, AMAG_OC48, LENEL_1100, LENEL_1200, LENEL_1300, LENEL_1320, LENEL_X2220, LENEL_X3300, LENEL_X4420, MERCURY_MR16OUT, ALTRONIX_LOCK, ALTRONIX_LOCK_24, AMAG_4DBC, AMAG_4DC, AMAG_8DBC, AMAG_8DC, AMAG_AC84, AMAG_CAB3A, AMAG_CAB5, BRIVO_DOOR_BOARD, BRIVO_MAIN, VERTX_V100, VERTX_V1000, IPRO_LP1501, IPRO_LP1502, IPRO_MP1501, IPRO_MP1502, IPRO_MR16IN, IPRO_MR52,
  ALTRONIX_MAXFIT3, ALTRONIX_MAXIMAL33D,
  LSP_FPO150, LSP_FPO250, MERCURY_LP1501, MERCURY_LP1502, MERCURY_MP1501, MERCURY_MP1502, MERCURY_MR16IN, MERCURY_MR52, VERKADA_AC12, VERKADA_AC41, VERKADA_AC42, VERKADA_AC43, VERKADA_AC62,
  type Board, type PanelFamily, type Supply,
} from "./catalog.ts";

/**
 * His hand changes to a panel (ux-architecture slice 11), kept in the one
 * overrides store (overrides.ts) under `panel/…`:
 * - a door's board and port: `panel/door/<ACP id>/<door id>/port` = { board: "B", port: 1 }
 * - a supply's model: `panel/supply/<ACP id>/<LPS1>/model` = "FPO250-M8"
 * - a board hidden: `panel/board/<ACP id>/<position>/hidden` = true
 * - boards added: `panel/board/<ACP id>/added` = ["MR52"]
 * - the enclosure: `panel/enclosure/<ACP id>/model` = "MC-T1MK1F4SMC" (Manchester Phase 3, ClickUp job 32 gap 7)
 * - the panel's own batteries: `panel/battery/<ACP id>/pick` = { part: "12V 5Ah", count: 1 } (Alpine Learning, job 31
 *   gap 11; Manchester Phase 3, job 32 gap 8)
 * - the room its elevator controller hangs in: `panel/elevator/<ACP id>/room` = "EMR 38-04" (blind test set 6, job 04
 *   round 4 rough 3: Schneider's 550 Madison hangs ACP-ELEV-38-01 in the EMR, SEC-G04 p.25)
 * The build (build.ts) reads them, so the H Sheet, its tables, the Access
 * schedule and the door's "Lands on" all follow, and the checker runs on the result.
 */

export type PortPin = { readonly board: string; readonly port: number };

export type PanelHand = {
  /** Door id to the port he picked, oldest first (the first pin on a port keeps it). */
  readonly ports: ReadonlyMap<string, PortPin>;
  /** Supply stem ("LPS1", "DPS1") to the model he picked. */
  readonly supplies: ReadonlyMap<string, string>;
  /** Board positions he hid, by Plot's letters. */
  readonly hidden: ReadonlySet<string>;
  /** Boards he added, by model, after Plot's. */
  readonly added: readonly string[];
  /** The enclosure he picked, by model, over Plot's. */
  readonly enclosure?: string;
  /** The panel's own batteries he picked: the part words, the count, or both. */
  readonly battery?: BatteryPick;
  /** The room he named for its elevator controllers: a closet's name or room, or an elevator machine room's words. */
  readonly elevatorRoom?: string;
  /** Whose power supplies he picked: LifeSafety Power (FPO in an E8M2) or Altronix, for this panel or the whole job. */
  readonly power?: PanelPower;
};

export type PanelPower = "lifesafety" | "altronix";
/** The id a job-wide pick is kept under, in place of an ACP's id (`plot panel set <job> all --power lifesafety`). */
export const ALL_PANELS = "all";

export type BatteryPick = { readonly part?: string; readonly count?: number };

export function isBatteryPick(value: unknown): value is BatteryPick {
  if (typeof value !== "object" || value === null) return false;
  const { part, count } = value as Record<string, unknown>;
  const okPart = part === undefined || (typeof part === "string" && part.trim() !== "");
  const okCount = count === undefined || (typeof count === "number" && Number.isInteger(count) && count >= 0 && count <= 99);
  return okPart && okCount && (part !== undefined || count !== undefined);
}

const PREFIX = "panel/";
export const panelPortKey = (acpId: string, doorId: string): string => `panel/door/${acpId}/${doorId}/port`;
export const panelSupplyKey = (acpId: string, stem: string): string => `panel/supply/${acpId}/${stem}/model`;
export const panelBoardKey = (acpId: string, position: string): string => `panel/board/${acpId}/${position}/hidden`;
export const panelAddedKey = (acpId: string): string => `panel/board/${acpId}/added`;
export const panelEnclosureKey = (acpId: string): string => `panel/enclosure/${acpId}/model`;
export const panelBatteryKey = (acpId: string): string => `panel/battery/${acpId}/pick`;
export const panelElevatorRoomKey = (acpId: string): string => `panel/elevator/${acpId}/room`;
export const panelPowerKey = (acpId: string): string => `panel/power/${acpId}/make`;

export type PanelKey =
  | { readonly kind: "port"; readonly acpId: string; readonly doorId: string }
  | { readonly kind: "supply"; readonly acpId: string; readonly stem: string }
  | { readonly kind: "hidden"; readonly acpId: string; readonly position: string }
  | { readonly kind: "added"; readonly acpId: string }
  | { readonly kind: "enclosure"; readonly acpId: string }
  | { readonly kind: "battery"; readonly acpId: string }
  | { readonly kind: "elevatorRoom"; readonly acpId: string }
  | { readonly kind: "power"; readonly acpId: string };

/** What a `panel/…` key changes, or null when it is not one. */
export function panelKeyOf(key: string): PanelKey | null {
  if (!key.startsWith(PREFIX)) return null;
  const parts = key.slice(PREFIX.length).split("/");
  const [kind, acpId] = parts;
  if (!acpId) return null;
  if (kind === "door" && parts.length === 4 && parts[3] === "port" && parts[2]) return { kind: "port", acpId, doorId: parts[2] };
  if (kind === "supply" && parts.length === 4 && parts[3] === "model" && parts[2]) return { kind: "supply", acpId, stem: parts[2] };
  if (kind === "board" && parts.length === 4 && parts[3] === "hidden" && parts[2]) return { kind: "hidden", acpId, position: parts[2] };
  if (kind === "board" && parts.length === 3 && parts[2] === "added") return { kind: "added", acpId };
  if (kind === "enclosure" && parts.length === 3 && parts[2] === "model") return { kind: "enclosure", acpId };
  if (kind === "battery" && parts.length === 3 && parts[2] === "pick") return { kind: "battery", acpId };
  if (kind === "elevator" && parts.length === 3 && parts[2] === "room") return { kind: "elevatorRoom", acpId };
  if (kind === "power" && parts.length === 3 && parts[2] === "make") return { kind: "power", acpId };
  return null;
}

export function isPortPin(value: unknown): value is PortPin {
  if (typeof value !== "object" || value === null) return false;
  const { board, port } = value as Record<string, unknown>;
  return typeof board === "string" && /^[A-Z]{1,2}$/.test(board) && typeof port === "number" && Number.isInteger(port) && port >= 1 && port <= 64;
}

const EMPTY: PanelHand = { ports: new Map(), supplies: new Map(), hidden: new Set(), added: [] };
const cache = new WeakMap<object, Map<string, PanelHand>>();

/** Every panel's hand changes, by ACP Device id. */
export function panelHands(host: OverrideHost): Map<string, PanelHand> {
  const all = overridesOf(host);
  const hit = cache.get(all);
  if (hit) return hit;
  type Open = { ports: [string, PortPin, string][]; supplies: Map<string, string>; hidden: Set<string>; added: string[]; enclosure?: string; battery?: BatteryPick; elevatorRoom?: string; power?: PanelPower };
  const open = new Map<string, Open>();
  const of = (acpId: string): Open => {
    let one = open.get(acpId);
    if (!one) open.set(acpId, (one = { ports: [], supplies: new Map(), hidden: new Set(), added: [] }));
    return one;
  };
  for (const [key, item] of Object.entries(all)) {
    const at = panelKeyOf(key);
    if (!at) continue;
    if (at.kind === "port" && isPortPin(item.value)) of(at.acpId).ports.push([at.doorId, { board: item.value.board, port: item.value.port }, item.at]);
    else if (at.kind === "supply" && typeof item.value === "string" && item.value.trim()) of(at.acpId).supplies.set(at.stem, item.value.trim());
    else if (at.kind === "hidden" && item.value === true) of(at.acpId).hidden.add(at.position);
    else if (at.kind === "added" && Array.isArray(item.value)) of(at.acpId).added.push(...item.value.filter((m): m is string => typeof m === "string" && m.trim() !== ""));
    else if (at.kind === "enclosure" && typeof item.value === "string" && item.value.trim()) of(at.acpId).enclosure = item.value.trim();
    else if (at.kind === "battery" && isBatteryPick(item.value)) of(at.acpId).battery = item.value;
    else if (at.kind === "elevatorRoom" && typeof item.value === "string" && item.value.trim()) of(at.acpId).elevatorRoom = item.value.trim();
    else if (at.kind === "power" && (item.value === "lifesafety" || item.value === "altronix")) of(at.acpId).power = item.value;
  }
  const out = new Map<string, PanelHand>();
  for (const [acpId, one] of open) {
    const ports = new Map(one.ports.sort((a, b) => a[2].localeCompare(b[2])).map(([door, pin]) => [door, pin] as const));
    out.set(acpId, { ports, supplies: one.supplies, hidden: one.hidden, added: one.added, ...(one.enclosure ? { enclosure: one.enclosure } : {}), ...(one.battery ? { battery: one.battery } : {}), ...(one.elevatorRoom ? { elevatorRoom: one.elevatorRoom } : {}), ...(one.power ? { power: one.power } : {}) });
  }
  cache.set(all, out);
  return out;
}

export function panelHandOf(host: OverrideHost, acpId: string): PanelHand {
  return handFor(panelHands(host), acpId) ?? EMPTY;
}

/** A panel's own hand changes, with the job's power pick when the panel has none of its own. */
export function handFor(hands: ReadonlyMap<string, PanelHand>, acpId: string): PanelHand | null {
  const own = hands.get(acpId) ?? null;
  const job = hands.get(ALL_PANELS)?.power;
  return !job || own?.power ? own : { ...(own ?? EMPTY), power: job };
}

/** "AL-600 ULACM", "Altronix AL600ULACM" and "al600ulacm" are one model. */
const plain = (model: string): string => model.toUpperCase().replace(/^(ALTRONIX|LIFESAFETY POWER|LIFE SAFETY POWER|LSP|AMAG|MERCURY|VERKADA|I-PRO|BRIVO|LENEL|SOFTWARE HOUSE|HID VERTX|HID|VERTX|AXIS)\s+/, "").replace(/[\s_-]/g, "");

/** Every supply a panel can take by hand. */
export const SUPPLY_CHOICES: readonly Supply[] = [ALTRONIX_LOCK, ALTRONIX_LOCK_24, ALTRONIX_AL175, ALTRONIX_BOARD, ALTRONIX_BOARD_10A, ALTRONIX_MAXFIT3, ALTRONIX_MAXIMAL33D, LSP_FPO250, LSP_FPO150, AMAG_CAB3A.psu, AMAG_CAB5.psu];

export function supplyByModel(model: string): Supply | null {
  const want = plain(model);
  return want ? SUPPLY_CHOICES.find((supply) => plain(supply.model) === want) ?? null : null;
}

/** The boards a panel of this family can take. */
export function boardChoices(family: PanelFamily): readonly Board[] {
  if (family === "verkada") return [VERKADA_AC12, VERKADA_AC41, VERKADA_AC42, VERKADA_AC43, VERKADA_AC62];
  if (family === "mercury") return [MERCURY_LP1502, MERCURY_MP1502, MERCURY_LP1501, MERCURY_MP1501, MERCURY_MR52, MERCURY_MR16IN];
  if (family === "ipro") return [IPRO_LP1502, IPRO_MP1502, IPRO_LP1501, IPRO_MP1501, IPRO_MR52, IPRO_MR16IN];
  if (family === "amag") return [AMAG_4DBC, AMAG_8DBC, AMAG_2DBC, AMAG_4DC, AMAG_8DC, AMAG_AC84, AMAG_AC244, AMAG_OC48, AMAG_DBU];
  if (family === "brivo") return [BRIVO_MAIN, BRIVO_DOOR_BOARD];
  if (family === "vertx") return [VERTX_V1000, VERTX_V100];
  if (family === "axis") return [AXIS_A1210, AXIS_A1210_GENETEC];
  if (family === "istar") return [ISTAR_ACM_SE, ISTAR_ACM, ISTAR_I8, ISTAR_R8];
  return [];
}

/**
 * Boards a Mercury panel also takes by name, past the ones its refusal lists: the MR16OUT (550 Madison's elevator relays,
 * blind test 6 job 04 gap 6) and Lenel's boards, which are Mercury's under LenelS2 part numbers (catalog.ts LENEL_*).
 */
const MERCURY_MORE: readonly Board[] = [MERCURY_MR16OUT, LENEL_X3300, LENEL_X4420, LENEL_X2220, LENEL_1320, LENEL_1300, LENEL_1100, LENEL_1200];

export function boardByModel(family: PanelFamily, model: string): Board | null {
  const want = plain(model);
  return want ? [...boardChoices(family), ...(family === "mercury" ? MERCURY_MORE : [])].find((board) => plain(board.model) === want || plain(board.model).replace(/^(MC|M2150|LNL)/, "") === want || plain(board.orderAs ?? "") === want) ?? null : null;
}

/** "LPS1" from "LPS1-1-01" on ACP-1-01: the part of a supply's tag that names it on its panel. */
export function supplyStem(tag: string, suffix: string): string {
  return tag.endsWith(`-${suffix}`) ? tag.slice(0, -suffix.length - 1) : tag;
}
