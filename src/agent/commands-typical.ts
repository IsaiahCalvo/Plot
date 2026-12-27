import { othersRowWords } from "../document/lock-others.ts";
import { typicalAsPrinted } from "../document/detail-sheets.ts";
import path from "node:path";
import { ArgsError } from "./args.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { parseCableText } from "../document/device-links.ts";
import { onDemandMissing, withCablesNamed } from "../document/cable-types.ts";
import { setWarnings, setWarningText } from "../document/issue-checks.ts";
import { isTypicalKind, nextTypicalNumber, TYPICAL_KIND_INFO, TYPICAL_KINDS, typicalCode, type Typical, type TypicalPart } from "../document/typicals.ts";
import { parseWiring } from "../document/typical-wiring-parse.ts";
import { keyNumbers } from "../document/typical-gen/parts.ts";
import type { PartSpec, TypicalSpec } from "../document/typical-gen/types.ts";
import { typicalGenInput, typicalWiring } from "../document/typical-gen-input.ts";
import type { LibraryPart } from "../document/typicals-library-parts.ts";
import { rowWords, type TypicalPatch } from "../document/typical-actions.ts";
import { libraryIdOf, saveTypicalToLibrary } from "../document/typicals-library.ts";
import { builtinTypicalsLibrary } from "../document/typicals-builtin.ts";
import { arg, bool, flag, flags, need, readJson, type Args } from "./args.ts";
import { checkTypicalSpec } from "./check.ts";
import { typicalList, typicalView } from "./describe.ts";
import { pictureAdvice } from "./lint.ts";
import { readSavedLibrary, shownLibrary, writeSavedLibrary } from "./library.ts";
import { findTypicalRef } from "./refs.ts";
import { renumberTypicalActions } from "../document/typical-numbers.ts";
import { LIBRARY_CODE, libraryCopyDrifted, libraryCopyEdited } from "../document/typical-numbers.ts";
import { renderTypical } from "./render.ts";
import { openJob } from "./session.ts";
import { catalogProduct, withProduct } from "../document/typical-gen/presets/camera-swap.ts";
import { read, write, type Command } from "./command-types.ts";
import { headingMaker, notesAfterTypedSwap, typedDescription, withModelWatts, type OldProduct } from "./typed-swap-words.ts";
import { drawnReaderWire, hidReader, readerVolts, readerWireMismatch } from "../document/reader-models.ts";
import { readerCableSteps } from "./reader-cable-steps.ts";
import { applyWiringEdit } from "../document/typical-wiring-edit.ts";
import { labelChanges, relabelWords } from "../document/part-label-words.ts";
import { leftoverWords, unlandedWires, withLabel } from "./swap-leftovers.ts";
import { keyWords } from "../document/typical-gen-input.ts";

import { HEADING_WORDS, carriedParts, isNameNotHeadingWord, readAgentWiring, replaceWiringSteps, wiringFamily, wordsFromWiring } from "./wiring-input.ts";
export { followProducts, keyedParts, notWiringWords, operationFromNotes, rowsAfterWiring, wiringFamily } from "./wiring-input.ts";

export function wiringArg(args: Args, name = "wiring"): TypicalSpec {
  return readAgentWiring(readJson(need(args, name, "the wiring as a JSON file"), "The wiring"), bool(args, "force"));
}

/** --title, --subtitle, --ingress, --egress, --fireAlarm, --note (repeat), --cable-rule, --default-cable, --pin. */
/**
 * A --patch parts list read against the Typical's own: rows that all carry a key are changes to those rows
 * (one row sent replaced the whole list and the door contact row went, Manchester Phase 3 gap 2). A key typed
 * as "2" is key 2. Rows with no key are a whole new list only when they keep as many rows as the Typical has,
 * or with --replace-parts: one keyless row silently dropped Waldo's TD63 row, and the BOM bought no intercom
 * and no license for it (ClickUp job 59 gap 1).
 */
/**
 * A whole new parts list: every row gets its words (a row with no maker crashed the edit on "reading 'trim'", Clifton,
 * hub job 124 gap 1), and a row with no key takes the key of the old row it names (same part number, else the same
 * words), so the drawn part keyed to it keeps its row: cutting A8's contact made the existing strike the Device row
 * (gap 2). Rows that name no old row take the next free keys.
 */
function wholeList(have: readonly TypicalPart[], rows: readonly Partial<TypicalPart>[]): readonly TypicalPart[] {
  const squash = (text: string | undefined): string => (text ?? "").toLowerCase().replace(/\((by others|existing)\)/g, "").replace(/[^a-z0-9]/g, "");
  // "Electric Strike, never electrified" names the old "Electric Strike, fail-secure": the words before the first comma.
  const head = (text: string | undefined): string => squash((text ?? "").split(",")[0]);
  const taken = new Set(rows.flatMap((row) => (typeof row.key === "number" ? [row.key] : [])));
  const named: (number | undefined)[] = rows.map((row) => (typeof row.key === "number" ? row.key : undefined));
  const tests: ((row: Partial<TypicalPart>, one: TypicalPart) => boolean)[] = [
    (row, one) => !!squash(row.partNumber) && squash(one.partNumber) === squash(row.partNumber),
    (row, one) => !!squash(row.description) && squash(one.description) === squash(row.description),
    (row, one) => !!head(row.description) && head(one.description) === head(row.description),
  ];
  for (const test of tests) {
    rows.forEach((row, at) => {
      if (named[at] !== undefined) return;
      const old = have.find((one) => !taken.has(one.key) && test(row, one));
      if (old) {
        taken.add(old.key);
        named[at] = old.key;
      }
    });
  }
  // Keys follow the list's order (typical-actions patched), so each row sits at its key's place; a row that names
  // no old row fills the first free place, and a place nobody fills keeps its old row as "not used" (qty 0), so the
  // drawn part keyed there still has its row and the rows after it keep their keys.
  const slots: (TypicalPart | undefined)[] = [];
  rows.forEach((row, at) => {
    const key = named[at];
    if (key !== undefined) slots[key - 1] = { description: "", maker: "", partNumber: "", byOthers: false, ...row, key } as TypicalPart;
  });
  rows.forEach((row, at) => {
    if (named[at] !== undefined) return;
    let place = 0;
    while (slots[place]) place += 1;
    slots[place] = { description: "", maker: "", partNumber: "", byOthers: false, ...row, key: place + 1 } as TypicalPart;
  });
  return Array.from(slots, (row, at) => row ?? ({ ...(have.find((one) => one.key === at + 1) ?? { description: "", maker: "", partNumber: "", byOthers: false }), key: at + 1, qty: 0 } as TypicalPart));
}

