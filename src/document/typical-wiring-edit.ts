import type { Conductor, PartSpec, Terminal, TypicalSpec } from "./typical-gen/types.ts";
import { applyRatings, RatingsError } from "./part-ratings-edit.ts";
import { LOCK_HOMES, isLockCable, isLockHome } from "./typical-gen/lock-home.ts";
import { WALL_MOUNTS, withWallMount } from "./typical-gen/intercom-mount.ts";
import { labelChanges, relabelWords } from "./part-label-words.ts";
import { homePartOf } from "./typical-gen/home-part.ts";
import { withReaderCable } from "./reader-wire-cable.ts";
import {
  findCable,
  findPart,
  findTerminal,
  nameFor,
  rewriteRefs,
  avLinesRenamed,
  terminalText,
  WiringError,
  wiresOn,
  wireWords,
  withPart,
  type Landing,
  type WiringEdit,
} from "./typical-wiring.ts";

/** One wiring edit. The same spec back when nothing changed. */
export function applyWiringEdit(spec: TypicalSpec, edit: WiringEdit): TypicalSpec {
  switch (edit.op) {
    case "addTerminal": {
      const part = findPart(spec, edit.part);
      const label = edit.label?.trim() || `Terminal ${part.terminals.length + 1}`;
      const terminal: Terminal = { ...nameFor(label, part), kind: edit.kind ?? "screw" };
      const at = Math.max(0, Math.min(part.terminals.length, edit.at ?? part.terminals.length));
      return withPart(spec, { ...part, terminals: [...part.terminals.slice(0, at), terminal, ...part.terminals.slice(at)] });
    }
    case "deleteTerminal": {
      const part = findPart(spec, edit.part);
      const terminal = findTerminal(part, edit.terminal);
      const wires = wiresOn(spec, part.id, terminal.name);
      if (wires.length > 0 && !edit.unland) {
        throw new WiringError(`${wires.map(wireWords).join(" and ")} ${wires.length === 1 ? "is" : "are"} landed on ${terminalText(terminal)}; unland ${wires.length === 1 ? "it" : "them"} first`);
      }
      const cleared = rewriteRefs(spec, part.id, terminal.name, null);
      const after = findPart(cleared, part.id);
      return withPart(cleared, { ...after, terminals: after.terminals.filter((t) => t.name !== terminal.name) });
    }
    case "renameTerminal": {
      const part = findPart(spec, edit.part);
      const terminal = findTerminal(part, edit.terminal);
      const label = edit.label.trim();
      if (!label) throw new WiringError("A terminal needs a name");
      if (label === terminalText(terminal)) return spec;
      const named = nameFor(label, part, terminal.name);
      const moved = named.name === terminal.name ? spec : rewriteRefs(spec, part.id, terminal.name, named.name);
      const after = findPart(moved, part.id);
      const { text: _old, ...rest } = terminal;
      const next: Terminal = { ...rest, ...named };
      const renamed = withPart(moved, { ...after, terminals: after.terminals.map((t) => (t.name === terminal.name ? next : t)) });
      return withHomeTerminalRenamed(spec, renamed, part.id, [terminal.name, terminalText(terminal)], named.name);
    }
    case "setTerminal": {
      const part = findPart(spec, edit.part);
      const terminal = findTerminal(part, edit.terminal);
      const next: Terminal = { ...terminal };
      if (edit.pin !== undefined) {
        if (edit.pin.trim()) next.pin = edit.pin.trim();
        else delete next.pin;
      }
      if (edit.lead !== undefined) {
        if (edit.lead.trim()) next.lead = edit.lead.trim();
        else delete next.lead;
      }
      if (edit.kind !== undefined) next.kind = edit.kind;
      if (JSON.stringify(next) === JSON.stringify(terminal)) return spec;
      return withPart(spec, { ...part, terminals: part.terminals.map((t) => (t.name === terminal.name ? next : t)) });
    }
    case "moveTerminal": {
      const part = findPart(spec, edit.part);
      const from = part.terminals.findIndex((t) => t.name === edit.terminal);
      if (from < 0) throw new WiringError(`${part.label} has no terminal ${edit.terminal}`);
      const to = Math.max(0, Math.min(part.terminals.length - 1, edit.to));
      if (to === from) return spec;
      const rest = part.terminals.filter((_t, i) => i !== from);
      return withPart(spec, { ...part, terminals: [...rest.slice(0, to), part.terminals[from]!, ...rest.slice(to)] });
    }
    case "setRatings": {
      const part = findPart(spec, edit.part);
      if (!edit.values || typeof edit.values !== "object") throw new WiringError('Give the values to set, like {"inputVolts":"12","drawMa":250}');
      try {
        const next = applyRatings(part, edit.values);
        return next === part ? spec : withPart(spec, next);
      } catch (error) {
        throw error instanceof RatingsError ? new WiringError(error.message) : error;
      }
    }
    default:
      return applyCableEdit(spec, edit);
  }
}

