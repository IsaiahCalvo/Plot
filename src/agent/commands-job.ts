import { printedTagOverlaps } from "../document/print-devices.ts";
import { planTextNow } from "../document/plan-text-read.ts";
import { lockSplitHint } from "../document/lock-others.ts";
import { readerModelHint } from "../document/reader-model-hint.ts";
import { JOB_LOCKS_COMMAND } from "./job-locks.ts";
import { JOB_OPERATORS_COMMAND } from "./job-operators.ts";
import { JOB_ALARM_COMMAND } from "./job-alarm.ts";
import { JOB_FURNISH_COMMAND } from "./job-furnish.ts";
import { JOB_RECORDER_COMMAND } from "./job-recorder.ts";
import { ownersPatchPanelHint, panelsToOwnerHint } from "../document/owners-patch-panel-hint.ts";
import path from "node:path";
import { gatewayClosetHint } from "../document/gateway-closet-hint.ts";
import { lockFamilyHint } from "../document/wireless-lock-family.ts";
import { enclosureUpsHint } from "../document/enclosure-ups-hint.ts";
import { enclosurePlanBuildings } from "./plan-place-words.ts";
import { wirelessPanelHint } from "../document/wireless-panel-hint.ts";
import { campusControllerHint } from "../document/systems/campus-controller.ts";
import { pagingRoomsHint } from "./paging-rooms-hint.ts";
import { hornCoverageHint } from "./commands-paging-coverage.ts";
import { exteriorHornHint } from "../document/systems/exterior-horns.ts";
import { gateHint, retrofitHint } from "../document/retrofit-hint.ts";
import { doorHardwareHints, readerMountHint, readerMountUnknown } from "../document/door-hardware-words.ts";
import { isWork } from "../document/device-status.ts";
import { deviceTypical } from "../document/view-cone-resolve.ts";
import { siteCableHint } from "../document/site-cable-hint.ts";
import { smallPlanHint } from "../document/plan-paper-hint.ts";
import { closetFloorLegHint } from "../document/set-schedules/route-estimate.ts";
import { networkCableHint } from "../document/network-cable-hint.ts";
import { multisensorHint } from "../document/multisensor-hint.ts";
import { atDoorHint } from "../document/at-door-hint.ts";
import { tieInHint } from "../document/systems/paging-tie-in.ts";
import { readdirSync, statSync } from "node:fs";
import { listPlotsInJobFolder } from "../document/files.ts";
import { inspectPlot, renamePlot } from "../document/plot-store.ts";
import { applyAction, applyActionsInOneSync } from "../document/model.ts";
import { defaultPurgePicks, purgeList } from "../document/purge.ts";
import { clearJournal } from "./journal.ts";
import { issuePlot, inspectIssuePdf } from "../document/index.ts";
import { plotFileName, resolveUnderRoot } from "../document/jobs-root.ts";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { PlotAction, SectionLetter } from "../document/model.ts";
import { allSheets, drawingNumber, holdsDevices, isInSet, SET_WIDE_TITLE_FIELDS, TITLE_BLOCK_TEXT_FIELDS, type TitleBlockTextField } from "../document/sheet.ts";
import { systemDiagramSteps } from "../document/system-diagram-steps.ts";
import { arg, ArgsError, bool, flag, flags, need, num, floorFlag, parsePairArg, words, type Args } from "./args.ts";
import { printPaperLabel, readPrintPaper } from "../document/print-paper.ts";
import { packPdf } from "../document/pdf-pack.ts";
import { draftPdfName, issuedPdfName, renderDraftPdf, renderIssuePdf, setPaper } from "../document/print.ts";
import { checkIssuedSet, MIN_TEXT_PT } from "../document/set-check.ts";
import { blockList, jobSummary, sheetList } from "./describe.ts";
import { findBlockRef, findPlanSheetRef, findSheetRef } from "./refs.ts";
import { canDetach } from "../document/recipes/detach.ts";
import { AgentError, applySteps, EXCEL_KEPT, newJob, openJob, redoStep, undoStep, type OpenJob } from "./session.ts";
import { underlayMeasure } from "./plan-tone.ts";
import { unmeasuredPlanSteps } from "../document/underlay-settle.ts";
import { journalTimeline } from "./journal.ts";
import { issueFindings, issueWarnings } from "./issue-warnings.ts";
import { settleNotesForIssue } from "./notes-settle-cli.ts";
import { kvjobZip, withoutSentMarks } from "../document/kvjob.ts";
import { acceptActions, fieldSuggestions, fieldSummaryLine, fieldChangesIn, otherJobWords, readFieldPackage } from "../document/field-changes.ts";
import { fieldFileAge } from "../document/field-file-age.ts";
import { planWalkImport, readWalkFile, walkCategoryWords } from "../document/walk-import.ts";
import { walkPageTurns } from "../document/walk-page.ts";
import { withOwnPages } from "../document/walk-own-pages.ts";
import { builtinTypicalsLibrary } from "../document/typicals-builtin.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import { typicalCode } from "../document/typicals.ts";
import { withPlanRoomsCli } from "./plan-rooms-cli.ts";
import { read, write, type Command, type Ctx } from "./command-types.ts";
import { libraryCopySteps } from "./library.ts";
import { fireAlarmSetting, fireAlarmValue, tiesFireAlarm } from "../document/fire-alarm-tie.ts";
import { jobDoors, type PanelHost } from "../document/panel-layout/doors.ts";

/** Every door's lead Device on the job. */
const jobDoorDevices = (doc: PlotDocument) => jobDoors(doc as unknown as PanelHost).map((door) => door.lead);
import { typicalByCode } from "./commands-block.ts";
import { pageScaleNotes } from "./commands-plan.ts";
import type { PlotDocument } from "../document/model.ts";
import { closetPlanOf } from "../document/closets.ts";
import { backboneRuleWords } from "../document/backbone-rule.ts";

/** --floor, which the command cannot do without: left out, Sheets went to floor 1 with ok true. */
function floorNeeded(args: Args): number {
  need(args, "floor", "the building floor, like 2, P1 or Roof");
  return floorFlag(args)!;
}

const jobArg = (args: Args) => arg(args, 0, "the job: a job folder or Folder/File.plt");

/** Words for found Devices `--accept all` could not take, because no Block in this job matches them. */
function fieldSkipNote(skipped: readonly { words: string }[], accepted: number): string {
  if (accepted === 0) {
    return skipped.length === 1 ? `${skipped[0]!.words}.` : `${skipped.length} found Devices have no Block in this job, so add them by hand.`;
  }
  return skipped.length === 1
    ? "Skipped 1 found Device with no Block: add it by hand."
    : `Skipped ${skipped.length} found Devices with no Block: add them by hand.`;
}

function listJobs(ctx: Ctx) {
  const folders = readdirSync(ctx.root).filter((name) => !name.startsWith(".") && statSync(path.join(ctx.root, name)).isDirectory()).sort();
  return {
    jobsRoot: ctx.root,
    jobs: folders.map((folder) => ({
      folder,
      plots: listPlotsInJobFolder({ folder: path.join(ctx.root, folder) }).map((file) => ({ path: path.relative(ctx.root, file), ...inspectPlot(file) })),
    })),
  };
}

/**
 * A job from before Contrast, printed from here: its plans are measured first,
 * once, and saved as one step, as the desk does when it opens the job
 * (document/underlay-settle.ts). A job that has been through it has no steps.
 */
