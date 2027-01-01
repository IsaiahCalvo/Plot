import { drawingNumber, viewportBoxInches } from "../document/sheet.ts";
import { applyAction, type PlotAction, type PlotDocument } from "../document/model.ts";
import { closetNameIn, closetPlanOf } from "../document/closets.ts";
import { isMainCloset } from "../document/site-split.ts";
import { NO_HOME_CLOSET } from "../document/device.ts";
import { closetNetworkBy } from "../document/closet-network.ts";
import { deviceBuilding, deviceHome, type HomeHost } from "../document/closet-homes.ts";
import { closetSpotsOf, closetTagPoint, isClosetKind, type Closet } from "../document/links/types.ts";
import type { NetworkBy, WallKind } from "../document/wall-fields/closets.ts";
import { SWITCH_MAKERS, type RackChoice, type SwitchMaker } from "../document/wall-fields/catalog.ts";
import { CHOICE_PROPS, choiceResetActions, closetChoiceOf, type ChoiceProp } from "../document/wall-fields/closet-choices.ts";
import { ArgsError, arg, bool, flag, flags, need, num, floorFlag, type Args } from "./args.ts";
import { closetName, findClosetRef, findPlanSheetRef, findSheetRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { clearClosetLabel, closetSpotPt, closetSpotSize, riserSpotText } from "../document/closet-spot.ts";
import { landAllPlan, landAllPlans, portsWithoutCable } from "../document/land-all.ts";
import { AMP_AREA_RULE, AMP_SIZING_RULE, closetAmps, PURVIS_AMP_RULE } from "../document/systems/paging-amp-sizing.ts";
import { wallFieldPlan } from "../document/wall-fields/columns.ts";
import { parsePair } from "./refs.ts";
import { pictureOf } from "./commands-attachment.ts";
import { wallPhotoOf } from "../document/wall-fields/wall-photo.ts";
import { backboneChangeWords, backboneRuleWords } from "../document/backbone-rule.ts";
import { pagingBackupKit } from "../document/systems/paging-backup.ts";
import { addBoxActions } from "../document/wall-fields/gear-add.ts";
import { closetBoxes } from "../document/wall-fields/gear-actions.ts";
import { gearOfCloset } from "./commands-gear.ts";
import { patchPanelActions } from "./closet-patch-panels.ts";

/**
 * Closets (MDF, IDF 2): the rooms a job's cables run home to. Named the way
 * the riser prints them. Adding, changing and deleting go through
 * model-linking's closet actions, so the riser's names, checks and default
 * backbones apply (closet-apply.ts).
 */

/**
 * "34 of 48": switch ports the closet's drops take against the ports of the switches Plot drew, so the 48-port pick
 * shows why (Stepping Stone, hub job 152 gap 2).
 */
/**
 * A closet on the owner's network lists the owner's rack (by others) and still buys a 10U cabinet for its amplifiers,
 * as EDC buys one at Amity (PAGING Bethany p3) where no rack of the owner's was said to have room. Only `closet wall
 * --rack existing` puts them in the owner's rack (Eastern Regional HS's calculator: no MA-EWR-10-17SD). Simon & Schuster
 * round 3 (blind test set 3, job 03 bug 4) saw both on IDF 1 and could not tell which to keep, so the reply says how.
 */
function withCabinetNote<T extends { closet: string; notes: readonly string[] }>(doc: PlotDocument, job: string, one: T): T {
  let id: string;
  try {
    id = findClosetRef(doc, one.closet).id;
  } catch {
    return one;
  }
  const gear = wallFieldPlan(doc as never).gear.find((g) => g.closet.key === id);
  const boxes = gear ? [...gear.wall, ...(gear.rack?.items ?? [])] : [];
  const ownersRack = boxes.some((box) => box.kind === "rack" && box.byOthers);
  if (!ownersRack || !boxes.some((box) => box.id.startsWith("NQ-CAB-"))) return one;
  const q = (text: string): string => (/[\s,"]/.test(text) ? `"${text}"` : text);
  const note = `${one.closet} lists the owner's rack and buys a 10U cabinet for its amplifiers. If the owner's rack has room for them, run plot closet wall ${q(job)} ${q(one.closet)} --rack existing and Plot buys no cabinet.`;
  return { ...one, notes: [...one.notes, note] };
}

function switchPortsOf(document: PlotDocument, closetId: string): { switchPorts?: string } {
  const g = wallFieldPlan(document as never).gear.find((one) => one.closet.key === closetId);
  const switches = g ? [...g.wall, ...(g.rack?.items ?? [])].filter((item) => item.kind === "networkSwitch") : [];
  if (!switches.length) return {};
  const ports = switches.reduce((n, item) => n + Number(/(\d+)\s*P\b/.exec(item.label)?.[1] ?? /\b(\d+)G\b/.exec(item.description)?.[1] ?? 0), 0);
  const used = switches.reduce((n, item) => n + item.lands.length, 0);
  return ports ? { switchPorts: `${used} of ${ports} used on ${switches.length} switch${switches.length === 1 ? "" : "es"}` } : {};
}

/** The words for each `closet wall --switches` choice, as a switch's maker prints. */
const SWITCH_MAKER_WORDS: Readonly<Record<string, RegExp>> = { aruba: /aruba/i, meraki: /meraki/i, eagleeye: /eagle\s*eye/i };

/**
 * Who makes the closet's switches, as its pages print them: the `--switches` choice when they print that maker, "owner's"
 * when they print as the owner's with no maker, else the makers printed, like "Altronix" in an outdoor enclosure.
 * It said "aruba" for every closet whose switch prints as the owner's (Bellmawr, blind test 1 job 02, round 11).
 */
function switchesPrinted(document: PlotDocument, closetId: string, choice: string): string {
  const g = wallFieldPlan(document as never).gear.find((one) => one.closet.key === closetId);
  const switches = g ? [...g.wall, ...(g.rack?.items ?? [])].filter((item) => item.kind === "networkSwitch") : [];
  if (!switches.length) return choice;
  const makers = [...new Set(switches.map((item) => item.maker.trim()).filter(Boolean))];
  if (makers.length === 0) return switches.every((item) => item.byOthers) ? "owner's" : "no maker";
  const words = SWITCH_MAKER_WORDS[choice];
  if (words && makers.every((maker) => words.test(maker))) return choice;
  return makers.join(", ");
}

export function closetList(document: PlotDocument) {
  const plan = closetPlanOf(document);
  const homed = new Map<string, number>();
  for (const device of document.devices) {
    const home = deviceHome(document as unknown as HomeHost, device);
    if (home) homed.set(home.closet.id, (homed.get(home.closet.id) ?? 0) + 1);
  }
  const byId = new Map((document.closets ?? []).map((closet) => [closet.id, closet]));
  return {
    closets: (document.closets ?? []).map((closet) => ({
      closet: closetName(closet),
      id: closet.id,
      name: closet.name,
      room: closet.room,
      floor: closet.buildingFloor,
      building: closet.building ?? "",
      contents: plan.closets.find((item) => item.id === closet.id)?.contents ?? [],
      main: isMainCloset(document, plan, { id: closet.id, building: plan.closets.find((item) => item.id === closet.id)?.building ?? closet.building ?? "" }),
      devices: homed.get(closet.id) ?? 0,
      wall: closetChoiceOf(document, closet.id)?.wall ?? "new",
      rack: closetChoiceOf(document, closet.id)?.rack ?? "auto",
      network: closetNetworkBy(document, closet.id),
      place: closet.verify ? "unknown" : closet.assumed ? "assumed" : "known",
      switches: switchesPrinted(document, closet.id, closetChoiceOf(document, closet.id)?.switchMaker ?? "aruba"),
      ...switchPortsOf(document, closet.id),
      ...(backboneText(document, closet.id) ? { backbone: backboneText(document, closet.id) } : {}),
      // Which of the four he set by hand; the rest are Plot's (plot override list shows them too).
      yourChoices: CHOICE_PROPS.filter((prop) => closetChoiceOf(document, closet.id)?.[prop === "switches" ? "switchMaker" : prop] !== undefined),
    })),
    floorRules: plan.floorRules.map((rule) => ({ floor: rule.buildingFloor, building: rule.building, closet: byId.get(rule.closetId) ? closetName(byId.get(rule.closetId)!) : rule.closetId })),
  };
}

function floorOf(args: Args, required: boolean): number | undefined {
  const floor = floorFlag(args);
  if (floor === undefined && required) throw new ArgsError("Give --floor (the building floor, like 2)");
  return floor;
}

/** The facts `closet add` and `closet edit` write. */
function closetPatch(args: Args): Partial<Omit<Closet, "id">> {
  const patch: { -readonly [K in keyof Omit<Closet, "id">]?: Closet[K] } = {};
  const name = flag(args, "name");
  if (name !== undefined) patch.name = name;
  const room = flag(args, "room");
  if (room !== undefined) patch.room = room;
  const floor = floorOf(args, false);
  if (floor !== undefined) patch.buildingFloor = floor;
  const building = flag(args, "building");
  if (building !== undefined) patch.building = building;
  if (flag(args, "contents") !== undefined) patch.contents = flags(args, "contents");
  const kind = flag(args, "kind")?.trim().toLowerCase();
  if (kind !== undefined) {
    if (!isClosetKind(kind)) throw new ArgsError(`--kind is room, pole or outdoor, not "${flag(args, "kind")}"`);
    patch.kind = kind;
  }
  const verify = flag(args, "verify")?.trim().toLowerCase();
  if (verify !== undefined) {
    if (!/^(|on|off|yes|no|true|false)$/.test(verify)) throw new ArgsError(`--verify is on or off, not "${flag(args, "verify")}"`);
    // Off clears the mark: the patch carries the key with no value, and the closet is saved without it.
    (patch as { verify?: true | undefined }).verify = /^(off|no|false)$/.test(verify) ? undefined : true;
  }
  // --place: known, assumed (the room is a guess, EDC's "Assumption Per Seo") or unknown (verify in field), KAL-714.
  const place = flag(args, "place")?.trim().toLowerCase();
  if (place !== undefined) {
    if (verify !== undefined) throw new ArgsError("Give --place or --verify, not both. --place unknown is --verify on.");
    if (!/^(known|assumed|unknown)$/.test(place)) throw new ArgsError(`--place is known, assumed or unknown, not "${flag(args, "place")}"`);
    const out = patch as { verify?: true | undefined; assumed?: true | undefined };
    out.verify = place === "unknown" ? true : undefined;
    out.assumed = place === "assumed" ? true : undefined;
  }
  return patch;
}

const WALLS: readonly WallKind[] = ["new", "existing"];

/** What `closet add` says about the new closet's backbone: the rule that picked it, or his choice. */
function backboneNotes(document: PlotDocument, closetId: string, asked: string | undefined): string[] {
  const closet = (document.closets ?? []).find((item) => item.id === closetId);
  if (!closet) return [];
  const plan = closetPlanOf(document);
  const mine = plan.backbones.filter((item) => item.fromClosetId === closetId);
  if (mine.length === 0) {
    if (plan.mainId === closetId) return [`${closet.name} is the main closet, so it has no backbone of its own.`];
    if (asked === "none") return [`${closet.name} has no backbone, as you asked.`];
    return [`${closet.name} has no backbone: its building is a separate site (plot riser sites). Add one with: plot riser backbone add`];
  }
  return mine.map((item) => {
    const words = backboneRuleWords(document, item);
    if (words) return `${words}. ${backboneChangeWords(closet.name)}`;
    return `${closet.name}'s backbone is ${item.existing ? "Existing (By Others)" : "new"}, as you asked.`;
  });
}

/** One line a closet for `closet list`: its backbone, and why Plot picked it. */
function backboneText(document: PlotDocument, closetId: string): string | undefined {
  const mine = closetPlanOf(document).backbones.filter((item) => item.fromClosetId === closetId);
  if (mine.length === 0) return undefined;
  return mine.map((item) => backboneRuleWords(document, item) ?? `${item.existing ? "Existing (By Others)" : "New"}, your choice`).join("; ");
}
const NETWORKS: readonly NetworkBy[] = ["edc", "others"];
/** --network contractor is yours; edc, the word older scripts use, still works (KAL-612 fix 168: Plot is sold to any contractor). */
const networkWord = (text: string | undefined): string | undefined => (text?.trim().toLowerCase() === "contractor" ? "edc" : text);
/** The --rack word as a choice: "8U" and "8" are the 8U wall rack (saved as "6"), "18-floor" is "18f". */
function rackWord(text: string | undefined): string | undefined {
  const word = text?.toLowerCase().trim().replace(/u$/, "").replace(/^18u?[- ]?(floor|f|wheels)$/, "18f");
  // 6 buys a true 6U, the Echogear EGAV-PRE6U600D EDC's camera calculator buys ("ECHOGEAR 6U Compact Wall Rack",
  // Hillsdale Memorial Park, Verkada Calculator 3.7 row 46); 8 buys Middle Atlantic's 8U EWR-8-17SD, which a saved "6" still is.
  return word === "8" ? "6" : word === "6" ? "6e" : word;
}

const RACKS: readonly RackChoice[] = ["auto", "3", "4", "6", "6e", "10", "12", "16", "18", "18f", "25", "42", "45", "existing", "none"];

export const CLOSET_COMMANDS: Command[] = [
  { name: "closet list", usage: "plot closet list <job>", summary: "Every closet (MDF, IDF 2): room, floor, building, contents, main, how many Devices run there, and the floor rules.", run: (ctx, args) => read(ctx, args, closetList) },
  {
    name: "closet add",
    usage: 'plot closet add <job> --floor 2 [--name "IDF 2"] [--room 2-14] [--building Gym] [--kind room|pole|outdoor] [--contents "PP (C6),SW (By Others)"] [--verify on] [--place assumed|unknown] [--wall new|existing] [--backbone none|existing|new]',
    summary: "Add a closet. --kind pole or outdoor makes it a pole or outdoor enclosure: Section G draws the enclosure with its switch, surge protectors and power, and the Enclosure Schedule lists it. An outdoor enclosure is an Altronix NEMA 4 box, a WP3, or a WP5 when its boards don't fit a WP3, with as many hardened switches as its drops need until you name the model: the NetWaySP8WP (eight PoE+ ports), or the NetWay5BTQ (four 802.3bt ports) when a camera there needs 802.3bt, such as a multisensor; one Altronix POE360 supply for each 360 W of port budget, and past four drops a 1500 VA UPS for each 10 A it draws, which stands indoors and feeds the box. A pole camera whose detail draws its surge protector at the pole buys it there, not in the enclosure. With no --name it takes the next: MDF first, then IDF 1, IDF 2. A new IDF gets a backbone to the MDF: one CAT6 (A1) in the same building, 6-strand OM3 fiber (N1) from another building. --backbone none adds no backbone (a closet that is already there, on a job that pulls no uplink); --backbone existing draws the owner's cable, Existing (By Others), and buys none. With no --backbone Plot picks by the closet's wall: an existing wall (--wall existing, or later with closet wall) is already on the owner's network, so its backbone is Existing (By Others); a new wall gets the new cable above. The reply says which rule picked it.",
    run: (ctx, args) => {
      const patch = closetPatch(args);
      // --backbone none: the sources show no uplink (an existing closet on an upgrade job). existing: the owner's
      // cable is already there. Alpine gap 2 and Manchester gap 16: each new closet's backbone had to be removed.
      const backbone = flag(args, "backbone")?.trim().toLowerCase();
      if (backbone !== undefined && !["none", "existing", "new"].includes(backbone)) throw new ArgsError("--backbone takes none, existing or new");
      const wall = flag(args, "wall")?.trim().toLowerCase();
      if (wall !== undefined && !WALLS.includes(wall as WallKind)) throw new ArgsError(`--wall is new or existing, not "${flag(args, "wall")}"`);
      const id = `closet-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const add: PlotAction = { type: "addCloset", closet: { ...patch, id, buildingFloor: floorOf(args, true)! } };
      // --wall existing in the same step: the backbone rule then reads it (an existing closet is on the owner's network).
      const setWall: PlotAction[] = wall ? [{ type: "setClosetSetting", closetKey: id, by: "cli", wall: wall as WallKind }] : [];
      const result = write(ctx, args, (doc) => {
        if (backbone === undefined) return [add, ...setWall];
        // Only a closet that gets one: the first closet is the main one and has no backbone.
        const made = closetPlanOf(applyAction({ document: doc, action: add })).backbones.some((item) => item.id === `backbone-${id}`);
        const mine: PlotAction[] = !made ? [] : backbone === "none" ? [{ type: "deleteBackbone", backboneId: `backbone-${id}` }] : [{ type: "editBackbone", backboneId: `backbone-${id}`, existing: backbone === "existing" }];
        return [add, ...setWall, ...mine];
      });
      if (bool(args, "dry-run")) return result;
      // Say which rule picked the backbone, so he can see it and change it (Alpine gap 2, Manchester phase 3 gap 16, Hazlet gap 3).
      const notes = read(ctx, args, (doc) => backboneNotes(doc, id, backbone));
      return notes.length ? { ...result, notes } : result;
    },
  },
  {
    name: "closet edit",
    usage: 'plot closet edit <job> <closet> [--name "IDF 3"] [--room 3-02] [--floor 3] [--building Gym] [--kind room|pole|outdoor] [--contents "PP (C6)"] [--verify on|off] [--place known|assumed|unknown] [--backbone none|existing|new]',
    summary: "Change a closet's name, room, floor, building, kind (a room, a pole enclosure or an outdoor enclosure) or what the riser prints inside it. A new --building moves the closet to that building on the riser, and a backbone still on Plot's pick follows the uplink rule again (fiber between buildings, CAT6 in one). --place assumed marks a room that is a guess,: the riser says assumed and the Pending RFI Log asks to confirm it; --place unknown is --verify on, and the Log asks for the room; --place known clears both.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const closet = findClosetRef(doc, arg(args, 1, 'the closet, like MDF or "IDF 2"'));
        const patch = closetPatch(args);
        // --backbone none|existing on a closet already in the job: its backbones go, or read Existing (By Others).
        const backbone = flag(args, "backbone")?.trim().toLowerCase();
        if (backbone !== undefined && backbone !== "none" && backbone !== "existing" && backbone !== "new") throw new ArgsError("--backbone takes none, existing or new. Add one with: plot riser backbone add");
        const mine = backbone === undefined ? [] : closetPlanOf(doc).backbones.filter((item) => item.fromClosetId === closet.id);
        if (backbone !== undefined && mine.length === 0 && Object.keys(patch).length === 0) throw new ArgsError(`No backbone leaves ${closet.name}. See them with: plot riser show`);
        if (backbone === undefined && Object.keys(patch).length === 0) throw new ArgsError("Say what to change: --name, --room, --floor, --building, --kind, --contents, --verify, --place or --backbone");
        return [
          ...(Object.keys(patch).length ? [{ type: "editCloset", closetId: closet.id, patch } as PlotAction] : []),
          // new: EDC pulls it, and it is his choice now, off Plot's rule.
          ...mine.map((item) => (backbone === "none" ? ({ type: "deleteBackbone", backboneId: item.id } as PlotAction) : ({ type: "editBackbone", backboneId: item.id, existing: backbone === "existing" } as PlotAction))),
        ];
      }),
  },
  {
    name: "closet delete",
    usage: "plot closet delete <job> <closet>",
    summary: "Delete a closet. Its Devices run to the next closet by the floor rule; its backbones move to the main closet.",
    run: (ctx, args) => write(ctx, args, (doc) => [{ type: "deleteCloset", closetId: findClosetRef(doc, arg(args, 1, "the closet")).id }]),
  },
  {
    name: "closet floor-rule",
    usage: 'plot closet floor-rule <job> --floor 2 --closet "IDF 1"|none [--building Gym]',
    summary: "Send every Device on a floor to one closet, or none to go back to the nearest closet.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const want = need(args, "closet", "the closet, or none");
        const closetId = /^none$/i.test(want) ? null : findClosetRef(doc, want).id;
        const building = flag(args, "building");
        return [{ type: "setFloorRule", buildingFloor: floorOf(args, true)!, closetId, ...(building !== undefined ? { building } : {}) }];
      }),
  },
  {
    name: "closet wall",
    usage: "plot closet wall <job> <closet> [--wall new|existing] [--network contractor|others] [--switches aruba|meraki|eagleeye] [--rack auto|4|6|8|10|12|18|25|42|45|existing|none] [--plot wall,network,rack,switches|all]  |  plot closet wall <job> <closet>|all --patch-panels others|contractor",
    summary: "For the wall field (Section G): a new plywood wall or an existing one, who furnishes the network gear, who makes the switches (HPE Aruba, Cisco Meraki or Eagle Eye Networks), and the rack (auto: Plot sizes it; 3U or 4U (a VPM-3 or VPM-4 vertical panel mount, for one switch and its patch panel), 6 (Echogear EGAV-PRE6U600D), 8 (Middle Atlantic EWR-8-17SD), 10 (Middle Atlantic EWR-10-17SD), 12 or 18U on the wall; 18f, an 18U floor rack on wheels; 25 or 42U floor cabinets; the existing rack, by others; or none: no rack, the switch and the rest hang on the wall). --plot puts Plot's choice back for the ones named. Each choice is a hand change: plot override list shows it. One box: plot gear set. A rack by its part number: plot gear set <job> <closet> RACK-1-01 --model EWR-10-17SD (any catalog rack). A wall rack set on the floor for now: plot gear set <job> <closet> RACK-1-01 --stand floor. --patch-panels others says the owner has the patch panels in a closet on the owner's network (all: every such closet): the riser prints PP (By Others), and the Bill of Materials buys no patch panel or cable manager there while you still pull the CAT6; contractor gives them back to you.",
    run: (ctx, args) => {
      // The owner's patch panels (closet-patch-panels.ts): one closet, or all of them, in one step.
      const patchPanels = flag(args, "patch-panels");
      if (patchPanels !== undefined) {
        if (["wall", "network", "switches", "rack", "plot"].some((name) => flag(args, name) !== undefined)) throw new ArgsError("Give --patch-panels on its own, then the other changes in a second command.");
        return write(ctx, args, (doc) => patchPanelActions(doc, arg(args, 1, "the closet, or all"), patchPanels === "true" ? "" : patchPanels));
      }
      const result = write(ctx, args, (doc) => {
        const ref = arg(args, 1, "the closet");
        // With no closets yet, the wall fields key a closet by its room words.
        const closetKey = (doc.closets ?? []).length ? findClosetRef(doc, ref).id : ref;
        const wall = flag(args, "wall");
        const network = networkWord(flag(args, "network"));
        const switches = flag(args, "switches")?.toLowerCase();
        // "8" is the small EWR-8 wall rack, kept as "6" in saved jobs; "18f" (or 18-floor) is the 18U floor rack on wheels.
        const rack = rackWord(flag(args, "rack"));
        const plot = flag(args, "plot")?.toLowerCase();
        if (wall === undefined && network === undefined && switches === undefined && rack === undefined && plot === undefined) throw new ArgsError("Say what to change: --wall new|existing, --network contractor|others, --switches aruba|meraki|eagleeye, --rack auto|8|10|12|16|18|18f|25|42|45|existing|none, or --plot wall,network,rack,switches|all");
        const back = plot === undefined ? [] : plot === "all" || plot === "true" ? [...CHOICE_PROPS] : plot.split(",").map((one) => one.trim());
        const bad = back.find((one) => !(CHOICE_PROPS as readonly string[]).includes(one));
        if (bad !== undefined) throw new ArgsError(`--plot takes wall, network, rack, switches or all, not "${bad}"`);
        if (rack !== undefined && !RACKS.includes(rack as RackChoice)) throw new ArgsError(`--rack is auto, 6, 8, 12, 18 (wall racks), 18f (18U floor rack on wheels), 25, 42 (floor cabinets), existing or none, not "${flag(args, "rack")}". Plot also takes 10 and 16, the 10U and 16U wall racks.`);
        if (switches !== undefined && !SWITCH_MAKERS.includes(switches as SwitchMaker)) throw new ArgsError(`--switches is aruba, meraki or eagleeye, not "${switches}"`);
        if (wall !== undefined && !WALLS.includes(wall as WallKind)) throw new ArgsError(`--wall is new or existing, not "${wall}"`);
        if (network !== undefined && !NETWORKS.includes(network as NetworkBy)) throw new ArgsError(`--network is contractor or others, not "${network}"`);
        const set: PlotAction[] = wall === undefined && network === undefined && switches === undefined && rack === undefined ? [] : [{ type: "setClosetSetting", closetKey, by: "cli", ...(wall ? { wall: wall as WallKind } : {}), ...(network ? { network: network as NetworkBy, typed: true as const } : {}), ...(switches ? { switchMaker: switches as SwitchMaker } : {}), ...(rack ? { rack: rack as RackChoice } : {}) }];
        const reset = back.flatMap((prop) => choiceResetActions(doc, closetKey, prop as ChoiceProp)) as PlotAction[];
        if (back.length > 0 && reset.length === 0 && set.length === 0) throw new ArgsError(`${ref} already uses Plot's choice for ${back.join(", ")}. Nothing changed.`);
        return [...set, ...reset];
      });
      // --rack 6 buys the Echogear 6U: say so, and how to get the Middle Atlantic EWR the scopes name.
      if (rackWord(flag(args, "rack")) !== "6e" || bool(args, "dry-run")) return result;
      return { ...result, notes: ["Plot buys Echogear's 6U wall rack, the EGAV-PRE6U600D. Middle Atlantic makes no 6U closed wall rack: for its 8U EWR-8-17SD, give --rack 8; for the 10U EWR-10-17SD, --rack 10."] };
    },
  },
  {
    name: "closet photo",
    usage: 'plot closet photo <job> <closet> [--file /full/path/wall.jpg] [--scale ax,ay,bx,by,inches] [--area x,y,w,h | --area all] [--box "Electrical panel LP-1:x,y,w,h"]... [--clear-boxes] | --remove',
    summary: "An existing closet wall traced from a photo taken square on (KAL-499). --file sets the photo. --scale: two points on it, photo pixels, and the inches between them on the wall (48 for a plywood sheet's width). --area: the part of the wall you may use, pixels (all: the whole photo). --box: a panel already on the wall, name then pixels; give it again for each. --clear-boxes drops the boxes first. Once it has a scale, the closet's existing-conditions page draws the wall to scale, the boxes hatched (E) and the new boxes where they fit, and names any that do not. The closet's wall must be existing: plot closet wall <job> <closet> --wall existing.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const ref = arg(args, 1, "the closet");
        const closetKey = (doc.closets ?? []).length ? findClosetRef(doc, ref).id : ref;
        if (bool(args, "remove")) {
          if (!wallPhotoOf(doc, closetKey)) throw new ArgsError(`${ref} has no wall photo.`);
          return [{ type: "setWallPhoto", closetKey, photo: null }];
        }
        const had = wallPhotoOf(doc, closetKey);
        const file = flag(args, "file");
        if (!had && (file === undefined || file === "true")) throw new ArgsError(`${ref} has no wall photo yet. Give --file /full/path/wall.jpg`);
        const { kind: _kind, ...image } = file !== undefined && file !== "true" ? pictureOf(file) : had!.image;
        const numbers = (name: string, count: number, value: string): number[] => {
          const list = value.split(",").map((one) => Number(one.trim()));
          if (list.length !== count || list.some((n) => !Number.isFinite(n))) throw new ArgsError(`--${name} takes ${count} numbers split by commas, not "${value}"`);
          return list;
        };
        const scaleText = flag(args, "scale");
        const [ax, ay, bx, by, inches] = scaleText !== undefined ? numbers("scale", 5, scaleText) : [];
        const scale = scaleText !== undefined ? { ax: ax!, ay: ay!, bx: bx!, by: by!, inches: inches! } : had?.scale;
        if (scaleText !== undefined && !(inches! > 0)) throw new ArgsError("--scale's last number is the inches between the two points, more than 0");
        const areaText = flag(args, "area");
        const [x, y, w, h] = areaText !== undefined && areaText !== "all" ? numbers("area", 4, areaText) : [];
        const area = areaText === "all" ? undefined : areaText !== undefined ? { x: x!, y: y!, w: w!, h: h! } : had?.area;
        const given = (args.flags.get("box") ?? []).map((value) => {
          const at = value.lastIndexOf(":");
          if (at < 1) throw new ArgsError(`--box is "name:x,y,w,h", not "${value}"`);
          const [bx0, by0, bw, bh] = numbers("box", 4, value.slice(at + 1));
          return { name: value.slice(0, at), x: bx0!, y: by0!, w: bw!, h: bh! };
        });
        const boxes = [...(bool(args, "clear-boxes") ? [] : had?.boxes ?? []), ...given];
        return [{ type: "setWallPhoto", closetKey, photo: { image, ...(scale ? { scale } : {}), ...(area ? { area } : {}), boxes } }];
      }),
  },
  {
    name: "closet spot",
    usage: "plot closet spot <job> <closet> --sheet B01 [--at x,y] [--label x,y (the middle of the words) [--knee x,y] [--tip x,y] [--width 2.6]] [--only] [--riser] [--place known|assumed|unknown]",
    summary: 'Put the closet\'s tag, "MDF (108)", on a plan Sheet, as the closet card\'s Show on plan does: centered on --at (Viewport inches, inside the plan frame: a spot off the Sheet is refused), else in the middle of the plan. A second call on the same Sheet moves it; another Sheet gets a tag too (the site plan and the building plan both show the closet, and cables on each measure to its tag there). --only moves it to this Sheet alone. --label x,y stands the words there instead (their middle), with a leader to the closet\'s spot; with no --label, a tag set by --at on a Device\'s symbol stands its words on the nearest clear spot with a leader by itself: cables still measure to the spot, so no length changes, and the reply\'s notes say so. The leader bends once where that crosses fewer Walls than a straight line; --knee x,y sets the bend yourself. --tip x,y aims the arrow there (into the room, when the spot sits on a wall line) and cables still measure to the spot. With no --at, the tag already on the Sheet keeps its spot (and with nothing else asked nothing changes: the command stops with an error that says where the spot is). A drawn cable route that ends on the spot follows a moved spot. With --label, --width 2.6 makes the box of the words that wide, so a long name wraps to two lines. --riser on a plan of another floor of the closet\'s building marks where the riser passes: the tag reads "RISER DOWN TO IDF 1 (108)", routes on that floor end there, and their cables add 14 ft a floor to the closet. A closet whose place is unknown turns assumed when its tag goes on a plan: the tag marks a guess, so cables get lengths and the Pending RFI Log asks you to confirm the room, and the reply says so. --place known says the room is confirmed; --place unknown keeps it unknown (its cables print TBD).',
    run: (ctx, args) => {
      // A tag on a plan turns an unknown closet's place known in the model (the desk's Show on plan). From here the
      // spot is a guess unless he says so: Ringwood (blind test 2 job 07) spotted four unknown MDFs and lost every
      // "Name the room" line from the Pending RFI Log with no word in the reply.
      const askedPlace = flag(args, "place")?.trim().toLowerCase();
      if (askedPlace !== undefined && !/^(known|assumed|unknown)$/.test(askedPlace)) throw new ArgsError(`--place is known, assumed or unknown, not "${flag(args, "place")}"`);
      let placeNote: string | null = null;
      let leaderNote: string | null = null;
      const placeAfter = (doc: PlotDocument, closetId: string): PlotAction[] => {
        const closet = (doc.closets ?? []).find((item) => item.id === closetId);
        if (!closet) return [];
        const was = closet.verify ? "unknown" : closet.assumed ? "assumed" : "known";
        const shared = (doc.closets ?? []).filter((item) => item.name === closet.name).length > 1;
        const named = shared && closet.building?.trim() ? `${closet.name}, ${closet.building.trim()}` : closet.name;
        const want = askedPlace ?? (was === "unknown" ? "assumed" : was);
        if (askedPlace === undefined && was === "unknown") placeNote = `${named}'s place was unknown. Its tag marks a guess now, so its place reads assumed: cables get lengths and the Pending RFI Log asks you to confirm the room. Give --place known once the room is confirmed.`;
        else if (askedPlace !== undefined && askedPlace !== was) placeNote = `${named}'s place reads ${askedPlace} now, not ${was}.`;
        // The model keeps assumed and clears verify on a placed tag, so only a change, or an unknown kept unknown, needs an edit.
        if (want === was && was !== "unknown") return [];
        return [{ type: "editCloset", closetId, patch: { verify: want === "unknown" ? true : undefined, assumed: want === "assumed" ? true : undefined } } as PlotAction];
      };
      const place = (doc: PlotDocument): PlotAction[] => [...placeTag(doc), ...placeAfter(doc, findClosetRef(doc, arg(args, 1, 'the closet, like MDF or "IDF 2"')).id)];
      const placeTag = (doc: PlotDocument): PlotAction[] => {
        const closet = findClosetRef(doc, arg(args, 1, 'the closet, like MDF or "IDF 2"'));
        const sheet = findPlanSheetRef(doc, need(args, "sheet", "the plan Sheet, like B01"), "Closet tags go");
        const where = flag(args, "at");
        const only = bool(args, "only") ? { only: true } : {};
        // --riser: the tag marks where the riser passes on another floor (Mt Vernon gap 8), "RISER DOWN TO IDF 1 (108)".
        const asked = bool(args, "riser");
        const wasRiser = closetSpotsOf(closet).some((spot) => spot.sheetId === sheet.id && spot.riser === true);
        const riser = asked || wasRiser;
        const riserFlag = asked ? { riser: true } : {};
        const size = closetSpotSize(closet, closetSpotPt(doc), riser ? riserSpotText(closet, sheet) : undefined);
        const words = flag(args, "label") !== undefined ? parsePair(flag(args, "label")!, "--label") : null;
        const bend = flag(args, "knee") !== undefined ? parsePair(flag(args, "knee")!, "--knee") : null;
        if (bend && !words) throw new Error("--knee bends a label's leader. Give --label x,y with it.");
        const tip = flag(args, "tip") !== undefined ? parsePair(flag(args, "tip")!, "--tip") : null;
        if (tip && !words) throw new Error("--tip aims a label's leader. Give --label x,y with it.");
        // --width: the words' box that narrow, so a long name wraps to two lines (hub, Hazlet: the two-line tag
        // was 2.65 in wide and the one-line label 3.8 in).
        const width = num(args, "width");
        if (width !== undefined && !(width >= 0.6)) throw new ArgsError("--width takes the label's width in Viewport inches, 0.6 or more.");
        if (width !== undefined && !words) throw new ArgsError("--width narrows a label's box. Give --label x,y with it.");
        const label = words ? { label: { xIn: words.x - (width ?? size.widthIn) / 2, yIn: words.y - size.heightIn / 2 }, ...(width !== undefined ? { labelWidthIn: width } : {}), ...(bend ? { knee: { xIn: bend.x, yIn: bend.y } } : {}), ...(tip ? { aim: { xIn: tip.x, yIn: tip.y } } : {}) } : {};
        if (!where) {
          // No new spot: a tag already on this Sheet stays put. With nothing else asked, say where it is and change nothing
          // (hub, 2026-11-12: the bare command moved South Amboy's tag to the middle of the plan).
          const tag = closetSpotsOf(closet).find((spot) => spot.sheetId === sheet.id);
          const held = tag ? closetTagPoint(sheet.shapes.find((shape) => shape.id === tag.shapeId)) : null;
          if (held && !words && !(asked && !wasRiser)) {
            const here = `${Math.round(held.xIn * 100) / 100},${Math.round(held.yIn * 100) / 100}`;
            if (!bool(args, "only") || closetSpotsOf(closet).length === 1) throw new ArgsError(`${closet.name}'s tag is on ${drawingNumber(sheet.id)} already, its spot at ${here}. Give --at x,y to move it, or --label x,y to stand the words apart. Nothing changed.`);
            return [{ type: "placeClosetSpot", closetId: closet.id, sheetId: sheet.id, at: { xIn: held.xIn - size.widthIn / 2, yIn: held.yIn - size.heightIn / 2 }, ...only }];
          }
          // A plain tag turned into a riser tag keeps its spot.
          if (held && !words) return [{ type: "placeClosetSpot", closetId: closet.id, sheetId: sheet.id, at: { xIn: held.xIn - size.widthIn / 2, yIn: held.yIn - size.heightIn / 2 }, ...only, ...riserFlag }];
          return [{ type: "placeClosetSpot", closetId: closet.id, sheetId: sheet.id, ...only, ...label, ...riserFlag }];
        }
        const center = parsePair(where, "--at");
        // A spot past the Viewport's frame prints nowhere: 37.16 across on a plan 32.6 in wide put a riser tag off the
        // Sheet (blind test set 7 job 02 bug 4, KAL-612 fixes 114).
        const frame = viewportBoxInches(sheet);
        const round = (value: number) => Math.round(value * 100) / 100;
        if (!(center.x >= 0 && center.y >= 0 && center.x <= frame.w && center.y <= frame.h)) {
          throw new ArgsError(`--at ${where} is off ${drawingNumber(sheet.id)}. Its plan runs from 0 to ${round(frame.w)} across and 0 to ${round(frame.h)} down. Nothing changed.`);
        }
        const at = { xIn: center.x - size.widthIn / 2, yIn: center.y - size.heightIn / 2 };
        // A Device's symbol under the tag: stand the words on the nearest clear spot with a leader (hub job 111 gap 7).
        // Cables still measure to the spot. --label puts them where he says instead.
        const clear = words ? null : clearClosetLabel(doc.devices, sheet, center, size);
        const dodge = clear ? { label: { xIn: clear.x - size.widthIn / 2, yIn: clear.y - size.heightIn / 2 } } : {};
        if (clear) leaderNote = `A Device's symbol sits under ${closet.name}'s spot, so its words stand beside it on a leader. Cables measure to the spot. Give --label x,y to put the words somewhere else.`;
        return [{ type: "placeClosetSpot", closetId: closet.id, sheetId: sheet.id, at, ...only, ...label, ...dodge, ...riserFlag }];
      };
      // --label here is where the words stand, not the undo step's name: the reply's label read "27.44,13.0" (Amity,
      // blind test round 4 gap 7).
      const result = write(ctx, { ...args, flags: new Map([...args.flags].filter(([name]) => name !== "label" && name !== "place")) }, place);
      const notes = ([placeNote, leaderNote] as (string | null)[]).filter((note): note is string => Boolean(note));
      return notes.length ? { ...result, notes } : result;
    },
  },
  {
    name: "closet land-all",
    usage: "plot closet land-all <job> [<closet>]",
    summary: 'Land every data cable homed to a closet that has no far end on that closet\'s switch, one free port each in tag order, as the Links pane\'s "Land all" does. A closet with no switch gets a new one, "SW-MDF". With no closet, every closet that has cables waiting.',
    run: (ctx, args) => {
      let notes: string[] = [];
      const result = write(ctx, args, (doc) => {
        const ref = args.positional[1];
        const closet = ref === undefined ? undefined : findClosetRef(doc, ref);
        const plans = closet === undefined ? landAllPlans(doc) : [landAllPlan(doc, closet)].flatMap((plan) => plan ?? []);
        // A Device with no cable gives up the port an earlier landing gave it (land-all.ts portsWithoutCable).
        const freed = portsWithoutCable(doc, closet);
        if (plans.length === 0 && freed.length === 0) throw new ArgsError(ref === undefined ? "No closet has data cables waiting for a switch port." : `No data cables homed to ${ref} wait for a switch port.`);
        notes = [...plans.flatMap((plan) => plan.note ?? []), ...freed.map(({ device, where }) => `${device.name} has no cable, so it gives up ${where}.`)];
        const frees: PlotAction[] = freed.flatMap(({ device }) => (["patchPanelPort", "switchPort", "switch"] as const).map((field) => ({ type: "editPatchingField" as const, deviceId: device.id, field, value: "" })));
        return [...frees, ...plans.map((plan) => plan.action as PlotAction)];
      }, "Land all");
      return notes.length ? { ...result, notes } : result;
    },
  },
  {
    name: "closet amps",
    usage: "plot closet amps <job> [<closet>] [--per-area]",
    summary: "Size the Nyquist amplifiers in each closet, read only: each 70 V or 25 V zone that homes there with its watts and the channel that feeds it now, the amplifiers there now, and the NQ-A G2 amplifiers the zones take by Bogen's rule (at 70 V a zone takes one bridged channel, at 25 V one single channel, and a channel carries 80% of its watts at most). A zone sits in the closet most of its speakers home to. commands lists the device set and device add lines that make the closet match; run them yourself. IP speakers and classroom stations ride no amplifier and are left out. A closet with a Purvis station alerting head end (V48) gets no Bogen amplifier: the command lists the zones on the head end, whose ARXM outputs feed them, and says how many ARXM, DRG and 250 W amplifiers it takes. With --per-area, it follows an area layout instead: the same packing, and each closet's first amplifier is at least an NQ-A4120-G2.",
    run: (ctx, args) => read(ctx, args, (doc) => {
      const ref = args.positional[1];
      const only = ref === undefined ? undefined : closetNameIn(findClosetRef(doc, ref), doc.closets ?? []);
      const perArea = args.flags.has("per-area");
      const closets = closetAmps(doc as never, args.positional[0]!, only, perArea);
      if (closets.length === 0) throw new ArgsError(ref === undefined ? "No closet has a 70 V or 25 V paging zone. Give speakers a --zone first." : `No 70 V or 25 V paging zone homes to ${ref}.`);
      const purvis = closets.some((one) => one.suggested.some((amp) => amp.model.startsWith("Purvis head end")));
      const bogen = closets.some((one) => !one.suggested.some((amp) => amp.model.startsWith("Purvis head end")));
      const rule = [...(bogen ? [perArea ? `${AMP_SIZING_RULE} ${AMP_AREA_RULE}` : AMP_SIZING_RULE] : []), ...(purvis ? [PURVIS_AMP_RULE] : [])].join(" ");
      return { rule, closets: closets.map((one) => withCabinetNote(doc, args.positional[0]!, one)) };
    }),
  },
  {
    name: "closet backup",
    usage: "plot closet backup <job> <closet>",
    summary: "Hang an analog paging backup path in the closet, for a job whose RFP asks for an analog mic or an independent failover path: Bogen TPU250 backup amplifiers, one for each line voltage on the job's zones and one more for each 200 W past that; an Altronix RB1224 transfer relay for each zone; an AL600ULACMCB 24 V supply; two RBSNTTL push-to-talk relays and a BC100 box; and a Bogen VAR1 with its PRS40C supply when a zone is the gym. Boxes already there count, so a second run adds only what is missing. The DDU250 backup mic then stays on the parts list beside a placed Nyquist phone. Undo takes it all back.",
    run: (ctx, args) => {
      const ref = arg(args, 1, 'the closet, like MDF or "IDF 1"');
      const plan = read(ctx, args, (document) => backupActions(document, args.positional[0]!, ref));
      const backup = plan.kit.map((line) => ({ box: line.id, qty: line.qty, why: line.why }));
      if (plan.actions.length === 0) return { changed: false, backup, message: `${ref} already holds the whole backup set.` };
      return { ...write(ctx, args, (document) => backupActions(document, args.positional[0]!, ref).actions, "Add the paging backup"), backup };
    },
  },
  {
    name: "sheet building",
    usage: 'plot sheet building <job> <sheet> --building "Gym"',
    summary: "Name the building a plan Sheet shows, on a campus job. Blank for a one-building job. One site Sheet (an aerial) that holds several buildings stays blank: give each closet its own building with `closet edit --building`.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const building = flag(args, "building");
        if (building === undefined) throw new ArgsError('Give --building "Gym", or --building "" to take the name off.');
        return [{ type: "setSheetBuilding", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet")).id, building }];
      }),
  },
];