/**
 * A cable whose home end lands on the renamed part names that landing in its `homeTerminals`, and that name prints on
 * the detail ("Red: OPEN 1"), the Cable Schedule and the Access Control Point Schedule ("IC(E2)-OPEN 1/COM"). A rename
 * moves it too, so the old name prints nowhere (Fox Lane MS, blind test set 9 job 01 bug 1: E2 still read OPEN 1 after
 * the swap's leftover renamed the arm's terminal). The home part is read before the rename, while its names still match.
 */
function withHomeTerminalRenamed(before: TypicalSpec, after: TypicalSpec, partId: string, olds: readonly string[], to: string): TypicalSpec {
  let changed = false;
  const cables = after.cables.map((cable) => {
    const map = cable.homeTerminals;
    const was = before.cables.find((c) => c.id === cable.id);
    if (!map || !was || homePartOf(before, was)?.id !== partId) return cable;
    const next = Object.fromEntries(Object.entries(map).map(([color, at]) => [color, olds.includes(at) ? to : at]));
    if (Object.entries(next).every(([color, at]) => map[color] === at)) return cable;
    changed = true;
    return { ...cable, homeTerminals: next };
  });
  return changed ? { ...after, cables } : after;
}

function landed(conductor: Conductor, to: Landing, spec: TypicalSpec): Conductor {
  const { spare: _s, ...rest } = conductor;
  if (to === "spare" || to === "none") {
    const { resistor: _r, ...bare } = rest;
    return { ...bare, to: [], spare: to === "spare" };
  }
  findTerminal(findPart(spec, to.part), to.terminal);
  // A resistor across two terminals stays only on the same part.
  const keep = !rest.resistor || rest.resistor.mode === "series" || rest.to[0]?.part === to.part;
  const { resistor, ...plain } = rest;
  return { ...plain, ...(keep && resistor ? { resistor } : {}), to: [{ part: to.part, terminal: to.terminal }] };
}

