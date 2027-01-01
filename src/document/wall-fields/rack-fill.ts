import { floorLabel } from "../floor-label.ts";
import type { Device } from "../device.ts";
import { findGear, FLOOR_RACKS, GEAR, PORTS_PER_PANEL, RACK_BY_CHOICE, RACKS, portsPerSwitch, switchFor, type Equipment, type RackChoice, type SwitchMaker } from "./catalog.ts";
import type { Closet } from "./closets.ts";
import { rackSpare, switchCount } from "../gear-model/rules.ts";
import { applyEdits, type GearItem, type Landing } from "./gear.ts";
import { addedBoxes, type ModelPick, type SlotEdit } from "./gear-overrides.ts";
import { addedItems, editBox, insertInRack } from "./gear-edit.ts";

/**
 * The closet's rack, filled the Rock Center way (decision 6; SE-T-G01 note 2):
 * fiber enclosure and a manager on top, each 48-port switch sandwiched
 * between two 24-port panels, a manager between sandwiches, then the
 * recorder, and the PDU and UPS at the bottom. The rack is
 * EDC's 12U Middle Atlantic EWR, closed and lockable (Isaiah, 2026-10-02),
 * or the smallest that holds it all with a quarter spare (two units at
 * least): an 18U or 40U wall rack on the plywood, else a 45U two-post floor
 * rack. He can pick 6U, 12U or 18U, or the existing rack, by others, where
 * EDC draws only what it adds.
 */

export type Drop = { readonly deviceId?: string; readonly tag: string; readonly typedPanel?: string; readonly typedSwitch?: string; readonly typedSwitchName?: string };

export type RackInput = {
  readonly closet: Closet;
  readonly cat6: readonly Device[];
  /** Data drops on cable already in the walls: they end on the panel that is there, and take a port on the switch (Clifton). */
  readonly reused?: readonly Device[];
  readonly cat6a: readonly Device[];
  /** Gear in the closet that needs its own drop (controllers, alarm panel, recorder). */
  readonly own: readonly Drop[];
  /** Switches placed on the plan in this closet. */
  readonly switches: readonly Device[];
  /** The closet's own switch equipment by name ("SW-MDF", Land all's): the rack's switches take these names before SW-1 (first-use ruling 2026-10-03). */
  readonly switchNames?: readonly string[];
  /** The name Land all will give the closet's first switch ("SW-MDF"); missing is SW-1. */
  readonly firstSwitchName?: string;
  readonly nvr: boolean;
  /**
   * The recorder records a new camera, so you supply it even on the owner's network: every new i-PRO, Hanwha or
   * Eagle Eye system EDC sold bought its recorder (Del Campo, North Plainfield DPW 102, OneKey Highland 133, Calvary 18,
   * Covenant House 70, Lake Drive 73, Lake Parsippany FD 80, OneKey Omega 85, Brandywine 160). A swap onto the owner's
   * recorder (Greenwich 150, Replace cameras) keeps it the owner's.
   */
  readonly nvrOurs?: boolean;
  /** The job says the owner records the cameras (`job recorder owner`): the recorder is the owner's, new cameras or not. */
  readonly nvrTheirs?: boolean;
  /** The recorder's tag, unique in the set (NVR-2 in the second closet that needs one); missing is NVR-1. */
  readonly nvrTag?: string;
  /** The makers of the cameras the recorder records ("Avigilon"), so its words name them; none leaves the words plain. */
  readonly nvrMakers?: readonly string[];
  readonly fiber: boolean;
  readonly byOthers: boolean;
  /**
   * Every drop's cable is another trade's or reused (cable types marked by others or existing): the patch panels,
   * fiber enclosure and cable managers that cable lands on are that trade's too (Hillsdale, shared.md S26-11).
   */
  readonly cablingByOthers?: boolean;
  /**
   * The owner's existing rack and network (the closet card's rack "existing" and network "by others"): new drops land
   * on the owner's patch panels and cable managers, so EDC buys none (Nov 9 audit D: St Leos' existing closets,
   * Watchung Hills' ten IDFs on a paging-only head-end swap). New fiber still ends on EDC's fiber enclosure.
   */
  readonly ownersPanels?: boolean;
  /**
   * The closet's riser words say its patch panels are by others ("PP (By Others)") on the owner's network: the rack they
   * sit in is the owner's too, so it names no model (blind test 6 job 03 bug 3: 6 EWR-12-17SD racks, 6 patch panels and
   * 6 cable managers bought where Schneider's riser, Package 2 p12, notes the owner's switch and panels).
   */
  readonly ownersRack?: boolean;
  /**
   * A new closet on the owner's network on a job the owner furnishes (gear.ts ownersNew): the owner's rack there is new,
   * not existing. A new school's MDF with three drops printed "Existing Rack (by others)" (blind test set 7, job 02
   * round 3 bug 2: Yonkers Community School 35, new construction, spec 1.01 b).
   */
  readonly ownersNew?: boolean;
  /** Cameras in the closet that need 802.3bt (PoE++) and would each take an injector on a PoE+ switch (poe-injectors.ts). */
  readonly poePlusPlus?: number;
  /**
   * Every drop in the closet is a camera (the recorder's own drop aside): EDC's camera calculators then buy the switch
   * and a shelf UPS, no patch panel, cable manager or PDU (cameraHeadEnd below).
   */
  readonly camerasOnly?: boolean;
  /** His rack pick for the closet; missing is auto. */
  readonly choice?: RackChoice;
  /** His switch maker for the closet; missing is HPE Aruba. */
  readonly switchMaker?: SwitchMaker;
  /** The job's recorded cameras are Eagle Eye's: the recorder is their CMVR 520, not a generic NVR. */
  readonly eagleEye?: boolean;
  /** His changes to single boxes (gear-overrides.ts): applied before the rack is sized, so a box he adds or hides changes the rack. */
  readonly edits?: ReadonlyMap<string, SlotEdit>;
  /** Where the boxes he hid go. */
  readonly hidden?: GearItem[];
  /** Tags already used in the closet, so an added box takes the next free one. */
  readonly taken?: Set<string>;
  /** The closet's place among the closets on its floor, from 1: MDF's rack RACK-1-01, the IDF's RACK-1-02 (bughunt 21). */
  readonly rackNumber?: number;
};

