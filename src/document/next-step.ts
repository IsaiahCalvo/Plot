import type { Sheet } from "./sheet.ts";

/**
 * The one next step of a new job, in the order a set gets made: floor plan,
 * scale, Devices, the main closet, its tag on the plan, the cables landed, the
 * site address, Issue. A first-job walk (2026-11-09) found
 * nothing on screen said what came next until the Issue box listed what was
 * missing. Plan-and-design tools that sell a straight line from plan to
 * hand-over (System Surveyor, CCTV Design Tool) name the step the same way.
 */

export type NextStepKind = "plan" | "scale" | "devices" | "typical" | "closet" | "spot" | "land" | "panel" | "zone" | "amp" | "master" | "lens" | "address" | "issue";

export type NextStep = {
  readonly kind: NextStepKind;
  /** The button's words. */
  readonly label: string;
  /** Why, in one short line. */
  readonly why: string;
  /** The Sheet the step happens on, when it is not job-wide. */
  readonly sheetId?: string;
  /** The card's first word when it is not "Next": the last step is done and the card only says so. */
  readonly word?: string;
};

export type NextStepHost = {
  readonly sheets: readonly Sheet[];
  readonly deviceCount: number;
  readonly closetCount: number;
  /** Doors with no port because their access panel is full, and that panel's tag. Left out or 0, the step is skipped. */
  readonly doorsWithNoPort?: number;
  readonly fullPanel?: string;
  /** Devices of one kind on one Sheet with no Typical, their own or their Block's (ten "Door" Blocks). Left out or empty, the step is skipped. */
  readonly noTypical?: { readonly sheetId: string; readonly deviceIds: readonly string[]; readonly kindWord: string };
  /** Doors that land on an access panel, on a job with no access panel. Left out or 0, the step is skipped. */
  readonly doorsWithNoPanel?: number;
  /**
   * Doors Plot can give a port by placing panels itself (panel-layout/place-panels.ts): how many, the closets, and the
   * full panels' tags when that is why. Left out, the two hand steps above stand (a job with no closet).
   */
  readonly panelsToPlace?: { readonly doors: number; readonly closets: readonly string[]; readonly full: readonly string[] };
  /** Paging speakers with no Zone typed, on one Sheet. Left out or empty, the step is skipped. */
  readonly speakersWithNoZone?: { readonly sheetId: string; readonly deviceIds: readonly string[] };
  /**
   * What Plot can set up itself (systems/place-amps.ts): speakers it gives a zone, amplifiers and a PA head end it adds,
   * and the closets they go in. Left out, the two hand steps stand.
   */
  readonly pagingToPlace?: { readonly speakers: number; readonly zones: number; readonly amps: number; readonly head: boolean; readonly feeds: number; readonly closets: readonly string[] };
  /** Speakers whose Tap has no watts Plot can read, on one Sheet: no amplifier can be sized for their zones. */
  readonly speakersWithNoTap?: { readonly sheetId: string; readonly deviceIds: readonly string[] };
  /** Speakers on a 70 V or 25 V line, on a job with no amplifier. Left out or 0, the step is skipped. */
  readonly speakersWithNoAmp?: number;
  /** Wireless and wired clocks, on a job with no master clock. Left out or 0, the step is skipped. */
  readonly clocksWithNoMaster?: number;
  /** LENS strobes and lockdown buttons, on a job with no LENS head end. Left out or 0, the step is skipped. */
  readonly lensWithNoHead?: number;
  /** The open Sheet, when it is a plan Sheet with no floor plan and no Device on it (a second floor just added). */
  readonly barePlanHere?: string;
  /** The open Sheet. When it needs a step the job needs too (a scale), the card names it, not the first such Sheet. */
  readonly openSheetId?: string;
  /** A closet shown on no plan, on a job with no home run drawn: cables have nothing to measure to. Left out, the step is skipped. */
  readonly closetOffPlan?: string;
  /** A plan whose cables print no length: it shows no home run and no tag for their closet. Left out, the step is skipped. */
  readonly closetOffSheet?: { readonly closet: string; readonly sheetId: string; readonly number: string };
  /** Data cables with no far end that Land all can land, and the switch they go on. Left out or 0, the step is skipped. */
  readonly cablesToLand?: number;
  readonly landOn?: string;
  /** False when no Sheet has a site or an address typed. Left out, the step is skipped. */
  readonly hasAddress?: boolean;
  /**
   * The last issue, when the set has gone out: its number, and whether the Devices or the Sheets in the set
   * differ from what it kept. `changed` left out, the issue kept no record to tell by (an older job file).
   */
  readonly lastIssue?: { readonly number: string; readonly changed?: boolean };
};

