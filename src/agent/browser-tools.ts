import { artFromShapes, createVectorArt } from "../document/custom-symbol.ts";
import { applyTabularSteps, importDestination, inspectTabular, planTabularImport, readTabularRows } from "../document/csv-import.ts";
import { encodeUnderlayBytes } from "../document/underlay.ts";
import { readVisio } from "../document/visio-read.ts";
import { customBlock, imageBlock, importBlockFile } from "../shell/custom-block-import.ts";
import { onDemandMissing, withCablesNamed } from "../document/cable-types.ts";
import { parseCableText } from "../document/device-links.ts";
import { acceptActions, fieldSuggestions, fieldChangesIn, otherJobWords, readFieldPackage } from "../document/field-changes.ts";
import { fieldFileAge } from "../document/field-file-age.ts";
import { applyAction, applyActionsInOneSync, type PlotAction, type PlotDocument } from "../document/model.ts";
import type { TypicalPatch } from "../document/typical-actions.ts";
import { jobCopyOfLibrary, libraryCopyDrifted, libraryCopyEdited, LIBRARY_CODE } from "../document/typical-numbers.ts";
import { typicalWiring } from "../document/typical-gen-input.ts";
import { isTypicalKind, TYPICAL_KIND_INFO, typicalCode } from "../document/typicals.ts";
import { libraryIdOf, type TypicalsLibrary } from "../document/typicals-library.ts";
import { readWalkFile, planWalkImport, walkCategoryWords } from "../document/walk-import.ts";
import { allSheets } from "../document/sheet.ts";
import { walkPageTurns } from "../document/walk-page.ts";
import { withOwnPages } from "../document/walk-own-pages.ts";
import { blockList, deviceList, jobSummary, sheetList, typicalList, typicalView } from "./describe.ts";
import { record, requireNoStdin } from "./mcp-tools.ts";
import { findBlockRef, findSheetRef, findTypicalRef } from "./refs.ts";
import { carriedParts, isNameNotHeadingWord, readAgentWiring, replaceWiringSteps, wiringFamily, wordsFromWiring } from "./wiring-input.ts";

type BrowserHost = {
  document: () => PlotDocument | null;
  pickJobFile?: () => Promise<File | null>;
  library: () => Promise<TypicalsLibrary>;
  commands: () => readonly unknown[];
  actions: () => Promise<readonly { type: string }[]>;
  run: (id: string) => unknown;
  cliCommands?: () => Promise<readonly unknown[]>;
  runCli?: (argv: readonly string[]) => Promise<unknown>;
  commit: (before: PlotDocument, after: PlotDocument, label: string) => Promise<void>;
  withRooms: (document: PlotDocument) => Promise<PlotDocument>;
  exportJob: (document: PlotDocument) => Promise<unknown>;
  measureWalk: (document: PlotDocument) => Promise<readonly PlotAction[]>;
  /** The scale notes printed on a walk's plan. */
  scaleNotes?: (pdf: Uint8Array) => Promise<readonly number[]>;
  nightly: () => boolean;
};

async function packageBytes(host: BrowserHost, args: Record<string, unknown>): Promise<Uint8Array> {
  if (typeof args.packageBase64 === "string" && args.pickFile !== true) {
    return Uint8Array.from(atob(args.packageBase64), (character) => character.charCodeAt(0));
  }
  if (!host.pickJobFile) throw new Error("Give the .kvjob as packageBase64.");
  const file = await host.pickJobFile();
  if (!file) throw new Error("No .kvjob file selected.");
  return new Uint8Array(await file.arrayBuffer());
}

