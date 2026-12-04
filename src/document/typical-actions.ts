import { categoryFor } from "./block-add.ts";
import { CableTypeError, requireCableCode, withCablesNamed, type CableType } from "./cable-types.ts";
import {
  DeviceLinkError,
  parseCableText,
  parseTypicalText,
  syncDeviceLinks,
  withCableChoice,
  withTypicalChoice,
  defaultCableFor,
  sameCable,
  type CableSpec,
  type TypicalSlot,
} from "./device-links.ts";
import { BLOCK_SYMBOL, FIGURE_IDS, defaultStencil, type Block, type Device, type FigureId, type Stencil } from "./device.ts";
import type { CustomArt } from "./custom-symbol.ts";
import { addBlockToStencil } from "./block-add.ts";
import { copyLibraryTypical } from "./typicals-library.ts";
import { pendingLibraryTypical } from "./block-defaults.ts";
import { libraryCodeOf, libraryCopyEdited, withTypeRefs } from "./typical-numbers.ts";
import { WiringError, type WiringEdit } from "./typical-wiring.ts";
import { applyWiringEdit } from "./typical-wiring-edit.ts";
import { parseWiring } from "./typical-wiring-parse.ts";
import type { PartSpec, TypicalSpec } from "./typical-gen/types.ts";
import { keyNumbers } from "./typical-gen/parts.ts";
import { wiringUnderRule } from "./cable-rule-labels.ts";
import {
  emptyOperation,
  nextTypicalNumber,
  requireFamily,
  partQty,
  requireTypicalNumber,
  TYPICAL_KIND_INFO,
  TypicalError,
  typicalCode,
  type Typical,
  type TypicalDrawing,
  type TypicalKind,
  type TypicalOperation,
  type TypicalPart,
} from "./typicals.ts";

/**
 * Every Typical and Cable edit, each one action so each is one undo step (the
 * history holds whole documents). The Typicals panel, the right panel, the
 * schedule grid and the Block default all write through here.
 */

export type TagStyle = "auto" | "name" | "bubble";
/** His pick for the job's bubble ring; Auto (or none saved) lets Plot choose. */
export type TagFitPick = "auto" | "regular" | "compact";

export type TypicalPatch = Partial<{
  title: string;
  subtitle: string;
  drawing: TypicalDrawing;
  parts: readonly TypicalPart[];
  operation: Partial<TypicalOperation>;
  notes: readonly string[];
  defaultCable: CableSpec;
  cableLabelRule: string;
  pinned: boolean;
}>;

export type TypicalAction =
  | { readonly type: "addCableType"; readonly cableType: Omit<CableType, "id"> & { readonly id?: string } }
  | { readonly type: "editCableType"; readonly cableTypeId: string; readonly patch: Partial<Omit<CableType, "id">> }
  | { readonly type: "deleteCableType"; readonly cableTypeId: string }
  | { readonly type: "addTypical"; readonly kind: TypicalKind; readonly family?: string; readonly id?: string; readonly patch?: TypicalPatch }
  /** With `deviceIds`, the copy is also set on those Devices (the rail's library pick): one undo step. */
  | { readonly type: "copyLibraryTypical"; readonly typical: Typical; readonly cableTypes: readonly CableType[]; readonly id?: string; readonly deviceIds?: readonly string[] }
  /** Several library Typicals at once (the New Typical window's "Add all" for a file that names them): one undo step. */
  | { readonly type: "copyLibraryTypicals"; readonly typicals: readonly Typical[]; readonly cableTypes: readonly CableType[]; readonly ids?: readonly string[] }
  /** A copy of a job Typical, numbered next in its family, to change for one job (Revit's Duplicate type). */
  | { readonly type: "duplicateTypical"; readonly typicalId: string; readonly id?: string }
  | { readonly type: "editTypical"; readonly typicalId: string; readonly patch: TypicalPatch }
  /** One terminal or landing edit in the terminal editor: one undo step. */
  | { readonly type: "editTypicalWiring"; readonly typicalId: string; readonly edit: WiringEdit }
  /** The whole wiring at once (parts, terminals, cables, landings), as the command line writes it: one undo step. */
  | { readonly type: "setTypicalWiring"; readonly typicalId: string; readonly wiring: TypicalSpec }
  | { readonly type: "setTypicalCode"; readonly typicalId: string; readonly family: string; readonly number: number }
  | { readonly type: "renumberTypicals"; readonly family: string }
  /** toLibrary: a Block that defaulted to this unused library copy points at the library entry again, waiting for its next Device. */
  | { readonly type: "deleteTypical"; readonly typicalId: string; readonly toLibrary?: boolean }
  | { readonly type: "setDeviceTypical"; readonly deviceIds: readonly string[]; readonly value: TypicalSlot | "default" }
  | { readonly type: "setDeviceCable"; readonly deviceIds: readonly string[]; readonly value: CableSpec | "default" }
  | { readonly type: "setDeviceLinkText"; readonly deviceId: string; readonly field: "typical" | "cable"; readonly text: string }
  | { readonly type: "setBlockDefaultTypical"; readonly blockId: string; readonly typicalId: string | null }
  /** A new Block for a device kind the Stencil lacks (block-add.ts): name, figure, tag prefix, Category. */
  | { readonly type: "addBlock"; readonly customArt?: CustomArt; readonly name: string; readonly figure: string; readonly prefix?: string; readonly category?: string; readonly typicalId?: string }
  /** Rename a Block, or give it the words its box prints on the plan (null: back to the name's). */
  | { readonly type: "editBlock"; readonly blockId: string; readonly name?: string; readonly symbol?: string | null; readonly figure?: string; readonly category?: string }
  /** Take an unused Block out of the job's Blocks. */
  | { readonly type: "deleteBlock"; readonly blockId: string }
  /** Move placed Devices to another Block, keeping their tags. */
  | { readonly type: "setDeviceBlock"; readonly deviceIds: readonly string[]; readonly blockId: string }
  | { readonly type: "setTagStyle"; readonly style: TagStyle }
  /** The job's bubble ring: Auto picks by plan scale and crowding (print-devices.ts `tagFitOf`). */
  | { readonly type: "setTagFit"; readonly fit: TagFitPick };

