import { deviceField, findBlock, oldUnitIsAnalog, plotMadeTag, typedCableFeet, wireGuardValue, type Device } from "../document/device.ts";
import { alarmBusSteps } from "./alarm-bus-length.ts";
import { alternateOf } from "../document/device-alternate.ts";
import { endOfSale, endOfSaleText, PTZ_HINT } from "../document/end-of-sale.ts";
import { catalogProduct } from "../document/typical-gen/presets/camera-swap.ts";
import { keptCableKeeps, keptParts, keptProblem, keptValue } from "../document/door-kept.ts";
import { aimOptics, deviceTypical, typicalCamera } from "../document/view-cone-resolve.ts";
import { pairLeavesHint } from "../document/door-leaves.ts";
import { viewAngleNote } from "../document/view-cone.ts";
import { pairDoorTwinCode } from "../document/pair-door-twin.ts";
import { masterStationTwinCode } from "../document/master-station-typical.ts";
import { accessButtonTwinCode } from "../document/access-button-typical.ts";
import { readerModelTwinCode, typedReaderWireHint } from "../document/reader-model-twin.ts";
import { lockFamilyHint } from "../document/wireless-lock-family.ts";
import { doorHardwareHints, readerMountHint, readerMountUnknown, doorHardwareText, noRexTwinCode } from "../document/door-hardware-words.ts";
import { gatewayProductOf, isGatewaySpec, lockLineOf } from "../document/panel-layout/wireless.ts";
import { isWirelessLock } from "../document/range-resolve.ts";
import { runsOfDevice } from "../document/links/resolve.ts";
import { isDataType } from "../document/links/slots.ts";
import { isSwitchPort } from "../document/switch-port.ts";
import { applyAction, type PlotAction, type PlotDocument } from "../document/model.ts";
import { isPagingSpeaker, speakerTap } from "../document/systems/paging-zones.ts";
import { purvisMicTwinCode } from "../document/systems/paging-purvis-mic.ts";
import { isExistingCable, type CableType } from "../document/cable-types.ts";
import { addedSwitches } from "../document/land-all.ts";
import { homeClosetOf } from "../document/links/index.ts";
import { closetSwitchByOthers } from "../document/closet-network.ts";
import { panelJob } from "../document/panel-layout/index.ts";
import { isPanelDevice } from "../document/panel-layout/doors.ts";
import { MERCURY_CONTROLLER, MERCURY_ENCLOSURE_BOARDS } from "../document/panel-layout/catalog.ts";
import { familyOfDoors } from "../document/panel-layout/build.ts";
import { closetPlanOf } from "../document/closets.ts";
import { deviceBuilding } from "../document/closet-homes.ts";
import { PATCHING_FIELDS, type PatchingField } from "../document/patching.ts";
import { SCHEDULE_FIELDS, type ScheduleField } from "../document/schedule.ts";
import { arg, ArgsError, bool, flag, flags, need, num, floorFlag, parsePairArg, readJson, type Args } from "./args.ts";
import { cableTypeList, deviceList } from "./describe.ts";
import { roomNumberOnlyNote, withDoorTagSpots } from "./door-tag-spots.ts";
import { deviceRefWords, findBlockRef, findCableTypeRef, findClosetRef, findDeviceRef, findSheetRef } from "./refs.ts";
import { cableRunsOf } from "../document/set-schedules/cable.ts";
import { renumberPick, renumberSeries } from "./renumber-order.ts";
import { read, write, type Command } from "./command-types.ts";
import { actionCatalog, actionFieldProblem } from "./actions-catalog.ts";
import { homeClosetActions, homeClosetHints } from "./commands-closet.ts";
import { closetPanelStep, type ClosetPanelWords } from "./closet-panel.ts";
import { libraryCopySteps } from "./library.ts";
import { indoorTwinCode } from "../document/camera-indoor-twin.ts";
import { poleTwinCode } from "../document/camera-pole-twin.ts";
import { wallTwinCode } from "../document/camera-wall-twin.ts";
import { wallTwinHint, wallTwinSiteCable, withPlanBuildingWalls } from "./camera-wall-rows.ts";
import { withDeckPendants } from "./camera-deck-rows.ts";
import { bothSpeakersHint, hornRoomCode, keepsTypicalTap, namedTypicalSpeakerModel, newSpeakerTap, speakerModelCode, speakerRoomCode, zoneVoltageTap } from "../document/paging-speaker-default.ts";
import { poeStationCable } from "../document/poe-station-cable.ts";
import { isMasterStation, masterStationCode } from "../document/master-station-cable.ts";
import { defaultCeiling, isSchoolJob } from "../document/paging-speaker-default.ts";
import { planCeilings } from "./plan-ceiling.ts";
import { findTypical, nextTypicalNumber, typicalCode, type Typical } from "../document/typicals.ts";
import { typicalOfDevice } from "../document/systems/host.ts";
import { wireGuardRefusal } from "../document/wire-guard.ts";
import { builtinTypicalsLibrary } from "../document/typicals-builtin.ts";
import { builtinOfCode, jobCopyOfLibrary, LIBRARY_CODE, libraryCodeOf, libraryCopyDrifted } from "../document/typical-numbers.ts";
import { verkadaModelHint } from "../document/model-hint.ts";
import { doubleControlledDoors, doubleDoorText, intercomModelClash, modelClashText } from "../document/door-controller-checks.ts";
import { deviceAddRows, deviceMoveRows, sourceName } from "./device-batch.ts";
import { aimTurns } from "./device-aim.ts";
import { readSurveyPages, surveyRows } from "./survey-import.ts";
import { readSystemSurveyorPages, type SystemSurveyorPage } from "./system-surveyor.ts";
import { readEdcVisioPages } from "./edc-visio.ts";
import { readMarkupPages } from "./markups.ts";
import { readVerkadaCsv, verkadaRows } from "./verkada-csv.ts";
import { accessDoors } from "../document/set-schedules/access.ts";
import { applySteps, openJob } from "./session.ts";
import { doorLandings, keepLandingsActions } from "./keep-landings.ts";
import type { Step } from "./session.ts";
import { dropUnusedNewTypicalsStep, newClockTypicalStep, newSignTypicalStep, newStrobeTypicalStep, retypedClockTypicalStep } from "./commands-strobe-typicals.ts";
import { drawingNumber, holdsDevices, notAFloorPlanMessage, type Sheet } from "../document/sheet.ts";
import { insideRing } from "../document/camera-area.ts";
import { BID_NOTE, holdsAlternates } from "../document/alternate-note.ts";
import { namedAreas } from "../document/sheet-named-areas.ts";
import { roomRing } from "./room-outline.ts";
import { isWork, statusFromWords } from "../document/device-status.ts";
import { cameraMounting, cameraView } from "../document/set-schedules/camera.ts";
import { bubbleCable } from "../document/set-schedules/table.ts";
import { isNightly } from "../document/nightly.ts";
import { VOLUME_CONTROL_MADE, volumeControlBlockSteps, volumeControlRows } from "./volume-control-block.ts";
import { CLOCK_BRIDGE_MADE, clockBridgeBlockSteps, clockBridgeRows } from "./clock-bridge-block.ts";

/** The floor plan a Device goes on; any other Sheet is refused in plain words before any change (bughunt 9). */
/** Each Device a delete renumbered, old tag to new, in the new tags' order (blind test set 3, job 03 bug 3). */
function renamedTags(before: ReadonlyMap<string, string>, devices: readonly Device[]): { from: string; to: string }[] {
  return devices
    .flatMap((device) => {
      const was = before.get(device.id);
      return was !== undefined && was !== device.name ? [{ from: was, to: device.name }] : [];
    })
    .sort((a, b) => a.to.localeCompare(b.to, undefined, { numeric: true }));
}

/** "HRN-1-40 to HRN-1-71 are now HRN-1-28 to HRN-1-59.": one line for each run of tags that moved together. */
function renumberedWords(moved: readonly { from: string; to: string }[]): string {
  const step = (a: string, b: string): boolean => {
    const x = /^(.*?)(\d+)$/.exec(a);
    const y = /^(.*?)(\d+)$/.exec(b);
    return !!x && !!y && x[1] === y[1] && Number(y[2]) === Number(x[2]) + 1;
  };
  const runs: { from: string[]; to: string[] }[] = [];
  for (const one of moved) {
    const last = runs[runs.length - 1];
    if (last && step(last.from[last.from.length - 1]!, one.from) && step(last.to[last.to.length - 1]!, one.to)) {
      last.from.push(one.from);
      last.to.push(one.to);
    } else runs.push({ from: [one.from], to: [one.to] });
  }
  const lines = runs.map((run) => (run.from.length === 1 ? `${run.from[0]} is now ${run.to[0]}.` : `${run.from[0]} to ${run.from[run.from.length - 1]} are now ${run.to[0]} to ${run.to[run.to.length - 1]}.`));
  return `The tags after the deleted ones moved down to close the gap. Use the new tags: ${lines.join(" ")} Add --gap to keep tags as they are.`;
}

function floorPlanRef(doc: PlotDocument, ref: string, verb: "Place" | "Move") {
  const sheet = findSheetRef(doc, ref);
  if (!holdsDevices(sheet)) throw new Error(notAFloorPlanMessage(doc, sheet, verb));
  return sheet;
}

/**
 * After --model: a camera whose Model names a Verkada camera of another Block
 * gets a one-line hint naming the Block that has its Typical. Plot never
 * switches the Typical on its own (decisions audit 4).
 */
function withModelHints(ctx: Parameters<Command["run"]>[0], args: Args, result: unknown, refs: () => string[]): unknown {
  if ((flag(args, "model") === undefined && flag(args, "typical") === undefined && flag(args, "door") === undefined) || typeof result !== "object" || result === null) return result;
  const hints = read(ctx, args, (doc) => {
    const names = new Set<string>();
    const each = refs().flatMap((ref) => {
      try {
        const device = findDeviceRef(doc, ref);
        names.add(device.name);
        const hint = verkadaModelHint(doc, device);
        // A Model that names another intercom than the Typical draws (a TD52 on A45; blind test set 4 job 02, bug 2).
        const clash = intercomModelClash(doc, device);
        return [...(hint ? [`${device.name}: ${hint}`] : []), ...(clash ? [modelClashText(clash)] : [])];
      } catch {
        return [];
      }
    });
    return [...each, ...doubleDoorHints(doc, names)];
  });
  return hints.length > 0 ? { ...result, hints } : result;
}

/** `--surface Wall` or an outside Location on a multisensor still on its pendant: the outdoor wall mount to give it (camera-wall-rows.ts). */
function withWallHints(ctx: Parameters<Command["run"]>[0], args: Args, result: unknown, refs: () => string[]): unknown {
  if ((flag(args, "surface") === undefined && flag(args, "location") === undefined) || flag(args, "typical") !== undefined || typeof result !== "object" || result === null) return result;
  const found = read(ctx, args, (doc) => refs().flatMap((ref) => {
    try {
      const hint = wallTwinHint(doc, findDeviceRef(doc, ref).id, arg(args, 0, "the job"));
      return hint ? [hint] : [];
    } catch {
      return [];
    }
  }));
  if (found.length === 0) return result;
  const had = (result as { hints?: unknown }).hints;
  return { ...result, hints: [...(Array.isArray(had) ? had : []), ...found] };
}

/** `--closet` in another building: a hint that names the Device's own building's closet (commands-closet.ts homeClosetHints). */
function withClosetHints(ctx: Parameters<Command["run"]>[0], args: Args, result: unknown, refs: () => string[]): unknown {
  if (flag(args, "closet") === undefined || typeof result !== "object" || result === null) return result;
  const hints = read(ctx, args, (doc) => {
    const ids = refs().flatMap((ref) => {
      try {
        return [findDeviceRef(doc, ref).id];
      } catch {
        return [];
      }
    });
    return homeClosetHints(doc, ids, args);
  });
  if (hints.length === 0) return result;
  const had = (result as { hints?: string[] }).hints ?? [];
  return { ...result, hints: [...had, ...hints] };
}

/** `--leaves 2` on a single-door Typical: what Plot buys twice, or that it can't (door-leaves.ts; blind test set 10 job 02). */
function withLeavesHints(ctx: Parameters<Command["run"]>[0], args: Args, result: unknown, refs: () => string[]): unknown {
  if (typeof result !== "object" || result === null || (flag(args, "leaves") === undefined && flag(args, "typical") === undefined)) return result;
  const leaves = read(ctx, args, (doc) => refs().flatMap((ref) => {
    try {
      const device = findDeviceRef(doc, ref);
      return [pairLeavesHint(device, deviceTypical(doc, device) ?? undefined) ?? ""].filter(Boolean);
    } catch {
      return [];
    }
  }));
  return leaves.length ? { ...result, leaves } : result;
}

/**
 * A reader and an intercom on one door, each buying its lock, once one of the named Devices is in the pair: job check
 * stops on it, and `device set --typical` or `device add` that made it said nothing (blind test set 4 job 02 round 3,
 * bug 3: IC-1-01 set to A45 beside CR-1-02 on A44 at the front entrance).
 */
function doubleDoorHints(doc: PlotDocument, names: ReadonlySet<string>): string[] {
  return doubleControlledDoors(doc).filter((item) => names.has(item.reader) || names.has(item.intercom)).map(doubleDoorText);
}

/**
 * A camera cell cleared with "" that still prints: the Camera Schedule fills an empty Mount Height, Surface,
 * Ceiling Type or Wall Type from the Typical's mount, so the reply said ok and the cell stayed (hub, Hoboken
 * and Clifton, 2026-11-12). The reply says what prints and how to print other words.
 */
function withStillPrints(ctx: Parameters<Command["run"]>[0], args: Args, result: unknown, refs: () => string[]): unknown {
  const cleared = (["mountHeight", "surface", "ceilingType", "wallType"] as const).filter((key) => flag(args, key) !== undefined && flag(args, key)!.trim() === "");
  if (cleared.length === 0 || typeof result !== "object" || result === null) return result;
  const notes = read(ctx, args, (doc) =>
    refs().flatMap((ref) => {
      try {
        const device = findDeviceRef(doc, ref);
        const [surface, ceiling, wall] = cameraMounting(doc, device);
        const prints = { mountHeight: cameraView(doc, device).mount, surface, ceilingType: ceiling, wallType: wall };
        return cleared.filter((key) => prints[key]).map((key) => `${device.name}: --${key} is empty, so the Camera Schedule prints "${prints[key]}" from its Typical's mount. To print other words type them, like --${key} "Field verify".`);
      } catch {
        return [];
      }
    }),
  );
  return notes.length > 0 ? { ...result, stillPrints: notes } : result;
}

/** Devices after the first positional (the job): one or more tags. */
function deviceRefs(args: Args, doc?: PlotDocument, known?: (ref: string) => boolean): string[] {
  // Tags split by commas name each one, as `pathway add --devices` takes them: "C-1-02,C-1-03" read as one tag and the
  // miss listed every tag without saying why (blind test 2 round 5, job 06 bug 2). With the job in hand a list of
  // building-named tags splits too (refs.ts deviceRefWords).
  const refs = doc ? deviceRefWords(doc, args.positional.slice(1), known) : args.positional.slice(1).flatMap((ref) => ref.split(",").map((one) => one.trim()).filter(Boolean));
  if (refs.length === 0) throw new Error("Name at least one Device by its tag, like C-1-01");
  return refs;
}

/**
 * A camera given a door Typical, or a door given a camera's: refused, with the way to the cable of the same code. A1 is
 * a card reader door and the CAT 6 cable both, so a camera on "A1" took a panel port, moved other doors to another ACP
 * and bought a lock (issue 763).
 */
