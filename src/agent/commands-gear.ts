import { applyAction, type PlotAction, type PlotDocument } from "../document/model.ts";
import { isPagingCloset, shelfUpsPart } from "../document/wall-fields/shelf-ups.ts";
import { addableGear, findGear, GEAR, rackBoxFor, standInFor, standInWords, swapsFor, type Equipment } from "../document/wall-fields/catalog.ts";
import { closetKeyOf } from "../document/wall-fields/closets.ts";
import { wallFieldPlan } from "../document/wall-fields/columns.ts";
import type { ClosetGear, GearItem } from "../document/wall-fields/gear.ts";
import { addBoxActions } from "../document/wall-fields/gear-add.ts";
import { byActions, closetBoxes, findBox, GearError, hideActions, modelActions, offsetActions, resetActions, standActions, type BoxRow } from "../document/wall-fields/gear-actions.ts";
import { sizeText } from "../document/wall-fields/draw-wall.ts";
import { makerSize } from "../document/wall-fields/enclosure-fit.ts";
import { deviceField } from "../document/device.ts";
import { ArgsError, arg, bool, flag, num, type Args } from "./args.ts";
import { gearKey, MAX_OPEN_PORTS, TYPED_LIMITS, type TypedModel } from "../document/wall-fields/gear-overrides.ts";
import { findClosetRef, parsePair } from "./refs.ts";
import { AgentError } from "./session.ts";
import { recorderShortfall, recorderShortfallText } from "../document/recorder-storage.ts";
import { read, write, type Command } from "./command-types.ts";
import { panelJob, type PanelHost } from "../document/panel-layout/index.ts";
import { cliWord } from "../document/cli-word.ts";

/**
 * The boxes Plot hangs on each closet's wall and in its rack (Section G), and
 * his changes to single boxes (BUILD-PLAN slice 10): a model swapped, a box by
 * others, hidden, moved on the plywood, or added from the catalog. Every
 * change goes to the one overrides store, so `plot override list` and the
 * page card show it, and it survives every redraw.
 */

/** The closet's gear, by name ("MDF", "IDF 1"), id, or room words when the job has no closets of its own. */
export function gearOfCloset(document: PlotDocument, ref: string): ClosetGear {
  const all = wallFieldPlan(document).gear;
  // gear list names a closet with its room, "MDF (IT Closet)": that name finds it too (it read "There is no closet").
  const listed = all.find((one) => one.closet.name.trim().toLowerCase() === ref.trim().toLowerCase());
  if (listed) return listed;
  const key = (document.closets ?? []).length ? findClosetRef(document, ref).id : closetKeyOf(ref);
  const hit = all.find((one) => one.closet.key === key);
  if (hit) return hit;
  throw new AgentError(`${ref} has no wall layout yet. Plot draws one once an ACP, a switch or a Device homes there.`);
}

const gearByKey = (document: PlotDocument, key: string): ClosetGear | undefined => wallFieldPlan(document).gear.find((one) => one.closet.key === key);

const catalogLine = (eq: Equipment) => ({ id: eq.id, kind: eq.kind, maker: eq.maker, model: eq.partNumber, description: eq.description, size: `${eq.size.h}x${eq.size.w}x${eq.size.d} in (HxWxD)`, ...(eq.units !== undefined ? { units: eq.units } : {}), ...(eq.amps !== undefined ? { amps: eq.amps } : {}) });

/** "1 drop", "6 drops": the count with its word, one or many (Red Bank round 7 bug 5: "1 Devices land on it"). */
const drops = (n: number): string => `${n} ${n === 1 ? "drop" : "drops"}`;

/**
 * Who lands on a box: up to three Devices by tag ("C-1-08 lands on it", "C-1-01 and C-1-02 land on it"), else the count
 * ("7 Devices land on it"), or "4 hubs land on it" when each is a wireless lock hub (`hubs`: their Device ids; blind
 * test 5 job 02 round 8: an AC12 of 4 hubs and the hub supply read "4 Devices" and "8 Devices").
 */
export function landsWords(item: Pick<GearItem, "lands">, hubs: ReadonlySet<string> = new Set()): string {
  const tags = item.lands.map((one) => one.tag).filter(Boolean);
  const n = item.lands.length;
  if (tags.length === n && n > 0 && n <= 3) return `${n > 1 ? `${tags.slice(0, -1).join(", ")} and ${tags[n - 1]}` : tags[0]} ${n === 1 ? "lands" : "land"} on it`;
  if (n > 0 && item.lands.every((one) => hubs.has(one.deviceId))) return `${n} ${n === 1 ? "hub lands" : "hubs land"} on it`;
  return `${n} ${n === 1 ? "Device lands" : "Devices land"} on it`;
}