export const TYPICAL_ACTION_TYPES: readonly TypicalAction["type"][] = [
  "addCableType", "editCableType", "deleteCableType", "addTypical", "copyLibraryTypical", "copyLibraryTypicals", "duplicateTypical", "editTypical", "editTypicalWiring", "setTypicalWiring", "setTypicalCode",
  "renumberTypicals", "deleteTypical", "setDeviceTypical", "setDeviceCable", "setDeviceLinkText", "setBlockDefaultTypical", "setTagStyle", "setTagFit",
  "addBlock", "editBlock", "deleteBlock", "setDeviceBlock",
];

export function isTypicalAction(action: { readonly type: string }): action is TypicalAction {
  return (TYPICAL_ACTION_TYPES as readonly string[]).includes(action.type);
}

export type TypicalHost = {
  readonly cableTypes: readonly CableType[];
  readonly typicals: readonly Typical[];
  readonly devices: readonly Device[];
  readonly stencil: Stencil;
  readonly tagStyle?: TagStyle;
  readonly tagFit?: TagFitPick;
};

export class TypicalActionError extends Error {
  readonly name = "TypicalActionError";
}

function fail(error: unknown, fallback: string): never {
  if (error instanceof TypicalActionError) throw error;
  if (error instanceof TypicalError || error instanceof CableTypeError || error instanceof DeviceLinkError || error instanceof WiringError) throw new TypicalActionError(error.message);
  throw new TypicalActionError(error instanceof Error ? error.message : fallback);
}

function requireTypical(host: TypicalHost, id: string): Typical {
  const typical = host.typicals.find((item) => item.id === id);
  if (!typical) throw new TypicalActionError("That Typical is not in this Project");
  return typical;
}

function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function blankTypical(input: { id: string; kind: TypicalKind; family: string; number: number }): Typical {
  return {
    id: input.id,
    kind: input.kind,
    family: input.family,
    number: input.number,
    title: TYPICAL_KIND_INFO[input.kind].titleWord,
    subtitle: "",
    drawing: { kind: "none" },
    parts: [],
    operation: emptyOperation(),
    notes: [],
    defaultCable: { kind: "tbd" },
    cableLabelRule: "",
    pinned: false,
  };
}

function patched(typical: Typical, patch: TypicalPatch): Typical {
  const parts = patch.parts?.map((part, index) => {
    const { qty: _qty, ...row } = part;
    // A count of one is no count: the row keeps qty only for 2 or more (Camden gap 4).
    return { ...row, key: row.key > 0 ? row.key : index + 1, description: part.description.trim(), ...(partQty(part) !== 1 ? { qty: partQty(part) } : {}) };
  });
  return {
    ...typical,
    ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
    ...(patch.subtitle !== undefined ? { subtitle: patch.subtitle.trim() } : {}),
    ...(patch.drawing !== undefined ? { drawing: patch.drawing } : {}),
    ...(parts ? { parts } : {}),
    ...(patch.operation ? { operation: { ...typical.operation, ...patch.operation } } : {}),
    ...(patch.notes ? { notes: patch.notes.map((note) => note.trim()).filter(Boolean) } : {}),
    ...(patch.defaultCable ? { defaultCable: patch.defaultCable } : {}),
    ...(patch.cableLabelRule !== undefined ? { cableLabelRule: patch.cableLabelRule.trim(), ...ruledWiring(typical, patch.cableLabelRule.trim(), patch.drawing) } : {}),
    ...(patch.pinned !== undefined ? { pinned: patch.pinned } : {}),
  };
}

