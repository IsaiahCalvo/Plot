import { overridesOf, withOverride, type OverrideBy, type OverrideHost } from "../overrides.ts";
import type { PanelBuild, PlacedBoard } from "./build.ts";
import { tagSuffix } from "./build.ts";
import type { PanelHost } from "./doors.ts";
import { boardByModel, boardChoices, panelAddedKey, panelBatteryKey, panelBoardKey, panelEnclosureKey, panelHandOf, panelPortKey, panelSupplyKey, SUPPLY_CHOICES, supplyByModel, supplyStem, type BatteryPick } from "./hand.ts";
import { batteryOf, enclosureByModel, enclosureChoices, enclosureWords } from "./hand-enclosure.ts";
import { portsOf } from "./hand-build.ts";
import { gatewayModel } from "./wireless.ts";
import { MERCURY_CONTROLLER } from "./catalog.ts";
import { existingFamily, panelJob } from "./index.ts";

/**
 * His hand changes to a panel as steps (slice 11), each one undo step, each
 * written into the overrides store. A pick Plot can't use is refused here
 * in plain words; a pick that clashes with another of his (two doors on one
 * port) is kept, and the panel check says so.
 */

export type PanelHandAction =
  /** A door's board and port; board null puts it back on Plot's pick. */
  | { readonly type: "setPanelPort"; readonly doorId: string; readonly board: string | null; readonly port: number | null; readonly by?: OverrideBy }
  /** A supply's model, by its stem (LPS1) or tag (LPS1-1-01); model null or "" is Plot's. */
  | { readonly type: "setPanelSupply"; readonly panelId: string; readonly supply: string; readonly model: string | null; readonly by?: OverrideBy }
  /** Hide or show a board by its letter; hiding a board he added takes it out. */
  | { readonly type: "setPanelBoard"; readonly panelId: string; readonly position: string; readonly hidden: boolean; readonly by?: OverrideBy }
  | { readonly type: "addPanelBoard"; readonly panelId: string; readonly model: string; readonly by?: OverrideBy }
  /** The enclosure, by model; null or "" is Plot's (Manchester Phase 3, ClickUp job 32 gap 7). */
  | { readonly type: "setPanelEnclosure"; readonly panelId: string; readonly model: string | null; readonly by?: OverrideBy }
  /** The panel's own batteries: part words and count; a field left out keeps what is there, null puts Plot's back (jobs 31 gap 11, 32 gap 8). */
  | { readonly type: "setPanelBattery"; readonly panelId: string; readonly part?: string | null; readonly count?: number | null; readonly by?: OverrideBy };

export const PANEL_HAND_ACTION_LABELS: Record<PanelHandAction["type"], string> = {
  // A door or a wireless lock gateway: history.ts nameTheStep names the Device itself ("Move GW-1-03 to a port").
  setPanelPort: "Move to a port",
  setPanelSupply: "Change supply model",
  setPanelBoard: "Hide or show board",
  addPanelBoard: "Add board",
  setPanelEnclosure: "Change enclosure",
  setPanelBattery: "Change batteries",
};

export class PanelHandError extends Error {
  readonly name = "PanelHandError";
}

export function isPanelHandAction(action: { readonly type: string }): action is PanelHandAction {
  return action.type in PANEL_HAND_ACTION_LABELS;
}

type Host = PanelHost & OverrideHost;

function buildOf(host: Host, panelId: string): PanelBuild {
  const build = panelJob(host).builds.find((one) => one.panel.device.id === panelId || one.panel.tag.toUpperCase() === panelId.trim().toUpperCase());
  if (!build) throw new PanelHandError("Pick an ACP. That one is not on this job.");
  return build;
}

const listed = (items: readonly string[]): string => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : (items[0] ?? ""));