function partsByKey(have: readonly TypicalPart[], given: readonly TypicalPart[], replace = false): readonly TypicalPart[] {
  const rows = (given as readonly Partial<TypicalPart>[]).map((row) =>
    typeof (row.key as unknown) === "string" && /^\s*\d+\s*$/.test(row.key as unknown as string) ? { ...row, key: Number(row.key) } : row,
  );
  const keyed = rows.filter((row) => typeof row.key === "number");
  if (replace || rows.length === 0) return wholeList(have, rows);
  if (keyed.length > 0 && keyed.length < rows.length) {
    throw new ArgsError("In --patch, give every parts row a key (to change those rows) or none (to replace the whole list with --replace-parts). Some rows here have a key and some do not.");
  }
  if (keyed.length === 0) {
    if (rows.length >= have.length) return wholeList(have, rows);
    const lost = have.filter((_, i) => i >= rows.length).map((row) => `key ${row.key} ${[row.maker, row.partNumber || row.description].filter(Boolean).join(" ")}`.trim());
    throw new ArgsError(
      `In --patch, parts rows with no key replace the whole list, and these ${rows.length} would drop ${lost.length} of the Typical's rows (${lost.join("; ")}). Give each row the key it changes (plot typical show lists them), or pass --replace-parts to replace the list.`,
    );
  }
  const out = have.map((row) => ({ ...row, ...(rows.find((one) => one.key === row.key) ?? {}) }) as TypicalPart);
  const added = rows.filter((row) => !have.some((one) => one.key === row.key)).map((row) => ({ description: "", maker: "", partNumber: "", byOthers: false, ...row }) as TypicalPart);
  return [...out, ...added];
}

function patchFrom(args: Args, document: PlotDocument): TypicalPatch {
  const patch: Record<string, unknown> = {};
  for (const key of ["title", "subtitle"]) if (flag(args, key) !== undefined) patch[key] = flag(args, key);
  // --title is the words after the code ("Detail"): a whole heading typed in ("Miscellaneous Type M1 Detail") printed the
  // kind and code twice (hub job 106 gap 4), so they come off.
  if (typeof patch.title === "string") patch.title = patch.title.replace(/^.*?\bType\s+[A-Z]+\d+[A-Z]?\s*:?\s*/i, "") || patch.title;
  // A name typed as --title ("Verkada Vehicle Gate, Video Intercom ...") is the subtitle: the title is the heading word
  // after the code. It printed "Door Type D3 Verkada Vehicle Gate ...: Video Intercom" with no "Layout and Wiring"
  // (hub job 136 gap 6, job 120 gap 5).
  if (typeof patch.title === "string" && patch.subtitle === undefined && isNameNotHeadingWord(patch.title)) {
    patch.subtitle = patch.title;
    delete patch.title;
  }
  const operation = Object.fromEntries(["ingress", "egress", "fireAlarm"].flatMap((key) => (flag(args, key) === undefined ? [] : [[key, flag(args, key)]])));
  if (Object.keys(operation).length) patch.operation = operation;
  if (args.flags.has("note")) patch.notes = args.flags.get("note");
  if (flag(args, "cable-rule") !== undefined) patch.cableLabelRule = flag(args, "cable-rule");
  if (flag(args, "default-cable") !== undefined) patch.defaultCable = parseCableText(flag(args, "default-cable")!, withCablesNamed(document.cableTypes, flag(args, "default-cable")!));
  if (flag(args, "pin") !== undefined) patch.pinned = flag(args, "pin") !== "false";
  if (flag(args, "patch") !== undefined) Object.assign(patch, readJson(flag(args, "patch")!, "The patch"));
  return patch as TypicalPatch;
}

function specOf(typical: Typical, document?: PlotDocument): TypicalSpec {
  const spec = typicalGenInput(typical, document?.mountingHeights);
  if (!spec) throw new Error(`${typicalCode(typical)} has no wiring yet. Give it one with: plot typical wiring <job> ${typicalCode(typical)} --wiring file.json`);
  return spec;
}

