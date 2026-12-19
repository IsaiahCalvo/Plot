import { parseFireAlarmInterface, type FireAlarmInterface } from "./systems/paging-backup.ts";

/**
 * A job's paging plan past its wired zones: the zone groups the Nyquist controller pages as one, and whether the plans
 * show each zone in its own color.
 *
 * EDC sets these up in software on the controller, not in wire. Hawthorne Christian Academy (blind test set 3, job 04;
 * proposal Rev 2.0, Feb 7 2025, p.2) lists the Youth Ministry building's wired zones, then "Combined Common Interior
 * Zone and General Interior Zone", "Combined General Exterior Zone and Exterior Zone front of building" and "Page All
 * Zone for Youth Ministry Building", and the Pavilion's "Page All Zone for Pavilion". Its zone diagram (Feb 2025,
 * pp.1 to 5) colors each speaker by its zone, with a legend of zone names. A Device keeps its one Zone; a group names
 * the zones it pages, so a speaker is in every group its zone is in.
 */

export type PagingGroup = {
  readonly id: string;
  readonly name: string;
  /** The zones it pages, as each speaker's Zone field names them ("1", "Gym"). */
  readonly zones: readonly string[];
  /** A page-all of one building (`--zones all --building`): only that building's zones of those numbers. */
  readonly building?: string;
};

export type PagingPlan = {
  readonly fireAlarmInterface?: FireAlarmInterface;
  readonly groups?: readonly PagingGroup[];
  /** Each zone's speakers print on a pale disc of the zone's color, and the Zone Schedule names the color. */
  readonly zoneColors?: true;
  /** Rooms outlined with `paging room --high` (their Shape ids): high, or with no ceiling grid, so they take horns or wall speakers. */
  readonly highRooms?: readonly string[];
  /** The outdoor horns the job records for a building, by building name ("" for a job with one): 0 when it wants none. */
  readonly outdoorHorns?: Readonly<Record<string, number>>;
};

/**
 * The plan is kept in the job's one store of hand changes to the pages Plot draws (overrides.ts), under this key: its
 * group rows print on the Zone Schedule and its colors on the plan Sheets.
 */
export const PAGING_PLAN_KEY = "paging/zones/plan/value";

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** The job's paging plan, or an empty one. */
export function pagingPlanOf(host: { readonly overrides?: Readonly<Record<string, { readonly value: unknown }>> }): PagingPlan {
  return parsePagingPlan(host.overrides?.[PAGING_PLAN_KEY]?.value) ?? {};
}

/** The action that keeps this plan: a hand change under PAGING_PLAN_KEY, dropped when the plan is empty. */
export function setPagingPlanAction(plan: PagingPlan): { readonly type: "setOverride"; readonly key: string; readonly value?: unknown; readonly by: "cli" } {
  const clean = cleanPlan(plan);
  return { type: "setOverride", key: PAGING_PLAN_KEY, ...(clean ? { value: clean } : {}), by: "cli" };
}

/** A saved plan, or null when there is nothing in it. Bad rows are dropped, never the job. */
export function parsePagingPlan(raw: unknown): PagingPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as { groups?: unknown; zoneColors?: unknown; highRooms?: unknown; outdoorHorns?: unknown; fireAlarmInterface?: unknown };
  const groups = Array.isArray(value.groups)
    ? value.groups.flatMap((one): PagingGroup[] => {
      if (!one || typeof one !== "object") return [];
      const row = one as { id?: unknown; name?: unknown; zones?: unknown; building?: unknown };
      const zones = Array.isArray(row.zones) ? row.zones.map(text).filter(Boolean) : [];
      return text(row.id) && text(row.name) && zones.length ? [{ id: text(row.id), name: text(row.name), zones, ...(text(row.building) ? { building: text(row.building) } : {}) }] : [];
    })
    : [];
  const highRooms = Array.isArray(value.highRooms) ? value.highRooms.map(text).filter(Boolean) : [];
  const outdoorHorns = value.outdoorHorns && typeof value.outdoorHorns === "object"
    ? Object.fromEntries(Object.entries(value.outdoorHorns as Record<string, unknown>).filter(([, n]) => typeof n === "number" && Number.isInteger(n) && n >= 0).map(([building, n]) => [building.trim(), n as number]))
    : {};
  return cleanPlan({ ...(groups.length ? { groups } : {}), ...(value.zoneColors === true ? { zoneColors: true as const } : {}), highRooms, outdoorHorns, fireAlarmInterface: parseFireAlarmInterface(value.fireAlarmInterface) });
}

/** The plan with empty parts left out; null when nothing is left. */
export function cleanPlan(plan: PagingPlan): PagingPlan | null {
  const groups = (plan.groups ?? []).filter((group) => group.name.trim() && group.zones.length);
  const highRooms = [...new Set(plan.highRooms ?? [])];
  const outdoor = Object.entries(plan.outdoorHorns ?? {});
  const fireAlarmInterface = parseFireAlarmInterface(plan.fireAlarmInterface);
  const out: PagingPlan = {
    ...(fireAlarmInterface ? { fireAlarmInterface } : {}),
    ...(groups.length ? { groups } : {}),
    ...(plan.zoneColors ? { zoneColors: true as const } : {}),
    ...(highRooms.length ? { highRooms } : {}),
    ...(outdoor.length ? { outdoorHorns: Object.fromEntries(outdoor) } : {}),
  };
  return Object.keys(out).length ? out : null;
}