async function settlePlansCli(job: OpenJob): Promise<void> {
  const steps = await unmeasuredPlanSteps(job.document, underlayMeasure);
  if (steps.length) applySteps(job, steps, { label: "Plans measured" });
}

export const JOB_COMMANDS: Command[] = [
  { name: "jobs", usage: "plot jobs", summary: "List the job folders and their PLTs under the jobs root.", run: (ctx) => listJobs(ctx) },
  {
    name: "job new",
    usage: 'plot job new <job folder> --name "Project name" [--systems "Access Control and Video Surveillance"] [--job-number 24-118] [--company edc|none]',
    summary: "Make a new PLT in a job folder (the folder is made if missing), as the desk's New Project: --systems sets the Systems Description on every Sheet, --job-number prints only when given. The title block names no firm unless --company edc (or the Plot Nightly) asks for Eastern DataComm's.",
    run: (ctx, args) => {
      const said = words(args, "company", "edc or none");
      if (said !== undefined && said !== "edc" && said !== "none") throw new AgentError(`--company takes edc or none, not "${said}".`);
      const job = newJob(ctx.root, { folder: arg(args, 0, "the job folder name"), name: need(args, "name", "the project name"), systemsDescription: words(args, "systems", "the Systems Description"), jobNumber: words(args, "job-number", "like 24-118"), ...(said ? { company: said } : {}) });
      return { job: job.relative, revision: job.revision, ...jobSummary(job.document) };
    },
  },
  {
    name: "job show",
    usage: "plot job show <job>",
    summary: "What the job holds: Sheets, Devices, Typicals, Cable Types, Blocks.",
    run: (ctx, args) => {
      const job = openJob(ctx.root, jobArg(args));
      return { job: job.relative, revision: job.revision, ...jobSummary(job.document) };
    },
  },
  {
    name: "job rename",
    usage: 'plot job rename <job> --name "New project name"',
    summary: "Rename the project and its PLT together, as the desk does. Command-line undo starts again after it; rename back to undo it.",
    run: (ctx, args) => {
      const job = openJob(ctx.root, jobArg(args));
      const document = applyAction({ document: job.document, action: { type: "renameProject", name: need(args, "name", "the new project name") } });
      const to = resolveUnderRoot(ctx.root, path.join(path.dirname(job.relative), plotFileName(document.project.name)));
      const saved = renamePlot({ document, from: job.path, to, baseRevision: job.revision });
      // The steps before a rename name the old file: the command-line history starts again here.
      clearJournal(job.path);
      return { job: path.relative(ctx.root, to), was: job.relative, label: `Rename Project to ${document.project.name}`, revision: saved.revision, note: "Command-line undo starts again from here", ...(saved.patchingExcelKept ? { excel: EXCEL_KEPT } : {}) };
    },
  },
  {
    name: "job issue",
    usage: "plot job issue <job> [--out name.pdf | /full/path.pdf] [--from 1 --to 4] [--paper 11x17]",
    summary: "Print the set (or a page range) to one PDF in the job folder, named for the PLT, as Issue does (--out with a full path writes it there instead). A whole set issued after front revision records one also keeps a copy named by that revision, \"<PLT> Rev 1.pdf\", so past issues stay. Every page prints on the set's paper: 11x17, the layout size, or Arch D, the same page scaled up (a new Project prints on 11x17). --paper 11x17 or --paper arch-d changes the Project's pick (one undo step), then prints.",
    run: async (ctx, args) => {
      const job = openJob(ctx.root, jobArg(args));
      await settlePlansCli(job);
      const out = flag(args, "out");
      // A full path writes there, as page render --png does (Rutgers gap 14); a name goes in the job folder (bughunt 24, left 3).
      const full = out !== undefined && path.isAbsolute(out);
      if (out !== undefined && !full && path.win32.isAbsolute(out)) throw new ArgsError(`"${out}" is a Windows path; give a file name, like Set.pdf, or a full path on this computer.`);
      // Named for the PLT, as the desk names its download: two PLTs of one project in a job folder (a phase, an
      // alternate) each keep their own set. By the project's name the second issue wrote over the first (bughunt nov17).
      const name = out ?? path.basename(job.path).replace(/\.plt$/i, ".pdf");
      const pdfName = name.endsWith(".pdf") ? name : `${name}.pdf`;
      if (full) mkdirSync(path.dirname(pdfName), { recursive: true });
      const file = full ? path.resolve(pdfName) : resolveUnderRoot(ctx.root, path.join(path.dirname(job.relative), pdfName));
      const from = num(args, "from");
      const scope = from === undefined ? { kind: "all" as const } : { kind: "range" as const, from, to: num(args, "to") ?? from };
      const named = flag(args, "paper");
      if (named !== undefined) {
        const pick = readPrintPaper(named);
        if (pick === null) throw new ArgsError(`Plot prints on Arch D or 11x17, not "${named}". Use --paper 11x17 or --paper arch-d.`);
        applySteps(job, [{ type: "setPrintPaper", paper: pick === "half" ? "ansiB" : "archD" }]);
      }
      const paper = setPaper(job.document);
      // Notes he never moved go to the blank corner the desk picks (bughunt 22): the same page from both.
      const settled = await withPlanRoomsCli(await settleNotesForIssue(job.document));
      const issued = await issuePlot({ document: settled, path: file, scope });
      const pdf = inspectIssuePdf(readFileSync(issued));
      // Every gap the desk's Issue lists before the PDF goes out: warnings, never a stop.
      // Read off the set as it prints: notes settled into their blank corner no longer sit over Devices.
      const warnings = issueWarnings(settled);
      // The newest set keeps its one name, and a whole set under a recorded revision also keeps a copy by it, as the
      // desk names its download ("<PLT> Rev B.pdf"): the next revision's issue no longer writes over this one
      // (bughunt nov17). A name he gives with --out, or a page range, writes only that file.
      const revision = out === undefined && from === undefined ? (job.document.issues ?? []).at(-1)?.number.trim() : undefined;
      const kept = revision ? path.join(path.dirname(issued), issuedPdfName(path.basename(job.path), revision)) : undefined;
      if (kept) copyFileSync(issued, kept);
      // A plan too small to read on this paper: a hint beside the warnings, never one of them (KAL-612 fixes 136).
      const small = smallPlanHint(settled, jobArg(args));
      return { pdf: full ? issued : path.relative(ctx.root, issued), ...(kept ? { revisionPdf: path.relative(ctx.root, kept) } : {}), pages: pdf.pageCount, paper: printPaperLabel(paper), ...(warnings.length ? { warnings } : {}), ...(small ? { paperHint: small.hint } : {}) };
    },
  },
  {
    name: "job export-kvjob",
    usage: "plot job export-kvjob <job> [--out name.kvjob | /full/path.kvjob]",
    summary: "Write the job as a Kal Voe job file (.kvjob) a Survey Project opens: each page of the set as it issues, and each placed Device with a Category as an item with its shared id, Tag, Category, Block, Building, Wing, Floor and Location. Blocks with no Category go as annotations. Named for the PLT, in the job folder.",
    run: async (ctx, args) => {
      const job = openJob(ctx.root, jobArg(args));
      await settlePlansCli(job);
      const out = flag(args, "out");
      const full = out !== undefined && path.isAbsolute(out);
      const name = out ?? path.basename(job.path).replace(/\.plt$/i, ".kvjob");
      const fileName = name.endsWith(".kvjob") ? name : `${name}.kvjob`;
      if (full) mkdirSync(path.dirname(fileName), { recursive: true });
      const file = full ? path.resolve(fileName) : resolveUnderRoot(ctx.root, path.join(path.dirname(job.relative), fileName));
      const settled = await withPlanRoomsCli(await settleNotesForIssue(job.document));
      const { bytes, package: pkg } = await kvjobZip(settled, await renderIssuePdf(withoutSentMarks(settled), { kind: "all" }));
      writeFileSync(file, bytes);
      return { kvjob: full ? file : path.relative(ctx.root, file), pages: pkg.pages.length, items: pkg.items.length, annotations: pkg.annotations.length };
    },
  },
  {
    name: "job field-changes",
    usage: "plot job field-changes <job> <file.kvjob> [--pick <suiteId>=<Tag>]... [--accept all|1,3,4]",
    summary: "Read what the field changed in Survey from the job file Survey sends back: Devices moved, retagged or with a new Location or field notes, Devices the field found, and red lines. Each is a numbered suggestion and nothing changes. --accept takes the ones named (or all that can be accepted) in one undo step: a red line lands on the Field marks Layer. Devices match by their shared id plus the named sheet; when still ambiguous, the candidates are listed and --pick chooses which Device to update. A found Device with no matching Block is listed under skipped, so you add it by hand. A found Device takes the Block named exactly as its Category Type. Use a path inside the Plot jobs root or an absolute path the server can read.",
    run: async (ctx, args) => {
      const ref = arg(args, 1, "the job file Survey sent back (.kvjob)");
      const file = path.isAbsolute(ref) ? ref : resolveUnderRoot(ctx.root, ref);
      const bytes = new Uint8Array(readFileSync(file));
      const pkg = readFieldPackage(fieldChangesIn(bytes));
      const accept = flag(args, "accept");
      const picks: Record<string, string> = {};
      for (const pair of flags(args, "pick")) {
        const at = pair.lastIndexOf("=");
        if (at <= 0) throw new ArgsError(`--pick wants a shared id and a Block Tag, as "qa-suite-1=C-1-01", not "${pair}".`);
        picks[pair.slice(0, at).trim()] = pair.slice(at + 1).trim();
      }
      // Read against the job as it exports, with the room names its plans fill in, so a Location Plot sent is no change.
      const before = await withPlanRoomsCli(openJob(ctx.root, jobArg(args)).document);
      const named = await withOwnPages(before, pkg);
      const listed = fieldSuggestions(before, named, await walkPageTurns(bytes, allSheets(before), named.pages), picks);
      const age = fieldFileAge(before, pkg, listed.suggestions);
      const view = (list: typeof listed.suggestions) =>
        list.map((s) => ({
          n: s.n,
          kind: s.kind,
          words: s.words,
          ...(s.kind === "ambiguous" ? { suiteId: s.suiteId, pickKey: s.pickKey, candidates: s.candidates } : {}),
        }));
      const warning = listed.suggestions.length ? [otherJobWords(before, pkg), age.words].filter(Boolean).join(" ") : "";
      if (accept === undefined) return { from: pkg.sourceApp ?? "unknown", suggestions: view(listed.suggestions), ...(warning ? { warning } : {}), ...(listed.notes.length ? { notes: listed.notes } : {}), next: listed.suggestions.length ? "Accept with --accept all, or name them: --accept 1,3" : fieldSummaryLine(0, listed.notes) };
      const takeAll = accept.trim().toLowerCase() === "all";
      const picked = takeAll ? listed.suggestions.filter((s) => !age.older(s)) : [...new Set(accept.split(",").map((one) => one.trim()))].map((one) => {
        const n = Number(one);
        const hit = listed.suggestions.find((s) => s.n === n);
        if (!hit) throw new ArgsError(`There is no suggestion ${one}. This file has ${listed.suggestions.length}.`);
        return hit;
      });
      const canAccept = (s: (typeof picked)[number]) => s.kind !== "ambiguous" && (s.kind !== "new" || s.blockId !== null);
      const skipped = takeAll ? picked.filter((s) => s.kind === "new" && s.blockId === null) : [];
      const wanted = takeAll ? picked.filter(canAccept) : picked;
      if (wanted.length === 0) {
        const ambiguous = picked.filter((s) => s.kind === "ambiguous");
        if (ambiguous.length) return { changed: false, suggestions: view(ambiguous), ...(skipped.length ? { skipped: view(skipped) } : {}), note: "Use --pick with a pickKey and a Block Tag to resolve these items." };
        if (skipped.length) return { changed: false, skipped: view(skipped), note: fieldSkipNote(skipped, 0) };
        if (age.words) return { changed: false, note: `${age.words} To take one anyway, give its number.` };
        return { changed: false, note: fieldSummaryLine(0, listed.notes) };
      }
      const flagsMap = new Map(args.flags);
      if (!flagsMap.has("label")) flagsMap.set("label", [`Accept ${wanted.length} field ${wanted.length === 1 ? "change" : "changes"}`]);
      const result = write(ctx, { ...args, flags: flagsMap }, (doc) => [...age.actions, ...acceptActions(doc, wanted)]);
      return { ...result, accepted: view(wanted), ...(age.words ? { warning: age.words } : {}), ...(listed.notes.length ? { notes: listed.notes } : {}), ...(skipped.length ? { skipped: view(skipped), note: fieldSkipNote(skipped, wanted.length) } : {}) };
    },
  },
  {
    name: "job import-kvjob",
    usage: "plot job import-kvjob <job> <file.kvjob> [--block <Category>=<Block>]... [--typical <Category>=<Typical>]... [--dry-run]",
    summary: "Bring pages and Blocks from a Plot or Walkthru job file (.kvjob) into this job. Each walk page becomes a new plan Sheet in Section B with that page's PDF under it, and its Building, Wing and floor. Each Node with a Category becomes a Device at its spot, keeping its shared id, Tag (a blank or taken Tag gets Plot's next one, and the reply says so), Wing and Location. Its Category is found by library id, by name (case and a plural s aside), or by an everyday name for it (CCTV, Card reader, Access point, Network drop, Speaker); its Block by library id or exact Category Type name. Walkthru has no Category Types, so a Category with no Type starts on its plain Block (Camera C, Door D, Card reader CR, Data outlet, Speaker SPK). A Node whose Category is a closet's (MDF, IDF, IT closet, Network room) or whose name is one (IDF 2) becomes a closet with its tag on the same spot, listed under closets. Each Category with a Block to pick is listed under notInJob with the Blocks you may pick for it (blocks), the Block Plot used (block, with auto when Plot picked it) and how many are left out (count): --block \"Camera=Verkada CD43\" places that Category's Nodes as that Block, and --block \"Camera=\" leaves them out (repeat it, one a Category). A Category with no Block here is left out until you pick one. Each Category that comes in is listed once under typicals with the Typical its Devices take, the Block's own to start: --typical \"Card reader=A7\" gives every one of them that Typical, copied from the library when the job lacks it. A Node whose shared id is already on a Device is not added again (alreadyHere), and a page imported before keeps its Sheet, so a second import of the same file adds nothing. When the walk comes again with a Node moved, renamed, or with a new Location or note, that is listed under changes: taken when this job still says what the walk last sent, left alone when it was changed here since (plot job field-changes takes one of those). A Device or page deleted here stays out (deletedHere); one gone from the walk stays in the job (goneFromWalk). Walkthru marks stay in Walkthru. All in one undo step; --dry-run lists what would happen and writes nothing. Use a path inside the Plot jobs root or an absolute path the server can read. Format in docs/spec/kvjob-walk.md.",
    run: async (ctx, args) => {
      const ref = arg(args, 1, "the job file Plot or Walkthru wrote (.kvjob)");
      const file = path.isAbsolute(ref) ? ref : resolveUnderRoot(ctx.root, ref);
      let bytes: Uint8Array;
      try {
        bytes = new Uint8Array(readFileSync(file));
      } catch {
        throw new ArgsError(`There is no file ${ref}. Give the .kvjob Plot or Walkthru wrote.`);
      }
      const walk = readWalkFile(bytes);
      const document = openJob(ctx.root, jobArg(args)).document;
      const picks: Record<string, string> = {};
      for (const pair of flags(args, "block")) {
        const at = pair.lastIndexOf("=");
        if (at <= 0) throw new ArgsError(`--block wants a Category and a Block, as "Cameras=Verkada CD43", not "${pair}".`);
        const ref = pair.slice(at + 1).trim();
        picks[pair.slice(0, at).trim()] = ref ? findBlockRef(document, ref).id : "";
      }
      const typicals: Record<string, string> = {};
      const library = builtinTypicalsLibrary();
      for (const pair of flags(args, "typical")) {
        const at = pair.lastIndexOf("=");
        if (at <= 0) throw new ArgsError(`--typical wants a Category and a Typical, as "Card reader=A7", not "${pair}".`);
        const code = pair.slice(at + 1).trim().toUpperCase();
        const found = document.typicals.find((one) => typicalCode(one).toUpperCase() === code) ?? library.typicals.find((one) => typicalCode(one).toUpperCase() === code);
        if (code && !found) throw new ArgsError(`There is no Typical ${pair.slice(at + 1).trim()} in this job or the library.`);
        typicals[pair.slice(0, at).trim()] = found ? libraryIdOf(found) : "";
      }
      const plan = await planWalkImport(document, walk, picks, { typicals, scaleNotes: pageScaleNotes });
      const inWalk = new Set((walk.pkg.items ?? []).map(walkCategoryWords));
      const unknown = [...Object.keys(picks), ...Object.keys(typicals)].filter((category) => !inWalk.has(category));
      if (unknown.length) throw new ArgsError(`This walk has no Category ${unknown.map((one) => `"${one}"`).join(", ")}. Pick for one listed under notInJob.`);
      const wrong = plan.notInJob.find((one) => picks[one.category] && one.blockId !== picks[one.category]);
      if (wrong) throw new ArgsError(`Pick one of ${wrong.category}'s Blocks for it: ${wrong.choices.map((one) => one.name).join(", ")}.`);
      const row = (category: string) => plan.typicals?.find((one) => one.category === category);
      const unfit = Object.keys(typicals).find((category) => typicals[category] && typicals[category] !== row(category)?.ownId && row(category)?.typicalId !== typicals[category]);
      if (unfit) throw new ArgsError(row(unfit) ? `That Typical doesn't fit ${unfit}, which comes in as ${row(unfit)!.block}. Pick one of its kind, such as ${row(unfit)!.choices.slice(0, 3).map((one) => one.label.split(",")[0]).join(", ")}.` : `No ${unfit} comes in, so there is nothing to give a Typical.`);
      const byBlock = Object.fromEntries(plan.byBlock.map((one) => [one.block, one.count]));
      const summary = {
        from: walk.pkg.sourceApp,
        ...(walk.pkg.job?.name ? { walk: walk.pkg.job.name } : {}),
        pages: plan.pages.map((one) => ({ page: one.page, sheet: one.sheet, title: one.title, ...(one.isNew ? {} : { already: true }) })),
        ...(plan.addedSheets?.length ? { addedSheets: plan.addedSheets } : {}),
        ...(plan.closets ? { closets: plan.closets } : {}),
        devices: plan.devices.length,
        byBlock,
        notInJob: plan.notInJob.map(({ choices, blockId: _id, total: _total, ...one }) => ({ ...one, blocks: choices.map((choice) => choice.name) })),
        ...(plan.typicals ? { typicals: plan.typicals.map((one) => ({ category: one.category, devices: one.total, block: one.block, typical: one.typical ?? one.own ?? "" })) } : {}),
        alreadyHere: plan.alreadyHere,
        ...(plan.changes ? { changes: plan.changes.map(({ words, ticked, why }) => ({ words, taken: ticked, ...(why ? { why } : {}) })) } : {}),
        ...(plan.deletedHere ? { deletedHere: plan.deletedHere.map((one) => one.words) } : {}),
        ...(plan.gone ? { goneFromWalk: plan.gone } : {}),
        ...(plan.newMedia ? { newMedia: plan.newMedia } : {}), ...(plan.walkNote ? { walkNote: plan.walkNote } : {}),
        ...(plan.notes.length ? { notes: plan.notes } : {}),
      };
      if (plan.actions.length === 0) return { ...summary, changed: false, note: "Nothing to add: the job already has this walk." };
      const afterWalk = plan.after ?? applyActionsInOneSync(document, plan.actions);
      const displaySteps = await unmeasuredPlanSteps(afterWalk, underlayMeasure).catch(() => []);
      const result = write(
        ctx,
        args,
        [...plan.actions, ...displaySteps],
        `Import walk${walk.pkg.job?.name ? ` ${walk.pkg.job.name}` : ""}`,
        { holdPages: true },
      );
      return { ...result, ...summary };
    },
  },
  {
    name: "job check",
    usage: "plot job check <job> [--all]",
    summary: "Read the set as Issue would print it and check what a machine can: links to other Sheets, a bookmark for every page, no drawing text under 4.5 pt on 11x17, no template words, title block lines that agree on every Sheet, a north arrow and bar scale on every plan, a cone on every camera, a length and far end on every cable, every placed tag found on its plan and on one other page, and every warning job issue gives (issue.failing; a TBD or field verify the set prints on purpose, or a LENS, paging or clock note, is listed under issue.noted and passes). Writes nothing. --all lists every small text, not the first 20.",
    run: async (ctx, args) => {
      const job = openJob(ctx.root, jobArg(args));
      const settled = await withPlanRoomsCli(await settleNotesForIssue(job.document));
      const found = await checkIssuedSet(await renderIssuePdf(settled, { kind: "all" }), settled);
      const small = bool(args, "all") ? found.smallText : found.smallText.slice(0, 20);
      const retrofit = retrofitHint(settled);
      const tieIn = tieInHint(settled as never);
      const atDoor = atDoorHint(settled);
      const gate = gateHint(settled);
      const doorHardware = settled.devices.filter(isWork).flatMap((device) => doorHardwareHints(device, deviceTypical(settled, device)));
      // Readers nobody said the mount of buy a backplate a mullion reader does not take (Avon ES, set 5 job 04 round 2).
      const readerMount = readerMountHint(settled.devices.filter((device) => isWork(device) && readerMountUnknown(device, deviceTypical(settled, device))).map((device) => device.name), jobArg(args));
      const siteCable = siteCableHint(settled as never);
      // Plans that print under 1/16" = 1'-0" on the set's paper (set 8 jobs 01 and 02): a hint that names Arch D.
      const planScale = smallPlanHint(settled, jobArg(args));
      const tagCollisions = allSheets(settled).flatMap((sheet) =>
        sheet.elevation || !holdsDevices(sheet) || !isInSet(sheet) ? [] : printedTagOverlaps(settled, sheet, planTextNow(sheet)).map((tags) => ({ sheet: sheet.id, tags })));
      // Runs to another floor's closet that count no leg on that floor, since its plans do not line up (set 8 job 02).
      const closetLeg = closetFloorLegHint(settled as never, jobArg(args));
      // His notes put network cable on others while the BOM buys the data cable (blind test 6 job 03 gap 3): a hint.
      const networkCable = networkCableHint(settled as never, jobArg(args));
      // Patch panels bought in closets on the owner's network, where the owner may have them (blind test 6 job 04): a hint.
      const ownersPanels = ownersPatchPanelHint(settled as never, jobArg(args));
      // Patch panels Plot gave to the owner because the owner furnishes most Devices (blind test set 7 job 03): a hint.
      const panelsToOwner = panelsToOwnerHint(settled as never, jobArg(args));
      const multisensor = multisensorHint(settled as never);
      const pagingRooms = await pagingRoomsHint(settled);
      const hornCoverage = hornCoverageHint(settled);
      const exteriorHorns = exteriorHornHint(settled as never);
      const gatewayCloset = gatewayClosetHint(settled as never, jobArg(args));
      // New AD-400 cylindrical locks on doors that read like LE mortise on ENGAGE hubs: a hint, never a change (fixes 79).
      const lockFamily = lockFamilyHint(settled as never, jobArg(args));
      const enclosureUps = enclosureUpsHint(settled, jobArg(args), await enclosurePlanBuildings(settled));
      const wirelessPanel = wirelessPanelHint(settled as never);
      const campusController = campusControllerHint(settled as never);
      // One door Typical's lock by others and another's bought, with no job setting (blind test 6 job 03 round 5 bug 1): a hint.
      const lockSplit = lockSplitHint(settled, jobArg(args));
      // A door Typical's reader with no model beside doors that all buy one (blind test set 10 job 03 round 4 B2): a hint.
      const readerModel = readerModelHint(settled, jobArg(args));
      const checks = {
        links: { ok: found.links > 0, count: found.links },
        bookmarks: { ok: found.pagesWithoutBookmark.length === 0, ...(found.pagesWithoutBookmark.length ? { pagesWithout: found.pagesWithoutBookmark } : {}) },
        // Height is the glyph's height, so a word pressed narrower still reads its full size. Pressed words are listed for the eye, never a fault.
        textHeight: { ok: found.smallText.length === 0, minPt: MIN_TEXT_PT, ...(found.smallText.length ? { under: found.smallText.length, smallest: small } : {}), ...(found.pressedText.length ? { pressedUnder80Percent: found.pressedText.length, narrowest: found.pressedText.slice(0, 5) } : {}) },
        templateWords: { ok: found.templateWords.length === 0, ...(found.templateWords.length ? { found: found.templateWords } : {}) },
        titleBlock: { ok: found.titleLines.length === 0, ...(found.titleLines.length ? { differ: found.titleLines } : {}) },
        plans: { ok: found.plans.length === 0, ...(found.plans.length ? { missing: found.plans } : {}) },
        cones: {
          ok: found.camerasWithoutCone.length === 0,
          ...(found.camerasWithoutCone.length ? { camerasWithout: found.camerasWithoutCone } : {}),
          ...(found.conesNoLens?.length ? { noLensFigures: found.conesNoLens, fixNoLens: "Plot has no lens figures for these models, so their cones wait for an aim: plot device view <job> <camera> --heading <deg> (drawn on a 90° stand-in lens), or add the model to camera-lens.ts." } : {}),
        },
        cables: {
          ok: found.cables.noLength.length === 0 && found.cables.noEnd.length === 0 && !found.cables.sameTag?.length,
          rows: found.cables.rows,
          // The schedule prints more rows than the check reads: cable by others and each leg of a composite cable.
          ...(found.cables.notChecked ? { printedRows: found.cables.rows + found.cables.notChecked, notChecked: `${found.cables.notChecked} rows not checked: cable by others, or a leg of a composite cable` } : {}),
          ...(found.cables.noLength.length ? { noLength: found.cables.noLength.length, firstNoLength: found.cables.noLength.slice(0, 10), fixNoLength: "Draw a home run, or type --cableLength. A Device on a floor with no closet of its own measures once the riser is marked on its plan: plot closet spot <job> <closet> --sheet <its Page> --riser --at x,y (Lake Drive, hub job 73)." } : {}),
          ...(found.cables.noEnd.length ? { noEnd: found.cables.noEnd.length, firstNoEnd: found.cables.noEnd.slice(0, 10) } : {}),
          ...(found.cables.sameTag?.length ? { sameTag: found.cables.sameTag.slice(0, 10), fixSameTag: "Two Devices' cables print the same tag. Give one Typical its own cable label, like plot typical edit <job> <code> --cable-rule \"IR-yy-zz\"." } : {}),
          // Rows that say TBD because their closet is marked verify in field: owed, and said so on the set.
          ...(found.cables.tbd ? { lengthTbd: found.cables.tbd } : {}),
        },
        legend: { ok: found.notInLegend.length === 0, ...(found.notInLegend.length ? { leftOut: found.notInLegend } : {}) },
        // The Legend counts what the plans show, the Device Count what the job buys: every bought Device is on a plan, every new one on a plan is counted.
        counts: {
          ok: found.counts.countedNotOnPlan.length === 0 && found.counts.onPlanNotCounted.length === 0,
          onPlans: found.counts.onPlans,
          counted: found.counts.counted,
          ...(found.counts.countedNotOnPlan.length ? { countedNotOnPlan: found.counts.countedNotOnPlan.slice(0, 20) } : {}),
          ...(found.counts.onPlanNotCounted.length ? { onPlanNotCounted: found.counts.onPlanNotCounted.slice(0, 20) } : {}),
        },
        // Backbones on Plot's pick, each with the rule that picked it (backbone-rule.ts): a note, never a fault, so he can see and change it.
        backbones: { ok: true, ...pickedBackbones(settled) },
        // A retrofit where every access Device is New: a hint, never a fault, since the owner may want all new (KAL-693).
        ...(retrofit ? { existingOrNew: { ok: true, hint: retrofit.text } } : {}),
        // Verkada doors home to a closet panel on an IP reader retrofit or an old drop: EDC's AC12 at the door, a hint (Ringwood).
        ...(atDoor ? { controllerAtDoor: { ok: true, hint: atDoor } } : {}),
        // A gate bought all new while the other doors keep their hardware: a hint (Ringwood p.4, Hewitt's iron gate).
        ...(gate ? { gateHardware: { ok: true, hint: gate } } : {}),
        // A door whose hardware words and Typical disagree (a strike by others on an exit device, a kept lock bought new, a REX
        // the hardware makes needless): a hint each, never a fault (blind test set 5 job 04, Avon ES).
        ...(doorHardware.length ? { doorHardware: { ok: true, hints: doorHardware } } : {}),
        ...(readerMount ? { readerMount: { ok: true, hint: readerMount } } : {}),
        // Outdoor and extended-reach CAT 6 on one site, where one cable buys fewer boxes: a hint (Hillsdale calc, 3 boxes of one cable).
        ...(siteCable ? { siteCable: { ok: true, hint: siteCable } } : {}),
        ...(tagCollisions.length ? { tagCollisions: { ok: true, count: tagCollisions.length, overlaps: bool(args, "all") ? tagCollisions : tagCollisions.slice(0, 20), hint: "Move overlapping device tags apart before issue." } } : {}),
        ...(planScale ? { planScale: { ok: true, plans: planScale.sheets, hint: planScale.hint } } : {}),
        ...(closetLeg ? { closetFloorLeg: { ok: true, runs: closetLeg.runs, hint: closetLeg.hint } } : {}),
        ...(networkCable ? { networkCable: { ok: true, codes: networkCable.codes, runs: networkCable.runs, hint: networkCable.hint } } : {}),
        ...(ownersPanels ? { ownersPatchPanels: { ok: true, closets: ownersPanels.closets, patchPanels: ownersPanels.patchPanels, hint: ownersPanels.hint } } : {}),
        ...(panelsToOwner ? { panelsToOwner: { ok: true, closets: panelsToOwner.closets, patchPanels: panelsToOwner.patchPanels, hint: panelsToOwner.hint } } : {}),
        // An outdoor enclosure's UPS stands indoors: which building, nothing said (Red Bank, set 5 job 01 round 3). A hint.
        ...(enclosureUps.length ? { enclosureUps: { ok: true, hints: enclosureUps } } : {}),
        // Three or more single cameras on one pole, where one four-sensor camera may do: a hint (Carteret, EDC's CH63-E a pole).
        ...(multisensor ? { multisensor: { ok: true, hint: multisensor } } : {}),
        // A speaker-only add-on: a hint, never a fault, so a head end left out by mistake still shows (KAL-695).
        ...(tieIn ? { pagingTieIn: { ok: true, hint: tieIn } } : {}),
        // Stairs, toilets, small offices and closets with no speaker: EDC covers them (OWNCS p.7). A hint, never a fault.
        ...(pagingRooms ? { pagingRooms: { ok: true, hint: pagingRooms } } : {}),
        // Horns in one long line, or with a gap, on an open floor: a hint, never a fault (Simon & Schuster gap 5).
        ...(hornCoverage ? { hornCoverage: { ok: true, hint: hornCoverage } } : {}),
        // A school building paged inside with no horn outside, or horns on one side only: a hint (Hawthorne, 14 horns outside).
        ...(exteriorHorns ? { exteriorHorns: { ok: true, hint: exteriorHorns } } : {}),
        // Wireless lock gateways far from their panel, with a closet nearer them: a hint (one short bus a closet).
        ...(gatewayCloset ? { gatewayCloset: { ok: true, hint: gatewayCloset } } : {}),
        ...(lockFamily ? { lockFamily: { ok: true, hint: lockFamily } } : {}),
        // A new AC42 that runs only wireless lock hubs, where EDC puts an AC12: a hint (New Hanover, Hillsdale, Norwood).
        ...(wirelessPanel ? { wirelessPanel: { ok: true, hint: wirelessPanel } } : {}),
        // Two Nyquist controllers in two buildings of one site, where one pages the campus: a hint (Brigantine, one controller).
        ...(campusController ? { campusController: { ok: true, hint: campusController } } : {}),
        ...(lockSplit ? { locksByOthers: { ok: true, others: lockSplit.others, bought: lockSplit.bought, hint: lockSplit.hint } } : {}),
        ...(readerModel ? { readerModel: { ok: true, typicals: readerModel.typicals, hint: readerModel.hint } } : {}),
        // A search for a placed Device's tag lands on its plan page and on one other page at least (a schedule).
        tags: {
          ok: found.tags.notOnPlan.length === 0 && found.tags.onNoOtherPage.length === 0,
          devices: found.tags.devices,
          ...(found.tags.notOnPlan.length ? { notOnPlan: found.tags.notOnPlan.length, firstNotOnPlan: found.tags.notOnPlan.slice(0, 10) } : {}),
          ...(found.tags.onNoOtherPage.length ? { onNoOtherPage: found.tags.onNoOtherPage.length, firstOnNoOtherPage: found.tags.onNoOtherPage.slice(0, 10) } : {}),
        },
      };
      // Every finding job issue warns of, from the same list: a fault fails here; a gap the set prints as TBD or
      // field verify on purpose is listed and passes, as cables.lengthTbd does (blind tests 01, 03, 05).
      const findings = issueFindings(settled);
      const failing = findings.filter((item) => !item.owed).map((item) => item.text);
      const noted = findings.filter((item) => item.owed).map((item) => item.text);
      const all = { ...checks, issue: { ok: failing.length === 0, ...(failing.length ? { failing } : {}), ...(noted.length ? { noted } : {}) } };
      return { pages: found.pages, ok: Object.values(all).every((check) => check.ok), checks: all };
    },
  },
  { name: "undo", usage: "plot undo <job> [--dry-run]", summary: "Take back the last command-line step on this job. --dry-run shows what it would take back.", run: (ctx, args) => undoStep(openJob(ctx.root, jobArg(args)), { dryRun: bool(args, "dry-run") }) },
  { name: "redo", usage: "plot redo <job> [--dry-run]", summary: "Put back the step you just undid. --dry-run shows what it would put back.", run: (ctx, args) => redoStep(openJob(ctx.root, jobArg(args)), { dryRun: bool(args, "dry-run") }) },
  {
    name: "history",
    usage: "plot history <job>",
    summary: "The command-line steps you can undo (newest first) and redo.",
    run: (ctx, args) => journalTimeline(openJob(ctx.root, jobArg(args)).path),
  },
  { name: "sheet list", usage: "plot sheet list <job>", summary: "Every Sheet with its drawing number, floor and clear Viewport area (inches). Rename one with plot sheet title <job> <sheet> --field drawingTitle --value \"Site Plan\".", run: (ctx, args) => read(ctx, args, sheetList) },
  {
    name: "sheet add",
    usage: 'plot sheet add <job> --section B [--name "Second Floor"] [--floor 2] [--before B01]',
    summary: "Add a Sheet to a Section (B is floor plans). It goes last, or with --before ahead of that Sheet: the Section is then numbered again in order, so the new Sheet takes that number and the Sheets after it each move up one (a Sheet's id is its number: read the reply's sheets list before the next command, since B01 now names the new Sheet).",
    run: (ctx, args) => {
      const section = need(args, "section", "a Section letter, like B").toUpperCase() as SectionLetter;
      const create: PlotAction = { type: "createSheet", section, name: flag(args, "name"), buildingFloor: floorFlag(args) };
      const before = flag(args, "before");
      if (before === undefined) return write(ctx, args, [create]);
      const result = write(ctx, args, (doc) => {
        const target = findSheetRef(doc, before);
        const had = new Set(allSheets(doc).map((sheet) => sheet.id));
        const made = applyAction({ document: doc, action: create });
        const list = made.sections.find((item) => item.letter === section)?.sheets ?? [];
        const fresh = list.find((sheet) => !had.has(sheet.id));
        const index = list.findIndex((sheet) => sheet.id === target.id);
        if (!fresh || index < 0) throw new ArgsError(`${before} is not in Section ${section}.`);
        return [create, { type: "moveSheet", sheetId: fresh.id, section, index }, { type: "renumberSheets", section }];
      }, "Add Sheet");
      if (flag(args, "dry-run")) return result;
      return { ...result, sheets: read(ctx, args, (doc) => (doc.sections.find((item) => item.letter === section)?.sheets ?? []).map((sheet) => ({ sheet: drawingNumber(sheet.id), title: sheet.name }))) };
    },
  },
  {
    name: "sheet diagram",
    usage: 'plot sheet diagram <job> [--section C] [--name "System Diagram"] [--system lens|paging|clock]',
    summary: "Add a system diagram Sheet: a network bar with one box per product in the job, as plain Shapes you arrange by hand. With --system, a LENS, paging or clock riser drawn from that system's Devices instead. Plot does not update it later.",
    run: (ctx, args) => {
      const system = flag(args, "system")?.toLowerCase();
      if (system && system !== "lens" && system !== "paging" && system !== "clock") throw new Error("Use --system lens, paging or clock.");
      return write(ctx, args, (doc) => systemDiagramSteps(doc, { section: flag(args, "section")?.toUpperCase() as SectionLetter | undefined, name: flag(args, "name"), ...(system ? { system: system as "lens" | "paging" | "clock" } : {}) }).actions, system ? `Add ${system} riser` : "Add system diagram");
    },
  },
  {
    name: "sheet duplicate",
    usage: "plot sheet duplicate <job> <sheet> --floor 3 [--no-devices] [--title T] [--keep-patch] [--keep-location]",
    summary: "Copy a Sheet to another building floor; its Devices come too unless --no-devices. --keep-patch carries each Device's switch, port, IP and the rest; --keep-location its typed Location (a second bus or a twin building laid out the same). A page Plot draws (a riser, wall layout, schedule page) copies as a plain Sheet of Shapes right after it, and the page itself stays live.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        if (sheet.generated && canDetach(sheet)) return [{ type: "duplicatePage", sheetId: sheet.id }];
        return [{ type: "duplicateSheet", sheetId: sheet.id, buildingFloor: floorFlag(args) ?? 1, bringDevices: !bool(args, "no-devices"), title: flag(args, "title"), ...(bool(args, "keep-patch") ? { copyPatch: true } : {}), ...(bool(args, "keep-location") ? { copyLocation: true } : {}) }];
      }),
  },
  {
    name: "sheet number-by-floor",
    usage: "plot sheet number-by-floor <job> [--section B]",
    summary: "Put a Section's plan Sheets in floor order (P2, P1, 1, 2 ... Roof) and number them that way, as one step.",
    run: (ctx, args) => write(ctx, args, [{ type: "renumberSheets", section: (flag(args, "section") ?? "B").toUpperCase(), byFloor: true }], "Number plan Sheets by floor"),
  },
  {
    name: "sheet delete",
    usage: "plot sheet delete <job> <sheet> [--devices unplace|delete]",
    summary: "Delete a Sheet. Its Devices go back to the Schedule (unplace) unless you say delete.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const devices = flag(args, "devices")?.trim().toLowerCase() ?? "unplace";
        if (devices !== "unplace" && devices !== "delete") throw new ArgsError(`--devices takes unplace or delete, not "${flag(args, "devices")}".`);
        return [{ type: "deleteSheet", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet")).id, devices }];
      }),
  },
  {
    name: "sheet title",
    usage: `plot sheet title <job> <sheet> --field ${TITLE_BLOCK_TEXT_FIELDS.join("|")} --value "First Floor Plan"`,
    summary: `Set a title block field; --field drawingTitle renames the Sheet (a site-only job's "First Floor Plan" becomes "Site Plan"). drawingTitle and projectName are this Sheet's own; ${SET_WIDE_TITLE_FIELDS.join(", ")} read the same on every Sheet, so one edit changes every Sheet that read the same, and a blank value clears them (unless a Sheet has its own site, see sheet own-site). On a campus job the site and address belong to a building: an edit on a Sheet of one building (sheet building) changes that building's Sheets, and an edit on a Sheet of no building, such as A01, changes them all.`,
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const field = need(args, "field", "the title block field");
        if (!(TITLE_BLOCK_TEXT_FIELDS as readonly string[]).includes(field)) throw new ArgsError(`The title block has no field "${field}". Use one of: ${TITLE_BLOCK_TEXT_FIELDS.join(", ")}.`);
        const value = flag(args, "value");
        if (value === undefined) throw new ArgsError('Give --value (the words; "" clears the field)');
        return [{ type: "editTitleBlockField", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet")).id, edit: { field: field as TitleBlockTextField, value } }];
      }),
  },
  {
    name: "sheet own-site",
    usage: "plot sheet own-site <job> <sheet> [--off]",
    summary: "Give a Sheet its own site and address (one set, several schools). A Sheet of a building (sheet building) carries every Sheet of that building with it. --off takes the set's again.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet"));
        const word = args.positional[2]?.trim().toLowerCase();
        if (word !== undefined && word !== "on" && word !== "off") throw new ArgsError(`Say on or off, not "${args.positional[2]}".`);
        const own = !bool(args, "off") && word !== "off";
        // A building is one site: own-site on B04 left B05, the same building's second floor, on the set's site (set 9 job 04 bug 6).
        const building = (sheet.building ?? "").trim().toLowerCase();
        const same = building ? doc.sections.flatMap((section) => section.sheets).filter((one) => one.id !== sheet.id && (one.building ?? "").trim().toLowerCase() === building && Boolean(one.ownSite) !== own) : [];
        return [sheet, ...same].map((one) => ({ type: "setSheetOwnSite" as const, sheetId: one.id, own }));
      }),
  },
  {
    name: "sheet set",
    usage: "plot sheet set <job> <sheet> --in-set on|off",
    summary: "Put a Sheet in the issued set or take it out. Off keeps it in the job as a draft: it has no Drawing List row, no Sheet N of M place, and Issue leaves it out of the PDF. To rename a Sheet, use plot sheet title --field drawingTitle.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const value = need(args, "in-set", "on or off").trim().toLowerCase();
        if (!["on", "off", "true", "false", "yes", "no"].includes(value)) throw new ArgsError(`--in-set takes on or off, not "${value}".`);
        return [{ type: "setSheetInSet", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet")).id, inSet: ["on", "true", "yes"].includes(value) }];
      }),
  },
  {
    name: "sheet print",
    usage: "plot sheet print <job> <sheet> --draft [--out name.pdf]",
    summary: 'Print one Sheet on its own to a PDF in the job folder, marked "DRAFT — NOT FOR CONSTRUCTION" in its title block. It works on a draft (a Sheet out of the set) and records nothing: the set, its count and the Drawing List stay as they are.',
    run: async (ctx, args) => {
      if (!bool(args, "draft")) throw new ArgsError("Add --draft. A Sheet printed on its own is marked as a draft. To print the set, use plot job issue.");
      const job = openJob(ctx.root, jobArg(args));
      await settlePlansCli(job);
      const sheet = findSheetRef(job.document, arg(args, 1, "the Sheet"));
      const asked = flag(args, "out");
      // As job issue: a full path landed inside the job folder under that whole path, or failed with ENOENT.
      if (asked !== undefined && (path.posix.isAbsolute(asked) || path.win32.isAbsolute(asked))) throw new ArgsError("Give --out a file name, like B01.pdf, not a full path. The PDF goes in the job folder.");
      const name = asked ?? draftPdfName(path.basename(job.path), sheet.id);
      const file = resolveUnderRoot(ctx.root, path.join(path.dirname(job.relative), name.toLowerCase().endsWith(".pdf") ? name : `${name}.pdf`));
      // The page as Issue prints it: notes he never moved in their blank corner, blank Locations named from the plan.
      // A draft used to print the notes at the spot the file holds, over a plan placed again since.
      const bytes = await packPdf(await renderDraftPdf(await withPlanRoomsCli(await settleNotesForIssue(job.document)), sheet.id));
      writeFileSync(file, bytes);
      const number = drawingNumber(sheet.id);
      return { pdf: path.relative(ctx.root, file), sheet: number, pages: inspectIssuePdf(bytes).pageCount, paper: printPaperLabel(setPaper(job.document)), inSet: isInSet(sheet), note: isInSet(sheet) ? `${number} is in the set. This print is marked as a draft all the same.` : `${number} stays a draft. Nothing in the set changed.` };
    },
  },
  {
    name: "job fire-alarm",
    usage: "plot job fire-alarm <job> [yes|no|auto]",
    summary: "Whether the access control ties into the fire alarm (the relay by others on each controller's FAI or lock power supply, the System Diagram's Fire Alarm Panel and the wall layout's tie-in). auto (Plot's way) ties in unless every door is a takeover, which keeps the fire alarm release it has. With no pick it says the job's. One undo step.",
    run: (ctx, args) => {
      const named = args.positional[1];
      if (named === undefined) return read(ctx, args, (doc) => ({ fireAlarm: fireAlarmSetting(doc) || "auto", tiesIn: tiesFireAlarm(doc, jobDoorDevices(doc)) }));
      const tie = fireAlarmValue(named);
      if (tie === null) throw new ArgsError(`The fire alarm tie-in is yes, no or auto, not "${named}".`);
      return write(ctx, args, [{ type: "setFireAlarmTieIn", tie }]);
    },
  },
  JOB_LOCKS_COMMAND,
  JOB_OPERATORS_COMMAND,
  JOB_ALARM_COMMAND,
  JOB_FURNISH_COMMAND,
  JOB_RECORDER_COMMAND,
  {
    name: "job purge",
    usage: "plot job purge <job> [--dry-run] [--all]",
    summary: "AutoCAD's PURGE, as the desk's Clean up unused items: takes out Blocks no Device is, Categories left with no Block, Typicals no Device, Block or note names, empty Layers you made and Layer sets that name only deleted Layers, in one undo step. Built-in Layers, Blocks and Categories, pinned Typicals and anything the job still names stay. A Typical you made or changed and a library link are listed under `kept` and stay unless you add --all. --dry-run lists them and saves nothing.",
    run: (ctx, args) => {
      const groups = read(ctx, args, purgeList);
      const unused = Object.fromEntries(groups.map((group) => [group.kind, group.items.map(({ id, name, risky }) => ({ id, name, ...(risky ? { kept: risky } : {}) }))]));
      const picks = bool(args, "all") ? groups.flatMap((group) => group.items.map(({ kind, id }) => ({ kind, id }))) : defaultPurgePicks(groups);
      if (picks.length === 0) return { purged: 0, unused, note: groups.length ? "Plot keeps what is listed unless you add --all." : "Nothing to clean up." };
      return { ...write(ctx, args, [{ type: "purgeUnused", items: picks }], "Purge unused"), purged: picks.length, unused };
    },
  },
  {
    name: "job symbols",
    usage: "plot job symbols <job> [--set line|color] [--ink black|color]",
    summary: "The plan symbols the whole job draws, as Project > Symbol set: line is the black Line set (small black symbols, as Schneider's plans; a new job starts in it), color is EDC's colored Visio symbols (for aerials and survey maps). --ink black prints the colored set in black. With no flag, says what the job uses. One undo step.",
    run: (ctx, args) => {
      const set = flag(args, "set");
      const ink = flag(args, "ink");
      if (set !== undefined && set !== "line" && set !== "color") throw new ArgsError("--set takes line or color");
      if (ink !== undefined && ink !== "black" && ink !== "color") throw new ArgsError("--ink takes black or color");
      if (set === undefined && ink === undefined) return read(ctx, args, (doc) => ({ set: doc.lineSymbols ? "line" : "color", ink: doc.blackSymbols ? "black" : "color" }));
      return write(ctx, args, [{ type: "setSymbolStyle", ...(set ? { lineSymbols: set === "line" } : {}), ...(ink ? { blackSymbols: ink === "black" } : {}) }]);
    },
  },
  {
    name: "sheet north",
    usage: "plot sheet north <job> <sheet> [--deg 30] [--off | --on | --unknown | --on-plan] [--corner lower-left] [--shift -3,0]",
    summary: "Turn a floor plan's north arrow (it stands in the title block on the right) to point where north is on the plan (degrees clockwise from straight up), or hide it (--off) or show it (--on). --corner moves the key plan and the bar scale together to lower-left, upper-left or upper-right when a Device or camera cone sits in the lower right corner (lower-right puts them back); --shift moves them on from their corner by inches on the Sheet (minus is left and up; 0,0 clears it), for a clear spot along an edge. --unknown: the job's sources give no north (a diagram over a picture of the plan), so the arrow stays off and job check does not ask for one; --deg or --on ends that. --on-plan: the plan already shows its own north arrow, so Plot's stays off and the set prints one; job check does not ask for Plot's; --deg or --on ends that.",
    run: (ctx, args) => {
      const result = write(ctx, args, (doc) => [{ type: "setNorthArrow", sheetId: findPlanSheetRef(doc, arg(args, 1, "the Sheet"), "North arrows go").id, ...(num(args, "deg") !== undefined ? { deg: num(args, "deg")! } : {}), ...(bool(args, "on-plan") ? { onPlan: true } : bool(args, "unknown") ? { unknown: true } : bool(args, "off") ? { hidden: true } : bool(args, "on") ? { hidden: false } : {}), ...(flag(args, "corner") !== undefined ? { corner: flag(args, "corner") as "lower-right" } : {}), ...(flag(args, "shift") !== undefined ? { shift: (({ x, y }) => ({ xIn: x, yIn: y }))(parsePairArg(args, "shift", "--shift takes inches across and down, like -3,0.")) } : {}) }]);
      // A plan over a picture or a PDF page may carry its own north arrow: then the set would print two (blind test 5
      // job 02 round 7: B01 and B02 printed the plan's arrow and Plot's). EDC prints the plan's own and no second.
      const sheet = read(ctx, args, (doc) => findSheetRef(doc, arg(args, 1, "the Sheet")));
      const shows = sheet.viewport.underlay && !sheet.north?.hidden && num(args, "deg") !== undefined;
      return shows ? { ...result, hint: `If the plan already shows its own north arrow, run plot sheet north "${arg(args, 0, "the job")}" ${drawingNumber(sheet.id)} --on-plan, so the set prints one arrow, not two.` } : result;
    },
  },
  {
    name: "sheet floor",
    usage: "plot sheet floor <job> <sheet> --floor 2",
    summary: "Set the building floor a Sheet shows; its Devices take the new floor in their names.",
    run: (ctx, args) => write(ctx, args, (doc) => [{ type: "setSheetBuildingFloor", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet")).id, buildingFloor: floorNeeded(args) }]),
  },
  { name: "block list", usage: "plot block list <job>", summary: "The Blocks you can drop as Devices, with their Category and default Typical.", run: (ctx, args) => read(ctx, args, blockList) },
  {
    name: "block typical",
    usage: "plot block typical <job> <block> --typical A1|none",
    summary: "Set the Typical every new Device of this Block takes.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const want = need(args, "typical", "a Typical code, or none");
        const blockId = findBlockRef(doc, arg(args, 1, "the Block")).id;
        if (/^none$/i.test(want)) return [{ type: "setBlockDefaultTypical", blockId, typicalId: null }];
        return [...libraryCopySteps(ctx.root, doc, want), (next: PlotDocument) => [{ type: "setBlockDefaultTypical", blockId, typicalId: typicalByCode(next, want).id }]];
      }),
  },
];

/** The backbones still on Plot's pick and why (Alpine gap 2, Manchester phase 3 gap 16, Hazlet gap 3: the job decides). */
function pickedBackbones(document: PlotDocument): { picked?: string[]; change?: string } {
  const picked = closetPlanOf(document).backbones.flatMap((line) => backboneRuleWords(document, line) ?? []);
  return picked.length ? { picked, change: 'plot closet edit <job> "<closet>" --backbone existing|none|new' } : {};
}