/** The Device ids of the job's wireless lock hubs: each lands on a controller's bus as a gateway. */
function hubIds(document: PlotDocument): Set<string> {
  try {
    return new Set(panelJob(document as unknown as PanelHost).builds.flatMap((build) => build.landings.filter((l) => l.door.gateway).flatMap((l) => l.door.members.map((member) => member.id))));
  } catch {
    return new Set();
  }
}

/** Why Plot put the box there, in a few words. */
function whyChosen(item: GearItem, gear: ClosetGear, hubs: ReadonlySet<string> = new Set()): string {
  if (item.added) return item.kind === "networkSwitch" && item.lands.length ? `You added it. Switches ${drops(item.lands.length)}` : "You added it";
  const lands = item.lands.length;
  switch (item.kind) {
    case "rack": return `Holds ${gear.rack?.items.reduce((s, g) => s + (g.units ?? 0), 0) ?? 0}U of gear`;
    case "patchPanel": return `Lands ${drops(lands)}`;
    case "networkSwitch": return `Switches ${drops(lands)}`;
    case "fiberEnclosure": return "Ends the backbone fiber to the other closets";
    case "cableManager": return "Dresses the cords between panels and switches";
    // A closet with no rack (a shelf recorder's) read "Backs up the rack" (Drinq Linq, blind test 2 job 04 bug 2).
    case "ups": return gear.rack ? "Backs up the rack" : upsBacks(gear);
    case "pdu": return "Feeds the rack";
    case "dcSupply": return item.feeds ? `Powers ${item.feeds}` : lands ? landsWords(item, hubs) : item.panelTag ? `Part of ${item.panelTag}` : "Plot's pick for the closet";
    case "nvr": return "Records the cameras that are not Verkada";
    case "gateway": return "Routes the site's network to the internet";
    // An existing switch that already gives PoE++ needs none: its words say so and the injectors go (Hillside, hub job 130 gap 6).
    // Bought with the enclosure, hung at the camera: its pole detail draws it, G02 does not (enclosure-gear.ts atPole).
    // One that hangs in the box says so too, as G02 draws it and the camera's detail names it ("To Surge Protector in ..."):
    // SP-7 said only "C-1-08 lands on it" beside six that named their pole box (Red Bank round 8 bug 4).
    case "surge": return item.atPole ? `Bought here for ${item.lands[0]?.tag ?? "a pole camera"}. It goes in the camera's pole box, as its Typical draws it, not in this enclosure` : lands ? `${landsWords(item, hubs)}. It goes in this enclosure, between the camera's cable and its switch port` : "Plot's pick for the closet";
    // A power supply module the power check buys for the alarm panel beside it (KAL-612 fixes 155).
    case "alarmPanel": return item.key.startsWith("alarm:APS-") ? "Adds power the alarm panel's own supply is short. The Bill of Materials buys it with its transformer and battery" : lands ? landsWords(item, hubs) : item.panelTag ? `Part of ${item.panelTag}` : "Plot's pick for the closet";
    case "poeInjector": return `Feeds ${item.lands[0]?.tag ?? "a camera"} 802.3bt (PoE++) power${item.inTypical ? "" : ". When the closet's switch already gives PoE++, say so with gear set on the switch (--description \"... 802.3bt (PoE++) ports\") and the injectors go"}`;
    default: return lands ? landsWords(item, hubs) : item.panelTag ? `Part of ${item.panelTag}` : "Plot's pick for the closet";
  }
}

/** What a UPS with no rack backs up: the closet's switches, recorders and gateways on the wall, by tag. */
function upsBacks(gear: ClosetGear): string {
  const tags = gear.wall.filter((g) => (g.kind === "networkSwitch" || g.kind === "nvr" || g.kind === "gateway") && g.tag).map((g) => g.tag);
  if (tags.length === 0) return "Backs up the gear on the wall";
  return `Backs up ${tags.length > 1 ? `${tags.slice(0, -1).join(", ")} and ${tags[tags.length - 1]}` : tags[0]}`;
}

/**
 * A box's size: its own, else its maker's (enclosure-fit.ts makerSize). A part Plot has no size for lists none, rather
 * than 0 x 0 x 0 (Red Bank Marine Park, blind test 5 round 5, bug 2).
 */
