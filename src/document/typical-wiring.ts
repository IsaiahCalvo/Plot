import type { CableSpec, Conductor, PartSpec, TermRef, Terminal, TerminalKind, TypicalSpec } from "./typical-gen/types.ts";
import type { RatingsPatch } from "./part-ratings-edit.ts";
import { uniqueName } from "./typical-wiring-parse.ts";

/**
 * Editing a Typical's wiring: add, delete, rename and reorder a part's
 * terminals, and land each cable conductor on a terminal (or mark it spare).
 * Pure: a spec in, a new spec out, so each edit is one Plot action and one
 * undo step. Connections name terminals by `name`; a rename carries every
 * landing, jumper, resistor and internal with it, as KiCad's pin rename keeps
 * its wires (docs/research/terminal-editor.md).
 */

export class WiringError extends Error {
  readonly name = "WiringError";
}

export type Landing = TermRef | "spare" | "none";

export type WiringEdit =
  | { readonly op: "addTerminal"; readonly part: string; readonly label?: string; readonly at?: number; readonly kind?: TerminalKind }
  | { readonly op: "deleteTerminal"; readonly part: string; readonly terminal: string; readonly unland?: boolean }
  | { readonly op: "renameTerminal"; readonly part: string; readonly terminal: string; readonly label: string }
  | { readonly op: "setTerminal"; readonly part: string; readonly terminal: string; readonly pin?: string; readonly kind?: TerminalKind; readonly lead?: string }
  | { readonly op: "moveTerminal"; readonly part: string; readonly terminal: string; readonly to: number }
  | { readonly op: "land"; readonly cable: string; readonly conductor: number; readonly to: Landing }
  | { readonly op: "addConductor"; readonly cable: string; readonly color: string }
  | { readonly op: "deleteConductor"; readonly cable: string; readonly conductor: number }
  | { readonly op: "replacePart"; readonly part: string; readonly with: PartSpec }
  /** Where a lock cable's home run goes: one of LOCK_HOMES (typical-gen/lock-home.ts). */
  | { readonly op: "setHome"; readonly cable: string; readonly home: string }
  /** A video intercom semi-flush or on its surface box (typical-gen/intercom-mount.ts). */
  | { readonly op: "setWallMount"; readonly part: string; readonly mount: "semiFlush" | "surface" }
  /** What a part needs and gives: volts, current, watts, ports, storage (part-ratings.ts). Null clears a value. */
  | { readonly op: "setRatings"; readonly part: string; readonly values: RatingsPatch };

/** The words a terminal shows: its printed text, else its name. */
export function terminalText(terminal: Terminal): string {
  return terminal.text || terminal.name;
}

export function findPart(spec: TypicalSpec, id: string): PartSpec {
  const part = spec.parts.find((p) => p.id === id);
  if (!part) throw new WiringError(`There is no part "${id}" in this Typical. Its parts: ${spec.parts.map((p) => p.id).join(", ")}.`);
  return part;
}

function findTerminal(part: PartSpec, name: string): Terminal {
  const terminal = part.terminals.find((t) => t.name === name);
  if (!terminal) throw new WiringError(`${part.label} has no terminal ${name}. It has: ${part.terminals.map((t) => t.name).join(", ")}.`);
  return terminal;
}

function findCable(spec: TypicalSpec, id: string): CableSpec {
  const cable = spec.cables.find((c) => c.id === id);
  if (!cable) throw new WiringError(`There is no cable "${id}" in this Typical. Its cables: ${spec.cables.map((c) => c.id).join(", ")}.`);
  return cable;
}

const same = (ref: TermRef, part: string, terminal: string): boolean => ref.part === part && ref.terminal === terminal;

/** Every conductor landed on one terminal, as "White of L1". */
export function wiresOn(spec: TypicalSpec, part: string, terminal: string): { cable: CableSpec; index: number; conductor: Conductor }[] {
  return spec.cables.flatMap((cable) =>
    cable.conductors.flatMap((conductor, index) => (conductor.to.some((ref) => same(ref, part, terminal)) ? [{ cable, index, conductor }] : [])),
  );
}

