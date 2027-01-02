import { companyLogoOf, type CompanyLogo } from "./company-logo.ts";
import { jobNumberProblem } from "./title-block-fit.ts";
import type { TypicalImage } from "./typicals.ts";
import { parsePortSnapshot, type PortSnapshot } from "./issued-ports.ts";
/**
 * The front of the set's own facts (docs/spec/v2/front-of-set-decisions.md):
 * what the cover prints that no title block holds, the set's issue record
 * that builds the Drawing List, and his hand edits to the Legend. A PLT from
 * before the front Sheets has none of this and reads as the defaults.
 */

// Budgetary: a pre-survey estimate set, not for construction (Mantua, hub job 117 gap 5).
export const ISSUE_STATUSES = ["Submitted", "For Record", "As Built", "Budgetary", "None", "Custom"] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export type Abbreviation = { readonly code: string; readonly meaning: string };

/** One row of the Drawing List's Pending RFI Log (SE-011 A04): the GC's number, Schneider's (EDC's) number, what it asks. */
export type PendingRfi = { readonly gc: string; readonly se: string; readonly description: string };

/** A PDF he attached to an Attached row: printed at the end of a whole-set Issue, after the last Sheet. */
export type AttachmentFile = {
  readonly name: string;
  /** The PDF itself. Empty when its file is not in the job folder (moved or deleted outside Plot): nothing prints for it. */
  readonly bytesBase64: string;
  readonly pages: number;
  /**
   * The PDF's file beside the .plt in the job folder (slice 19 leftover): the job file names it and
   * keeps no copy. Absent while it lives only in the job (a new pick before its first save, the demo site).
   */
  readonly fileName?: string;
};

/**
 * An outside document listed on the Drawing List as "Attached" (slice 19): a
 * maker's cut sheets, a fire alarm narrative. It is not a Sheet: no title
 * block, no Drawing Number, off the Sheet count. Its PDF, when he gives one,
 * goes at the end of the issued PDF.
 */
export type Attachment = { readonly title: string; readonly file?: AttachmentFile };

/** Longest attachment title, as a Drawing List row prints it. */
export const ATTACHMENT_TITLE_MAX = 120;

export type AbbreviationOrder = "za" | readonly string[];

export type FrontMatter = {
  /** EDC's own job number. Prints on the cover and every title block only when he types one (decision 7). */
  readonly jobNumber: string;
  /** The GC's submittal number, like SE-011. Blank does not print (decision 8). */
  readonly submittalNumber: string;
  /** What the set reflects: "Up to Bulletin 8 – 04/24/2025". Changes every issue. */
  readonly basisLine: string;
  readonly status: IssueStatus;
  /** The words a Custom status prints. */
  readonly customStatus: string;
  /** One-off codes for this job, printed beside the master list's. */
  readonly abbreviations: readonly Abbreviation[];
  /** Master codes he hid on this job. */
  readonly abbreviationsHidden: readonly string[];
  /**
   * The order the Abbreviations print in (Isaiah, 2026-10-21): missing is A to Z, "za" is Z to A, and a list of
   * codes is his own order from a drag. A code the list lacks (one the set picks up later) follows, A to Z.
   */
  readonly abbreviationOrder?: AbbreviationOrder;
  /** A small job's Legend and Drawing List on one Sheet (decision 2). */
  readonly combineLegendAndList: boolean;
  /** The Pending RFI Log's rows (UI audit 5). Missing on older jobs: none. */
  readonly rfis?: readonly PendingRfi[];
  /** Outside documents on the Drawing List as Attached rows. Missing on older jobs: none. */
  readonly attachments?: readonly Attachment[];
  /** A picture on the cover under the title stack: the campus aerial key (Calvary gap 15). Missing: none. */
  readonly coverPicture?: TypicalImage;
  /** The firm's logo on every title block and the cover (company-logo.ts). Missing: none, or Eastern DataComm's own. */
  readonly companyLogo?: CompanyLogo;
  /**
   * More site addresses the cover prints under the title block's own (Varisco's 231, 233, 243 and 381
   * Woodside, S21-10). Missing: none, and the cover adds each own-site Sheet's address by itself.
   */
  readonly addresses?: readonly string[];
};