export const TYPICAL_COMMANDS: Command[] = [
  { name: "typical list", usage: "plot typical list <job>", summary: "The job's Typicals: code, heading, how each is drawn, whether it has wiring.", run: (ctx, args) => read(ctx, args, typicalList) },
  {
    name: "typical show",
    usage: "plot typical show <job> <code|library:code> [--wiring-spec]",
    summary: "One Typical: parts, operation, notes, Devices using it, and its wiring (terminals with roles, landings). library:A39 shows the library's A39, so you can read it before it comes into the job; a code the job lacks shows the library's too.",
    run: (ctx, args) => read(ctx, args, (doc) => {
      const ref = arg(args, 1, "the Typical code, like A1");
      const view = (typical: Typical) => ({
        ...typicalView(doc, typical),
        ...(bool(args, "wiring-spec") ? { wiringSpec: typicalWiring(typical) } : {}),
      });
      // library:A39 reads the library's A39 when the job has no copy yet (blind test 2 round 2, OneKey finding 14):
      // `device set --typical library:A39` took that form, but `typical show` refused it.
      try {
        return view(findTypicalRef(doc, ref));
      } catch (error) {
        const want = ref.replace(LIBRARY_CODE, "").trim().toUpperCase();
        const source = shownLibrary(ctx.root).typicals.find((typical) => typicalCode(typical).toUpperCase() === want);
        if (!source) throw error;
        return { ...view(source), fromLibrary: `${want} is the library's. It is not in this job yet: device set --typical library:${want} brings it in.` };
      }
    }),
  },
  {
    name: "typical new",
    usage: `plot typical new <job> --kind ${TYPICAL_KINDS.join("|")} [--family A] [--wiring spec.json | --from-library <code or id> [--again]] [--title --subtitle --ingress --egress --fireAlarm --note --cable-rule --default-cable --pin true|false] [--force: take wiring that fails its lint]`,
    summary: "Add a Typical: blank, drawn from a wiring spec, or copied from the library. The next free number in the family. --from-library with --again adds a second copy of a library Typical the job has already, under the next free code, to edit apart (two camera kinds on one mount). With no --family: the wiring code's letter, else the lock's family (a maglock door is B). plot spec presets gives each wiring's kind: a ceiling PoE sensor (context sensor) is --kind misc.",
    run: (ctx, args) => {
      const from = flag(args, "from-library");
      if (from) {
        const library = shownLibrary(ctx.root);
        const source = library.typicals.find((t) => t.id === from || t.library?.id === from || typicalCode(t).toUpperCase() === from.toUpperCase());
        if (!source) throw new Error(`The library has no Typical "${from}". It has: ${library.typicals.map(typicalCode).join(", ")}`);
        // A copy patched into another product is no longer this one: a fresh copy comes in beside it (hub job 133 gap 3).
        const haveIn = (doc: PlotDocument) => doc.typicals.find((t) => libraryIdOf(t) === libraryIdOf(source) && !libraryCopyDrifted(t) && !libraryCopyEdited(t));
        // A second copy takes a number no library Typical of its family holds, so a library code the job takes later
        // keeps its own code: an N1 copy as N2 made library N2 (an Axis camera) come in as N3, and `--typical N2` hints
        // named the copy (KAL-612 fixes 159).
        const againNumber = (doc: PlotDocument) => Math.max(nextTypicalNumber(doc.typicals, source.family), nextTypicalNumber(library.typicals, source.family));
        const againLabel = read(ctx, args, (doc) => (haveIn(doc) && bool(args, "again") ? `Add Typical ${source.family}${againNumber(doc)}, a second copy of library ${typicalCode(source)}` : undefined));
        return write(ctx, args, (doc) => {
          const have = haveIn(doc);
          // --again: a second job Typical from one library code, as two camera kinds on one mount (CM5 and CM7 on Q23's
          // corner mount, blind test set 7 job 03 gap 13), each to be edited apart.
          if (have && !bool(args, "again")) throw new Error(`This job has library Typical ${typicalCode(source)} already, as ${typicalCode(have)}. Edit ${typicalCode(have)} instead. For a second copy to edit apart, add --again.`);
          // Words typed beside --from-library (--subtitle, --title, --ingress, --note, --patch) go on the copy in the same
          // undo step. They were dropped with no word: St. Joseph HS's R46 kept the library heading, and a typical edit was
          // needed after (blind test set 7 job 04 round 2, bug 2).
          const id = `typical-${crypto.randomUUID()}`;
          const patch = patchFrom(args, doc);
          const number = have ? againNumber(doc) : null;
          return [
            { type: "copyLibraryTypical", typical: source, cableTypes: library.cableTypes, id } as PlotAction,
            ...(number !== null ? [{ type: "setTypicalCode", typicalId: id, family: source.family, number } as PlotAction] : []),
            ...(Object.keys(patch).length ? [{ type: "editTypical", typicalId: id, patch } as PlotAction] : []),
          ];
        }, againLabel);
      }
      const kind = need(args, "kind", `one of ${TYPICAL_KINDS.join(", ")}`);
      if (!isTypicalKind(kind)) throw new Error(`A Typical kind is one of ${TYPICAL_KINDS.join(", ")}`);
      const wiring = flag(args, "wiring") ? wiringArg(args) : null;
      const id = `typical-${crypto.randomUUID()}`;
      let note: string | undefined;
      // History and the reply name the code the Typical ends with: "Add Typical D2", not the D1 it held for one step (bughunt 16).
      const label = read(ctx, args, (doc) => {
        const family = flag(args, "family") ?? wiringFamily(kind, wiring) ?? TYPICAL_KIND_INFO[kind].families[0]!;
        const own = /^([A-Z])(\d+)$/.exec(wiring?.code ?? "");
        const keeps = own && own[1] === family && Number(own[2]) > 0 && !doc.typicals.some((t) => t.family === family && t.number === Number(own[2]));
        return `Add Typical ${family}${keeps ? Number(own![2]) : nextTypicalNumber(doc.typicals, family)}`;
      });
      const step = write(ctx, args, (doc) => {
        const patch: TypicalPatch = { ...(wiring ? { parts: carriedParts(wiring), drawing: { kind: "generated", generator: "typical-gen", spec: null }, ...wordsFromWiring(wiring, doc) } : {}), ...patchFrom(args, doc) };
        const family = flag(args, "family") ?? wiringFamily(kind, wiring) ?? TYPICAL_KIND_INFO[kind].families[0]!;
        const steps: PlotAction[] = [...onDemandMissing(doc.cableTypes, flag(args, "default-cable") ?? "").map((cableType): PlotAction => ({ type: "addCableType", cableType })), { type: "addTypical", kind, family, id, patch }];
        // Keep the wiring's own code (A10) when it is in this family and free in the job; else say it was renumbered.
        const own = /^([A-Z])(\d+)$/.exec(wiring?.code ?? "");
        if (own && own[1] === family && Number(own[2]) > 0) {
          if (!doc.typicals.some((t) => t.family === family && t.number === Number(own[2]))) steps.push({ type: "setTypicalCode", typicalId: id, family, number: Number(own[2]) });
          else note = `${wiring!.code} is already a Typical in this job, so the new one is ${family}${nextTypicalNumber(doc.typicals, family)}. Renumber with plot typical code.`;
        } else if (wiring?.code) {
          note = `The wiring's code ${wiring.code} is not a ${family} code, so the new one is ${family}${nextTypicalNumber(doc.typicals, family)}.`;
        }
        if (wiring) steps.push({ type: "setTypicalWiring", typicalId: id, wiring });
        return steps;
      }, label);
      const picture = wiring ? pictureAdvice(wiring) : [];
      return { ...step, ...(note ? { note } : {}), ...(picture.length ? { picture } : {}) };
    },
  },
  {
    name: "typical edit",
    usage: "plot typical edit <job> <code> [--title (the words after the code, like Detail) --subtitle --ingress --egress --fireAlarm --note (repeat) --cable-rule --default-cable \"L4\" --pin true|false --patch json [--replace-parts]]",
    summary: "Change a Typical's words, notes, default cable or label rule (the Typicals panel's fields). --note sets the whole notes list: repeat it once for each note to keep, old ones too (plot typical show lists them). In --patch, parts rows that each carry a key change those rows only and leave the rest (a key the Typical lacks adds a row; qty 0 takes a row off this job: listed as not used, never bought; perLeaf true buys the row on each leaf of a pair of doors, a Device whose Typical draws a pair or whose Leaves field is 2; partOfLock true keys it (part of the lock) and buys none, as a lock's built-in door position sensor); rows with no key replace the whole list only when they are as many as the Typical's rows, or with --replace-parts, so a short keyless list is refused rather than dropping rows.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const typical = findTypicalRef(doc, arg(args, 1, "the Typical code"));
        const patch = patchFrom(args, doc);
        if (patch.parts !== undefined && (!Array.isArray(patch.parts) || patch.parts.some((row) => typeof row !== "object" || row === null || Array.isArray(row))))
          throw new Error('In --patch, each parts row is an object: {"key":1,"maker":"Verkada","description":"Outdoor Dome Camera","partNumber":"CD53-E","byOthers":false}. A row with a key changes that row; give only the fields that change.');
        // A default cable the job takes only when used (A8) joins its Cable Types first.
        const joins: PlotAction[] = onDemandMissing(doc.cableTypes, flag(args, "default-cable") ?? "").map((cableType) => ({ type: "addCableType", cableType }));
        return [...joins, { type: "editTypical", typicalId: typical.id, patch: patch.parts ? { ...patch, parts: partsByKey(typical.parts, patch.parts, (flag(args, "replace-parts") ?? "false") !== "false") } : patch }];
      }),
  },
  {
    name: "typical wiring",
    usage: "plot typical wiring <job> <code> --wiring spec.json [--keep-parts | --file-parts: take the file's parts over rows typed on the Typical] [--file-notes: take the file's notes over notes edited on the Typical] [--force: take wiring that fails its lint] [--title --subtitle --ingress --egress --fireAlarm --note --cable-rule --default-cable --pin true|false]",
    summary: "Replace a Typical's whole wiring (parts, terminals, cables, landings). Its keyed parts list follows unless --keep-parts. The file's notes replace the Typical's when it has any, unless the Typical's notes were edited since its last wiring: those stay (--file-notes takes the file's).",
    run: (ctx, args) => {
      const wiring = wiringArg(args);
      let note = "";
      const step = write(ctx, args, (doc) => {
        const typical = findTypicalRef(doc, arg(args, 1, "the Typical code"));
        const source = typical.library ? shownLibrary(ctx.root).typicals.find((one) => libraryIdOf(one) === libraryIdOf(typical)) : undefined;
        const planned = replaceWiringSteps(doc, typical, wiring, {
          source, fileNotes: Boolean(flag(args, "file-notes")), keepParts: Boolean(flag(args, "keep-parts")), fileParts: Boolean(flag(args, "file-parts")),
        });
        note = planned.note ?? "";
        const patch = patchFrom(args, doc);
        const cables: PlotAction[] = onDemandMissing(doc.cableTypes, flag(args, "default-cable") ?? "").map((cableType) => ({ type: "addCableType", cableType }));
        if (Object.keys(patch).length) planned.steps.push({ type: "editTypical", typicalId: typical.id, patch });
        return [...cables, ...planned.steps];
      });
      const picture = pictureAdvice(wiring);
      return { ...step, ...(note ? { note } : {}), ...(picture.length ? { picture } : {}) };
    },
  },
  {
    name: "typical terminal",
    usage: "plot typical terminal <job> <code> --edit '<json>'  (op: land, addTerminal, renameTerminal, setTerminal, deleteTerminal, moveTerminal, addConductor, deleteConductor, replacePart, setHome, setWallMount, setRatings)",
    summary: "One terminal editor edit, or a JSON list of them, as one undo step. setRatings fills a part's specs from the maker's sheet: {\"op\":\"setRatings\",\"part\":\"PS\",\"values\":{\"inputVolts\":\"120\",\"inputKind\":\"AC\",\"outputs\":[{\"name\":\"DC\",\"volts\":\"12\",\"kind\":\"DC\",\"mA\":4000}],\"pages\":{\"inputVolts\":\"2\"}}}; null clears a value.",
    run: (ctx, args) => {
      const raw = readJson(need(args, "edit", "a terminal editor edit as JSON"), "The edit");
      const edits = Array.isArray(raw) ? raw : [raw];
      if (edits.length === 0 || edits.some((edit) => !edit || typeof edit !== "object" || typeof (edit as { op?: unknown }).op !== "string")) throw new ArgsError('An edit is JSON with an op, like {"op":"deleteTerminal", ...}.');
      return write(ctx, args, (doc) => {
        const typical = findTypicalRef(doc, arg(args, 1, "the Typical code"));
        return edits.map((edit) => ({ type: "editTypicalWiring", typicalId: typical.id, edit }) as PlotAction);
      });
    },
  },
  {
    name: "typical swap-part",
    usage: "plot typical swap-part <job> <code> <drawn part: key number, part id or model> (--part <library part id or name, or a camera or mount model Plot knows> | --from <library Typical code>[:<part id>] | --as \"<maker> <part number>\") [--part-name \"<what the part is>\"]",
    summary: "Swap one part the wiring draws for a library part (the desk's Use a library part), keeping its place; its keyed row follows, and so does a heading that names the old part's number. --from Q5 takes the matching part (same id, else same kind) from library Typical Q5's wiring, so any library camera can be drawn. --part with a camera or mount model Plot's catalog knows (WV-S8544L, PWM40W) draws that product over the drawn camera or mount, its terminals and place kept. --as \"Carlon E987NJ\" keeps the drawn part's art and terminals and names it as a part the library lacks, so the drawing and its row agree. --part-name \"Glass Break Detector\" names what the new part is, in the drawing, its row, the heading and the notes. Wires the new part has no terminal for go in the reply as unlanded, and words that may still describe the old part as leftover.",
    run: (ctx, args) => {
      const library = shownLibrary(ctx.root);
      const named = flag(args, "part");
      const from = flag(args, "from");
      const as = flag(args, "as")?.trim();
      if ([named, from, as].filter(Boolean).length !== 1) throw new Error("Say which part to draw: --part <library part id or name>, --from <library Typical code> (Q5, or Q5:CAM), or --as \"<maker> <part number>\" to keep the drawing and name it as another product.");
      const label = flag(args, "part-name")?.trim();
      let readerWire: string | null = null;
      let unlanded: string[] = [];
      let leftover: string | null = null;
      let keptLabel: string | null = null;
      const job = arg(args, 0, "the job");
      const result = write(ctx, args, (doc) => {
        const typical = findTypicalRef(doc, arg(args, 1, "the Typical code"));
        const wiring = typicalWiring(typical);
        if (!wiring) throw new Error(`Typical ${typicalCode(typical)} has no wiring drawing, so it draws no parts to swap.`);
        const drawn = drawnPartOf(wiring, arg(args, 2, "the drawn part: its key number, part id or model"));
        // A product the library lacks (an Assa XMS2, a Carlon box, Aiphone JP): the drawn part keeps its art and terminals
        // under the typed name, so Issue stops saying the drawing still draws the old part (hub jobs 123, 126, 128, 135).
        const found = as ? typedAs(typical, wiring, drawn, as) : named ? libraryPartNamed(library.parts ?? [], named, drawn, library.typicals) : libraryTypicalPart(library.typicals, from!, drawn);
        const picked = label ? withLabel(found, label) : found;
        // A typed name says nothing of what kind of part it is: the drawing keeps the old label unless --part-name names it
        // (blind test set 9, job 02: a Bosch DS1101i glass break still read "Motion Sensor").
        // Only where one drawing stands for parts of other kinds: an intrusion sensor (a REX motion art over a glass break),
        // a gate operator, a box of no set kind. A reader, camera or lock named by its model is that kind still.
        const MANY_KINDS = new Set(["rex", "glassBreak", "doorContact", "pushButton", "doorOperator", "actuator", "other"]);
        if (as && !label && MANY_KINDS.has(drawn.kind)) keptLabel = `The drawing still calls it ${drawn.label}. If the ${as} is another kind of part, add --part-name "<what it is>".`;
        // Who furnishes it stays the job's word: a swap from B5's maglock brought "(by others)" back onto a part EDC buys (St John's gap 13).
        const { byOthers: _theirs, ...bare } = picked;
        void _theirs;
        const chosen = (drawn.byOthers ? { ...bare, byOthers: true } : bare) as typeof picked;
        // A Wiegand reader named over a reader the Typical lands on RS-485 (OSDP), or the other way round: say so (set 8, job 04).
        // The typed name alone: an old row's "OSDP" carried over says nothing of the new reader.
        readerWire = readerWireMismatch(typicalCode(typical), as ? { ...chosen, keyText: as, productId: as } : chosen);
        const swap = { type: "editTypicalWiring", typicalId: typical.id, edit: { op: "replacePart", part: drawn.id, with: chosen } } as PlotAction;
        // A heading that names the part swapped out names the new one: N16 still read "Verkada CD43-E Outdoor Dome"
        // over a CD53-E (hub, Hoboken, 2026-11-12). A heading that does not name it is his words and stays.
        // "Aiphone IX-DV" has no digit, so the drawn words read no model: the keyed row's part number is the old model
        // (set 8, job 03: A41's heading kept "IX-DV" over an IX-DVF).
        const old = oldProductOf(typical, wiring, drawn);
        const was = rowWords(drawn).partNumber.trim() || old.model;
        const now = rowWords(chosen).partNumber.trim();
        // The heading often names the model without its order suffix: "Verkada BP52" over a BP52-HW swapped for a BP42-HW
        // (Midland Park, hub job 110 gap 3). Only the bare stem: "CB62-TE" in a heading over a CB62-E row is another model
        // word, and swapping its stem printed "CB63-TE-TE" (Hillside rec, hub job 130 gap 4).
        const stem = (part: string): string => part.replace(/(-(HW|NA|US|E|W|B|WH|BK))+$/i, "");
        // Words the old part's name has and the new one's lacks ("Slim" on a TD33, not on a TD53) leave the heading
        // where they follow the model (South River trailer, hub job 116 gap 1: "Verkada TD53 Slim Intercom").
        const wordsOf = (part: PartSpec): Set<string> => new Set(`${part.keyText ?? ""} ${(part.nameLines ?? []).join(" ")} ${part.label ?? ""}`.toLowerCase().split(/[^a-z]+/).filter(Boolean));
        const oldWords = wordsOf(drawn);
        const newWords = wordsOf(chosen);
        const dropped = (word: string): boolean => oldWords.has(word.toLowerCase()) && !newWords.has(word.toLowerCase()) && newWords.size > 0;
        const renamed = (text: string): string => {
          if (!was || !now || was === now) return text;
          const whole = text.split(was).join(now);
          const swapped = whole !== text || stem(was) === was ? whole : text.replace(new RegExp(`\\b${stem(was).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![-\\w])`, "g"), stem(now));
          // "CB52-TE" over a CB52-E row swapped for a CB63-TE: the whole model word takes the new part when the new
          // part ends in the same suffix.
          const esc = stem(was).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const suffixed = swapped !== text ? swapped : text.replace(new RegExp(`\\b${esc}((?:-[A-Z0-9]+)+)\\b`, "g"), (all, suffix: string) => (now.toUpperCase().endsWith(suffix.toUpperCase()) ? now : all));
          if (suffixed !== swapped) return suffixed;
          if (swapped === text) return text;
          const model = [now, stem(now)].map((bit) => bit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
          return swapped.replace(new RegExp(`\\b(${model})((?: [A-Z][a-z]+)+)`, "g"), (_all, m: string, tail: string) => `${m}${tail.split(" ").filter((word) => !word || !dropped(word)).join(" ")}`);
        };
        // A typed product from another maker: "2N Indoor Touch 2.0 Master Station" read "2N GSC3570" (set 8, job 02).
        // A library part too: I29's heading read "(Bosch FG-1625)" after a swap to M6's Honeywell glass break (set 9, job 03).
        const newMaker = rowWords(chosen).maker.trim();
        // The old maker's name leaves the heading when no part the Typical still draws or lists is theirs: "Verkada
        // Vehicle Gate" stayed over a 2N station (set 9, job 01). I29's B208 is still Bosch, so "a Bosch Point" stays.
        const key = keyNumbers(wiring).get(drawn.id);
        const others = [...typical.parts.filter((row) => row.key !== key).map((row) => `${row.maker} ${row.description} ${row.partNumber}`), ...wiring.parts.filter((part) => part.id !== drawn.id).map((part) => `${part.productId ?? ""} ${part.keyText ?? ""}`)];
        const makerGone = !!old.maker && !!newMaker && old.maker.toLowerCase() !== newMaker.toLowerCase() && !others.some((words) => new RegExp(`(^|[^A-Za-z0-9])${old.maker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`, "i").test(words));
        const makerWord = (text: string): string => (makerGone ? text.replace(new RegExp(`(^|[^A-Za-z0-9])${old.maker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`, "g"), `$1${newMaker}`) : text);
        // The part's name follows a swap to another kind of part: "Wired Motion Sensor on a Bosch Point" over a glass break.
        const relabel = (text: string): string => relabelWords(text, drawn.label, chosen.label);
        const retitled = (text: string): string => relabel(makerWord(headingMaker(renamed(text), old, newMaker, now)));
        const heading = { ...(retitled(typical.title) !== typical.title ? { title: retitled(typical.title) } : {}), ...(retitled(typical.subtitle) !== typical.subtitle ? { subtitle: retitled(typical.subtitle) } : {}) };
        // Notes that name the old model leave with it: a TD33 swapped for a TD53 kept "TD33 install guide p.11, pigtail
        // colors" and "Verkada TD33 on PoE, 11.5 W" (South River trailer, hub job 116 gap 1). With --from, the source
        // Typical's own notes on the new model take their place; renaming in place would print the old guide's pages.
        const swapped = notesAfterSwap(typical.notes, was, now, stem, from ? library.typicals.find((item) => typicalCode(item).toUpperCase() === from.split(":")[0]!.trim().toUpperCase())?.notes ?? [] : []);
        // A typed product brings no notes of its own: the old one's sentences leave with it (set 8, job 02: 2N Access Commander).
        // So does a part from a library Typical whose notes say nothing of it: D2's TD53 notes stayed over A49's 2N (set 9, job 01).
        const typedNotes = (as || from) && !swapped ? notesAfterTypedSwap(typical.notes, old, newMaker, [...typical.parts.filter((row) => row.key !== key).map((row) => row.maker), ...(makerGone ? [] : [old.maker])]) : null;
        // A model named by its watts (Bogen's AT35A to AT10A) takes its watts in the notes too: "shall not exceed 10 W".
        const fromNotes = typedNotes ?? swapped ?? typical.notes;
        const watted = as ? fromNotes.map((note) => withModelWatts(note, old.model, now)) : fromNotes;
        const kept = watted.some((note, at) => note !== fromNotes[at]) ? watted : typedNotes ?? swapped;
        const powered = poeNotesAfterSwap(kept ?? typical.notes, drawn.poe, chosen.poe) ?? kept;
        const relabeled = (powered ?? typical.notes).map(relabel);
        const notes = relabeled.some((note, at) => note !== typical.notes[at]) || relabeled.length !== typical.notes.length ? relabeled : powered;
        const patch = { ...heading, ...(notes ? { notes } : {}) };
        // What the swap could not carry: wires on terminals the new part lacks, and words that may still describe the old part.
        const after = applyWiringEdit(wiring, { op: "replacePart", part: drawn.id, with: chosen });
        unlanded = unlandedWires(after, drawn.id);
        // A typed product of another maker keeps the old part's terminals, so their names are still the old maker's
        // ("OPEN 1" on a LiftMaster arm swapped for a DoorKing 1601). The reply lists them, and the words that use them.
        const otherMaker = !!as && !!newMaker && !!old.maker && newMaker.toLowerCase() !== old.maker.toLowerCase();
        const terminals = otherMaker ? ownTerminalNames(chosen) : [];
        const op = typical.operation;
        leftover = leftoverWords({
          partId: drawn.id,
          terminals,
          code: typicalCode(typical),
          job,
          oldLabel: drawn.label,
          newLabel: chosen.label,
          old,
          makerGone,
          kindChanged: (drawn.kind !== chosen.kind || !!label) && labelChanges(drawn.label, chosen.label),
          heading: [heading.title ?? typical.title, heading.subtitle ?? typical.subtitle],
          operation: after.operation ? [after.operation.heading, ...after.operation.paragraphs] : [],
          doorOperation: op ? [op.ingress, op.egress, op.fireAlarm] : [],
          notes: notes ?? typical.notes,
        });
        // A reader moved to the other wire takes that wire's cable: the Typical's default, and each Device riding it.
        const reader = readerCableSteps(doc, typical, drawn, chosen);
        const fullPatch = { ...patch, ...(reader.defaultCable ? { defaultCable: reader.defaultCable } : {}) };
        return [swap, ...(Object.keys(fullPatch).length ? [{ type: "editTypical", typicalId: typical.id, patch: fullPatch } as PlotAction] : []), ...reader.steps];
      });
      return {
        ...result,
        ...(readerWire ? { readerWire } : {}),
        ...(unlanded.length ? { unlanded: `${unlanded.join(", ")}: the new part has no terminal by that name. Land each one with plot typical terminal ${job} ${arg(args, 1, "the Typical code")} --edit '{"op":"land",...}', or plot check fails.` } : {}),
        ...(keptLabel ? { kept: keptLabel } : {}),
        ...(leftover ? { leftover } : {}),
      };
    },
  },
  {
    name: "typical code",
    usage: "plot typical code <job> <code> (--to A10 | --family A --number 3)",
    summary: "Renumber one Typical. Devices keep pointing at it.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const typicalId = findTypicalRef(doc, arg(args, 1, "the Typical code")).id;
        const to = flag(args, "to");
        if (to !== undefined) {
          const m = /^\s*([A-Za-z])\s*(\d+)\s*$/.exec(to);
          if (!m) throw new Error(`--to takes a code like A10: a family letter, then a number. "${to}" is not one.`);
          return [{ type: "setTypicalCode", typicalId, family: m[1]!.toUpperCase(), number: Number(m[2]) }];
        }
        return [{ type: "setTypicalCode", typicalId, family: need(args, "family", "the family letter (or --to A10)"), number: Number(need(args, "number", "the number (or --to A10)")) }];
      }),
  },
  {
    name: "typical renumber",
    usage: "plot typical renumber <job>",
    summary: "Close up every family whose numbers skip (N1, N14 become N1, N2), as Issue's Renumber Typicals, in one undo step. Devices and Blocks keep their Typicals, and --typical N14 still finds the library's N14.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const steps = renumberTypicalActions(doc.typicals);
        if (steps.length === 0) throw new Error("No family skips numbers, so there is nothing to renumber.");
        return steps;
      }, "Renumber Typicals"),
  },
  { name: "typical delete", usage: "plot typical delete <job> <code>", summary: "Delete a Typical no Device is pinned to.", run: (ctx, args) => write(ctx, args, (doc) => [{ type: "deleteTypical", typicalId: findTypicalRef(doc, arg(args, 1, "the Typical code")).id }]) },
  {
    name: "typical render",
    usage: "plot typical render <job> <code> --out file.svg [--png file.png]",
    summary: "Draw a Typical's detail the way its Sheet prints it, as SVG and a PNG to look at.",
    run: async (ctx, args) => {
      // Its notes and words as the detail Sheet prints them (Del Campo N1, round 5: it drew a note the Sheet leaves off).
      const spec = read(ctx, args, (doc) => specOf(typicalAsPrinted(doc, findTypicalRef(doc, arg(args, 1, "the Typical code"))), doc));
      return renderTypical(spec, { svg: path.resolve(need(args, "out", "the SVG file to write")), png: flag(args, "png") ? path.resolve(flag(args, "png")!) : undefined });
    },
  },
  {
    name: "typical save-to-library",
    usage: "plot typical save-to-library <job> <code> [--replace] [--dry-run]",
    summary: "Save the job's Typical back to the library, one version up, so other jobs can copy it. It will not take the code of a different shipped library Typical unless you pass --replace. --dry-run writes nothing.",
    run: (ctx, args) => {
      const job = openJob(ctx.root, arg(args, 0, "the job"));
      const typical = findTypicalRef(job.document, arg(args, 1, "the Typical code"));
      const code = typicalCode(typical);
      // A shipped Typical with this code but another library id would drop out of the library list.
      const hidden = builtinTypicalsLibrary().typicals.find((t) => typicalCode(t) === code && libraryIdOf(t) !== libraryIdOf(typical));
      if (hidden && !bool(args, "replace")) {
        throw new Error(
          `Saving ${code} would hide the shipped library Typical ${code} (${hidden.id}${hidden.subtitle ? `: ${hidden.subtitle}` : ""}). ` +
            `Give yours a free code first (plot typical code <job> ${code} --to <new code>), or pass --replace to put yours in its place.`,
        );
      }
      const library = saveTypicalToLibrary(readSavedLibrary(ctx.root), typical, job.document.cableTypes);
      const saved = library.typicals.find((t) => typicalCode(t) === code);
      const reply = { libraryId: saved?.id, version: saved?.library?.version, ...(hidden ? { hides: hidden.id } : {}) };
      if (bool(args, "dry-run")) return { dryRun: true, wouldSave: code, ...reply };
      writeSavedLibrary(ctx.root, library);
      return { saved: code, ...reply };
    },
  },
  {
    name: "check",
    usage: "plot check <job> [code...]",
    summary: "Run the circuit checker and the drawing checks on every wired Typical (or the ones named). pass is true when nothing is open. notes lists Devices that sit on one spot, cable runs past their limit and tags too long to print well; they never fail it.",
    run: (ctx, args) =>
      read(ctx, args, (doc) => {
        const wanted = flags(args, "typical").concat(args.positional.slice(1));
        const typicals = wanted.length ? wanted.map((ref) => findTypicalRef(doc, ref)) : doc.typicals.filter((t) => typicalGenInput(t));
        const results = typicals.map((t) => checkTypicalSpec(specOf(t, doc), typicalCode(t)));
        // Quiet notes on the plans: they never fail the check.
        const warnings = setWarnings(doc);
        const notes = warnings.filter((w) => w.kind === "sameSpot" || w.kind === "runTooLong" || w.kind === "coverage" || w.kind === "longTag").map(setWarningText);
        // LENS, paging and clock checks over the whole job (systems/): a "must fix" fails the check.
        const systems = warnings.flatMap((w) => (w.kind === "system" ? [{ level: w.finding.level, text: setWarningText(w) }] : []));
        const pass = results.every((r) => r.pass) && !systems.some((s) => s.level === "fail");
        return { pass, failing: results.filter((r) => !r.pass).map((r) => r.typical), results, ...(systems.length ? { systems } : {}), ...(notes.length ? { notes } : {}) };
      }),
  },
];