function typicalMetadata(doc: PlotDocument, args: Record<string, unknown>): { patch: TypicalPatch; cables: PlotAction[] } {
  const patch: TypicalPatch = {};
  if (typeof args.pin === "boolean") patch.pinned = args.pin;
  if (typeof args.title === "string") patch.title = args.title.replace(/^.*?\bType\s+[A-Z]+\d+[A-Z]?\s*:?\s*/i, "") || args.title;
  if (typeof args.subtitle === "string") patch.subtitle = args.subtitle;
  else if (patch.title && isNameNotHeadingWord(patch.title)) {
    patch.subtitle = patch.title;
    delete patch.title;
  }
  const operation = {
    ...(typeof args.ingress === "string" ? { ingress: args.ingress } : {}),
    ...(typeof args.egress === "string" ? { egress: args.egress } : {}),
    ...(typeof args.fireAlarm === "string" ? { fireAlarm: args.fireAlarm } : {}),
  };
  if (Object.keys(operation).length) patch.operation = operation;
  if (Array.isArray(args.notes) && args.notes.every((note) => typeof note === "string")) patch.notes = args.notes;
  if (typeof args.cableRule === "string") patch.cableLabelRule = args.cableRule;
  const cable = typeof args.defaultCable === "string" ? args.defaultCable : undefined;
  if (cable !== undefined) patch.defaultCable = parseCableText(cable, withCablesNamed(doc.cableTypes, cable));
  return { patch, cables: onDemandMissing(doc.cableTypes, cable ?? "").map((cableType) => ({ type: "addCableType", cableType })) };
}

function importFile(args: Record<string, unknown>, maxBytes = 64 * 1024 * 1024): File {
  if (typeof args.fileName !== "string" || typeof args.fileBase64 !== "string") throw new Error("Give fileName and fileBase64.");
  if (args.fileBase64.length > 4 * Math.ceil(maxBytes / 3)) throw new Error("The source file is too large.");
  const bytes = Uint8Array.from(atob(args.fileBase64), (character) => character.charCodeAt(0));
  if (!bytes.length || bytes.length > maxBytes) throw new Error("The source file is empty or too large.");
  return new File([bytes], args.fileName);
}