/** The backup set the job's zones take (paging-backup.ts), and the boxes to add for what the closet does not hold yet. */
function backupActions(document: PlotDocument, job: string, ref: string): { kit: ReturnType<typeof pagingBackupKit>; actions: PlotAction[] } {
  const kit = pagingBackupKit(document as never, job);
  if (kit.length === 0) throw new ArgsError("No speaker in this job is on a 70 V or 25 V zone, so there is no zone to back up. Give speakers a --zone first.");
  let doc = document;
  const actions: PlotAction[] = [];
  for (const line of kit) {
    const have = closetBoxes(gearOfCloset(doc, ref)).filter((row) => !row.hidden && row.item.id === line.id).length;
    for (let n = have; n < line.qty; n += 1) {
      const step = addBoxActions(doc, gearOfCloset(doc, ref), line.id, undefined, "cli");
      actions.push(...step);
      doc = step.reduce((d, action) => applyAction({ document: d, action }), doc);
    }
  }
  return { kit, actions };
}

/**
 * `device set --closet IDF 1|none|floor`: the Device's own closet, over the floor rule; none runs
 * it to no closet (an existing panel in the lobby, River Edge gap 6); floor gives it back to the floor rule.
 */
export function homeClosetActions(document: PlotDocument, deviceIds: readonly string[], args: Args): PlotAction[] {
  const want = flag(args, "closet");
  if (want === undefined) return [];
  if (bool(args, "closet")) throw new ArgsError('Give --closet a closet, like "IDF 1", none (no closet) or floor (the floor rule)');
  const closetId = /^none$/i.test(want.trim()) ? NO_HOME_CLOSET : /^(floor|rule|floor rule|auto)$/i.test(want.trim()) ? null : findClosetRef(document, want, { buildings: document.devices.filter((device) => deviceIds.includes(device.id)).map((device) => deviceBuilding(document, device)) }).id;
  return [{ type: "setHomeCloset", deviceIds: [...deviceIds], closetId }];
}

