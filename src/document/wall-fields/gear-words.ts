import type { Sheet } from "../sheet.ts";
import { GEAR } from "./catalog.ts";
import type { WallFieldHost } from "./closets.ts";
import { wallFieldPlan } from "./columns.ts";
import { closetBoxes, boxName } from "./gear-actions.ts";
import { gearKeyParts, isAddedBox, isModelPick, isWallOffset } from "./gear-overrides.ts";
import { choiceKeyParts, type ChoiceProp } from "./closet-choices.ts";
import type { GearItem } from "./gear.ts";
import { isEnclosureScheduleSheet, isWallFieldSheet, wallPageGroups, WALL_FIELD_SECTION } from "./sheets.ts";

/**
 * Wall box changes in words for the page card, the Links pane and `plot
 * override list` (overrides-list.ts): "Changed UPS-1 in MDF (120) to APC
 * SMT3000RM2U", with the G Sheet that shows the closet, and G01 too for a
 * box the Enclosure Schedule lists. The closet's four choices read "Rack in
 * MDF (120): 18U wall rack" (closet-choices.ts).
 */

/** A closet choice in the closet card's own words. */
export const CHOICE_WORDS: Record<ChoiceProp, { readonly name: string; readonly values: Readonly<Record<string, string>> }> = {
  wall: { name: "Wall", values: { new: "new plywood, Plot lays it out", existing: "existing wall, field verify" } },
  rack: { name: "Rack", values: { auto: "Plot picks: 12U, or 18U if it's full", "3": "3U vertical panel mount", "4": "4U vertical panel mount", "6": "8U wall rack", "6e": "6U wall rack", "10": "10U wall rack", "12": "12U wall rack", "16": "16U wall rack", "18": "18U wall rack", "25": "25U floor cabinet", "42": "42U floor cabinet", "45": "45U floor cabinet, 36 in deep", existing: "existing rack, by others" } },
  switches: { name: "Switches", values: { aruba: "HPE Aruba CX 6100", meraki: "Cisco Meraki MS130", eagleeye: "Eagle Eye Networks" } },
  network: { name: "Rack, switches, UPS and PDU", values: { edc: "by you", others: "by others" } },
};

type Host = Omit<WallFieldHost, "sections"> & { readonly sections: readonly { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] }[] };
export type GearFacts = { readonly words: string; readonly used: boolean; readonly sheetIds: readonly string[] };

const ON_G01 = new Set(["controller", "unified", "lockPower", "alarmPanel", "lensHead"]);

const inches = (n: number): string => `${Math.round(Math.abs(n) * 10) / 10} in`;

function moveWords(dxIn: number, dyIn: number): string {
  const parts = [dxIn ? `${inches(dxIn)} ${dxIn > 0 ? "right" : "left"}` : "", dyIn ? `${inches(dyIn)} ${dyIn > 0 ? "down" : "up"}` : ""].filter(Boolean);
  return parts.join(", ") || "back in place";
}

function modelWords(value: unknown): string {
  if (!isModelPick(value)) return "another model";
  if ("partNumber" in value) return [value.maker?.trim(), value.partNumber.trim()].filter(Boolean).join(" ");
  const eq = GEAR[value.id]!;
  return [eq.maker, eq.partNumber || eq.description].filter(Boolean).join(" ");
}

/** Which Sheets show each closet, and the Enclosure Schedule's Sheet. */
function closetSheets(host: Host, plan: ReturnType<typeof wallFieldPlan>): { byCloset: Map<string, string[]>; g01: string | null } {
  const section = host.sections.find((one) => one.letter === WALL_FIELD_SECTION);
  const sheets = (section?.sheets ?? []).filter(isWallFieldSheet);
  const g01 = sheets[0] && isEnclosureScheduleSheet(host, sheets[0]) ? sheets[0].id : null;
  const walls = g01 ? sheets.slice(1) : sheets;
  const byCloset = new Map<string, string[]>();
  wallPageGroups(plan.entries).forEach((group, index) => {
    const id = walls[index]?.id;
    if (!id) return;
    for (const key of new Set(group.map((entry) => entry.gear.closet.key))) byCloset.set(key, [...(byCloset.get(key) ?? []), id]);
  });
  return { byCloset, g01 };
}

/** Words for each wall box change, by store key. */
export function gearFacts(host: Host): (key: string, value: unknown) => GearFacts {
  const plan = wallFieldPlan(host);
  const closets = new Map(plan.gear.map((one) => [one.closet.key, one]));
  const { byCloset, g01 } = closetSheets(host, plan);
  return (key, value) => {
    const choice = choiceKeyParts(key);
    if (choice) {
      const gear = closets.get(choice.closetKey);
      const { name, values } = CHOICE_WORDS[choice.prop];
      const said = values[String(value)] ?? String(value);
      if (!gear) return { words: `${name} in a closet no longer in the job: ${said}`, used: false, sheetIds: [] };
      return { words: `${name} in ${gear.closet.name}: ${said}`, used: true, sheetIds: byCloset.get(gear.closet.key) ?? [] };
    }
    const parts = gearKeyParts(key);
    const gear = parts ? closets.get(parts.closetKey) : undefined;
    if (!parts || !gear) return { words: `Changed a box in a closet no longer in the job`, used: false, sheetIds: [] };
    const row = closetBoxes(gear).find((one) => one.item.key === parts.slot);
    const where = gear.closet.name;
    const sheets = (item: GearItem | undefined) => [...(item && ON_G01.has(item.kind) && g01 && row?.where === "wall" ? [g01] : []), ...(byCloset.get(gear.closet.key) ?? [])];
    if (parts.prop === "box") {
      const eq = isAddedBox(value) ? GEAR[value.id] : undefined;
      const name = row ? boxName(row.item) : eq?.label ?? "a box";
      return { words: `Added ${name} in ${where}: ${eq ? [eq.maker, eq.partNumber || eq.description].filter(Boolean).join(" ") : "a box"}`, used: !!row, sheetIds: row ? sheets(row.item) : [] };
    }
    if (!row) return { words: `Changed a box in ${where} that Plot no longer draws (${parts.slot})`, used: false, sheetIds: [] };
    const name = boxName(row.item);
    const sheetIds = sheets(row.item);
    if (parts.prop === "model") return { words: `Changed ${name} in ${where} to ${modelWords(value)}`, used: row.item.hand?.includes("model") ?? false, sheetIds };
    if (parts.prop === "byOthers") return { words: `${value === true ? "By others" : "By you"}: ${name} in ${where}`, used: !row.item.ownerFurnished, sheetIds };
    if (parts.prop === "ownerFurnished") return { words: `Owner furnished, you install: ${name} in ${where}`, used: true, sheetIds };
    if (parts.prop === "hidden") return { words: `Hid ${name} in ${where}`, used: true, sheetIds };
    if (parts.prop === "openPorts") return { words: `${name} in ${where} has ${String(value)} open ports`, used: true, sheetIds };
    const off = isWallOffset(value) ? value : { dxIn: 0, dyIn: 0 };
    return { words: `Moved ${name} in ${where} ${moveWords(off.dxIn, off.dyIn)}`, used: row.where === "wall", sheetIds };
  };
}
