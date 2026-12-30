import { busyLabelHtml } from "../shell/busy-label.ts";
import type { PlotDocument, PatchingTableStyle, PrintScope } from "../document/model.ts";
import { issuedSheets, setPaper } from "../document/print.ts";
import { deviceField } from "../document/device.ts";
import { issuePdfUnprintable } from "../document/pdf-write.ts";
import { authoredSheets, drawingNumber, isInSet } from "../document/sheet.ts";
import { attachmentsOf, frontOf } from "../document/front-matter.ts";
import { titleBlockOverflows, titleBlockUnprintable, type TitleOverflow, type TitleUnprintable } from "../document/title-block-fit.ts";
import { createSlot } from "../shell/store.ts";
import { initialFocusOf } from "../shell/modal-trap.ts";
import { modelProblems } from "../document/links/document.ts";
import { landAllPlans } from "../document/land-all.ts";
import type { ModelFinding } from "../document/links/index.ts";
import { findingHtml } from "./links-panel.ts";
import { ipDevicesOf, isPatchingSheet } from "../document/patching.ts";
import { networkWarnings, type NetworkWarning } from "../document/issue-network.ts";
import { appWords } from "../document/app-words.ts";
import { noRevisionFact, setWarnings, setWarningText, type SetWarning } from "../document/issue-checks.ts";
import type { PickItem } from "../document/select.ts";
import { tagChangeText } from "../document/cable-tag-changes.ts";
import { canLock, isLocked } from "../document/recipes/page-state.ts";
import { cloudsFromPastIssues, type PastClouds } from "../document/cloud-delta.ts";
import { editedTypicals } from "../document/typical-marks.ts";
import { replacedPlans, uncloudedNewDevices } from "../document/new-device-clouds.ts";
import type { NewClouds } from "./print-issue-record.ts";
import { bindRecordToggle, readRecordFields, recordDefaults, recordHtml, type RecordFields } from "./print-issue-record.ts";
import { panelJob, type PanelFinding } from "../document/panel-layout/index.ts";
import { sheetCountOnPaper, type PrintPaper } from "../document/print-paper.ts";
import { typicalGaps, typicalGapText, type TypicalGap } from "../document/typical-numbers.ts";
import { tbdTypicals, tbdTypicalText, tbdWarnings, tbdWarningText, type TbdTypical, type TbdWarning } from "../document/typical-issue.ts";

/** main.ts fills this: Renumber Typicals as one undo step, then repaint Issue. */
export const renumberTypicalsNow = createSlot<() => void>("renumberTypicalsNow");
/** Puts Sheets that sit on no recorded revision into one, from the Issue box. */
/** Set every cloud that says a past issue to the revision being recorded, without leaving the dialog. */
/** The Devices added since the set last went out that no cloud marks; undefined when there are none. */
export function newCloudsOf(document: PlotDocument): NewClouds | undefined {
  const last = document.issues?.at(-1);
  if (!last) return undefined;
  const list = uncloudedNewDevices(document);
  const plans = replacedPlans(document);
  const typicals = editedTypicals(document);
  return list.length > 0 || plans.length > 0 || typicals.length > 0 ? { last: last.number, list, ...(plans.length > 0 ? { plans } : {}), ...(typicals.length > 0 ? { typicals } : {}) } : undefined;
}

export const setPastCloudsNow = createSlot<(revision: string) => void>("setPastCloudsNow");
/** Take every cloud that says a past issue off its Sheet, without leaving the dialog. */
export const removePastCloudsNow = createSlot<() => void>("removePastCloudsNow");
/** Clouds the Devices added since the last issue, as the revision typed, without leaving the dialog. */
/** Lands a closet's waiting cables from the Issue box, as the Links pane's Land all does. */
/** Draws the set and reads it back, as Acrobat's and Bluebeam's Preflight do on demand: small text, and tags no schedule lists. */
export const checkPrintedNow = createSlot<() => void>("checkPrintedNow");
export type PrintedCheck =
  | { readonly state: "running" }
  | { readonly state: "failed" }
  | {
      readonly state: "done";
      /** Sheets with drawing text under 4.5 pt on 11x17, worst first. */
      readonly small: readonly { readonly sheetId: string; readonly number: string; readonly count: number; readonly pt: number; readonly sample: string }[];
      /** Placed Devices a search of the PDF finds on their plan only. */
      readonly noSchedule: { readonly tags: readonly string[]; readonly deviceId: string } | null;
    };
/** The Next card's "Place panels for 12 doors": an ACP in each closet whose doors have no port (KAL-1008). */
export const placePanelsNow = createSlot<() => void>("placePanelsNow");
/** The Next card's "Give 12 speakers zones and power": their zones, amplifiers and PA head end (KAL-1013). */
export const placeAmpsNow = createSlot<() => void>("placeAmpsNow");
export const landAllNow = createSlot<(closetId: string) => void>("landAllNow");
/** One closet's waiting cables: what the Issue box needs to offer Land all. */
export type LandOffer = { readonly closetId: string; readonly words: string };

export function landOffersOf(document: PlotDocument): LandOffer[] {
  return landAllPlans(document).map((plan) => {
    const what = `${plan.count} cable${plan.count === 1 ? "" : "s"}`;
    return { closetId: plan.closet.id, words: `${plan.isNew ? `Land ${what} on a new ` : plan.count === 1 ? `Land ${what} on ` : `Land all ${what} on `}${plan.switchName}` };
  });
}

export const cloudNewDevicesNow = createSlot<(revision: string) => void>("cloudNewDevicesNow");
export const putInRevisionNow = createSlot<(revision: string, numbers: readonly string[]) => void>("putInRevisionNow");

/** main.ts fills this: close Issue, open the Device's Sheet with it picked. */
export const showTbdDevice = createSlot<(deviceId: string) => void>("showTbdDevice");

/** main.ts fills this: close Issue, open that Sheet in Title block mode on the field. */
export const showTitleField = createSlot<(sheetId: string, field: string) => void>("showTitleField");
/** The Next card's "Pick a Typical for 10 doors": picks those Devices on their Sheet, so the Typical row is in the panel. */
export const pickDevicesNow = createSlot<(sheetId: string, deviceIds: readonly string[], row?: "zone" | "tap") => void>("pickDevicesNow");