/** The wiring's cable labels under a new label rule (cable-rule-labels.ts), wherever the Typical keeps its wiring. */
function ruledWiring(typical: Typical, rule: string, drawing: TypicalPatch["drawing"]): Partial<Pick<Typical, "wiring" | "drawing">> {
  if (typical.wiring) {
    const wiring = wiringUnderRule(typical.wiring, typical.cableLabelRule, rule);
    return wiring === typical.wiring ? {} : { wiring };
  }
  const now = drawing ?? typical.drawing;
  const held = now.kind === "generated" ? (now.spec as TypicalSpec | null) : null;
  if (!held || !Array.isArray(held.cables)) return {};
  const spec = wiringUnderRule(held, typical.cableLabelRule, rule);
  return spec === held ? {} : { drawing: { ...now, spec } as Typical["drawing"] };
}

function usedBy(host: TypicalHost, typicalId: string): Device[] {
  return host.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typicalId && device.typical.override);
}

function cableUsed(host: TypicalHost, cableTypeId: string): { devices: number; typicals: number } {
  const inSpec = (spec: CableSpec | null | undefined): boolean => spec?.kind === "list" && spec.items.some((item) => item.cableTypeId === cableTypeId);
  return { devices: host.devices.filter((device) => inSpec(device.cable)).length, typicals: host.typicals.filter((item) => inSpec(item.defaultCable)).length };
}

/** Why a cable in use can't go, naming what uses it (UI audit 40): "38 Devices and 3 Typicals use cable A1. …" */
function cableInUseWords(code: string, used: { devices: number; typicals: number }): string {
  const one = (n: number, noun: string): string => (n === 0 ? "" : `${n} ${noun}${n === 1 ? "" : "s"}`);
  const who = [one(used.devices, "Block"), one(used.typicals, "Typical")].filter(Boolean).join(" and ");
  const single = used.devices + used.typicals === 1;
  return `${who} ${single ? "uses" : "use"} cable ${code}. Give ${single ? "it" : "them"} another cable first`;
}

/** Every Device brought in step with its Block and Typical defaults. Same array back when none moved. */
export function syncAllDeviceLinks(host: TypicalHost): readonly Device[] {
  const defaults = new Map(host.stencil.blocks.map((block) => [block.id, block.defaultTypicalId]));
  let changed = false;
  const devices = host.devices.map((device) => {
    const next = syncDeviceLinks(device, defaults.get(device.blockId), host.typicals);
    changed ||= next !== device;
    return next;
  });
  return changed ? devices : host.devices;
}

function editDevices(host: TypicalHost, ids: readonly string[], work: (device: Device) => Device): readonly Device[] {
  const wanted = new Set(ids);
  if (wanted.size === 0 || !host.devices.some((device) => wanted.has(device.id))) throw new TypicalActionError("Pick a Block first");
  return host.devices.map((device) => (wanted.has(device.id) ? work(device) : device));
}

export function applyTypicalAction(host: TypicalHost, action: TypicalAction): Partial<TypicalHost> {
  try {
    return applyCore(host, action);
  } catch (error) {
    fail(error, "Plot can't make that Typical edit");
  }
}

function applyCore(host: TypicalHost, action: TypicalAction): Partial<TypicalHost> {
  switch (action.type) {
    case "addCableType": {
      const code = requireCableCode(action.cableType.code, host.cableTypes);
      const id = action.cableType.id ?? newId("cable");
      if (host.cableTypes.some((item) => item.id === id)) throw new TypicalActionError("That Cable Type is already here");
      return { cableTypes: [...host.cableTypes, { ...action.cableType, id, code }] };
    }
    case "editCableType": {
      const current = host.cableTypes.find((item) => item.id === action.cableTypeId);
      if (!current) throw new TypicalActionError("That Cable Type is not in this Project");
      const code = action.patch.code === undefined ? current.code : requireCableCode(action.patch.code, host.cableTypes, current.id);
      return { cableTypes: host.cableTypes.map((item) => (item.id === current.id ? { ...item, ...action.patch, code } : item)) };
    }
    case "deleteCableType": {
      const current = host.cableTypes.find((item) => item.id === action.cableTypeId);
      if (!current) throw new TypicalActionError("That Cable Type is not in this Project");
      const used = cableUsed(host, current.id);
      if (used.devices + used.typicals > 0) throw new TypicalActionError(cableInUseWords(current.code, used));
      return { cableTypes: host.cableTypes.filter((item) => item.id !== current.id) };
    }
    default:
      return applyTypicalCore(host, action);
  }
}