/** Where a door lands now: its panel and landing, or why it can't take a port by hand. */
export function doorLanding(host: Host, doorId: string) {
  for (const build of panelJob(host).builds) {
    const landing = build.landings.find((one) => one.door.id === doorId || one.door.members.some((member) => member.id === doorId));
    if (landing) return { build, landing };
    if (build.ownController.some((door) => door.id === doorId || door.members.some((member) => member.id === doorId))) throw new PanelHandError("That door's intercom is its own controller, so it takes no port.");
    if (build.wireless.some((one) => one.door.members.some((member) => member.id === doorId))) throw new PanelHandError("That door's lock talks by radio to its gateway, so it takes no port. Move the gateway (M4) instead.");
  }
  throw new PanelHandError("That door lands on no panel yet. Put an ACP on the plan first.");
}

/**
 * An intercom door that is its own controller (TD33, TD53) takes a port only when he pins one: its relay then runs into
 * the panel (Haledon Municipal, hub job 98 gap 3: D-1-02's TD33 on ACP-1-03 port 2).
 */
export function ownControllerDoor(host: Host, doorId: string) {
  for (const build of panelJob(host).builds) {
    const door = build.ownController.find((one) => one.id === doorId || one.members.some((member) => member.id === doorId));
    if (door) return { build, landing: { door, pimBus: undefined, aux: undefined } };
  }
  return null;
}

function setPort(host: Host, action: Extract<PanelHandAction, { type: "setPanelPort" }>): Host {
  const { build, landing } = ownControllerDoor(host, action.doorId) ?? doorLanding(host, action.doorId);
  const key = panelPortKey(build.panel.device.id, landing.door.id);
  if (action.board === null) return withOverride(host, key, undefined);
  if (landing.pimBus !== undefined && !landing.aux && (build.family === "mercury" || build.family === "ipro")) return setBusPort(host, build, landing.door, key, action);
  if (landing.pimBus !== undefined || landing.aux) throw new PanelHandError(`${landing.door.name} has a ${gatewayModel(landing.door)} on the RS-485 chain. Plot places it on the chain, so it takes no port of its own.`);
  const letter = action.board.trim().toUpperCase();
  const board = build.boards.find((one) => one.position === letter);
  const letters = build.boards.filter((one) => one.product.doors > 0).map((one) => one.position);
  if (!board) throw new PanelHandError(`${build.panel.tag} has ${letters.length === 1 ? "board" : "boards"} ${listed(letters)}. Pick one of them.`);
  const reserved = build.landings.some((one) => one.board === board && one.pimBus !== undefined && !one.aux);
  const port = action.port ?? 0;
  if (reserved && port === 1) throw new PanelHandError(`${board.product.portWord} 1 on board ${letter} carries the wireless lock gateway chain. Pick ${portsOf(board, true)}.`);
  if (!Number.isInteger(port) || port < 1 || port > board.product.doors) throw new PanelHandError(`Board ${letter} is ${/^[AEFHILMNORSX]/.test(board.product.model) ? "an" : "a"} ${board.product.model}. It has ${portsOf(board, reserved)}.`);
  return withOverride(host, key, { board: letter, port }, action.by);
}

/**
 * A gateway on a Mercury controller's RS-485: the reader port he names carries its bus, so one controller runs two buses,
 * one a reader port (Allegion: up to 8 PIM400-485s on each RS-485 port; East Rockaway HS, blind test 3 job 02 gap 3).
 */
function setBusPort(host: Host, build: PanelBuild, door: PanelBuild["landings"][number]["door"], key: string, action: Extract<PanelHandAction, { type: "setPanelPort" }>): Host {
  const letter = action.board!.trim().toUpperCase();
  const controllers = build.boards.filter((one) => MERCURY_CONTROLLER.test(one.product.model));
  const board = controllers.find((one) => one.position === letter);
  if (!board) throw new PanelHandError(`A gateway bus runs on a controller's reader port. On ${build.panel.tag} that is board ${listed(controllers.map((one) => one.position))}.`);
  const port = action.port ?? 0;
  if (!Number.isInteger(port) || port < 1 || port > board.product.doors) throw new PanelHandError(`Board ${letter} is ${/^[AEFHILMNORSX]/.test(board.product.model) ? "an" : "a"} ${board.product.model}. It has ${portsOf(board, false)}.`);
  const holder = build.landings.find((one) => one.board === board && one.port === port && one.pimBus === undefined && !one.input && one.door.id !== door.id);
  if (holder) throw new PanelHandError(`${board.product.portWord} ${port} on board ${letter} has ${holder.door.name}. Move it first, or pick another port.`);
  return withOverride(host, key, { board: letter, port }, action.by);
}