/**
 * The fewest 802.3bt cameras that make a closet's one switch the PoE++ JL809A (600 W, eight Class 6 ports), so no
 * injectors hang (blind test set 2, job 06 gap 4). EDC buys the JL809A where several PoE++ cameras home: Hillsdale's
 * Verkada calculator 3.7 (12 CH52-E and a CP52-E, one switch, no injector), Ladacin (hub job 74 gap 2: four CH63-E and a
 * CP63-E). A closet of four drops or fewer keeps the 8-port JL681A and an injector a camera, as Haven at Davidson's
 * calculator buys (hub job 119: JL681A x4, ACC-POE-60WHS-NA x3). EDC's own Aruba network only: the owner's switch is theirs.
 */
export const POE_PLUS_PLUS_SWITCH_MIN = 4;

function poePlusPlusCloset(input: RackInput, total: number): boolean {
  return !input.byOthers && (input.switchMaker ?? "aruba") === "aruba" && total > 4 && (input.poePlusPlus ?? 0) >= POE_PLUS_PLUS_SWITCH_MIN;
}

/** Boxes the rack fill puts on the wall beside the rack: a camera closet's UPS on its wall shelf. */
export type RackOut = { readonly frame: GearItem; readonly items: readonly GearItem[]; readonly onWall: boolean; readonly warning?: string; readonly wallBoxes?: readonly GearItem[] };

/** EDC's 1500 VA shelf UPS at 80 % and 120 V carries about 10 A (paging-check.ts reads it the same way). */
export const SHELF_UPS_AMPS = (1500 * 0.8) / 120;

/** The deepest gear a 17 in deep Middle Atlantic EWR holds: "fits 15in deep equip" (EWR-12-17SD listings). */
const EWR17_FITS_IN = 15;

const asDrop = (d: Device): Drop => ({ deviceId: d.id, tag: d.name, typedPanel: d.patch.patchPanelPort.trim() || undefined, typedSwitch: d.patch.switchPort.trim() || undefined, typedSwitchName: d.patch.switch.trim() || undefined });

const landing = (drop: Drop, code: string, at: string): Landing => ({ deviceId: drop.deviceId ?? "", tag: drop.tag, code, at });

/** Ports a panel lands: the catalog panel his model pick names (by id or typed part number), else Plot's 24. */
function panelPortsOf(pick: ModelPick | undefined): number {
  if (!pick) return PORTS_PER_PANEL;
  const eq = "id" in pick ? GEAR[pick.id] : findGear(pick.partNumber);
  return eq?.kind === "patchPanel" && eq.ports ? eq.ports : PORTS_PER_PANEL;
}