/**
 * Zone colors in zone order, as EDC's legends use them (Hawthorne diagram: blue, green, orange, red, purple zones),
 * each with the pale tint the plan prints behind the symbol, so the symbol's own ink stays readable. The first 24 are
 * plain colors, as many zones as Bogen's largest C4000 bundle holds (NQ-C4000-B3, 24 zones; 750-00031E). Zone packs
 * add 3 zones each past that, so `zoneColorAt` goes on with darker and lighter shades of the same 24, then mixed
 * colors, and no two zones of a job share a color (blind test set 3 job 04 bug 5: zone 11 printed zone 1's blue).
 */
export const ZONE_COLORS: readonly { readonly name: string; readonly rgb: readonly [number, number, number] }[] = [
  { name: "Blue", rgb: [0.12, 0.42, 0.85] },
  { name: "Green", rgb: [0.18, 0.62, 0.25] },
  { name: "Orange", rgb: [0.95, 0.55, 0.1] },
  { name: "Red", rgb: [0.85, 0.15, 0.15] },
  { name: "Purple", rgb: [0.55, 0.3, 0.75] },
  { name: "Teal", rgb: [0.1, 0.6, 0.6] },
  { name: "Brown", rgb: [0.55, 0.35, 0.15] },
  { name: "Pink", rgb: [0.9, 0.4, 0.65] },
  { name: "Olive", rgb: [0.5, 0.55, 0.1] },
  { name: "Gray", rgb: [0.45, 0.45, 0.45] },
  { name: "Navy", rgb: [0.1, 0.15, 0.45] },
  { name: "Lime", rgb: [0.55, 0.85, 0.15] },
  { name: "Gold", rgb: [0.85, 0.7, 0.1] },
  { name: "Maroon", rgb: [0.5, 0.1, 0.2] },
  { name: "Lavender", rgb: [0.7, 0.6, 0.95] },
  { name: "Sky Blue", rgb: [0.35, 0.75, 0.95] },
  { name: "Tan", rgb: [0.8, 0.65, 0.45] },
  { name: "Magenta", rgb: [0.85, 0.1, 0.7] },
  { name: "Yellow", rgb: [0.95, 0.9, 0.2] },
  { name: "Coral", rgb: [0.95, 0.45, 0.4] },
  { name: "Mint", rgb: [0.4, 0.85, 0.65] },
  { name: "Plum", rgb: [0.45, 0.15, 0.45] },
  { name: "Rust", rgb: [0.7, 0.3, 0.1] },
  { name: "Black", rgb: [0.1, 0.1, 0.1] },
];

type ZoneColor = { readonly name: string; readonly rgb: readonly [number, number, number] };

/** Each round past the first 24: its word and how it shades the plain color. */
const SHADES: readonly { readonly word: string; readonly shade: (c: number) => number }[] = [
  { word: "Dark", shade: (c) => c * 0.6 },
  { word: "Light", shade: (c) => 1 - (1 - c) * 0.55 },
];

/** A color from its hue (0 to 1), saturation and lightness. */
function hsl(h: number, s: number, l: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

/**
 * The color of the zone at `index` in zone order, a different one for every zone: the 24 plain colors, then each
 * one dark, then light (72 zones), then mixed colors by name and number ("Color 73"), spread round the color wheel.
 */
export function zoneColorAt(index: number): ZoneColor {
  const at = Math.max(0, Math.floor(index));
  const base = ZONE_COLORS[at % ZONE_COLORS.length]!;
  const round = Math.floor(at / ZONE_COLORS.length);
  if (round === 0) return base;
  const shade = SHADES[round - 1];
  if (shade) return { name: `${shade.word} ${base.name}`, rgb: base.rgb.map(shade.shade) as [number, number, number] };
  // Past 72 zones: 24 hues between the plain ones, at three strengths and four shades (288 colors), then the same
  // again with the hues turned a little, so each zone still gets its own.
  const step = at - ZONE_COLORS.length * (SHADES.length + 1);
  const rest = Math.floor(step / 24);
  const cycle = Math.floor(rest / 12);
  const hue = (((step % 24) + 0.5 + cycle * 0.37) / 24) % 1;
  return { name: `Color ${at + 1}`, rgb: hsl(hue, [0.85, 0.6, 0.4][rest % 3]!, [0.4, 0.55, 0.3, 0.65][Math.floor(rest / 3) % 4]!) };
}

/** The zone color mixed with white paper: 35% ink, so a black or red symbol reads on top. */
export function paleOf(rgb: readonly [number, number, number]): [number, number, number] {
  return rgb.map((c) => 1 - 0.35 * (1 - c)) as [number, number, number];
}

/** "3 Cafeteria @ 25 V", "3 cafeteria" and "3" read as one zone when a group names it. */
export function zoneNameKey(words: string): string {
  return words.replace(/["']/g, "").replace(/[@(].*$/, "").replace(/\s+/g, " ").trim().toLowerCase();
}

/** Whether a group's zone words name this zone (its number, its name or both). */
export function groupNamesZone(words: string, zone: { readonly key: string; readonly number: string; readonly name: string }): boolean {
  const key = zoneNameKey(words);
  return [zone.key, zone.number, zone.name, `${zone.number} ${zone.name}`].some((one) => one && zoneNameKey(one) === key);
}