function applyTypicalCore(host: TypicalHost, action: TypicalAction): Partial<TypicalHost> {
  switch (action.type) {
    case "addTypical": {
      const family = requireFamily(action.family ?? TYPICAL_KIND_INFO[action.kind].families[0]!);
      const id = action.id ?? newId("typical");
      if (host.typicals.some((item) => item.id === id)) throw new TypicalActionError("That Typical is already here");
      const made = blankTypical({ id, kind: action.kind, family, number: nextTypicalNumber(host.typicals, family) });
      return { typicals: [...host.typicals, action.patch ? patched(made, action.patch) : made] };
    }
    case "copyLibraryTypical": {
      const copied = copyLibraryTypical({ typicals: host.typicals, cableTypes: host.cableTypes, overrides: (host as { overrides?: Readonly<Record<string, unknown>> }).overrides }, action.typical, action.cableTypes, action.id);
      // Its words name library codes ("(Type C1)" on M4): each one the job holds under another code reads that code
      // (Avon gap 10: M4's C1 pointed at the job's C1, an LE lock).
      const libToJob = new Map(host.typicals.filter((item) => item.library && libraryCodeOf(item) !== typicalCode(item)).map((item) => [libraryCodeOf(item), typicalCode(item)] as const));
      const typical = libToJob.size ? withTypeRefs([copied.typical], libToJob)[0]! : copied.typical;
      const added = { typicals: [...host.typicals, typical], cableTypes: copied.cableTypes };
      if (!action.deviceIds?.length) return added;
      // The rail's library pick: copied in and set on the picked Devices, one undo step.
      const value = { kind: "ref" as const, typicalId: typical.id };
      return { ...added, devices: editDevices({ ...host, ...added }, action.deviceIds, (device) => withTypicalChoice(device, value)) };
    }
    case "copyLibraryTypicals": {
      let now: { typicals: readonly Typical[]; cableTypes: readonly CableType[]; overrides?: Readonly<Record<string, unknown>> } = { typicals: host.typicals, cableTypes: host.cableTypes, overrides: (host as { overrides?: Readonly<Record<string, unknown>> }).overrides };
      action.typicals.forEach((source, i) => {
        const copied = copyLibraryTypical(now, source, action.cableTypes, action.ids?.[i]);
        const libToJob = new Map(now.typicals.filter((item) => item.library && libraryCodeOf(item) !== typicalCode(item)).map((item) => [libraryCodeOf(item), typicalCode(item)] as const));
        const typical = libToJob.size ? withTypeRefs([copied.typical], libToJob)[0]! : copied.typical;
        now = { ...now, typicals: [...now.typicals, typical], cableTypes: copied.cableTypes };
      });
      return now;
    }
    case "duplicateTypical": {
      const current = requireTypical(host, action.typicalId);
      const id = action.id ?? newId("typical");
      if (host.typicals.some((item) => item.id === id)) throw new TypicalActionError("That Typical is already here");
      // A new Typical of his own: no library link (Save back adds it as new), not pinned, no Device on it yet.
      const { library: _library, ...rest } = current;
      const copy: Typical = { ...rest, id, number: nextTypicalNumber(host.typicals, current.family), pinned: false };
      return { typicals: [...host.typicals, copy] };
    }
    case "editTypical": {
      const current = requireTypical(host, action.typicalId);
      return { typicals: host.typicals.map((item) => (item.id === current.id ? patched(item, action.patch) : item)) };
    }
    case "editTypicalWiring": {
      const current = requireTypical(host, action.typicalId);
      if (!current.wiring) throw new TypicalActionError(`${typicalCode(current)} has no wiring to edit`);
      const wiring = applyWiringEdit(current.wiring, action.edit);
      if (wiring === current.wiring) return {};
      const parts = action.edit.op === "replacePart" ? partsAfterSwap(current, wiring, action.edit.part) : current.parts;
      return { typicals: host.typicals.map((item) => (item.id === current.id ? { ...item, wiring, parts } : item)) };
    }
    case "setTypicalWiring": {
      const current = requireTypical(host, action.typicalId);
      const wiring = parseWiring(action.wiring);
      if (!wiring) throw new TypicalActionError("That is not wiring: it needs a context, parts and cables");
      // A Typical with no picture yet is drawn from its new wiring.
      const drawing = current.drawing.kind === "none" ? { kind: "generated" as const, generator: "typical-gen", spec: null } : current.drawing;
      return { typicals: host.typicals.map((item) => (item.id === current.id ? { ...item, wiring, drawing } : item)) };
    }
    case "setTypicalCode": {
      const current = requireTypical(host, action.typicalId);
      const family = requireFamily(action.family);
      const number = requireTypicalNumber(action.number);
      const clash = host.typicals.find((item) => item.id !== current.id && item.family === family && item.number === number);
      if (clash) throw new TypicalActionError(`${family}${number} is already a Typical; the next free ${family} is ${family}${nextTypicalNumber(host.typicals.filter((item) => item.id !== current.id), family)}`);
      const typicals = host.typicals.map((item) => (item.id === current.id ? { ...item, family, number } : item));
      return { typicals: withTypeRefs(typicals, new Map([[typicalCode(current), `${family}${number}`]])) };
    }
    case "renumberTypicals": {
      const family = requireFamily(action.family);
      const inFamily = host.typicals.filter((item) => item.family === family).sort((a, b) => a.number - b.number);
      const numbers = new Map(inFamily.map((item, index) => [item.id, index + 1]));
      if (inFamily.every((item) => numbers.get(item.id) === item.number)) return {};
      const codes = new Map(inFamily.map((item) => [typicalCode(item), `${family}${numbers.get(item.id)!}`] as const));
      const typicals = host.typicals.map((item) => (numbers.has(item.id) ? { ...item, number: numbers.get(item.id)! } : item));
      return { typicals: withTypeRefs(typicals, codes) };
    }
    case "deleteTypical": {
      const current = requireTypical(host, action.typicalId);
      const pinnedOn = usedBy(host, current.id);
      if (pinnedOn.length > 0) {
        throw new TypicalActionError(`${typicalCode(current)} is set on ${pinnedOn.length === 1 ? pinnedOn[0]!.name : `${pinnedOn.length} Blocks`}; give ${pinnedOn.length === 1 ? "it" : "them"} another Typical first`);
      }
      // A Block that defaulted to it gives no default now; its Devices go blank with it. A library copy a batch brought in
      // and no Device kept (toLibrary) leaves the Block on the library entry, as a new job's Blocks start.
      const libraryId = action.toLibrary ? current.library?.id : undefined;
      const stencil = host.stencil.blocks.some((block) => block.defaultTypicalId === current.id)
        ? { ...host.stencil, blocks: host.stencil.blocks.map((block) => (block.defaultTypicalId === current.id ? (libraryId ? { ...block, defaultTypicalId: libraryId } : withoutDefault(block)) : block)) }
        : host.stencil;
      return { typicals: host.typicals.filter((item) => item.id !== current.id), stencil };
    }
    default:
      return applyDeviceCore(host, action);
  }
}

