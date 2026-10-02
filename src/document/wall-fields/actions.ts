import { closetKeyOf, type ClosetSetting, type NetworkBy, type WallKind } from "./closets.ts";
import { SWITCH_MAKERS, type RackChoice, type SwitchMaker } from "./catalog.ts";

/**
 * His closet edits for the wall fields: an existing wall nobody has measured
 * (decision 1) and who furnishes the network gear (decision 5). Each is one
 * undo step.
 *
 * Integration note: which closet a Device or a whole floor homes to is
 * model-linking's setHomeCloset and setFloorRule (links/actions.ts); this
 * branch's own setDeviceCloset and setFloorCloset were folded into those.
 */

export type ClosetSettingAction = { readonly type: "setClosetSetting"; readonly closetKey: string; readonly wall?: WallKind; readonly network?: NetworkBy; readonly rack?: RackChoice; readonly switchMaker?: SwitchMaker };

export const CLOSET_SETTING_ACTION_TYPES: readonly ClosetSettingAction["type"][] = ["setClosetSetting"];

export function isClosetSettingAction(action: { readonly type: string }): action is ClosetSettingAction {
  return (CLOSET_SETTING_ACTION_TYPES as readonly string[]).includes(action.type);
}

const WALLS: readonly WallKind[] = ["new", "existing"];
const NETWORKS: readonly NetworkBy[] = ["edc", "others"];
const RACK_CHOICES: readonly RackChoice[] = ["auto", "6", "12", "18", "existing"];

export function applyClosetSettingAction(settings: readonly ClosetSetting[] | undefined, action: ClosetSettingAction): readonly ClosetSetting[] {
  const list = settings ?? [];
  const key = closetKeyOf(action.closetKey);
  const old = list.find((s) => s.key === key) ?? { key };
  const next: ClosetSetting = {
    ...old,
    ...(action.wall && WALLS.includes(action.wall) ? { wall: action.wall } : {}),
    ...(action.network && NETWORKS.includes(action.network) ? { network: action.network } : {}),
    ...(action.rack && RACK_CHOICES.includes(action.rack) ? { rack: action.rack } : {}),
    ...(action.switchMaker && SWITCH_MAKERS.includes(action.switchMaker) ? { switchMaker: action.switchMaker } : {}),
  };
  return [...list.filter((s) => s.key !== key), next];
}

/** A PLT's closet settings; anything malformed is dropped, never fatal. Absent stays absent. */
export function parseClosetSettings(value: unknown): readonly ClosetSetting[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const settings = value.flatMap((s): ClosetSetting[] => {
    if (!s || typeof s !== "object" || typeof (s as ClosetSetting).key !== "string") return [];
    const one = s as ClosetSetting;
    return [{ key: one.key, ...(WALLS.includes(one.wall!) ? { wall: one.wall } : {}), ...(NETWORKS.includes(one.network!) ? { network: one.network } : {}), ...(RACK_CHOICES.includes(one.rack!) ? { rack: one.rack } : {}), ...(SWITCH_MAKERS.includes(one.switchMaker!) ? { switchMaker: one.switchMaker } : {}) }];
  });
  return settings.length ? settings : undefined;
}
