import { floorLabel, floorText, isBuildingFloor } from "./floor-label.ts";
import { isExistingCable } from "./cable-types.ts";
import { tagChangeText, tagsChangedSinceIssue, type TagChange } from "./cable-tag-changes.ts";
import { missingAttachments } from "./print-attachments.ts";
import { frontOf, type FrontMatter, type SetIssue } from "./front-matter.ts";
import type { Device } from "./device.ts";
import type { PlotDocument } from "./model.ts";
import { isLocked } from "./recipes/page-state.ts";
import { pageOutOfDate } from "./recipes/out-of-date.ts";
import { cablesInSet, type FrontHost } from "./front-data.ts";
import { legendIsEmpty, listOverflow } from "./front-layout.ts";
import { stacksOn } from "./device-fan.ts";
import { drawingScaleForSheet } from "./scale.ts";
import { scaleOffPrinted, type ScaleOffPrinted } from "./printed-check.ts";
import { planScaleOf, polylineToBox } from "./pathways.ts";
import { isInSet, setSheets, drawingNumber, viewportBoxInches, type PlotLike, type Sheet } from "./sheet.ts";
import { wallFieldPlan } from "./wall-fields/columns.ts";
import { unnamedNvr, unnamedNvrText } from "./wall-fields/gear.ts";
import { poeShortsIn, poeShortText, type PoeShort } from "./wall-fields/poe-ratings.ts";
import { enclosureOverfull, enclosureOverfullText, type EnclosureOverfull } from "./wall-fields/enclosure-fit.ts";
import { recorderShortfall, recorderShortfallText } from "./recorder-storage.ts";
import { wallClosetKeysOnSheet, WALL_FIELD_SECTION } from "./wall-fields/sheets.ts";
import { systemChecks, systemFindingText, type SystemFinding, type SystemHost } from "./systems/index.ts";
import { estimateOverText, EXTENDED_REACH_MAX_RUN_FT, estimatesOver, reachWords, runOverText, runsOverOn, type EstimateOver, type RunOver } from "./max-run.ts";
import { roomOf, type SetScheduleHost } from "./set-schedules/table.ts";
import { deviceSystem, isHeadEnd } from "./closet-homes.ts";
import { indoorOutside, indoorOutsideText, type IndoorOutside } from "./indoor-outdoor.ts";
import type { RiserHost } from "./riser/riser-model.ts";
import { noTypicalTags, SPEC_FACT_WORDS, specGaps, type SpecFact } from "./spec-facts.ts";
import { coverageGapsOn, coverageGapText, type CoverageGap } from "./range-checks.ts";
import { halfRemovedParts, strandedDoorParts, type DoorPartHost } from "./door-parts.ts";
import { STATUS_WORDS, statusOf } from "./device-status.ts";
import { bubblesOn, type BubbleHost } from "./tag-bubble.ts";
import { lockWordsClashes, lockWordsText, type LockWordsClash } from "./lock-checks.ts";
import { drawnPartClashes, drawnPartText, type DrawnPartClash } from "./drawn-part-checks.ts";
import { doubleControlledDoors, doubleDoorText, intercomModelClashes, modelClashText, type DoubleDoor, type ModelClash } from "./door-controller-checks.ts";
import { accessDoors, fireTypedClashes, type FireTypedClash } from "./set-schedules/access.ts";
import { readersBesideDoors } from "./door-schedule.ts";
import { deviceField } from "./device.ts";
import { SPOT_BY_OWNER } from "./set-check.ts";
import { cableRunsOf } from "./set-schedules/cable.ts";
import { alarmModuleRuns } from "./set-schedules/alarm-module-runs.ts";
import { isLayerHidden, type Layer, isDeviceHidden, statusLayerOf } from "./layers.ts";
import { geomBox } from "./shapes.ts";
import { textInkBoxes } from "./text-ink.ts";
import { blurryPlan, blurryPlanText } from "./picture-sharpness.ts";
import { notesFrameAsPrinted } from "./notes-fit.ts";
import { notesBackingBox } from "./print-notes.ts";
import { panelAtDoor, panelOffCloset } from "./panel-at-door.ts";
import { shownPlacement } from "./underlay-clip.ts";
import { closetSpotOn, closetSpotsOf, closetsOf } from "./links/types.ts";
import { floorToFloorOf } from "./cable-allowances.ts";
import { backboneFeet, backboneFeetKnown, backboneOffNts, closetOfLabel, closetPointOn, FLOOR_TO_FLOOR_FT, namesCloset } from "./set-schedules/route-estimate.ts";
import { closetPlanOf, UPLINK_COPPER_MAX_FT } from "./closet-actions.ts";
import { closetNameIn, sameBuilding } from "./closets.ts";
import { newFiberBackbones } from "./set-schedules/fiber-backbone.ts";
import { closetTagAwayText, closetTagsAway, type ClosetTagAway } from "./closet-tag-floor.ts";
import { portMoveText, portsMovedSinceIssue, type PortMove } from "./panel-layout/issued.ts";
import { camerasWithNoView, cablesWithNoEnd, titleLinesThatDiffer } from "./issue-better.ts";
import { noteRefProblems, noteRefProblemWords, type NoteRefHost, type NoteRefProblem } from "./note-refs.ts";
import { TIE_IN_PATHWAY } from "./systems/paging-tie-in.ts";
import { backboneRouteMisses, routeMissText, type RouteMiss } from "./backbone-route-check.ts";

/**
 * Gaps in the set that Issue lists before the PDF goes out, beside the title
 * block, network and TBD checks. Warnings, never a stop: an aerial can print
 * NTS on purpose. Each one names where to look.
 */