/**
 * `device set --closet` to a closet in another building: a hint, never a refusal, that names the Device's own
 * building's closet. A camera sent across the site ran a 265 ft "backbone to IDF 1, Building 8" with no word (blind test
 * set 4, job 03 round 3 gap 10), where the job's scope wires each camera to a switch in its own building (Kuhl SOW 2.5).
 * A deliberate move stays: the hint only says where its cable now runs.
 */
export function homeClosetHints(document: PlotDocument, deviceIds: readonly string[], args: Args): string[] {
  const want = flag(args, "closet")?.trim() ?? "";
  if (!want || /^(none|floor|rule|floor rule|auto)$/i.test(want)) return [];
  const closets = document.closets ?? [];
  const homeHost = document as unknown as HomeHost;
  const out: string[] = [];
  for (const id of deviceIds) {
    const device = document.devices.find((one) => one.id === id);
    const closet = device?.homeClosetId ? closets.find((one) => one.id === device.homeClosetId) : undefined;
    if (!device || !closet) continue;
    const building = deviceBuilding(homeHost, device).trim();
    const there = (closet.building ?? "").trim();
    if (!building || !there || building.toLowerCase() === there.toLowerCase()) continue;
    const own = closets.filter((one) => (one.building ?? "").trim().toLowerCase() === building.toLowerCase());
    const sent = `${device.name} is in ${building}, but you sent it to ${closetNameIn(closet, closets)} in ${there}, so its cable runs between buildings.`;
    out.push(own.length > 0
      ? `${sent} Its own building's closet is ${own.map((one) => closetNameIn(one, closets)).join(" or ")}: plot device set <job> "${building}/${device.name}" --closet "${own[0]!.name}".`
      : `${sent} ${building} has no closet of its own.`);
  }
  return out;
}