/** One issue of the whole set (decisions 4 to 6): the Drawing List's X column. */
export type SetIssue = {
  readonly id: string;
  readonly number: string;
  readonly date: string;
  readonly description: string;
  readonly basis: string;
  readonly by: string;
  /** The Sheets that went out in this issue. */
  readonly sheetIds: readonly string[];
  /**
   * Added with Add revision and not issued yet. The next Issue offers this number and fills it in, instead of
   * taking the next one: a Rev 0 added by hand made the first set out the door Rev 1 (UI audit KAL-798, A#15).
   */
  readonly pending?: true;
  /**
   * What the pages Plot draws showed when this issue went out, as recipe and key ("schedule|schedule:clock:1"),
   * the short schedules that shared a Sheet among them. A schedule that later moves to a Sheet of its own
   * takes the issue along only when it is listed here (model.ts issuesFollowPages). Missing on older issues
   * until the set's pages next change.
   */
  readonly pageKeys?: readonly string[];
  /** Every Device's cable tags as this issue printed them, by Device id (cable-tag-changes.ts). Missing on older issues. */
  readonly cableTags?: Readonly<Record<string, readonly string[]>>;
  /** The panel port each door went out on, by door lead id (issued-ports.ts, bughunt 38). Missing on older issues. */
  readonly doorPorts?: PortSnapshot;
  /** Every Device on the job when this issue went out, so the next one can cloud what is new (new-device-clouds.ts). Missing on older issues. */
  readonly deviceIds?: readonly string[];
  /**
   * Where each placed Device sat and what it was when this issue went out: "sheetId|xIn|yIn|blockId|typical" by Device id,
   * so the next issue can cloud one that was moved, changed or deleted. Kept on the latest issue only.
   */
  readonly deviceMarks?: Readonly<Record<string, string>>;
  /** The floor plan each Sheet went out on (new-device-clouds.ts `planMarksOf`). Kept on the latest issue only. */
  readonly planMarks?: Readonly<Record<string, string>>;
  /** A mark of each Typical the set printed (typical-marks.ts). Kept on the latest issue only. */
  readonly typicalMarks?: Readonly<Record<string, string>>;
  /** A hash of all that prints, as this issue went out (set-mark.ts): the Next card tells by it whether the set has changed since. Kept on the latest issue only. */
  readonly setMark?: string;
};

export function defaultFrontMatter(): FrontMatter {
  return {
    jobNumber: "",
    submittalNumber: "",
    basisLine: "",
    status: "None",
    customStatus: "",
    abbreviations: [],
    abbreviationsHidden: [],
    combineLegendAndList: false,
  };
}

export function frontOf(document: { readonly front?: FrontMatter }): FrontMatter {
  return document.front ?? defaultFrontMatter();
}

/**
 * The job number line the title block prints (decision 7, ruled again
 * 2026-10-02): "Job Number: 24-117" when someone typed one, "" when not, so a
 * job with no number shows no label and no blank line. The cover prints the
 * same words.
 */
export function jobNumberLine(document: { readonly front?: FrontMatter }): string {
  const value = frontOf(document).jobNumber.trim();
  return value ? `Job Number: ${value}` : "";
}

/** The status word as it prints; "" for None. */
export function statusWord(front: FrontMatter): string {
  if (front.status === "None") return "";
  if (front.status === "Custom") return front.customStatus.trim();
  return front.status;
}

export function isIssueStatus(value: unknown): value is IssueStatus {
  return typeof value === "string" && (ISSUE_STATUSES as readonly string[]).includes(value);
}

const text = (value: unknown, max = 400): string => (typeof value === "string" ? value.slice(0, max) : "");
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

function parseAbbreviation(value: unknown): Abbreviation | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const code = text(raw.code, 24).trim();
  return code ? { code, meaning: text(raw.meaning, 200).trim() } : null;
}

function parseRfi(value: unknown): PendingRfi | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const rfi = { gc: text(raw.gc, 20).trim(), se: text(raw.se, 20).trim(), description: text(raw.description, 200).trim() };
  return rfi.gc || rfi.se || rfi.description ? rfi : null;
}