export function rackFor(input: RackInput): RackOut | null {
  const six = [...input.cat6.map(asDrop), ...input.own];
  const sixA = input.cat6a.map(asDrop);
  const old = (input.reused ?? []).map(asDrop);
  const total = six.length + sixA.length + old.length;
  const choice = input.choice ?? "auto";
  const pickedNewRack = choice !== "auto" && choice !== "none" && choice !== "existing";
  // With no drops, a switch on the plan or an existing rack alone does not call for a rack layout.
  // Fiber, a recorder, a new rack size or a hand change to the rack can still require one.
  if (total === 0 && !input.fiber && !input.nvr && !pickedNewRack && !rackEdited(input.edits)) return null;
  // A room that holds only panels (Manchester's Room 120: one Trove, one CAT6 for its controller) gets no
  // rack: no switch, patch panel, PDU or UPS for the panel's own drop, which joins the building network.
  // His rack pick, a switch on the plan, a recorder, fiber or a box he changed still gives the rack.
  if (input.cat6.length === 0 && old.length === 0 && input.cat6a.length === 0 && input.switches.length === 0 && !input.nvr && !input.fiber && ((input.choice ?? "auto") === "auto" || input.choice === "none") && !(input.edits && input.edits.size > 0)) return null;
  const others = input.byOthers;
  const cabling = input.cablingByOthers === true;
  // A small site on the owner's network (a LENS head end and its PoE button) lands its few drops in the owner's own rack:
  // no rack or patch panel of EDC's (Great Meadows, hub job 163 gap 5: a VPM-4 and a 24-port panel per school for two drops).
  // A box he added on the wall beside the rack (the paging head end's second LENSUPS1500, `gear add UPSE`) changes
  // nothing in the owner's rack: Amity (blind test 04 round 5 gap 6) still buys no patch panel or cable manager, and
  // EDC's answer lists none (PAGING Bethany p3). It turned PP-1 and HCM-1 EDC's.
  const ownersSmall = others && (input.choice ?? "auto") === "auto" && total <= 4 && !input.fiber && !input.nvr && !rackEdited(input.edits);
  const panelsTheirs = cabling || input.ownersPanels === true || ownersSmall;
  const make = (eq: Equipment, key: string, tag: string, byOthers: boolean, lands: Landing[] = [], deviceId?: string): GearItem => ({ ...eq, key, tag, byOthers, lands, ...(deviceId ? { deviceId } : {}) });
  // The owner's switch, PDU and UPS name no model nobody gave: G01's key printed "HPE Aruba CX 6100 JL677A (by others)",
  // "APC AP9562 (by others)" for gear nobody had seen (blind test 2, job 03 bug 1). The BOM already says "the owner's
  // existing PoE switch" (Greenwich Twp, hub job 150 gap 1). A model he picks or types still wins (applyEdits below).
  // A box he set EDC's (gear set --by edc) is Plot's own pick again. Only in the owner's existing rack: a new rack with
  // the network by others still shows the model Plot sized it to.
  // An existing closet (wall marked existing) on the owner's network has the owner's rack too, whatever the drop count:
  // with six drops it printed "EWR Closed Lockable Wall Rack, 12U ... EWR-12-17SD (by others)" and an Aruba switch, a
  // UPS and a PDU by model, all nobody gave, where the same school's other closet, with four, read "Existing Rack (by
  // others)" (blind test set 4, job 04 round 3 bug 4). His rack pick (a size, or a box he changed) still wins.
  const ownersCloset = others && (input.closet.setting.wall === "existing" || input.ownersRack === true) && (input.choice ?? "auto") === "auto" && !rackEdited(input.edits);
  // Only an existing closet (wall or rack marked existing) holds the owner's existing gear. A new fit-out whose riser says
  // its panels are by others ("PP (By Others)") holds the owner's new gear: "Owner's existing UPS, field verify" read as
  // gear already on site (blind test set 7, job 01: six new telecom rooms, "switches by others", Schneider p.4 Note 1).
  const existingCloset = input.choice === "existing" || input.closet.setting.wall === "existing";
  const owners = (eq: Equipment, key: string): Equipment => (others && (input.choice === "existing" || ownersCloset) && input.edits?.get(key)?.byOthers !== false ? unnamedOwners(eq, existingCloset) : eq);
  // Patch panels, CAT6 first, each landing its drops on ports in tag order (a typed port wins).
  const panels: GearItem[] = [];
  // A panel model he picked on PP-1 that has more ports (Leviton 69586-U48) lands that many drops a panel: the typed
  // 48-port still landed 24 and Plot added a second panel, manager and PDU (Gamers Choice, hub job 76 gap 5).
  const perPanel = panelPortsOf(input.edits?.get("pp1")?.model);
  const cut = (drops: readonly Drop[], eq: Equipment, code: string) => {
    for (let at = 0; at < drops.length; at += perPanel) {
      const n = panels.length + 1;
      const lands = drops.slice(at, at + perPanel).map((d, k) => landing(d, code, d.typedPanel ?? `Port ${k + 1}`));
      panels.push(make(eq, `pp${n}`, `PP-${n}`, panelsTheirs, lands));
    }
  };
  const all = [...six, ...sixA, ...old];
  const perSwitch = portsPerSwitch(input.switchMaker);
  const needed = Math.max(switchCount(total, input.switches.length), Math.ceil(total / perSwitch));
  const oneSwitch = needed === 1 ? (poePlusPlusCloset(input, total) ? GEAR.SW48BT! : switchFor(input.switchMaker, total)) : undefined;
  const cameraHead = cameraHeadEnd(input, total, oneSwitch);
  // A camera closet's runs plug straight into the switch: no patch panel (cameraHeadEnd).
  if (!cameraHead) {
    cut(six, GEAR.PP6!, "A1");
    cut(sixA, GEAR.PP6A!, "A4");
  }
  const switches: GearItem[] = [];
  for (let s = 0; s < needed; s += 1) {
    const plan = input.switches[s];
    const lands = all.slice(s * perSwitch, (s + 1) * perSwitch).map((d, k) => landing(d, "", d.typedSwitch ?? `Port ${k + 1}`));
    switches.push(make(owners(needed === 1 && poePlusPlusCloset(input, total) ? GEAR.SW48BT! : switchFor(input.switchMaker, lands.length), `sw${s + 1}`), `sw${s + 1}`, plan?.name ?? input.switchNames?.[s - input.switches.length] ?? (s === 0 && input.firstSwitchName ? input.firstSwitchName : `SW-${s + 1}`), others, lands, plan?.id));
  }
  // A small site (four drops or fewer on one 8-port switch, no fiber or recorder) takes the switch and its patch panel
  // on a 4-space wall mount: no cable manager, PDU or UPS (Lebanon Library, hub job 155 gap 1: EDC's calc buys only the
  // switch for four cameras, where Plot drew a 12U rack with a 2000 VA UPS).
  // His 4-space pick on a one-switch closet is the same small fill: the switch and its panel, no manager, PDU or UPS
  // (Red Bank Marine Park, hub job 166 gap 3: Plot filled 7U and warned the 4U rack was too small).
  const small = (((input.choice ?? "auto") === "auto" && total <= 4 && switches[0]?.id === GEAR.SW8!.id) || input.choice === "4" || input.choice === "3") && switches.length === 1 && !input.fiber && !input.nvr && !rackEdited(input.edits);
  // Top to bottom.
  const top: GearItem[] = [];
  if (input.fiber) top.push(make(GEAR.FE!, "fe", "FE-1", cabling));
  let left = [...panels];
  // Each cable manager has a tag, HCM-1 up, so `gear set` can name it (Somerset, job 07 gap 17: it took the hidden id hcm0).
  let managers = 0;
  const manager = (key: string): GearItem => make(GEAR.HCM!, key, `HCM-${(managers += 1)}`, panelsTheirs);
  switches.forEach((sw, s) => {
    if (!small && !cameraHead) top.push(manager(`hcm${s}`));
    if (left.length) top.push(left.shift()!);
    top.push(sw);
    if (left.length) top.push(left.shift()!);
  });
  if (left.length) top.push(manager("hcmx"), ...left);
  left = [];
  if (input.nvr) top.push(make(input.eagleEye ? GEAR.NVREE! : recorderFor(input.nvrMakers ?? []), "nvr", input.nvrTag ?? "NVR-1", input.nvrTheirs === true || (others && !input.nvrOurs)));
  let bottom = switches.length && !small && !cameraHead ? [make(owners(GEAR.PDU!, "pdu"), "pdu", "PDU-1", others), make(owners(GEAR.UPS!, "ups"), "ups", "UPS-1", others)] : [];
  const edits = input.edits;
  if (edits && edits.size > 0) {
    const hidden = input.hidden ?? [];
    const kept = applyEdits(top, edits, hidden, false);
    bottom = applyEdits(bottom, edits, hidden, false);
    const taken = input.taken ?? new Set<string>();
    for (const g of [...kept, ...bottom]) if (g.tag) taken.add(g.tag);
    insertInRack(kept, bottom, addedItems(edits, taken, true));
    top.length = 0;
    top.push(...kept);
  }
  const used = [...top, ...bottom].reduce((sum, i) => sum + (i.units ?? 0), 0);
  const spare = rackSpare(used);
  const auto = (cameraHead ? [GEAR.RACK6E!, ...RACKS] : RACKS).find((r) => (r.units ?? 0) >= used + spare) ?? RACKS[RACKS.length - 1]!;
  let picked = small ? (choice === "3" ? GEAR.RACK3! : GEAR.RACK4!) : choice !== "auto" && choice !== "existing" && choice !== "none" ? RACK_BY_CHOICE[choice] : auto;
  // Gear deeper than the 17 in EWR's 15 in (an i-PRO rack NVR, 21.5 in) takes the 22 in deep EWR of the same size.
  const deep = [...top, ...bottom].some((g) => (g.size?.d ?? 0) > EWR17_FITS_IN);
  if (deep && picked.id === GEAR.RACK12!.id) picked = GEAR.RACK12D!;
  if (deep && picked.id === GEAR.RACK16!.id) picked = GEAR.RACK16D!;
  // The existing rack is the owner's: drawn at the size the gear needs, by others, with only EDC's gear new.
  // A small site in a new closet the owner furnishes has the owner's rack too, but a new one: "Rack (by others)".
  const newOwnersSmall = ownersSmall && input.ownersNew === true && choice !== "existing";
  const existingRack = choice === "existing" || (ownersSmall && !newOwnersSmall) || (ownersCloset && input.closet.setting.wall === "existing");
  const frameEq = existingRack ? { ...auto, label: "Existing Rack", maker: "", description: "Existing Rack (by others)", partNumber: "" } : ownersCloset || newOwnersSmall ? { ...auto, label: "Rack", maker: "", description: "Rack (by others)", partNumber: "" } : picked;
  const units = Math.max(frameEq.units!, used);
  const warning = units > frameEq.units! ? `The gear takes ${used}U and the ${frameEq.units}U rack holds ${frameEq.units}U. Pick a bigger rack.` : undefined;
  const placed: GearItem[] = [];
  let at = units;
  for (const g of top) { at -= g.units!; placed.push({ ...g, rackU: { at: at + 1, units: g.units! } }); }
  let low = 1;
  for (const g of bottom.slice().reverse()) { placed.push({ ...g, rackU: { at: low, units: g.units! } }); low += g.units!; }
  const plotFrame = make(frameEq, "rack", `RACK-${floorLabel(input.closet.floor)}-${String(input.rackNumber ?? 1).padStart(2, "0")}`, others || choice === "existing");
  // A wall rack he stands on the floor (a scope that says "floor mounted") draws on the floor, not on the plywood.
  const onWall = !FLOOR_RACKS.has(frameEq.id) && edits?.get("rack")?.stand !== "floor";
  const frame = editBox(plotFrame, edits?.get("rack"), onWall).item ?? plotFrame;
  // The camera closet's UPS is EDC's 1500 VA one on a wall shelf beside the rack; a change he made to UPS-1 still holds.
  const shelfUps = cameraHead ? editBox(make(GEAR.UPSE!, "ups", "UPS-1", false), edits?.get("ups"), true) : null;
  if (shelfUps?.hidden) input.hidden?.push(shelfUps.hidden);
  const wallBoxes = shelfUps?.item ? [shelfUps.item] : [];
  return { frame, items: placed.sort((a, b) => b.rackU!.at - a.rackU!.at), onWall, ...(warning ? { warning } : {}), ...(wallBoxes.length ? { wallBoxes } : {}) };
}

