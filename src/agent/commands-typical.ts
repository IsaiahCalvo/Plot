import path from "node:path";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { parseCableText } from "../document/device-links.ts";
import { isTypicalKind, TYPICAL_KIND_INFO, TYPICAL_KINDS, typicalCode, type Typical, type TypicalPart } from "../document/typicals.ts";
import { typicalGenInput } from "../document/typical-gen-input.ts";
import { parseWiring } from "../document/typical-wiring-parse.ts";
import { keyNumbers } from "../document/typical-gen/parts.ts";
import type { TypicalSpec } from "../document/typical-gen/types.ts";
import type { TypicalPatch } from "../document/typical-actions.ts";
import { saveTypicalToLibrary } from "../document/typicals-library.ts";
import { arg, bool, flag, flags, need, readJson, type Args } from "./args.ts";
import { checkTypicalSpec } from "./check.ts";
import { typicalList, typicalView } from "./describe.ts";
import { lintSpec } from "./lint.ts";
import { readSavedLibrary, shownLibrary, writeSavedLibrary } from "./library.ts";
import { findTypicalRef } from "./refs.ts";
import { renderTypical } from "./render.ts";
import { openJob } from "./session.ts";
import { read, write, type Command } from "./command-types.ts";

/** A wiring spec from --wiring (file, `-` or JSON), read the way a PLT reads it, and linted. */
export function wiringArg(args: Args, name = "wiring"): TypicalSpec {
  const spec = parseWiring(readJson(need(args, name, "the wiring as a JSON file"), "The wiring"));
  if (!spec) throw new Error("That is not wiring: it needs context, parts and cables");
  const problems = lintSpec(spec).errors;
  if (problems.length && !bool(args, "force")) throw new Error(`Fix the wiring first (or pass --force):\n- ${problems.join("\n- ")}`);
  return spec;
}

/** Door families by lock, as the EDC library numbers them: maglock doors are B (B4, B5), strike and lockset doors A. */
const DOOR_LOCK_FAMILY: readonly (readonly [string, string])[] = [["maglock", "B"], ["strike", "A"], ["lock", "A"]];

/**
 * The family a new Typical joins when --family is not given: the wiring's own letter
 * (a "B4" copy stays a B), else for a door the family of its lock (a maglock is B),
 * else undefined (the kind's first family).
 */
export function wiringFamily(kind: Typical["kind"], wiring: TypicalSpec | null): string | undefined {
  if (!wiring) return undefined;
  const families = TYPICAL_KIND_INFO[kind].families;
  const letter = /^[A-Z]/.exec(wiring.code ?? "")?.[0];
  if (letter && families.includes(letter)) return letter;
  if (kind !== "door") return undefined;
  const hit = DOOR_LOCK_FAMILY.find(([lock, family]) => families.includes(family) && wiring.parts.some((p) => p.kind === lock));
  return hit?.[1];
}

/** The keyed parts list (the Typicals panel's rows) from the wiring's keyed parts. */
export function keyedParts(spec: TypicalSpec): TypicalPart[] {
  const keys = keyNumbers(spec);
  return spec.parts.flatMap((part) => {
    const key = keys.get(part.id);
    return key === undefined ? [] : [{ key, description: part.keyText ?? part.label, maker: "", partNumber: "", byOthers: part.byOthers ?? false }];
  });
}

/** --title, --subtitle, --ingress, --egress, --fireAlarm, --note (repeat), --cable-rule, --default-cable, --pin. */
function patchFrom(args: Args, document: PlotDocument): TypicalPatch {
  const patch: Record<string, unknown> = {};
  for (const key of ["title", "subtitle"]) if (flag(args, key) !== undefined) patch[key] = flag(args, key);
  const operation = Object.fromEntries(["ingress", "egress", "fireAlarm"].flatMap((key) => (flag(args, key) === undefined ? [] : [[key, flag(args, key)]])));
  if (Object.keys(operation).length) patch.operation = operation;
  if (args.flags.has("note")) patch.notes = args.flags.get("note");
  if (flag(args, "cable-rule") !== undefined) patch.cableLabelRule = flag(args, "cable-rule");
  if (flag(args, "default-cable") !== undefined) patch.defaultCable = parseCableText(flag(args, "default-cable")!, document.cableTypes);
  if (flag(args, "pin") !== undefined) patch.pinned = flag(args, "pin") !== "false";
  if (flag(args, "patch") !== undefined) Object.assign(patch, readJson(flag(args, "patch")!, "The patch"));
  return patch as TypicalPatch;
}