/**
 * A Typical's notes after a swap from model `was` to `now`: lines naming the old model (its number or its stem as a
 * word) go, and the source Typical's lines naming the new model come in at the first one's place. With no source
 * lines to bring (a bare --part swap) the notes stay as they are. Null when nothing changes.
 */
export function notesAfterSwap(notes: readonly string[], was: string, now: string, stem: (part: string) => string, source: readonly string[]): string[] | null {
  if (!was || !now || was === now) return null;
  const word = (model: string): RegExp => new RegExp(`\\b(${[model, stem(model)].map((bit) => bit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "i");
  const old = word(was);
  const fresh = word(now);
  const brought = source.filter((line) => fresh.test(line) && !old.test(line) && !notes.includes(line));
  if (brought.length === 0 || !notes.some((line) => old.test(line))) return null;
  const out: string[] = [];
  let placed = false;
  for (const line of notes) {
    if (!old.test(line)) { out.push(line); continue; }
    if (!placed) { out.push(...brought); placed = true; }
  }
  return out;
}

/**
 * A note that gives the old part's PoE class and watts ("802.3af PoE (Class 0, 12.95 W)") gives the new part's: V21's
 * Algo 8180 note stayed on an NQ-S1810WBC, a Class 3 speaker (blind test set 2, job 05 bug B3). Null when nothing changes.
 */
export function poeNotesAfterSwap(notes: readonly string[], was: PartSpec["poe"], now: PartSpec["poe"]): string[] | null {
  if (!was || !now || (was.class === now.class && was.watts === now.watts)) return null;
  const said = new RegExp(`Class ${was.class}, ${String(was.watts).replace(".", "\\.")} W`, "g");
  const out = notes.map((line) => line.replace(said, `Class ${now.class}, ${now.watts} W`));
  return out.some((line, at) => line !== notes[at]) ? out : null;
}

/** The wiring part a swap names: its key number ("1"), its id ("CAM") or a word of its model ("CB53-E"). */
function drawnPartOf(wiring: TypicalSpec, ref: string): PartSpec {
  const want = ref.trim();
  const keys = keyNumbers(wiring);
  const byKey = /^\d+$/.test(want) ? wiring.parts.find((part) => keys.get(part.id) === Number(want)) : undefined;
  const squash = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const hit =
    byKey ??
    wiring.parts.find((part) => part.id.toUpperCase() === want.toUpperCase()) ??
    wiring.parts.find((part) => squash(want).length > 2 && squash(`${part.productId ?? ""} ${part.keyText ?? ""}`).includes(squash(want)));
  if (!hit) throw new Error(`The wiring draws no part "${ref}". It draws: ${wiring.parts.map((part) => `${keys.get(part.id) ?? "-"} ${part.id} (${part.productId ?? part.label})`).join(", ")}.`);
  return hit;
}

/** The product a drawn part was before a swap: its keyed row's maker and part number, else its own words'. */
/**
 * The terminal names a maker gives its own part ("OPEN 1", "EXIT"), not the names every maker uses (COM, NO, +, GND).
 */
// RS-485 A and B, Data 0 and 1 and "Power +" are the bus's and the supply's names, not one maker's: a Schlage MT11 swapped
// for a Signo was told to rename "RS-485:A, RS-485:B, Power +, Power -", which HID's own strip also prints (HID Signo
// Install Guide PLT-03704 p3; blind test set 10 job 01, round 4).
const PLAIN_TERMINAL = /^(com|common|c|no|nc|gnd|ground|\+|-|v\+|v-|\+?\d+ ?v(dc|ac)?|pwr|power|power ?[+-]|rs-?485:? ?[ab][+-]?|d(ata)? ?[01]|eth|poe|rj45|ac|dc|shld|shield|drain|in|out)$/i;
function ownTerminalNames(part: PartSpec): string[] {
  return [...new Set(part.terminals.map((terminal) => terminal.name.trim()).filter((name) => name && !PLAIN_TERMINAL.test(name)))];
}

function oldProductOf(typical: Typical, wiring: TypicalSpec, drawn: PartSpec): OldProduct {
  const row = typical.parts.find((item) => item.key === keyNumbers(wiring).get(drawn.id));
  const words = rowWords(drawn);
  const found = { maker: row?.maker.trim() || words.maker.trim(), model: row?.partNumber.trim() || words.partNumber.trim() };
  if (found.maker) return found;
  // A part by others drawn from one maker's manual names it as an example: D5's arm "Barrier arm operator (by others),
  // e.g. LiftMaster MegaArm Tower", its terminals and notes LiftMaster's (Fox Lane MS, blind test set 9 job 01 bug 3).
  const example = /\be\.g\.,?\s+(\S+)\s+(.+)$/i.exec(drawn.productId ?? "");
  return example ? { maker: example[1]!, model: example[2]!.trim() } : found;
}

/**
 * The drawn part named as a product the library lacks: "Carlon E987NJ" is maker Carlon, part E987NJ. Its row's own
 * words stay when the row already names that part (he typed it there first); else the drawn part's words, renamed.
 */
function typedAs(typical: Typical, wiring: TypicalSpec, drawn: PartSpec, as: string): PartSpec {
  const words = as.split(/\s+/);
  const at = words.findIndex((word) => /\d/.test(word));
  const row = typical.parts.find((item) => item.key === keyNumbers(wiring).get(drawn.id));
  // A maker whose name holds a digit ("2N IP Verso") split at its own name: the BOM printed maker "IP Video Intercom Door
  // Station", part "2N IP Verso" (blind test set 6, job 03 bug 1). The row's maker, when the name opens with it, is the maker.
  const rowMaker = row?.maker.trim() ?? "";
  const lead = rowMaker && as.toLowerCase().startsWith(`${rowMaker.toLowerCase()} `) ? rowMaker : "";
  // A maker whose own name holds a digit opens the typed name: "2N IP Verso" is 2N's IP Verso, not part "2N IP Verso" of
  // no maker (blind test set 9, job 01: the row lost its maker and the heading kept "Verkada TD53").
  const digitMaker = !lead && words.length > 1 && /^(2N|3M|3xLOGIC)$/i.test(words[0]!) ? words[0]! : "";
  const [maker, partNumber] = lead ? [lead, as.slice(lead.length).trim()] : digitMaker ? [digitMaker, words.slice(1).join(" ")] : at > 0 ? [words.slice(0, at).join(" "), words.slice(at).join(" ")] : ["", as];
  const same = row && row.partNumber.trim().toUpperCase() === partNumber.toUpperCase();
  // Another product: the old one's model, its mount words and its maker leave the words (blind test set 8, jobs 02 to 04).
  // A reader Plot knows by its HID number takes that reader's words: "Multi-Technology Mullion Card Reader" stayed on a
  // Schlage MT11 swapped for a Signo 20K keypad reader (set 8, job 03).
  // A Signo talks either wire, so its row names the one the drawing lands: "Signo 20K Mullion Card Reader with Keypad, OSDP".
  const known = drawn.kind === "cardReader" ? hidReader(as) : null;
  const drawnWire = drawnReaderWire(drawn);
  // Only a Signo's words come in: an iCLASS SE reader (RPK40) keeps the row's own words, as fixes 132 set them.
  // Its maker's voltage comes with it (HID Signo datasheet PLT-04831: 12V DC), so Issue finds the reader's voltage (set 10 job 01, round 4).
  const knownWords = known && !known.wire ? [known.words, drawnWire === "osdp" ? "OSDP" : drawnWire === "wiegand" ? "Wiegand" : "", readerVolts(as) ?? ""].filter(Boolean).join(", ") : undefined;
  // The old product's voltage words come from its row too: a reader swapped a second time ("HID 20KNKS" to "HID 20NKS")
  // has only the first swap's number for its product id, and "+24 VDC" sat in that row (blind test set 10, job 01 bug 1).
  // A Signo brings HID's own words and HID's own 12 VDC (datasheet PLT-04831): the old row's "+24 VDC" (SE-011's reader
  // label) stays behind, so A1 and A3 print one reader the same way (blind test set 10 job 01 round 3: A1 read "..., OSDP,
  // +24 VDC, 20NKS-00-000000" and A3 the same without it; fix 170), and Issue still finds a voltage (round 4; fix 171).
  const oldWords = knownWords ? "" : [drawn.productId ?? "", row?.description ?? ""].filter(Boolean).join(", ");
  const description = same ? row.description.trim() : withModelWatts(typedDescription((knownWords ?? row?.description ?? rowWords(drawn).description).trim(), oldProductOf(typical, wiring, drawn), oldWords, maker, as), oldProductOf(typical, wiring, drawn).model, partNumber);
  const keyText = [same ? row.maker.trim() || maker : maker, description, partNumber].filter(Boolean).join(", ");
  // The drawn power terminal says the new reader's volts: A1's SE-011 strip still read "Power In +24DV" over a Signo
  // its row buys at 12 VDC (HID datasheet PLT-04831), while A3's reader printed "+12 VDC" (blind test set 10 job 01,
  // round 5 bug 1). A reader Plot knows no volts for keeps the drawn words.
  const volts = drawn.kind === "cardReader" ? readerVolts(as) : null;
  return { ...drawn, productId: as, keyText, ...namedAs(drawn, description, as), ...(volts ? { terminals: withPowerVolts(drawn.terminals, volts) } : {}) };
}

/** A power-in terminal's printed volts ("+24DV", "+24 VDC", "24VAC") as the given ones; its name, which wires land on, stays. */
export function withPowerVolts(terminals: PartSpec["terminals"], volts: string): PartSpec["terminals"] {
  const said = /(?:\+\s*)?\b\d+(?:\.\d+)?\s*(?:V\s*(?:DC|AC)|DV|V)(?![A-Za-z])/i;
  const plus = volts.startsWith("+") ? volts : `+${volts}`;
  return terminals.map((terminal) => {
    if (terminal.role !== "power+") return terminal;
    const shown = terminal.text ?? terminal.name;
    return said.test(shown) ? { ...terminal, text: shown.replace(said, plus) } : terminal;
  });
}

/**
 * The drawn part's name lines when they name the old product, as "16-Port Switch, 8 PoE+" over "(TP-Link
 * TL-SG1016PE)": the new product's words over "(Bogen ADT1531)". The drawing kept the old switch's name under an
 * ADT1531 row (Amity, blind test round 4 gap 2). Lines that name no product stay his.
 */
function namedAs(drawn: PartSpec, description: string, as: string): Pick<PartSpec, "nameLines"> | Record<string, never> {
  const lines = drawn.nameLines ?? [];
  const old = (drawn.productId ?? "").replace(/\s*\(by others\)\s*$/i, "").trim();
  const model = old.split(/\s+/).pop() ?? "";
  const at = model ? lines.findIndex((line) => line.includes(model)) : -1;
  if (at < 0) return {};
  const named = lines[at]!.includes(old) ? lines[at]!.split(old).join(as) : lines[at]!.split(model).join(as.split(/\s+/).pop() ?? as);
  // The words above the product line describe the old product; the row's words describe the new one.
  return { nameLines: [...(description && at > 0 ? [description] : lines.slice(0, at)), named, ...lines.slice(at + 1)] };
}

function libraryPartNamed(parts: readonly LibraryPart[], name: string, drawn: PartSpec, typicals: readonly Typical[] = []): PartSpec {
  const want = name.trim().toLowerCase();
  const hit = parts.find((part) => part.id === want || part.name.toLowerCase() === want) ?? parts.find((part) => part.name.toLowerCase().includes(want) || (part.part.productId ?? "").toLowerCase().includes(want));
  if (hit) return hit.part;
  // A product a library Typical already draws, by its model ("verkada-ad34", "AD34"): Gaming Labs, hub job 90, had no
  // library part for the AD34 the A13 and A18 wirings draw. Same kind as the drawn part only.
  const bare = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const key = bare(name);
  if (key.length >= 3) {
    const drawnBy = typicals.flatMap((typical) => typicalWiring(typical)?.parts ?? []).filter((part) => part.kind === drawn.kind && part.productId && !/\be\.g\./i.test(part.productId));
    const found = drawnBy.find((part) => bare(part.productId!) === key) ?? drawnBy.find((part) => bare(part.productId!).endsWith(key) || key.endsWith(bare(part.productId!)));
    // replacePart moves the cables' landings to its terminals of the same role.
    if (found) return found;
  }
  // A camera or mount Plot's catalog knows draws over the drawn camera or mount: its art, words and size, the drawn part's
  // terminals and place (i-PRO had no library parts, so Wildwood's R11, N9 and P3 rows were typed by hand, hub job 71).
  const product = catalogProduct(name);
  const cameraLike = drawn.kind === "camera" || drawn.kind === "mountKit";
  if (product && cameraLike && (drawn.kind === "mountKit") === (product.form === undefined)) return withProduct(drawn, product);
  throw new Error(`The library has no part "${name}". It has: ${parts.map((part) => part.id).join(", ")}${product ? `. ${product.maker} ${product.model} is a ${product.form ? "camera" : "mount"}; drawn part ${drawn.id} is not one` : ""}. See plot library list.`);
}

/** "Q5" or "Q5:CAM": a library Typical's part, the one with the drawn part's id, else its kind. */
function libraryTypicalPart(typicals: readonly Typical[], ref: string, drawn: PartSpec): PartSpec {
  const [code, partId] = ref.split(":").map((bit) => bit.trim());
  const typical = typicals.find((item) => typicalCode(item).toUpperCase() === code!.toUpperCase());
  if (!typical) throw new Error(`The library has no Typical ${code}. See plot library list.`);
  const parts = typicalWiring(typical)?.parts ?? [];
  const hit = partId ? parts.find((part) => part.id.toUpperCase() === partId.toUpperCase()) : parts.find((part) => part.id === drawn.id) ?? parts.find((part) => part.kind === drawn.kind);
  if (!hit) throw new Error(`Library Typical ${typicalCode(typical)} draws no part like that. It draws: ${parts.map((part) => part.id).join(", ")}. Name one: --from ${typicalCode(typical)}:<id>.`);
  // The library Typical's own keyed row names the maker and model when the drawn words can't be read for them: A49's
  // station reads "IP Video Intercom Door Station, 2N IP Verso, ..." and its row "2N ... IP Verso", so D2's row
  // printed no maker and its heading and notes kept the TD53 (blind test set 9, job 01).
  const row = typical.parts.find((item) => item.key === keyNumbers(typicalWiring(typical)!).get(hit.id));
  const words = rowWords(hit);
  const product = (hit.productId ?? "").trim();
  if (row && row.partNumber.trim() && !words.partNumber.trim() && row.maker.trim() && product && (hit.keyText ?? "").includes(product) && product.toLowerCase() === `${row.maker.trim()} ${row.partNumber.trim()}`.toLowerCase()) return { ...hit, keyText: keyWords(row), productId: `${row.maker.trim()} ${row.partNumber.trim()}` };
  return hit;
}