export type SetWarning =
  | { readonly kind: "unplaced"; readonly tags: readonly string[] }
  | { readonly kind: "noScale"; readonly sheetId: string; readonly number: string }
  /** A Drawing Scale more than a tenth off the scale the plan's PDF prints, as from a typo in Set scale (bughunt 35). */
  | { readonly kind: "scaleOffPlan"; readonly sheetId: string; readonly number: string; readonly off: ScaleOffPrinted }
  | { readonly kind: "noSystems"; readonly sheetId: string; readonly numbers: readonly string[] }
  /**
   * Devices whose Location (a schedule's Room) prints blank on a plan Plot cannot read rooms off: a picture
   * or a scan, with no room Zone under them (Hazlet walk T2). A PDF plan with its words is read at Issue.
   */
  | { readonly kind: "noRooms"; readonly sheetId: string; readonly number: string; readonly tags: readonly string[] }
  | { readonly kind: "listShort"; readonly sheets: number; readonly attached?: number; readonly words?: string }
  /** Devices moved to another floor's plan that still carry the old floor's tags: the move's toast offers Renumber for a few seconds only (hard walk 2026-11-10). */
  | { readonly kind: "otherFloorTag"; readonly sheetId: string; readonly number: string; readonly tags: readonly string[]; readonly floor: number; readonly from: number; readonly deviceId: string }
  /** Devices on one spot: the plan draws them side by side, so a quiet note, not a stop. */
  | { readonly kind: "sameSpot"; readonly sheetId: string; readonly number: string; readonly tags: readonly string[] }
  /** An AC12 hung at its door with no data cable: nothing carries it home to a switch (S21-3). */
  | { readonly kind: "doorPanelNoCable"; readonly deviceId: string; readonly tag: string; /** Placed in a room that is no closet, not at its door. */ readonly outside?: true }
  /** A match line runs through the Notes list, so it prints over the words. */
  | { readonly kind: "matchOverNotes"; readonly sheetId: string; readonly number: string }
  /** The Notes list prints over a picture plan (an aerial): its white backing hides part of the picture (Varisco B01, S21-11). */
  | { readonly kind: "notesOverPicture"; readonly sheetId: string; readonly number: string; readonly squareIn: number; readonly room: boolean }
  /** Devices under the Notes' words: the notes print over them, on white when a plan runs under them (Davion gap 9). */
  | { readonly kind: "devicesUnderNotes"; readonly sheetId: string; readonly number: string; readonly tags: readonly string[]; readonly deviceId: string }
  /** A Device's symbol under a Text box: the words and the symbol print through each other (Davion B01's closet label over its ACP, print read 2026-11-10). */
  | { readonly kind: "devicesUnderText"; readonly sheetId: string; readonly number: string; readonly tags: readonly string[]; readonly words: string; readonly deviceId: string }
  /** A match line says "SEE B02" and B02 is a draft the PDF leaves out (bughunt 13). */
  | { readonly kind: "matchDraft"; readonly sheetId: string; readonly number: string; readonly target: string }
  /** A plan Sheet with Devices and no floor plan: they print on blank paper (bughunt 13). Count 0: nothing on it at all (bughunt 26). */
  | { readonly kind: "noPlan"; readonly sheetId: string; readonly number: string; readonly count: number }
  /** The Legend Page in the set has nothing to list yet: it prints only its headings (tester A#16). */
  | { readonly kind: "emptyLegend"; readonly sheetId: string; readonly number: string }
  | { readonly kind: "schematicPlan"; readonly sheetId: string; readonly number: string; readonly count: number }
  /** A picture plan stretched past its pixels prints blurry (picture-sharpness.ts). */
  | { readonly kind: "blurryPlan"; readonly sheetId: string; readonly number: string; readonly ppi: number }
  /** A school-system check (LENS, paging, clocks): systems/index.ts. */
  | { readonly kind: "system"; readonly finding: SystemFinding }
  /** A routed cable longer than its cable allows (CAT 6 past 295 ft). Only on a scaled plan. */
  | { readonly kind: "runTooLong"; readonly sheetId: string; readonly number: string; readonly over: RunOver }
  /** A cable with no drawn route whose estimate is past its cable's limit (bughunt 21). */
  | { readonly kind: "estimateTooLong"; readonly sheetId: string; readonly deviceId: string; readonly over: EstimateOver }
  /** A cable rated for indoors only that runs between buildings (bughunt 23): indoor-outdoor.ts. */
  | { readonly kind: "indoorOutside"; readonly deviceId: string; readonly item: IndoorOutside }
  /** A fact Verkada's spec wants on each device's row that Plot has no source for (spec-facts.ts). */
  | { readonly kind: "specFact"; readonly fact: SpecFact; readonly tags: readonly string[] }
  /** Placed Devices with no Typical: no parts or wiring yet (blind test 01: three fire doors placed as bare D). */
  | { readonly kind: "noTypical"; readonly tags: readonly string[]; readonly deviceId?: string }
  /** Contacts and REXes on no reader door, with no cable of their own: nothing reaches them (door-parts.ts). */
  | { readonly kind: "doorPartAlone"; readonly tags: readonly string[]; readonly deviceId?: string }
  /** A contact or REX still New on a reader door whose reader is Remove: its cable went with the reader (bughunt 38). */
  | { readonly kind: "halfRemoved"; readonly deviceId: string; readonly part: string; readonly status: string; readonly reader: string }
  /** A wireless lock past every gateway's reach, or two aimed radios that can't see each other. Scaled plans only. */
  | { readonly kind: "coverage"; readonly sheetId: string; readonly number: string; readonly gap: CoverageGap }
  /** Tags past LONG_TAG_LETTERS on one Sheet: they print small and grow every bubble there (bughunt 5, finding 9). */
  | { readonly kind: "longTag"; readonly sheetId: string; readonly number: string; readonly tags: readonly string[]; readonly bubbles: boolean }
  /** A note's live reference ({sheet:riser}) that finds no page: it prints plain words (note-refs.ts). */
  | { readonly kind: "noteRef"; readonly problem: NoteRefProblem }
  /** A locked page the job has changed since (slice 13): it prints as he locked it (recipes/out-of-date.ts). */
  | { readonly kind: "outOfDate"; readonly sheetId: string; readonly number: string }
  /** A Typical's fire alarm words about the other kind of lock (lock-checks.ts): they print as written. */
  | { readonly kind: "lockWords"; readonly sheetId: string; readonly clash: LockWordsClash }
  /** A patched parts row names another product than the wiring drawing draws (St Leos gap 5b). */
  | { readonly kind: "drawnPart"; readonly clash: DrawnPartClash }
  /** A door's typed "Unlock on FA: Yes" on a fail-secure Typical: I01's Lock Type follows the door. */
  | { readonly kind: "fireTyped"; readonly clash: FireTypedClash }
  /** An Attached row whose PDF is gone from the job folder: its pages are left out (attachment-store.ts). */
  | { readonly kind: "attachmentMissing"; readonly title: string; readonly fileName: string }
  /** A Cable Type the set uses with no description, application or part number: its Legend row prints only its code (bughunt 33). */
  | { readonly kind: "blankCable"; readonly codes: readonly string[] }
  /** Cables on a Sheet with no home run, closet tag or closet gear to measure from: G04 prints no Length (UI audit 17). */
  | { readonly kind: "noLength"; readonly sheetId: string; readonly number: string; readonly tags: readonly string[]; readonly closets: readonly string[]; readonly deviceId: string; readonly noScale?: true; readonly hasPlan?: true; readonly otherFloor?: true; /** The job's floor height, feet: what a run climbs for each floor. */ readonly floorFt?: number; /** Every closet is on this floor's other plan (its drawing numbers): Plot can't measure from one plan to the other. */ readonly otherPlan?: string; /** The closet is on no plan yet: one warning for the job, `number` naming every Sheet. */ readonly noSpot?: true; /** TBD typed in Cable length: one warning for the job. */ readonly asked?: true }
  /** A closet marked verify in field: its cables print TBD for length, said once for the closet and not once a Sheet (Rahway). */
  | { readonly kind: "closetToVerify"; readonly closet: string; readonly closetId: string; readonly cables: number }
  /** Cables whose drawn home run ends at another closet than the one they land in, with no plan showing both: G04 counts only the drawn part (UI audit 18). */
  | { readonly kind: "otherCloset"; readonly sheetId: string; readonly number: string; readonly tags: readonly string[]; readonly end: string; readonly closet: string; readonly deviceId: string }
  /** A cable tag that changed since the set last went out: its label on site is wrong now (cable-tag-changes.ts). */
  | { readonly kind: "tagChanged"; readonly revision: string; readonly change: TagChange }
  /** Sheets in the set that no recorded revision lists: the Drawing List prints no X for them (Kent gap 12, Nov 9 audit X2). */
  | { readonly kind: "noRevision"; readonly revision: string; readonly numbers: readonly string[] }
  /** A door that lands on another panel port or lock output than the last issue sent it to (bughunt 38). */
  | { readonly kind: "portMoved"; readonly deviceId: string; readonly move: PortMove }
  /** Layers isolated on a plan (LAYISO): only the kept ones print. A reminder to Unisolate, not a stop. */
  | { readonly kind: "isolated"; readonly sheetId: string; readonly number: string; readonly kept: readonly string[] }
  /** Devices on a Layer hidden on their Sheet, or set to Don't print: no plan shows them, yet every schedule lists them (bughunt 25). */
  /** Two doors with one typed door number in one building (bughunt 29): I01 lists the number twice. `deviceId` is the later door's lead. */
  | { readonly kind: "sameDoor"; readonly door: string; readonly tags: readonly string[]; readonly deviceId: string }
  /** A Model that names another intercom than its Typical draws (a TD52 on A45's TD53): the BOM and the detail disagree. */
  | { readonly kind: "modelNotTypical"; readonly clash: ModelClash }
  /** A reader and an intercom on one door, each Typical buying the door's lock: its hardware is bought twice. */
  | { readonly kind: "twoControllers"; readonly item: DoubleDoor }
  /** Hardware far apart on one Sheet that names one door, as two readers both typed "Room 104": they merge into one door point (Davion gap 8). */
  | { readonly kind: "doorSpread"; readonly door: string; readonly sheetId: string; readonly number: string; readonly tags: readonly string[]; readonly feetApart: number | null; readonly deviceId: string }
  /** Readers at a Door Block whose Door field names other doors, so one opening prints as two or three doors (Lopatcong MS, KAL-686). */
  | { readonly kind: "readerByDoor"; readonly door: string; readonly tags: readonly string[]; readonly named: readonly string[]; readonly deviceId: string }
  /** A home run that ends away from its closet's tag on the same plan, as when the tag moved (bughunt 30): its cables measure to the run's end. */
  | { readonly kind: "runEndAway"; readonly sheetId: string; readonly number: string; readonly closet: string; readonly feet: number }
  /** A home run whose To names no closet in the job, as from a typo: its cables measure only to its end (bughunt 35). Blank `to`: it names none. */
  | { readonly kind: "runNoCloset"; readonly sheetId: string; readonly number: string; readonly to: string; readonly pathwayId: string }
  /** A closet's tag on a plan of another floor or building, as after its floor changed (bughunt 36). */
  | { readonly kind: "closetTagAway"; readonly sheetId: string; readonly away: ClosetTagAway }
  /** A copper (CAT) backbone longer than a copper channel runs, as a second IDF across a warehouse on Plot's default A1 (Davion, ClickUp rebuilds). */
  /** A closet whose wall is marked existing: its G Sheet prints only the equipment to fit, no layout (look pass 2, item 6). A reminder, never a stop. */
  | { readonly kind: "smallLockSupply"; readonly supplies: readonly { readonly tag: string; readonly closet: string; readonly locks: readonly string[] }[] }
  | { readonly kind: "wallNotSurveyed"; readonly closet: string; readonly number: string; readonly sheetId: string; /** The other closets in the same state: one line for them all (Adelphi's 30 panel rooms were 30 lines). */ readonly others?: readonly { readonly closet: string; readonly number: string }[] }
  /** A set-wide title block line that reads another way on a few Sheets (issue-better.ts): "Davion Inc." on 18 Sheets and "Davion" on 12. */
  | { readonly kind: "titleDiffers"; readonly field: string; readonly label: string; readonly most: string; readonly others: readonly string[]; readonly sheetId: string; readonly numbers: readonly string[] }
  /** Cameras on a plan that print no view: no lens picked, or never aimed (issue-better.ts). */
  | { readonly kind: "noView"; readonly sheetId: string; readonly number: string; readonly tags: readonly string[]; readonly deviceId: string }
  /** Cables whose Cable Schedule row prints a blank To (issue-better.ts). */
  | { readonly kind: "noFarEnd"; readonly tags: readonly string[]; readonly deviceId: string }
  /** A rack his choice made too small for the gear in it: the Rack Elevation draws units past its top (Rocket Sports gap 2). */
  | { readonly kind: "rackFull"; readonly closet: string; readonly used: number; readonly holds: number }
  /** More cables land on a switch than the open ports the site walk found on it (`gear set --open-ports`); `cables` equal to `open` is a note. */
  | { readonly kind: "switchFull"; readonly closet: string; readonly tag: string; readonly cables: number; readonly open: number }
  /** EDC's recorder with no model buys nothing (KAL-677): gear list said so, Issue and job check did not (blind test round 2 bug 5). */
  | { readonly kind: "nvrNoModel"; readonly closet: string; readonly tag: string }
  /** A switch, surge protector or injector whose port gives less power than its camera needs (poe-ratings.ts). */
  | { readonly kind: "poeShort"; readonly short: PoeShort }
  /** An outdoor enclosure whose boards don't fit its NEMA box (enclosure-fit.ts; Red Bank Marine Park bug 1). */
  | { readonly kind: "enclosureFull"; readonly item: EnclosureOverfull }
  /** The cameras record more than EDC's recorders hold (blind test 2, job 04 bug 2; recorder-storage.ts). */
  | { readonly kind: "nvrTooSmall"; readonly text: string }
  | { readonly kind: "copperBackbone"; readonly from: string; readonly to: string; readonly code: string; readonly feet: number; readonly existing?: true }
  /** Backbones EDC pulls that nothing measures: two buildings' closets no plan shows together (campus bughunt, Nov 17). */
  | { readonly kind: "fiberNotPlenum"; readonly code: string; readonly from: string; readonly to: string; readonly installation: string; readonly part: string | null }
  | { readonly kind: "backboneNoLength"; readonly lines: readonly { readonly from: string; readonly to: string; readonly oneBuilding?: true }[] }
  | { readonly kind: "alarmBusNoLength"; readonly runs: readonly { readonly module: string; readonly tag: string; readonly from: string; readonly to: string }[] }
  /**
   * A backbone between floors whose plans do not line up: Plot counts the rise alone, as if the closets stood one above
   * the other (KAL-612 fixes 102, blind test set 6 job 01 bug 2). Each closet's plan, to pin them with `sheet line-up`.
   */
  | { readonly kind: "backboneRiseOnly"; readonly lines: readonly { readonly from: string; readonly to: string; readonly feet: number; readonly fromSheet: string; readonly toSheet: string }[] }
  /** A backbone that takes no drawn route though one ends near its closets, as after a tag moved (backbone-route-check.ts). */
  | { readonly kind: "backboneRouteMiss"; readonly miss: RouteMiss }
  | { readonly kind: "offPlan"; readonly sheetId: string; readonly number: string; readonly layer: string; readonly noPrint: boolean; readonly tags: readonly string[]; readonly deviceId: string };

type Host = PlotLike & { readonly devices: readonly Device[] } & Partial<Omit<FrontHost, keyof PlotLike | "devices">>;

const LISTED = 5;
/** Tags longer than this print small and grow the Sheet's bubbles; Schneider's run 6 to 9 ("C-1-01", "LENS-1-01"). */
export const LONG_TAG_LETTERS = 16;
/** Linework a hand-drawn floor plan is made of. */
const DRAWN = new Set(["line", "polyline", "rectangle", "circle", "arc", "pen", "curve", "image"]);

/**
 * The first named Device that sits on a plan, so the line's Show me can take you to it (tester C#18: two of the
 * four checks had no Show me). Tags can repeat across Buildings; the first placed one is enough to start from.
 */
function firstPlaced(host: Host, tags: readonly string[]): { deviceId?: string } {
  for (const tag of tags) {
    const device = host.devices.find((item) => item.name === tag && item.placement.kind === "placed");
    if (device) return { deviceId: device.id };
  }
  return {};
}