function setSupply(host: Host, action: Extract<PanelHandAction, { type: "setPanelSupply" }>): Host {
  const build = buildOf(host, action.panelId);
  const sfx = tagSuffix(build.panel.tag);
  const want = action.supply.trim().toUpperCase();
  const supply = build.supplies.find((one) => one.tag.toUpperCase() === want || supplyStem(one.tag, sfx).toUpperCase() === want);
  // A supply he took off ("none") is not in the build: --plot puts it back.
  const offKey = panelSupplyKey(build.panel.device.id, want);
  if (!supply && !action.model?.trim() && offKey in overridesOf(host)) return withOverride(host, offKey, undefined, action.by);
  if (!supply) {
    const have = build.supplies.map((one) => supplyStem(one.tag, sfx));
    throw new PanelHandError(have.length ? `${build.panel.tag} has ${listed(have)}. Pick one of them.` : `${build.panel.tag} has no power supply to change.`);
  }
  const key = panelSupplyKey(build.panel.device.id, supplyStem(supply.tag, sfx));
  const model = action.model?.trim() ?? "";
  if (!model) return withOverride(host, key, undefined);
  if (/^none$/i.test(model)) return withOverride(host, key, "none", action.by);
  const product = supplyByModel(model);
  if (!product) throw new PanelHandError(`Plot doesn't know the supply ${model}. It knows ${listed([...new Set(SUPPLY_CHOICES.map((one) => one.model))])}.`);
  // His pick of Plot's own model is no change: it follows Plot again.
  return withOverride(host, key, product.model === (supply.plot ?? supply.product).model ? undefined : product.model, action.by);
}

function setBoard(host: Host, action: Extract<PanelHandAction, { type: "setPanelBoard" }>): Host {
  const build = buildOf(host, action.panelId);
  const id = build.panel.device.id;
  const letter = action.position.trim().toUpperCase();
  const shown = build.boards.find((one) => one.position === letter);
  const hidden = (build.hiddenBoards ?? []).find((one) => one.position === letter);
  if (!shown && !hidden) throw new PanelHandError(`${build.panel.tag} has no board ${letter}. It has ${listed([...build.boards, ...(build.hiddenBoards ?? [])].map((one) => one.position).sort())}.`);
  if (!action.hidden) return withOverride(host, panelBoardKey(id, letter), undefined);
  if (shown?.added) return dropAdded(host, build, shown, action.by);
  if (!shown) return host;
  if (build.boards.filter((one) => one.product.doors > 0).length <= 1 && shown.product.doors > 0) throw new PanelHandError(`${build.panel.tag} needs at least one board for its doors. Add another board first.`);
  return withOverride(host, panelBoardKey(id, letter), true, action.by);
}

function dropAdded(host: Host, build: PanelBuild, board: PlacedBoard, by?: OverrideBy): Host {
  const id = build.panel.device.id;
  const added = [...panelHandOf(host, id).added];
  const index = [...build.boards, ...(build.hiddenBoards ?? [])].filter((one) => one.added && one.position < board.position).length;
  added.splice(index, 1);
  return withOverride(host, panelAddedKey(id), added.length > 0 ? added : undefined, by);
}