/** main.ts fills this: close Issue, open that Sheet. */
export const showIssueSheet = createSlot<(sheetId: string, pick?: PickItem, hint?: string) => void>("showIssueSheet");

/** main.ts fills this: close Issue, open the Patching Schedule on that Device's row. */
export const showPatchingRow = createSlot<(deviceId: string) => void>("showPatchingRow");

export { networkWarnings, type NetworkWarning } from "../document/issue-network.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export type PrintPrompt = Partial<RecordFields> & {
  /** Clouds that say a revision already recorded, listed while Issue records a new one (bughunt 29). */
  readonly pastClouds?: readonly PastClouds[];
  readonly newClouds?: NewClouds;
  readonly landOffers?: readonly LandOffer[];
  /** The issued PDF's name before " Rev N.pdf": the open PLT's name (bughunt 31). */
  readonly fileStem?: string;
  readonly kind: "all" | "range";
  readonly from: string;
  readonly to: string;
  readonly typePt: string;
  readonly rowHeightIn: string;
  readonly cellPaddingIn: string;
  readonly marginIn: string;
  readonly headerIn: string;
  readonly footerIn: string;
  readonly error: string;
  readonly pageCount: number;
  /** The set's paper, from the Project panel's Paper pick: shown, not picked here (Isaiah, 2026-10-02). */
  readonly paper?: PrintPaper;
  /** Title block fields that will not fit their box even shrunk (critique 4, finding 3). */
  readonly overflows?: readonly TitleOverflow[];
  /** Title block fields with letters the PDF fonts lack, which print as "?" (BUGHUNT-3). */
  readonly unprintable?: readonly TitleUnprintable[];
  readonly unprintableDevices?: readonly { label: string; letters: readonly string[] }[];
  /** Network cells the Patching Sheets would print wrong (review 8). */
  readonly network?: readonly NetworkWarning[];
  /** Every Device whose Typical or Cable is still TBD (typicals decisions). */
  readonly tbd?: readonly TbdWarning[];
  /** Typicals in the set with no drawing yet: their columns print "Typical to be issued". */
  readonly tbdTypicals?: readonly TbdTypical[];
  /** The model checker's problems: ids that point at nothing, cables not landed, ports taken. */
  readonly links?: readonly ModelFinding[];
  /** Unplaced Devices, plans with no scale, a blank Systems Description. */
  readonly sets?: readonly SetWarning[];
  /** The circuit checker over the panel side: ports, landings, shared outputs, supply budgets. */
  readonly panels?: readonly PanelFinding[];
  /** Typical families whose numbers skip (N1, N14): Renumber Typicals closes them up (ruling 2026-10-03). */
  readonly typicalGaps?: readonly TypicalGap[];
  /** Slice 13: lock the pages Plot draws that go out, so a late change can't slip into them. Off by default. */
  readonly lockOut?: boolean;
  /** How many pages Plot draws are in the set and not locked yet: the Lock box shows only when there are some. */
  readonly lockable?: number;
  /** Drafts he took out of the set (Sheet.inSet false): Issue leaves them out, and says so. */
  readonly drafts?: readonly { readonly sheetId: string; readonly number: string; readonly title: string }[];
  /** The Drawing List's Attached PDFs: a whole-set Issue prints their pages after the last Sheet. */
  readonly attached?: readonly { readonly title: string; readonly pages: number }[];
  /** The printed set read back for small text and tags in no schedule, once he asks (Check the printed set). */
  readonly printed?: PrintedCheck;
  /** Each page's drawing number, in set order: a page range names the Sheets it prints (UI audit 39). */
  readonly numbers?: readonly string[];
  /** Each page, in set order: true when Lock can lock it, so a page range counts only its own (UI audit 39). */
  readonly lockableAt?: readonly boolean[];
};

export function printPromptFrom(document: PlotDocument): PrintPrompt {
  const style = document.patchingTableStyle;
  const sheets = issuedSheets(document);
  const count = sheets.length;
  return {
    kind: "all",
    from: "1",
    to: String(Math.max(1, count)),
    typePt: String(style.typePt),
    rowHeightIn: String(style.rowHeightIn),
    cellPaddingIn: String(style.cellPaddingIn),
    marginIn: String(style.marginIn),
    headerIn: String(style.headerIn),
    footerIn: String(style.footerIn),
    error: "",
    pageCount: count,
    // Starts on the set's paper, the Project panel's Paper pick.
    paper: setPaper(document),
    overflows: titleBlockOverflows(issuedSheets(document)),
    unprintable: titleBlockUnprintable(sheets, issuePdfUnprintable),
    unprintableDevices: document.devices.flatMap((device) => {
      const letters = issuePdfUnprintable(`${device.name} ${deviceField(device, "location")}`);
      return letters.length ? [{ label: device.name, letters }] : [];
    }),
    network: networkWarnings(document),
    tbd: tbdWarnings(document),
    tbdTypicals: tbdTypicals(document),
    links: modelProblems(document),
    landOffers: landOffersOf(document),
    sets: setWarnings(document),
    ...recordDefaults(document),
    pastClouds: cloudsFromPastIssues(document),
    newClouds: newCloudsOf(document),
    panels: panelJob(document).findings,
    typicalGaps: typicalGaps(document.typicals),
    lockOut: false,
    lockable: issuedSheets(document).filter((sheet) => canLock(sheet) && !isLocked(sheet)).length,
    numbers: issuedSheets(document).map((sheet) => drawingNumber(sheet.id)),
    lockableAt: issuedSheets(document).map((sheet) => canLock(sheet) && !isLocked(sheet)),
    drafts: authoredSheets(document)
      .filter((sheet) => !isInSet(sheet))
      .map((sheet) => ({ sheetId: sheet.id, number: drawingNumber(sheet.id), title: sheet.titleBlock.drawingTitle || sheet.name })),
    attached: attachmentsOf(frontOf(document)).flatMap((item) => (item.file ? [{ title: item.title, pages: item.file.pages }] : [])),
  };
}