export function setWarnings(host: Host): SetWarning[] {
  const out: SetWarning[] = [];
  // A Don't print Layer never reaches the plan, so the plan's own checks skip its Devices (ruling 2026-10-13).
  const layers = (host as { layers?: readonly Layer[] }).layers ?? [];
  const off = new Set(layers.filter((layer) => layer.noPrint === true).map((layer) => layer.id));
  const printed = off.size === 0 ? host.devices : host.devices.filter((device) => !off.has(device.layerId));
  const unplaced = host.devices
    // An unplaced Device whose Location says the owner picks the spot is on purpose (Daybright gap 4), as job check counts it.
    .filter((device) => device.placement.kind === "unplaced" && !SPOT_BY_OWNER.test(deviceField(device, "location")))
    .map((device) => device.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  // A job with no Device on any plan (a plan-less job, all on the schedules) is that way on purpose: no warning for
  // every panel (Morehead City PD, hub job 87 gap 3).
  if (unplaced.length > 0 && host.devices.some((device) => device.placement.kind === "placed")) out.push({ kind: "unplaced", tags: unplaced });
  const sheets = setSheets(host);
  for (const sheet of sheets) {
    // A plan he draws by hand (walls as lines) is a floor plan too; only bare paper warns.
    if (sheet.kind !== "plan" || sheet.viewport.underlay || sheet.shapes.some((shape) => DRAWN.has(shape.geom.kind))) continue;
    const count = host.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id).length;
    // A plan Sheet with nothing on it prints a blank page (bughunt 26); one with only words on it is his.
    // A site Sheet he gave a scale with no plan (a pole in a lot, Camden gap 12) is blank paper on purpose.
    const scaleOnly = count > 0 && !!sheet.viewport.drawingScale?.trim();
    // A plan he marked not to scale with Blocks and no plan is a schematic door map on purpose (OneKey Hackensack, blind
    // test 2 job 02: no floor plan came in, so the doors sit in a row on NTS paper). Said, not a fault.
    if (!scaleOnly && count > 0 && sheet.notToScale) out.push({ kind: "schematicPlan", sheetId: sheet.id, number: drawingNumber(sheet.id), count });
    else if (!scaleOnly && (count > 0 || sheet.shapes.length === 0)) out.push({ kind: "noPlan", sheetId: sheet.id, number: drawingNumber(sheet.id), count });
  }
  for (const sheet of sheets) {
    // A plan he marked not to scale (`sheet scale --nts`) prints NTS on purpose, with a working scale or none
    // (Black Horse Pike's roof aerial, job 169 gap 7).
    if (sheet.viewport.underlay && !drawingScaleForSheet(sheet) && !sheet.notToScale) {
      out.push({ kind: "noScale", sheetId: sheet.id, number: drawingNumber(sheet.id) });
    }
    const off = scaleOffPrinted(sheet);
    if (off) out.push({ kind: "scaleOffPlan", sheetId: sheet.id, number: drawingNumber(sheet.id), off });
    const soft = blurryPlan(sheet, (host as { printPaper?: "ansiB" }).printPaper);
    if (soft) out.push({ kind: "blurryPlan", sheetId: sheet.id, number: drawingNumber(sheet.id), ppi: soft.ppi });
  }
  for (const sheet of sheets) {
    for (const stack of stacksOn(printed, sheet.id)) {
      out.push({ kind: "sameSpot", sheetId: sheet.id, number: drawingNumber(sheet.id), tags: stack.map((device) => device.name) });
    }
  }
  for (const sheet of sheets) {
    // A Sheet of several floors (floor-areas.ts) keeps each Device's floor in step with its spot.
    if (sheet.kind !== "plan" || !isBuildingFloor(sheet.buildingFloor) || sheet.floorAreas?.length) continue;
    const moved = printed.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && isBuildingFloor(device.buildingFloor) && device.buildingFloor !== sheet.buildingFloor);
    const from = [...new Set(moved.map((device) => device.buildingFloor))];
    for (const floor of from) {
      const these = moved.filter((device) => device.buildingFloor === floor);
      out.push({ kind: "otherFloorTag", sheetId: sheet.id, number: drawingNumber(sheet.id), tags: these.map((device) => device.name), floor: sheet.buildingFloor, from: floor, deviceId: these[0]!.id });
    }
  }
  const bubbles = bubblesOn(host as BubbleHost);
  for (const sheet of sheets) {
    const tags = printed
      .filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && device.name.trim().length > LONG_TAG_LETTERS)
      .map((device) => device.name.trim());
    if (tags.length > 0) out.push({ kind: "longTag", sheetId: sheet.id, number: drawingNumber(sheet.id), tags, bubbles });
  }
  for (const sheet of sheets) {
    const kept = sheet.layerIsolation?.layerIds ?? [];
    if (kept.length > 0) out.push({ kind: "isolated", sheetId: sheet.id, number: drawingNumber(sheet.id), kept: kept.map((id) => layers.find((layer) => layer.id === id)?.name ?? id) });
  }
  out.push(...offPlan(host.devices, sheets, layers));
  for (const device of printed) {
    const cable = device.cable;
    // A blank Cable on a controller at its door already brings its CAT6 home (homeRunsOf: the Cable Schedule lists the
    // A1), so only a cable set to none or an empty list leaves it with none (blind test set 11 job 01 bug B4).
    const blank = !cable || cable.kind === "blank";
    if (panelOffCloset(host, device) && ((blank && !panelAtDoor(device)) || cable?.kind === "none" || (cable?.kind === "list" && cable.items.length === 0))) out.push({ kind: "doorPanelNoCable", deviceId: device.id, tag: device.name, ...(panelAtDoor(device) ? {} : { outside: true as const }) });
  }
  for (const sheet of sheets) {
    if (matchLineCrossesNotes(sheet)) out.push({ kind: "matchOverNotes", sheetId: sheet.id, number: drawingNumber(sheet.id) });
    const over = notesOverPicture(sheet);
    // Only when blank paper would hold the list: a picture filling the sheet leaves him nowhere better (the samples).
    if (over?.room) out.push({ kind: "notesOverPicture", sheetId: sheet.id, number: drawingNumber(sheet.id), ...over });
    const under = devicesUnderNotes(printed, sheet);
    if (under.length) out.push({ kind: "devicesUnderNotes", sheetId: sheet.id, number: drawingNumber(sheet.id), tags: under.map((device) => device.name), deviceId: under[0]!.id });
    for (const hit of devicesUnderText(printed, sheet)) out.push({ kind: "devicesUnderText", sheetId: sheet.id, number: drawingNumber(sheet.id), tags: hit.devices.map((device) => device.name), words: hit.words, deviceId: hit.devices[0]!.id });
  }
  const inSet = new Set(sheets.map((sheet) => sheet.id));
  const everySheet = host.sections.flatMap((section) => section.sheets);
  for (const sheet of sheets) {
    const drafts = new Set(sheet.shapes.flatMap((shape) => (shape.geom.kind === "matchline" && shape.geom.targetSheetId && !inSet.has(shape.geom.targetSheetId) && everySheet.some((one) => one.id === (shape.geom as { targetSheetId: string }).targetSheetId) ? [shape.geom.targetSheetId] : [])));
    for (const target of drafts) out.push({ kind: "matchDraft", sheetId: sheet.id, number: drawingNumber(sheet.id), target: drawingNumber(target) });
  }
  if (host.typicals && host.cableTypes && host.stencil) {
    for (const sheet of sheets) {
      for (const over of runsOverOn(host as unknown as SetScheduleHost, sheet)) {
        out.push({ kind: "runTooLong", sheetId: sheet.id, number: drawingNumber(sheet.id), over });
      }
    }
    const inSetIds = new Set(sheets.map((sheet) => sheet.id));
    for (const over of estimatesOver(host as unknown as SetScheduleHost)) {
      if (inSetIds.has(over.sheetId)) out.push({ kind: "estimateTooLong", sheetId: over.sheetId, deviceId: over.deviceId, over });
    }
    for (const item of indoorOutside(host as unknown as RiserHost)) out.push({ kind: "indoorOutside", deviceId: item.deviceId, item });
  }
  if (host.stencil) {
    const alone = strandedDoorParts(host as unknown as DoorPartHost);
    if (alone.length > 0) out.push({ kind: "doorPartAlone", tags: alone, ...firstPlaced(host, alone) });
    for (const { part, reader } of halfRemovedParts(host as unknown as DoorPartHost)) out.push({ kind: "halfRemoved", deviceId: part.id, part: part.name, status: STATUS_WORDS[statusOf(part)], reader: reader.name });
  }
  const bare = noTypicalTags(host);
  if (bare.length > 0) out.push({ kind: "noTypical", tags: bare, ...firstPlaced(host, bare) });
  for (const gap of specGaps(host)) out.push({ kind: "specFact", fact: gap.fact, tags: gap.tags });
  if (host.stencil) {
    const doc = host as unknown as Parameters<typeof coverageGapsOn>[0];
    for (const sheet of sheets) {
      for (const gap of coverageGapsOn(doc, sheet)) out.push({ kind: "coverage", sheetId: sheet.id, number: drawingNumber(sheet.id), gap });
    }
  }
  if (host.stencil) {
    const roomHost = host as unknown as Parameters<typeof deviceSystem>[0] & Parameters<typeof isHeadEnd>[0] & SetScheduleHost;
    for (const sheet of sheets) {
      if (sheet.kind !== "plan" || sheet.viewport.underlay?.source.kind !== "image") continue;
      const tags = printed
        .filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id)
        .filter((device) => {
          const system = deviceSystem(roomHost, device);
          return !!system && system !== "network" && !isHeadEnd(roomHost, device) && !roomOf(device, roomHost);
        })
        .map((device) => device.name)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      if (tags.length > 0) out.push({ kind: "noRooms", sheetId: sheet.id, number: drawingNumber(sheet.id), tags });
    }
  }
  const blank = sheets.filter((sheet) => !sheet.titleBlock.systemsDescription.trim());
  if (blank.length > 0) {
    out.push({ kind: "noSystems", sheetId: blank[0]!.id, numbers: blank.map((sheet) => drawingNumber(sheet.id)) });
  }
  if (host.stencil) {
    const legend = sheets.find((sheet) => sheet.kind === "legend");
    if (legend && !frontOf(host as FrontHost).combineLegendAndList && legendIsEmpty(host as FrontHost)) out.push({ kind: "emptyLegend", sheetId: legend.id, number: drawingNumber(legend.id) });
    const over = listOverflow(host as FrontHost);
    if (over.sheets > 0 || over.attached > 0 || over.rfis > 0 || !over.log) out.push({ kind: "listShort", sheets: over.sheets, attached: over.attached, words: over.words });
  }
  if (host.stencil && host.typicals && host.cableTypes) {
    for (const finding of systemChecks(host as unknown as SystemHost)) out.push({ kind: "system", finding });
  }
  if (host.typicals) {
    for (const clash of lockWordsClashes(host as unknown as Parameters<typeof lockWordsClashes>[0])) out.push({ kind: "lockWords", sheetId: clash.sheetId, clash });
    for (const clash of drawnPartClashes(host as unknown as Parameters<typeof drawnPartClashes>[0])) out.push({ kind: "drawnPart", clash });
  }
  if (host.stencil && host.typicals && host.cableTypes) {
    for (const clash of fireTypedClashes(host as unknown as SetScheduleHost)) out.push({ kind: "fireTyped", clash });
    out.push(...sameDoors(host as unknown as SetScheduleHost));
    for (const clash of intercomModelClashes(host as never)) out.push({ kind: "modelNotTypical", clash });
    for (const item of doubleControlledDoors(host as never)) out.push({ kind: "twoControllers", item });
    out.push(...spreadDoors(host as unknown as SetScheduleHost));
    for (const { door, readers } of readersBesideDoors(host.stencil, host.devices, host.sections.flatMap((section) => section.sheets))) {
      const named = [...new Set(readers.map((reader) => deviceField(reader, "door").trim()))];
      out.push({ kind: "readerByDoor", door: door.name, tags: readers.map((reader) => reader.name), named, deviceId: readers[0]!.id });
    }
  }
  for (const problem of noteRefProblems(host as unknown as NoteRefHost)) out.push({ kind: "noteRef", problem });
  for (const sheet of sheets) if (isLocked(sheet) && pageOutOfDate(host as unknown as PlotDocument, sheet)) out.push({ kind: "outOfDate", sheetId: sheet.id, number: drawingNumber(sheet.id) });
  if (host.stencil && host.typicals && host.cableTypes) {
    const since = tagsChangedSinceIssue(host as unknown as Parameters<typeof tagsChangedSinceIssue>[0]);
    for (const change of since.changes) out.push({ kind: "tagChanged", revision: since.revision, change });
    for (const move of portsMovedSinceIssue(host as never)) out.push({ kind: "portMoved", deviceId: move.deviceId, move });
  }
  if (host.stencil && host.typicals && host.cableTypes) out.push(...closetsToVerify(host as unknown as SetScheduleHost), ...noLengths(host as unknown as SetScheduleHost, sheets), ...otherClosets(host as unknown as SetScheduleHost, sheets), ...runEndsAway(host as unknown as SetScheduleHost, sheets), ...runsToNoCloset(host as unknown as SetScheduleHost, sheets), ...alarmBusesNoLength(host as unknown as SetScheduleHost));
  out.push(...copperBackbones(host), ...backbonesNoLength(host), ...backbonesRiseOnly(host), ...fiberNotPlenum(host));
  if (host.cableTypes) out.push(...backboneRouteMisses(host as never).map((miss): SetWarning => ({ kind: "backboneRouteMiss", miss })));
  out.push(...wallsNotSurveyed(host), ...racksFull(host), ...switchesFull(host), ...poeShorts(host), ...enclosuresFull(host), ...nvrsNoModel(host), ...nvrsTooSmall(host), ...smallLockSupplies(host));
  const issues = (host as { issues?: readonly SetIssue[] }).issues ?? [];
  if (issues.length > 0) {
    const off = sheets.filter((sheet) => !issues.some((issue) => issue.sheetIds.includes(sheet.id)));
    if (off.length > 0) out.push({ kind: "noRevision", revision: issues[issues.length - 1]!.number, numbers: off.map((sheet) => drawingNumber(sheet.id)) });
  }
  for (const away of closetTagsAway(host as never, sheets)) out.push({ kind: "closetTagAway", sheetId: away.sheetId, away });
  for (const item of missingAttachments((host as { front?: FrontMatter }).front?.attachments)) out.push({ kind: "attachmentMissing", title: item.title, fileName: item.file!.fileName ?? item.file!.name });
  if (host.cableTypes) {
    const blank = cablesInSet(host as FrontHost).filter((type) => !type.description.trim() && !type.application.trim() && !type.partNumber.trim());
    if (blank.length > 0) out.push({ kind: "blankCable", codes: blank.map((type) => type.code) });
  }
  // The "better than SE-011" checks Issue can read off the job (issue-better.ts).
  out.push(...titleLinesThatDiffer(sheets));
  if ((host as Partial<SetScheduleHost>).stencil && (host as Partial<SetScheduleHost>).typicals) {
    out.push(...camerasWithNoView({ ...host, devices: printed }, sheets), ...cablesWithNoEnd(host as unknown as SetScheduleHost));
  }
  return out;
}