function sizeOf(g: GearItem): { size?: string } {
  if (g.size.h > 0 || g.size.w > 0 || g.size.d > 0) return { size: sizeText(g) };
  const maker = makerSize(g.partNumber);
  return maker ? { size: sizeText({ ...g, size: maker }) } : {};
}

function boxView(row: BoxRow, gear: ClosetGear, hubs: ReadonlySet<string> = new Set(), pagingCloset = true) {
  const g = row.item;
  return {
    // The shelf UPS under the part G01 and the Bill of Materials print (shelf-ups.ts): LENSUPS1500a outside a paging
    // closet (Drinq Linq, blind test set 2 job 04 round 4 gap 2: gear list said LENSUPS1500, the BOM LENSUPS1500a).
    slot: g.key, tag: g.tag, where: row.where, ...(row.hidden ? { hidden: true } : {}), kind: g.kind, maker: g.maker, model: shelfUpsPart(g, pagingCloset), description: g.description,
    ...sizeOf(g), ...(g.rackU ? { rackU: `${g.rackU.at}${g.rackU.units > 1 ? `-${g.rackU.at + g.rackU.units - 1}` : ""}` } : {}),
    // "contractor" names whoever furnishes the box, as real sets name that party ("BY SECURITY SYSTEM CONTRACTOR",
    // Worcester South Division Fire Station TY-010, blind test 10 job 01 round 3); Plot is sold to any contractor. The flag
    // `gear set --by edc` and old job files still read as contractor (KAL-612 fix 170).
    amps: g.amps ?? g.power ?? null, by: g.ownerFurnished ? "owner" : g.byOthers ? "others" : "contractor", why: whyChosen(g, gear, hubs),
    ...(g.offset ? { offset: g.offset } : {}), ...(g.openPorts !== undefined ? { openPorts: g.openPorts } : {}), ...(g.hand?.length ? { yourChanges: g.hand, plotPick: g.plot ? [g.plot.maker, g.plot.partNumber].filter(Boolean).join(" ") || g.plot.description : null } : {}),
    swaps: swapsFor(g).map((eq) => eq.id),
  };
}

function listView(document: PlotDocument, ref: string | undefined) {
  const all = ref === undefined ? wallFieldPlan(document).gear : [gearOfCloset(document, ref)];
  // The job's recorders against the Storage and Bandwidth table: the warning sits on the closet that holds a recorder.
  const gap = recorderShortfall(document as never);
  const short = gap ? recorderShortfallText(gap) : null;
  const holds = new Set(gap?.recorders.map((one) => one.closet) ?? []);
  const hubs = hubIds(document);
  return { closets: all.map((gear) => ({ closet: gear.closet.name, key: gear.closet.key, boxes: closetBoxes(gear).map((row) => boxView(row, gear, hubs, isPagingCloset(document as never, gear))), warnings: short && holds.has(gear.closet.name) ? [...gear.warnings, short] : gear.warnings })) };
}

/** The box a command names, in the named closet. */
function boxArgs(document: PlotDocument, args: Args): { gear: ClosetGear; row: BoxRow } {
  const gear = gearOfCloset(document, arg(args, 1, 'the closet, like MDF or "IDF 1"'));
  try {
    return { gear, row: findBox(gear, arg(args, 2, "the box: its tag like UPS-1, or its slot from plot gear list")) };
  } catch (error) {
    throw error instanceof GearError ? new AgentError(error.message) : error;
  }
}

/** GearError in the agent's words. */
function guard<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    throw error instanceof GearError ? new AgentError(error.message) : error;
  }
}

/**
 * --by: others (another trade furnishes and installs it), owner (the owner furnishes it and you install it: off the BOM,
 * still in labor; set 10 job 03, "PoE switch (ASD furnished, contractor installs)"), contractor (yours), plot (Plot's pick).
 * Plot is sold to any contractor, so the flag offers contractor; edc, the word older scripts and logs use, still works
 * (KAL-612 fix 168; set 1 replay of job 04 typed --by edc).
 */
function byFlag(args: Args): boolean | "owner" | null | undefined {
  const by = flag(args, "by")?.toLowerCase();
  if (by === undefined) return undefined;
  if (by === "others") return true;
  if (by === "owner") return "owner";
  if (by === "contractor" || by === "edc") return false;
  if (by === "plot") return null;
  throw new ArgsError(`--by is others, owner, contractor or plot, not "${by}"`);
}