/** The drafts Issue leaves out, so a Sheet never goes missing from the PDF unseen. */
export function draftsHtml(prompt: Pick<PrintPrompt, "drafts">): string {
  const list = prompt.drafts ?? [];
  if (list.length === 0) return "";
  const rows = list
    .map((item) => `<li><span>${escapeAttr(item.number)} ${escapeAttr(item.title)}</span> <button type="button" class="p-link" data-print-sheet="${escapeAttr(item.sheetId)}">Show me</button></li>`)
    .join("");
  const head = list.length === 1 ? "1 draft stays out of the PDF" : `${list.length} drafts stay out of the PDF`;
  return `<div class="print-warn is-info" data-print-drafts><p class="p-group">${head}</p><ul>${rows}</ul>
    <p class="print-warn-lead">To print one on its own, marked as a draft, use Print this draft on its page card. To put it in the set, turn on In the set.</p></div>`;
}

function overflowHtml(prompt: PrintPrompt): string {
  const list = prompt.overflows ?? [];
  if (list.length === 0) {
    return "";
  }
  const rows = list
    .map((item) => `<li><span>${escapeAttr(item.sheetNumber)} ${escapeAttr(item.label)} prints over the next box.</span> <button type="button" class="p-link" data-print-show="${escapeAttr(item.sheetId)}" data-print-field="${item.field}">Show me</button></li>`)
    .join("");
  return `<div class="print-warn" role="alert"><p class="p-group">Title block</p><ul>${rows}</ul></div>`;
}