/**
 * A lock supply Plot hung in a closet for one or two locks: a whole AL600 and two batteries for one TD53 strike (Spectrum
 * 360, hub job 153 gap 1: three supplies for five strikes). One line for them all, with the at-door choice.
 */
function smallLockSupplies(host: Host): SetWarning[] {
  if (!host.sections || !host.stencil) return [];
  const walls = host as unknown as Parameters<typeof wallFieldPlan>[0];
  const supplies = wallFieldPlan(walls).gear.flatMap((g) => g.wall.filter((item) => item.kind === "lockPower" && !item.byOthers && !item.added && !item.hand?.length && !item.panelTag && item.lands.length > 0 && new Set(item.lands.map((land) => land.deviceId)).size <= 2)
    .map((item) => ({ tag: item.tag, closet: g.closet.name, locks: [...new Set(item.lands.map((land) => land.tag))] })));
  return supplies.length ? [{ kind: "smallLockSupply", supplies }] : [];
}

/** Closets whose wall is marked existing and so has no layout drawn: one reminder each, with the G Sheet that lists its equipment. */
function wallsNotSurveyed(host: Host): SetWarning[] {
  if (!host.sections || !host.stencil) return [];
  const walls = host as unknown as Parameters<typeof wallFieldPlan>[0] & Parameters<typeof wallClosetKeysOnSheet>[0];
  const sheets = (host.sections as readonly { readonly letter?: string; readonly sheets: readonly Sheet[] }[]).find((section) => section.letter === WALL_FIELD_SECTION)?.sheets ?? [];
  const out: SetWarning[] = [];
  for (const entry of wallFieldPlan(walls).entries) {
    // A wall he traced from its photo is drawn to scale (KAL-499): nothing to remind him of.
    if (entry.kind !== "existing" || entry.photo) continue;
    // A closet whose gear all rides in the owner's rack has no wall to survey (wall-fields/columns.ts ownersRackOnly).
    if (entry.gear.closet.setting.wall !== "existing") continue;
    const key = entry.gear.closet.key;
    const sheet = sheets.find((one) => isInSet(one) && wallClosetKeysOnSheet(walls, one).includes(key));
    // A page he keeps as a draft goes to no customer: nothing to remind him of.
    if (sheet) out.push({ kind: "wallNotSurveyed", closet: entry.gear.closet.name, number: drawingNumber(sheet.id), sheetId: sheet.id });
  }
  // One line for them all, as the Issue box lists each kind once (polish plan item 9).
  if (out.length < 2) return out;
  const [first, ...rest] = out as Extract<SetWarning, { kind: "wallNotSurveyed" }>[];
  return [{ ...first!, others: rest.map((one) => ({ closet: one.closet, number: one.number })) }];
}

/** Racks that hold less than the gear in them: the wall's own warning, which never reached the Issue box. */
function racksFull(host: Host): SetWarning[] {
  if (!host.sections || !host.stencil) return [];
  const out: SetWarning[] = [];
  for (const gear of wallFieldPlan(host as unknown as Parameters<typeof wallFieldPlan>[0]).gear) {
    const rack = gear.rack;
    const holds = rack?.frame.units;
    if (!rack || gear.closet.setting.wall === "existing" || holds === undefined) continue;
    const used = rack.items.reduce((sum, item) => sum + (item.rackU?.units ?? item.units ?? 0), 0);
    if (used > holds) out.push({ kind: "rackFull", closet: gear.closet.name, used, holds });
  }
  return out;
}

/**
 * Switches whose open ports run out: the walk found "9 open ports" on the owner's switch and nine or more cameras land
 * there (blind test 4 job 03: Building 8's switch had 9 open ports and the design put 9 cameras on it; EDC's Scope of
 * Work puts 5 there). Only a switch he gave open ports to is checked.
 */
function switchesFull(host: Host): SetWarning[] {
  if (!host.sections || !host.stencil) return [];
  return wallFieldPlan(host as unknown as Parameters<typeof wallFieldPlan>[0]).gear.flatMap((gear) =>
    [...gear.wall, ...(gear.rack?.items ?? [])].flatMap((item) => {
      if (item.kind !== "networkSwitch" || item.openPorts === undefined || item.lands.length < item.openPorts || item.lands.length === 0) return [];
      return [{ kind: "switchFull" as const, closet: gear.closet.name, tag: item.tag || "the switch", cables: item.lands.length, open: item.openPorts }];
    }),
  );
}

/** Gear that gives a camera less power than it needs: an 802.3bt multisensor on a PoE+ switch (Red Bank, gap 5). */
function poeShorts(host: Host): SetWarning[] {
  if (!host.sections || !host.stencil) return [];
  const wall = host as unknown as Parameters<typeof wallFieldPlan>[0];
  return wallFieldPlan(wall).gear.flatMap((gear) => poeShortsIn(wall, gear).map((short) => ({ kind: "poeShort" as const, short })));
}

/** Outdoor enclosures whose boards don't fit their NEMA box: a 1500 VA UPS and two boards in one WP3 (Red Bank, bug 1). */
function enclosuresFull(host: Host): SetWarning[] {
  if (!host.sections || !host.stencil) return [];
  return wallFieldPlan(host as unknown as Parameters<typeof wallFieldPlan>[0]).gear.flatMap((gear) => {
    const item = enclosureOverfull(gear);
    return item ? [{ kind: "enclosureFull" as const, item }] : [];
  });
}

/** EDC's recorders with no model yet: the closet's own gear warning, which never reached the Issue box. */
function nvrsNoModel(host: Host): SetWarning[] {
  if (!host.sections || !host.stencil) return [];
  return wallFieldPlan(host as unknown as Parameters<typeof wallFieldPlan>[0]).gear.flatMap((gear) => {
    const nvr = unnamedNvr(gear);
    return nvr ? [{ kind: "nvrNoModel" as const, closet: gear.closet.name, tag: nvr.tag }] : [];
  });
}

/** The recorders hold less than the Storage and Bandwidth table totals. */
function nvrsTooSmall(host: Host): SetWarning[] {
  if (!host.sections || !host.stencil) return [];
  const gap = recorderShortfall(host as unknown as Parameters<typeof recorderShortfall>[0]);
  return gap ? [{ kind: "nvrTooSmall", text: recorderShortfallText(gap) }] : [];
}

/** Copper backbones (a CAT cable, A codes) between closets farther apart than a copper channel runs. */
function copperBackbones(host: Host): SetWarning[] {
  if (!host.cableTypes) return [];
  const plan = closetPlanOf(host as never);
  // The job's closets, with their spots on the plans: the plan's copies carry none to measure from.
  const closets = closetsOf(host as never);
  const out: SetWarning[] = [];
  const seen = new Set<string>();
  for (const line of plan.backbones) {
    // The owner's backbone too: a CAT 6 link of 685 ft cannot work, existing or not, and the Cable Schedule printed
    // it as CAT 6 at that length (blind test 3, Simon & Schuster bug 4). Its cable is fiber, or a switch stands between.
    // Not the owner's backbone measured on a plan marked not to scale: its feet come from a guessed working scale and its
    // cable is Plot's default, not his. EDC's Bellmawr design (cameras V3, 2.24.26: four NTS plans) draws no backbone and
    // names no cable for the owner's IDF to MDF links, and four warnings asked about a link EDC never touches.
    if (line.existing && backboneOffNts(host as never, line)) continue;
    const from = closets.find((closet) => closet.id === line.fromClosetId);
    const to = closets.find((closet) => closet.id === line.toClosetId);
    if (!from || !to || seen.has(`${from.id}>${to.id}`)) continue;
    const copper = line.cables.map((item) => host.cableTypes!.find((type) => type.id === item.cableTypeId)).find((type) => type && /^A\d/i.test(type.code));
    if (!copper) continue;
    const feet = line.lengthFt ?? backboneFeet(host as never, from, to);
    if (feet === null || feet <= UPLINK_COPPER_MAX_FT) continue;
    seen.add(`${from.id}>${to.id}`);
    // Each closet by the name riser show gives it ("IDF 2, Burke Elementary School" where two buildings have an IDF 2),
    // so the warning says where it is and its command finds the closet (Bellmawr, blind test 02 round 7).
    out.push({ kind: "copperBackbone", from: closetNameIn(from, closets), to: closetNameIn(to, closets), code: copper.code, feet: Math.round(feet / 5) * 5, ...(line.existing ? { existing: true as const } : {}) });
  }
  return out;
}

/**
 * A new fiber backbone that stays inside one building on a Cable Type with no plenum jacket. EDC's fiber calculators
 * buy plenum fiber, armored or not, for runs inside a building (Linde Keasbey D18 "Plenum" for an armored warehouse run;
 * Trenton McKnight D18, 2026), and NEC 770.154 asks for a plenum (OFNP or OFCP) cable in a space that moves air. N1, Plot's
 * fiber between buildings, is indoor/outdoor. One warning a cable code.
 */
const outsideEnd = (closet: { readonly kind?: string }): boolean => closet.kind === "outdoor" || closet.kind === "pole";

function fiberNotPlenum(host: Host): SetWarning[] {
  if (!host.cableTypes) return [];
  const closets = closetsOf(host as never);
  const out: SetWarning[] = [];
  const seen = new Set<string>();
  for (const fiber of newFiberBackbones(host as never)) {
    const from = closets.find((closet) => closet.id === fiber.line.fromClosetId);
    const to = closets.find((closet) => closet.id === fiber.line.toClosetId);
    if (!from || !to || !sameBuilding(from.building ?? "", to.building ?? "") || /plenum/i.test(fiber.type.installation) || seen.has(fiber.type.code)) continue;
    // A run out to an outdoor or pole enclosure is in a wet place, not air space: an open garage deck's NEMA 4X boxes
    // fed in exterior RGS (blind test 6 job 01, Battery Parking Garage spec 27 05 33 and SE-100 to SE-115). NEC 300.9
    // makes a raceway outside above grade a wet location, which takes an outdoor-rated jacket, so plenum is the wrong ask.
    if (outsideEnd(from) || outsideEnd(to)) continue;
    seen.add(fiber.type.code);
    // The armored plenum twin of N1: CommScope P-006-DZ-5L-FSUAQ, 6 fiber OM3, interlocking armor, plenum (NEC OFCP)
    // (commscope.com item 760127639, read 2026-11-25). Other cables get no part named.
    const part = fiber.strands === 6 && fiber.mode === "Multimode" ? "--maker CommScope --partNumber P-006-DZ-5L-FSUAQ" : null;
    out.push({ kind: "fiberNotPlenum", code: fiber.type.code, from: closetNameIn(from, closets), to: closetNameIn(to, closets), installation: fiber.type.installation.trim(), part });
  }
  return out;
}

/**
 * Backbones EDC pulls with no length: closets in two buildings that no plan shows together, with none typed. The
 * Cable Schedule printed a blank Length and the BOM bought the fiber with no feet, and Issue said nothing (campus
 * bughunt, Nov 17: two fiber runs between three buildings).
 */
function backbonesNoLength(host: Host): SetWarning[] {
  if (!host.cableTypes) return [];
  const plan = closetPlanOf(host as never);
  const closets = closetsOf(host as never);
  const lines: { from: string; to: string }[] = [];
  for (const line of plan.backbones) {
    if (line.existing || line.cables.length === 0 || line.lengthFt) continue;
    const from = closets.find((closet) => closet.id === line.fromClosetId);
    const to = closets.find((closet) => closet.id === line.toClosetId);
    if (!from || !to || backboneFeet(host as never, from, to) !== null) continue;
    lines.push({ from: closetNameIn(from, closets), to: closetNameIn(to, closets), ...(sameBuilding(from.building ?? "", to.building ?? "") ? { oneBuilding: true as const } : {}) });
  }
  return lines.length > 0 ? [{ kind: "backboneNoLength", lines }] : [];
}