/**
 * --open-ports: the ports the site walk found open on a switch (a walk note such as "one switch with 9 open ports"),
 * so job check can say when more cables land there; plot clears it. Only a switch has ports to give.
 */
function standFlag(args: Args): "floor" | "wall" | null | undefined {
  const text = flag(args, "stand")?.trim().toLowerCase();
  if (text === undefined) return undefined;
  if (text === "floor" || text === "wall") return text;
  if (text === "plot") return null;
  throw new ArgsError(`--stand takes floor, wall or plot, not "${text}".`);
}

function openPortsFlag(args: Args, row: BoxRow): number | null | undefined {
  const text = flag(args, "open-ports");
  if (text === undefined) return undefined;
  if (row.item.kind !== "networkSwitch") throw new ArgsError(`--open-ports is for a switch, and ${row.item.tag || row.item.key} is not one.`);
  if (/^plot$/i.test(text)) return null;
  const n = Number(text);
  if (!Number.isInteger(n) || n < 0 || n > MAX_OPEN_PORTS) throw new ArgsError(`--open-ports is a whole number from 0 to ${MAX_OPEN_PORTS}, or plot, not "${text}"`);
  return n;
}

/** --maker, --description, --size WxH and --units with a typed --model: a part number Plot does not know. */
function typedFlags(args: Args, model: string | undefined, typedNow?: TypedModel, own?: { readonly partNumber: string; readonly maker: string; readonly description?: string; readonly amps?: number }, byOthers = false): TypedModel | null {
  const maker = flag(args, "maker");
  const description = flag(args, "description");
  const size = flag(args, "size");
  const depthIn = num(args, "depth");
  const front = flag(args, "front");
  const rear = flag(args, "rear");
  const units = num(args, "units");
  const amps = num(args, "amps");
  const poeW = num(args, "poe");
  const storageTb = num(args, "storage");
  if (maker === undefined && description === undefined && size === undefined && units === undefined && amps === undefined && depthIn === undefined && front === undefined && rear === undefined && poeW === undefined && storageTb === undefined) return null;
  // A box already typed keeps its part number: --description or --amps alone changes only that.
  if (model === undefined && typedNow) {
    const change = typedFlags(args, typedNow.partNumber);
    return change && { ...typedNow, ...change };
  }
  // A catalog box keeps its own part number: --description or --amps alone retypes its words (blind test 5 job 01,
  // gap 7). A new maker or size is a new part, so it still takes --model.
  const wordsOnly = maker === undefined && size === undefined && units === undefined;
  if (model === undefined && wordsOnly && own?.partNumber.trim()) {
    const words = typedFlags(args, own.partNumber.trim());
    // Its PoE or storage alone changes no words and no draw.
    const kept = poeW === undefined && storageTb === undefined ? {} : { ...(own.description && own.description.length <= TYPED_LIMITS.description ? { description: own.description } : {}), ...(own.amps !== undefined ? { amps: own.amps } : {}) };
    return words && { ...(own.maker ? { maker: own.maker } : {}), ...kept, ...words };
  }
  // A box another party furnishes needs no part number to be named: "Existing Avigilon NVR at the high school" (blind
  // test set 8 job 02, gap 10: gear set refused --by others with words alone, so the NVR could only be hidden).
  if (model === undefined && wordsOnly && byOthers && description?.trim()) {
    const words = typedFlags(args, /\bexisting\b/i.test(description) ? "Existing" : "By others");
    return words && { ...(own?.maker ? { maker: own.maker } : {}), ...words };
  }
  if (model === undefined && wordsOnly) throw new ArgsError('This box has no part number yet, so give --model with its part number too, like --model NETWAY5BTQ --description "Hardened 802.3bt PoE Switch". Run plot gear catalog for the parts Plot knows. For a box someone else furnishes, give --by others with --description alone.');
  if (model === undefined || /^plot$/i.test(model)) throw new ArgsError("--maker, --description, --size, --units, --amps, --poe and --storage describe a part you type. This box is a catalog part, so give --model with the part number too (its own, to keep it).");
  const wh = size === undefined ? null : /^\s*([\d.]+)\s*x\s*([\d.]+)\s*$/i.exec(size);
  if (size !== undefined && !wh) throw new ArgsError(`--size is width x height in inches, like 12x16, not "${size}"`);
  if (amps !== undefined && (!(amps >= 0) || amps > TYPED_LIMITS.maxAmps)) throw new ArgsError(`--amps is the box's draw at 120 VAC, 0 to ${TYPED_LIMITS.maxAmps}, not "${amps}"`);
  return { partNumber: model, ...(depthIn !== undefined ? { depthIn } : {}), ...(front !== undefined ? { front } : {}), ...(rear !== undefined ? { rear } : {}), ...(maker !== undefined ? { maker } : {}), ...(description !== undefined ? { description } : {}), ...(wh ? { widthIn: Number(wh[1]), heightIn: Number(wh[2]) } : {}), ...(units !== undefined ? { units } : {}), ...(amps !== undefined ? { amps } : {}), ...(poeW !== undefined ? { poeW } : {}), ...(storageTb !== undefined ? { storageTb } : {}) };
}