/** One row per field and letters: the Project name on every Sheet is one row, not six. */
export function unprintableHtml(prompt: Pick<PrintPrompt, "unprintable" | "unprintableDevices">): string {
  const groups = new Map<string, TitleUnprintable[]>();
  for (const item of prompt.unprintable ?? []) {
    const key = `${item.field} ${item.letters.join("")}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  if (groups.size === 0 && !prompt.unprintableDevices?.length) return "";
  const rows = [...groups.values()]
    .map((items) => {
      const first = items[0]!;
      const where = items.length === 1 ? `${first.sheetNumber} ${first.label}` : `${first.label}, on ${items.length} Pages`;
      const verb = first.letters.length === 1 ? "prints" : "print";
      return `<li><span>${escapeAttr(where)}: ${escapeAttr(first.letters.join(" "))} ${verb} as ?.</span> <button type="button" class="p-link" data-print-show="${escapeAttr(first.sheetId)}" data-print-field="${first.field}">Show me</button></li>`;
    })
    .join("");
  const devices = (prompt.unprintableDevices ?? []).map(({ label, letters }) =>
    `<li><span>${escapeAttr(label)}: ${escapeAttr(letters.join(" "))} ${letters.length === 1 ? "prints" : "print"} as ? in the tag or location.</span></li>`).join("");
  return `<div class="print-warn" role="alert" data-print-unprintable><p class="p-group">Letters the PDF can't print</p><ul>${rows}${devices}</ul></div>`;
}

function networkHtml(prompt: PrintPrompt): string {
  const list = prompt.network ?? [];
  if (list.length === 0) return "";
  const shown = list.slice(0, 5);
  const more = list.length - shown.length;
  const rows = shown
    .map((item) => `<li><span>${escapeAttr(item.tag)}: ${escapeAttr(item.text)}</span> <button type="button" class="p-link" data-print-network="${escapeAttr(item.deviceId)}">Show me</button></li>`)
    .join("");
  const tail = more > 0 ? `<li><span>and ${more} more in the Patching Schedule.</span></li>` : "";
  return `<div class="print-warn" role="alert"><p class="p-group">Patching Schedule</p><ul>${rows}${tail}</ul></div>`;
}

/** The model checker's problems, the first five; the Links pane lists them all. */
function linksHtml(prompt: PrintPrompt): string {
  const list = prompt.links ?? [];
  if (list.length === 0) return "";
  const shown = list.slice(0, 5);
  const more = list.length - shown.length;
  const rows = shown
    .map((item) => `<li><span>${findingHtml(item.text)}</span>${item.deviceId ? ` <button type="button" class="p-link" data-print-tbd="${escapeAttr(item.deviceId)}">Show me</button>` : ""}</li>`)
    .join("");
  const tail = more > 0 ? `<li><span>and ${more} more in the Links pane.</span></li>` : "";
  // The fix for cables with no far end, here, so a first issue is not a trip to the Links pane (first-job walk, 2026-11-09).
  const land = (prompt.landOffers ?? []).map((offer) => `<button type="button" class="p-btn" data-print-land-all="${escapeAttr(offer.closetId)}">${escapeAttr(offer.words)}</button>`).join(" ");
  return `<div class="print-warn" role="alert" data-print-links><p class="p-group">${list.length} link problem${list.length === 1 ? "" : "s"}</p><ul>${rows}${tail}</ul>${land ? `<div class="print-fix">${land}</div>` : ""}</div>`;
}

/** A finding with its typed commands left out: "Drop an ACP there (plot panel place <job> MDF)." is for the command line. */
export const withoutCommands = appWords;

/** Panel-side circuit findings, so a panel that cannot power its doors never goes out unseen. */
function panelsHtml(prompt: PrintPrompt): string {
  const list = prompt.panels ?? [];
  if (list.length === 0) return "";
  const rows = list.map((item) => `<li data-print-panel="${escapeAttr(item.panel)}"><span>${escapeAttr(`${item.panel ? `${item.panel}: ` : ""}${withoutCommands(item.text)}`)}</span>${item.deviceId ? ` <button type="button" class="p-link" data-print-device="${escapeAttr(item.deviceId)}">Show me</button>` : ""}</li>`).join("");
  return `<div class="print-warn is-tbd" role="alert" data-print-panels><p class="p-group">Panel layouts: ${list.length} to fix</p><ul class="print-tbd-list">${rows}</ul></div>`;
}

/**
 * Typical numbers that skip, with one button that closes them all up. Library
 * numbers are kept on purpose (ruling 2026-10-03), so a new job that uses only
 * A6 is not a problem: a fact in plain ink, like the drafts row, not an alert.
 */
export function typicalGapsHtml(prompt: Pick<PrintPrompt, "typicalGaps">): string {
  const list = prompt.typicalGaps ?? [];
  if (list.length === 0) return "";
  const rows = list.map((gap) => `<li><span>${escapeAttr(typicalGapText(gap))}</span></li>`).join("");
  return `<div class="print-warn is-info" data-print-typical-gaps><p class="p-group">Typical numbers (optional)</p><ul>${rows}</ul>
    <p class="print-warn-lead">Blocks keep their Typicals. Keynotes copied from the library still say the library's numbers.</p>
    <button type="button" class="p-btn" data-print-renumber-typicals>Renumber Typicals</button></div>`;
}

/** Every TBD, listed before the set goes out; a long list scrolls in the scroll component. */
function tbdHtml(prompt: PrintPrompt): string {
  const list = prompt.tbd ?? [];
  const typicals = prompt.tbdTypicals ?? [];
  if (list.length === 0 && typicals.length === 0) return "";
  const rows = typicals
    .map((item) => `<li data-print-tbd-typical="${escapeAttr(item.typicalId)}"><span>${escapeAttr(tbdTypicalText(item))}</span></li>`)
    .concat(list.map((item) => `<li><span>${escapeAttr(tbdWarningText(item))}</span> <button type="button" class="p-link" data-print-tbd="${escapeAttr(item.deviceId)}">Show me</button></li>`))
    .join("");
  const devices = `${list.length} Block${list.length === 1 ? " still says" : "s still say"} TBD`;
  const pending = `${typicals.length} Typical${typicals.length === 1 ? "" : "s"} to be issued`;
  const count = list.length === 0 ? pending : typicals.length === 0 ? devices : `${devices}; ${pending}`;
  return `<div class="print-warn is-tbd" role="alert" data-print-tbd-list><p class="p-group">${count}</p><ul class="print-tbd-list">${rows}</ul></div>`;
}

/** What Show me picks on the Sheet it opens: the home run, or the closet's tag, so its fields are in the panel (bughunt 36). */
function pickAttr(item: SetWarning): string {
  // A scale warning has nothing on the Sheet to pick: Show me says where the fix is (second-path walk, 2026-11-10).
  if (item.kind === "noScale" || item.kind === "scaleOffPlan") return ` data-print-hint="scale"`;
  const pick = item.kind === "runNoCloset" ? `pathway:${item.pathwayId}` : item.kind === "closetTagAway" ? `shape:${item.away.shapeId}` : "";
  return pick ? ` data-print-pick="${escapeAttr(pick)}"` : "";
}

function pickOf(text: string | undefined): PickItem | undefined {
  const [kind, ...rest] = (text ?? "").split(":");
  return (kind === "pathway" || kind === "shape") && rest.length > 0 ? { kind, id: rest.join(":") } : undefined;
}

/**
 * The printed set, read back on demand. Revit lists its warnings live and Acrobat and Bluebeam run Preflight
 * when asked and list what they find, each line a way to the fault; none of them stops the print. The checks
 * Plot can read off the job are in the list above; these two need the pages drawn first, which takes seconds.
 */
export function printedHtml(prompt: Pick<PrintPrompt, "printed"> & Partial<Pick<PrintPrompt, "pageCount">>, disabled = ""): string {
  const printed = prompt.printed;
  if (!printed || printed.state === "failed") {
    return `<div class="print-check" data-print-printed><button type="button" class="p-btn" data-print-check ${prompt.pageCount === 0 ? "disabled" : disabled}>Check the printed set</button><span class="print-check-note">${printed ? "Plot could not draw the set to check it. Try again." : "Draws the pages and reads them back for text too small to read and tags no schedule lists."}</span></div>`;
  }
  if (printed.state === "running") return `<div class="print-check" data-print-printed role="status"><span class="print-check-note">Checking the printed set…</span></div>`;
  const rows = [
    ...printed.small.map(
      (item) =>
        `<li><span>${escapeAttr(item.number)} prints ${item.count === 1 ? "1 piece of text" : `${item.count} pieces of text`} under 4.5 pt on 11x17, the smallest ${item.pt} pt ("${escapeAttr(item.sample)}").</span> <button type="button" class="p-link" data-print-sheet="${escapeAttr(item.sheetId)}">Show me</button></li>`,
    ),
    ...(printed.noSchedule
      ? [
          `<li><span>${printed.noSchedule.tags.length === 1 ? "1 Block is" : `${printed.noSchedule.tags.length} Blocks are`} on a plan and in no schedule: ${escapeAttr(printed.noSchedule.tags.slice(0, 5).join(", "))}${printed.noSchedule.tags.length > 5 ? ` and ${printed.noSchedule.tags.length - 5} more` : ""}.</span> <button type="button" class="p-link" data-print-device="${escapeAttr(printed.noSchedule.deviceId)}">Show me</button></li>`,
        ]
      : []),
  ];
  if (rows.length === 0) return `<div class="print-check is-clean" data-print-printed role="status"><span class="print-check-note">Printed set checked: no text under 4.5 pt, and every tag on a plan is in a schedule.</span></div>`;
  return `<div class="print-warn" role="alert" data-print-printed><p class="p-group">Printed set: ${rows.length} thing${rows.length === 1 ? "" : "s"} to check</p><ul>${rows.join("")}</ul></div>`;
}

/** Gaps in the set itself, each with the way to it. Unplaced Devices wait in the Stencil. */
function setHtml(prompt: PrintPrompt): string {
  const list = prompt.sets ?? [];
  if (list.length === 0) return "";
  const show = (item: SetWarning): string =>
    item.kind === "noRooms" || item.kind === "emptyLegend" || item.kind === "noScale" || item.kind === "scaleOffPlan" || item.kind === "noPlan" || item.kind === "schematicPlan" || item.kind === "blurryPlan" || item.kind === "isolated" || item.kind === "outOfDate" || item.kind === "sameSpot" || item.kind === "matchOverNotes" || item.kind === "notesOverPicture" || item.kind === "matchDraft" || item.kind === "runTooLong" || item.kind === "runEndAway" || item.kind === "runNoCloset" || item.kind === "closetTagAway" || item.kind === "coverage" || item.kind === "longTag" || (item.kind === "lockWords" && item.sheetId)
      ? ` <button type="button" class="p-link" data-print-sheet="${escapeAttr(item.sheetId)}"${pickAttr(item)}>Show me</button>`
      : item.kind === "noLength" || item.kind === "otherCloset" || item.kind === "fireTyped" || item.kind === "estimateTooLong" || item.kind === "indoorOutside" || item.kind === "offPlan" || item.kind === "sameDoor" || item.kind === "doorSpread" || item.kind === "readerByDoor" || item.kind === "otherFloorTag" || item.kind === "devicesUnderNotes" || item.kind === "devicesUnderText" || item.kind === "doorPanelNoCable" || item.kind === "portMoved" || item.kind === "halfRemoved"
        ? ` <button type="button" class="p-link" data-print-device="${escapeAttr(item.kind === "fireTyped" ? item.clash.deviceId : item.deviceId)}">Show me</button>`
        : item.kind === "noSystems"
        ? ` <button type="button" class="p-link" data-print-show="${escapeAttr(item.sheetId)}" data-print-field="systemsDescription">Show me</button>`
        : item.kind === "titleDiffers"
        ? ` <button type="button" class="p-link" data-print-show="${escapeAttr(item.sheetId)}" data-print-field="${escapeAttr(item.field)}">Show me</button>`
        : item.kind === "noView" || item.kind === "noFarEnd" || ((item.kind === "doorPartAlone" || item.kind === "noTypical") && item.deviceId)
        ? ` <button type="button" class="p-link" data-print-device="${escapeAttr(item.deviceId ?? "")}">Show me</button>`
        : item.kind === "noRevision"
        ? ` <button type="button" class="p-link" data-print-put-in="${escapeAttr(item.revision)}" data-print-numbers="${escapeAttr(item.numbers.join(","))}">Put ${item.numbers.length === 1 ? "it" : "them"} in revision ${escapeAttr(item.revision)}${newIssue(item.revision) ? " instead" : ""}</button>`
        : "";
  // Sheets added since the last issue go out first in the one being recorded: not a gap (week-two walk, 2026-11-09).
  const newIssue = (last: string): boolean => prompt.revNumber !== undefined && prompt.revNumber.trim() !== "" && prompt.revNumber.trim() !== last.trim();
  const newSheetsFact = (numbers: readonly string[], last: string): string =>
    `${numbers.join(", ")} ${numbers.length === 1 ? "is" : "are"} new since revision ${last}. Recording this issue puts ${numbers.length === 1 ? "it" : "them"} in the Drawing List under it.`;
  // The desk has a button for it, so its line leaves out the command the CLI's line gives.
  const text = (item: SetWarning): string => (item.kind === "tagChanged" ? `${tagChangeText(item.change)}.` : item.kind === "noRevision" ? (newIssue(item.revision) ? newSheetsFact(item.numbers, item.revision) : noRevisionFact(item.numbers)) : appWords(setWarningText(item)));
  const rows = (items: readonly SetWarning[]): string => items.map((item) => `<li><span>${escapeAttr(text(item))}</span>${show(item)}</li>`).join("");
  // The spec's device facts get their own group: they are fixed on the Devices and Typicals, not the Sheets.
  const sheets = list.filter((item) => item.kind !== "specFact" && item.kind !== "tagChanged");
  // Cable tags that moved since the last issue get their own group: each is a label to redo on site.
  const moved = list.filter((item) => item.kind === "tagChanged");
  const since = moved[0]?.kind === "tagChanged" ? moved[0].revision : "";
  const facts = list.filter((item) => item.kind === "specFact");
  const group = (title: string, items: readonly SetWarning[], data: string): string =>
    items.length ? `<div class="print-warn" role="alert" ${data}><p class="p-group">${title}</p><ul>${rows(items)}</ul></div>` : "";
  // Folded by default, so a long list never pushes the Issue button and its error off a small screen.
  const tags = new Set(facts.flatMap((item) => (item.kind === "specFact" ? item.tags : [])));
  const specs = facts.length
    ? `<details class="print-warn print-spec" role="alert" data-print-spec-list><summary class="p-group">Block rows: ${facts.length} fact${facts.length === 1 ? "" : "s"} missing on ${tags.size} Block${tags.size === 1 ? "" : "s"}</summary>
      <p class="print-warn-lead">The spec wants these on every block's row. Give the Block a Typical, or fill the field.</p><ul>${rows(facts)}</ul></details>`
    : "";
  const relabel = group(`Cable tags changed since revision ${since}: re-label ${moved.length === 1 ? "this cable" : "these cables"}`, moved, "data-print-tag-changes");
  // UI audit 38: the group holds cable, Typical and plan warnings, not only Sheets, so its head says how many to check.
  const check = `${sheets.length} thing${sheets.length === 1 ? "" : "s"} to check`;
  return `${relabel}${group(check, sheets, "data-print-set-list")}${specs}`;
}

export function styleFromPrompt(prompt: PrintPrompt): Partial<PatchingTableStyle> {
  return {
    typePt: Number(prompt.typePt),
    rowHeightIn: Number(prompt.rowHeightIn),
    cellPaddingIn: Number(prompt.cellPaddingIn),
    marginIn: Number(prompt.marginIn),
    headerIn: Number(prompt.headerIn),
    footerIn: Number(prompt.footerIn),
  };
}

export function scopeFromPrompt(prompt: PrintPrompt): PrintScope {
  if (prompt.kind === "all") {
    return { kind: "all" };
  }
  return { kind: "range", from: Number(prompt.from), to: Number(prompt.to) };
}

/** A page range as typed: its pages, or why Issue would refuse it (the same checks as parsePrintScope). */
export function typedRange(prompt: Pick<PrintPrompt, "from" | "to" | "pageCount">): { from: number; to: number } | "blank" | "reversed" | "past" {
  if (prompt.from.trim() === "" || prompt.to.trim() === "") return "blank";
  const from = Number(prompt.from);
  const to = Number(prompt.to);
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < 1) return "blank";
  if (from > to) return "reversed";
  if (to > prompt.pageCount) return "past";
  return { from, to };
}

