import { WALL_TWINS, wallTwinCode } from "../document/camera-wall-twin.ts";
import type { PlotDocument } from "../document/model.ts";
import { planPlaces } from "../document/plan-places.ts";
import { isSitePlanSheet } from "../document/plan-furniture.ts";
import { isOutdoorEthernet, isIndoorEthernet } from "../document/max-run.ts";
import { homeClosetOf } from "../document/links/index.ts";
import { flag, type Args } from "./args.ts";
import { sheetPlanWords } from "./plan-place-words.ts";
import { findBlockRef, findSheetRef } from "./refs.ts";

/**
 * How near a building's words (Viewport inches) a spot counts as on that building: a camera symbol's width. `camera
 * coverage` names a spot on a building at a corner of its words' box (camera-gaps.ts), so the spot it gives is on it.
 */
const ON_WORDS_IN = 0.375;

/**
 * `device add` rows of a multisensor with no --typical, dropped on a building the plan's own words name ("MASONRY
 * BUILDING"), take that camera's outdoor wall mount (camera-wall-twin.ts; Red Bank Marine Park, blind test 5 job 01,
 * round 7 bug 2), as do rows on a building's own plan whose Location says outside ("Exterior": Bellmawr, blind test 02).
 * A row whose Location reads indoors, under a roof, on a pole or as a pendant keeps its Block's Typical.
 */
export async function withPlanBuildingWalls(doc: PlotDocument, rows: Args[]): Promise<Args[]> {
  const wants = (row: Args): { sheetId: string; at: { x: number; y: number } } | null => {
    if (flag(row, "typical") !== undefined || !flag(row, "sheet") || !flag(row, "at") || !flag(row, "block")) return null;
    const block = (() => { try { return findBlockRef(doc, flag(row, "block")!); } catch { return undefined; } })();
    if (!block || !WALL_TWINS[block.id]) return null;
    const [x, y] = flag(row, "at")!.split(",").map((part) => Number(part.trim()));
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    try { return { sheetId: findSheetRef(doc, flag(row, "sheet")!).id, at: { x: x!, y: y! } }; } catch { return null; }
  };
  const asks = rows.map(wants);
  const sheetIds = [...new Set(asks.flatMap((one) => (one ? [one.sheetId] : [])))];
  if (sheetIds.length === 0) return rows;
  const buildings = new Map<string, ReturnType<typeof planPlaces>>();
  for (const id of sheetIds) {
    const sheet = findSheetRef(doc, id);
    buildings.set(id, planPlaces(await sheetPlanWords(sheet), ["building"]));
  }
  return rows.map((row, i) => {
    const ask = asks[i];
    if (!ask) return row;
    const on = (buildings.get(ask.sheetId) ?? []).some((place) => {
      const xs = place.ring.map((p) => p.xIn);
      const ys = place.ring.map((p) => p.yIn);
      return ask.at.x >= Math.min(...xs) - ON_WORDS_IN && ask.at.x <= Math.max(...xs) + ON_WORDS_IN && ask.at.y >= Math.min(...ys) - ON_WORDS_IN && ask.at.y <= Math.max(...ys) + ON_WORDS_IN;
    });
    // Off the plan's building words, a Location with an outside word alone ("Exterior") still puts it on the building's
    // outside wall when the Sheet is a building's own plan, not a site plan (Bellmawr, blind test 02).
    const sheet = findSheetRef(doc, ask.sheetId);
    const buildingPlan = !!sheet.building?.trim() && !isSitePlanSheet(sheet);
    const code = wallTwinCode(doc.typicals, findBlockRef(doc, flag(row, "block")!), flag(row, "location") ?? "", on, buildingPlan);
    if (!code) return row;
    const flags = new Map(row.flags);
    flags.set("typical", [`library:${code}`]);
    return { ...row, flags };
  });
}

/** The library ids of the outdoor wall twins (lib-camera-vk-r14 ...). */
const WALL_TWIN_IDS = new Set(Object.values(WALL_TWINS).flatMap((one) => [one.wallCode, one.cornerCode]).map((code) => `lib-camera-vk-${code.toLowerCase()}`));

/**
 * The cable a new camera on a building's outside takes when it homes to an outdoor enclosure: the job's outdoor CAT 6, as
 * a pole camera's Typical runs it (R17's A7), in place of the indoor CAT 6 its wall Typical names. Its run leaves the
 * enclosure underground, as every pole's does (Red Bank bid item 94: a spare 2 in. conduit from the cabinet to each pole).
 * Null when he typed a cable, the camera took no wall twin, it homes indoors, or its cable is not indoor CAT 6.
 */
export function wallTwinSiteCable(doc: PlotDocument, deviceId: string, typedCable: boolean): string | null {
  if (typedCable) return null;
  const device = doc.devices.find((one) => one.id === deviceId);
  const ref = device?.typical;
  if (!device || !ref || ref.kind !== "ref") return null;
  const typical = doc.typicals.find((one) => one.id === ref.typicalId);
  if (!typical?.library || !WALL_TWIN_IDS.has(typical.library.id)) return null;
  if (homeClosetOf(doc as never, device)?.closet.kind !== "outdoor") return null;
  const cable = typical.defaultCable;
  const types = cable.kind === "list" ? cable.items.map((item) => (doc.cableTypes ?? []).find((type) => type.id === item.cableTypeId)) : [];
  if (!types.some((type) => !!type && isIndoorEthernet(type))) return null;
  return (doc.cableTypes ?? []).find((type) => isOutdoorEthernet(type) && !type.existing && !type.byOthers && !/extended/i.test(type.application))?.code ?? null;
}

/**
 * `device set --surface Wall` (or a Location on a building's outside) on a multisensor that still hangs as its Block's
 * pendant: a hint naming its outdoor wall mount (Red Bank round 7 bug 2: --surface Wall left C-1-08 an indoor pendant
 * and the reply said nothing). A hint, never a change: device set changes only what he asked.
 */
export function wallTwinHint(doc: PlotDocument, deviceId: string, job: string): string | null {
  const device = doc.devices.find((one) => one.id === deviceId);
  const block = device ? doc.stencil.blocks.find((one) => one.id === device.blockId) : undefined;
  if (!device || !block || !WALL_TWINS[block.id]) return null;
  const ref = device.typical;
  const typical = ref?.kind === "ref" ? doc.typicals.find((one) => one.id === ref.typicalId) : undefined;
  if (!typical?.library || typical.library.id !== WALL_TWINS[block.id]!.ownId) return null;
  const fields = (device.fields ?? {}) as Record<string, string | undefined>;
  const onWall = /^\s*wall\s*$/i.test(fields.surface ?? "");
  const code = wallTwinCode(doc.typicals, { id: block.id, defaultTypicalId: typical.id }, fields.location ?? "", onWall);
  const own = `${typical.family}${typical.number}`;
  if (!code) return null;
  return `${device.name}'s Typical ${own} hangs the camera as a pendant under a ceiling, indoors. For a building's outside wall, give it the outdoor wall mount: plot device set "${job}" ${device.name} --typical library:${code}.`;
}