function wrongKindTypical(document: PlotDocument, deviceId: string, text: string): string | null {
  const device = document.devices.find((one) => one.id === deviceId);
  const figure = document.stencil.blocks.find((block) => block.id === device?.blockId)?.figure;
  const code = text.trim().toUpperCase();
  // device set asks before the library's Typical comes in, so a code the job lacks is read from the library.
  const kind = (document.typicals.find((one) => typicalCode(one).toUpperCase() === code) ?? builtinOfCode(code))?.kind;
  const camera = figure === "camera" && kind === "door";
  if (!device || (!camera && !((figure === "cardReader" || figure === "lock") && kind === "camera"))) return null;
  const cable = document.cableTypes.some((type) => type.code.toUpperCase() === code) ? ` For the cable ${code}, use --cable ${code}.` : "";
  return `${device.name} is a ${camera ? "camera" : "door"}, and ${code} is a ${kind} Typical. Pick a ${camera ? "camera Typical, like N1" : "door Typical, like A1"}.${cable}`;
}

/** The facts `device add` and `device set` can write, by flag, as the Schedule and Patching grids write them. */
function fieldActions(document: PlotDocument, deviceId: string, args: Args): PlotAction[] {
  const out: PlotAction[] = [];
  // --wireGuard yes on a Device Plot buys no guard for is refused, never an ok that buys nothing (wire-guard.ts).
  const guard = flag(args, "wireGuard");
  const guarded = guard !== undefined && wireGuardValue(guard) === "Yes" ? document.devices.find((one) => one.id === deviceId) : undefined;
  const refusal = guarded ? wireGuardRefusal(document, guarded) : null;
  if (refusal) throw new ArgsError(refusal);
  for (const field of SCHEDULE_FIELDS) {
    const value = flag(args, field);
    if (value !== undefined && field !== "type") out.push({ type: "editScheduleField", deviceId, field: field as ScheduleField, value });
  }
  for (const field of PATCHING_FIELDS) {
    const value = flag(args, field);
    if (value !== undefined && field !== "description") out.push({ type: "editPatchingField", deviceId, field: field as PatchingField, value });
  }
  const typical = flag(args, "typical");
  if (typical !== undefined) {
    const text = jobTypicalCode(document, typical);
    const wrong = wrongKindTypical(document, deviceId, text);
    if (wrong) throw new ArgsError(wrong);
    out.push({ type: "setDeviceLinkText", deviceId, field: "typical", text });
  }
  const cable = flag(args, "cable");
  if (cable !== undefined) out.push({ type: "setDeviceLinkText", deviceId, field: "cable", text: cable });
  const tag = flag(args, "tag");
  if (tag !== undefined) out.push({ type: "editScheduleField", deviceId, field: "tag", value: tag });
  return out;
}

/**
 * The code the job knows a Typical by. After Renumber Typicals the job's N2 is
 * still found by its library code, N14 (ruling 2026-10-03); the job's own
 * code wins when it has one (bughunt 5).
 */
export function jobTypicalCode(document: Pick<PlotDocument, "typicals">, text: string): string {
  if (LIBRARY_CODE.test(text)) {
    const copy = jobCopyOfLibrary(document.typicals, text);
    if (copy) return typicalCode(copy);
    // A fresh copy comes in: name the code it will take, not an edited copy's library code (hub job 138 gap 3).
    const source = builtinOfCode(text);
    if (!source) return text.replace(LIBRARY_CODE, "");
    const taken = document.typicals.some((t) => t.family === source.family && t.number === source.number);
    return taken ? `${source.family}${nextTypicalNumber(document.typicals, source.family)}` : typicalCode(source);
  }
  const ref = text.trim();
  const byId = findTypical(document.typicals, ref);
  if (byId) return typicalCode(byId);
  const want = ref.toUpperCase();
  if (!want || document.typicals.some((t) => typicalCode(t).toUpperCase() === want)) return text;
  const hit = document.typicals.find((t) => libraryCodeOf(t).toUpperCase() === want && !libraryCopyDrifted(t));
  return hit ? typicalCode(hit) : text;
}

/** `--alternate 1`: the add alternate the bid prices these Devices in; 0 or base puts them back in the base bid (device-alternate.ts). */
function alternateActions(doc: PlotDocument, ids: readonly string[], args: Args): PlotAction[] {
  const want = flag(args, "alternate");
  if (want === undefined) return [];
  const text = want.trim().toLowerCase().replace(/^(add\s+)?alternate\s*/, "");
  const n = text === "" || text === "0" || text === "base" || text === "none" ? null : /^\d{1,2}$/.test(text) ? Number(text) : NaN;
  if (Number.isNaN(n)) throw new ArgsError(`--alternate takes the add alternate's number, like 1, or 0 for the base bid, not "${want}".`);
  const devices = doc.devices.filter((device) => ids.includes(device.id));
  if (devices.every((device) => alternateOf(device) === n)) return [];
  const set: PlotAction = { type: "setDeviceAlternate", deviceIds: [...ids], alternate: n };
  return [set, ...bidNoteActions(doc, applyAction({ document: doc, action: set }), devices)];
}

/**
 * Each plan that holds the changed Devices gets the bid note while it holds an add alternate's Devices, and loses it
 * once it holds none (alternate-note.ts): RSA marks the alternate on its plan by a sheet note (set 9 job 04, SN-E201).
 */
function bidNoteActions(before: PlotDocument, after: PlotDocument, changed: readonly Device[]): PlotAction[] {
  const sheetIds = [...new Set(changed.flatMap((device) => (device.placement.kind === "placed" ? [device.placement.sheetId] : [])))];
  return sheetIds.flatMap((sheetId): PlotAction[] => {
    const sheet = before.sections.flatMap((section) => section.sheets).find((one) => one.id === sheetId);
    if (!sheet) return [];
    const note = sheet.notes?.notes.find((one) => one.text.trim() === BID_NOTE);
    const wants = holdsAlternates(after.devices, sheetId);
    if (wants && !note && sheet.notes) return [{ type: "addNoteItem", sheetId, text: BID_NOTE } as PlotAction];
    if (wants && !note) {
      // A plan whose notes were taken off gets a Notes block holding the bid note alone.
      const add = { type: "addNotes", sheetId } as PlotAction;
      const first = applyAction({ document: before, action: add }).sections.flatMap((section) => section.sheets).find((one) => one.id === sheetId)?.notes?.notes[0];
      return first ? [add, { type: "editNote", sheetId, noteId: first.id, text: BID_NOTE } as PlotAction] : [];
    }
    if (!wants && note) return [{ type: "deleteNote", sheetId, noteId: note.id } as PlotAction];
    return [];
  });
}

const FIELD_HELP = `--description, --location, --model, --mountHeight, --door, --hardware, --panel ACP-1, --hub GW-1-02 (pins a wireless lock to that gateway or hub, over the nearest one; none goes back to the nearest), --zone (a paging zone; an amplifier lists its channels' zones split by commas, and a zone name that holds a comma goes in quotes), --tap "2 W @ 25 V" (a paging speaker's tap and line voltage: the speaker detail, the AV and Paging Schedule and closet amps follow it; blank takes the Typical's, 1 W @ 70 V), --fireRelease, --surface, --ceilingType (a new SPK in a lay-in grid ceiling, like --ceilingType "2x2 grid", takes V20, the 2x2 drop-in; one whose --location says stair takes V22, the angled wall speaker), --wallType, --exitSupply, --closet "IDF 1"|none (runs to no closet)|floor (back to the floor rule), --tag, --oldTag (its tag on the drawings you rebuilt from, kept for find and printed nowhere), --oldModel "Analog dome" (the unit a Replace Device takes off; an analog or coax one gets new cable, never --reuse-cable), --kept "lock, contact, rex" (what of an access control door stays on a retrofit: reader, lock, contact, REX, all or none; kept parts are not bought; device status --keep sets it with the cable), --spot assumed|unknown (a spot nobody has confirmed: the plan prints a ? by the symbol and the Pending RFI Log lists it; blank or known clears it), --lockModel "HES 9400-630" (this door's lock when it differs from its Typical's; the BOM buys it), --cableLength 85 (a cable length in feet typed by hand, for a Sheet with no scale to measure on; it wins over Plot's own length, blank measures again; TBD when nobody knows the length yet: the Length cell prints TBD and Issue says so once), --extender yes (a PoE extender midway on a long CAT6 run: the run may go 590 ft and the BOM buys a TRENDnet TPE-P521ES), --lockPower "at door" (a supply at the door powers this door's lock, as a TD53 strike on a local supply: Plot gives it no panel lock output and its power run is a few feet at the door; blank goes back to the panel's lock supply), --link sure-fi (a door that reaches its panel over a Sure-Fi wireless reader link: its cables stop at the Sure-Fi Remote Interface at the door, the riser draws it across a wireless link, and the BOM buys one Access Pro kit; blank is wired), --leaves 2 (a pair of doors on a single-door Typical: each Typical row marked one per leaf buys twice, and on a Typical that marks none the door contact buys twice and the lock stays on one leaf; the reply says which under leaves; blank is one door), --alarmDelay "Entry/Exit Delay" (an alarm contact or motion's zone type for the Intrusion Zone Schedule: Instant, Entry/Exit Delay, Exit Only, Interior Follower, 24 Hour), --alarmArea "1A" (the burglary area an alarm point arms with, Bosch's area or DSC's partition: the Intrusion Zone Schedule prints an Area column once any Device has one), --wireGuard yes (a wire guard over an alarm motion sensor or glass break, as in a gym: the BOM buys an STI-9621 for a motion and an STI-9604 for a glass break; over an Axis D4200-VE strobe speaker an American Time G2002, over a C1710 display speaker a G2018; any other Device refuses it; blank takes it off), --slcRun 2 (the BSLC run a NAPCO single-point module rides: modules with the same number chain on their own run from the panel, so one long run splits in two; blank rides the run Plot picks), --reach cable|cell|wifi (how it reaches the network: the owner's LAN, an LTE modem straight to the cloud, or its own Wi-Fi gateway at the Device such as a Verkada GW31-E on a pole, which homes it to no closet and pulls no cable; blank follows the model, and the System Diagram draws a cell Device under a cell cloud and a Wi-Fi Device on a dashed wireless link; a Device that reaches its closet over a point-to-point link already drawn between buildings takes --switch with the radio at its own building, like --switch PTP-1-02: its cable runs to that radio and measures there), --channel24 1 --channel5 36 --channel6 37 --txPower "14 dBm" --antenna "Omni, down" (a Wi-Fi access point's radio plan from a predictive survey: its channel on each band, transmit power and antenna or aim; the Wi-Fi Schedule prints them once any access point has one), --recordKbps 7068 --fps 10 --motion 40 --recordDays 30 (what a recorder camera records at, for the Storage and Bandwidth table; blank takes 10 FPS, 100 %, 30 days and the 4K/5M rate), --typical A1 (prints that Typical on its detail Sheet, like L01, and adds that Sheet when needed; a library code the job lacks, like A7, comes in from the library; library:V2 takes the library's V2 even when the job has its own V2), --cable "2xA1" (default goes back to the Typical's cable; blank leaves the Device with no cable), --alternate 1 (prices it in Add Alternate 1, apart from the base bid: the Bill of Materials lists it after the base lines and its schedule row says Add Alternate 1 in a Bid column; 0 puts it back in the base bid), and the Patching fields --switch --switchPort --patchPanelPort --vlan --ip --subnetMask --gateway --mac`;

/**
 * `--hub GW-1-02` on a wireless lock: the lock pairs with that gateway, not the nearest one (blind test set 4 job 01,
 * gap 5: EDC's door map names each lock's PIM, and a farther hub may take a lock to even the load). It is written to
 * the lock's Panel field, which the pairing reads (panel-layout/wireless.ts pairLocks); "none" clears it.
 */
export function hubArgs(doc: PlotDocument, args: Args, ids: readonly string[]): Args {
  const hub = flag(args, "hub");
  if (hub === undefined) return args;
  if (flag(args, "panel") !== undefined) throw new ArgsError("Give --hub or --panel, not both: --hub writes the lock's Panel.");
  const flags = new Map(args.flags);
  flags.delete("hub");
  if (/^\s*(none|nearest)?\s*$/i.test(hub)) return { ...args, flags: new Map([...flags, ["panel", [""]]]) };
  const gateway = findDeviceRef(doc, hub.trim());
  const spec = deviceTypical(doc as never, gateway)?.wiring;
  if (!isGatewaySpec(spec)) throw new ArgsError(`${gateway.name} is no wireless lock gateway or hub. Give one, like GW-1-02.`);
  for (const id of ids) {
    const lock = doc.devices.find((device) => device.id === id)!;
    if (!isWirelessLock(doc as never, lock)) throw new ArgsError(`${lock.name} is no wireless lock, so it pairs with no hub. --hub is for wireless locks.`);
    const line = lockLineOf(deviceTypical(doc as never, lock)?.wiring);
    const other = gatewayProductOf(spec)?.line ?? null;
    if (line && other && line !== other) throw new ArgsError(`${lock.name}'s lock cannot talk to ${gateway.name}: they use different radios (${gatewayProductOf(spec)!.model}).`);
  }
  return { ...args, flags: new Map([...flags, ["panel", [gateway.name]]]) };
}

/** Why --reuse-cable left these Devices on new cable: their old camera ran on coax. */
export function analogCableNote(tags: readonly string[]): string {
  const list = tags.length === 1 ? tags[0]! : `${tags.slice(0, -1).join(", ")} and ${tags.at(-1)}`;
  const one = tags.length === 1;
  return `${list} ${one ? "keeps its" : "keep their"} new cable: ${one ? "its" : "their"} old ${one ? "camera is" : "cameras are"} analog, on coax, so the swap runs new CAT 6. To reuse the coax, give ${one ? "it" : "them"} a coax Cable Type by hand.`;
}

/**
 * The Devices \`device set\` names: tags, or a Sheet (B01) for every Device placed on it, so a cable length a drop on a plan
 * with no scale is one command, as EDC's calc carries one figure a drop (Trenton McKnight, job 172 gap 5: 200 ft for each
 * of 57 drops). With --cableLength a Sheet names only its Devices that have a cable.
 */
function setRefIds(doc: PlotDocument, args: Args): string[] {
  const ids: string[] = [];
  let sheetNamed = false;
  for (const ref of deviceRefs(args, doc, (one) => refNames(doc, one))) {
    try {
      ids.push(findDeviceRef(doc, ref).id);
      continue;
    } catch (error) {
      let sheet;
      try {
        sheet = findSheetRef(doc, ref);
      } catch {
        throw error;
      }
      const cabled = flag(args, "cableLength") !== undefined ? new Set(cableRunsOf(doc as never).map((run) => run.deviceId)) : null;
      const ring = withinRing(sheet, args);
      const on = doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && (!cabled || cabled.has(device.id)) && (!ring || insideRing({ xIn: device.placement.xIn, yIn: device.placement.yIn }, ring)));
      if (on.length === 0) throw new Error(`${ref.toUpperCase()} holds no Device${cabled ? " with a cable" : ""}${ring ? ` inside ${flag(args, "within")}` : ""}.`);
      ids.push(...on.map((device) => device.id));
      sheetNamed = true;
    }
  }
  if (flag(args, "within") !== undefined && !sheetNamed) throw new ArgsError('--within picks Devices on a Sheet. Name the Sheet in place of tags, like plot device set <job> B04 --within "10,2 20,8" --closet TR2.');
  return [...new Set(ids)];
}

/** A Device's tag, or its id where two buildings share the tag ("C-1-01" in TR1 and TR2's buildings). */
function uniqueRef(doc: PlotDocument, id: string): string {
  const name = doc.devices.find((device) => device.id === id)!.name;
  return doc.devices.filter((device) => device.name.trim().toLowerCase() === name.trim().toLowerCase()).length === 1 ? name : id;
}