/**
 * The bus run of an alarm module Plot adds in a closet, across to the panel's closet, that no plan measures and no one
 * typed: the Cable Schedule printed it blank, the Bill of Materials bought it short ("17 runs, 15 measured"), and Issue
 * said nothing (blind test set 9 job 03 round 3, KAL-612 fixes 151 item 2). One warning for the job.
 */
function alarmBusesNoLength(host: SetScheduleHost): SetWarning[] {
  const runs = alarmModuleRuns(host).filter((run) => run.across && run.feet === null).map((run) => ({ module: run.device.name, tag: run.tag, from: run.across!.closet, to: run.across!.panelCloset }));
  return runs.length > 0 ? [{ kind: "alarmBusNoLength", runs }] : [];
}

/** The drawing number of the first plan a closet's own tag stands on (not a riser tag), or null. */
function ownPlanOf(closet: Parameters<typeof closetSpotsOf>[0]): string | null {
  const spot = closetSpotsOf(closet).find((one) => !one.riser);
  return spot ? drawingNumber(spot.sheetId) : null;
}

/**
 * Backbones EDC pulls between floors whose plans do not line up, with no length typed: the Cable Schedule printed the
 * rise alone, as if one closet stood right above the other, and nothing said so (KAL-612 fixes 102, blind test set 6 job
 * 01 bug 2: IDF 5 at the east end of level 2 to the MDF on grade). Only where both closets have their own tag on a plan:
 * Plot knows where each is, and the designer can pin the two plans together or type the length.
 */
function backbonesRiseOnly(host: Host): SetWarning[] {
  if (!host.cableTypes) return [];
  const plan = closetPlanOf(host as never);
  const closets = closetsOf(host as never);
  const lines: { from: string; to: string; feet: number; fromSheet: string; toSheet: string }[] = [];
  for (const line of plan.backbones) {
    if (line.existing || line.cables.length === 0 || line.lengthFt) continue;
    const from = closets.find((closet) => closet.id === line.fromClosetId);
    const to = closets.find((closet) => closet.id === line.toClosetId);
    const fromSheet = from ? ownPlanOf(from) : null;
    const toSheet = to ? ownPlanOf(to) : null;
    if (!from || !to || !fromSheet || !toSheet || fromSheet === toSheet) continue;
    const feet = backboneFeet(host as never, from, to);
    if (feet === null || backboneFeetKnown(host as never, from, to) !== null) continue;
    lines.push({ from: closetNameIn(from, closets), to: closetNameIn(to, closets), feet: Math.round(feet), fromSheet, toSheet });
  }
  return lines.length > 0 ? [{ kind: "backboneRiseOnly", lines }] : [];
}

/**
 * Devices the issued plan leaves out while the schedules and the BOM list them:
 * their Layer is hidden on their Sheet or set to Don't print. One warning per
 * Sheet and Layer, in tag order. A Layer hidden only by an Isolate is left to
 * the isolation warning, which already names what prints.
 */
function offPlan(devices: readonly Device[], sheets: readonly Sheet[], layers: readonly Layer[]): SetWarning[] {
  const out: SetWarning[] = [];
  for (const sheet of sheets) {
    const own = sheet.layerIsolation ? sheet.layerIsolation.before : sheet.layerStates;
    const groups = new Map<string, Device[]>();
    for (const device of devices) {
      if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
      // A status Layer (Existing, Demolition) hidden or set not to print takes its Devices off too: name that Layer.
      const status = statusLayerOf(device);
      const off = (id: string | null) => !!id && (isLayerHidden(own, id) || layers.some((layer) => layer.id === id && layer.noPrint === true));
      if (!off(device.layerId) && !off(status)) continue;
      const key = off(status) ? status! : device.layerId;
      groups.set(key, [...(groups.get(key) ?? []), device]);
    }
    for (const [layerId, group] of groups) {
      const layer = layers.find((item) => item.id === layerId);
      const sorted = [...group].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      out.push({ kind: "offPlan", sheetId: sheet.id, number: drawingNumber(sheet.id), layer: layer?.name ?? layerId, noPrint: layer?.noPrint === true, tags: sorted.map((device) => device.name), deviceId: sorted[0]!.id });
    }
  }
  return out;
}

/** One warning for each closet marked verify in field that cables still wait on: their Length prints TBD. */
export function closetsToVerify(host: SetScheduleHost): SetWarning[] {
  const marked = closetsOf(host).filter((closet) => closet.verify);
  if (marked.length === 0) return [];
  const waiting = cableRunsOf(host).filter((run) => run.tbd);
  return marked.flatMap((closet): SetWarning[] => {
    // A speaker looped from the one before it names that speaker as its end: count it by the closet its line feeds from.
    const cables = waiting.filter((run) => namesCloset(run.feed?.closet ?? run.closet, closet)).length;
    return cables > 0 ? [{ kind: "closetToVerify", closet: closet.name, closetId: closet.id, cables }] : [];
  });
}

/** Placed cables G04 can give no length, one warning per plan Sheet, in tag order. */
export function noLengths(host: SetScheduleHost, sheets: readonly Sheet[]): SetWarning[] {
  const sheetOf = new Map(host.devices.flatMap((device) => (device.placement.kind === "placed" ? [[device.id, device.placement.sheetId] as const] : [])));
  const bySheet = new Map<string, { tags: string[]; closets: Set<string>; deviceId: string }>();
  const placeless: { tags: string[]; closets: Set<string>; sheets: Set<string>; deviceId?: string } = { tags: [], closets: new Set(), sheets: new Set() };
  const toVerify = closetsOf(host).filter((closet) => closet.verify);
  const asked: { tags: string[]; sheets: Set<string>; deviceId?: string } = { tags: [], sheets: new Set() };
  for (const run of cableRunsOf(host)) {
    const sheetId = sheetOf.get(run.deviceId);
    if (run.length || !run.tag || !sheetId || !sheets.some((sheet) => sheet.id === sheetId)) continue;
    // A speaker-only add-on's line ties into the owner's paging near it: field measured, no closet to measure to (KAL-695).
    if (run.pathway === TIE_IN_PATHWAY) continue;
    // Cable already in the walls (a Cable Type marked existing) is bought and pulled by no one: no length to ask for (Watchung gap 11).
    if (isExistingCable(host.cableTypes.find((type) => type.code === run.code))) continue;
    // So is each leg of a reused composite, L1 of LX (KAL-693: a kept door's reader cable; Lavallette, hub job 131 gap 6).
    if (run.composite && isExistingCable(host.cableTypes.find((type) => type.code === run.composite))) continue;
    // So is a takeover door's wiring, existing door by door (Mt Holly, KAL-699 gap 3: "B01 shows no home run" beside its closet tag).
    if (run.existing) continue;
    // Its closet is on no plan at all: one warning for the job says so, not one a Sheet (Rahway Franklin: five alike).
    if (run.asked) {
      asked.tags.push(run.tag);
      asked.sheets.add(sheetId);
      asked.deviceId ??= run.deviceId;
      continue;
    }
    if (run.tbd) {
      // A leg looped from the Device before it names that Device as its end; the closet is the one its line feeds from
      // (NWR7, blind test 05: Issue said a placed speaker "is on no plan yet").
      const closet = run.feed?.closet ?? run.closet;
      // A closet marked verify in field has its own warning.
      if (toVerify.some((one) => namesCloset(closet, one))) continue;
      placeless.tags.push(run.tag);
      placeless.sheets.add(sheetId);
      if (closet) placeless.closets.add(closet);
      placeless.deviceId ??= run.deviceId;
      continue;
    }
    const entry = bySheet.get(sheetId) ?? { tags: [], closets: new Set<string>(), deviceId: run.deviceId };
    entry.tags.push(run.tag);
    const end = run.feed?.closet ?? run.closet;
    if (end) entry.closets.add(end);
    bySheet.set(sheetId, entry);
  }
  // A Sheet with no Drawing Scale measures nothing, whatever it shows (bughunt 20: B01 had both closet tags).
  const unscaled = (sheetId: string): boolean => !sheets.some((sheet) => sheet.id === sheetId && planScaleOf(sheet));
  // Every closet the cables go to is on another floor (Davion gap 14): the way is a home run to the riser, not the tag.
  const closets = closetsOf(host);
  const away = (sheetId: string, names: Set<string>): boolean => {
    const sheet = sheets.find((one) => one.id === sheetId);
    const named = [...names].map((name) => closets.find((closet) => namesCloset(name, closet)));
    return !!sheet && named.length > 0 && named.every((closet) => closet && closet.buildingFloor !== sheet.buildingFloor);
  };
  // Every closet the cables go to is on this floor's other plan, a half plan or another cut of the floor from its own page
  // (blind test 6 job 03 bug 5: CR-5-18 on B06, Level 5 East, sent to ACP-5-01 in 5W.TR on B05, Level 5 West). The two
  // pages carry no shared spot, so the length stays blank until he gives it (bughunt 17 ruling): say which plan the
  // closet is on and the two ways to give it, as the tester found (a home run to the plan's edge with the feet past it).
  const links = closetsOf(host as never);
  const otherPlan = (sheetId: string, names: Set<string>): string | null => {
    const sheet = sheets.find((one) => one.id === sheetId);
    if (!sheet || names.size === 0) return null;
    const shownOn = [...names].map((name) => {
      const closet = links.find((one) => namesCloset(name, { name: one.name, room: one.room ?? "", building: one.building ?? "" }));
      if (!closet || closet.buildingFloor !== sheet.buildingFloor || (closet.building ?? "").trim().toLowerCase() !== (sheet.building ?? "").trim().toLowerCase()) return null;
      const spots = closetSpotsOf(closet);
      if (spots.some((spot) => spot.sheetId === sheetId)) return null;
      const there = spots.map((spot) => sheets.find((one) => one.id === spot.sheetId)).find((one) => one && one.buildingFloor === sheet.buildingFloor);
      return there ? drawingNumber(there.id) : null;
    });
    return shownOn.every((number): number is string => Boolean(number)) ? [...new Set(shownOn)].join(" and ") : null;
  };
  const byTag = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true });
  const numbers = [...placeless.sheets].map((sheetId) => drawingNumber(sheetId)).sort(byTag);
  const one: SetWarning[] = placeless.deviceId
    ? [{ kind: "noLength", sheetId: [...placeless.sheets][0]!, number: numbers.length > 2 ? `${numbers[0]} to ${numbers.at(-1)}` : numbers.join(" and "), tags: placeless.tags.sort(byTag), closets: [...placeless.closets], deviceId: placeless.deviceId, noSpot: true }]
    : [];
  const askedNumbers = [...asked.sheets].map((sheetId) => drawingNumber(sheetId)).sort(byTag);
  if (asked.deviceId) one.push({ kind: "noLength", sheetId: [...asked.sheets][0]!, number: askedNumbers.length > 2 ? `${askedNumbers[0]} to ${askedNumbers.at(-1)}` : askedNumbers.join(" and "), tags: asked.tags.sort(byTag), closets: [], deviceId: asked.deviceId, asked: true });
  return [...one, ...[...bySheet].map(([sheetId, entry]): SetWarning => ({ kind: "noLength", sheetId, number: drawingNumber(sheetId), tags: entry.tags.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), closets: [...entry.closets], deviceId: entry.deviceId, ...(unscaled(sheetId) ? { noScale: true as const } : {}), ...(sheets.some((sheet) => sheet.id === sheetId && sheet.viewport.underlay) ? { hasPlan: true as const } : {}), ...(away(sheetId, entry.closets) ? { otherFloor: true as const, floorFt: floorToFloorOf(host) } : {}), ...((other) => (other ? { otherPlan: other } : {}))(otherPlan(sheetId, entry.closets)) }))];
}

/**
 * Cables on a drawn home run to one closet that land in another, when no plan
 * shows both closets, so the backbone leg prints "(not counted)": one warning
 * per Sheet and pair of closets (UI audit 18).
 */