function specOf(typical: Typical): TypicalSpec {
  const spec = typicalGenInput(typical);
  if (!spec) throw new Error(`${typicalCode(typical)} has no wiring yet. Give it one with: plot typical wiring <job> ${typicalCode(typical)} --wiring file.json`);
  return spec;
}

export const TYPICAL_COMMANDS: Command[] = [
  { name: "typical list", usage: "plot typical list <job>", summary: "The job's Typicals: code, heading, how each is drawn, whether it has wiring.", run: (ctx, args) => read(ctx, args, typicalList) },
  { name: "typical show", usage: "plot typical show <job> <code>", summary: "One Typical: parts, operation, notes, Devices using it, and its wiring (terminals with roles, landings).", run: (ctx, args) => read(ctx, args, (doc) => typicalView(doc, findTypicalRef(doc, arg(args, 1, "the Typical code, like A1")))) },
  {
    name: "typical new",
    usage: `plot typical new <job> --kind ${TYPICAL_KINDS.join("|")} [--family A] [--wiring spec.json | --from-library <code or id>] [--title --subtitle --ingress --egress --fireAlarm --note --cable-rule --default-cable]`,
    summary: "Add a Typical: blank, drawn from a wiring spec, or copied from the EDC library. The next free number in the family. With no --family: the wiring code's letter, else the lock's family (a maglock door is B).",
    run: (ctx, args) => {
      const from = flag(args, "from-library");
      if (from) {
        const library = shownLibrary(ctx.root);
        const source = library.typicals.find((t) => t.id === from || t.library?.id === from || typicalCode(t).toUpperCase() === from.toUpperCase());
        if (!source) throw new Error(`The library has no Typical "${from}". It has: ${library.typicals.map(typicalCode).join(", ")}`);
        return write(ctx, args, [{ type: "copyLibraryTypical", typical: source, cableTypes: library.cableTypes }]);
      }
      const kind = need(args, "kind", `one of ${TYPICAL_KINDS.join(", ")}`);
      if (!isTypicalKind(kind)) throw new Error(`A Typical kind is one of ${TYPICAL_KINDS.join(", ")}`);
      const wiring = flag(args, "wiring") ? wiringArg(args) : null;
      const id = `typical-${crypto.randomUUID()}`;
      return write(ctx, args, (doc) => {
        const patch: TypicalPatch = { ...(wiring ? { parts: keyedParts(wiring), drawing: { kind: "generated", generator: "typical-gen", spec: null } } : {}), ...patchFrom(args, doc) };
        const family = flag(args, "family") ?? wiringFamily(kind, wiring);
        const steps: PlotAction[] = [{ type: "addTypical", kind, family, id, patch }];
        if (wiring) steps.push({ type: "setTypicalWiring", typicalId: id, wiring });
        return steps;
      });
    },
  },
  {
    name: "typical edit",
    usage: "plot typical edit <job> <code> [--title --subtitle --ingress --egress --fireAlarm --note (repeat) --cable-rule --default-cable \"L4\" --pin true|false --patch json]",
    summary: "Change a Typical's words, notes, default cable or label rule (the Typicals panel's fields).",
    run: (ctx, args) => write(ctx, args, (doc) => [{ type: "editTypical", typicalId: findTypicalRef(doc, arg(args, 1, "the Typical code")).id, patch: patchFrom(args, doc) }]),
  },
  {
    name: "typical wiring",
    usage: "plot typical wiring <job> <code> --wiring spec.json [--keep-parts]",
    summary: "Replace a Typical's whole wiring (parts, terminals, cables, landings). Its keyed parts list follows unless --keep-parts.",
    run: (ctx, args) => {
      const wiring = wiringArg(args);
      return write(ctx, args, (doc) => {
        const typical = findTypicalRef(doc, arg(args, 1, "the Typical code"));
        const steps: PlotAction[] = [{ type: "setTypicalWiring", typicalId: typical.id, wiring }];
        if (!flag(args, "keep-parts")) steps.push({ type: "editTypical", typicalId: typical.id, patch: { parts: keyedParts(wiring) } });
        return steps;
      });
    },
  },
  {
    name: "typical terminal",
    usage: "plot typical terminal <job> <code> --edit '<json>'  (op: land, addTerminal, renameTerminal, setTerminal, deleteTerminal, moveTerminal, addConductor, deleteConductor, replacePart, setHome)",
    summary: "One terminal editor edit, or a JSON list of them, as one undo step.",
    run: (ctx, args) => {
      const raw = readJson(need(args, "edit", "a terminal editor edit as JSON"), "The edit");
      const edits = Array.isArray(raw) ? raw : [raw];
      return write(ctx, args, (doc) => {
        const typical = findTypicalRef(doc, arg(args, 1, "the Typical code"));
        return edits.map((edit) => ({ type: "editTypicalWiring", typicalId: typical.id, edit }) as PlotAction);
      });
    },
  },
  {
    name: "typical code",
    usage: "plot typical code <job> <code> --family A --number 3",
    summary: "Renumber one Typical. Devices keep pointing at it.",
    run: (ctx, args) => write(ctx, args, (doc) => [{ type: "setTypicalCode", typicalId: findTypicalRef(doc, arg(args, 1, "the Typical code")).id, family: need(args, "family", "the family letter"), number: Number(need(args, "number", "the number")) }]),
  },
  { name: "typical delete", usage: "plot typical delete <job> <code>", summary: "Delete a Typical no Device is pinned to.", run: (ctx, args) => write(ctx, args, (doc) => [{ type: "deleteTypical", typicalId: findTypicalRef(doc, arg(args, 1, "the Typical code")).id }]) },
  {
    name: "typical render",
    usage: "plot typical render <job> <code> --out file.svg [--png file.png]",
    summary: "Draw a Typical's detail the way its Sheet prints it, as SVG and a PNG to look at.",
    run: async (ctx, args) => {
      const spec = read(ctx, args, (doc) => specOf(findTypicalRef(doc, arg(args, 1, "the Typical code"))));
      return renderTypical(spec, { svg: path.resolve(need(args, "out", "the SVG file to write")), png: flag(args, "png") ? path.resolve(flag(args, "png")!) : undefined });
    },
  },
  {
    name: "typical save-to-library",
    usage: "plot typical save-to-library <job> <code>",
    summary: "Save the job's Typical back to the EDC library, one version up, so other jobs can copy it.",
    run: (ctx, args) => {
      const job = openJob(ctx.root, arg(args, 0, "the job"));
      const typical = findTypicalRef(job.document, arg(args, 1, "the Typical code"));
      const library = saveTypicalToLibrary(readSavedLibrary(ctx.root), typical, job.document.cableTypes);
      writeSavedLibrary(ctx.root, library);
      const saved = library.typicals.find((t) => typicalCode(t) === typicalCode(typical));
      return { saved: typicalCode(typical), libraryId: saved?.id, version: saved?.library?.version };
    },
  },
  {
    name: "check",
    usage: "plot check <job> [code...]",
    summary: "Run the circuit checker and the drawing checks on every wired Typical (or the ones named). pass is true when nothing is open.",
    run: (ctx, args) =>
      read(ctx, args, (doc) => {
        const wanted = flags(args, "typical").concat(args.positional.slice(1));
        const typicals = wanted.length ? wanted.map((ref) => findTypicalRef(doc, ref)) : doc.typicals.filter((t) => typicalGenInput(t));
        const results = typicals.map((t) => checkTypicalSpec(specOf(t), typicalCode(t)));
        return { pass: results.every((r) => r.pass), failing: results.filter((r) => !r.pass).map((r) => r.typical), results };
      }),
  },
];