function withoutDefault<T extends { defaultTypicalId?: string }>(block: T): T {
  const { defaultTypicalId: _gone, ...rest } = block;
  return rest as T;
}

/**
 * A Typical set by hand on a Device whose cable only followed the old Typical, all of it existing cable (Midland Park,
 * hub job 110: 32 motions moved from I4 to I17 reused existing D4 wiring): the new Typical's own cable would buy and
 * pull new wire, so the Device keeps the existing cable, set on it, and Plot does not quietly swap it.
 */
function withTypicalKeepingExisting(host: TypicalHost, device: Device, value: TypicalSlot | "default"): Device {
  const next = withTypicalChoice(device, value);
  if (device.cable?.override === true || value === "default" || value.kind !== "ref") return next;
  const old = device.cable ?? (device.typical?.kind === "ref" ? defaultCableFor(device.typical, host.typicals) : null);
  if (!old || old.kind !== "list" || old.items.length === 0) return next;
  const existing = old.items.every((item) => host.cableTypes.find((type) => type.id === item.cableTypeId)?.existing === true);
  if (!existing || sameCable(old, defaultCableFor(value, host.typicals))) return next;
  return withCableChoice(next, { kind: "list", items: old.items });
}

function applyDeviceCore(host: TypicalHost, action: TypicalAction): Partial<TypicalHost> {
  switch (action.type) {
    case "setDeviceTypical": {
      if (action.value !== "default" && action.value.kind === "ref") requireTypical(host, action.value.typicalId);
      return { devices: editDevices(host, action.deviceIds, (device) => withTypicalKeepingExisting(host, device, action.value)) };
    }
    case "setDeviceCable":
      if (action.value !== "default" && action.value.kind === "list") {
        for (const item of action.value.items) {
          if (!host.cableTypes.some((type) => type.id === item.cableTypeId)) throw new TypicalActionError("That Cable Type is not in this Project");
        }
      }
      return { devices: editDevices(host, action.deviceIds, (device) => withCableChoice(device, action.value)) };
    case "setDeviceLinkText": {
      const text = action.text.trim();
      // "default" or "auto" hands the cell back to the Block or Typical.
      const back = /^(default|auto)$/i.test(text);
      if (action.field === "typical") {
        const value = back ? "default" : parseTypicalText(text, host.typicals);
        return { devices: editDevices(host, [action.deviceId], (device) => withTypicalKeepingExisting(host, device, value)) };
      }
      // A code the job takes only when used (A8, extended-reach CAT6) joins its Cable Types here.
      const types = back ? host.cableTypes : withCablesNamed(host.cableTypes, text);
      const value = back ? "default" : parseCableText(text, types);
      return { devices: editDevices(host, [action.deviceId], (device) => withCableChoice(device, value)), ...(types !== host.cableTypes ? { cableTypes: types } : {}) };
    }
    case "setBlockDefaultTypical": {
      if (!host.stencil.blocks.some((block) => block.id === action.blockId)) throw new TypicalActionError("That Block is not in this Template");
      // A library id the Block waits on (lib-alarm-i18) is fine: a drop copies it in (block-defaults.ts).
      if (action.typicalId && !pendingLibraryTypical(action.typicalId, host.typicals)) requireTypical(host, action.typicalId);
      const was = host.stencil.blocks.find((block) => block.id === action.blockId)?.defaultTypicalId;
      const blocks = host.stencil.blocks.map((block) =>
        block.id !== action.blockId ? block : action.typicalId ? { ...block, defaultTypicalId: action.typicalId } : withoutDefault(block),
      );
      // The library copy the Block took before, left with no Device and no Block, goes with the swap: an untouched copy
      // only numbered the next one up (Trenton McKnight, job 172 gap 7: the import's W1 stayed and job check asked to
      // renumber W1, W5). A copy he edited or pinned stays; so does a Typical of his own.
      const old = was && was !== action.typicalId ? host.typicals.find((item) => item.id === was) : undefined;
      const unused = !!old && !old.pinned && !!old.library?.id && !libraryCopyEdited(old)
        && !blocks.some((block) => block.defaultTypicalId === old.id)
        && usedBy(host, old.id).length === 0;
      return { stencil: { ...host.stencil, blocks }, ...(unused ? { typicals: host.typicals.filter((item) => item.id !== old!.id) } : {}) };
    }
    case "addBlock": {
      if (action.typicalId) requireTypical(host, action.typicalId);
      let made: ReturnType<typeof addBlockToStencil>;
      // A built-in Block of the same name that no Device uses yet (GW, which new jobs carry since the wireless lock
      // gateways of jobs 79 and 80) gives way to the one asked for, so an older script's `block add --name GW` still works.
      const wanted = action.name.trim().toLowerCase();
      const builtin = new Set(defaultStencil().blocks.map((block) => block.id));
      const spare = !action.customArt && host.stencil.blocks.find((block) => block.name.toLowerCase() === wanted && builtin.has(block.id) && !host.devices.some((device) => device.blockId === block.id));
      const stencil = spare ? { ...host.stencil, blocks: host.stencil.blocks.filter((block) => block.id !== spare.id) } : host.stencil;
      try {
        made = addBlockToStencil(stencil, action);
      } catch (error) {
        throw new TypicalActionError(error instanceof Error ? error.message : String(error));
      }
      if (!action.typicalId) return { stencil: made.stencil };
      return { stencil: { ...made.stencil, blocks: made.stencil.blocks.map((b) => (b.id === made.block.id ? { ...b, defaultTypicalId: action.typicalId } : b)) } };
    }
    case "editBlock": {
      const current = host.stencil.blocks.find((block) => block.id === action.blockId);
      if (!current) throw new TypicalActionError("That Block is not in this job");
      const name = action.name?.trim();
      if (action.name !== undefined && !name) throw new TypicalActionError("Give the Block a name");
      if (name && host.stencil.blocks.some((block) => block.id !== current.id && block.name.toLowerCase() === name.toLowerCase())) throw new TypicalActionError(`The job already has a Block named ${name}`);
      const symbol = typeof action.symbol === "string" ? action.symbol.trim().toUpperCase() : action.symbol;
      if (typeof symbol === "string" && !BLOCK_SYMBOL.test(symbol)) throw new TypicalActionError("A Block's symbol is 2 to 4 capital letters, like ACP");
      // A Block made with the wrong figure (a radio made a clock repeater) changes figure in place: its Devices keep their
      // tags and spots (Paramus gap 1: it had to be deleted and redone, and its tags restarted at -05).
      const figure = action.figure?.trim();
      if (figure !== undefined && !(FIGURE_IDS as readonly string[]).includes(figure)) throw new TypicalActionError(`A figure is one of ${FIGURE_IDS.join(", ")}`);
      const { symbol: _old, ...rest } = current;
      const next: Block = { ...(symbol === undefined ? current : rest), ...(name ? { name } : {}), ...(typeof symbol === "string" ? { symbol } : {}), ...(figure ? { figure: figure as FigureId } : {}) };
      // --category moves the Block, its Devices and their tags with it, to another Category (found by name, else made).
      if (action.category !== undefined) {
        const moved = categoryFor(host.stencil.categories, action.category, current.seriesId);
        if (!moved.categoryId) throw new TypicalActionError("Name the Category, like Network");
        const blocks = host.stencil.blocks.map((block) => (block.id === current.id ? { ...next, categoryId: moved.categoryId } : block));
        return { stencil: { ...host.stencil, categories: moved.categories, blocks } };
      }
      return { stencil: { ...host.stencil, blocks: host.stencil.blocks.map((block) => (block.id === current.id ? next : block)) } };
    }
    case "deleteBlock": {
      const current = host.stencil.blocks.find((block) => block.id === action.blockId);
      if (!current) throw new TypicalActionError("That Block is not in this job");
      const users = host.devices.filter((device) => device.blockId === current.id);
      if (users.length) throw new TypicalActionError(`${users.length === 1 ? users[0]!.name : `${users.length} Blocks`} ${users.length === 1 ? "is a" : "are"} ${current.name}; swap ${users.length === 1 ? "it" : "them"} for another Block first`);
      return { stencil: { ...host.stencil, blocks: host.stencil.blocks.filter((block) => block.id !== current.id) } };
    }
    case "setDeviceBlock": {
      const target = host.stencil.blocks.find((block) => block.id === action.blockId);
      if (!target) throw new TypicalActionError("That Block is not in this job");
      const ids = new Set(action.deviceIds);
      if (!host.devices.some((device) => ids.has(device.id))) throw new TypicalActionError("Those Blocks are gone");
      // The tag stays: a Device moved to the right Block is the same Device on the drawings.
      return { devices: host.devices.map((device) => (ids.has(device.id) && device.blockId !== target.id ? { ...device, blockId: target.id } : device)) };
    }
    case "setTagStyle":
      if (action.style !== "auto" && action.style !== "name" && action.style !== "bubble") throw new TypicalActionError("Pick a tag style");
      return { tagStyle: action.style };
    case "setTagFit":
      if (action.fit !== "auto" && action.fit !== "regular" && action.fit !== "compact") throw new TypicalActionError("Pick a bubble size");
      return { tagFit: action.fit };
    default:
      throw new TypicalActionError(`Unknown Typical edit ${(action as { type: string }).type}`);
  }
}