function otherClosets(host: SetScheduleHost, sheets: readonly Sheet[]): SetWarning[] {
  const sheetOf = new Map(host.devices.flatMap((device) => (device.placement.kind === "placed" ? [[device.id, device.placement.sheetId] as const] : [])));
  const groups = new Map<string, { sheetId: string; tags: string[]; end: string; closet: string; deviceId: string }>();
  for (const run of cableRunsOf(host)) {
    const sheetId = sheetOf.get(run.deviceId);
    const end = /home run to ([^,]+)/i.exec(run.pathway)?.[1]?.trim();
    if (!run.tag || !end || !sheetId || !run.pathway.endsWith("(not counted)") || !sheets.some((sheet) => sheet.id === sheetId)) continue;
    const closet = run.closet || "its closet";
    const key = `${sheetId}|${end}|${closet}`;
    const entry = groups.get(key) ?? { sheetId, tags: [], end, closet, deviceId: run.deviceId };
    entry.tags.push(run.tag);
    groups.set(key, entry);
  }
  return [...groups.values()].map((entry) => ({ kind: "otherCloset", ...entry, number: drawingNumber(entry.sheetId), tags: entry.tags.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) }));
}

/** Feet a home run may end from its closet's tag: inside the closet, not the room next door. */
export const RUN_END_AWAY_FT = 15;

/**
 * Home runs whose end sits more than RUN_END_AWAY_FT from the tag of the
 * closet they name, on the same scaled plan: one warning per run. Moving a
 * closet's tag leaves the run where it was, and its cables measure to there.
 */
function runEndsAway(host: SetScheduleHost, sheets: readonly Sheet[]): SetWarning[] {
  const out: SetWarning[] = [];
  for (const sheet of sheets) {
    const scale = planScaleOf(sheet);
    if (!scale) continue;
    for (const run of sheet.pathways ?? []) {
      if (run.kind !== "homeRun" || run.points.length < 2) continue;
      const named = closetOfLabel(host as never, run.toLabel, sheet);
      const closet = named && closetSpotOn(named, sheet.id) ? named : undefined;
      const tag = closet ? closetPointOn(host, closet, sheet) : null;
      if (!closet || !tag) continue;
      const end = run.points.at(-1)!;
      const feet = Math.hypot(end.xIn - tag.xIn, end.yIn - tag.yIn) / scale / 12;
      if (feet > RUN_END_AWAY_FT) out.push({ kind: "runEndAway", sheetId: sheet.id, number: drawingNumber(sheet.id), closet: closet.name, feet: Math.round(feet) });
    }
  }
  return out;
}

/** Home runs whose To names no closet the job has: one warning per run. A job with no closets yet has nothing to name. */
function runsToNoCloset(host: SetScheduleHost, sheets: readonly Sheet[]): SetWarning[] {
  const closets = closetsOf(host);
  if (closets.length === 0) return [];
  return sheets.flatMap((sheet) =>
    (sheet.pathways ?? [])
      .filter((run) => run.kind === "homeRun" && run.points.length > 1 && !closets.some((closet) => namesCloset(run.toLabel, closet)))
      .map((run): SetWarning => ({ kind: "runNoCloset", sheetId: sheet.id, number: drawingNumber(sheet.id), to: (run.toLabel ?? "").trim(), pathwayId: run.id })),
  );
}

/** Doors whose typed numbers match in one building: Duplicate carries the door field, so a copied plan's doors come out twice. */
function sameDoors(host: SetScheduleHost): SetWarning[] {
  const buildingOf = new Map(host.sections.flatMap((section) => section.sheets).map((sheet) => [sheet.id, (sheet.building ?? "").trim().toLowerCase()]));
  // One door sits on one Sheet: a door number whose readers sit on two Sheets is two doors, though the schedules join them.
  const groups = new Map<string, { door: string; lead: Device }[]>();
  const sheetOf = (device: Device): string => (device.placement.kind === "placed" ? device.placement.sheetId : "");
  for (const door of accessDoors(host)) {
    if (!door.members.some((device) => deviceField(device, "door").trim())) continue;
    const bySheet = new Map<string, Device>();
    for (const device of [door.lead, ...door.members]) if (!bySheet.has(sheetOf(device))) bySheet.set(sheetOf(device), device);
    for (const [sheetId, lead] of bySheet) {
      const key = JSON.stringify([buildingOf.get(sheetId) ?? "", door.door.trim().toLowerCase()]);
      groups.set(key, [...(groups.get(key) ?? []), { door: door.door.trim(), lead }]);
    }
  }
  return [...groups.values()]
    .filter((doors) => doors.length > 1)
    .map((doors) => ({ kind: "sameDoor" as const, door: doors[0]!.door, tags: doors.map((door) => door.lead.name), deviceId: doors[doors.length - 1]!.lead.id }));
}

/**
 * Paper inches: hardware this far apart on one Sheet is two doors, though it
 * names one. One door's readers, contact and REX sit within DOOR_REACH_IN of
 * its frame, so four times that leaves room for a double door's two leaves.
 */
export const DOOR_SPREAD_IN = 4;

/** Hardware that names one door but sits in two places on its Sheet: the points merge, and nothing says so. */
function spreadDoors(host: SetScheduleHost): SetWarning[] {
  const sheets = host.sections.flatMap((section) => section.sheets);
  const out: SetWarning[] = [];
  for (const door of accessDoors(host)) {
    if (!door.members.some((device) => deviceField(device, "door").trim())) continue;
    const bySheet = new Map<string, { device: Device; x: number; y: number }[]>();
    for (const device of door.members) {
      if (device.placement.kind !== "placed") continue;
      const list = bySheet.get(device.placement.sheetId) ?? [];
      list.push({ device, x: device.placement.xIn, y: device.placement.yIn });
      bySheet.set(device.placement.sheetId, list);
    }
    for (const [sheetId, placed] of bySheet) {
      let far: [typeof placed[number], typeof placed[number]] | null = null;
      let most = DOOR_SPREAD_IN;
      for (let i = 0; i < placed.length; i += 1) {
        for (let j = i + 1; j < placed.length; j += 1) {
          const d = Math.hypot(placed[i]!.x - placed[j]!.x, placed[i]!.y - placed[j]!.y);
          if (d > most) {
            most = d;
            far = [placed[i]!, placed[j]!];
          }
        }
      }
      if (!far) continue;
      const sheet = sheets.find((item) => item.id === sheetId);
      const scale = sheet ? planScaleOf(sheet) : null;
      out.push({
        kind: "doorSpread",
        door: door.door.trim(),
        sheetId,
        number: drawingNumber(sheetId),
        tags: [far[0].device.name, far[1].device.name],
        feetApart: scale ? Math.round(most / scale / 12) : null,
        deviceId: far[1].device.id,
      });
    }
  }
  return out;
}

function listed(items: readonly string[]): string {
  const shown = items.slice(0, LISTED).join(", ");
  return items.length > LISTED ? `${shown} and ${items.length - LISTED} more` : shown;
}

/**
 * N1 in the backbone hint is a Cable Type, the 6 strand fiber (cable-types.ts), not the camera Typical N1 a renumbered
 * job also holds: blind test set 7 job 04 read it as the camera detail. The hint says which.
 */
const FIBER_WORDS = "Cable Type N1, 6 strand fiber, not Typical N1";