export function wireWords(wire: { cable: CableSpec; conductor: Conductor }): string {
  return `${wire.conductor.color} of ${wire.cable.code}`;
}

function withPart(spec: TypicalSpec, part: PartSpec): TypicalSpec {
  return { ...spec, parts: spec.parts.map((p) => (p.id === part.id ? part : p)) };
}

/** A name and printed text for new words: the words themselves when free, else a numbered name. */
function nameFor(label: string, part: PartSpec, except?: string): Pick<Terminal, "name" | "text"> {
  const taken = part.terminals.filter((t) => t.name !== except).map((t) => t.name);
  const name = uniqueName(label, taken);
  return name === label ? { name } : { name, text: label };
}

/** Point every reference to one terminal name at another (or drop it, `to` null). */
function rewriteRefs(spec: TypicalSpec, partId: string, from: string, to: string | null): TypicalSpec {
  const cables = spec.cables.map((cable) => ({
    ...cable,
    conductors: cable.conductors.map((conductor) => {
      const onPart = conductor.to[0]?.part === partId;
      let next: Conductor = conductor;
      if (conductor.to.some((ref) => same(ref, partId, from))) {
        const landed = to === null ? conductor.to.filter((ref) => !same(ref, partId, from)) : conductor.to.map((ref) => (same(ref, partId, from) ? { ...ref, terminal: to } : ref));
        next = landed.length ? { ...conductor, to: landed } : { ...conductor, to: landed, spare: false };
      }
      if (onPart && next.resistor?.across === from) {
        if (to === null) {
          const { resistor: _gone, ...rest } = next;
          next = rest;
        } else next = { ...next, resistor: { ...next.resistor, across: to } };
      }
      return next;
    }),
  }));
  const end = (ref: TermRef): TermRef => (same(ref, partId, from) && to !== null ? { ...ref, terminal: to } : ref);
  const jumpers = spec.jumpers
    ?.filter((j) => to !== null || !(same(j.a, partId, from) || same(j.b, partId, from)))
    .map((j) => ({ ...j, a: end(j.a), b: end(j.b) }));
  const parts = spec.parts.map((was) => {
    const part = was.id === partId ? withOutputTerminal(was, from, to) : was;
    if (part.id !== partId || !part.internals) return part;
    const internals = part.internals
      .map((inner) => ({ ...inner, terminals: inner.terminals.flatMap((t) => (t === from ? (to === null ? [] : [to]) : [t])) }))
      .filter((inner) => inner.kind === "jack" || inner.terminals.length >= 2);
    return { ...part, internals };
  });
  // A paging line names its drops' terminals by name too: a rename left V+ in the line and the drawing failed (KAL-612 fixes 146).
  const avLines = spec.avLines ? avLinesRenamed(spec.avLines, partId, new Map([[from, to]])) : undefined;
  return { ...spec, cables, parts, ...(jumpers ? { jumpers } : {}), ...(avLines ? { avLines } : {}) };
}

/** An output row on a terminal follows its rename; a deleted terminal leaves the row with none. */
function withOutputTerminal(part: PartSpec, from: string, to: string | null): PartSpec {
  if (!part.ratings?.outputs?.some((o) => o.terminal === from)) return part;
  const outputs = part.ratings.outputs.map((o) => {
    if (o.terminal !== from) return o;
    const { terminal: _gone, ...rest } = o;
    return to === null ? rest : { ...rest, terminal: to };
  });
  return { ...part, ratings: { ...part.ratings, outputs } };
}