/**
 * `--within` with a Sheet named in place of tags: only the Devices inside that area. Two corners or an outline in
 * Viewport inches, or the name of a room or area outlined on the Sheet (a zone or a Sheet area). Anchorage's zone plans
 * send each telecom room the cameras in its zone, and homing them took 10 commands of typed tags (blind test set 9 job
 * 04 round 3): `device set <job> B04 --within "TR2 zone" --closet TR2` homes a zone at once.
 */
function withinRing(sheet: Sheet, args: Args): { xIn: number; yIn: number }[] | null {
  const text = flag(args, "within");
  if (text === undefined) return null;
  if (!text.trim() || text === "true") throw new ArgsError('--within takes an area: two corners like "10,2 20,8", an outline, or a room named on the Sheet.');
  if (/^[\d.,\s-]+$/.test(text.trim())) return roomRing(text).map((p) => ({ xIn: p.xIn, yIn: p.yIn }));
  const want = text.trim().toLowerCase();
  const hit = namedAreas(sheet).find((one) => one.name.trim().toLowerCase() === want);
  if (!hit) throw new ArgsError(`${drawingNumber(sheet.id)} has no room or area named "${text.trim()}". Its named areas: ${namedAreas(sheet).map((one) => one.name).join(", ") || "none yet"}. Outline one with plot camera room, or give two corners like "10,2 20,8".`);
  return hit.ring;
}

/** A Device whose Typical is a door's: its reader, lock, contact and REX are what --keep names. */
function isDoorDevice(doc: PlotDocument, device: Device): boolean {
  return typicalOfDevice(doc, device)?.kind === "door";
}

/**
 * The Devices one word of \`device status\` names: a tag, or \`all\` or a Sheet (B01) for every access control door in the
 * job or on that Sheet, so a whole retrofit is one command (KAL-693: Lopatcong MS keeps every door's lock and cable).
 */
/**
 * A Device marked Remove goes back to its tag on the old drawings (`--oldTag`), in place of the new number Plot gave
 * it: a removed camera is old work, not part of the new run (blind test set 9 job 04 round 2: SN C-1-37 to C-1-39 after
 * a C-1-19 run; RSA's demolition plans SN-E101 and PU-E101 give the cameras to remove no new tag). A tag he typed, or an
 * old tag another Device already holds, stays.
 */
function oldTagSteps(doc: PlotDocument, ids: readonly string[]): PlotAction[] {
  const taken = new Set(doc.devices.map((device) => device.name.trim().toLowerCase()));
  return ids.flatMap((id): PlotAction[] => {
    const device = doc.devices.find((one) => one.id === id);
    const old = device ? deviceField(device, "oldTag").trim() : "";
    if (!device || !old || old.toLowerCase() === device.name.trim().toLowerCase() || taken.has(old.toLowerCase())) return [];
    if (!plotMadeTag(device, doc.stencil.series.find((series) => series.id === device.seriesId))) return [];
    taken.add(old.toLowerCase());
    return [{ type: "editScheduleField", deviceId: id, field: "tag", value: old }];
  });
}

/** Whether one ref names a Device, a Sheet or all, as statusRefIds and setRefIds read it. */
function refNames(doc: PlotDocument, ref: string): boolean {
  try {
    return statusRefIds(doc, ref).length >= 0;
  } catch {
    return false;
  }
}

export function statusRefIds(doc: PlotDocument, ref: string): string[] {
  // all and a Sheet name the access control doors; on a job or Sheet with no door they name every Device there. A
  // camera job refused `device status <job> all owner` with "holds no access control door" (blind test 11 job 04, KAL-612
  // fixes 173 item 6), so its 27 owner cameras were marked one by one.
  const doorsOr = (devices: readonly PlotDocument["devices"][number][]): string[] => {
    const doors = devices.filter((device) => isDoorDevice(doc, device));
    return (doors.length > 0 ? doors : devices).map((device) => device.id);
  };
  if (/^all$/i.test(ref.trim()) && !doc.devices.some((device) => device.name.toLowerCase() === "all")) return doorsOr(doc.devices);
  try {
    return [findDeviceRef(doc, ref).id];
  } catch (error) {
    let sheet;
    try {
      sheet = findSheetRef(doc, ref);
    } catch {
      throw error;
    }
    return doorsOr(doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id));
  }
}

/** Why --keep cannot go on these Devices with this status, thrown; nothing when it can. */
function keepProblem(doc: PlotDocument, ids: readonly string[], status: string, keep: string): void {
  const words = keep.replace(/\bcables?\b|\bwiring\b/gi, "").replace(/^[\s,]+|[\s,]+$/g, "");
  const alarms = ids.map((id) => doc.devices.find((one) => one.id === id)!).filter((device) => isAlarmDevice(doc, device));
  if (alarms.length > 0) {
    // An intrusion sensor kept on a new panel (KAL-612 fixes 141): its own unit stays and is not bought; its cable is new
    // unless --keep names cable too. Existing alone keeps it off cable, so a rewired sensor is New with --keep device.
    if (status === "existing") throw new Error(`An existing Device stays off cable and labor. To keep ${alarms.length === 1 ? "a sensor" : "sensors"} and wire ${alarms.length === 1 ? "it" : "them"} to the new panel, use new --keep device (add cable when the old wire stays too).`);
    if (status !== "new") throw new Error("--keep on an intrusion Device says its own unit stays on the new panel. Use it with new: plot device status <job> DPC-1-01 new --keep device.");
    if (alarms.length < ids.length) throw new Error("Keep the intrusion Devices and the access control doors in two commands: --keep names a door's parts, or an intrusion Device's own unit.");
    if (words && !/^(all|none|no|clear)$/i.test(words) && !wordsOfKeep(words).every((word) => ALARM_KEEP_WORDS.test(word))) throw new Error(`--keep on an intrusion Device takes device and cable, or all, or none. "${words}" is not one of them.`);
    return;
  }
  const problem = words && !/^all$/i.test(words.trim()) ? keptProblem(words) : null;
  if (problem) throw new Error(problem.replace("Kept takes reader", "--keep takes reader").replace("or all, or none", "cable, or all, or none"));
  if (status !== "new" && status !== "replace") throw new Error("--keep says what of a door stays. Use it with new (a door getting a new controller) or replace (a new reader in place of the old one).");
  const notDoors = ids.map((id) => doc.devices.find((one) => one.id === id)!).filter((device) => !isDoorDevice(doc, device));
  if (notDoors.length) throw new Error(`--keep is for access control doors. ${notDoors.map((device) => device.name).join(", ")} ${notDoors.length === 1 ? "has" : "have"} no door Typical.`);
  if (status === "replace" && /\b(all|readers?|intercoms?|card readers?)\b/i.test(words)) throw new Error("A Replace door gets a new reader, so it cannot keep its old one. Say what else stays, like --keep lock,contact,rex,cable, or use new --keep reader,... when only the controller changes.");
}

/** A Device on an intrusion alarm Typical (kind "alarm"): --keep names its own unit, not a door's parts. */
function isAlarmDevice(doc: PlotDocument, device: Device): boolean {
  return typicalOfDevice(doc, device)?.kind === "alarm";
}
const ALARM_KEEP_WORDS = /^(devices?|sensors?|detectors?|units?|contacts?|door contacts?|motions?|motion sensors?|glass ?breaks?|panic buttons?|keypads?)$/i;
const wordsOfKeep = (text: string): string[] => text.split(/,|;|\band\b|\+/i).map((word) => word.trim()).filter(Boolean);

/** A BK22 keypad Typical on RS-485 (library I3 and the job's copies), not the PoE one (I13). */
function rs485Keypad(typical: Typical | undefined): boolean {
  const words = (typical?.parts ?? []).map((part) => `${part.partNumber} ${part.description}`).join(" ");
  return !!typical && /BK22/i.test(words) && !/\bPoE\b/i.test(`${words} ${typical.title} ${typical.subtitle ?? ""}`);
}

/** The new cable an existing, reused twin was made from (D1X to D1), or the type itself. */
function baseCableOf(doc: PlotDocument, type: CableType): CableType {
  return isExistingCable(type) && /X$/i.test(type.code) ? doc.cableTypes.find((one) => !isExistingCable(one) && one.code.toUpperCase() === type.code.slice(0, -1).toUpperCase()) ?? type : type;
}

/**
 * `device status ... --keep lock,contact` (no cable): each Device's reused twins go back to the new cable they were made
 * from (A1X to A1), so dropping cable from --keep buys new cable again, as --keep none does.
 */
export function newCableActions(doc: PlotDocument, ids: readonly string[]): PlotAction[] {
  const out: PlotAction[] = [];
  for (const id of ids) {
    const device = doc.devices.find((one) => one.id === id)!;
    const spec = bubbleCable(doc as never, device);
    if (spec.kind !== "list") continue;
    let changed = false;
    const text = spec.items.flatMap((item) => {
      const found = doc.cableTypes.find((one) => one.id === item.cableTypeId);
      if (!found) return [];
      const base = baseCableOf(doc, found);
      if (base !== found) changed = true;
      return [`${item.count > 1 ? `(${item.count})` : ""}${base.code}`];
    }).join(", ");
    if (changed && text) out.push({ type: "setDeviceLinkText", deviceId: id, field: "cable", text });
  }
  return out;
}

/**
 * `device status ... replace --reuse-cable`: each Device's cables become their existing, reused twins (A1 to A1X, made
 * once from A1's words), so a forklift swap on the old wire is one command, not a hand Cable Type and --cable on every
 * Device (Greenwich Twp, hub job 150 gap 5).
 */
export function reuseCableActions(doc: PlotDocument, ids: readonly string[], keptText?: string): PlotAction[] {
  const out: PlotAction[] = [];
  // An existing twin back to the cable it was made from (D1X to D1), so a second --keep starts over from the new cable.
  const baseOf = (type: CableType): CableType => baseCableOf(doc, type);
  const made = new Map<string, string>();
  const twin = (type: CableType): string => {
    if (isExistingCable(type)) return type.code;
    const known = made.get(type.id) ?? doc.cableTypes.find((one) => isExistingCable(one) && one.code.toUpperCase() === `${type.code}X`.toUpperCase())?.code;
    if (known) return known;
    const code = `${type.code}X`;
    if (doc.cableTypes.some((one) => one.code.toUpperCase() === code.toUpperCase())) throw new Error(`${code} is already a Cable Type that is not existing cable. Mark it existing (plot cable edit <job> ${code} --existing yes) or give the Devices their cable by hand.`);
    out.push({ type: "addCableType", cableType: { code, description: type.description, application: `Existing Cable Reused, ${type.application}`, installation: type.installation, maker: "", partNumber: "", existing: true } });
    made.set(type.id, code);
    return code;
  };
  for (const id of ids) {
    const device = doc.devices.find((one) => one.id === id)!;
    // The cable its bubble shows, a panel's own network drop too (Mt Holly, KAL-699 gap 12: the AC62s on the Troves' drops).
    const spec = bubbleCable(doc as never, device);
    if (spec.kind !== "list") continue;
    // A door retrofit: a leg from the junction box to a new lock or push button gets new wire (blind test 01, round 3 bug 2).
    const kept = keptText === undefined ? keptParts(device) : keptParts({ fields: { kept: keptText } });
    const typical = kept.size > 0 ? typicalOfDevice(doc, device) : null;
    const text = spec.items.flatMap((item) => {
      const found = doc.cableTypes.find((one) => one.id === item.cableTypeId);
      if (!found) return [];
      const type = baseOf(found);
      const code = !typical || keptCableKeeps(kept, typical, type.code) ? twin(type) : type.code;
      return [`${item.count > 1 ? `(${item.count})` : ""}${code}`];
    }).join(", ");
    if (text) out.push({ type: "setDeviceLinkText", deviceId: id, field: "cable", text });
  }
  return out;
}

/**
 * A BK22 given a CAT6 cable (--cable A1) runs on PoE: it takes Type I13 (Touchscreen Keypad on PoE), whose wiring
 * lands that cable on the closet switch, in place of the RS-485 Typical and a hand cable nothing lands (Loki 3PL
 * and Herno, hub jobs 60 and 61: "Not landed" and "No terminal").
 */
function poeKeypadArgs(typicals: readonly (Typical | undefined)[], args: Args): Args {
  const cable = flag(args, "cable");
  if (flag(args, "typical") !== undefined || cable === undefined || !/^\s*(\(?\d+\)?\s*x?\s*)?A\d+[A-Z]?\s*$/i.test(cable)) return args;
  if (typicals.length === 0 || !typicals.every(rs485Keypad)) return args;
  const next = new Map(args.flags);
  next.delete("cable");
  next.set("typical", ["I13"]);
  return { ...args, flags: next };
}

/**
 * `--door D-1-04`, the door's name as the pages print it, joins that door: the Door field holds a member's tag, so a
 * printed name no Device or Door field carries is turned into the door's lead tag (CR-1-04). OneKey Omega (hub job
 * 85 gap 3): the intercom took a second D-1-04 of its own, on its own port, with a third MR52.
 */
function printedDoorArgs(document: PlotDocument, args: Args): Args {
  const given = flag(args, "door")?.trim();
  if (!given) return args;
  const want = given.toLowerCase();
  if (document.devices.some((device) => device.name.trim().toLowerCase() === want || deviceField(device, "door").trim().toLowerCase() === want)) return args;
  const door = accessDoors(document as never).find((one) => one.door.trim().toLowerCase() === want);
  if (!door) return args;
  const next = new Map(args.flags);
  next.set("door", [door.lead.name]);
  return { ...args, flags: next };
}