/** "MDF", "MDF and IDF 1", "MDF, IDF 1 and IDF 2". */
function wordsAnd(list: readonly string[]): string {
  return list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

export function nextStep(host: NextStepHost): NextStep | null {
  const plans = host.sheets.filter((sheet) => sheet.kind === "plan");
  if (plans.length === 0) return null;
  const bare = plans.find((sheet) => sheet.id === host.openSheetId && !sheet.viewport.underlay)
    ?? plans.find((sheet) => !sheet.viewport.underlay);
  if (bare && plans.every((sheet) => !sheet.viewport.underlay)) {
    return { kind: "plan", label: "Place the floor plan", why: "The architect's PDF, CAD file or picture.", sheetId: bare.id };
  }
  // A second floor added later (2026-11-09): the card on its blank Sheet said "Issue the set".
  if (host.barePlanHere && plans.some((sheet) => sheet.id === host.barePlanHere && !sheet.viewport.underlay)) {
    return { kind: "plan", label: "Place this floor's plan", why: "The architect's PDF, CAD file or picture.", sheetId: host.barePlanHere };
  }
  // On B04 with B03 and B04 both unscaled, the card said "Set the scale on B03" (Plot #541): the open one goes first.
  const needsScale = (sheet: Sheet) => Boolean(sheet.viewport.underlay) && !sheet.viewport.drawingScale?.trim();
  const active = host.sheets.find((sheet) => sheet.id === host.openSheetId);
  const unscaled = active ? (active.kind === "plan" && needsScale(active) ? active : undefined) : plans.find(needsScale);
  if (unscaled) {
    return { kind: "scale", label: "Set the scale", why: "Click two points and type the real length between them.", sheetId: unscaled.id };
  }
  if (host.deviceCount === 0) {
    // Named and opened on its plan: on the Cover the card said "click the plan" with no plan to click (KAL-798).
    // The plan he is on goes first: B02 with its scale just set said "Place Blocks on B01".
    const plan = plans.find((sheet) => sheet.id === host.openSheetId && sheet.viewport.underlay) ?? plans.find((sheet) => sheet.viewport.underlay) ?? plans[0]!;
    return { kind: "devices", label: "Place Blocks", why: "Pick one in Blocks on the left, then click the plan.", sheetId: plan.id };
  }
  // A door job from blank (2026-11-09): ten "Door" Blocks bring no Typical, so no parts, cable or detail, and the
  // card went on to Issue, which said "7 facts missing" in one folded line.
  if (host.noTypical && host.noTypical.deviceIds.length > 0) {
    const n = host.noTypical.deviceIds.length;
    return { kind: "typical", label: `Pick a Typical for ${n === 1 ? `the ${host.noTypical.kindWord}` : `${n} ${host.noTypical.kindWord}s`}`, why: `A Typical gives ${n === 1 ? "it its" : "them their"} parts, cable and detail. Press here, then choose one in the Typical row.`, sheetId: host.noTypical.sheetId };
  }
  if (host.closetCount === 0) {
    return { kind: "closet", label: "Add the main closet", why: "Cables run to it, and Plot draws the riser from it." };
  }
  // A third new-job walk (2026-11-09): from the closet the card went to Issue, and the Issue box then listed
  // cables with no length (the closet was on no plan) and six cables with no far end.
  if (host.closetOffPlan) {
    return { kind: "spot", label: `Show ${host.closetOffPlan} on the plan`, why: "Click its room. Cable lengths measure to it." };
  }
  if (host.closetOffSheet) {
    const { closet, number, sheetId } = host.closetOffSheet;
    return { kind: "spot", label: `Show ${closet} on ${number}`, why: `Cables on ${number} have nothing to measure to. Click where they leave for it, or draw a home run.`, sheetId };
  }
  if (host.panelsToPlace && host.panelsToPlace.doors > 0) {
    // One press places them (KAL-1008): he used to drop each one by hand, and the first took every closet's doors.
    // Before the cables: a new panel brings one of its own, so one landing covers them all.
    const { doors, closets, full } = host.panelsToPlace;
    const where = closets.length > 3 ? `one in each of ${closets.length} closets` : `one ${closets.length > 1 ? "each " : ""}in ${wordsAnd(closets)}`;
    const many = closets.length > 1;
    const why = full.length > 0
      ? `${full.length > 3 ? `${full.length} panels are` : `${wordsAnd(full)} ${full.length === 1 ? "is" : "are"}`} full. Plot adds ${where}.`
      : `Plot puts ${where}, by ${many ? "each" : "the"} closet's tag. ${many ? "Each door lands in its own closet." : "The doors land on its ports."}`;
    return { kind: "panel", label: `${full.length > 0 ? "Add" : "Place"} ${many ? "panels" : "a panel"} for ${doors} ${doors === 1 ? "door" : "doors"}`, why };
  }
  if ((host.cablesToLand ?? 0) > 0) {
    const n = host.cablesToLand!;
    return { kind: "land", label: `Land ${n} ${n === 1 ? "cable" : "cables"}${host.landOn ? ` on ${host.landOn}` : ""}`, why: "Each takes a switch port on the Patching Schedule." };
  }
  if ((host.doorsWithNoPanel ?? 0) > 0) {
    const n = host.doorsWithNoPanel!;
    return { kind: "panel", label: `Add an access panel for ${n} ${n === 1 ? "door" : "doors"}`, why: "Click the plan by its closet to drop one. The doors land on its ports." };
  }
  // Doors added later (a new floor in week two, 2026-11-09) landed on a full panel, and only the Issue box said so.
  if ((host.doorsWithNoPort ?? 0) > 0) {
    const n = host.doorsWithNoPort!;
    return { kind: "panel", label: `Add a panel for ${n} ${n === 1 ? "door" : "doors"}`, why: `${host.fullPanel ? `${host.fullPanel} is full` : "The panel is full"}. Click the plan to drop another Access panel, or use a bigger controller.` };
  }
  // A paging job (2026-11-10): three speakers dropped on a plan, and the card went to Issue, which then said
  // "a speaker in no zone hears no page". With zones typed and no amplifier, Issue said to feed each zone.
  if (host.pagingToPlace) {
    // One press does both (KAL-1013): he used to type a zone on each speaker and drop each amplifier by hand.
    const { speakers, zones, amps, head, feeds, closets } = host.pagingToPlace;
    const gear = [...(head ? ["a PA head end"] : []), ...(amps > 0 ? [amps === 1 ? "an amplifier" : `${amps} amplifiers`] : [])];
    const where = closets.length > 3 ? `${closets.length} closets` : wordsAnd(closets);
    const zoned = speakers > 0 ? `Plot puts ${speakers === 1 ? "it" : "them"} in ${zones === 1 ? "one zone" : `${zones} zones`} by closet and room.` : "";
    const added = gear.length > 0 ? `${zoned ? "It adds" : "Plot adds"} ${wordsAnd(gear)} in ${where}.` : feeds > 0 ? `${zoned ? "The zones go" : "Plot puts the zones"} on the free amplifier channels you have.` : "";
    const label = speakers > 0
      ? `Give ${speakers === 1 ? "the speaker" : `${speakers} speakers`} ${speakers === 1 ? "a zone" : "zones"}${gear.length > 0 ? " and power" : ""}`
      : gear.length > 0 ? `Add ${amps > 0 ? (amps === 1 ? "an amplifier" : `${amps} amplifiers`) : "a PA head end"} for the speakers` : "Put the zones on your amplifiers";
    return { kind: amps > 0 && speakers === 0 ? "amp" : "zone", label, why: [zoned, added].filter(Boolean).join(" ") };
  }
  if (host.speakersWithNoTap && host.speakersWithNoTap.deviceIds.length > 0) {
    const n = host.speakersWithNoTap.deviceIds.length;
    return { kind: "zone", label: `Type the tap for ${n === 1 ? "the speaker" : `${n} speakers`}`, why: `Plot doesn't know ${n === 1 ? "this speaker's" : "these speakers'"} watts, and needs them to pick an amplifier. Press here, then type the setting from the maker's sheet in the Tap row, like "2 W @ 25 V".`, sheetId: host.speakersWithNoTap.sheetId };
  }
  if (host.speakersWithNoZone && host.speakersWithNoZone.deviceIds.length > 0) {
    const n = host.speakersWithNoZone.deviceIds.length;
    return { kind: "zone", label: `Give ${n === 1 ? "the speaker" : `${n} speakers`} a Zone`, why: `A speaker in no zone hears no page. Press here, then type the zone in the panel, like "1 Halls".`, sheetId: host.speakersWithNoZone.sheetId };
  }
  if ((host.speakersWithNoAmp ?? 0) > 0) {
    const n = host.speakersWithNoAmp!;
    return { kind: "amp", label: `Add an amplifier for ${n} ${n === 1 ? "speaker" : "speakers"}`, why: "Click the plan by its closet to drop one, then type its zones in its Zone field." };
  }
  // Two wireless clocks on a plan (2026-11-10): Issue said "must fix: add a master clock", the card said Issue.
  if ((host.clocksWithNoMaster ?? 0) > 0) {
    const n = host.clocksWithNoMaster!;
    return { kind: "master", label: `Add a master clock for ${n} ${n === 1 ? "clock" : "clocks"}`, why: `${n === 1 ? "It takes its" : "They take their"} time from one. Click the plan by its closet to drop it.` };
  }
  if ((host.lensWithNoHead ?? 0) > 0) {
    const n = host.lensWithNoHead!;
    return { kind: "lens", label: `Add a LENS head end for ${n} ${n === 1 ? "Block" : "Blocks"}`, why: "Strobes and lockdown buttons land on it. Click the plan by its closet to drop one." };
  }
  // A second new-job walk (2026-11-09) went from the closet straight to Issue: the cover and
  // every title block printed with no site address, where SE-011's cover leads with it.
  if (host.hasAddress === false) {
    return { kind: "address", label: "Type the site address", why: "It prints on the cover and in every title block." };
  }
  // A fourth new-job walk (2026-11-10): the PDF was made and the card still said "Next: Issue the set". Gone
  // for good, the starter job (issued as revision 0) opened with no card at all. So the card says the set is
  // out while nothing has changed, and names the next issue once something has.
  if (host.lastIssue && host.lastIssue.changed === false) {
    return { kind: "issue", word: "Issued", label: `Revision ${host.lastIssue.number} is out`, why: "Change the job and this card names the next issue. Press to issue again." };
  }
  if (host.lastIssue?.changed) {
    return { kind: "issue", label: "Issue the changes", why: `The set has changed since revision ${host.lastIssue.number}. Issue checks it and offers a cloud for what is new.` };
  }
  return { kind: "issue", label: "Issue the set", why: "Plot checks the set, then makes the PDF." };
}

/** The control each step presses (bind-chrome.ts `data-forward`). */
export const NEXT_STEP_TARGET: Readonly<Record<NextStepKind, string>> = {
  // The bar's own file input: the card on the empty Viewport goes once a Block is on the Page, and this step went dead with it.
  plan: "[data-underlay-proxy]",
  scale: "[data-calibrate-start]",
  devices: '[data-left-panel="stencil"][aria-pressed="false"], [data-stencil-search]',
  // Pressed through its own slot (page-rail.ts `data-next-pick`): it picks the Devices so the Typical row is in the panel.
  typical: "",
  closet: '[data-left-panel="closets"][aria-pressed="false"], [data-cl-add]',
  spot: '[data-left-panel="closets"][aria-pressed="false"], [data-cl-spot]',
  land: '[data-left-panel="closets"][aria-pressed="false"], [data-link-land-all]',
  panel: '[data-left-panel="stencil"][aria-pressed="false"], [data-stencil-search]',
  // Pressed through the pick slot, as the Typical step is: the speakers are picked and the Zone row is in the panel.
  zone: "",
  amp: '[data-left-panel="stencil"][aria-pressed="false"], [data-stencil-search]',
  master: '[data-left-panel="stencil"][aria-pressed="false"], [data-stencil-search]',
  lens: '[data-left-panel="stencil"][aria-pressed="false"], [data-stencil-search]',
  // Pressed through the title block's own field (page-rail.ts `data-next-title-field`).
  address: "",
  issue: "#print-set",
};