/** Each av line end on `partId` with its terminal names moved by `moved` (null drops the landing). */
export function avLinesRenamed(lines: NonNullable<TypicalSpec["avLines"]>, partId: string, moved: ReadonlyMap<string, string | null>): NonNullable<TypicalSpec["avLines"]> {
  const end = <E extends { part: string; lands: (string | null)[] }>(at: E): E =>
    at.part === partId && at.lands.some((land) => land !== null && moved.has(land)) ? { ...at, lands: at.lands.map((land) => (land !== null && moved.has(land) ? moved.get(land)! : land)) } : at;
  return lines.map((line) => ({ ...line, ...(line.from ? { from: end(line.from) } : {}), drops: line.drops.map(end) }));
}

/** History's words for one edit: "Rename Data 1 to RS-485 A", "Land Red of L2 on Power +". */
export function wiringStepName(spec: TypicalSpec, edit: WiringEdit): string {
  const part = spec.parts.find((p) => p.id === ("part" in edit ? edit.part : ""));
  const term = (name: string): string => {
    const t = part?.terminals.find((x) => x.name === name);
    return t ? terminalText(t) : name;
  };
  const wire = (cable: string, index: number): string => {
    const c = spec.cables.find((x) => x.id === cable);
    return c?.conductors[index] ? `${c.conductors[index]!.color} of ${c.code}` : "conductor";
  };
  switch (edit.op) {
    case "addTerminal": return `Add terminal ${edit.label?.trim() || ""}`.trim();
    case "deleteTerminal": return `Delete terminal ${term(edit.terminal)}`;
    case "renameTerminal": return `Rename ${term(edit.terminal)} to ${edit.label.trim()}`;
    case "setTerminal": return `Edit terminal ${term(edit.terminal)}`;
    case "moveTerminal": return `Move terminal ${term(edit.terminal)}`;
    case "land": {
      if (edit.to === "spare") return `Mark ${wire(edit.cable, edit.conductor)} spare`;
      if (edit.to === "none") return `Unland ${wire(edit.cable, edit.conductor)}`;
      const target = spec.parts.find((p) => p.id === (edit.to as TermRef).part)?.terminals.find((t) => t.name === (edit.to as TermRef).terminal);
      return `Land ${wire(edit.cable, edit.conductor)} on ${target ? terminalText(target) : edit.to.terminal}`;
    }
    case "addConductor": return `Add ${edit.color.trim()} conductor`;
    case "deleteConductor": return `Delete ${wire(edit.cable, edit.conductor)}`;
    case "replacePart": return replaceWords(edit.with, part);
    case "setWallMount": return `Mount ${part?.label ?? "the intercom"} ${edit.mount === "surface" ? "on its surface box" : "semi-flush"}`;
    case "setRatings": return `Edit the specs of ${part?.label ?? "a part"}`;
    case "setHome": return `Run ${spec.cables.find((c) => c.id === edit.cable)?.code ?? "the cable"} ${edit.home.replace(/^To /, "to ")}`;
  }
}

/** A product id that reads as "Maker Model" ("Schlage MT11", "HID 20NKS-00-000000"), not words ("4 in. square box"). */
function modelName(part: PartSpec | undefined): string | null {
  const product = (part?.productId ?? "").replace(/\s*\(by others\)\s*$/i, "").trim();
  return /^[A-Z0-9]\S*(?: \S+){0,2} \S*\d\S*$/.test(product) && !/[(),]/.test(product) ? product : null;
}

/**
 * "Use Glass Break Detector for Motion Sensor". A swap that keeps the kind of part names the products, not the kind
 * twice: a typed Schlage MT11 over A1's reader read "Use Card Reader for Card Reader" (blind test set 10, job 03 round 5, G1).
 */
function replaceWords(now: PartSpec, was: PartSpec | undefined): string {
  const plain = `Use ${now.label} for ${was?.label ?? "the part"}`;
  if (!was || now.label !== was.label) return plain;
  const named = modelName(now);
  const old = modelName(was);
  if (!named || named === old) return plain;
  return `Use ${named} for ${old ?? was.label}`;
}

export { findCable, findTerminal, nameFor, rewriteRefs, withPart };