/** One `device add` row as steps that read the job as it stands then, so a batch's rows see each other. */
export function addOneSteps(root: string, given: Args): Step[] {
  let before = new Set<string>();
  let args = given;
  return [
    (doc) => {
      const block = flag(given, "block") ? doc.stencil.blocks.find((one) => one.id === flag(given, "block") || one.name.toLowerCase() === flag(given, "block")!.toLowerCase()) : undefined;
      const id = block?.defaultTypicalId;
      const typical = id ? doc.typicals.find((one) => one.id === id) ?? builtinTypicalsLibrary().typicals.find((one) => one.id === id) : undefined;
      args = poeKeypadArgs([typical], given);
      // An outdoor-rated camera whose Location reads indoors takes its maker's indoor mount (KAL-695, Del Campo).
      const named = flag(args, "block") === undefined ? undefined : (() => { try { return findBlockRef(doc, flag(args, "block")!); } catch { return undefined; } })();
      // A speaker in a lay-in grid ceiling or a stair takes the speaker EDC draws there (OWNCS, blind test 2 job 08).
      // A speaker typed with a Model keeps the Block's Typical: the room rule picks a speaker only when none was named
      // (Amity and NWR7 type LENSSPKR2, the round speaker, blind test 04 and 05).
      const room = (block: NonNullable<typeof named>) => (typedModel(args) ? null : speakerRoomCode(block, doc.typicals, flag(args, "location") ?? "", flag(args, "ceilingType") ?? "") ?? hornRoomCode(block, doc.typicals, flag(args, "location") ?? ""));
      // A Verkada camera whose Location names a pole takes EDC's pole Typical for it (Carteret, round 3: a CB62-TE at "Pole 1" took Q7).
      const location = flag(args, "location") ?? "";
      // A Verkada reader or intercom on a pair of doors with crash bars takes the strike pair (A44, A45; blind test set 4 job 02).
      // A reader door whose exit device or kept hardware lets people out takes A8, no REX (blind test set 5 job 04, Avon ES).
      const pairWords = { leaves: flag(args, "leaves"), text: ["description", "hardware", "location", "door"].map((key) => flag(args, key) ?? "").join(" ") };
      // A desk paging mic on a job whose only paging head end is Purvis's takes Purvis's own mic, V50 (blind test set 11 job 03, fixes 181).
      const twin = named && flag(args, "typical") === undefined ? indoorTwinCode(doc.typicals, named, location) ?? poleTwinCode(doc.typicals, named, location) ?? wallTwinCode(doc.typicals, named, location, false) ?? pairDoorTwinCode(doc.typicals, named, pairWords) ?? noRexTwinCode(doc.typicals, named.defaultTypicalId, doorHardwareText({ hardware: flag(args, "hardware"), description: flag(args, "description"), location }), flag(args, "kept") ?? "") ?? masterStationTwinCode(named, flag(args, "model")) ?? speakerModelCode(named, doc.typicals, flag(args, "model")) ?? readerModelTwinCode(named, doc.typicals, flag(args, "model")) ?? accessButtonTwinCode(named, ["description", "hardware"].map((key) => flag(args, key) ?? "").join(" ")) ?? purvisMicTwinCode(doc, named, flag(args, "model")) ?? room(named) : null;
      if (twin) {
        const flags = new Map(args.flags);
        flags.set("typical", [`library:${twin}`]);
        // The no-REX door keeps the composite door cable to the controller, its REX pair spare: EDC runs "new comp cable to
        // the door" on every Avon ES door, REX or none (REV A, Doors 1 to 5; calculator 2 x 500 ft composite).
        if (twin === "A8" && flag(args, "cable") === undefined) flags.set("cable", ["L"]);
        args = { ...args, flags };
      }
      return libraryCopySteps(root, doc, flag(args, "typical"));
    },
    (doc) => {
      const block = findBlockRef(doc, need(args, "block", "the Block to drop, see plot block list"));
      const sheet = flag(args, "sheet");
      before = new Set(doc.devices.map((d) => d.id));
      // A drop with its own Typical brings in only that one, not the Block's default too (bughunt 18, Left 4).
      const own = flag(args, "typical") ? { ownTypical: true } : {};
      if (!sheet && flag(args, "at") !== undefined) throw new ArgsError("Give --sheet with --at, like --sheet B01 --at 10,8. To put the Device on the Schedule only, leave out both.");
      return [sheet
        ? { type: "dropDevice", sheetId: floorPlanRef(doc, sheet, "Place").id, blockId: block.id, ...xy(parsePairArg(args, "at", "the spot, like 10,8")), ...own }
        : { type: "createUnplacedDevice", blockId: block.id, buildingFloor: unplacedFloor(doc, args), ...own }];
    },
    (next) => {
      const made = next.devices.find((d) => !before.has(d.id));
      // --alternate prices it in an add alternate, as on device set: a row's "alternate" was dropped (blind test set 10, job 02 bug 1).
      return made ? [...fieldActions(next, made.id, args), ...homeClosetActions(next, [made.id], args), ...alternateActions(next, [made.id], args)] : [];
    },
    // A PoE station on no Typical (a Nyquist gooseneck mic on a hand-made PH Block) runs one CAT 6 home unless he typed a cable.
    (next) => {
      const made = next.devices.find((d) => !before.has(d.id));
      // A multisensor on a building's outside that homes to an outdoor enclosure runs the site cable, as a pole camera does.
      const code = made && flag(args, "cable") === undefined ? poeStationCable(next, made) ?? wallTwinSiteCable(next, made.id, false) : null;
      // A new indoor speaker on a zone takes EDC's 25 V tap (2 W, 4 W in a cafeteria) unless he typed one (OWNCS p.7).
      // Not one typed with a LENS stock number (LENSSPKR2): it keeps its Typical's 70 V tap (Amity, blind test 04).
      const tap = made && flag(args, "tap") === undefined && !keepsTypicalTap(flag(args, "model")) ? newSpeakerTap(next, made, isWork) ?? lineTap(next, made) : null;
      // A speaker dropped with --typical V11 buys EDC's speaker, as one on the Block's default does (set 11 job 03 bug 1).
      const model = made && flag(args, "typical") !== undefined && !typedModel(args) ? namedTypicalSpeakerModel(next, made) : null;
      return [
        ...(made && code ? [{ type: "setDeviceLinkText", deviceId: made.id, field: "cable", text: code } as PlotAction] : []),
        ...(made && tap ? [{ type: "editScheduleField", deviceId: made.id, field: "tap", value: tap } as PlotAction] : []),
        ...(made && model ? [{ type: "editScheduleField", deviceId: made.id, field: "model", value: model } as PlotAction] : []),
      ];
    },
  ];
}

/**
 * The floor of a Device added with no Sheet: --floor, else its closet's (`--closet MDF`, the MDF on floor 2). Amplifiers
 * added to a floor 2 MDF were tagged AMP-1-01 (blind test set 11, job 03 bug 5).
 */
function unplacedFloor(doc: PlotDocument, args: Args): number | undefined {
  const floor = floorFlag(args);
  if (floor !== undefined) return floor;
  const want = flag(args, "closet")?.trim();
  if (!want || /^(none|floor|rule|floor rule|auto)$/i.test(want)) return undefined;
  try {
    return findClosetRef(doc, want).buildingFloor;
  } catch {
    return undefined;
  }
}

/**
 * A batch's new strobes that follow their Block's Typical take the one for where they land once every row is in:
 * a strobe dropped before its head end landed nowhere yet (Great Meadows, hub job 163 gap 4).
 */
function withStrobeTypicals(root: string, steps: Step[]): Step[] {
  let had = new Set<string>();
  let typicals = new Set<string>();
  return [(doc) => ((had = new Set(doc.devices.map((d) => d.id))), (typicals = new Set(doc.typicals.map((t) => t.id))), []), ...steps, newStrobeTypicalStep(root, () => had), newSignTypicalStep(root, () => had), newClockTypicalStep(root, () => had), dropUnusedNewTypicalsStep(() => typicals)];
}

/**
 * A speaker set to Existing keeps the old line's voltage, so the 25 V tap Plot gave it as a new speaker (2 W, or 4 W in
 * a cafeteria: newSpeakerTap) comes off. Ravenwood's 33 kept corridor speakers kept "2 W @ 25 V" and failed the tap
 * check on a bridged amplifier; the engineer's set gives them no voltage (blind test set 10 job 03, E102 note C; round 3
 * bug B1). The paging rule already holds that an existing speaker runs on the old line's voltage.
 */
function oldLineTapSteps(doc: PlotDocument, ids: readonly string[], status: string, said: (names: string[]) => void): PlotAction[] {
  if (status !== "existing") return [];
  const hit = ids.map((id) => doc.devices.find((one) => one.id === id)!).filter((device) => isPagingSpeaker(doc as never, device) && /^\s*[24] W @ 25 V\s*$/.test(deviceField(device, "tap")));
  said(hit.map((device) => device.name));
  return hit.map((device) => ({ type: "editScheduleField", deviceId: device.id, field: "tap", value: "" }) as PlotAction);
}

/** A new speaker or horn on a zone already at 25 V takes its Typical's watts at 25 V (Hawthorne, blind test set 3 job 04 bug 5). */
function lineTap(doc: PlotDocument, device: PlotDocument["devices"][number]): string | null {
  if (!isPagingSpeaker(doc as never, device)) return null;
  return zoneVoltageTap(doc, device, isWork, speakerTap(doc as never, device).watts);
}

/** A Model typed on the row, like LENSSPKR2: the speaker the sale named, which a room or ceiling rule does not change. */
const typedModel = (row: Args): boolean => !!flag(row, "model")?.trim();

/**
 * New SPK rows with no --ceilingType, --typical or --model take the ceiling their plan names, else EDC's 2x2 lay-in in a school
 * (paging-speaker-default.ts defaultCeiling). The reply says which, so he can confirm it at the walk.
 */
async function withPlanCeilings(doc: PlotDocument, rows: Args[]): Promise<{ rows: Args[]; ceiling?: string }> {
  const wants = (row: Args): string | null => {
    if (flag(row, "ceilingType") !== undefined || flag(row, "typical") !== undefined || typedModel(row) || !flag(row, "sheet") || !flag(row, "block")) return null;
    const block = (() => { try { return findBlockRef(doc, flag(row, "block")!); } catch { return undefined; } })();
    if (block?.id !== "block-spk") return null;
    try { return findSheetRef(doc, flag(row, "sheet")!).id; } catch { return null; }
  };
  const sheetIds = rows.map(wants).filter((id): id is string => id !== null);
  if (sheetIds.length === 0) return { rows };
  // Rows in the same batch that typed a grid ceiling took the 2x2 already: the hint counts both kinds (blind test 8 job 01,
  // Fox Lane round 3 bug 1: 59 rows typed "2x2 grid" and got V20, 59 typed none, and the hint said "the speakers stay round").
  const gridTyped = rows.filter((row) => {
    if (typedModel(row) || flag(row, "typical") !== undefined) return false;
    const block = (() => { try { return findBlockRef(doc, flag(row, "block") ?? ""); } catch { return undefined; } })();
    return block?.id === "block-spk" && speakerRoomCode(block, doc.typicals, "", flag(row, "ceilingType") ?? "") === "V20";
  }).length;
  const plans = await planCeilings(doc, sheetIds);
  const school = isSchoolJob(doc);
  const untyped = sheetIds.filter((id) => plans.get(id)?.bothSpeakers && plans.get(id)?.plan === null).length;
  const said = new Set<string>();
  const next = rows.map((row) => {
    const id = wants(row);
    if (id === null || !plans.has(id)) return row;
    const { plan, bothSpeakers } = plans.get(id)!;
    // A legend listing both a 2x2 lay-in and a round ceiling speaker, with no ceiling words for the rooms, can't pick each
    // room's kind: the speakers stay round (V11), which fits either ceiling (planListsBothSpeakers).
    if (bothSpeakers && plan === null) {
      said.add(bothSpeakersHint(gridTyped, untyped));
      return row;
    }
    const ceiling = defaultCeiling(plan, school);
    if (plan === "hard" || plan === "both") said.add("The plan names a hard ceiling, so the speakers stay round. Type --ceilingType \"2x2 grid\" for a room with a grid.");
    // A stair keeps its own speaker (V22); the plan's ceiling picks the Typical only, and types no Ceiling type he did not give.
    if (!ceiling || /\bstair/i.test(flag(row, "location") ?? "")) return row;
    const code = speakerRoomCode(findBlockRef(doc, flag(row, "block")!), doc.typicals, "", ceiling);
    if (!code) return row;
    said.add(plan === "lay-in" ? "The plan names a lay-in grid ceiling, so the speakers are 2x2 drop-ins." : "The plan names no ceiling type, so the speakers are 2x2 drop-ins, as in most schools. Confirm the ceilings at the walk.");
    const flags = new Map(row.flags);
    flags.set("typical", [`library:${code}`]);
    return { ...row, flags };
  });
  const words = [...said].join(" ");
  return { rows: next, ...(words ? { ceiling: words } : {}) };
}

const ADD_USAGE = `plot device add <job> --block <name> [--sheet B01 --at x,y [--at x,y ...] | --sheet B01 --doors 101A,101B] [--floor 2] [${FIELD_HELP}]  |  plot device add <job> --from devices.json|devices.csv|-`;

/**
 * A new ACP takes no door that already lands on a panel: each keeps its panel through its Panel field, as
 * `panel assign` writes it, in the same undo step. Blind test 01 round 4, bug 2: a second ACP dropped on the
 * readers' floor took all six doors from the closet's ACP, unasked. Doors that landed nowhere take the nearest panel.
 */
function keepDoorsStep(before: () => ReadonlyMap<string, { readonly tag: string; readonly leadId: string }>, had: () => ReadonlySet<string>, start: () => PlotDocument | undefined = () => undefined): Step {
  return (next) => {
    const added = next.devices.filter((device) => !had().has(device.id));
    if (!added.some((device) => isPanelDevice(next.stencil, device))) return [];
    return keepLandingsActions(before(), next, overFullDoors(start()));
  };
}

/**
 * The doors on a Mercury panel past one enclosure's eight reader boards: a new ACP in that closet may take them, so
 * they are not pinned back (blind test 6 job 02 gap 6: the closet's 39 doors stayed on one Trove of nine boards).
 */
function overFullDoors(doc: PlotDocument | undefined): ReadonlySet<string> {
  if (!doc) return new Set();
  const full = panelJob(doc).builds.filter((build) => (build.family === "mercury" || build.family === "ipro") && build.boards.filter((b) => !b.product.module && !(b.product.doors === 0 && MERCURY_CONTROLLER.test(b.product.model))).length > MERCURY_ENCLOSURE_BOARDS);
  return new Set(full.flatMap((build) => build.landings.map((landing) => landing.door.lead.id)));
}

/**
 * A desk station typed as an intercom master station on PoE (Aiphone IX-MV7-W) takes a CAT 6 home run when it has no
 * cable yet, so the Cable Schedule, the riser, Land all and the PoE budget all see it. EDC's OWNCS design runs it on
 * its own CAT6A home run to the MDF switch (SEC-K01 p.8); blind test 2 job 09 bug B1 gave it a cable only by hand.
 * Aiphone's IX-MV7 manual and IX sheets name Cat-5e/6, and EDC's CAT 6A there is the job's own choice (OWNCS Option A,
 * every field cable CAT 6A), so it takes CAT 6 (A1) unless the job's door station already runs on CAT 6A (A4).
 */
/** A camera model's code for matching: "Axis M3045-V" and "M3045-V" both read M3045V. */
const cameraCode = (text: string): string => (text.trim().split(/\s+/).filter((word) => /\d/.test(word)).join("") || text).toUpperCase().replace(/[^A-Z0-9]/g, "");

/**
 * A camera given a new Typical takes that Typical's camera: a Model typed for the old camera gives way (KAL-612 fixes 100,
 * 550 Madison job 04 gap 4: C-1-04 moved to library R28, Axis FA1105 on an FA54, and kept "Axis M3045-V", so the
 * Camera Schedule and the BOM bought the old dome). A --model typed in the same command, or later, stands. Hands back the
 * Devices whose Model it cleared, each with the old Model and the new camera.
 */
export function typicalCameraStep(ids: () => readonly string[], cleared: { tag: string; was: string; now: string }[]): Step {
  return (next) =>
    next.devices.flatMap((device) => {
      if (!ids().includes(device.id)) return [];
      const was = deviceField(device, "model").trim();
      const typical = was ? deviceTypical(next as never, device) : null;
      const camera = typical ? typicalCamera(typical) : null;
      if (!camera || !cameraCode(was) || cameraCode(camera.product).includes(cameraCode(was)) || cameraCode(was).includes(cameraCode(camera.product))) return [];
      cleared.push({ tag: device.name, was, now: camera.product });
      return [{ type: "editScheduleField", deviceId: device.id, field: "model", value: "" } as PlotAction];
    });
}

function stationCableStep(which: (doc: PlotDocument) => ReadonlySet<string>): Step {
  return (next) => {
    const ids = which(next);
    const code = masterStationCode(next);
    return next.devices
      .filter((device) => ids.has(device.id) && !device.cable && isMasterStation(next, device))
      .map((device) => ({ type: "setDeviceLinkText", deviceId: device.id, field: "cable", text: code }) as PlotAction);
  };
}

/**
 * A new ACP in a second closet of a Mercury job holds MR52 boards on the first closet's controller, over RS-485, in
 * place of a controller of its own: EDC's OWNCS design hangs one MP1502 in MDF 106 and three MR52s in IDF 312 on a
 * 150 ft shielded RS-485 run (SEC-L01 p.1, p.5; blind test 2 job 09 gap 5), as Mountain Lakes HS hung its IDF's MR52s
 * off the MDF's LP1502. Mercury's MR52-S3B data sheet runs its host link "RS-485, 2-wire, 4,000' (twisted pair with
 * shield, Belden 9841)". Plot writes the new ACP's Panel field, so every page reads it; only a blank Model and Panel
 * field take it, within one Building, and `panel set <job> <ACP> --controller none` gives it a controller of its own.
 * The doors in its closet's area move onto its boards, by the closet Plot homes each door to (OWNCS: CR-3-01 and
 * CR-4-01 on IDF 312's MR52s), read before the command pinned the doors to their old panel; a door whose Panel field
 * was typed before stays where it was typed.
 */