/** One line for the Issue dialog. */
export function setWarningText(warning: SetWarning): string {
  switch (warning.kind) {
    case "unplaced": {
      const n = warning.tags.length;
      return `${n === 1 ? "1 Block is" : `${n} Blocks are`} Unplaced, so no plan shows ${n === 1 ? "it" : "them"}: ${listed(warning.tags)}.`;
    }
    case "noScale":
      return `${warning.number} has a floor plan but no Drawing Scale, so it prints NTS.`;
    case "scaleOffPlan":
      return `${warning.number}'s floor plan says ${warning.off.printed}, which makes the line you set the scale on about ${warning.off.byPrinted}, not ${warning.off.typed}. Set the scale again.`;
    case "noRooms": {
      const n = warning.tags.length;
      return `${n === 1 ? "1 Block" : `${n} Blocks`} on ${warning.number} ${n === 1 ? "prints" : "print"} a blank Location or Room on the schedules: ${listed(warning.tags)}. ${warning.number}'s floor plan is a picture, so Plot cannot read room names off it. Draw Locations on ${warning.number}, or type each Location.`;
    }
    case "noSystems":
      return `Systems Description is blank on ${warning.numbers.length === 1 ? warning.numbers[0] : listed(warning.numbers)}.`;
    case "listShort":
      if (warning.words) return `The Drawing List has no room for ${warning.words.replace(/ more /g, " ")}. Add a Drawing List Page.`;
      return warning.sheets > 0 ? `The Drawing List has no room for ${warning.sheets} Page${warning.sheets === 1 ? "" : "s"}. Add a Drawing List Page.` : "The Drawing List has no room for its Revision Log. Add a Drawing List Page.";
    case "devicesUnderNotes":
      return `${warning.tags.length === 1 ? `${warning.tags[0]} sits` : `${listed(warning.tags)} sit`} under the Keynotes list on ${warning.number}, so the keynotes print over ${warning.tags.length === 1 ? "it" : "them"}. Move the list or the Block${warning.tags.length === 1 ? "" : "s"}.`;
    case "devicesUnderText":
      return `${warning.tags.length === 1 ? `${warning.tags[0]} sits` : `${listed(warning.tags)} sit`} under the words "${warning.words}" on ${warning.number}, so the symbol and the words print through each other. Move the Text box off the Block${warning.tags.length === 1 ? "" : "s"}.`;
    case "doorPanelNoCable":
      return `${warning.tag} ${warning.outside ? "hangs outside the closet" : "is an AC12 at its door"}, but no cable takes it home: give it its CAT6, plot device set <job> ${warning.tag} --cable A1, and land it on the closet's switch.`;
    case "notesOverPicture":
      return `The Notes list on ${warning.number} prints over about ${warning.squareIn} sq in of the picture plan, on white, so that part of the plan is hidden. ${warning.room ? "There is blank paper beside the plan: drag the list there." : "Crop the plan (plot sheet plan <job> " + warning.number + " --crop ...) or place it at a smaller scale to leave the list room, or drag the list over a part nobody needs."}`;
    case "matchOverNotes":
      return `A match line on ${warning.number} runs through the Notes list. Move the line or the list so the notes read.`;
    case "blurryPlan":
      return blurryPlanText(warning.number, warning.ppi);
    case "emptyLegend":
      return `The Legend on ${warning.number} is empty: no Block is on a plan yet, so it prints only its headings. Place Blocks on a plan, or take ${warning.number} out of the set.`;
    case "noPlan": {
      if (warning.count === 0) return `${warning.number} is empty, so it prints a blank page. Place a floor plan on ${warning.number}, or take it out of the set.`;
      const one = warning.count === 1;
      return `${warning.number} has ${one ? "a Block" : `${warning.count} Blocks`} and no floor plan, so ${one ? "it prints" : "they print"} on blank paper. Place a floor plan on ${warning.number}, or move the Blocks to a Page that has one.`;
    }
    case "schematicPlan":
      return `${warning.number} is a schematic, not to scale: it has no floor plan, so its ${warning.count === 1 ? "Block prints" : `${warning.count} Blocks print`} on blank paper. Place a floor plan on ${warning.number} once you have one.`;
    case "matchDraft":
      return `A match line on ${warning.number} says SEE ${warning.target}, and ${warning.target} is a draft that is not in the set. Put ${warning.target} in the set, or point the line at another Page.`;
    case "system":
      return systemFindingText(warning.finding);
    case "runTooLong":
      if (warning.over.farther) return `${runOverText(warning.over, true)} Give it extended-reach outdoor CAT 6 (${warning.over.farther}), which goes ${EXTENDED_REACH_MAX_RUN_FT} ft with no pole switch: select ${warning.over.tag} and set its cable to ${warning.over.farther}. Or move the closet end, or feed the pole with fiber to a NetWay pole switch.`;
      if (warning.over.ethernet && warning.over.reach) return `${runOverText(warning.over, true)} Move the closet end, or ${reachWords(warning.over.reach)}: select ${warning.over.tag} and set its cable to ${warning.over.reach}. Or put a PoE extender midway: select ${warning.over.tag} and set Extender (under Typical and cable) to PoE extender midway; the BOM buys a TRENDnet TPE-P521ES.`;
      return `${runOverText(warning.over, true)} ${warning.over.ethernet ? `Move the closet end, or put a PoE extender midway: select ${warning.over.tag} and set Extender (under Typical and cable) to PoE extender midway; the BOM buys a TRENDnet TPE-P521ES.` : "Move the closet end or pick a cable that goes farther."}`;
    case "estimateTooLong":
      return estimateOverText(warning.over);
    case "indoorOutside":
      return indoorOutsideText(warning.item);
    case "noTypical": {
      const one = warning.tags.length === 1;
      return `${listed(warning.tags)} ${one ? "has" : "have"} no Typical, so no detail shows ${one ? "its" : "their"} parts or wiring. Pick a Typical for ${one ? "it" : "each"}.`;
    }
    case "specFact": {
      const what = SPEC_FACT_WORDS[warning.fact];
      return `No ${what}: ${listed(warning.tags)}.`;
    }
    case "coverage":
      return `On ${warning.number}: ${coverageGapText(warning.gap)}`;
    case "doorPartAlone": {
      const one = warning.tags.length === 1;
      return `${listed(warning.tags)} ${one ? "has" : "have"} no cable: ${one ? "it is" : "they are"} on no reader door. Move ${one ? "it" : "each"} by its door's reader, or give ${one ? "it" : "each"} a cable.`;
    }
    case "longTag": {
      const one = warning.tags.length === 1;
      const what = one ? `${warning.tags[0]} is too long to print well` : `${warning.tags.length === 2 ? warning.tags.join(" and ") : listed(warning.tags)} are too long to print well`;
      const why = warning.bubbles
        ? `${one ? "It prints" : "They print"} in small type, and every bubble on ${warning.number} grows to hold ${one ? "it" : "them"}.`
        : `${one ? "It crowds" : "They crowd"} the plan on ${warning.number}.`;
      return `${what}: over ${LONG_TAG_LETTERS} letters. ${why} Use a short tag like C-1-01.`;
    }
    case "noteRef":
      return noteRefProblemWords(warning.problem);
    case "lockWords":
      return lockWordsText(warning.clash);
    case "drawnPart":
      return drawnPartText(warning.clash);
    case "fireTyped": {
      const { door, typical } = warning.clash;
      const its = typical ? `its Typical ${typical} has` : "its Typical has";
      return `${door} says Unlock on FA: Yes, but ${its} a fail-secure lock, which stays locked when a fire alarm cuts its power. Lock Type prints Fail Safe for this door. Use a fail-safe lock, or set Unlock on FA to No.`;
    }
    case "closetToVerify": {
      const one = warning.cables === 1;
      return `${warning.closet} is marked verify in field: ${one ? "1 cable prints" : `${warning.cables} cables print`} TBD for length on the Cable Schedule. Once the closet is found, show it on a plan and clear the mark in the Closets pane.`;
    }
    case "noLength": {
      const one = warning.tags.length === 1;
      const many = warning.closets.length > 1;
      const closets = warning.closets.length === 0 ? "its closet" : many ? `${warning.closets.slice(0, -1).join(", ")} or ${warning.closets.at(-1)}` : warning.closets[0]!;
      if (warning.asked) return `${one ? "Cable" : "Cables"} ${listed(warning.tags)} on ${warning.number} ${one ? "prints" : "print"} TBD for length on the Cable Schedule, as typed in Cable length. Type the length once it is measured.`;
      if (warning.noSpot) return `${one ? "Cable" : "Cables"} ${listed(warning.tags)} on ${warning.number} ${one ? "prints" : "print"} TBD for length on the Cable Schedule: ${closets} is on no plan yet. When you know where it is, draw a home run to it or place its tag on the plan that shows it, and the lengths fill in.`;
      const head = `${one ? "Cable" : "Cables"} ${listed(warning.tags)} on ${warning.number} ${one ? "prints" : "print"} no length on the Cable Schedule.`;
      if (warning.noScale) return `${head} ${warning.number} has no Drawing Scale, so Plot can't measure ${one ? "it" : "them"}. ${warning.hasPlan ? `Set the scale on ${warning.number}` : `Place a floor plan on ${warning.number} and set its scale`}.`;
      if (warning.otherFloor) return `${head} ${closets} is on another floor, and ${warning.number} shows no home run to it. Draw a home run to ${many ? "each" : closets} on ${warning.number}, ending where the riser goes down; Plot adds ${warning.floorFt ?? FLOOR_TO_FLOOR_FT} ft a floor.`;
      if (warning.otherPlan) return `${head} ${closets} ${many ? "are" : "is"} on ${warning.otherPlan}, this floor's other plan, and Plot can't measure from one plan to the other. On ${warning.number}, draw a home run to the plan's edge toward ${many ? "each closet" : closets} and give the feet past the edge (pathway add with --beyond), or type the Cable length.`;
      return `${head} ${warning.number} shows no home run and no tag for ${closets}, so Plot has nothing to measure from. Draw a home run to ${many ? "each" : "it"}, or place ${many ? "their tags" : "its tag"} on ${warning.number}.`;
    }
    case "otherCloset": {
      const one = warning.tags.length === 1;
      const name = warning.closet.replace(/ \(.*\)$/, "");
      return `${one ? "Cable" : "Cables"} ${listed(warning.tags)} on ${warning.number} ${one ? "rides" : "ride"} a home run to ${warning.end}, but ${one ? "it lands" : "they land"} in ${warning.closet}, and no plan shows both closets. The Cable Schedule counts only the home run's feet. Draw ${one ? "its" : "their"} home run to ${name}, or send ${one ? "it" : "them"} to ${warning.end}.`;
    }
    case "blankCable": {
      const one = warning.codes.length === 1;
      return `${one ? "Cable" : "Cables"} ${listed(warning.codes)} ${one ? "prints" : "print"} on the Legend with no description, application or part number. Fill ${one ? "it" : "them"} in on the Cable Types table.`;
    }
    case "attachmentMissing":
      return `${warning.fileName} is not in the job folder, so ${warning.title} prints no pages. Put the PDF back beside the job file, or attach it again on the Drawing List.`;
    case "outOfDate":
      return `${warning.number} is locked, and the job changed since. It prints as you locked it. Update it on its card to print Plot's drawing now.`;
    case "noRevision":
      return `${noRevisionFact(warning.numbers)} Put ${warning.numbers.length === 1 ? "it" : "them"} in: plot front revision <job> --edit ${warning.revision} --put-in ${warning.numbers.join(",")} (or record a new revision).`;
    case "tagChanged":
      return warning.change.off ? `${tagChangeText(warning.change)}.` : `${tagChangeText(warning.change)}. Its cable carries the old label from revision ${warning.revision}, so put a new one on.`;
    case "halfRemoved":
      return `${warning.part} is ${warning.status}, but its reader ${warning.reader} is Remove, so its cable is gone. Mark ${warning.part} Remove too, or ${warning.reader} New.`;
    case "portMoved":
      return portMoveText(warning.move);
    case "isolated": {
      const one = warning.kept.length === 1;
      return `Layers are isolated on ${warning.number}, so only ${listed(warning.kept)} ${one ? "prints" : "print"} there. Unisolate them to print the whole plan.`;
    }
    case "titleDiffers": {
      const n = warning.numbers.length;
      const other = warning.others.length === 1 ? (warning.others[0] ? `"${warning.others[0]}"` : "blank") : "something else";
      return `${warning.label} reads ${warning.most ? `"${warning.most}"` : "blank"} on most Pages and ${other} on ${n === 1 ? warning.numbers[0] : listed(warning.numbers)}. Type it once more on any Page and the whole set takes it.`;
    }
    case "noView": {
      const one = warning.tags.length === 1;
      return `${listed(warning.tags)} on ${warning.number} ${one ? "shows" : "show"} no camera view. Pick ${one ? "its" : "each one's"} model or aim it, and the plan draws what it sees.`;
    }
    case "noFarEnd": {
      const one = warning.tags.length === 1;
      return `${one ? "1 cable prints" : `${warning.tags.length} cables print`} no far end on the Cable Schedule, To and Closet both blank: ${listed(warning.tags)}. Land ${one ? "it" : "them"} on a switch or panel, or give the Typical's cable a home.`;
    }
    case "offPlan": {
      const one = warning.tags.length === 1;
      const tags = warning.tags.length === 2 ? warning.tags.join(" and ") : listed(warning.tags);
      const why = warning.noPrint ? `The ${warning.layer} Layer is set to Don't print` : `${warning.number} hides the ${warning.layer} Layer`;
      const fix = warning.noPrint ? `Turn printing back on for ${warning.layer}` : `Show ${warning.layer} on ${warning.number}`;
      return `${why}, so ${tags} ${one ? "prints" : "print"} on no plan, yet the schedules and the Bill of Materials list ${one ? "it" : "them"}. ${fix} to print ${one ? "it" : "them"}.`;
    }
    case "doorSpread": {
      const apart = warning.feetApart !== null ? `${warning.feetApart} ft apart` : "far apart";
      return `${warning.tags.join(" and ")} on ${warning.number} both name door ${warning.door} but sit ${apart}, so Plot counts them as one door. If they are two doors, give each its own number.`;
    }
    case "readerByDoor": {
      const one = warning.tags.length === 1;
      const doors = warning.named.length + 1;
      const count = doors === 2 ? "two" : doors === 3 ? "three" : String(doors);
      return one
        ? `${warning.tags[0]} sits at door ${warning.door}, but its Door field names ${warning.named[0]}, so the set prints two doors there. If it is ${warning.door}'s reader, clear its Door field.`
        : `${warning.tags.join(" and ")} sit at door ${warning.door}, but their Door fields name ${warning.named.join(" and ")}, so the set prints ${count} doors there. If they read in and out of ${warning.door}, clear their Door fields: Plot makes one door, and the second reader reads out.`;
    }
    case "modelNotTypical":
      return modelClashText(warning.clash);
    case "twoControllers":
      return doubleDoorText(warning.item);
    case "sameDoor": {
      const two = warning.tags.length === 2;
      return `${two ? warning.tags.join(" and ") : listed(warning.tags)} sit on ${two ? "two" : warning.tags.length} doors numbered ${warning.door}, so the schedules can't tell them apart. Give each door its own number.`;
    }
    case "runEndAway":
      return `The home run to ${warning.closet} on ${warning.number} ends ${warning.feet} ft from ${warning.closet}'s tag, so its cables measure to where the run ends. Drag the run's end to the tag, or move the tag back.`;
    case "closetTagAway":
      return closetTagAwayText(warning.away);
    case "smallLockSupply": {
      const one = warning.supplies.length === 1;
      const each = warning.supplies.slice(0, 4).map((supply) => `${supply.tag} in ${supply.closet} (${supply.locks.join(", ")})`).join("; ");
      const locks = warning.supplies.flatMap((supply) => supply.locks);
      return `${one ? "A lock supply powers" : `${warning.supplies.length} lock supplies power`} only one or two locks: ${each}${warning.supplies.length > 4 ? `; and ${warning.supplies.length - 4} more` : ""}. A supply at the door may be the better buy: plot device set <job> ${locks.slice(0, 6).join(" ")} --lockPower "at door".`;
    }
    case "wallNotSurveyed":
      if (warning.others?.length) {
        const all = [{ closet: warning.closet, number: warning.number }, ...warning.others];
        // By page, as closet names often hold brackets of their own ("Police IDF (Police Department (field verify))").
        const pages = [...new Set(all.map((one) => one.number))].map((number) => `${number} lists ${listed(all.filter((one) => one.number === number).map((one) => one.closet))}`);
        return `${all.length} closets' walls are marked existing and have no layout. ${pages.slice(0, 3).join("; ")}${pages.length > 3 ? `; and ${pages.length - 3} more pages` : ""}. Their pages print "Existing conditions, field verify" and the equipment to fit. Once a wall is surveyed, set it to new plywood in the Closets pane and Plot draws it.`;
      }
      return `${warning.closet}'s wall is marked existing and has no layout: ${warning.number} prints "Existing conditions, field verify" and the equipment to fit. Once the wall is surveyed, set it to new plywood in the Closets pane and Plot draws it.`;
    case "rackFull":
      return `${warning.closet}'s gear takes ${warning.used}U and its ${warning.holds}U rack holds ${warning.holds}U, so the Rack Elevation runs past the top. Pick a bigger rack: plot closet wall <job> "${warning.closet}" --rack auto (or a size), or hide a box it does not need.`;
    case "switchFull": {
      const land = `${warning.cables} cable${warning.cables === 1 ? " lands" : "s land"} on ${warning.tag} in ${warning.closet}`;
      const ports = `${warning.open} open port${warning.open === 1 ? "" : "s"}`;
      if (warning.cables === warning.open) return `${land} and fill${warning.cables === 1 ? "s" : ""} its ${ports}, so none is left spare. Ask the owner's IT to confirm the ports, or plan for another switch.`;
      const more = warning.cables - warning.open;
      return `${land}, but it has only ${ports}. Ask the owner's IT for ${more} more port${more > 1 ? "s" : ""}, send ${more > 1 ? "some cables" : "a cable"} to another closet, or add a PoE switch there: plot gear add <job> "${warning.closet}" SW8.`;
    }
    case "nvrNoModel":
      return unnamedNvrText(warning.tag, warning.closet);
    case "poeShort":
      return poeShortText(warning.short);
    case "enclosureFull":
      return enclosureOverfullText(warning.item);
    case "nvrTooSmall":
      return warning.text;
    case "copperBackbone":
      if (warning.existing) return `The owner's backbone from ${warning.from} to ${warning.to} is ${warning.code}, copper, and about ${warning.feet} ft. A copper run stops at ${UPLINK_COPPER_MAX_FT} ft, so the link there is fiber or passes another switch. Ask the owner, then name its cable (${FIBER_WORDS}): plot riser backbone edit <job> --from "${warning.from}" --to "${warning.to}" --cables N1.`;
      return `The backbone from ${warning.from} to ${warning.to} is ${warning.code}, copper, and about ${warning.feet} ft. A copper run stops at ${UPLINK_COPPER_MAX_FT} ft. Make it fiber (${FIBER_WORDS}): plot riser backbone edit <job> --from "${warning.from}" --to "${warning.to}" --cables N1. If the owner's network already links these closets, mark it theirs and name its fiber instead (--existing on --cables N1).`;
    case "fiberNotPlenum":
      return `${warning.code} runs from ${warning.from} to ${warning.to} inside one building, but its jacket is ${warning.installation ? `"${warning.installation}"` : "not named"}, not plenum. Fiber above a ceiling needs a plenum jacket. Make it plenum: plot cable edit <job> ${warning.code} --installation "Plenum, Indoor"${warning.part ? ` ${warning.part}` : ""}.`;
    case "backboneRouteMiss":
      return routeMissText(warning.miss);
    case "backboneNoLength": {
      const first = warning.lines[0]!;
      const which = warning.lines.length === 1 ? `The backbone from ${first.from} to ${first.to} has` : `${warning.lines.length} backbones have`;
      const list = warning.lines.length === 1 ? "" : ` (${warning.lines.slice(0, 4).map((line) => `${line.from} to ${line.to}`).join("; ")}${warning.lines.length > 4 ? `; and ${warning.lines.length - 4} more` : ""})`;
      // Two plans of one building: pinning them together lets Plot measure it (KAL-612 fixes 102), at a spot both show,
      // two spots when one is drawn turned (fixes 106).
      const pin = warning.lines.some((line) => line.oneBuilding) ? " A pin needs a spot both plans show, such as a column or a stair corner. If the two closets' plans share one, pin them together there instead and Plot measures it: plot sheet line-up <job> <sheet> --at x,y --to <sheet> --to-at x,y. Give --at and --to-at twice when one plan is drawn turned." : "";
      return `${which} no length${list}: no plan shows both closets, so the Cable Schedule prints no feet and the Bill of Materials buys none. Type the measured length: plot riser backbone edit <job> --from "${first.from}" --to "${first.to}" --length 400.${pin}`;
    }
    case "alarmBusNoLength": {
      const first = warning.runs[0]!;
      const which = warning.runs.length === 1 ? `The alarm bus run ${first.tag} from ${first.from} to ${first.to} has` : `${warning.runs.length} alarm bus runs have`;
      const list = warning.runs.length === 1 ? "" : ` (${warning.runs.slice(0, 4).map((run) => `${run.tag}, ${run.from} to ${run.to}`).join("; ")}${warning.runs.length > 4 ? `; and ${warning.runs.length - 4} more` : ""})`;
      return `${which} no length${list}: no plan shows both closets, so the Cable Schedule prints no feet and the Bill of Materials buys none. Type the measured length: plot device set <job> ${first.module} --cableLength 250. Or pin the two closets' plans together at a spot they share, and Plot measures it: plot sheet line-up <job> <sheet> --at x,y --to <sheet> --to-at x,y.`;
    }
    case "backboneRiseOnly": {
      const first = warning.lines[0]!;
      const which = warning.lines.length === 1 ? `The backbone from ${first.from} to ${first.to} counts` : `${warning.lines.length} backbones count`;
      const list = warning.lines.length === 1 ? ` (${first.feet} ft)` : ` (${warning.lines.slice(0, 4).map((line) => `${line.from} to ${line.to}`).join("; ")}${warning.lines.length > 4 ? `; and ${warning.lines.length - 4} more` : ""})`;
      return `${which} only the rise between floors${list}: the closets' plans don't line up on the page, so Plot can't measure the run across, and the Cable Schedule and the Bill of Materials come up short. Pin the two plans together at a spot they share (a column or a stair): plot sheet line-up <job> ${first.fromSheet} --at x,y --to ${first.toSheet} --to-at x,y. Or type the measured length: plot riser backbone edit <job> --from "${first.from}" --to "${first.to}" --length 400.`;
    }
    case "runNoCloset":
      return warning.to
        ? `A home run on ${warning.number} goes to "${warning.to}", and no closet has that name, so its cables measure only to where it ends. Type a closet's name in its To field.`
        : `A home run on ${warning.number} names no closet, so its cables measure only to where it ends. Type a closet's name in its To field.`;
    case "otherFloorTag":
      return `${listed(warning.tags)} on ${warning.number} (${floorText(warning.floor).toLowerCase()}) ${warning.tags.length === 1 ? "carries a" : "carry"} floor ${floorLabel(warning.from)} ${warning.tags.length === 1 ? "tag" : "tags"} and ${warning.tags.length === 1 ? "runs" : "run"} to that floor's closet. Pick ${warning.tags.length === 1 ? "it" : "them"} and press Renumber, or leave ${warning.tags.length === 1 ? "it" : "them"} if you meant it.`;
    case "sameSpot":
      return `${warning.tags.length === 2 ? warning.tags.join(" and ") : listed(warning.tags)} sit on one spot on ${warning.number}. The plan shows them side by side. Move one if you meant two spots.`;
  }
}

