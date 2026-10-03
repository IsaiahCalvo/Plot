import { AgentError } from "./session.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { abbreviationsFor, cablesInSet, coverFacts, drawingList, legendRows, typicalIndex } from "../document/front-data.ts";
import { nextIssueNumber } from "../document/front-actions.ts";
import { frontOf, ISSUE_STATUSES, isIssueStatus, type FrontEdit } from "../document/front-matter.ts";
import { isFrontSheet } from "../document/front-sheets.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { ArgsError, arg, flag, flags, need, type Args } from "./args.ts";
import { findBlockRef, findSheetRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";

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
    legend: legendRows(document).map((row) => ({ block: row.name, code: row.code, placed: row.placed, hidden: row.hidden })),
    abbreviations: abbreviationsFor(document),
    ownAbbreviations: front.abbreviations,
    hiddenAbbreviations: front.abbreviationsHidden,
    cableTypes: cablesInSet(document).map((type) => type.code),
    typicals: typicalIndex(document),
    drawingList: { issues: list.issues.map((issue) => issue.number), rows: list.rows.map((row) => ({ sheet: row.number, title: row.title, issued: list.issues.filter((_, index) => row.marks[index]).map((issue) => issue.number) })) },
    issues: (document.issues ?? []).map((issue) => ({ revision: issue.number, date: issue.date, description: issue.description, basis: issue.basis, by: issue.by, sheets: issue.sheetIds.map(drawingNumber) })),
    nextRevision: nextIssueNumber(document),
  };
}

const TEXT_FIELDS = ["jobNumber", "submittalNumber", "basisLine", "customStatus"] as const;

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
    usage: `plot front set <job> [--jobNumber 24-118] [--submittalNumber SE-011] [--basisLine "Up to Bulletin 8"] [--status "${ISSUE_STATUSES.join('"|"')}"] [--customStatus "For Bid"]`,
    summary: "Change the cover's own facts. The status sets the For Record stamp on every Sheet.",
    run: (ctx, args) =>
      write(ctx, args, () => {
        const edits = frontEdits(args);
        if (!edits.length) throw new ArgsError("Say what to change: --jobNumber, --submittalNumber, --basisLine, --status or --customStatus");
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
    usage: "plot front legend <job> <block> show|hide",
    summary: "Show a Block's symbol row on the Legend (even before one is placed), or hide it.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const block = findBlockRef(doc, arg(args, 1, "the Block"));
        const word = arg(args, 2, "show or hide").toLowerCase();
        if (word !== "show" && word !== "hide") throw new ArgsError(`Say show or hide, not "${word}"`);
        return [{ type: "editFront", edit: { field: "legendRow", blockId: block.id, shown: word === "show" } }];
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
    name: "front revision",
    usage: 'plot front revision <job> --description "Issued for Submittal" [--number 1] [--date 10/02/26] [--basis "Up to Bulletin 8"] [--by IC] [--sheets A01,B01]',
    summary: "Record an issue of the set: a Drawing List column and a revision row on every title block. The number defaults to the next one.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const sheets = flags(args, "sheets");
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