function subpanelStep(which: (doc: PlotDocument) => ReadonlySet<string>, typed: () => ReadonlySet<string>, homeBefore: (lead: Device) => string | undefined): Step {
  return (next) => {
    const ids = which(next);
    const added = next.devices.filter((device) => ids.has(device.id) && isPanelDevice(next.stencil, device) && isWork(device) && makerOnly(deviceField(device, "model")) && !deviceField(device, "panel").trim());
    if (added.length === 0) return [];
    const job = panelJob(next);
    const ported = job.doors.filter((door) => !door.gateway && !door.exitOf);
    if (ported.length === 0 || boardFamilyOf(familyOfDoors(ported)) !== "mercury") return [];
    const closetOf = (device: Device) => homeClosetOf(next as never, device)?.closet;
    const main = closetPlanOf(next as never).mainId;
    const hosts = job.builds
      .filter((build) => !ids.has(build.panel.device.id) && !build.controller && boardFamilyOf(build.family) === "mercury" && isWork(build.panel.device) && !deviceField(build.panel.device, "panel").trim())
      .map((build) => build.panel.device)
      .sort((a, b) => Number(closetOf(b)?.id === main) - Number(closetOf(a)?.id === main));
    const building = (device: Device) => deviceBuilding(next as never, device);
    return added.flatMap((device) => {
      const mine = closetOf(device);
      if (!mine) return [];
      // Its own closet's controller first: a new ACP beside ACP-P1-02 in C1E.TR joined ACP-P1-01 in C1W.TR (blind test
      // 6 job 02 gap 4). It takes the doors past the first enclosure's eight boards (doors.ts assignDoors), so no
      // door's Panel field is written.
      const own = hosts.find((host) => closetOf(host)?.id === mine.id && building(host) === building(device));
      if (own) return [{ type: "editScheduleField", deviceId: device.id, field: "panel", value: own.name } as PlotAction];
      // The head-end closet's controller leads: placed after a panel in another closet, the MDF's ACP took MR52s on
      // Sub-Cellar 2's controller (blind test 6 job 04 bug 1). The panels Plot made controllers in other closets, with
      // a blank Model, become its subpanels, and theirs with them; a panel he typed a Model for keeps its controller.
      if (mine.id === main) {
        const led = hosts.filter((host) => closetOf(host) && closetOf(host)!.id !== mine.id && building(host) === building(device) && !deviceField(host, "model").trim());
        const names = new Set(led.map((host) => host.name.toLowerCase()));
        const theirs = next.devices.filter((one) => isPanelDevice(next.stencil, one) && names.has(deviceField(one, "panel").trim().toLowerCase()));
        return [...led, ...theirs].map((one) => ({ type: "editScheduleField", deviceId: one.id, field: "panel", value: device.name }) as PlotAction);
      }
      const head = hosts.find((host) => closetOf(host) && closetOf(host)!.id !== mine.id && building(host) === building(device));
      if (!head) return [];
      const leads = (job.builds.find((build) => build.panel.device.id === head.id)?.landings ?? []).map((landing) => landing.door.lead).filter((lead) => !typed().has(lead.id) && homeBefore(lead) === mine.id);
      return [{ type: "editScheduleField", deviceId: device.id, field: "panel", value: head.name } as PlotAction, ...leads.map((lead) => ({ type: "editScheduleField", deviceId: lead.id, field: "panel", value: device.name }) as PlotAction)];
    });
  };
}

/**
 * A Model that names a maker and no board ("Lenel", "Mercury", "LenelS2 OnGuard", "i-PRO") picks the family, not a
 * controller, so a new ACP with it joins its closet's controller as a blank one does (blind test 6 job 03 bug 3: rows
 * typed "model": "Lenel" each got an LNL-X3300, and the reply said nothing). A board's name keeps its own controller.
 */
function makerOnly(model: string): boolean {
  return /^\s*((mercury|altronix|lenel(\s?s2)?|on\s?guard|lenel(\s?s2)? on\s?guard|i-?pro|monitor\s?cast|i-?pro monitor\s?cast|life\s?safety( power)?|lsp|fpo)\s*)?$/i.test(model);
}

/** "CR-3-01", "CR-3-01 and CR-4-01", "A, B and C". */
const listWords = (words: readonly string[]): string => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

const boardFamilyOf = (family: string): string => (family === "ipro" ? "mercury" : family);

/** Each door's panel by the door's name, built panels and Existing ones alike. */
function doorPanels(doc: PlotDocument): Map<string, string> {
  const job = panelJob(doc);
  return new Map([
    ...job.builds.flatMap((build) => build.landings.map((landing) => [landing.door.name, build.panel.tag] as const)),
    ...job.existing.flatMap((kept) => kept.doors.map((door) => [door.name, kept.panel.tag] as const)),
  ]);
}