/**
 * A closet of cameras on EDC's network with one switch takes what EDC's camera calculators buy: the switch in EDC's 6U
 * wall rack and EDC's 1500 VA UPS on a wall shelf, with no patch panel, cable manager or PDU. Hillsdale Memorial Park
 * (Verkada Calculator 3.7, Parts Calculator rows 42 to 47): LENSUPS1500a, JL809A, Echogear 6U wall rack, for 12
 * cameras. Drinq Linq (i-PRO Calculator 3.4, Bill of Materials): JL686B#ABA and LENSUPS1500a for 27 cameras. Paterson
 * Charter (hub job 164 gap 5): JL809A and a LENS 1500 VA UPS with its shelf for 26 cameras. None buys a patch panel; Cape
 * May's three camera calculators do (rule-evidence-audit.md, owner's call, fixes 38). The switch must fit on the UPS
 * (SHELF_UPS_AMPS), else the closet keeps the rack kit and its 2000 VA UPS. Four drops or fewer keep the small 4U fill.
 */
function cameraHeadEnd(input: RackInput, total: number, sw: Equipment | undefined): boolean {
  if (!input.camerasOnly || !sw || input.byOthers || input.cablingByOthers || input.ownersPanels) return false;
  if ((input.choice ?? "auto") !== "auto" || input.fiber || input.nvr || total <= 4 || input.switches.length > 1) return false;
  if ((sw.amps ?? 0) > SHELF_UPS_AMPS) return false;
  // A rack he changed, or a rack box he added, brings back the rack kit. A patch panel he adds goes in the 6U rack.
  const edits = input.edits;
  if (!edits || edits.size === 0) return true;
  if (edits.get("rack")) return false;
  return !addedBoxes(edits).some(({ eq }) => eq.units !== undefined && eq.kind !== "patchPanel");
}

