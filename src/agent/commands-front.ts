import { AgentError } from "./session.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { abbreviationsFor, cablesInSet, coverFacts, drawingList, legendRows, legendSymbolRows, legendSymbols, typicalIndex } from "../document/front-data.ts";
import { nextIssueNumber } from "../document/front-actions.ts";
import { frontOf, ISSUE_STATUSES, isIssueStatus, rfisOf, type FrontEdit } from "../document/front-matter.ts";
import { isFrontSheet } from "../document/front-sheets.ts";
import { revisionsByHand, sheetRevisions } from "../document/revisions.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { ArgsError, arg, flag, flags, need, type Args } from "./args.ts";
import { findBlockRef, findSheetRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { ATTACHMENT_COMMANDS, attachmentView } from "./commands-attachment.ts";

/**
 * The front of the set: A01 Cover, A02 Legend, A03 Drawing List, and the
 * issue record (revisions). The cover reads project, site, address and
 * Systems from the title blocks (`plot sheet title`); the rest is here.
 */

export function frontView(document: PlotDocument) {
  const front = frontOf(document);
  const list = drawingList(document);
  return {
    sheets: allSheets(document).filter(isFrontSheet).map((sheet) => ({ sheet: drawingNumber(sheet.id), kind: sheet.kind, title: sheet.titleBlock.drawingTitle || sheet.name })),
    cover: coverFacts(document),
    fields: { jobNumber: front.jobNumber, submittalNumber: front.submittalNumber, basisLine: front.basisLine, status: front.status, customStatus: front.customStatus, combine: front.combineLegendAndList },
    legend: legendRows(document).map((row) => ({ block: row.plotName, code: row.code, placed: row.placed, hidden: row.hidden, ...(row.reworded ? { words: row.name } : {}), ...(row.order !== undefined ? { moved: true } : {}) })),
    legendPrints: legendSymbolRows(document as never).rows.map((row) => row.name),
    abbreviations: abbreviationsFor(document),
    ownAbbreviations: front.abbreviations,
    hiddenAbbreviations: front.abbreviationsHidden,
    pendingRfis: rfisOf(front).map((rfi, index) => ({ row: index + 1, ...rfi })),
    // Every row the Pending RFI Log prints: his rows above, then Plot's own (zones, closets, intercoms, spots).
    rfiLog: (list.rfis ?? []).map((rfi) => rfi.description),
    cableTypes: cablesInSet(document).map((type) => type.code),
    typicals: typicalIndex(document),
    drawingList: { issues: list.issues.map((issue) => issue.number), rows: list.rows.map((row) => (row.attached ? { attached: true, title: row.title } : { sheet: row.number, title: row.title, issued: list.issues.filter((_, index) => row.marks[index]).map((issue) => issue.number) })) },
    // Outside documents on the Drawing List as Attached rows: off the Sheet count, their PDFs at the end of the Issue.
    attachments: attachmentView(document),
    issues: (document.issues ?? []).map((issue) => ({ revision: issue.number, date: issue.date, description: issue.description, basis: issue.basis, by: issue.by, sheets: issue.sheetIds.map(drawingNumber) })),
    nextRevision: nextIssueNumber(document),
    // Title blocks read the issues (slice 14); these are the rows set by hand on one Sheet.
    ownRows: allSheets(document).filter((sheet) => !revisionsByHand(sheet)).flatMap((sheet) => sheetRevisions(sheet, document.issues).filter((item) => item.source !== "issue").map((item) => ({ sheet: drawingNumber(sheet.id), revision: item.row.number, date: item.row.date, description: item.row.description, by: item.row.by }))),
    sheetsByHand: allSheets(document).filter((sheet) => revisionsByHand(sheet)).map((sheet) => drawingNumber(sheet.id)),
  };
}

const REVISION_FIELDS = ["number", "date", "description", "by", "basis"] as const;

/** A date typed in numbers must be on the calendar: 13/45/26 printed in every title block. Words ("TBD", "Oct 2026") pass. */
function realDate(typed: string | undefined): void {
  const match = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\s*$/.exec(typed ?? "");
  if (!match) return;
  const [month, day, year] = [Number(match[1]), Number(match[2]), Number(match[3]) + (match[3]!.length === 2 ? 2000 : 0)];
  const date = new Date(year, month - 1, day);
  if (date.getMonth() !== month - 1 || date.getDate() !== day) throw new ArgsError(`--date ${typed!.trim()} is not a day on the calendar. Type month/day/year, like 10/02/26.`);
}

/** `front revision --edit N ...`: one recorded revision changed in one place, read by every title block. */
function revisionEdits(doc: PlotDocument, args: Args): PlotAction[] {
  const number = flag(args, "edit");
  const resets = flags(args, "use-set").map((ref) => findSheetRef(doc, ref).id);
  if (number === undefined || number === "true") return resets.map((sheetId): PlotAction => ({ type: "useSetRevisions", sheetId }));
  if (!(doc.issues ?? []).some((issue) => issue.number === number)) throw new AgentError(`There is no revision ${number} in the Drawing List. It has: ${(doc.issues ?? []).map((issue) => issue.number).join(", ") || "none yet"}.`);
  realDate(flag(args, "date"));
  const patch = Object.fromEntries(REVISION_FIELDS.flatMap((field) => (flag(args, field) === undefined ? [] : [[field, flag(args, field) === "true" ? "" : flag(args, field)!]])));
  const actions: PlotAction[] = [
    ...flags(args, "put-in").map((ref): PlotAction => ({ type: "setIssueSheet", number, sheetId: findSheetRef(doc, ref).id, on: true })),
    ...flags(args, "leave-out").map((ref): PlotAction => ({ type: "setIssueSheet", number, sheetId: findSheetRef(doc, ref).id, on: false })),
    ...resets.map((sheetId): PlotAction => ({ type: "useSetRevisions", sheetId, number })),
  ];
  const only = flag(args, "sheet");
  if (only !== undefined && Object.keys(patch).length > 0) {
    const sheet = findSheetRef(doc, only);
    if (patch.basis !== undefined) throw new ArgsError("--basis belongs to the whole revision. Leave out --sheet to change it.");
    const slot = sheetRevisions(sheet, doc.issues).findIndex((item) => item.row.number.trim() === number);
    if (slot < 0) throw new AgentError(`${drawingNumber(sheet.id)}'s title block doesn't show revision ${number}. Put it in first: --put-in ${drawingNumber(sheet.id)}.`);
    for (const [column, value] of Object.entries(patch)) actions.push({ type: "editSheetRevision", sheetId: sheet.id, slot, column: column as "number", value, thisSheetOnly: true });
  } else if (Object.keys(patch).length > 0) {
    actions.push({ type: "editIssue", number, patch });
  }
  if (actions.length === 0) throw new ArgsError("Say what to change: --description, --date, --by, --number, --basis, --leave-out, --put-in or --use-set");
  return actions;
}

const TEXT_FIELDS = ["jobNumber", "submittalNumber", "basisLine", "customStatus", "addresses"] as const;

function frontEdits(args: Args): FrontEdit[] {
  const edits: FrontEdit[] = TEXT_FIELDS.flatMap((field) => (flag(args, field) === undefined ? [] : [{ field, value: flag(args, field)! }]));
  const status = flag(args, "status");
  if (status !== undefined) {
    const hit = ISSUE_STATUSES.find((word) => word.toLowerCase() === status.toLowerCase());
    if (!hit || !isIssueStatus(hit)) throw new ArgsError(`--status is one of ${ISSUE_STATUSES.join(", ")}, not "${status}"`);
    edits.push({ field: "status", value: hit });
  }
  return edits;
}

export const FRONT_COMMANDS: Command[] = [
  { name: "front show", usage: "plot front show <job>", summary: "The front of the set: cover facts, Legend rows, abbreviations, cable codes, Typical index, Drawing List and every recorded issue.", run: (ctx, args) => read(ctx, args, frontView) },
  { name: "front add", usage: "plot front add <job>", summary: "Add the front Sheets (A01 Cover, A02 Legend, A03 Drawing List) to a job that has none.", run: (ctx, args) =>
      write(ctx, args, (doc) => {
        // It made no change on a job that has them, yet saved an undo step (CLI-E2E).
        const front = allSheets(doc).filter((sheet) => sheet.kind === "cover" || sheet.kind === "legend" || sheet.kind === "drawingList");
        if (front.length) throw new AgentError(`This job has its front Sheets already: ${front.map((sheet) => drawingNumber(sheet.id)).join(", ")}.`);
        return [{ type: "createFrontSheets" }];
      }) },
  {
    name: "front set",
    usage: `plot front set <job> [--jobNumber 24-118] [--submittalNumber SE-011] [--basisLine "Up to Bulletin 8"] [--status "${ISSUE_STATUSES.join('"|"')}"] [--customStatus "For Bid"] [--addresses "231 Woodside Ave.; 381 Woodside Ave."]`,
    summary: "Change the cover's own facts. The status sets the For Record stamp on every Sheet; Budgetary marks a pre-survey estimate set that is not for construction. --addresses: more site addresses the cover prints under the title block's, split at \";\" (a blank value takes them off); an own-site Sheet's address prints there by itself.",
    run: (ctx, args) =>
      write(ctx, args, () => {
        const edits = frontEdits(args);
        if (!edits.length) throw new ArgsError("Say what to change: --jobNumber, --submittalNumber, --basisLine, --status, --customStatus or --addresses");
        return edits.map((edit): PlotAction => ({ type: "editFront", edit }));
      }),
  },
  {
    name: "front combine",
    usage: "plot front combine <job> on|off",
    summary: "Put the Drawing List on the Legend Sheet (on), or give each its own Sheet (off).",
    run: (ctx, args) => {
      const word = arg(args, 1, "on or off").toLowerCase();
      if (word !== "on" && word !== "off") throw new ArgsError(`Say on or off, not "${word}"`);
      return write(ctx, args, [{ type: "setFrontCombine", combine: word === "on" }]);
    },
  },
  {
    name: "front legend",
    usage: 'plot front legend <job> <block> [show|hide] [--words "Fixed dome camera" | --words ""] [--order 1]',
    summary: "Show a Block's symbol row on the Legend (even before one is placed), or hide it. --words prints your words on its row (blank puts Plot's back); --order moves a shown row to that place, 1 at the top. Each is a hand change: plot override list shows it, plot override clear resets it.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const block = findBlockRef(doc, arg(args, 1, "the Block"));
        const word = args.positional[2]?.toLowerCase();
        const words = flag(args, "words");
        const order = flag(args, "order");
        const steps: PlotAction[] = [];
        if (word !== undefined) {
          if (word !== "show" && word !== "hide") throw new ArgsError(`Say show or hide, not "${word}"`);
          steps.push({ type: "editFront", edit: { field: "legendRow", blockId: block.id, shown: word === "show", by: "cli" } });
        }
        if (words !== undefined) steps.push({ type: "editFront", edit: { field: "legendWords", blockId: block.id, words: words === "true" ? "" : words, by: "cli" } });
        if (order !== undefined) {
          const place = Number(order);
          if (!Number.isInteger(place) || place < 1) throw new ArgsError(`--order is a place on the Legend, 1 or more, not "${order}"`);
          steps.push({ type: "editFront", edit: { field: "legendOrder", blockId: block.id, to: place - 1, by: "cli" } });
        }
        if (steps.length === 0) throw new ArgsError('Say show or hide, or give --words "words" or --order 2');
        return steps;
      }),
  },
  {
    name: "front abbreviation",
    usage: 'plot front abbreviation <job> <CODE> (--meaning "Request to Exit" | --meaning "" to remove | show | hide)',
    summary: "Add or change this job's own abbreviation, remove it with a blank meaning, or show or hide a master code.",
    run: (ctx, args) =>
      write(ctx, args, () => {
        const code = arg(args, 1, "the code, like REX");
        const word = args.positional[2]?.toLowerCase();
        if (word === "show" || word === "hide") return [{ type: "editFront", edit: { field: "abbreviationShown", code, shown: word === "show" } }];
        const meaning = flag(args, "meaning");
        if (meaning === undefined) throw new ArgsError('Give --meaning "words", or say show or hide');
        return [{ type: "editFront", edit: { field: "abbreviation", code, meaning: meaning === "true" ? "" : meaning } }];
      }),
  },
  {
    name: "front rfi",
    usage: 'plot front rfi <job> [--gc 112] [--se 7] [--description "Ceiling height at the Gym doors"] [--edit 1] [--delete 1]',
    summary: "A row on the Drawing List's Pending RFI Log: the GC's RFI number, yours, and what it asks. With no --edit it adds a row; --edit 1 changes row 1 (a flag you leave out keeps its words); --delete 1 takes row 1 off.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const list = rfisOf(frontOf(doc));
        const rowOf = (name: string): number => {
          const n = Number(flag(args, name));
          if (!Number.isInteger(n) || n < 1 || n > list.length) throw new ArgsError(`--${name} takes a row from 1 to ${list.length} (the log has ${list.length} row${list.length === 1 ? "" : "s"})`);
          return n - 1;
        };
        if (flag(args, "delete") !== undefined) return [{ type: "editFront", edit: { field: "rfi", index: rowOf("delete"), rfi: null } }];
        const index = flag(args, "edit") !== undefined ? rowOf("edit") : list.length;
        const was = list[index] ?? { gc: "", se: "", description: "" };
        const rfi = { gc: flag(args, "gc") ?? was.gc, se: flag(args, "se") ?? was.se, description: flag(args, "description") ?? was.description };
        if (!rfi.gc.trim() && !rfi.se.trim() && !rfi.description.trim()) throw new ArgsError('Give --gc, --se or --description, or --delete a row');
        return [{ type: "editFront", edit: { field: "rfi", index, rfi } }];
      }),
  },
  ...ATTACHMENT_COMMANDS,
  {
    name: "front revision",
    usage: 'plot front revision <job> --description "Issued for Submittal" [--number 1] [--date 10/02/26] [--basis "Up to Bulletin 8"] [--by IC] [--sheets A01,B01] | --edit 1 [--description "..."] [--date ..] [--by ..] [--number ..] [--basis ..] [--sheet B01] [--leave-out B02,B03] [--put-in B02] [--use-set B01] | --delete 1',
    summary: "Record an issue of the set: a Drawing List column and a revision row on every title block it lists. The number defaults to the next one. --edit 1 changes recorded revision 1 everywhere at once (with --sheet B01, on that Sheet only); --leave-out and --put-in change its Sheets (the Drawing List X); --use-set B01 puts B01 back on the set's row (without --edit, on every row). --delete 1 takes back the latest revision, recorded by mistake, from the Drawing List and every title block.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        // --delete 1 takes back the latest revision recorded by mistake (Rutgers Prep gap 7: only undo could).
        const gone = flag(args, "delete");
        if (gone !== undefined) return [{ type: "deleteIssue", number: gone.trim() }];
        if (flag(args, "edit") !== undefined || flag(args, "use-set") !== undefined) return revisionEdits(doc, args);
        const sheets = flags(args, "sheets");
        realDate(flag(args, "date"));
        const issue = {
          number: flag(args, "number") ?? nextIssueNumber(doc),
          date: flag(args, "date") ?? "",
          description: need(args, "description", "what this issue is, like Issued for Submittal"),
          // As the Issue dialog does: the cover's basis line carries over unless you give another.
          basis: flag(args, "basis") ?? frontOf(doc).basisLine,
          by: flag(args, "by") ?? "",
          ...(sheets.length ? { sheetIds: sheets.map((ref) => findSheetRef(doc, ref).id) } : {}),
        };
        return [{ type: "recordIssue", issue }];
      }),
  },
];
