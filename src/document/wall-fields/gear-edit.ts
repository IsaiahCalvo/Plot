import { fitsAs, GEAR, type Equipment, type GearKind } from "./catalog.ts";
import { addedBoxes, type GearProp, type ModelPick, type SlotEdit } from "./gear-overrides.ts";
import type { GearItem } from "./gear.ts";

/**
 * Plot's boxes with his changes on them (gear-overrides.ts): the model
 * swapped, the by-others mark, the offset on the wall, hidden boxes set
 * aside, and his added boxes made into GearItems. Each changed box carries
 * `hand` (which props are his) and `plot` (what Plot picked), so the closet
 * card can mark it and offer Plot's value.
 */

/** What Plot picked for a box, before his change. */
export type PlotPick = { readonly id: string; readonly maker: string; readonly partNumber: string; readonly description: string; readonly byOthers: boolean; readonly size?: Equipment["size"]; readonly units?: number };

/** Can he swap this box's model or hide it? Not a box that is a Device on the plan or part of a panel: change those on the plan. */
export function fixedBox(item: Pick<GearItem, "deviceId" | "panelTag" | "kind">): boolean {
  // A stand-in panel's box (panelTag null: doors with no ACP on the plan, such as an intercom door's lock supply)
  // has no Device to change, so the closet's own box commands change it (Clifton access gap 2).
  return item.kind === "rack" || item.deviceId !== undefined || (item.panelTag !== undefined && item.panelTag !== null);
}

const EQ_FIELDS = ["id", "kind", "label", "maker", "description", "partNumber", "size", "amps", "power", "units", "doors", "art", "front", "rear", "drops"] as const;

/** The box with another catalog box's facts, keeping where it is, its tag and what lands on it. */
function withEquipment(item: GearItem, eq: Equipment): GearItem {
  const base = { ...item } as Record<string, unknown>;
  for (const field of EQ_FIELDS) delete base[field];
  return { ...(base as unknown as GearItem), ...eq };
}

/** The box a model pick makes of Plot's box: a catalog box of the same kind, or a typed part number, a plain box at his size or Plot's. */
export function swapped(item: GearItem, pick: ModelPick): GearItem | null {
  if ("id" in pick) {
    const eq = GEAR[pick.id];
    return eq && fitsAs(eq, item) ? withEquipment(item, eq) : null;
  }
  const part = pick.partNumber.trim();
  // Another maker's part draws its own current, not the box it replaced (Davion gap 12: a UXG-Lite typed
  // over a 24-port switch printed the switch's 3.40 A). Unset, the row reads "Per maker" until he gives --amps.
  const { art: _art, amps: _amps, power: _power, ...rest } = item;
  const units = item.units !== undefined ? pick.units ?? item.units : undefined;
  const dimensions = units !== undefined ? { ...item.size, h: units * 1.75 } : { ...item.size, w: pick.widthIn ?? item.size.w, h: pick.heightIn ?? item.size.h };
  const size = { ...dimensions, d: pick.depthIn ?? dimensions.d };
  const said = pick.description?.trim();
  // His words name the box in its key and bar too, not the kind it replaced ("PoE Switch, 24P").
  return { ...rest, id: `typed:${part}`, ...(said ? { label: said } : {}), maker: pick.maker?.trim() ?? "", description: said || item.label, partNumber: part, size, ...(pick.front ? { front: pick.front } : {}), ...(pick.rear ? { rear: pick.rear } : {}), ...(units !== undefined ? { units } : {}), ...(pick.amps !== undefined ? { amps: pick.amps } : item.amps !== undefined || item.power ? { power: "Per maker" } : {}) };
}

