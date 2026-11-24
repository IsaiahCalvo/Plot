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
};

export type PagingPlan = {
  readonly groups?: readonly PagingGroup[];
  /** Each zone's speakers print on a pale disc of the zone's color, and the Zone Schedule names the color. */
  readonly zoneColors?: true;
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
  const value = raw as { groups?: unknown; zoneColors?: unknown };
  const groups = Array.isArray(value.groups)
    ? value.groups.flatMap((one): PagingGroup[] => {
      if (!one || typeof one !== "object") return [];
      const row = one as { id?: unknown; name?: unknown; zones?: unknown };
      const zones = Array.isArray(row.zones) ? row.zones.map(text).filter(Boolean) : [];
      return text(row.id) && text(row.name) && zones.length ? [{ id: text(row.id), name: text(row.name), zones }] : [];
    })
    : [];
  return cleanPlan({ ...(groups.length ? { groups } : {}), ...(value.zoneColors === true ? { zoneColors: true as const } : {}) });
}

/** The plan with empty parts left out; null when nothing is left. */
export function cleanPlan(plan: PagingPlan): PagingPlan | null {
  const groups = (plan.groups ?? []).filter((group) => group.name.trim() && group.zones.length);
  const out: PagingPlan = { ...(groups.length ? { groups } : {}), ...(plan.zoneColors ? { zoneColors: true as const } : {}) };
  return out.groups || out.zoneColors ? out : null;
}

/**
 * Zone colors in zone order, as EDC's legends use them (Hawthorne diagram: blue, green, orange, red, purple zones),
 * each with the pale tint the plan prints behind the symbol, so the symbol's own ink stays readable.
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
];

/** The color of the zone at `index` in zone order; past ten the colors go round again. */
export function zoneColorAt(index: number): (typeof ZONE_COLORS)[number] {
  return ZONE_COLORS[((index % ZONE_COLORS.length) + ZONE_COLORS.length) % ZONE_COLORS.length]!;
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