/** The generic recorder, its words naming the makers of the cameras it records: "for the Avigilon cameras". */
export function recorderFor(makers: readonly string[]): Equipment {
  const nvr = GEAR.NVR!;
  if (makers.length === 0) return nvr;
  const list = makers.length === 1 ? makers[0]! : `${makers.slice(0, -1).join(", ")} and ${makers[makers.length - 1]}`;
  return { ...nvr, description: `Network Video Recorder for the ${list} cameras (model per the camera schedule)` };
}

/** The owner's new switch's words in a new closet; the Bill of Materials reads them to say "the owner's PoE switch". */
export const OWNERS_NEW_SWITCH = "Owner's PoE switch";

/** Words for the owner's own box Plot drew to size the rack: no maker or model, and a reminder to check it on site. */
const OWNERS_WORDS: Partial<Record<Equipment["kind"], { label: string; description: string }>> = {
  networkSwitch: { label: "Owner's Switch", description: "Owner's existing PoE switch, field verify" },
  pdu: { label: "Owner's PDU", description: "Owner's existing rack PDU, field verify" },
  ups: { label: "Owner's UPS", description: "Owner's existing UPS, field verify" },
};

/** The owner's new gear in a new closet (a fit-out with the network by others): nothing on site to verify yet. */
const OWNERS_NEW_WORDS: Partial<Record<Equipment["kind"], { label: string; description: string }>> = {
  networkSwitch: { label: "Owner's Switch", description: OWNERS_NEW_SWITCH },
  pdu: { label: "Owner's PDU", description: "Owner's rack PDU" },
  ups: { label: "Owner's UPS", description: "Owner's UPS" },
};