function parseAttachment(value: unknown): Attachment | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const title = text(raw.title, ATTACHMENT_TITLE_MAX).replace(/\s+/g, " ").trim();
  if (!title) return null;
  const file = (typeof raw.file === "object" && raw.file !== null ? raw.file : {}) as Record<string, unknown>;
  const bytes = typeof file.bytesBase64 === "string" ? file.bytesBase64 : "";
  const pages = Number(file.pages);
  // A PDF kept beside the job file is named, not copied in: its bytes come back when the job opens.
  const fileName = safeAttachmentName(text(file.fileName, 200));
  if ((!bytes && !fileName) || !Number.isInteger(pages) || pages < 1) return { title };
  return { title, file: { name: text(file.name, 200) || "attachment.pdf", bytesBase64: bytes, pages, ...(fileName ? { fileName } : {}) } };
}

/** A PDF's file name as the job folder takes it: no folders, no characters Windows refuses, ".pdf" at the end. Empty for none. */
export function safeAttachmentName(name: string): string {
  const base = name.split(/[\\/]/).pop()!.replace(/[<>:"|?*\u0000-\u001f]/g, "").replace(/^[\s.]+|[\s.]+$/g, "").slice(0, 120);
  if (!base) return "";
  return /\.pdf$/i.test(base) ? base : `${base}.pdf`;
}

/** The Drawing List's Attached rows, none on a job from before them. */
export function attachmentsOf(front: FrontMatter): readonly Attachment[] {
  return front.attachments ?? [];
}

/** The Pending RFI Log's rows, none on a job from before it. */
export function rfisOf(front: FrontMatter): readonly PendingRfi[] {
  return front.rfis ?? [];
}

/** Reads a saved front record; anything missing or wrong falls back to the default, never a refusal. */
/** A saved cover picture, or nothing when it is missing or damaged. */
function coverPictureOf(value: unknown): { coverPicture?: TypicalImage } {
  if (typeof value !== "object" || value === null) return {};
  const raw = value as Record<string, unknown>;
  const widthPx = Number(raw.widthPx);
  const heightPx = Number(raw.heightPx);
  if (typeof raw.bytesBase64 !== "string" || !raw.bytesBase64 || !(widthPx > 0) || !(heightPx > 0)) return {};
  const mimeType = raw.mimeType === "image/png" ? "image/png" : "image/jpeg";
  return { coverPicture: { kind: "image", mimeType, bytesBase64: raw.bytesBase64, widthPx, heightPx, source: typeof raw.source === "string" ? raw.source.slice(0, 200) : "" } };
}

export function parseFrontMatter(value: unknown): FrontMatter | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const raw = value as Record<string, unknown>;
  const base = defaultFrontMatter();
  const companyLogo = companyLogoOf(raw.companyLogo);
  return {
    jobNumber: text(raw.jobNumber, 60),
    submittalNumber: text(raw.submittalNumber, 60),
    basisLine: text(raw.basisLine, 200),
    status: isIssueStatus(raw.status) ? raw.status : base.status,
    customStatus: text(raw.customStatus, 60),
    abbreviations: Array.isArray(raw.abbreviations) ? raw.abbreviations.map(parseAbbreviation).filter((item): item is Abbreviation => item !== null) : [],
    abbreviationsHidden: strings(raw.abbreviationsHidden),
    ...(raw.abbreviationOrder === "za" ? { abbreviationOrder: "za" as const } : Array.isArray(raw.abbreviationOrder) ? { abbreviationOrder: strings(raw.abbreviationOrder).map((code) => code.slice(0, 20)) } : {}),
    combineLegendAndList: raw.combineLegendAndList === true,
    ...(Array.isArray(raw.rfis) ? { rfis: raw.rfis.flatMap((item) => parseRfi(item) ?? []) } : {}),
    ...(Array.isArray(raw.attachments) ? { attachments: raw.attachments.flatMap((item) => parseAttachment(item) ?? []) } : {}),
    ...coverPictureOf(raw.coverPicture),
    ...(companyLogo ? { companyLogo } : {}),
    ...(Array.isArray(raw.addresses) && strings(raw.addresses).length > 0 ? { addresses: strings(raw.addresses).map((line) => line.slice(0, 120)).slice(0, 12) } : {}),
  };
}

function parseTagSnapshot(value: unknown): Record<string, string[]> | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const out: Record<string, string[]> = {};
  for (const [id, tags] of Object.entries(value as Record<string, unknown>)) {
    const list = strings(tags).map((tag) => tag.slice(0, 80));
    if (id && list.length > 0) out[id.slice(0, 80)] = list;
  }
  return out;
}