export const DEVICE_COMMANDS: Command[] = [
  {
    name: "device list",
    usage: "plot device list <job> [--sheet B01] [--block GW]",
    summary: "Every Device: tag, Block, Sheet and spot, Typical, cable, Schedule and Patching facts. --sheet keeps those on one Sheet, --block those of one Block (give it more than once, or GW,ACP, for several).",
    // Blind test set 5 job 02 round 3: `device list --block GW` was refused when the tester wanted the hubs alone.
    run: (ctx, args) => read(ctx, args, (doc) => deviceList(doc, flag(args, "sheet") ? findSheetRef(doc, flag(args, "sheet")!).id : undefined, flag(args, "block") !== undefined ? flags(args, "block").flatMap((ref) => ref.split(",")).map((ref) => ref.trim()).filter(Boolean).map((ref) => findBlockRef(doc, ref).id) : undefined)),
  },
  {
    name: "device add",
    usage: ADD_USAGE,
    summary: "Drop a Device of a Block on a Sheet at a spot (Viewport inches), or onto the Schedule only (no --sheet). Many at once, as one undo step: give --at more than once (one Device at each spot, same flags), or --from a JSON list or CSV file whose rows hold the same flags (block, sheet, at, location, typical ...). --doors 101A,101B with --sheet puts one Device on each door number the Sheet's PDF plan prints, its Door field set to the number; a --from row with a door and a sheet but no at does the same. A number the plan does not print, prints in two places, or prints only as a room's number under its name, gets no Device and the reply names it (notOnPlan, printedTwice, roomNumberOnly).",
    run: async (ctx, args) => {
      const known = new Set([...ADD_USAGE.matchAll(/--([A-Za-z][\w-]*)/g)].map((match) => match[1]!));
      const opened = openJob(ctx.root, arg(args, 0, "the job")).document;
      // --doors, or a row with a door and no spot, goes on the door tag the plan prints (door-tag-spots.ts).
      const doorTags = await withDoorTagSpots(opened, deviceAddRows(args, known));
      const planned = await withPlanCeilings(opened, doorTags.rows);
      // A multisensor dropped on a building the plan names takes its outdoor wall mount (camera-wall-rows.ts).
      const { ceiling } = planned;
      // A pole multi-sensor dropped over a covered deck you outlined hangs from the slab (camera-deck-rows.ts).
      const placed = withDeckPendants(opened, await withPlanBuildingWalls(opened, planned.rows));
      // A volume control dropped on a job with no VC Block makes it on V9 first (volume-control-block.ts).
      const vc = volumeControlRows(opened, placed);
      // A clock Bluetooth bridge dropped on a job with no CBH Block makes it on Z12 first (clock-bridge-block.ts).
      const cbh = clockBridgeRows(opened, vc.rows);
      const rows = cbh.rows;
      const from = flag(args, "from");
      // In a list, a refusal names its row: "Row 12 of devices.csv: There is no Block ...".
      const named = (steps: Step[], i: number): Step[] => from === undefined ? steps : steps.map((step): Step => typeof step !== "function" ? step : (doc) => {
        try {
          return step(doc);
        } catch (error) {
          if (error instanceof Error && !error.message.startsWith("Row ")) error.message = `Row ${i + 1} of ${sourceName(from)}: ${error.message}`;
          throw error;
        }
      });
      const before = doorPanels(openJob(ctx.root, arg(args, 0, "the job")).document);
      let landed = new Map<string, { tag: string; leadId: string }>();
      let had = new Set<string>();
      let typed = new Set<string>();
      let first: PlotDocument | undefined;
      const keep: Step[] = [(doc) => ((landed = doorLandings(doc)), (had = new Set(doc.devices.map((d) => d.id))), (typed = new Set(doc.devices.filter((d) => deviceField(d, "panel").trim()).map((d) => d.id))), (first = doc), [])];
      const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
      const fresh = (doc: PlotDocument) => new Set(doc.devices.filter((device) => !had.has(device.id)).map((device) => device.id));
      const steps = [...keep, ...(vc.makes ? volumeControlBlockSteps(ctx.root) : []), ...(cbh.makes ? clockBridgeBlockSteps(ctx.root) : []), ...withStrobeTypicals(ctx.root, rows.flatMap((row, i) => named(addOneSteps(ctx.root, row), i))), keepDoorsStep(() => landed, () => had, () => first), stationCableStep(fresh), subpanelStep(fresh, () => typed, (lead) => {
        const was = first?.devices.find((d) => d.id === lead.id);
        return first && was ? homeClosetOf(first, was)?.closet.id : undefined;
      })];
      // The document after the steps, saved or not: --dry-run gives the same olderModels and ptz hints, where they help most (blind test 2, job 03 bug 2).
      // Every page Plot draws is laid out once, after the last Device, not after each one (applyActionsHoldingAll).
      const { document: doc, ...result } = applySteps(job, steps, { label: flag(args, "label") ?? (rows.length > 1 ? `Place ${rows.length} Devices` : undefined), dryRun: bool(args, "dry-run"), holdPages: true });
      // A camera its maker no longer sells says so, with the model the maker names instead (end-of-sale.ts).
      const olderModels = [...new Set(doc.devices.filter((device) => !had.has(device.id)).map((device) => doc.stencil.blocks.find((block) => block.id === device.blockId)?.name ?? ""))].flatMap((name) => {
        const row = endOfSale(name);
        return row ? [endOfSaleText(row)] : [];
      });
      const ptz = doc.devices.some((device) => !had.has(device.id) && catalogProduct(doc.stencil.blocks.find((block) => block.id === device.blockId)?.name ?? "")?.form === "ptz");
      // A new ACP Plot made a subpanel enclosure says so, with the way back (subpanelStep).
      const subs = doc.devices.filter((device) => !had.has(device.id) && isPanelDevice(doc.stencil, device) && deviceField(device, "panel").trim());
      const builds = panelJob(doc).builds;
      const closetOfDevice = (device: Device) => homeClosetOf(doc as never, device)?.closet.id;
      const boardWord = (tag: string) => {
        // A subpanel with no doors yet has no boards: its Lenel controller still makes them LNL-1320s.
        const build = builds.find((one) => one.panel.tag === tag);
        return build?.boards.some((board) => board.product.maker === "Lenel") || build?.panel.lenel ? "LNL-1320" : "MR52";
      };
      const subpanels = subs.map((device) => {
        const doors = doc.devices.filter((one) => one.id !== device.id && deviceField(one, "panel").trim() === device.name && !isPanelDevice(doc.stencil, one)).map((one) => one.name);
        const lands = doors.length ? ` ${listWords(doors)}, in its closet's area, ${doors.length === 1 ? "lands" : "land"} on its boards.` : "";
        const head = deviceField(device, "panel").trim();
        const headDevice = doc.devices.find((one) => one.name === head);
        const together = headDevice && closetOfDevice(headDevice) === closetOfDevice(device);
        const run = together ? `in the same closet. It takes the doors past the first enclosure's ${MERCURY_ENCLOSURE_BOARDS} boards.` : "over one shielded RS-485 run between the closets (Mercury: up to 4,000 ft).";
        return `${device.name} holds ${boardWord(device.name)} boards on ${head}'s controller, ${run}${lands} To give it a controller of its own: plot panel set <job> ${device.name} --controller none.`;
      });
      // Panels in other closets that now run on the head end's new controller (subpanelStep).
      const ledBy = doc.devices.filter((device) => had.has(device.id) && isPanelDevice(doc.stencil, device) && first && deviceField(device, "panel").trim() && deviceField(device, "panel").trim() !== deviceField(first.devices.find((one) => one.id === device.id) ?? device, "panel").trim());
      for (const device of ledBy) subpanels.push(`${device.name} now holds ${boardWord(device.name)} boards on ${deviceField(device, "panel").trim()}'s controller, in the head-end closet. To give it a controller of its own: plot panel set <job> ${device.name} --controller none.`);
      // A Device typed --typical none whose Block has a Typical says Issue will stop on it (blind test set 4 job 02 bug 4).
      const typedNone = rows.some((row) => /^none$/i.test(flag(row, "typical")?.trim() ?? ""));
      const bare = typedNone ? doc.devices.filter((device) => !had.has(device.id) && !deviceTypical(doc, device) && !!doc.stencil.blocks.find((block) => block.id === device.blockId)?.defaultTypicalId).map((device) => device.name) : [];
      const noTypical = bare.length ? `${listWords(bare)} ${bare.length === 1 ? "has" : "have"} no Typical, so Issue stops on ${bare.length === 1 ? "it" : "them"}: the Typical gives the mounting height, back box, voltage and cable label. Pick one with plot device set <job> ${bare[0]} --typical <code>. plot library list shows the codes.` : "";
      // A new reader or intercom that shares a door with the other, each buying the lock (blind test set 4 job 02 round 3, bug 3).
      const doubled = doubleDoorHints(doc, new Set(doc.devices.filter((device) => !had.has(device.id)).map((device) => device.name)));
      // A door whose hardware words and Typical disagree says so, with the change to make (door-hardware-words.ts).
      const doorHardware = doc.devices.filter((device) => !had.has(device.id)).flatMap((device) => doorHardwareHints(device, deviceTypical(doc, device)));
      const readerMount = readerMountHint(doc.devices.filter((device) => !had.has(device.id) && isWork(device) && readerMountUnknown(device, deviceTypical(doc, device))).map((device) => device.name), arg(args, 0, "the job"));
      // A reader typed with a model whose wire its door Typical does not land says so (fix 160, Fox Lane's HID R40).
      const readerWire = doc.devices.filter((device) => !had.has(device.id) && deviceField(device, "model").trim()).flatMap((device) => {
        const typical = deviceTypical(doc, device);
        const hint = typical ? typedReaderWireHint(device.name, typicalCode(typical), typical, deviceField(device, "model")) : null;
        return hint ? [hint] : [];
      });
      // New AD-400 cylindrical locks that read like LE mortise on ENGAGE hubs: a hint, never a change (fixes 79).
      const lockFamily = lockFamilyHint(doc as never, arg(args, 0, "the job"), new Set(doc.devices.filter((device) => !had.has(device.id)).map((device) => device.id)));
      // A pair typed on a single-door Typical says what Plot buys twice, or that it can't (door-leaves.ts).
      const leaves = doc.devices.filter((device) => !had.has(device.id)).flatMap((device) => pairLeavesHint(device, deviceTypical(doc, device) ?? undefined) ?? []);
      const out = { ...result, ...(leaves.length ? { leaves } : {}), ...(readerMount ? { readerMount } : {}), ...(readerWire.length ? { readerWire } : {}), ...(lockFamily ? { lockFamily } : {}), ...(doubled.length ? { hints: doubled } : {}), ...(doorHardware.length ? { doorHardware } : {}), ...(olderModels.length ? { olderModels } : {}), ...(ptz ? { ptz: PTZ_HINT } : {}), ...(subpanels.length ? { subpanels } : {}), ...(ceiling ? { ceiling } : {}), ...(noTypical ? { noTypical } : {}), ...(vc.makes ? { volumeControl: VOLUME_CONTROL_MADE } : {}), ...(cbh.makes ? { clockBridge: CLOCK_BRIDGE_MADE } : {}) };
      if (doorTags.notOnPlan.length || doorTags.twice.length || doorTags.roomNumberOnly.length) Object.assign(out, { ...(doorTags.notOnPlan.length ? { notOnPlan: doorTags.notOnPlan, notOnPlanNote: `The plan does not print ${listWords(doorTags.notOnPlan)}, so ${doorTags.notOnPlan.length === 1 ? "that door gets" : "those doors get"} no Device. Give each spot with --at x,y.` } : {}), ...(doorTags.twice.length ? { printedTwice: doorTags.twice } : {}), ...(doorTags.roomNumberOnly.length ? { roomNumberOnly: doorTags.roomNumberOnly, roomNumberOnlyNote: roomNumberOnlyNote(doorTags.roomNumberOnly) } : {}) });
      if (bool(args, "dry-run")) return out;
      // A new ACP takes the doors nearest it: five doors changed panel and the reply said nothing (hub, Manchester Phase 3).
      const after = doorPanels(doc);
      const moved = [...after].flatMap(([door, panel]) => (before.has(door) && before.get(door) !== panel ? [`${door} now lands on ${panel} (was ${before.get(door)})`] : []));
      if (moved.length) return { ...out, doorsMoved: moved, note: "Doors land on the nearest ACP. To keep one where it was: plot panel assign <job> <door> --panel <ACP>." };
      // A new ACP that took no door says how to give it one.
      const empty = doc.devices.filter((device) => !had.has(device.id) && isPanelDevice(doc.stencil, device) && ![...after.values()].includes(device.name));
      // A spare iSTAR ACP buys no kit while it has no doors (build.ts spareKit): say so, so nobody counts one.
      const spare = empty.some((device) => builds.find((one) => one.panel.device.id === device.id)?.spare);
      return empty.length && landed.size ? { ...out, note: `${empty.map((device) => device.name).join(", ")} ${empty.length === 1 ? "takes" : "take"} no doors yet: the doors keep their panels.${spare ? " Plot buys no iSTAR kit for an ACP with no doors." : ""} To land one on it: plot panel assign <job> <door> --panel ${empty[0]!.name}.` } : out;
    },
  },
  {
    name: "device import",
    usage: 'plot device import <job> (--survey points.json | --system-surveyor layout.pdf | --edc-visio design.pdf | --markups marked.pdf) --sheet B01 [--page 1] [--clip x0,y0,x1,y1] [--map "NDEB=CR:C3,CM42=C:N1"] [--dry-run]  |  plot device import <job> --verkada-csv export.csv [--map "TD33=IC:A9"]',
    summary:
      "Place Survey's points, or a System Surveyor layout's markers, as Devices, one undo step. --survey reads Survey's \"survey-points\" export: each page's size and each point's x, y (its center from the page's top left, in the page's units), category, tag and location. --system-surveyor reads System Surveyor's layout PDF itself: each tag (FCAM-002) at its colored marker, the model under the tag (CM42) as its category, and the way its cone opens as its aim; place that same PDF page as the Sheet's floor plan first. --edc-visio reads EDC's own Visio design PDF the same way: each tag (INT-2, MS-INT-1) at its nearest colored dot, the legend's model for that color as its category (the tag's letters when the legend gives one color to several models), and its one cone as its aim. --sheet names the plan Sheet whose floor plan is that page (--page picks the page, else the floor plan's own); Plot places each point through where the plan sits on the Sheet. One page holding several plans (EDC's design page with two floors and a roof aerial, job 169): a Sheet whose floor plan is a picture cut from that page takes only the points on that picture (the picture on the page with the same pixels), stretched over its plan; --clip x0,y0,x1,y1 (page points from the top left; plan text --strokes lists a picture under images as x, y, w, h, so give x,y,x+w,y+h) names the box by hand, and on a Sheet whose plan is the page itself it only leaves out the points outside the box. --edc-visio joins a tag split over two lines (\"DM-\" above \"ANT-12\") and, when one set of letters sits on icons of two colors, names each by its color (\"DM-ANT blue\", \"DM-ANT purple\"); a map for \"DM-ANT\" covers both. --map gives each category a Block and, after a colon, a Typical; a category that names a Block needs no map. The survey's tag is kept as the Device's old tag, so a second import skips points already placed. --verkada-csv reads Verkada Command's Site Planner CSV (Bunge, job 83 gap 1): each device row becomes an unplaced Device on the Schedule, its Block the SKU's model by exact name (CD63-512E-HW is the CD63-E), its Device ID kept as its old tag so a second import skips it; licenses and mounts are counted, not added, and a model with no Block is listed (give --map). --markups reads a Bluebeam marked-up PDF's own markups (OneKey Omega, job 85 gap 5): each circle, square, arrow, polygon or ink markup is a device, grouped by color and shape (red-circle, orange-arrow); an arrow sits at its tail and aims at its head. --map gives each group a Block (--map \"red-circle=C,blue-square=CR:A1\"), or a legend entry does: a markup with a Block's name just to its right. The reply lists the groups it found; a group with no Block is skipped and listed, never dropped. The reply lists what it placed per Block, each point it skipped with why, and the aims it set.",
    run: async (ctx, args) => {
      const csv = flag(args, "verkada-csv");
      if (csv) {
        // Bunge (ClickUp job 83 gap 1): Command's export has SKUs and Device IDs but no spots, so the Devices land unplaced.
        const doc = openJob(ctx.root, arg(args, 0, "the job")).document;
        const have = new Set(doc.devices.map((d) => deviceField(d, "oldTag").trim().toLowerCase()).filter(Boolean));
        const plan = verkadaRows(readVerkadaCsv(csv), doc.stencil.blocks, have, flag(args, "map"));
        if (plan.rows.length === 0) throw new Error(`No Verkada device to add: ${plan.skipped.length} skipped (${[...new Set(plan.skipped.map((s) => `${s.sku}: ${s.why}`))].join("; ") || "the file lists only licenses and mounts"}).`);
        const base: Args = { positional: args.positional, flags: new Map([...args.flags].filter(([name]) => !["verkada-csv", "map"].includes(name))) };
        const rows = plan.rows.map((row) => ({ positional: base.positional, flags: new Map([...base.flags, ...Object.entries(row).map(([k, v]) => [k, [v]] as [string, string[]])]) }));
        const result = write(ctx, args, () => rows.flatMap((row) => addOneSteps(ctx.root, row)), `Add ${rows.length} Verkada device${rows.length === 1 ? "" : "s"}`);
        return { ...result, added: plan.blocks, unplaced: true, note: "The Devices are on the Schedule, not on a plan yet: drop each one where it goes.", skipped: plan.skipped, notDevices: plan.notDevices };
      }
      const survey = flag(args, "survey");
      const visio = flag(args, "edc-visio");
      const markupFile = flag(args, "markups");
      const ss = flag(args, "system-surveyor") ?? visio ?? markupFile;
      if (!survey && !ss) throw new Error("Give --survey points.json (Survey's export), --system-surveyor layout.pdf (System Surveyor's layout export), --edc-visio design.pdf (EDC's Visio design as a PDF) or --markups marked.pdf (a Bluebeam marked-up PDF).");
      const jobDoc = openJob(ctx.root, arg(args, 0, "the job")).document;
      const marked = markupFile ? await readMarkupPages(markupFile, new Set(jobDoc.stencil.blocks.flatMap((b) => [b.name, b.symbol ?? ""]).filter(Boolean).map((w) => w.trim().toUpperCase()))) : null;
      // A legend entry maps its group to a Block; his --map wins over it.
      if (marked && marked.legend.size > 0) {
        const typed = new Set((flag(args, "map") ?? "").split(",").map((w) => w.split("=")[0]!.trim().toLowerCase()).filter(Boolean));
        const fromLegend = [...marked.legend].filter(([group]) => !typed.has(group)).map(([group, block]) => `${group}=${block}`);
        args = { ...args, flags: new Map([...args.flags, ["map", [[flag(args, "map") ?? "", ...fromLegend].filter(Boolean).join(",")]]]) };
      }
      const pages: readonly SystemSurveyorPage[] = marked ? marked.pages : visio ? await readEdcVisioPages(visio) : ss ? await readSystemSurveyorPages(ss) : readSurveyPages(survey!);
      const plan = surveyRows(jobDoc, args, pages);
      if (plan.rows.length === 0) throw new Error(`No ${marked ? "markup" : visio ? "design marker" : ss ? "System Surveyor marker" : "Survey point"} to place: ${plan.skipped.length} skipped (${[...new Set(plan.skipped.map((s) => `${s.category}: ${s.why}`))].join("; ") || "the page has none"}).`);
      const base: Args = { positional: args.positional, flags: new Map([...args.flags].filter(([name]) => !["survey", "system-surveyor", "edc-visio", "markups", "sheet", "page", "clip", "map"].includes(name))) };
      const rows = plan.rows.map((row) => ({ positional: base.positional, flags: new Map([...base.flags, ...Object.entries(row).map(([k, v]) => [k, [v]] as [string, string[]])]) }));
      // Each marker's aim, by its tag: the symbol turns and a camera's cone with it, as device aim does.
      const placedTags = new Set(plan.rows.map((row) => row.oldTag?.toLowerCase()).filter(Boolean));
      const aims = new Map(pages.flatMap((page) => page.points.flatMap((point) => (point.tag && point.headingDeg !== undefined && placedTags.has(point.tag.toLowerCase()) ? [[point.tag.toLowerCase(), point.headingDeg] as const] : []))));
      const aim = (next: PlotDocument): PlotAction[] =>
        next.devices.flatMap((device) => {
          const deg = aims.get(deviceField(device, "oldTag").trim().toLowerCase());
          if (deg === undefined || device.placement.kind !== "placed") return [];
          return [{ type: "setDeviceRotation", deviceIds: [device.id], rotationDeg: deg } as PlotAction, ...(aimOptics(next, device).kind !== "none" ? [{ type: "setDeviceView", deviceId: device.id, view: { headingDeg: deg } } as PlotAction] : [])];
        });
      const what = marked ? "markup" : visio ? "design marker" : ss ? "System Surveyor marker" : "Survey point";
      const result = write(ctx, args, () => withStrobeTypicals(ctx.root, [...rows.flatMap((row) => addOneSteps(ctx.root, row)), ...(aims.size ? [aim] : [])]), `Place ${rows.length} ${what}${rows.length === 1 ? "" : "s"}`);
      return { ...result, placed: plan.blocks, skipped: plan.skipped, ...(aims.size ? { aimed: aims.size } : {}), ...(marked ? { groups: Object.fromEntries(marked.groups), ...(marked.legend.size ? { legend: Object.fromEntries(marked.legend) } : {}) } : {}) };
    },
  },
  {
    name: "device set",
    usage: `plot device set <job> <device...> [${FIELD_HELP}] [--at x,y] [--within "x,y x,y"|"room name"]`,
    summary: "Change a Device's facts, Typical or cable: the same edits as the Schedule grid and the Device card. A Sheet named in place of tags (B04) stands for every Device on it; --within keeps only those inside an area: two corners or an outline in Viewport inches, or a room or zone named on the Sheet, so plot device set <job> B04 --within \"10,2 20,8\" --closet TR2 homes a whole zone to its closet. --at x,y moves one placed Device to that spot on its Sheet (Viewport inches), as device move --to does. --typical also prints the Typical on its detail Sheet (like L01) and adds that Sheet when needed; the reply's changes list it.",
    run: (ctx, args) => {
      // An alarm module Plot adds is no Device: its --cableLength is its closet's bus run (alarm-bus-length.ts).
      const bus = read(ctx, args, (doc) => alarmBusSteps(doc, args));
      if (bus) return write(ctx, args, bus, "Alarm bus length");
      // A Sheet named in place of tags stands for its Devices from here on (setRefIds).
      // --within has picked its Devices by then, so it goes with the Sheet.
      if (args.positional.slice(1).some((ref) => /^[a-z]\d+$/i.test(ref))) args = { ...args, positional: [args.positional[0]!, ...read(ctx, args, (doc) => setRefIds(doc, args).map((id) => uniqueRef(doc, id)))], flags: new Map([...args.flags].filter(([name]) => name !== "within")) };
      else if (flag(args, "within") !== undefined) throw new ArgsError('--within picks Devices on a Sheet. Name the Sheet in place of tags, like plot device set <job> B04 --within "10,2 20,8" --closet TR2.');
      // --at on the spot the Device already holds, with nothing else asked, changes nothing: say so plainly (hub, Hoboken).
      if (flag(args, "at") !== undefined) {
        const still = read(ctx, args, (doc) => {
          const ids = setRefIds(doc, args);
          const actions = [...ids.flatMap((id) => fieldActions(doc, id, args)), ...homeClosetActions(doc, ids, args), ...alternateActions(doc, ids, args), ...atActions(doc, ids, args)];
          return actions.length === 0 ? doc.devices.find((one) => one.id === ids[0])!.name : null;
        });
        if (still) return { changed: false, note: `${still} is at that spot already. Nothing changed.` };
      }
      args = read(ctx, args, (doc) => hubArgs(doc, args, setRefIds(doc, args)));
      args = printedDoorArgs(read(ctx, args, (doc) => doc), args);
      args = poeKeypadArgs(read(ctx, args, (doc) => deviceRefs(args, doc).map((ref) => typicalOfDevice(doc, findDeviceRef(doc, ref)))), args);
      const panelWords: ClosetPanelWords = { moved: [], hints: [] };
      const cleared: { tag: string; was: string; now: string }[] = [];
      const written = write(ctx, args, (doc) => {
        const ids = setRefIds(doc, args);
        const actions = [...ids.flatMap((id) => fieldActions(doc, id, args)), ...homeClosetActions(doc, ids, args), ...alternateActions(doc, ids, args), ...atActions(doc, ids, args)];
        if (actions.length === 0) throw new Error(`Say what to change: ${FIELD_HELP}`);
        // A door sent to another closet lands on a panel there, or the reply says why not (closet-panel.ts).
        const closetMove = flag(args, "closet") !== undefined && flag(args, "panel") === undefined ? [closetPanelStep(() => ids, panelWords)] : [];
        const newCamera = flag(args, "typical") !== undefined && flag(args, "model") === undefined ? [typicalCameraStep(() => ids, cleared)] : [];
        return [...libraryCopySteps(ctx.root, doc, flag(args, "typical")), ...actions, ...closetMove, ...newCamera, ...(flag(args, "model") !== undefined ? [stationCableStep(() => new Set(ids))] : []), ...(flag(args, "model") !== undefined && flag(args, "typical") === undefined ? [retypedClockTypicalStep(ctx.root, () => new Set(ids))] : [])];
      });
      const job = arg(args, 0, "the job");
      const result = panelWords.moved.length || panelWords.hints.length
        ? { ...written, ...(panelWords.moved.length ? { doorsMoved: panelWords.moved } : {}), ...(panelWords.hints.length ? { hints: [...((written as { hints?: string[] }).hints ?? []), ...panelWords.hints.map((h) => h.replaceAll("<job>", /\s/.test(job) ? `"${job}"` : job))] } : {}) }
        : written;
      const refs = () => (flag(args, "tag") ? [flag(args, "tag")!] : deviceRefs(args));
      const told = cleared.length && typeof result === "object" && result !== null ? { ...result, models: [...new Map(cleared.map((one) => [one.tag, one] as const)).values()].map((one) => `${one.tag} takes its Typical's camera, ${one.now}, in place of the Model ${one.was}. To keep ${one.was}, type it again with --model.`) } : result;
      return withLeavesHints(ctx, args, withWallHints(ctx, args, withClosetHints(ctx, args, withStillPrints(ctx, args, withModelHints(ctx, args, told, refs), refs), refs), refs), refs);
    },
  },
  {
    name: "device move",
    usage: "plot device move <job> <device...> (--by dx,dy | --to x,y | --sheet B03 [--to x,y])  |  plot device move <job> --from moves.json|moves.csv|-",
    summary: "Move Devices by an offset, or one Device to a spot (Viewport inches; y grows down). --sheet moves placed Devices to another plan Sheet, as Move to Sheet does: each keeps its tag, IP, MAC, cable and landing, at the same spot unless --to; one undo step. --sheet with --to also places an unplaced Device. --from moves many Devices in one undo step: a JSON list or CSV file with one row a Device, its tag (device) and to x,y, by dx,dy or sheet, as device list prints them.",
    run: (ctx, args) => {
      const from = flag(args, "from");
      if (from === undefined) return write(ctx, args, (doc) => moveActions(doc, args));
      const rows = deviceMoveRows(args, from);
      return write(ctx, args, (doc) => {
        const seen = new Set<string>();
        return rows.flatMap((row, i) => {
          try {
            const actions = moveActions(doc, row);
            const id = findDeviceRef(doc, row.positional[1]!).id;
            if (seen.has(id)) throw new ArgsError(`${row.positional[1]} is in the list twice. Give each Device one row.`);
            seen.add(id);
            return actions;
          } catch (error) {
            if (error instanceof Error && !error.message.startsWith("Row ")) error.message = `Row ${i + 1} of ${sourceName(from)}: ${error.message}`;
            throw error;
          }
        });
      }, rows.length > 1 ? `Move ${rows.length} Devices` : undefined);
    },
  },
  {
    name: "device delete",
    usage: "plot device delete <job> <device...> [--gap]",
    summary: "Delete Devices. The rest renumber to close the gap unless --gap; the reply's renumbered lists each tag that moved (old to new), so the next command uses the new tags. The next new Device takes the number after the last one left, unless you deleted the last tag: its number is never given again.",
    run: (ctx, args) => {
      // Opened once: the step's own document after gives the new tags, with no second read of the file.
      const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
      const before = new Map(job.document.devices.map((device) => [device.id, device.name]));
      const steps = deviceRefs(args, job.document).map((ref) => ({ type: "deleteDevice", deviceId: findDeviceRef(job.document, ref).id, mode: flag(args, "gap") ? "gap" : "resequence" }) as PlotAction);
      const { document, ...result } = applySteps(job, steps, { label: flag(args, "label"), dryRun: bool(args, "dry-run") });
      const moved = flag(args, "gap") ? [] : renamedTags(before, document.devices);
      return moved.length === 0 ? result : { ...result, renumbered: moved, message: renumberedWords(moved) };
    },
  },
  {
    name: "device unplace",
    usage: "plot device unplace <job> <device...> [--location \"Client to designate\"]",
    summary: "Take placed Devices off their plans and back to the Schedule, one undo step: a spot the owner designates later (six desk stations, location by the client). They keep their tag, Typical, cables and fields; --location types the words their Location prints. A Location that says the owner picks the spot (\"Client to designate\", \"Location by owner\", \"Location TBD\") keeps Issue and job check from calling them missing; the Bill of Materials counts them as not on a plan.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const devices = deviceRefs(args, doc).map((ref) => findDeviceRef(doc, ref));
        if (devices.length === 0) throw new Error("Name at least one Device by its tag, like DS-1-01");
        const location = flag(args, "location");
        const placed = devices.filter((d) => d.placement.kind === "placed");
        if (placed.length === 0 && location === undefined) throw new Error(`${devices.map((d) => d.name).join(", ")} ${devices.length === 1 ? "is" : "are"} on the Schedule only already. Nothing to take off a plan.`);
        return [
          ...(placed.length > 0 ? [{ type: "unplaceDevices", deviceIds: placed.map((d) => d.id) } as PlotAction] : []),
          ...(location !== undefined ? devices.map((d) => ({ type: "editScheduleField", deviceId: d.id, field: "location", value: location }) as PlotAction) : []),
        ];
      }),
  },
  {
    name: "device status",
    usage: "plot device status <job> <device...|all|B01> new|existing|relocate|remove|future|owner|replace [--to x,y] [--from \"IC-1-01 (exterior door)\"] [--reuse-cable] [--keep lock,contact,rex,reader,operator,cable]",
    summary: "Mark Devices New (the default), Existing to remain, Existing to relocate, Remove or Future (Phase 2), one undo step. Existing prints screened with an E and stays off cable, parts, the Bill of Materials, the riser and patching; Remove prints dashed with an X and goes on the Demolition List; relocate keeps today's spot dashed as the old spot, and --to x,y (Viewport inches) moves one Device to its new spot; --from names where it came from when that is not on its plan (another door, another building), printed on the Bill of Materials' Relocate line and the Device's Schedule row. existing --from \"Storage 101\" is the owner's unit kept but moved to its spot with its existing lines reconnected, such as an existing head end: it stays existing (nothing bought, its lines stay the owner's), and the Relocate line says to move it and reconnect its lines. A relocated door Device moves its reader: the door's lock, contact and other parts on the new door are bought. Future prints screened with an F, keeps its whole tag, and stays off cable, the riser, the closets, the panels and the Bill of Materials, which lists it apart under Future (Phase 2). Owner furnished (owner) is your work with the unit not bought (OF). Replace is a new Device where an existing one comes off: your work like New, marked RP, and the old unit goes on the Demolition List (at the new Device's spot, or where replace --from \"Rm 35\" says it hangs when the new one goes elsewhere); its old back box stays (no junction box or box mount is bought), and --reuse-cable keeps the old cable too: each of its cables becomes the existing, reused version (A1 to A1X, added when the job has none), off the Bill of Materials; a Device whose Old model or Description says analog or coax keeps new cable, since its old cable is coax, and the reply says so. relocate --reuse-cable does the same for a Device moved on its old cable, pulled back or extended: its Relocate line says so instead of new cable. new --reuse-cable does it for a new Device on an old cable, such as a new controller on the old one's network drop (a panel's own drop too). On an access control retrofit, --keep says what of each door stays and the new controller lands: any of reader, lock, contact, rex, operator (a door's automatic operator, which all leaves out) and cable, or all, or none to clear it. Kept parts are not bought (the junction box stays too when lock, contact and REX all stay), cable is kept as with --reuse-cable (a --keep that leaves cable out gives the door new cable again), and the Termination Schedule still lands them. replace --keep lock,contact,rex,cable is a new reader on the old door; new --keep reader,lock,contact,rex,cable (or --keep all) is a controller swap where every door stays. In place of tags, all names every access control door in the job and a Sheet (B01) every one on it; with no door there, they name every Device. Old controllers that come off are device status <job> ACP-1-01 replace.",
    run: (ctx, args) => {
      let analog: string[] = [];
      let hubs: string[] = [];
      let oldLine: string[] = [];
      const result = write(ctx, args, (doc) => {
        const words = args.positional.slice(1);
        const status = words.length > 0 ? statusFromWords(words[words.length - 1]!) : null;
        if (!status) throw new Error("Say the status last: new, existing, relocate, remove, future or owner (owner furnished, contractor installs). Like: plot device status job C-1-01 C-1-02 existing");
        const refs = deviceRefWords(doc, words.slice(0, -1), (one) => refNames(doc, one));
        if (refs.length === 0) throw new Error("Name at least one Device by its tag, like C-1-01");
        const ids = [...new Set(refs.flatMap((ref) => statusRefIds(doc, ref)))];
        if (ids.length === 0) throw new Error(`${refs.join(", ")} holds no Device. Name the Devices by tag, like C-1-01.`);
        const to = flag(args, "to") === undefined ? undefined : parsePairArg(args, "to", "the new spot, like 12,8");
        if (to && status !== "relocate") throw new Error("--to is the new spot of a relocated Device. Use it with relocate.");
        if (to && ids.length !== 1) throw new Error("--to moves one Device. Relocate the others one at a time.");
        const from = flag(args, "from");
        // A hub often moves for radio reach while its old unit comes off where it was (blind test set 4 job 01 round 3).
        // Named as he named it, so a tag two buildings share keeps its building.
        if (status === "replace" && from === undefined) {
          hubs = refs.filter((ref) => {
            const one = statusRefIds(doc, ref);
            const device = one.length === 1 ? doc.devices.find((item) => item.id === one[0]) : undefined;
            return !!device && isGatewaySpec(deviceTypical(doc as never, device)?.wiring) && !device.relocatedFrom;
          });
        }
        if (from !== undefined && status !== "relocate" && status !== "replace" && status !== "existing") throw new Error("--from says where a relocated Device came from, or where a replaced one's old unit hangs. Use it with relocate or replace, or with existing for an existing Device that moves here.");
        const keep = flag(args, "keep");
        const keptText = keep === undefined ? undefined : keptValue(keep.replace(/\bcables?\b|\bwiring\b/gi, "").replace(/^[\s,]+|[\s,]+$/g, "") || "none");
        const keepCable = keep !== undefined && (/\b(cables?|wiring)\b/i.test(keep) || /^\s*all\s*$/i.test(keep));
        if (keep !== undefined) keepProblem(doc, ids, status, keep);
        const reuse = bool(args, "reuse-cable") || keepCable;
        // A new Device on an old cable, as a new controller on the old one's network drop (Mt Holly, KAL-699 gap 12).
        if (reuse && status !== "replace" && status !== "relocate" && status !== "new") throw new Error("--reuse-cable keeps the old cable. Use it with new, replace or relocate.");
        // An analog old camera ran on coax: its swap takes new CAT 6 (Bellmawr, blind test 02), so it keeps its new cable.
        const reusing = reuse ? ids.filter((id) => !oldUnitIsAnalog(doc.devices.find((one) => one.id === id)!)) : [];
        analog = reuse ? ids.filter((id) => !reusing.includes(id)).map((id) => doc.devices.find((one) => one.id === id)!.name) : [];
        // An intrusion Device keeps its own unit: "Device", or nothing for --keep none or cable alone.
        const alarmKept = (keep ?? "").replace(/\bcables?\b|\bwiring\b/gi, "").replace(/^[\s,]+|[\s,]+$/g, "");
        const keptOf = (id: string): string => (isAlarmDevice(doc, doc.devices.find((one) => one.id === id)!) ? (alarmKept && !/^(none|no|clear)$/i.test(alarmKept) ? "Device" : "") : keptText!);
        const keptSteps: PlotAction[] = keptText === undefined ? [] : ids.map((id) => ({ type: "editScheduleField", deviceId: id, field: "kept", value: keptOf(id) }) as PlotAction);
        // --keep without cable gives a door that kept its cable before its new cable back (OneKey Hackensack, blind test 2 job 02 gap 13).
        const fresh = keep !== undefined && !reuse ? newCableActions(doc, ids) : [];
        return [{ type: "setDeviceStatus", deviceIds: ids, status, ...(to ? { to: xy(to) } : {}), ...(from !== undefined ? { from } : {}) }, ...keptSteps, ...(reusing.length ? reuseCableActions(doc, reusing, reusing.some((id) => isAlarmDevice(doc, doc.devices.find((one) => one.id === id)!)) ? "" : keptText) : []), ...fresh, ...(status === "remove" ? oldTagSteps(doc, ids) : []), ...oldLineTapSteps(doc, ids, status, (names) => (oldLine = names))];
      });
      const hubRef = hubs[0] && /\s/.test(hubs[0]) ? `"${hubs[0]}"` : hubs[0];
      const hubNote = hubRef ? { hint: `The Demolition List takes each old hub off at its new hub's spot. If an old one hangs somewhere else, say where: plot device status <job> ${hubRef} replace --from "Rm 35".` } : {};
      const tapNote = oldLine.length ? { tapCleared: oldLine, tapNote: `${oldLine.length === 1 ? `${oldLine[0]} loses` : `${oldLine.length} kept speakers lose`} the 25 V tap Plot gave a new speaker: a kept speaker stays on the old line's voltage. Type --tap on device set when you know it.` } : {};
      return analog.length ? { ...result, ...hubNote, ...tapNote, newCable: analog, note: analogCableNote(analog) } : { ...result, ...hubNote, ...tapNote };
    },
  },
  {
    name: "device cable-length",
    usage: "plot device cable-length <job> <device> <feet|measure> [--cable A1] [--n 2]",
    summary: "Type one cable's own length in feet, as the Cable Schedule's Length cell does: it wins over what Plot measures and over the Device's one --cableLength. --cable picks which of the Device's cables (all of them when left out), --n the second or third of the same code. measure hands the length back to Plot.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const [, ref, text] = args.positional;
        if (!ref || text === undefined) throw new Error("Name the Device and the length, like: plot device cable-length job CR-1-01 85 --cable A1");
        const device = findDeviceRef(doc, ref);
        const lengthFt = /^(measure|none|blank)$/i.test(text.trim()) ? null : typedCableFeet(text);
        if (lengthFt === null && !/^(measure|none|blank)$/i.test(text.trim())) throw new Error("Cable length takes feet, like 85, or measure to let Plot measure again.");
        const code = flag(args, "cable");
        const typeId = code === undefined ? null : findCableTypeRef(doc, code).id;
        const n = num(args, "n") ?? null;
        const mine = runsOfDevice(doc, device.id).filter((run) => run.cableTypeId !== null && (typeId === null || run.cableTypeId === typeId));
        const runs = n === null ? mine : mine.filter((run) => run.slot === `${run.cableTypeId}#${n}`);
        if (runs.length === 0) throw new Error(`${device.name} has no ${code ? `${code} ` : ""}cable${n === null ? "" : ` number ${n}`} of its own to take a length. Set the Device's one length with: plot device set <job> ${device.name} --cableLength ${text}`);
        return runs.map((run) => ({ type: "setRunLength", runId: run.id, lengthFt }) as PlotAction);
      }),
  },
  {
    name: "device cable-tag",
    usage: "plot device cable-tag <job> <device> <tag|auto> [--cable U4] [--n 2]",
    summary: "Type one cable's own tag, as the Cable Schedule's Cable Tag cell does: it wins over the tag Plot makes from the Typical's label rule. --cable picks which of the Device's cables (all of them when left out), --n the second or third of the same code. auto hands the tag back to Plot.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const [, ref, text] = args.positional;
        if (!ref || text === undefined || !text.trim()) throw new Error("Name the Device and the tag, like: plot device cable-tag job LENS-1-01 PA-01-02 --cable U4");
        const device = findDeviceRef(doc, ref);
        const label = /^(auto|none|blank)$/i.test(text.trim()) ? "" : text.trim();
        const code = flag(args, "cable");
        const typeId = code === undefined ? null : findCableTypeRef(doc, code).id;
        const n = num(args, "n") ?? null;
        const mine = runsOfDevice(doc, device.id).filter((run) => !run.cord && run.cableTypeId !== null && (typeId === null || run.cableTypeId === typeId));
        const runs = n === null ? mine : mine.filter((run) => run.slot === `${run.cableTypeId}#${n}`);
        if (runs.length === 0) throw new Error(`${device.name} has no ${code ? `${code} ` : ""}cable${n === null ? "" : ` number ${n}`} of its own to tag.`);
        return runs.map((run) => ({ type: "setRunLabel", runId: run.id, label }) as PlotAction);
      }),
  },
  {
    name: "device cable-port",
    usage: 'plot device cable-port <job> <device> <port|none> [--cable A1] [--n 2] [--switch "SW-MDF"]',
    summary: "Land one of a Device's data cables on a switch port: the second jack of a two-jack outlet, which --switchPort never reaches (it moves the first cable). --n picks the second or third cable of the same code, --cable the code when the Device has more than one data cable type. --switch names the switch; left out, the cable stays on its switch, or takes the Device's first cable's. none takes the cable off its port.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const [, ref, text] = args.positional;
        if (!ref || text === undefined) throw new Error("Name the Device and the port, like: plot device cable-port job DO-1-09 14 --n 2");
        const device = findDeviceRef(doc, ref);
        const code = flag(args, "cable");
        const typeId = code === undefined ? null : findCableTypeRef(doc, code).id;
        const n = num(args, "n") ?? null;
        const isData = (id: string): boolean => isDataType(doc.cableTypes?.find((type) => type.id === id));
        const mine = runsOfDevice(doc, device.id).filter((run) => !run.cord && run.cableTypeId !== null && (typeId === null ? isData(run.cableTypeId) : run.cableTypeId === typeId));
        const runs = n === null ? mine : mine.filter((run) => run.slot === `${run.cableTypeId}#${n}`);
        if (runs.length === 0) throw new Error(`${device.name} has no ${code ? `${code} ` : "data "}cable${n === null ? "" : ` number ${n}`}.`);
        if (runs.length > 1) throw new Error(`${device.name} has ${runs.length} such cables. Say which with --n 1 or --n 2${typeId === null ? ", and --cable A1 if they differ" : ""}.`);
        const run = runs[0]!;
        if (/^(none|blank|open)$/i.test(text.trim())) return [{ type: "setRunEnd", runId: run.id, end: "b", to: { kind: "open" } }];
        if (!isSwitchPort(text)) throw new Error(`"${text}" is not a switch port. Type a number like 14, or a named port like "SFP 1".`);
        const equipment = doc.equipment ?? [];
        const named = flag(args, "switch");
        const onNow = run.b.kind === "port" || run.b.kind === "equipment" ? run.b.equipmentId : null;
        const first = runsOfDevice(doc, device.id).find((one) => one.id !== run.id && one.cableTypeId !== null && isData(one.cableTypeId) && one.b.kind === "port");
        const target =
          named !== undefined
            ? equipment.find((item) => item.kind === "switch" && item.name.toLowerCase() === named.trim().toLowerCase())
            : equipment.find((item) => item.id === onNow && item.kind === "switch") ?? equipment.find((item) => first?.b.kind === "port" && item.id === first.b.equipmentId && item.kind === "switch");
        // A switch added to the closet's wall layout (`gear add SW24`, tagged SW-1 there) becomes a switch with ports on first use (St John's gap 1).
        const closet = !target && named !== undefined ? homeClosetOf(doc, device)?.closet : undefined;
        const added = closet ? addedSwitches(doc, closet).find((item) => item.name.toLowerCase() === named!.trim().toLowerCase()) : undefined;
        if (closet && added) return [{ type: "landRuns", on: { newSwitch: { name: added.name, closetId: closet.id, portCount: added.ports, ...(closetSwitchByOthers(doc, closet.id) ? { byOthers: true } : {}) } }, lands: [{ runId: run.id, port: text.trim() }] } as PlotAction];
        if (!target) throw new Error(named !== undefined ? `No switch is named "${named}". Its switches: ${equipment.filter((item) => item.kind === "switch").map((item) => item.name).join(", ") || "none"}.` : `${device.name} has no cable on a switch yet. Name the switch with --switch.`);
        return [{ type: "landRun", runId: run.id, on: { equipmentId: target.id }, port: text.trim() }];
      }),
  },
  {
    name: "device aim",
    usage: "plot device aim <job> <device...> --deg 90 | --deg 135,225,290 | --at x,y | --away x,y | --along",
    summary: "Turn Devices' symbols to aim them, degrees clockwise from up (0 up, 90 right, 180 down, 270 left), one undo step. --deg takes one angle for all, or one per Device in the order named (--deg 135,225,290 for three). A horn's mouth and sound arcs point that way, as a camera's lens and view cone do; the tag stays level. --at x,y aims each at one spot, --away x,y each away from it (give the building's middle and wall cameras face out), --along each at the next one named and the last back at the one before (a corridor's cameras in order).",
    run: (ctx, args) => {
      let aimed: { tag: string; deg: number }[] = [];
      const result = write(ctx, args, (doc) => {
        const refs = deviceRefs(args, doc);
        if (refs.length === 0) throw new Error("Name at least one Device by its tag, like S-1-01");
        const devices = refs.map((ref) => findDeviceRef(doc, ref));
        const turns = aimTurns(devices, args);
        aimed = devices.map((device, i) => ({ tag: device.name, deg: turns[i]! }));
        // One rotation step for each aim; a camera's cone turns with its symbol (Greenwich PD gap 1: 13 cones stayed put until device view --heading).
        const byTurn = new Map<number, string[]>();
        devices.forEach((device, i) => byTurn.set(turns[i]!, [...(byTurn.get(turns[i]!) ?? []), device.id]));
        const rotations = [...byTurn].map(([turn, ids]): PlotAction => ({ type: "setDeviceRotation", deviceIds: ids, rotationDeg: turn }));
        const cones = devices.flatMap((device, i): PlotAction[] => (aimOptics(doc, device).kind !== "none" ? [{ type: "setDeviceView", deviceId: device.id, view: { headingDeg: turns[i]! } }] : []));
        return [...rotations, ...cones];
      }, flag(args, "deg") === undefined || String(flag(args, "deg")).includes(",") ? "Aim Devices" : undefined);
      // Every way to aim lists each tag and its degrees, --deg too (blind test set 7 job 03 round 2, bug 4).
      return { ...result, aimed };
    },
  },
  {
    name: "device renumber",
    usage: "plot device renumber <job> <device...> | --block SPK [--order given|old-tag|plan] [--across job|floor]",
    summary: "Renumber these Devices in the order given, as Renumber does. --across job runs one series through the whole job (SPK-001), and --across floor sets it back to one per floor.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const across = flag(args, "across");
        if (across !== undefined && across !== "job" && across !== "floor") throw new Error("--across takes job or floor.");
        const toSeries = renumberSeries(doc, args);
        return [{ type: "renumberDevices", deviceIds: renumberPick(doc, args), ...(across ? { across } : {}), ...(toSeries ? { toSeries } : {}) }];
      }),
  },
  { name: "cable list", usage: "plot cable list <job>", summary: "The job's Cable Types (codes printed in the bubbles and the Legend).", run: (ctx, args) => read(ctx, args, cableTypeList) },
  {
    name: "cable add",
    usage: 'plot cable add <job> --code L6 --description "18AWG 2C" --application "Lock power" [--installation "Plenum, Indoor"] [--maker M] [--partNumber P] [--existing [yes|no]] [--by others]',
    summary: "Add a Cable Type.",
    run: (ctx, args) =>
      write(ctx, args, [
        { type: "addCableType", cableType: { code: need(args, "code", "the cable code"), description: flag(args, "description") ?? "", application: flag(args, "application") ?? "", installation: flag(args, "installation") ?? "", maker: flag(args, "maker") ?? "", partNumber: flag(args, "partNumber") ?? "", ...(bool(args, "existing") || /^(yes|y)$/i.test(flag(args, "existing") ?? "") ? { existing: true } : {}), ...(flag(args, "by") === "others" ? { byOthers: true } : {}) } },
      ]),
  },
  {
    name: "cable edit",
    usage: "plot cable edit <job> <code|all> [--code --description --application --installation --maker --partNumber] [--existing yes|no] [--by others|edc]",
    summary: "Change a Cable Type. --existing yes: cable the job reuses (no BOM line, nothing to land). --by others: another trade furnishes and pulls it (off the BOM, still landed). all: every Cable Type, as for a job whose cabling is all by others.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const ref = arg(args, 1, "the cable code");
        const by = flag(args, "by");
        if (by !== undefined && by !== "others" && by !== "edc") throw new Error("--by takes others or edc.");
        const byPatch = by === undefined ? {} : { byOthers: by === "others" ? true : undefined };
        if (ref.toLowerCase() === "all") {
          const keys = ["code", "description", "application", "installation", "maker", "partNumber", "existing"].filter((key) => flag(args, key) !== undefined);
          if (keys.length > 0 || by === undefined) throw new Error("cable edit all takes only --by others|edc.");
          return doc.cableTypes.map((type) => ({ type: "editCableType" as const, cableTypeId: type.id, patch: byPatch }));
        }
        const type = findCableTypeRef(doc, ref);
        const patch: Record<string, unknown> = Object.fromEntries(["code", "description", "application", "installation", "maker", "partNumber"].flatMap((key) => (flag(args, key) === undefined ? [] : [[key, flag(args, key)!]])));
        // Existing cable the job reuses: no BOM line, no landing asked of it (Englewood gap 3).
        const existing = flag(args, "existing");
        if (existing !== undefined) {
          if (!/^(true|yes|no)$/i.test(existing)) throw new Error("--existing takes yes or no.");
          patch.existing = /^(true|yes)$/i.test(existing) ? true : undefined;
        }
        Object.assign(patch, byPatch);
        return [{ type: "editCableType", cableTypeId: type.id, patch }];
      }),
  },
  { name: "cable delete", usage: "plot cable delete <job> <code>", summary: "Delete a Cable Type no Device or Typical uses.", run: (ctx, args) => write(ctx, args, (doc) => [{ type: "deleteCableType", cableTypeId: findCableTypeRef(doc, arg(args, 1, "the cable code")).id }]) },
  {
    name: "act",
    usage: "plot act <job> --action '<json>' | --actions <file.json|-> [--label \"words\"] [--dry-run]",
    summary: "Apply any desk action (see plot actions) as one undo step. Ids, not tags, inside the JSON. A field the action needs and does not have, or one it does not take, is refused.",
    run: (ctx, args) => {
      const raw = flag(args, "actions") ?? need(args, "action", "an action as JSON, or --actions with a file");
      const parsed = readJson(raw, "The action");
      const list = (Array.isArray(parsed) ? parsed : [parsed]) as PlotAction[];
      const known = new Map(actionCatalog().map((entry) => [entry.type, entry]));
      for (const action of list) {
        if (!action || typeof action !== "object" || typeof action.type !== "string") throw new ArgsError('An action is JSON with a type, like {"type":"setSheetInSet","sheetId":"B1","inSet":false}. Run plot actions to see them.');
        if (!known.has(action.type)) throw new Error(`Plot has no action "${(action as { type: string }).type}". Run plot actions to see them.`);
        const wrong = actionFieldProblem(known.get(action.type)!, action);
        if (wrong) throw new ArgsError(wrong);
        // Labor is a Plot Nightly feature (docs/suite/plot-nightly.md).
        if (action.type === "setLabor" && !isNightly()) throw new Error(`plot act takes "setLabor" only in Plot Nightly: add --nightly or set PLOT_NIGHTLY=1.`);
      }
      const result = write(ctx, args, list);
      // A view angle the lens cannot draw is said, not dropped (blind test 8 job 04 bug 5).
      const viewed = list.filter((action): action is Extract<PlotAction, { type: "setDeviceView" }> => action.type === "setDeviceView" && typeof action.view?.zoomDeg === "number");
      if (viewed.length === 0 || bool(args, "dry-run")) return result;
      const doc = openJob(ctx.root, arg(args, 0, "the job")).document;
      const notes = viewed.flatMap((action) => {
        const device = doc.devices.find((item) => item.id === action.deviceId);
        const optics = device ? aimOptics(doc, device) : null;
        const note = device && optics?.kind === "lens" ? viewAngleNote(optics.lens, device.view, optics.assumed === true) : null;
        return note && device ? [`${device.name}: ${note}`] : [];
      });
      return notes.length ? { ...result, notes } : result;
    },
  },
  {
    name: "actions",
    usage: "plot actions [type]",
    summary: "Every action the desk can apply, with its fields and its name in History.",
    run: (_ctx, args) => {
      const want = args.positional[0];
      const all = actionCatalog();
      return want ? all.filter((entry) => entry.type.toLowerCase().includes(want.toLowerCase())) : all.map(({ type, fields, step }) => ({ type, fields, step }));
    },
  },
];