/**
 * "Use a library part" swaps the wiring's part; its keyed row (the drawing's
 * key, the Bill of Materials' maker and part number) follows, or the set
 * would print the old part (ClickUp rebuild gap 26).
 */
function partsAfterSwap(typical: Typical, wiring: TypicalSpec, partId: string): readonly TypicalPart[] {
  const key = keyNumbers(wiring).get(partId);
  const part = wiring.parts.find((item) => item.id === partId);
  if (key === undefined || !part) return typical.parts;
  // Who furnishes it is the job's word, on the row as much as on the part: a gate operator typed over D2's "Slide Gate
  // Operator (by others)" became one EDC buys (blind test set 9, job 01 bug 5).
  const was = typical.parts.find((item) => item.key === key);
  const row = { key, ...rowWords(part), byOthers: (part.byOthers ?? false) || (was?.byOthers ?? false) };
  const has = !!was;
  return has ? typical.parts.map((item) => (item.key === key ? row : item)) : [...typical.parts, row].sort((a, b) => a.key - b.key);
}

/** The last word of a part's name, never a maker's: "Magnetic Lock", "Door Position Contact", "Push Button". */
const PART_NOUN = /\b(?:lock|maglock|strike|contact|reader|camera|speaker|horn|strobe|button|sensor|detector|switch|supply|controller|panel|module|keypad|intercom|station|box|enclosure|bracket|mount|jack|outlet|plate|relay|hub|bar|closer|operator|siren|amplifier|antenna|phone|clock|display|transformer|battery|device|input|output)s?$/i;