function addBoard(host: Host, action: Extract<PanelHandAction, { type: "addPanelBoard" }>): Host {
  // An existing panel: Plot draws none of its boards, but a new board hung on its bus is bought and takes this job's doors.
  const kept = panelJob(host).existing.find((one) => one.panel.device.id === action.panelId || one.panel.tag.toUpperCase() === action.panelId.trim().toUpperCase());
  if (kept) {
    const family = existingFamily(kept.panel, kept.doors);
    const board = boardByModel(family, action.model);
    const choices = boardChoices(family).map((one) => one.model);
    if (!board) throw new PanelHandError(choices.length ? `${kept.panel.tag} takes ${listed(choices)}. Pick one of them.` : `${kept.panel.tag} is a LENS cabinet. Plot draws no boards in it yet.`);
    return withOverride(host, panelAddedKey(kept.panel.device.id), [...panelHandOf(host, kept.panel.device.id).added, board.model], action.by);
  }
  const build = buildOf(host, action.panelId);
  const board = boardByModel(build.family, action.model);
  const choices = boardChoices(build.family).map((one) => one.model);
  if (!board) throw new PanelHandError(choices.length ? `${build.panel.tag} takes ${listed(choices)}. Pick one of them.` : `${build.panel.tag} is a LENS cabinet. Plot draws no boards in it yet.`);
  const id = build.panel.device.id;
  return withOverride(host, panelAddedKey(id), [...panelHandOf(host, id).added, board.model], action.by);
}

function setEnclosure(host: Host, action: Extract<PanelHandAction, { type: "setPanelEnclosure" }>): Host {
  const build = buildOf(host, action.panelId);
  const key = panelEnclosureKey(build.panel.device.id);
  const model = action.model?.trim() ?? "";
  if (!model || /^plot$/i.test(model)) return withOverride(host, key, undefined);
  const choices = enclosureChoices(build.family);
  if (choices.length === 0) throw new PanelHandError(`${build.panel.tag} is a ${build.family === "verkada" ? "Verkada panel: each controller comes in its own box" : "panel whose enclosure Plot picks from its boards"}, so it takes no enclosure pick.`);
  const enclosure = enclosureByModel(build.family, model);
  if (!enclosure) throw new PanelHandError(`Plot doesn't know the enclosure ${model} for ${build.panel.tag}. It takes ${listed(choices.map(enclosureWords))}.`);
  return withOverride(host, key, enclosure.model, action.by);
}

function setBattery(host: Host, action: Extract<PanelHandAction, { type: "setPanelBattery" }>): Host {
  const build = buildOf(host, action.panelId);
  const key = panelBatteryKey(build.panel.device.id);
  const was: BatteryPick = panelHandOf(host, build.panel.device.id).battery ?? {};
  const part = action.part === undefined ? was.part : action.part?.trim() || undefined;
  const count = action.count === undefined ? was.count : action.count ?? undefined;
  if (part !== undefined && !/^plot$/i.test(part) && !batteryOf(part)) throw new PanelHandError(`Plot can't read the battery ${part}. Give its volts and amp hours, with its maker and part if you know them, like "12V 5Ah" or "Power-Sonic PS-1250 12V 5Ah".`);
  if (count !== undefined && (!Number.isInteger(count) || count < 0 || count > 99)) throw new PanelHandError("Give the number of batteries as a whole number from 0 to 99.");
  const keep = part !== undefined && !/^plot$/i.test(part) ? part : undefined;
  const next = { ...(keep !== undefined ? { part: keep } : {}), ...(count !== undefined ? { count } : {}) };
  return withOverride(host, key, Object.keys(next).length > 0 ? next : undefined, action.by);
}

export function applyPanelHandAction<H extends Host>(host: H, action: PanelHandAction): H {
  const before = overridesOf(host);
  const next = (() => {
    switch (action.type) {
      case "setPanelPort":
        return setPort(host, action);
      case "setPanelSupply":
        return setSupply(host, action);
      case "setPanelBoard":
        return setBoard(host, action);
      case "addPanelBoard":
        return addBoard(host, action);
      case "setPanelEnclosure":
        return setEnclosure(host, action);
      case "setPanelBattery":
        return setBattery(host, action);
    }
  })() as H;
  return overridesOf(next) === before ? host : next;
}