function xy(at: { x: number; y: number }): { xIn: number; yIn: number } {
  return { xIn: at.x, yIn: at.y };
}

/** The steps one `device move` takes: --by, --to or --sheet on the Devices its words name. */
function moveActions(doc: PlotDocument, args: Args): PlotAction[] {
  const devices = deviceRefs(args, doc).map((ref) => findDeviceRef(doc, ref));
  const to = flag(args, "to");
  const target = flag(args, "sheet");
  // --sheet naming the Sheet a Device is on already, with --to, is a plain move there (hub, Rahway Franklin:
  // "DO-2-01 is already on B05" and nothing moved).
  const here = target !== undefined && to !== undefined && devices.length === 1 && devices[0]!.placement.kind === "placed" && devices[0]!.placement.sheetId === floorPlanRef(doc, target, "Move").id;
  if (!here && target !== undefined && flag(args, "by") === undefined && devices.some((d) => d.placement.kind === "placed")) {
    const sheet = floorPlanRef(doc, target, "Move");
    const at = to === undefined ? undefined : parsePairArg(args, "to", "the spot");
    return [{ type: "moveDevicesToSheet", sheetId: sheet.id, deviceIds: devices.map((d) => d.id), ...(at ? { at: { xIn: at.x, yIn: at.y } } : {}) }];
  }
  if (to !== undefined) {
    if (devices.length !== 1) throw new Error("--to moves one Device; use --by for several");
    const device = devices[0]!;
    const at = parsePairArg(args, "to", "the spot");
    if (device.placement.kind === "unplaced") {
      const sheet = floorPlanRef(doc, need(args, "sheet", "the Sheet to place it on"), "Place");
      return [{ type: "placeUnplacedDevice", sheetId: sheet.id, deviceId: device.id, xIn: at.x, yIn: at.y }];
    }
    return [{ type: "moveDevices", sheetId: device.placement.sheetId, deviceIds: [device.id], dxIn: at.x - device.placement.xIn, dyIn: at.y - device.placement.yIn }];
  }
  if (target !== undefined && flag(args, "by") === undefined) {
    throw new Error(`${devices.map((d) => d.name).join(", ")} ${devices.length === 1 ? "is" : "are"} not on a Sheet yet. Place one with --sheet ${target} --to x,y.`);
  }
  const by = parsePairArg(args, "by", "the offset, like 2,0");
  const placed = devices.filter((d) => d.placement.kind === "placed");
  if (placed.length !== devices.length) throw new Error("A Device on the Schedule only has no spot to move from; place it with --to and --sheet");
  const sheets = [...new Set(placed.map((d) => (d.placement.kind === "placed" ? d.placement.sheetId : "")))];
  return sheets.map((sheetId) => ({ type: "moveDevices", sheetId, deviceIds: placed.filter((d) => d.placement.kind === "placed" && d.placement.sheetId === sheetId).map((d) => d.id), dxIn: by.x, dyIn: by.y }) as PlotAction);
}

/** --at x,y on device set: one placed Device to that spot on its Sheet, as device move --to (Davion gap 24). */
function atActions(doc: PlotDocument, ids: readonly string[], args: Args): PlotAction[] {
  if (flag(args, "at") === undefined) return [];
  if (ids.length !== 1) throw new Error("--at moves one Device; use plot device move --by for several");
  const device = doc.devices.find((one) => one.id === ids[0])!;
  if (device.placement.kind !== "placed") throw new Error(`${device.name} is not on a Sheet yet. Place it with plot device move --sheet B01 --to x,y.`);
  const at = parsePairArg(args, "at", "the spot, x,y in Viewport inches");
  const dxIn = at.x - device.placement.xIn;
  const dyIn = at.y - device.placement.yIn;
  return dxIn === 0 && dyIn === 0 ? [] : [{ type: "moveDevices", sheetId: device.placement.sheetId, deviceIds: [device.id], dxIn, dyIn }];
}