export function previewIssueCount(prompt: PrintPrompt): number {
  if (prompt.kind === "all") {
    return prompt.pageCount;
  }
  const range = typedRange(prompt);
  return typeof range === "string" ? 0 : range.to - range.from + 1;
}

/** The set's paper, read only: every page prints on the Project panel's Paper pick. */
function paperHtml(prompt: PrintPrompt): string {
  const paper = prompt.paper ?? "arch-d";
  const note = paper === "half" ? "" : `<p class="print-paper-note" data-print-paper-note>Arch D prints each 11x17 Page larger. The title block gives each plan's true scale on Arch D.</p>`;
  return `<div class="p-row"><span class="p-label">Paper</span>
              <span class="print-paper-value" data-print-paper="${paper}" title="Change it in the Project panel">${paper === "half" ? "11x17" : "Arch D, 11x17 scaled up"}, from the Project panel</span>
            </div>${note}`;
}

/** Advanced stays open across a repaint once he has opened it. */
let advancedOpen = false;

const STYLE_FIELDS: readonly { attr: string; key: keyof PrintPrompt; label: string; unit: string; min: number; max: number; step: number }[] = [
  { attr: "data-print-type", key: "typePt", label: "Type size", unit: "pt", min: 8, max: 18, step: 0.5 },
  { attr: "data-print-row", key: "rowHeightIn", label: "Row height", unit: "in", min: 0.28, max: 1.6, step: 0.01 },
  { attr: "data-print-pad", key: "cellPaddingIn", label: "Cell padding", unit: "in", min: 0.03, max: 0.2, step: 0.01 },
  { attr: "data-print-margin", key: "marginIn", label: "Margins", unit: "in", min: 0.18, max: 1.2, step: 0.01 },
  { attr: "data-print-header", key: "headerIn", label: "Header", unit: "in", min: 0.32, max: 1.2, step: 0.01 },
  { attr: "data-print-footer", key: "footerIn", label: "Footer", unit: "in", min: 0.14, max: 1, step: 0.01 },
];