/** "GRI, Door Position Contact, Surface Mount, 4460A": maker first, model last (it has a digit); else all words. */
export function rowWords(part: Pick<PartSpec, "keyText" | "label"> & Partial<Pick<PartSpec, "productId">>): Pick<TypicalPart, "description" | "maker" | "partNumber"> {
  const confirmed = makerFirstModelLast(part);
  if (confirmed) return confirmed;
  const read = rowWordsOf(part);
  // Words that name no maker or model take them from the part's product ("Verkada ACCX-HUB-GWE"): a hub row printed
  // TBD maker and part (Norwood, hub job 113 gap 1).
  const product = part.productId ? /^([A-Z][A-Za-z&.-]*) (\S*\d\S*)$/.exec(part.productId.trim()) : null;
  if (!product) return read;
  const lead = new RegExp(`^${product[1]!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")},\\s*`, "i");
  if (!read.maker && !read.partNumber) return productOutOfWords(read.description.replace(lead, ""), product[1]!, product[2]!);
  // Words that name the product's model but read another part number out of a comma ("ACSI, K-103 REX Switch Kit ...,
  // wired to the AD-400 RTX" read part "wired to the AD-400 RTX") take the product's maker and model (hub job 118 gap 5).
  const squash = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const model = squash(product[2]!);
  if (squash(read.partNumber).includes(model) || model.includes(squash(read.partNumber))) return read;
  const words = (part.keyText ?? part.label).replace(/\s*\(by others\)\s*$/i, "").trim();
  if (!squash(words).includes(model)) return read;
  return { maker: product[1]!, description: words.replace(lead, ""), partNumber: product[2]! };
}

/**
 * Words that name the product inside them ("Electric Strike, fail secure, HES 1006-630 or equal" over product "HES
 * 1006-630") print the maker and model once, in their own columns: the row read "HES, Electric Strike, fail secure, HES
 * 1006-630 or equal, 1006-630" (blind test set 6, job 04 round 5 rough 3). Words after the model in its bit ("or equal")
 * stay with the part number; a bracket after it ("(allowance)") stays with the words.
 */
