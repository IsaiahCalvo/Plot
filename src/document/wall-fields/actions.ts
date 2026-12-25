import type { NetworkBy, WallKind } from "./closets.ts";
import type { RackChoice, SwitchMaker } from "./catalog.ts";
import { applyOverrideAction, type OverrideBy, type OverrideHost } from "../overrides.ts";
import { choiceActions } from "./closet-choices.ts";

/**
 * His closet choices for the wall fields: an existing wall nobody has
 * measured (decision 1), who furnishes the network gear (decision 5), the
 * rack and the switch maker. Each is one undo step, and each goes to the one
 * overrides store (closet-choices.ts); a choice equal to Plot's drops his.
 *
 * Integration note: which closet a Device or a whole floor homes to is
 * model-linking's setHomeCloset and setFloorRule (links/actions.ts); this
 * branch's own setDeviceCloset and setFloorCloset were folded into those.
 */

export type ClosetSettingAction = { readonly type: "setClosetSetting"; readonly closetKey: string; readonly wall?: WallKind; readonly network?: NetworkBy; readonly rack?: RackChoice; readonly switchMaker?: SwitchMaker; readonly by?: OverrideBy; /** He typed the network (`closet wall --network`): kept even when it is Plot's own choice (owners-network-drawn.ts). */ readonly typed?: true };

export const CLOSET_SETTING_ACTION_TYPES: readonly ClosetSettingAction["type"][] = ["setClosetSetting"];

export function isClosetSettingAction(action: { readonly type: string }): action is ClosetSettingAction {
  return (CLOSET_SETTING_ACTION_TYPES as readonly string[]).includes(action.type);
}

/** The host with the closet's choices in the store. */
export function applyClosetSettingAction<H extends OverrideHost & { readonly closets?: readonly { readonly id: string }[] }>(host: H, action: ClosetSettingAction): H {
  return choiceActions(host, action.closetKey, action, action.by ?? "desk").reduce((next, one) => applyOverrideAction(next, one), host);
}