function previewLine(prompt: PrintPrompt): string {
  const count = previewIssueCount(prompt);
  if (prompt.pageCount === 0) {
    if ((prompt.drafts ?? []).length > 0) return "Every Page is a draft. Put one in the set to issue.";
    return "This Project has no Pages to Issue.";
  }
  if (prompt.kind === "range") {
    // UI audit 39: a page number alone does not say which Sheet it is, so the line names them first,
    // and says what to type when Issue would refuse. Short enough to sit beside Cancel at 400 px.
    const range = typedRange(prompt);
    const n = prompt.pageCount;
    if (range === "blank" || range === "past") return n === 1 ? "Type 1 in both boxes." : `Type pages from 1 to ${n}.`;
    if (range === "reversed") return "Type the lower page first.";
    const first = prompt.numbers?.[range.from - 1];
    const last = prompt.numbers?.[range.to - 1];
    if (first) return `${first}${last && last !== first ? ` to ${last}` : ""}: ${sheetCountOnPaper(count, prompt.paper)}.${attachedLine(prompt)}`;
  }
  return `${sheetCountOnPaper(count, prompt.paper)} in one PDF.${attachedLine(prompt)}`;
}

/** " Then 2 attached PDFs, 7 pages.": the whole set carries the Drawing List's Attached PDFs at its end; a page range does not. */
export function attachedLine(prompt: Pick<PrintPrompt, "attached" | "kind">): string {
  const list = prompt.attached ?? [];
  if (list.length === 0) return "";
  const pages = list.reduce((sum, item) => sum + item.pages, 0);
  const what = `${list.length === 1 ? "1 attached PDF" : `${list.length} attached PDFs`}, ${pages} page${pages === 1 ? "" : "s"}`;
  return prompt.kind === "all" ? ` Then ${what}.` : ` A page range leaves out the ${what}.`;
}

/**
 * Issue, on the one dialog pattern: 12/600 title with a close button, a muted
 * line under it, then a segmented Pages toggle (Whole set / Page range) over
 * a From, to row that stays put and greys out for the whole set, as Acrobat's
 * Print dialog keeps its Pages box (a row that came and went moved the whole
 * centered dialog up and down), the
 * Patching table style behind an Advanced disclosure, and a footer with the
 * page count on the left and Cancel then Issue PDF on the right.
 */
export function renderPrintDialogHtml(prompt: PrintPrompt, busy = false): string {
  const disabled = busy ? "disabled" : "";
  const range = prompt.kind === "range";
  const seg = (kind: "all" | "range", label: string): string =>
    `<label class="p-seg-item"><input data-print-kind="${kind}" type="radio" name="print-scope" ${prompt.kind === kind ? "checked" : ""} ${disabled} /><span>${label}</span></label>`;
  const styleRows = STYLE_FIELDS.map(
    (field) => `
              <label class="p-row"><span class="p-label">${field.label}</span>
                <span class="p-field has-unit"><input class="p-input" ${field.attr} type="text" data-kind="number" data-min="${field.min}" data-max="${field.max}" data-step="${field.step}" inputmode="decimal" value="${escapeAttr(String(prompt[field.key]))}" ${disabled} /><span class="pp-unit">${field.unit}</span></span>
              </label>`,
  ).join("");
  const checks = checksHtml(prompt, disabled);
  const footer = prompt.error
    ? `<p class="field-error p-foot-note" data-print-error>${escapeAttr(prompt.error)}</p>`
    : `<p class="print-preview p-foot-note" data-print-preview>${escapeAttr(previewLine(prompt))}</p>`;
  return `
    <div class="dialog-backdrop" data-print-dialog data-page-count="${prompt.pageCount}" data-page-numbers="${escapeAttr((prompt.numbers ?? []).join(" "))}" data-lockable-at="${(prompt.lockableAt ?? []).map((on) => (on ? "1" : "0")).join("")}">
      <div class="dialog print-dialog" role="dialog" aria-modal="true" aria-labelledby="print-set-title" tabindex="-1">
        <div class="dialog-head">
          <h2 id="print-set-title">Issue Revision</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-print-cancel aria-label="Close" ${disabled}><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
        </div>
        <p class="dialog-sub">Makes the final PDF to send out, and marks each Page with the revision and date.</p>
        ${checksJumpHtml(checks)}
        <form id="print-set-form" novalidate>
          <div class="print-body">
            <div class="p-row"><span class="p-label" id="print-pages-label">Pages</span>
              <div class="p-seg" role="radiogroup" aria-labelledby="print-pages-label">${seg("all", "Whole set")}${seg("range", "Page range")}</div>
            </div>
            ${paperHtml(prompt)}
            <div class="p-row print-range"><span class="p-label">From, to</span>
              <span class="pp-pair">
                <input class="p-input" data-print-from type="text" data-kind="whole" data-min="1" data-step="1" inputmode="numeric" aria-label="From page" value="${escapeAttr(range ? prompt.from : "1")}" ${!range || busy ? "disabled" : ""} />
                <input class="p-input" data-print-to type="text" data-kind="whole" data-min="1" data-step="1" inputmode="numeric" aria-label="To page" value="${escapeAttr(range ? prompt.to : String(prompt.pageCount))}" ${!range || busy ? "disabled" : ""} />
              </span>
            </div>
            ${range ? "" : `<p class="p-note print-range-hint" data-print-range-hint>Pick Page range to choose pages.</p>`}
          </div>
          ${draftsHtml(prompt)}
          ${prompt.revNumber !== undefined ? recordHtml(prompt as RecordFields, disabled, prompt.pastClouds, prompt.fileStem, prompt.newClouds) : ""}
          ${lockOutHtml(prompt, disabled)}
          ${checks}
          <details class="print-advanced p-disclosure" ${advancedOpen ? "open" : ""}>
            <summary>Advanced</summary>
            <div class="print-style"><p class="p-group">Patching table</p>${styleRows}</div>
          </details>
          <div class="print-footer dialog-foot">
            ${footer}
            <div class="dialog-actions">
              <button type="button" class="secondary" data-print-cancel ${disabled}>Cancel</button>
              <button type="submit" data-print-confirm ${busy || prompt.pageCount === 0 ? "disabled" : ""}>${busyLabelHtml("Issue PDF", "Issuing…", busy)}</button>
            </div>
          </div>
        </form>
      </div>
    </div>`;
}