export function parseSetIssues(value: unknown): SetIssue[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.flatMap((item): SetIssue[] => {
    if (typeof item !== "object" || item === null) return [];
    const raw = item as Record<string, unknown>;
    const id = text(raw.id, 80);
    if (!id) return [];
    const tags = parseTagSnapshot(raw.cableTags);
    const ports = parsePortSnapshot(raw.doorPorts);
    const marks = typeof raw.deviceMarks === "object" && raw.deviceMarks !== null && !Array.isArray(raw.deviceMarks)
      ? Object.fromEntries(Object.entries(raw.deviceMarks as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].length <= 200))
      : undefined;
    const plans = typeof raw.planMarks === "object" && raw.planMarks !== null && !Array.isArray(raw.planMarks)
      ? Object.fromEntries(Object.entries(raw.planMarks as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].length <= 400))
      : undefined;
    const typicals = typeof raw.typicalMarks === "object" && raw.typicalMarks !== null && !Array.isArray(raw.typicalMarks)
      ? Object.fromEntries(Object.entries(raw.typicalMarks as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].length <= 32))
      : undefined;
    return [{ id, number: text(raw.number, 12), date: text(raw.date, 20), description: text(raw.description, 200), basis: text(raw.basis, 200), by: text(raw.by, 12), sheetIds: strings(raw.sheetIds), ...(Array.isArray(raw.pageKeys) ? { pageKeys: strings(raw.pageKeys) } : {}), ...(tags ? { cableTags: tags } : {}), ...(ports ? { doorPorts: ports } : {}), ...(Array.isArray(raw.deviceIds) ? { deviceIds: strings(raw.deviceIds) } : {}), ...(marks ? { deviceMarks: marks } : {}), ...(plans ? { planMarks: plans } : {}), ...(typicals ? { typicalMarks: typicals } : {}), ...(typeof raw.setMark === "string" && raw.setMark ? { setMark: text(raw.setMark, 32) } : {}), ...(raw.pending === true ? { pending: true as const } : {}) }];
  });
}

export type FrontEdit =
  | { readonly field: "jobNumber" | "submittalNumber" | "basisLine" | "customStatus"; readonly value: string }
  /** The cover's more addresses, one per line (or split at ";"); blank takes them all off. */
  | { readonly field: "addresses"; readonly value: string }
  | { readonly field: "status"; readonly value: IssueStatus }
  | { readonly field: "legendRow"; readonly blockId: string; readonly shown: boolean; readonly by?: "desk" | "cli" }
  /**
   * His words for a symbol row; blank, or Plot's own words, puts Plot's back. `symbol` names one printed row of
   * a Block that prints several (a dome and a PTZ); without it the words name the Block's row.
   */
  | { readonly field: "legendWords"; readonly blockId: string; readonly words: string; readonly symbol?: string; readonly by?: "desk" | "cli" }
  /** Move a shown symbol row to a place in the printed list, 0 first. */
  | { readonly field: "legendOrder"; readonly blockId: string; readonly to: number; readonly by?: "desk" | "cli" }
  | { readonly field: "abbreviation"; readonly code: string; readonly meaning: string }
  | { readonly field: "abbreviationShown"; readonly code: string; readonly shown: boolean }
  /** The Abbreviations' order: "az" (the default), "za", or his own order of codes. */
  | { readonly field: "abbreviationOrder"; readonly order: "az" | AbbreviationOrder }
  /** One Pending RFI Log row: `index` past the end adds it; null, or all three blank, takes it out. */
  | { readonly field: "rfi"; readonly index: number; readonly rfi: PendingRfi | null }
  /** One Attached row: `index` at the end adds it; null takes it out. A blank name is refused. */
  | { readonly field: "attachment"; readonly index: number; readonly attachment: Attachment | null }
  /** The cover's picture; null takes it off. */
  | { readonly field: "coverPicture"; readonly picture: TypicalImage | null };

function toggled(list: readonly string[], id: string, on: boolean): string[] {
  const rest = list.filter((item) => item !== id);
  return on ? [...rest, id] : rest;
}

/**
 * One edit to the front record. Typed fields are trimmed; a blank one-off
 * abbreviation meaning removes that code.
 */