/**
 * The owner's switch, PDU or UPS with no maker or model: Plot sized it, nobody named it. Other gear is unchanged.
 * existing false: a new closet's, so it says nothing of gear already on site.
 */
export function unnamedOwners(eq: Equipment, existing = true): Equipment {
  const words = (existing ? OWNERS_WORDS : OWNERS_NEW_WORDS)[eq.kind];
  if (!words) return eq;
  const { art: _art, outputVa: _va, ...rest } = eq;
  return { ...rest, ...words, maker: "", partNumber: "" };
}

/**
 * Whether he changed the rack itself: any edit but a box he added on the wall (one with no rack units), or a box he only
 * handed to the owner (`gear set ... --by others`, nothing else changed). Handing the recorder to the owner in the owner's
 * existing closet turned the rack, switch, PDU and UPS into Plot's sized models "(by others)" (SRW18USDP, JL675A,
 * AP9562, SMX2000LVUS), where the same school district's other ten existing closets read "Owner's existing ..., field
 * verify" (blind test set 7, job 03 round 2 bug 3: TC-B at E.P. Clarke and TC-A at Lincoln, NVR-2 and NVR-3 by others).
 */
function rackEdited(edits: ReadonlyMap<string, SlotEdit> | undefined): boolean {
  if (!edits || edits.size === 0) return false;
  const onWall = new Set(addedBoxes(edits).filter(({ eq }) => eq.units === undefined).map(({ slot }) => slot));
  const handedOver = (edit: SlotEdit): boolean => (edit.byOthers === true || edit.ownerFurnished === true) && Object.keys(edit).every((prop) => prop === "byOthers" || prop === "ownerFurnished");
  return [...edits].some(([slot, edit]) => !onWall.has(slot) && !handedOver(edit));
}