/**
 * Every check before issuing, in one list under the revision fields (polish plan item 9: three blocks of warnings sat
 * above, between and below the fields, and read like a report). One group per kind, each line with its fix; a list
 * that empties (Land all, the printed check) only moves what is under it, never the fields he is typing in.
 */
function checksHtml(prompt: PrintPrompt, disabled: string): string {
  const groups = [setHtml(prompt), printedHtml(prompt, disabled), overflowHtml(prompt), unprintableHtml(prompt), networkHtml(prompt), panelsHtml(prompt), tbdHtml(prompt), linksHtml(prompt), typicalGapsHtml(prompt)].filter((html) => html.trim());
  return groups.length ? `<div class="print-checks" data-print-checks>${groups.join("")}</div>` : "";
}

/**
 * The warnings sit under the revision fields, and on a short window they start under the footer (#721, Grok at
 * 1279x712). One line at the top says how many things to check and takes him there.
 */
export function checksJumpHtml(checks: string): string {
  // Only the alerts count: numbers a Typical may skip, and drafts left out, are facts and not things to check.
  const alerts = checks.split(/(?=<(?:div|details) class="print-warn)/).filter((part) => /^<\w+ class="print-warn[^>]*role="alert"/.test(part));
  if (alerts.length === 0) return "";
  const things = Math.max(1, (alerts.join("").match(/<li\b/g) ?? []).length);
  return `<p class="print-checks-jump"><button type="button" class="p-link" data-print-jump-to-checks>${things === 1 ? "1 thing" : `${things} things`} to check before you issue</button></p>`;
}

/** "Lock the pages that went out" (slice 13, page-states.md): off by default, ruling 2026-10-06. */
export function lockOutHtml(prompt: Pick<PrintPrompt, "lockOut" | "lockable"> & Partial<Pick<PrintPrompt, "kind" | "from" | "to" | "pageCount" | "lockableAt">>, disabled = ""): string {
  if ((prompt.lockable ?? 0) === 0) return "";
  const n = lockCount(prompt);
  return `
    <div class="print-lock-out" ${n === 0 ? "hidden" : ""}>
      <label class="p-row p-check"><input type="checkbox" data-print-lock-out ${prompt.lockOut ? "checked" : ""} ${disabled} /><span data-print-lock-words>${lockWords(n)}</span></label>
      <p class="p-note">${LOCK_NOTE}</p>
    </div>`;
}

/**
 * The Lock row's words (polish 5, by docs/ui/writing-rules.md). "The pages Plot draws that go out" named neither
 * the pages nor what ticking does. "Made by Plot" is the name on those pages' own card, and "in this PDF" is the
 * range being issued. UI audit 39 still holds: the count is the range's own, and one page reads as one.
 */
export function lockWords(n: number): string {
  return n === 1 ? "Lock the page made by Plot in this PDF" : `Lock the ${n} pages made by Plot in this PDF`;
}

export const LOCK_NOTE = "A locked page prints as it is now, even when the job changes later. Its page card says when it is out of date, and Update redraws it. Pages you drew don't lock.";

/** UI audit 39: a page range locks only its own pages, so the Lock row counts only those. */
export function lockCount(prompt: Pick<PrintPrompt, "lockable"> & Partial<Pick<PrintPrompt, "kind" | "from" | "to" | "pageCount" | "lockableAt">>): number {
  if (prompt.kind !== "range" || prompt.from === undefined || prompt.to === undefined || prompt.pageCount === undefined || !prompt.lockableAt) return prompt.lockable ?? 0;
  const range = typedRange({ from: prompt.from, to: prompt.to, pageCount: prompt.pageCount });
  if (typeof range === "string") return prompt.lockable ?? 0;
  return prompt.lockableAt.slice(range.from - 1, range.to).filter(Boolean).length;
}

function readFields(root: ParentNode): Partial<PrintPrompt> {
  const read = (selector: string): string | undefined => {
    const field = root.querySelector(selector);
    return field instanceof HTMLInputElement ? field.value : undefined;
  };
  const patch: Record<string, string> = {};
  // Whole set greys the range at 1 to the last page; those are not his.
  const typed = (selector: string): string | undefined => (root.querySelector<HTMLInputElement>(selector)?.disabled ? undefined : read(selector));
  const from = typed("[data-print-from]");
  const to = typed("[data-print-to]");
  if (from !== undefined) patch.from = from;
  if (to !== undefined) patch.to = to;
  for (const field of STYLE_FIELDS) {
    const value = read(`[${field.attr}]`);
    if (value !== undefined) patch[field.key] = value;
  }
  const lock = root.querySelector("[data-print-lock-out]");
  const lockOut = lock instanceof HTMLInputElement ? { lockOut: lock.checked } : {};
  return { ...patch, ...readRecordFields(root), ...lockOut } as Partial<PrintPrompt>;
}

/**
 * Typing never repaints: a repaint would drop focus and could eat the click on
 * Issue PDF. The fields are read once, on Issue. The page count updates in
 * place while he types.
 */
export function bindPrintDialog(input: {
  root: ParentNode;
  onChange: (patch: Partial<PrintPrompt>) => void;
  onConfirm: () => void;
  onCancel: () => void;
}): void {
  const dialog = input.root.querySelector("[data-print-dialog]");
  const form = input.root.querySelector("#print-set-form");
  if (!dialog || !form) {
    return;
  }
  const kind = (): "all" | "range" =>
    dialog.querySelector<HTMLInputElement>('[data-print-kind="range"]')?.checked ? "range" : "all";
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    input.onChange({ ...readFields(dialog), kind: kind() });
    input.onConfirm();
  });
  dialog.querySelectorAll("[data-print-cancel]").forEach((button) => button.addEventListener("click", () => input.onCancel()));
  dialog.querySelectorAll<HTMLElement>("[data-print-show]").forEach((button) =>
    button.addEventListener("click", () => {
      input.onCancel();
      showTitleField.peek()?.(button.dataset.printShow ?? "", button.dataset.printField ?? "");
    }),
  );
  dialog.querySelectorAll<HTMLElement>("[data-print-sheet]").forEach((button) =>
    button.addEventListener("click", () => {
      input.onCancel();
      // A home run's warning picks the run too, so its To field is in the panel (bughunt 36).
      showIssueSheet.peek()?.(button.dataset.printSheet ?? "", pickOf(button.dataset.printPick), button.dataset.printHint);
    }),
  );
  dialog.querySelectorAll<HTMLElement>("[data-print-network]").forEach((button) =>
    button.addEventListener("click", () => {
      input.onCancel();
      showPatchingRow.peek()?.(button.dataset.printNetwork ?? "");
    }),
  );
  dialog.querySelectorAll<HTMLElement>("[data-print-tbd], [data-print-device]").forEach((button) =>
    button.addEventListener("click", () => {
      input.onCancel();
      showTbdDevice.peek()?.(button.dataset.printTbd ?? button.dataset.printDevice ?? "");
    }),
  );
  dialog.querySelector<HTMLElement>("[data-print-put-in]")?.addEventListener("click", (event) => {
    const button = event.currentTarget as HTMLElement;
    input.onChange(readFields(dialog));
    putInRevisionNow.peek()?.(button.dataset.printPutIn ?? "", (button.dataset.printNumbers ?? "").split(",").filter(Boolean));
  });
  dialog.querySelector<HTMLElement>("[data-print-clouds-set]")?.addEventListener("click", () => {
    const fields = readFields(dialog);
    input.onChange(fields);
    setPastCloudsNow.peek()?.(dialog.querySelector<HTMLInputElement>("[data-print-rev-number]")?.value ?? "");
  });
  dialog.querySelector<HTMLElement>("[data-print-check]")?.addEventListener("click", () => {
    input.onChange(readFields(dialog));
    checkPrintedNow.peek()?.();
  });
  dialog.querySelectorAll<HTMLElement>("[data-print-land-all]").forEach((button) =>
    button.addEventListener("click", () => {
      input.onChange(readFields(dialog));
      landAllNow.peek()?.(button.dataset.printLandAll ?? "");
    }),
  );
  dialog.querySelector<HTMLElement>("[data-print-clouds-new]")?.addEventListener("click", () => {
    input.onChange(readFields(dialog));
    cloudNewDevicesNow.peek()?.(dialog.querySelector<HTMLInputElement>("[data-print-rev-number]")?.value ?? "");
  });
  dialog.querySelector<HTMLElement>("[data-print-clouds-off]")?.addEventListener("click", () => {
    input.onChange(readFields(dialog));
    removePastCloudsNow.peek()?.();
  });
  dialog.querySelector<HTMLElement>("[data-print-renumber-typicals]")?.addEventListener("click", () => {
    input.onChange(readFields(dialog));
    renumberTypicalsNow.peek()?.();
  });
  bindRecordToggle(dialog);
  dialog.querySelector<HTMLElement>("[data-print-jump-to-checks]")?.addEventListener("click", () => {
    const checks = dialog.querySelector<HTMLElement>("[data-print-checks]");
    checks?.scrollIntoView({ block: "start", behavior: "smooth" });
  });
  const box = dialog.querySelector<HTMLElement>(".dialog");
  if (box && !box.contains(document.activeElement)) {
    // Opening (focus still on what opened it): the first field takes the caret,
    // as in every dialog. A repaint (focus lost to the page) keeps the box.
    const opening = document.activeElement instanceof HTMLElement && document.activeElement !== document.body && document.activeElement.isConnected;
    (opening ? initialFocusOf(box) ?? box : box).focus({ preventScroll: true });
  }
  dialog.addEventListener("keydown", (event) => {
    if ((event as KeyboardEvent).key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      input.onCancel();
    }
  });
  dialog.querySelector<HTMLDetailsElement>(".print-advanced")?.addEventListener("toggle", (event) => {
    advancedOpen = (event.currentTarget as HTMLDetailsElement).open;
  });
  const paper = (dialog.querySelector<HTMLElement>("[data-print-paper]")?.dataset.printPaper ?? "arch-d") as PrintPaper;
  dialog.querySelectorAll<HTMLInputElement>("[data-print-kind]").forEach((radio) => {
    radio.addEventListener("change", () => {
      if (radio.checked) {
        input.onChange({ ...readFields(dialog), kind: kind() });
      }
    });
  });
  const preview = dialog.querySelector<HTMLElement>("[data-print-preview]");
  const numbers = (dialog.getAttribute("data-page-numbers") ?? "").split(" ").filter(Boolean);
  const lockableAt = [...(dialog.getAttribute("data-lockable-at") ?? "")].map((flag) => flag === "1");
  const base = { pageCount: Number(dialog.getAttribute("data-page-count") ?? "0"), numbers, lockableAt, lockable: lockableAt.filter(Boolean).length };
  const lockRow = dialog.querySelector<HTMLElement>(".print-lock-out");
  const lockText = dialog.querySelector<HTMLElement>("[data-print-lock-words]");
  dialog.querySelectorAll<HTMLInputElement>("[data-print-from], [data-print-to]").forEach((field) => {
    field.addEventListener("input", () => {
      const now = { ...(readFields(dialog) as PrintPrompt), ...base, kind: kind(), paper, error: "" };
      if (preview) preview.textContent = previewLine(now);
      // The Lock row counts the pages in the range as you type (UI audit 39).
      const n = lockCount(now);
      if (lockRow) lockRow.hidden = n === 0;
      if (lockText) lockText.textContent = lockWords(n);
    });
  });
}