/**
 * A rack NVR given a recorder that sits on a wall shelf (NVRSFL) is that shelf recorder in its place, the way gear add
 * NVRSFL already does it (blind test 2, job 04 bug 3: gear set refused Plot's own NVR-SFL-1-20TB-V8). Null for any
 * other model.
 */
function shelfRecorder(row: BoxRow, model: string): Equipment | null {
  const eq = findGear(model.trim());
  return eq && row.item.kind === "nvr" && eq.kind === "nvr" && row.item.units !== undefined && eq.units === undefined ? eq : null;
}

/** What a new wall recorder did to the rack one: its tag moved over and the rack NVR came off (job 04 bug 4). */
function recorderSwapNote(before: PlotDocument, after: PlotDocument, closet: ClosetGear, job: string): string | undefined {
  const old = closet.rack?.items.find((g) => g.kind === "nvr");
  if (!old) return undefined;
  const now = gearOfCloset(after, closet.closet.name);
  const had = new Set(closetBoxes(gearOfCloset(before, closet.closet.name)).map((row) => row.item.key));
  const made = now.wall.find((g) => g.kind === "nvr" && !had.has(g.key));
  if (!made || now.rack?.items.some((g) => g.kind === "nvr")) return undefined;
  return `${made.tag} is now the ${made.partNumber || made.label}, on a wall shelf. The rack NVR${old.partNumber ? ` (${old.partNumber})` : ""} is off. To put it back, take this one out: plot gear hide ${cliWord(job)} "${closet.closet.name}" ${made.tag}.`;
}