export function browserToolExecutor(host: BrowserHost) {
  return async (name: string, args: Record<string, unknown>): Promise<unknown> => {
    const command = typeof args.command === "string" ? args.command : "";
    if (name === "plot_list_commands") return [
      ...host.commands(),
      ...(await host.cliCommands?.().catch(() => []) ?? []),
      { id: "actions", summary: "List the document actions and their fields." },
      { id: "act", args: ["actions", "label", "dryRun"], summary: "Apply a batch of Plot document actions to the open project." },
    ];
    if (name === "plot_run_command" && Array.isArray(args.argv) && args.argv.every((word) => typeof word === "string")) {
      if (!host.runCli) throw new Error("CLI commands need the local Plot server. Use a desk command or act in this tab.");
      if (args.actions !== undefined || args.label !== undefined || args.dryRun !== undefined) throw new Error("Use CLI flags inside argv.");
      requireNoStdin(args.argv);
      return host.runCli(args.argv);
    }
    if (name === "plot_run_command" && command !== "act") {
      if (args.actions !== undefined || args.label !== undefined || args.dryRun !== undefined) throw new Error("actions, label and dryRun are only for act.");
      return command === "actions" ? host.actions() : host.run(command);
    }

    const doc = host.document();
    if (!doc) throw new Error("Open a Plot project first.");
    const typicalRef = typeof args.typical === "string" ? args.typical : "";
    const finish = async (after: PlotDocument, label: string) => {
      if (doc !== after && !args.dryRun) await host.commit(doc, after, label);
      return { changed: doc !== after, ...(args.dryRun ? { dryRun: true } : {}) };
    };
    const mutate = (actions: readonly PlotAction[], label: string) => finish(applyActionsInOneSync(doc, actions), label);

    const category = typeof args.category === "string" ? args.category : undefined;
    const blockName = typeof args.name === "string" ? args.name.trim() : "";
    const names = (value: unknown) => Array.isArray(value) ? value.map(String) : [];
    switch (name) {
      case "plot_import_visio_stencil":
      case "plot_import_cad_blocks": {
        const file = importFile(args);
        const stencil = /\.(vssx|vsx)$/i.test(file.name);
        if (stencil !== (name === "plot_import_visio_stencil")) throw new Error("The file extension does not match this import tool.");
        const actions = await importBlockFile(file, names(stencil ? args.masters : args.blocks), category,
          doc.stencil.blocks.map((block) => block.name));
        return { ...await mutate(actions, "Import custom blocks"), imported: actions.length };
      }
      case "plot_import_visio_plan": {
        const sheet = findSheetRef(doc, String(args.sheet ?? ""));
        if (sheet.kind !== "plan") throw new Error("Choose a floor plan sheet.");
        const file = importFile(args);
        if (!/\.vsdx$/i.test(file.name)) throw new Error("Choose a .vsdx drawing.");
        const { pages, masters } = readVisio(new Uint8Array(await file.arrayBuffer()), file.name);
        const page = pages[Number(args.page ?? 1) - 1];
        if (!page) throw new Error(`Choose a page from 1 to ${pages.length}.`);
        const { visioPagePdf } = await import("../document/visio-page-import.ts");
        const converted = await visioPagePdf(page, masters);
        return mutate([{
          type: "placeUnderlay", sheetId: sheet.id, fileName: `${file.name} - ${page.name}.pdf`,
          mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(converted.bytes),
          sourceWidth: converted.width, sourceHeight: converted.height, page: 1, pageCount: 1,
        }], "Import Visio plan");
      }
      case "plot_create_shape_block":
        return mutate([customBlock(blockName, createVectorArt(args.primitives, args.ports), category)], "Create shape block");
      case "plot_block_from_shapes": {
        const sheet = findSheetRef(doc, String(args.sheet ?? ""));
        const ids = new Set(names(args.shapeIds));
        const shapes = sheet.shapes.filter((shape) => ids.has(shape.id));
        if (!shapes.length || shapes.length !== ids.size) throw new Error("Choose shape IDs from that sheet.");
        return mutate([customBlock(blockName, artFromShapes(shapes), category)], "Create block from shapes");
      }
      case "plot_block_from_image":
        return mutate([await imageBlock(importFile(args, 40 * 1024 * 1024), blockName, category)], "Create image block");
      case "plot_import_tabular": {
        const file = importFile(args, 20 * 1024 * 1024);
        const data = inspectTabular(await readTabularRows(file.name, new Uint8Array(await file.arrayBuffer())));
        const title = String(args.title ?? file.name.replace(/\.[^.]+$/, ""));
        const { actions, ...preview } = planTabularImport({
          document: doc, data, mapping: data.mapping, title, section: String(args.section ?? "G").toUpperCase(),
          destination: importDestination(String(args.destination)),
        });
        const status = args.dryRun ? { changed: false, dryRun: true }
          : await finish(applyTabularSteps(doc, actions), `Import ${title}`);
        return { ...status, ...preview, mapping: data.mapping };
      }
      case "plot_get_project": return jobSummary(doc);
      case "plot_list_sheets": return sheetList(doc);
      case "plot_list_symbols": return blockList(doc);
      case "plot_list_devices": return deviceList(
        doc,
        typeof args.sheet === "string" ? findSheetRef(doc, args.sheet).id : undefined,
        typeof args.block === "string" ? [findBlockRef(doc, args.block).id] : undefined,
      );
      case "plot_list_typicals": return typicalList(doc);
      case "plot_get_typical": {
        try {
          const typical = findTypicalRef(doc, typicalRef);
          return { ...typicalView(doc, typical), wiringSpec: typicalWiring(typical) };
        } catch (error) {
          const code = typicalRef.replace(/^library:/i, "").trim().toUpperCase();
          const typical = (await host.library()).typicals.find((item) => typicalCode(item).toUpperCase() === code);
          if (!typical) throw error;
          return { ...typicalView(doc, typical), wiringSpec: typicalWiring(typical), fromLibrary: code };
        }
      }
      case "plot_create_typical": {
        const { patch, cables } = typicalMetadata(doc, args);
        const id = `typical-${crypto.randomUUID()}`;
        const steps: PlotAction[] = [...cables];
        const from = args.fromLibrary;
        if (typeof from === "string") {
          const library = await host.library();
          const typical = library.typicals.find((item) => item.id === from || item.library?.id === from || typicalCode(item).toUpperCase() === from.toUpperCase());
          if (!typical) throw new Error(`The library has no Typical "${from}".`);
          const duplicate = doc.typicals.find((item) => libraryIdOf(item) === libraryIdOf(typical) && !libraryCopyDrifted(item) && !libraryCopyEdited(item));
          if (duplicate) throw new Error(`This job already has library Typical ${from} as ${typicalCode(duplicate)}.`);
          steps.push({ type: "copyLibraryTypical", typical, cableTypes: library.cableTypes, id });
          if (Object.keys(patch).length) steps.push({ type: "editTypical", typicalId: id, patch });
        } else {
          if (typeof args.kind !== "string" || !isTypicalKind(args.kind)) throw new Error("Give a Typical kind.");
          const kind = args.kind;
          const wiring = args.wiring === undefined ? null : readAgentWiring(args.wiring, args.force === true);
          const family = typeof args.family === "string" ? args.family : wiringFamily(kind, wiring) ?? TYPICAL_KIND_INFO[kind].families[0]!;
          const fromWiring: TypicalPatch = wiring ? {
            parts: carriedParts(wiring),
            drawing: { kind: "generated", generator: "typical-gen", spec: null },
            ...wordsFromWiring(wiring, doc),
          } : {};
          steps.push({ type: "addTypical", kind, family, id, patch: { ...fromWiring, ...patch } });
          const preferred = /^([A-Z])([1-9]\d*)$/.exec(wiring?.code ?? "");
          const number = Number(preferred?.[2]);
          if (preferred && preferred[1] === family && Number.isSafeInteger(number) && !doc.typicals.some((item) => item.family === family && item.number === number)) {
            steps.push({ type: "setTypicalCode", typicalId: id, family, number });
          }
          if (wiring) steps.push({ type: "setTypicalWiring", typicalId: id, wiring });
        }
        const after = applyActionsInOneSync(doc, steps);
        const added = findTypicalRef(after, id);
        return { ...(await finish(after, `Add Typical ${typicalCode(added)}`)), typical: typicalView(after, added) };
      }
      case "plot_update_typical": {
        const typical = findTypicalRef(doc, typicalRef);
        const { patch, cables } = typicalMetadata(doc, args);
        const actions = [...cables];
        let note: string | undefined;
        if (record(args.wiring)) {
          const source = typical.library ? (await host.library()).typicals.find((item) => libraryIdOf(item) === libraryIdOf(typical)) : undefined;
          const plan = replaceWiringSteps(doc, typical, readAgentWiring(args.wiring, args.force === true), { source });
          actions.push(...plan.steps);
          note = plan.note;
        }
        if (Object.keys(patch).length) actions.push({ type: "editTypical", typicalId: typical.id, patch });
        return { ...(await mutate(actions, `Edit Typical ${typicalCode(typical)}`)), ...(note ? { note } : {}) };
      }
      case "plot_delete_typical": {
        const typical = findTypicalRef(doc, typicalRef);
        return mutate([{ type: "deleteTypical", typicalId: typical.id }], `Delete Typical ${typicalCode(typical)}`);
      }
      case "plot_place_typical": {
        if (typeof args.sheet !== "string" || typeof args.block !== "string" || typeof args.x !== "number" || typeof args.y !== "number") throw new Error("Give a Sheet, Block and placement coordinates.");
        const sheet = findSheetRef(doc, args.sheet);
        const block = findBlockRef(doc, args.block);
        let project = doc;
        let ref = typicalRef.trim();
        if (LIBRARY_CODE.test(ref) && !jobCopyOfLibrary(doc.typicals, ref)) {
          const library = await host.library();
          const want = ref.replace(LIBRARY_CODE, "").trim().toUpperCase();
          const source = library.typicals.find((item) => typicalCode(item).toUpperCase() === want);
          if (!source) throw new Error(`The library has no Typical "${want}".`);
          ref = `typical-${crypto.randomUUID()}`;
          project = applyAction({ document: doc, action: { type: "copyLibraryTypical", typical: source, cableTypes: library.cableTypes, id: ref } });
        }
        const typical = findTypicalRef(project, ref);
        const placed = applyAction({ document: project, action: {
          type: "dropDevice", ownTypical: true, sheetId: sheet.id, blockId: block.id, xIn: args.x, yIn: args.y,
        } });
        const ids = new Set(doc.devices.map((device) => device.id));
        const device = placed.devices.find((item) => !ids.has(item.id));
        if (!device) throw new Error("Plot did not place a Device.");
        const after = applyAction({ document: placed, action: { type: "setDeviceTypical", deviceIds: [device.id], value: { kind: "ref", typicalId: typical.id } } });
        return { ...(await finish(after, `Place ${device.name}`)), id: device.id, tag: device.name, typical: typicalCode(typical) };
      }
      case "plot_export_kvjob": return host.exportJob(doc);
      case "plot_import_kvjob": {
        const walk = readWalkFile(await packageBytes(host, args));
        const categories = new Set((walk.pkg.items ?? []).map(walkCategoryWords));
        const picks = Object.fromEntries(Object.entries(record(args.blocks) ? args.blocks : {}).map(([category, ref]) => {
          if (typeof ref !== "string") throw new Error("Each Category needs a Block name.");
          if (!categories.has(category)) throw new Error(`The walk has no Category "${category}".`);
          return [category, ref.trim() ? findBlockRef(doc, ref).id : ""];
        }));
        const plan = await planWalkImport(doc, walk, picks, { scaleNotes: host.scaleNotes });
        const wrong = plan.notInJob.find((item) => picks[item.category] && item.blockId !== picks[item.category]);
        if (wrong) throw new Error(`Pick one of ${wrong.category}'s Blocks: ${wrong.choices.map((item) => item.name).join(", ")}.`);
        const after = plan.after ?? applyActionsInOneSync(doc, plan.actions);
        const next = after !== doc && !args.dryRun ? applyActionsInOneSync(after, await host.measureWalk(after)) : after;
        return { ...(await finish(next, "Import walk")), pages: plan.pages, devices: plan.devices.length, notInJob: plan.notInJob, alreadyHere: plan.alreadyHere, ...(plan.changes ? { changes: plan.changes } : {}), ...(plan.deletedHere ? { deletedHere: plan.deletedHere } : {}), ...(plan.gone ? { goneFromWalk: plan.gone } : {}), ...(plan.newMedia ? { newMedia: plan.newMedia } : {}), ...(plan.walkNote ? { walkNote: plan.walkNote } : {}), notes: plan.notes };
      }
      case "plot_apply_field_changes": {
        const bytes = await packageBytes(host, args);
        const pkg = readFieldPackage(fieldChangesIn(bytes));
        const picks = record(args.picks) ? args.picks as Record<string, string> : {};
        const named = await withOwnPages(doc, pkg);
        const { suggestions, notes } = fieldSuggestions(await host.withRooms(doc), named, await walkPageTurns(bytes, allSheets(doc), named.pages), picks);
        const age = fieldFileAge(doc, pkg, suggestions);
        const warning = suggestions.length ? [otherJobWords(doc, pkg), age.words].filter(Boolean).join(" ") : "";
        const summarize = (items: typeof suggestions) => items.map((item) => ({
          n: item.n, kind: item.kind, words: item.words,
          ...(item.kind === "ambiguous" ? { suiteId: item.suiteId, candidates: item.candidates } : {}),
        }));
        const from = pkg.sourceApp ?? "unknown";
        if (typeof args.accept !== "string") return { from, suggestions: summarize(suggestions), notes, ...(warning ? { warning } : {}) };
        const all = args.accept.trim().toLowerCase() === "all";
        const numbers = all ? [] : [...new Set(args.accept.split(",").map(Number))];
        const picked = all ? suggestions.filter((item) => !age.older(item)) : numbers.map((n) => {
          const suggestion = suggestions.find((item) => item.n === n);
          if (!suggestion) throw new Error(`There is no suggestion ${n}.`);
          return suggestion;
        });
        const skipped = all ? picked.filter((item) => item.kind === "new" && !item.blockId) : [];
        const accepted = all ? picked.filter((item) => item.kind !== "ambiguous" && !skipped.includes(item)) : picked;
        return {
          ...(await mutate(accepted.length ? [...age.actions, ...acceptActions(doc, accepted)] : [], `Accept ${accepted.length} field changes`)),
          from, accepted: summarize(accepted), skipped: summarize(skipped), notes, ...(age.words ? { warning: age.words } : {}),
        };
      }
      case "plot_run_command": {
        if (!Array.isArray(args.actions) || !args.actions.length || !args.actions.every((action) => record(action) && typeof action.type === "string")) {
          throw new Error("Give at least one Plot action.");
        }
        if (!host.nightly() && args.actions.some((action) => action.type === "setLabor")) throw new Error("The setLabor action needs Plot Nightly.");
        const known = new Set((await host.actions()).map(({ type }) => type));
        const unknown = (args.actions as PlotAction[]).find(({ type }) => !known.has(type));
        if (unknown) throw new Error(`Plot has no action "${unknown.type}".`);
        return mutate(args.actions as PlotAction[], typeof args.label === "string" && args.label.trim() ? args.label : "Run Plot actions");
      }
      default: throw new Error(`Plot has no tool "${name}".`);
    }
  };
}