function applyCableEdit(spec: TypicalSpec, edit: WiringEdit): TypicalSpec {
  const withCable = (id: string, conductors: Conductor[]): TypicalSpec => ({ ...spec, cables: spec.cables.map((c) => (c.id === id ? { ...c, conductors } : c)) });
  switch (edit.op) {
    case "land": {
      const cable = findCable(spec, edit.cable);
      const conductor = cable.conductors[edit.conductor];
      if (!conductor) throw new WiringError(`${cable.code} has no conductor ${edit.conductor + 1}`);
      const next = landed(conductor, edit.to, spec);
      if (JSON.stringify(next) === JSON.stringify(conductor)) return spec;
      return withCable(cable.id, cable.conductors.map((c, i) => (i === edit.conductor ? next : c)));
    }
    case "addConductor": {
      const cable = findCable(spec, edit.cable);
      const color = edit.color.trim();
      if (!color) throw new WiringError("A conductor needs a color");
      return withCable(cable.id, [...cable.conductors, { color, to: [], spare: false }]);
    }
    case "deleteConductor": {
      const cable = findCable(spec, edit.cable);
      if (!cable.conductors[edit.conductor]) throw new WiringError(`${cable.code} has no conductor ${edit.conductor + 1}`);
      return withCable(cable.id, cable.conductors.filter((_c, i) => i !== edit.conductor));
    }
    case "replacePart": {
      const part = findPart(spec, edit.part);
      // The library product's terminals and words; this Typical's place for it.
      const next: PartSpec = { ...structuredClone(edit.with), id: part.id, mount: part.mount, slot: part.slot, face: part.face };
      // A landing on a terminal the new part names otherwise (A1's "RS-485:A", the AD34's "RS485-A") moves to the new
      // part's terminal of the same role, in order, so the cables keep landing (Gaming Labs, hub job 90).
      const names = new Set(next.terminals.map((t) => t.name));
      const used = new Set<string>();
      const moved = new Map<string, string>();
      // A paging line's drops land by name too (I29's motion sensor drew + and AL 1 after a swap to a glass break whose
      // terminals are V+ and C, so check failed "MS has no terminal +": blind test set 9, job 03 bug 2).
      const onLines = (spec.avLines ?? []).flatMap((line) => [...(line.from ? [line.from] : []), ...line.drops]).filter((at) => at.part === part.id).flatMap((at) => at.lands);
      const landed = new Set([...spec.cables.flatMap((c) => c.conductors.flatMap((k) => k.to.filter((at) => at.part === part.id).map((at) => at.terminal))), ...onLines.filter((land): land is string => !!land)]);
      for (const old of part.terminals) {
        if (names.has(old.name) || !landed.has(old.name) || !old.role) continue;
        const to = next.terminals.find((t) => t.role === old.role && !used.has(t.name) && !landed.has(t.name));
        if (to) used.add(to.name), moved.set(old.name, to.name);
      }
      const replaced = withOperationWords(withCabinetWords(withPart(spec, next), part, next), part.label, next.label);
      // The reader's cable follows the wire the new reader lands on (reader-wire-cable.ts).
      if (moved.size === 0) return withReaderCable(replaced, part, next);
      const end = (at: { part: string; terminal: string }) => (at.part === part.id && moved.has(at.terminal) ? { ...at, terminal: moved.get(at.terminal)! } : at);
      return withReaderCable({
        ...replaced,
        cables: replaced.cables.map((c) => ({ ...c, conductors: c.conductors.map((k) => ({ ...k, to: k.to.map(end), ...(k.resistor?.across && moved.has(k.resistor.across) && k.to[0]?.part === part.id ? { resistor: { ...k.resistor, across: moved.get(k.resistor.across)! } } : {}) })) })),
        ...(replaced.jumpers ? { jumpers: replaced.jumpers.map((j) => ({ ...j, a: end(j.a), b: end(j.b) })) } : {}),
        ...(replaced.avLines ? { avLines: avLinesRenamed(replaced.avLines, part.id, moved) } : {}),
      }, part, next);
    }
    case "setWallMount": {
      const part = findPart(spec, edit.part);
      if (!WALL_MOUNTS.includes(edit.mount)) throw new WiringError("An intercom mounts semi-flush or on its surface box");
      const next = withWallMount(part, edit.mount);
      if (!next) throw new WiringError(`${part.label} has no surface or semi-flush choice`);
      return (part.wallMount ?? "semiFlush") === edit.mount && part.keyText === next.keyText ? spec : withPart(spec, next);
    }
    case "setHome": {
      const cable = findCable(spec, edit.cable);
      if (!isLockCable(spec, cable)) throw new WiringError(`${cable.code} is not a lock cable`);
      if (!isLockHome(edit.home)) throw new WiringError(`A lock goes ${LOCK_HOMES.join(" or ").toLowerCase()}`);
      if (cable.home === edit.home) return spec;
      return { ...spec, cables: spec.cables.map((c) => (c.id === cable.id ? { ...c, home: edit.home } : c)) };
    }
    default:
      throw new WiringError(`Unknown wiring edit ${(edit as { op: string }).op}`);
  }
}

/** "TL-SG1016PE" from "TP-Link TL-SG1016PE": the model is the product's last word. */
const modelOf = (part: PartSpec): string => (part.productId ?? "").replace(/\s*\(by others\)\s*$/i, "").trim().split(/\s+/).pop() ?? "";

/**
 * A cabinet elevation names each board by its model ("TL-SG1016PE"). A swapped part's board takes the new model, so
 * the elevation never names the part it no longer draws (Amity, blind test round 4 gap 2: an ADT1531 swapped in still
 * read TL-SG1016PE).
 */
function withCabinetWords(spec: TypicalSpec, was: PartSpec, now: PartSpec): TypicalSpec {
  const ctx = spec.context;
  const from = modelOf(was);
  const to = modelOf(now);
  if (ctx.kind !== "av" || !from || !to || from === to) return spec;
  let changed = false;
  const views = ctx.views.map((view) => {
    if (!view.layout) return view;
    const layout = view.layout.map((row) => row.map((board) => {
      if (board.part !== was.id || !board.words.includes(from)) return board;
      changed = true;
      return { ...board, words: board.words.split(from).join(to) };
    }));
    return { ...view, layout };
  });
  return changed ? { ...spec, context: { ...ctx, views } } : spec;
}

/**
 * The wiring's operation paragraph names the part it explains by its label ("Motion Sensor" over a swap to a glass
 * break): the swapped part's new label takes the old one's place there (blind test set 9, job 03).
 */
function withOperationWords(spec: TypicalSpec, was: string, now: string): TypicalSpec {
  const op = spec.operation;
  if (!op || !labelChanges(was, now)) return spec;
  const heading = relabelWords(op.heading, was, now);
  const paragraphs = op.paragraphs.map((line) => relabelWords(line, was, now));
  return heading === op.heading && paragraphs.every((line, at) => line === op.paragraphs[at]) ? spec : { ...spec, operation: { heading, paragraphs } };
}