/** One of Plot's boxes with its changes; null when he hid it. */
export function editBox(item: GearItem, edit: SlotEdit | undefined, onWall: boolean): { item: GearItem | null; hidden: GearItem | null } {
  if (!edit) return { item, hidden: null };
  const hand: GearProp[] = [];
  const plot: PlotPick = { id: item.id, maker: item.maker, partNumber: item.partNumber, description: item.description, byOthers: item.byOthers, size: item.size, ...(item.units !== undefined ? { units: item.units } : {}) };
  let out = item;
  if (edit.model && !fixedBox(item)) {
    const next = swapped(out, edit.model);
    if (next) { out = "partNumber" in edit.model ? { ...next, typed: edit.model } : next; hand.push("model"); }
  } else if (edit.model && item.kind === "rack" && "partNumber" in edit.model && edit.model.partNumber.trim()) {
    // His own rack part (gear-actions.ts typedRack): its words, at the size the closet's rack choice gives.
    const said = edit.model.description?.trim();
    out = { ...out, partNumber: edit.model.partNumber.trim(), maker: edit.model.maker?.trim() ?? "", ...(said ? { description: said, label: said } : {}), typed: edit.model };
    hand.push("model");
  }
  if (edit.byOthers !== undefined) { out = { ...out, byOthers: edit.byOthers }; hand.push("byOthers"); }
  if (edit.ownerFurnished) { out = { ...out, byOthers: true, ownerFurnished: true }; hand.push("ownerFurnished"); }
  if (edit.offset && onWall) { out = { ...out, offset: edit.offset }; hand.push("offset"); }
  if (edit.openPorts !== undefined && item.kind === "networkSwitch") { out = { ...out, openPorts: edit.openPorts }; hand.push("openPorts"); }
  if (edit.stand === "floor" && item.kind === "rack") { out = { ...out, stand: "floor" }; hand.push("stand"); }
  if (edit.box) hand.push("box");
  const marked = hand.length > 0 || (edit.hidden && !fixedBox(item)) ? { ...out, hand, plot } : out;
  if (edit.hidden && !fixedBox(item)) return { item: null, hidden: { ...marked, hand: [...hand, "hidden"] } };
  return { item: marked, hidden: null };
}

const TAG_PREFIX: Partial<Record<GearKind, string>> = {
  fiberEnclosure: "FE", patchPanel: "PP", networkSwitch: "SW", pdu: "PDU", ups: "UPS", nvr: "NVR", gateway: "GW", alarmPanel: "AP", lockPower: "LPS", cableManager: "HCM", kvm: "KVM", console: "LCD", workstation: "WS",
};

/** The analog paging backup set's boxes (`closet backup`), tagged by what they do: BA-1 the backup amp, TR-1 a zone's transfer relay. */
const ID_PREFIX: Readonly<Record<string, string>> = { TPU250: "BA", RB1224: "TR", RBSNTTL: "PTT", BC100: "PTB", AL600CB: "PS", VAR1: "VAR", PRS40C: "VPS", IXWMA: "ICR", TBB: "TBB", TMGB: "TMGB", TGB: "TGB", LADDER12: "LR", LADDER18: "LR", LADDER24: "LR", SLEEVE: "SLV" };

/** The next tag of a prefix free among the closet's boxes: FE-2 beside FE-1. */
function nextTag(prefix: string, taken: ReadonlySet<string>): string {
  for (let n = 1; ; n += 1) if (!taken.has(`${prefix}-${n}`)) return `${prefix}-${n}`;
}

/** His added boxes as GearItems, tagged; `rack` true for the ones that go in the rack (they have rack units). */
export function addedItems(edits: ReadonlyMap<string, SlotEdit>, taken: Set<string>, rack: boolean): GearItem[] {
  const out: GearItem[] = [];
  for (const { slot, box, eq } of addedBoxes(edits)) {
    if ((eq.units !== undefined) !== rack) continue;
    const prefix = ID_PREFIX[eq.id] ?? TAG_PREFIX[eq.kind];
    const tag = box.tag?.trim() || (prefix ? nextTag(prefix, taken) : "");
    if (tag) taken.add(tag);
    const item: GearItem = { ...eq, key: slot, tag, byOthers: false, lands: [], added: true };
    // Hiding a box he added takes it out (gear actions), so only its other changes apply here.
    const edited = editBox(item, edits.get(slot), !rack).item;
    if (edited) out.push(edited);
  }
  return out;
}

/** Where an added rack box goes, top to bottom: a fiber enclosure under Plot's, the recorder after the panels, the rest above the recorder. */
export function insertInRack(top: GearItem[], bottom: GearItem[], added: readonly GearItem[]): void {
  for (const item of added) {
    if (item.kind === "pdu" || item.kind === "ups") { bottom.unshift(item); continue; }
    if (item.kind === "fiberEnclosure") {
      const last = top.map((g) => g.kind).lastIndexOf("fiberEnclosure");
      top.splice(last + 1, 0, item);
      continue;
    }
    if (item.kind === "nvr") { top.push(item); continue; }
    const nvr = top.findIndex((g) => g.kind === "nvr");
    if (nvr < 0) top.push(item);
    else top.splice(nvr, 0, item);
  }
}