/** Square inches below which a corner of the backing over the picture is not worth a warning. */
const PICTURE_UNDER_NOTES_SQ_IN = 2;

/**
 * How much of a picture plan (an aerial, a photo) the Notes list's white backing covers, in square inches,
 * and whether a blank strip beside the picture would hold the list. Null when it covers none, or the plan
 * is a PDF (its blank paper is read line by line where the notes settle).
 */
function notesOverPicture(sheet: Sheet): { squareIn: number; room: boolean } | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind === "pdf" || isLayerHidden(sheet.layerStates, underlay.layerId)) return null;
  const frame = sheet.notes ? notesFrameAsPrinted(sheet, (text) => text) : null;
  if (!frame || isLayerHidden(sheet.layerStates, frame.layerId)) return null;
  const words = notesBackingBox(frame);
  if (!words) return null;
  const view = viewportBoxInches(sheet);
  const shown = shownPlacement(underlay);
  const pic = { x0: Math.max(0, shown.xIn), y0: Math.max(0, shown.yIn), x1: Math.min(view.w, shown.xIn + shown.widthIn), y1: Math.min(view.h, shown.yIn + shown.heightIn) };
  const box = { x0: words.xIn - view.x, y0: words.yIn - view.y, x1: words.xIn - view.x + words.widthIn, y1: words.yIn - view.y + words.heightIn };
  const w = Math.min(pic.x1, box.x1) - Math.max(pic.x0, box.x0);
  const h = Math.min(pic.y1, box.y1) - Math.max(pic.y0, box.y0);
  if (!(w > 0 && h > 0) || w * h < PICTURE_UNDER_NOTES_SQ_IN) return null;
  // A strip of blank paper the list fits in: right, left, above or below the picture.
  const fits = (across: number, down: number): boolean => across >= words.widthIn && down >= words.heightIn;
  const room = fits(view.w - pic.x1, view.h) || fits(pic.x0, view.h) || fits(view.w, pic.y0) || fits(view.w, view.h - pic.y1);
  return { squareIn: Math.round(w * h), room };
}

/** Devices whose symbol sits under the Notes' printed words, in tag order. */
function devicesUnderNotes(devices: readonly Device[], sheet: Sheet): Device[] {
  const frame = sheet.notes ? notesFrameAsPrinted(sheet, (text) => text) : null;
  if (!frame || isLayerHidden(sheet.layerStates, frame.layerId)) return [];
  const words = notesBackingBox(frame);
  if (!words) return [];
  const view = viewportBoxInches(sheet);
  const x0 = words.xIn - view.x;
  const y0 = words.yIn - view.y;
  return devices
    .filter((device) => {
      const p = device.placement;
      if (p.kind !== "placed" || p.sheetId !== sheet.id || isDeviceHidden(sheet.layerStates, device)) return false;
      return p.xIn + p.widthIn / 2 > x0 && p.xIn - p.widthIn / 2 < x0 + words.widthIn && p.yIn + p.heightIn / 2 > y0 && p.yIn - p.heightIn / 2 < y0 + words.heightIn;
    })
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/** Text boxes on a plan with the Devices whose symbol's middle they cover, in tag order: one entry a box. */
function devicesUnderText(devices: readonly Device[], sheet: Sheet): { words: string; devices: Device[] }[] {
  if (sheet.kind !== "plan") return [];
  const here = devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && !isDeviceHidden(sheet.layerStates, device));
  if (here.length === 0) return [];
  const out: { words: string; devices: Device[] }[] = [];
  for (const shape of sheet.shapes) {
    // Words turned up a wire (a detached page's labels) are not boxes on a plan.
    if (shape.geom.kind !== "text" || !shape.geom.text.trim() || shape.geom.rotDeg || shape.turnDeg || isLayerHidden(sheet.layerStates, shape.layerId)) continue;
    const box = geomBox(shape.geom);
    const ink = textInkBoxes(shape.geom);
    const under = here
      .filter((device) => {
        const p = device.placement as Extract<Device["placement"], { kind: "placed" }>;
        if (!(p.xIn > box.xIn && p.xIn < box.xIn + box.widthIn && p.yIn > box.yIn && p.yIn < box.yIn + box.heightIn)) return false;
        // A box is wider and taller than its words: only a symbol that touches a letter counts (South Amboy, hub Nov 12).
        return ink.length === 0 || ink.some((line) => p.xIn + p.widthIn / 2 > line.x0 && p.xIn - p.widthIn / 2 < line.x1 && p.yIn + p.heightIn / 2 > line.y0 && p.yIn - p.heightIn / 2 < line.y1);
      })
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (under.length > 0) out.push({ words: shape.geom.text.trim().replace(/\s+/g, " ").slice(0, 40), devices: under });
  }
  return out;
}

/** Whether a match line's leg passes through the Notes frame, in Viewport inches. */
function matchLineCrossesNotes(sheet: Sheet): boolean {
  const notes = sheet.notes;
  if (!notes || !notes.notes.some((note) => note.text.trim())) return false;
  const view = viewportBoxInches(sheet);
  const box = { xIn: notes.xIn - view.x, yIn: notes.yIn - view.y, widthIn: notes.widthIn, heightIn: notes.heightIn };
  return sheet.shapes.some((shape) => shape.geom.kind === "matchline" && polylineToBox([shape.geom.a, shape.geom.b], box) === 0);
}

/** The fact alone, with no command: the desk puts its own button beside it. */
export function noRevisionFact(numbers: readonly string[]): string {
  const one = numbers.length === 1;
  return `${listed(numbers)} ${one ? "is" : "are"} on no recorded revision, so the Drawing List prints no X for ${one ? "it" : "them"}.`;
}