function productOutOfWords(words: string, maker: string, model: string): Pick<TypicalPart, "description" | "maker" | "partNumber"> {
  const esc = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hit = new RegExp(`(^|,\\s*)${esc(maker)}\\s+${esc(model)}(?![\\w-])([^,]*)`, "i").exec(words);
  if (!hit) return { description: words, maker, partNumber: model };
  const tail = hit[2]!.trim();
  const rest = `${words.slice(0, hit.index)}${words.slice(hit.index + hit[0].length)}`.replace(/^\s*,\s*/, "").trim();
  if (!rest) return { description: words, maker, partNumber: model };
  if (!tail || /^\(.*\)$/.test(tail)) return { description: tail ? `${rest} ${tail}` : rest, maker, partNumber: model };
  return { description: rest, maker, partNumber: `${model} ${tail}` };
}

/**
 * "2N, IP Video Intercom Door Station, 1 Module, Surface Frame, IP Verso" over product "2N IP Verso": the first bit and
 * the last make the product, so they are its maker and model, though neither looks like one (a maker with a digit, a
 * model with none). Schneider names the station "2N, IP Verso" (Galaxy SEC-K02-P2); a swap to it printed maker "IP Video
 * Intercom Door Station" (blind test set 6, job 03 bug 1).
 */
function makerFirstModelLast(part: Pick<PartSpec, "keyText" | "label"> & Partial<Pick<PartSpec, "productId">>): Pick<TypicalPart, "description" | "maker" | "partNumber"> | null {
  const product = (part.productId ?? "").replace(/\s*\(by others\)\s*$/i, "").trim();
  if (!product) return null;
  const bits = (part.keyText ?? part.label).replace(/\s*\(by others\)\s*$/i, "").trim().split(",").map((bit) => bit.trim());
  if (bits.length < 3) return null;
  const maker = bits[0]!;
  const model = bits[bits.length - 1]!;
  if (`${maker} ${model}`.toLowerCase() !== product.toLowerCase()) return null;
  return { maker, description: bits.slice(1, -1).join(", "), partNumber: model };
}

function rowWordsOf(part: Pick<PartSpec, "keyText" | "label">):Pick<TypicalPart, "description" | "maker" | "partNumber"> {
  // The row's own By others box says it; the words would print it twice.
  const words = (part.keyText ?? part.label).replace(/\s*\(by others\)\s*$/i, "").trim();
  const bits = words.split(",").map((bit) => bit.trim());
  // "Door Position Contact, recessed, GRI 4460A": the words first and "Maker Model" last, as a wiring file often
  // writes it (St Leos A8 printed maker "Door Position Contact", part "GRI 4460A"). A short first bit is a maker
  // with a two-word model ("Bogen, Speaker, Control 126WT") unless the last bit opens with a maker's initials.
  const last = /^([A-Z][A-Za-z&.-]*(?: [A-Z][A-Za-z&.-]*)?) (\S*\d\S*)$/.exec(bits[bits.length - 1]!);
  // A first bit that names a part ("Magnetic Lock, 1200 lb, Securitron MG600DT") is the words, not a maker (St John's gap 12).
  const wordsFirst = last && bits.length >= 2 && (bits.length === 2 || bits[0]!.split(/\s+/).length >= 3 || /^[A-Z]{2,}\b/.test(last[1]!) || PART_NOUN.test(bits[0]!));
  if (last && wordsFirst) return { maker: last[1]!, description: bits.slice(0, -1).join(", "), partNumber: last[2]! };
  // "Maker Model" inside, with mount words after it ("Video Intercom Keypad with Built-in Card Reader, Verkada TD63,
  // semi-flush in a double-gang back box, 1.35 in out from the wall"): a swap to the TD63 read maker "Video Intercom
  // Keypad..." and part "1.35 in out from the wall", and Issue then said the row disagreed with the drawing (Waldo).
  const inside = bits.findIndex((bit, at) => at > 0 && at < bits.length - 1 && /^[A-Z][A-Za-z&.-]*(?: [A-Z][A-Za-z&.-]*)? (?=\S*[A-Za-z])(?=\S*\d)\S+$/.test(bit));
  if (inside > 0) {
    const [, maker, model] = /^(.*) (\S+)$/.exec(bits[inside]!)!;
    return { maker: maker!, description: bits.slice(0, inside).join(", "), partNumber: model! };
  }
  // A last bit of words ("wired to the AD-400 RTX") is no part number, digit or not (Woodland Park, hub job 118 gap 5).
  if (bits.length >= 3 && /\d/.test(bits[bits.length - 1]!) && bits[bits.length - 1]!.split(/\s+/).length <= 3) return { maker: bits[0]!, description: bits.slice(1, -1).join(", "), partNumber: bits[bits.length - 1]! };
  return { maker: "", description: words, partNumber: "" };
}