export function applyFrontEdit(front: FrontMatter, edit: FrontEdit, _placedBlockIds?: ReadonlySet<string>): FrontMatter {
  switch (edit.field) {
    case "status":
      // A word the saved file can't keep came back as None after a save (bughunt 31).
      if (!isIssueStatus(edit.value)) throw new Error(`Pick a status: ${ISSUE_STATUSES.join(", ")}.`);
      return { ...front, status: edit.value };
    case "legendRow":
    case "legendWords":
    case "legendOrder":
      // A Legend row he shows, hides, rewords or moves is a hand change: front-actions.ts keeps it in the overrides store.
      return front;
    case "abbreviation": {
      const code = edit.code.trim();
      if (!code) throw new Error("Type a code for the abbreviation");
      const rest = front.abbreviations.filter((item) => item.code.toUpperCase() !== code.toUpperCase());
      const meaning = edit.meaning.trim();
      // A code he types in again comes back on the Legend.
      const abbreviationsHidden = meaning ? front.abbreviationsHidden.filter((item) => item.toUpperCase() !== code.toUpperCase()) : front.abbreviationsHidden;
      return { ...front, abbreviations: meaning ? [...rest, { code, meaning }] : rest, abbreviationsHidden };
    }
    case "rfi": {
      const list = [...rfisOf(front)];
      const typed = edit.rfi && { gc: edit.rfi.gc.trim(), se: edit.rfi.se.trim(), description: edit.rfi.description.trim() };
      const keep = typed && (typed.gc || typed.se || typed.description) ? typed : null;
      if (!Number.isInteger(edit.index) || edit.index < 0) throw new Error("That RFI row is not on the log");
      if (edit.index >= list.length) {
        if (!keep) return front;
        list.push(keep);
      } else if (keep) list[edit.index] = keep;
      else list.splice(edit.index, 1);
      return { ...front, rfis: list };
    }
    case "coverPicture": {
      if (!edit.picture) {
        const { coverPicture: _gone, ...rest } = front;
        return rest;
      }
      const picture = coverPictureOf(edit.picture).coverPicture;
      if (!picture) throw new Error("Give the cover a PNG or JPEG picture");
      return { ...front, coverPicture: picture };
    }
    case "attachment": {
      const list = [...attachmentsOf(front)];
      const adding = edit.index === list.length && edit.attachment !== null;
      if (!Number.isInteger(edit.index) || edit.index < 0 || (edit.index >= list.length && !adding)) throw new Error("That attachment is not on the Drawing List");
      if (!edit.attachment) {
        list.splice(edit.index, 1);
        return { ...front, attachments: list };
      }
      const title = edit.attachment.title.replace(/\s+/g, " ").trim();
      if (!title) throw new Error("Type a name for the attachment, like Manufacturer cut sheets");
      if (title.length > ATTACHMENT_TITLE_MAX) throw new Error(`Keep the name to ${ATTACHMENT_TITLE_MAX} characters`);
      const file = edit.attachment.file;
      list[edit.index] = file ? { title, file } : { title };
      return { ...front, attachments: list };
    }
    case "addresses": {
      const { addresses: _was, ...rest } = front;
      const lines = edit.value.split(/[;\n]/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
      if (lines.length > 12) throw new Error("The cover holds up to 12 more addresses");
      if (lines.some((line) => line.length > 120)) throw new Error("Keep each address to 120 characters");
      return lines.length > 0 ? { ...rest, addresses: lines } : rest;
    }
    case "abbreviationOrder": {
      const { abbreviationOrder: _, ...rest } = front;
      if (edit.order === "az") return rest;
      if (edit.order === "za") return { ...rest, abbreviationOrder: "za" };
      const seen = new Set<string>();
      const order = edit.order.map((code) => code.trim()).filter((code) => code && !seen.has(code.toUpperCase()) && seen.add(code.toUpperCase()));
      return order.length > 0 ? { ...rest, abbreviationOrder: order } : rest;
    }
    case "abbreviationShown":
      return { ...front, abbreviationsHidden: toggled(front.abbreviationsHidden, edit.code, !edit.shown) };
    default: {
      if (edit.field === "jobNumber") {
        const problem = jobNumberProblem(edit.value);
        if (problem) throw new Error(problem);
      }
      return { ...front, [edit.field]: edit.value.trim() };
    }
  }
}