export const GEAR_COMMANDS: Command[] = [
  {
    name: "gear list",
    usage: "plot gear list <job> [<closet>]",
    summary: "Each box on a closet's wall and in its rack: slot, tag, maker, model, size, rack units, amps, by whom, why Plot chose it, your changes and the models it can swap to.",
    run: (ctx, args) => read(ctx, args, (document) => listView(document, args.positional[1])),
  },
  {
    name: "gear catalog",
    usage: "plot gear catalog <job>",
    summary: "The boxes you can add to a closet (plot gear add) and every model a box can swap to (plot gear set --model).",
    run: (ctx, args) => read(ctx, args, () => ({ add: addableGear().map(catalogLine), all: Object.values(GEAR).filter((eq) => eq.kind !== "rack").map(catalogLine) })),
  },
  {
    name: "gear set",
    usage: 'plot gear set <job> <closet>|all <box> [--model UPS3000|SMT3000RM2U|"typed part"|plot] [--maker Eaton] [--description "UPS 1500VA"] [--size 12x16 | --units 2] [--amps 4.2] [--poe 370] [--storage 20] [--by others|owner|contractor|plot] [--offset 6,-2|plot] [--open-ports 9|plot] [--stand floor|wall]',
    summary: "Change one box: swap its model (a catalog id or part number, or a part number Plot does not know, drawn as a plain labeled box: --maker and --description name it, --size is width x height in inches on the wall, --units its rack units, --amps its draw at 120 VAC, --poe a switch's PoE budget in watts and --storage a recorder's usable TB, which job check counts against; unset, the size of Plot's pick; on a box already typed these change it without --model again), who furnishes it (owner: the owner furnishes it and you install it, so the BOM lists it unbought; contractor: you furnish it), or move it on the plywood (inches right, down). --open-ports on a switch gives the ports the site walk found open on it; job check then warns when more cables land there. --stand floor sets a wall rack on the floor, where the scope says so; --stand wall hangs it again. all in place of the closet changes that box in every closet that has it, in one step. On a rack, --model with a rack part number (EWR-10-17SD) picks that rack size. plot puts Plot's value back.",
    run: (ctx, args) => {
      let note: string | undefined;
      const setBox = (document: PlotDocument, picked?: { gear: ClosetGear; row: BoxRow }): PlotAction[] => {
        const { gear, row } = picked ?? boxArgs(document, args);
        const model = flag(args, "model");
        const by = byFlag(args);
        const offset = flag(args, "offset");
        const typedNow = row.item.hand?.includes("model") ? row.item.typed : undefined;
        const typed = typedFlags(args, model, typedNow, row.item, by === true || by === "owner" || (by === undefined && row.item.byOthers === true));
        const open = openPortsFlag(args, row);
        const stand = standFlag(args);
        if (model === undefined && typed === null && by === undefined && offset === undefined && open === undefined && stand === undefined) throw new ArgsError("Say what to change: --model, --by, --offset, --open-ports, --stand, or a typed part's --maker, --description, --size, --units, --amps, --poe or --storage");
        const shelf = model !== undefined && typed === null ? shelfRecorder(row, model) : null;
        if (shelf) {
          if (by !== undefined || offset !== undefined) throw new ArgsError(`Swap ${row.item.tag} to the ${shelf.id} first, then give --by or --offset on the new box.`);
          const add = guard(() => addBoxActions(document, gear, shelf.id, undefined, "cli")) as PlotAction[];
          note = recorderSwapNote(document, add.reduce((doc, action) => applyAction({ document: doc, action }), document), gear, arg(args, 0, "the job"));
          return add;
        }
        // An alarm panel or expander is a Block on the plan: its Model is the Device's, so --model sets that (blind test set
        // 8 job 02 rank 10: gear set refused BE-G-01, "a Block on the plan").
        const alarmBox = row.item.kind === "alarmPanel" && row.item.deviceId ? document.devices.find((device) => device.id === row.item.deviceId) : undefined;
        if (alarmBox && (typed !== null || model !== undefined)) {
          // Its size and draw come from its Typical, so only the maker and part number apply; a description is kept off.
          const sized = flag(args, "size") !== undefined || ["units", "amps", "poe", "storage"].some((name) => flag(args, name) !== undefined);
          if (by !== undefined || offset !== undefined || open !== undefined || stand !== undefined || sized) throw new ArgsError(`${row.item.tag} is a Block on the plan. Give --model (and --maker) alone; move it on the plan.`);
          const text = typed !== null ? [typed.maker && !typed.partNumber.toLowerCase().startsWith(typed.maker.toLowerCase()) ? typed.maker : "", typed.partNumber].filter(Boolean).join(" ") : /^plot$/i.test(model!) ? "" : model!.trim();
          if (deviceField(alarmBox, "model").trim() === text) throw new AgentError(`${row.item.tag} already reads that way. Nothing changed.`);
          note = text ? `${row.item.tag}'s Model is now "${text}". It is a Block on the plan, so plot device set changes it too.` : `${row.item.tag}'s Model is blank again.`;
          return [{ type: "editScheduleField", deviceId: alarmBox.id, field: "model", value: text } as PlotAction];
        }
        const actions = guard(() => [
          ...(typed !== null ? modelActions(gear, row, typed, "cli") : model !== undefined ? modelActions(gear, row, /^plot$/i.test(model) ? null : model, "cli") : []),
          ...(by !== undefined ? byActions(gear, row, by, "cli") : []),
          // A phone modem is by others until you type its model (gear add MODEM): a typed model buys it (blind test set 8
          // job 04 bug 3: it stayed "by others" after gear set --model 5686G).
          ...(by === undefined && row.item.id === "MODEM" && row.item.byOthers && ((typed !== null && !!typed.partNumber.trim()) || (model !== undefined && !/^plot$/i.test(model))) ? byActions(gear, row, false, "cli") : []),
          // A switch said by the contractor or by others is the closet's network choice too, so the riser's "SW (By ...)"
          // follows it (Harrington Park gap 2: the riser kept "SW (by others)" after --by edc). An owner-furnished
          // switch prints its own words there (closet-network.ts).
          ...(by !== undefined && by !== null && by !== "owner" && row.item.kind === "networkSwitch" ? [{ type: "setClosetSetting", closetKey: gear.closet.key, by: "cli", network: by ? "others" : "edc" } as PlotAction] : []),
          ...(open !== undefined && (open !== null || row.item.openPorts !== undefined) && open !== row.item.openPorts ? [{ type: "setOverride", key: gearKey(gear.closet.key, row.item.key, "openPorts"), value: open ?? undefined, by: "cli" } as PlotAction] : []),
          ...(stand !== undefined ? standActions(gear, row, stand, "cli") : []),
          ...(offset !== undefined ? offsetActions(gear, row, /^plot$/i.test(offset) ? null : (({ x, y }) => ({ dxIn: x, dyIn: y }))(parsePair(offset, "--offset")), "cli") : []),
        ]);
        if (actions.length === 0) throw new AgentError(`${row.item.tag || row.item.key} already reads that way. Nothing changed.`);
        return actions as PlotAction[];
      };
      // One box across every closet that has it (`gear set <job> all PP-1 --model ...`): the patch panel model the spec
      // names, typed once for ten closets (set 9 job 04: 4 commands x 10 closets).
      if (/^all$/i.test((args.positional[1] ?? "").trim())) {
        return write(ctx, args, (document) => {
          const ref = arg(args, 2, "the box: its tag like PP-1, or its slot from plot gear list");
          const out: PlotAction[] = [];
          let hits = 0;
          for (const gear of wallFieldPlan(document).gear) {
            let row: BoxRow;
            try {
              row = findBox(gear, ref);
            } catch {
              continue;
            }
            hits += 1;
            try {
              out.push(...setBox(document, { gear, row }));
            } catch (error) {
              if (error instanceof AgentError && /already reads that way/.test(error.message)) continue;
              throw error;
            }
          }
          if (hits === 0) throw new AgentError(`No closet has a box ${ref}. plot gear list names each closet's boxes.`);
          if (out.length === 0) throw new AgentError(`${ref} already reads that way in every closet. Nothing changed.`);
          return out;
        }, "Change a box in every closet");
      }
      // A furnisher asked again succeeds with nothing changed, so a command list from before Plot's default moved still
      // runs (Amity round 5: four `gear set ... --by others` stopped the list once the closet's default became by others).
      const byAlone = byFlag(args) !== undefined && ["model", "maker", "description", "size", "units", "amps", "poe", "storage", "offset", "open-ports", "stand"].every((name) => flag(args, name) === undefined);
      let result: ReturnType<typeof write>;
      try {
        result = write(ctx, args, (document) => setBox(document), "Change a box");
      } catch (error) {
        if (byAlone && error instanceof AgentError && /already reads that way/.test(error.message)) {
          const who = byFlag(args) === true ? "furnished by others" : byFlag(args) === "owner" ? "furnished by the owner, for you to install" : byFlag(args) === false ? "furnished by you" : "on Plot's pick";
          return { changed: false, note: error.message.replace("already reads that way", `is already ${who}`) };
        }
        throw error;
      }
      return note ? { ...result, note } : result;
    },
  },
  {
    name: "gear add",
    usage: 'plot gear add <job> <closet>|all <catalog id or part number> [--tag FE-2] [--rack 12|18|42] [--model "typed part" --maker --description --units|--size --amps --poe --storage --depth --front --rear]',
    summary: "Add a box from the catalog (plot gear catalog), or a switch part the catalog doesn't know (GSM4212UX goes in as SW24 typed GSM4212UX): rack gear goes in the closet's rack, the rest on the wall. It takes the next free tag unless you give one. With --model (and --maker, --description, --units or --size, --amps) the new box is that typed part in one step: a second JL684B goes in as SW24 --model JL684B. all in place of the closet adds the box to every closet's wall layout (not an outdoor box) in one step.",
    run: (ctx, args) => {
      let note: string | undefined;
      const typedPart = () => arg(args, 2, "the box to add: a catalog id like FE, or a part number");
      const addTo = (document: PlotDocument, gear: ClosetGear, tag: string | undefined): PlotAction[] => {
        const part = typedPart();
        // A part the catalog doesn't know goes in as the box it stands in for, typed as that part (job 122 gap 2).
        const stand = findGear(part) ? undefined : standInFor(part);
        // A part typed with --units goes in the rack (Rocket, job 146 gap 4: UXG-Lite --model UDM-Pro --units 1 was refused).
        const racked = num(args, "units") !== undefined ? rackBoxFor(stand ? stand.id : part) : undefined;
        const what = racked ? racked.id : stand ? stand.id : part;
        const kind = findGear(what)?.kind;
        const rackChoice = flag(args, "rack");
        if (rackChoice !== undefined && rackChoice !== "12" && rackChoice !== "18" && rackChoice !== "42") throw new ArgsError("Choose --rack 12, 18, or 42");
        const needsRack = kind === "avRackGear" || kind === "bdaRackGear";
        const rack: PlotAction[] = rackChoice || (needsRack && !gear.rack)
          ? [{ type: "setClosetSetting", closetKey: gear.closet.key, rack: rackChoice ?? "12", by: "cli" }]
          : [];
        const mounted = rack.reduce((doc, action) => applyAction({ document: doc, action }), document);
        const target = rack.length ? gearByKey(mounted, gear.closet.key) ?? gear : gear;
        const add = [...rack, ...guard(() => addBoxActions(mounted, target, what, tag, "cli"))] as PlotAction[];
        const model = flag(args, "model") ?? (stand ? part : undefined);
        if (model === undefined) return add;
        // Typed in the same step (Covenant House gap 7: a second JL684B went in as SW24 and was retyped after).
        const after = add.reduce((doc, action) => applyAction({ document: doc, action }), document);
        // By key: three buildings may each have a TR1.
        const now = gearByKey(after, gear.closet.key) ?? gearOfCloset(after, gear.closet.name);
        const had = new Set(closetBoxes(target).map((row) => row.item.key));
        const made = closetBoxes(now).find((row) => !had.has(row.item.key) && !row.hidden);
        if (!made) return add;
        const typed = typedFlags(args, model);
        // A stand-in prints its maker and words, not the box it stands in for (NV-CLR-024-10G read "PoE Switch, 24P | TBD").
        const words = stand ? standInWords(model) : {};
        const full = Object.keys(words).length ? { ...words, ...(typed ?? { partNumber: model }) } : typed ?? model;
        return [...add, ...(guard(() => modelActions(now, made, full, "cli")) as PlotAction[])];
      };
      // The same box in every closet (`gear add <job> all PP6`): Anchorage's second patch panel took 10 commands, one a
      // closet, where `gear set all` typed its model once (blind test set 9 job 04 round 3).
      if (/^all$/i.test((args.positional[1] ?? "").trim())) {
        if (flag(args, "tag") !== undefined) throw new ArgsError("--tag names one box. Leave it off with all: each closet takes its next free tag.");
        return write(ctx, args, (document) => {
          const out: PlotAction[] = [];
          let doc = document;
          for (const one of wallFieldPlan(document).gear) {
            if (one.closet.enclosure) continue;
            const gear = gearByKey(doc, one.closet.key);
            if (!gear) continue;
            const actions = addTo(doc, gear, undefined);
            doc = actions.reduce((next, action) => applyAction({ document: next, action }), doc);
            out.push(...actions);
          }
          if (out.length === 0) throw new AgentError("The job has no closet wall layout to add to. Add a closet with: plot closet add");
          return out;
        }, "Add a box to every closet");
      }
      const result = write(ctx, args, (document) => {
        const gear = gearOfCloset(document, arg(args, 1, 'the closet, like MDF or "IDF 1"'));
        typedPart();
        const add = addTo(document, gear, flag(args, "tag"));
        note = recorderSwapNote(document, add.reduce((doc, action) => applyAction({ document: doc, action }), document), gear, arg(args, 0, "the job"));
        return add;
      }, "Add a box");
      return note ? { ...result, note } : result;
    },
  },
  {
    name: "gear hide",
    usage: "plot gear hide <job> <closet> <box> [--show]",
    summary: "Take one of Plot's boxes off the wall layout, its key, tables and rack (--show puts it back). A box you added is taken out.",
    run: (ctx, args) =>
      write(ctx, args, (document) => {
        const { gear, row } = boxArgs(document, args);
        const show = bool(args, "show");
        const actions = guard(() => hideActions(document, gear, row, !show, "cli"));
        if (actions.length === 0) throw new AgentError(`${row.item.tag || row.item.key} is already ${show ? "shown" : "hidden"}.`);
        return actions as PlotAction[];
      }, "Hide a box"),
  },
  {
    name: "gear reset",
    usage: "plot gear reset <job> <closet> [<box>]",
    summary: "Put Plot's choices back for one box, or every box in the closet, in one undo step. A box you added goes.",
    run: (ctx, args) =>
      write(ctx, args, (document) => {
        const gear = gearOfCloset(document, arg(args, 1, 'the closet, like MDF or "IDF 1"'));
        const ref = args.positional[2];
        const slot = ref === undefined ? undefined : guard(() => findBox(gear, ref)).item.key;
        const actions = resetActions(document, gear.closet.key, slot);
        if (actions.length === 0) throw new AgentError(`${ref ?? gear.closet.name} has no changes of yours.`);
        return actions as PlotAction[];
      }, "Use Plot's value"),
  },
];
