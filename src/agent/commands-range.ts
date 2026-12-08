import type { PlotAction, PlotDocument } from "../document/model.ts";
import type { DeviceRangePatch } from "../document/range.ts";
import { deviceCoverage, isWirelessLock } from "../document/range-resolve.ts";
import { coverageGapsOn, coverageGapText, type CoverageGap } from "../document/range-checks.ts";
import { cleanLayerOpacity, isLayerHidden, isLayerLocked, LAYER_COVERAGE, LAYER_PLAN_MARKS, LAYER_VIEW_CONES } from "../document/layers.ts";
import { planMarksRows } from "./plan-marks-cli.ts";
import { DASH_PRESETS, dashKeyOf, dashOfKey } from "../document/dash-presets.ts";
import { allSheets, drawingNumber, type Sheet } from "../document/sheet.ts";
import { arg, ArgsError, bool, flag, num, type Args } from "./args.ts";
import { deviceRefWords, findDeviceRef, findSheetRef, AgentRefError } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { openJob } from "./session.ts";
import { MAX_UNDERLAY_LEVELS, MAX_UNDERLAY_WEIGHT_PT, isUnderlayTone, underlayDisplayOf, type UnderlayTone } from "../document/underlay-display.ts";
import { underlayMeasure } from "./plan-tone.ts";
import { aimOptics, deviceViewCone } from "../document/view-cone-resolve.ts";
import { DORI_PURPOSES, headHeadingsDeg, isViewPurpose, purposeOf, viewAngleDeg, viewAngleNote, type DeviceViewPatch } from "../document/view-cone.ts";

/**
 * Coverage and Layers from the command line (CLI-E2E): a wireless lock
 * gateway's circle, a point-to-point radio's beam and "Aim at" (TOOLS-2), and
 * showing or hiding a Layer on a Sheet (the Coverage Layer starts hidden).
 */

/** What a Device's coverage is now, and the gaps on its Sheet. */
export function coverageView(document: PlotDocument, ref: string) {
  const device = findDeviceRef(document, ref);
  const coverage = deviceCoverage(document, device);
  const sheet = device.placement.kind === "placed" ? allSheets(document).find((s) => s.id === (device.placement.kind === "placed" ? device.placement.sheetId : "")) : undefined;
  const sheetGaps = sheet ? coverageGapsOn(document, sheet) : [];
  const aimed = device.range?.linkTo ? document.devices.find((d) => d.id === device.range!.linkTo)?.name ?? null : null;
  return {
    device: device.name,
    wirelessLock: isWirelessLock(document, device),
    coverage: coverage
      ? { role: coverage.role, product: coverage.product || null, kind: coverage.kind, reachFt: coverage.reachFt, angleDeg: coverage.angleDeg, headingDeg: Math.round(coverage.headingDeg * 10) / 10, typed: coverage.typed, source: coverage.base?.source ?? null, aimedAt: aimed }
      : null,
    ...(coverage || isWirelessLock(document, device) ? {} : { hint: "This Device's Typical names no gateway, radio or wireless lock. Give it one (M4 gateway, M8 or M9 radio, C1 or C2 lock), or type --reach to draw a circle anyway." }),
    // Its own gaps, then the rest of its Sheet's: on a second hub the Sheet's gaps all named the first one (blind test
    // set 4 job 01 round 2: GW-1-02 listed GW-1-01's five lines as its own).
    gaps: sheetGaps.filter((gap) => namesDevice(gap, device.name)).map(coverageGapText),
    sheetGaps: sheetGaps.filter((gap) => !namesDevice(gap, device.name)).map(coverageGapText),
    coverageLayer: sheet ? (isLayerHidden(sheet.layerStates, LAYER_COVERAGE) ? "hidden" : "shown") : null,
  };
}

/** A gap that names this Device: a lock out of reach or its nearest gateway, or either radio of a pair. */
function namesDevice(gap: CoverageGap, name: string): boolean {
  return gap.kind === "lockOut" || gap.kind === "lockOutdoors" ? gap.lock === name || gap.gateway === name : gap.radio === name || gap.other === name;
}

function rangePatch(args: Args): DeviceRangePatch {
  const patch: { -readonly [K in keyof DeviceRangePatch]: DeviceRangePatch[K] } = {};
  if (bool(args, "reset")) return { kind: null, reachFt: null, angleDeg: null, headingDeg: null };
  const kind = flag(args, "kind");
  if (kind !== undefined) {
    if (kind !== "circle" && kind !== "beam") throw new ArgsError("--kind takes circle or beam.");
    patch.kind = kind;
  }
  if (num(args, "reach") !== undefined) patch.reachFt = num(args, "reach")!;
  if (num(args, "angle") !== undefined) patch.angleDeg = num(args, "angle")!;
  if (num(args, "heading") !== undefined) patch.headingDeg = num(args, "heading")!;
  return patch;
}

function layerOf(document: PlotDocument, ref: string) {
  const want = ref.trim().toLowerCase();
  const hit = document.layers.find((layer) => layer.id.toLowerCase() === want || layer.name.toLowerCase() === want || layer.id.toLowerCase() === `layer-${want}`);
  if (!hit) throw new AgentRefError(`There is no Layer "${ref}". This job has: ${document.layers.map((layer) => layer.name).join(", ")}.`);
  return hit;
}

function layerList(document: PlotDocument, sheet: Sheet) {
  const kept = sheet.layerIsolation?.layerIds ?? [];
  return document.layers.map((layer) => ({
    layer: layer.name,
    id: layer.id,
    hidden: isLayerHidden(sheet.layerStates, layer.id),
    locked: isLayerLocked(sheet.layerStates, layer.id),
    prints: layer.noPrint !== true,
    opacity: Math.round(cleanLayerOpacity(layer.opacity) * 100),
    ...(layer.weightIn !== undefined ? { weightIn: layer.weightIn } : {}),
    ...(layer.dash ? { dash: dashKeyOf(layer.dash) } : {}),
    ...(kept.length ? { isolated: kept.includes(layer.id) } : {}),
  }));
}

/** Why the cone's angle is not the typed one, when it is not (`angleNote`). */
export function angleNote(optics: { lens: Parameters<typeof viewAngleNote>[0]; assumed?: boolean }, view: Parameters<typeof viewAngleNote>[1]): { angleNote?: string } {
  const note = viewAngleNote(optics.lens, view, optics.assumed === true);
  return note ? { angleNote: note } : {};
}

/** A camera's view, as the Device card's View section shows it. */
function cameraView(document: PlotDocument, ref: string) {
  const device = findDeviceRef(document, ref);
  const optics = aimOptics(document, device);
  if (optics.kind === "none") throw new ArgsError(`${device.name} has no camera in its Typical.`);
  if (optics.kind === "noLens") return { device: device.name, camera: optics.product, cone: null, note: "Plot has no lens figures for this camera yet." };
  const sheet = device.placement.kind === "placed" ? allSheets(document).find((s) => s.id === (device.placement.kind === "placed" ? device.placement.sheetId : "")) : undefined;
  const cone = sheet ? deviceViewCone(document, sheet, device) : null;
  return {
    device: device.name,
    camera: optics.product,
    headingDeg: device.view?.headingDeg ?? 0,
    ...(optics.lens.layout === "heads" ? { headsDeg: headHeadingsDeg(optics.lens, device.view).map((d) => Math.round(d * 10) / 10), headsAimed: device.view?.headOffsetsDeg !== undefined } : {}),
    angleDeg: viewAngleDeg(optics.lens, device.view),
    ...angleNote(optics, device.view),
    purpose: purposeOf(device.view?.purpose).label,
    reachFt: cone ? Math.round(cone.reachM * 3.28084) : null,
    ...(device.view?.reachFt !== undefined ? { stopAtFt: device.view.reachFt } : {}),
    conesShown: sheet ? !isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES) : false,
  };
}

export const RANGE_COMMANDS: Command[] = [
  {
    name: "device view",
    usage: "plot device view <job> <camera...> [--heading 90|90,180] [--heads 0,80,190,270|even] [--outward 45|45,135] [--angle 60] [--purpose detect|observe|recognize|identify] [--reach 30|none]",
    summary:
      "A camera's view cone, as the Device card's View section: heading (0 up, 90 right), each head's own heading on a multisensor (--heads, one per head, in order; even spreads them round the heading again; --outward 45 aims a multisensor on a building corner away from it, its heads spread evenly over the half circle facing that way, like 315,15,75,135), view angle on a varifocal lens, DORI purpose, and --reach to stop the cone short of the lens's reach, in feet (none: the lens's reach). Walls drawn on the plan stop a cone too. With no flags it shows the view. Name several cameras (C-1-01,C-1-02 or C-1-01 C-1-02) to set them in one undo step: --heading, --outward, --angle and --reach take one value for all, or one per camera in the order named (--outward 45,135,225); --heads takes even only.",
    run: (ctx, args) => {
      const job = arg(args, 0, "the job");
      arg(args, 1, "the camera, like C-1-01");
      const opened = openJob(ctx.root, job).document;
      const refs = deviceRefWords(opened, args.positional.slice(1));
      const patches = refs.map((ref, i) => viewPatch(opened, ref, args, i, refs.length));
      if (Object.keys(patches[0]!).length === 0) {
        if (refs.length === 1) return read(ctx, args, (doc) => cameraView(doc, refs[0]!));
        return read(ctx, args, (doc) => ({ views: refs.map((ref) => cameraView(doc, ref)) }));
      }
      const result = write(ctx, args, (doc) => refs.map((ref, i): PlotAction => ({ type: "setDeviceView", deviceId: findDeviceRef(doc, ref).id, view: patches[i]! })), refs.length > 1 ? "Set camera views" : undefined);
      const after = openJob(ctx.root, job).document;
      if (refs.length === 1) return { ...result, ...cameraView(after, refs[0]!) };
      return { ...result, views: refs.map((ref) => cameraView(after, ref)) };
    },
  },
  {
    name: "device range",
    usage: "plot device range <job> <device> [--reach 200] [--angle 10] [--heading 90] [--kind circle|beam] [--aim <other radio>] [--reset]",
    summary:
      "A wireless lock gateway's circle, a point-to-point radio's beam or a motion sensor's wedge (Verkada BR11) (feet, degrees; heading 0 is up, 90 right), as the Device card's Coverage does. With no flags it shows the coverage, its own lock and radio gaps (`gaps`: the locks it is nearest to and does not reach) and the rest of its Sheet's (`sheetGaps`). --aim turns two radios on one Sheet to face each other. --reset goes back to the product's figures.",
    run: (ctx, args) => {
      const ref = arg(args, 1, "the Device, like GW-1-01");
      const patch = rangePatch(args);
      const aim = flag(args, "aim");
      if (Object.keys(patch).length === 0 && aim === undefined) return read(ctx, args, (doc) => coverageView(doc, ref));
      const result = write(ctx, args, (doc) => {
        const device = findDeviceRef(doc, ref);
        const steps: PlotAction[] = [];
        if (Object.keys(patch).length) steps.push({ type: "setDeviceRange", deviceId: device.id, range: patch });
        if (aim !== undefined) steps.push({ type: "aimRadios", deviceId: device.id, targetId: findDeviceRef(doc, aim).id });
        return steps;
      });
      return { ...result, ...coverageView(openJob(ctx.root, arg(args, 0, "the job")).document, ref) };
    },
  },
  {
    name: "sheet layer",
    usage: "plot sheet layer <job> <sheet[,sheet]|all> [<layer> --show|--hide|--lock|--unlock|--print|--no-print|--opacity 0..100|--weight <in>|default|--dash <kind>|--isolate] [--unisolate]",
    summary: "Show or hide a Layer on one Sheet, a list like B01,B02, or all (every plan Sheet), one undo step (Coverage and View cones start hidden), or lock it. --no-print keeps a Layer on the desk and off every printed page (--print undoes it). --opacity fades everything on the Layer, on the desk and in print, as Rayon's layer opacity does (a percent, 100 is fully shown; one setting for every Sheet). --weight (inches on paper, or default) and --dash (solid, dash, dashdot, hidden, center, phantom, dotted) set the Layer's line: every annotation set By layer takes it, and its color from the Layer's color. --isolate hides every other Layer on the Sheet but the floor plan; --unisolate puts them back as they were. With no layer, lists the Sheet's Layers. \"Plan marks\" --hide takes an old set's symbols, tags and notes off a floor plan picture, such as a flattened Visio PDF, and keeps the plan: the reply says how many marks each Sheet loses.",
    run: async (ctx, args) => {
      const layerRef = args.positional[2];
      const ref = arg(args, 1, "the Sheet, like B01, a list like B01,B02, or all");
      const sheetsOf = (doc: PlotDocument): Sheet[] => {
        if (ref.trim().toLowerCase() !== "all") return ref.split(",").map((one) => findSheetRef(doc, one.trim()));
        const plans = allSheets(doc).filter((sheet) => sheet.kind === "plan");
        if (!plans.length) throw new ArgsError("This job has no plan Sheet yet.");
        return plans;
      };
      if (layerRef === undefined && bool(args, "unisolate")) {
        return write(ctx, args, (doc) => sheetsOf(doc).map((sheet) => ({ type: "unisolateLayers" as const, sheetId: sheet.id })));
      }
      if (layerRef === undefined) return read(ctx, args, (doc) => layerList(doc, sheetsOf(doc)[0]!));
      const result = write(ctx, args, (doc) => {
        const layer = layerOf(doc, layerRef);
        const steps: PlotAction[] = [];
        for (const sheet of sheetsOf(doc)) {
          if (flag(args, "show") !== undefined || flag(args, "hide") !== undefined) steps.push({ type: "setSheetLayerHidden", sheetId: sheet.id, layerId: layer.id, hidden: flag(args, "hide") !== undefined });
          if (bool(args, "lock") || bool(args, "unlock")) steps.push({ type: "setSheetLayerLocked", sheetId: sheet.id, layerId: layer.id, locked: bool(args, "lock") });
          if (bool(args, "isolate")) steps.push({ type: "isolateLayers", sheetId: sheet.id, layerIds: [layer.id] });
          if (bool(args, "unisolate")) steps.push({ type: "unisolateLayers", sheetId: sheet.id });
        }
        if (bool(args, "print") || bool(args, "no-print")) steps.push({ type: "setLayerPrint", layerId: layer.id, print: bool(args, "print") });
        const opacity = num(args, "opacity");
        if (opacity !== undefined) {
          if (!(opacity >= 0 && opacity <= 100)) throw new ArgsError("--opacity takes a percent from 0 to 100.");
          steps.push({ type: "setLayerOpacity", layerId: layer.id, opacity: opacity / 100 });
        }
        const weight = flag(args, "weight");
        const dash = flag(args, "dash");
        if (weight !== undefined || dash !== undefined) {
          const weightIn = weight === undefined ? undefined : weight === "default" ? null : Number(weight);
          if (typeof weightIn === "number" && !(weightIn > 0)) throw new ArgsError("--weight takes inches on paper, like 0.02, or default.");
          const pattern = dash === undefined ? undefined : dashOfKey(dash);
          if (pattern === null) throw new ArgsError(`--dash takes one of ${DASH_PRESETS.map((d) => d.key).join(", ")}.`);
          steps.push({ type: "setLayerLine", layerId: layer.id, ...(weightIn !== undefined ? { weightIn } : {}), ...(pattern !== undefined ? { dash: pattern.length ? pattern : null } : {}) });
        }
        if (!steps.length) throw new ArgsError(`Say --show, --hide, --lock, --unlock, --print, --no-print, --opacity, --weight, --dash or --isolate for ${layer.name}.`);
        return steps;
      });
      const doc = openJob(ctx.root, arg(args, 0, "the job")).document;
      if (layerOf(doc, layerRef).id !== LAYER_PLAN_MARKS || flag(args, "hide") === undefined) return result;
      return { ...result, planMarks: await planMarksRows(sheetsOf(doc), arg(args, 0, "the job")) };
    },
  },
  {
    name: "sheet display",
    usage: "plot sheet display <job> <sheet[,sheet]|all> [--tone auto|faded|photo|color] [--opacity 60] [--contrast auto|0..90] [--weight 0..2]",
    summary:
      "How the floor plan shows and prints, as the Sheet panel's Display, Contrast and Opacity: Faded screens it gray behind the drawing, for a line drawing. Photo is for an aerial or any photograph: it mutes the colors and lifts the picture toward the paper but keeps its lights and darks, where Faded would press roofs, trees and water into one flat gray. Color keeps the file's own colors (a school's colored zone map). --tone auto looks at each plan's pixels and picks: a photo takes Photo, a line drawing takes Faded with its measured Contrast, a colored plan keeps the tone it has; run it once over a job whose plans were set by hand before Photo. --contrast is for a Faded plan that prints too pale because its own lines are not black (gray line work, a scan, a pre-screened PDF): the plan's levels stretch so its line tone lands on black before the fade, and it prints at the same gray a black line drawing does. auto measures each plan's line tone (a plan placed with sheet plan is measured then; run auto once on a job placed before this); a percent (0 to 90) sets it by hand, 0 for the plain fade. --opacity (10 to 100, percent) washes it toward the paper, so Color at 50 prints the colors light, as AutoCAD's plot screening does. --weight (0 to 2, points on the printed sheet; PDF plans only) adds that much to every line of the plan, for an architect's plan plotted in hairlines that is at the right gray and still too faint to read; 0.5 is a good first try, 0 is the plan as drawn. With no flag, gives each Sheet's display. One undo step for every Sheet named; all means every plan Sheet with a floor plan.",
    run: async (ctx, args) => {
      const toneWord = flag(args, "tone")?.trim().toLowerCase();
      if (toneWord !== undefined && toneWord !== "auto" && !isUnderlayTone(toneWord)) throw new ArgsError(`--tone takes auto, faded, photo or color, not "${toneWord}".`);
      const percent = num(args, "opacity");
      if (percent !== undefined && (percent < 10 || percent > 100)) throw new ArgsError("--opacity takes a percent from 10 to 100.");
      const contrastWord = flag(args, "contrast")?.trim().toLowerCase();
      const contrast = contrastWord === undefined || contrastWord === "auto" ? undefined : Number(contrastWord);
      if (contrast !== undefined && !(contrast >= 0 && contrast <= MAX_UNDERLAY_LEVELS * 100)) throw new ArgsError(`--contrast takes auto or a percent from 0 to ${MAX_UNDERLAY_LEVELS * 100}, not "${contrastWord}".`);
      const weight = num(args, "weight");
      if (weight !== undefined && !(weight >= 0 && weight <= MAX_UNDERLAY_WEIGHT_PT)) throw new ArgsError(`--weight takes points from 0 to ${MAX_UNDERLAY_WEIGHT_PT}, like 0.5.`);
      const ref = arg(args, 1, "the Sheet, like B01, a list like B01,B02, or all");
      const sheetsOf = (doc: PlotDocument): Sheet[] => {
        const list = ref.trim().toLowerCase() === "all" ? allSheets(doc).filter((s) => s.viewport.underlay) : ref.split(",").map((one) => findSheetRef(doc, one.trim()));
        const bare = list.find((s) => !s.viewport.underlay);
        if (bare) throw new ArgsError(`${drawingNumber(bare.id)} has no floor plan. Put one on with sheet plan first.`);
        if (!list.length) throw new ArgsError("No Sheet in this job has a floor plan yet.");
        return list;
      };
      const rows = (doc: PlotDocument) =>
        sheetsOf(doc).map((s) => {
          const display = underlayDisplayOf(s.viewport.underlay!);
          return { sheet: drawingNumber(s.id), tone: display.tone, opacity: Math.round(display.opacity * 100), contrast: Math.round((display.levels ?? 0) * 100), ...(display.weight ? { weight: display.weight } : {}) };
        });
      if (toneWord === undefined && percent === undefined && contrastWord === undefined && weight === undefined) return read(ctx, args, rows);
      // auto: each plan's own line tone, measured here once and stored (plan-tone.ts).
      const measured = new Map<string, { tone?: UnderlayTone; levels?: number }>();
      const unread: string[] = [];
      if (contrastWord === "auto" || toneWord === "auto") {
        for (const sheet of sheetsOf(openJob(ctx.root, arg(args, 0, "the job")).document)) {
          const found = await underlayMeasure(sheet.viewport.underlay!);
          if (found === null) unread.push(drawingNumber(sheet.id));
          else if (toneWord === "auto") {
            // A photo takes Photo; a line drawing fades at its own line tone; a colored plan keeps the tone it has.
            const now = underlayDisplayOf(sheet.viewport.underlay!);
            const tone = found.look === "photo" ? "photo" : found.look === "line" ? "faded" : now.tone;
            measured.set(sheet.id, { tone, ...(contrast === undefined && (contrastWord === "auto" || (found.look === "line" && (now.tone !== "faded" || !now.levels))) ? { levels: found.levels } : {}) });
          } else measured.set(sheet.id, { levels: found.levels });
        }
      }
      const display = { ...(toneWord && toneWord !== "auto" ? { tone: toneWord as UnderlayTone } : {}), ...(percent !== undefined ? { opacity: percent / 100 } : {}), ...(contrast !== undefined ? { levels: contrast / 100 } : {}), ...(weight !== undefined ? { weight } : {}) };
      const result = write(
        ctx,
        args,
        (doc) =>
          sheetsOf(doc)
            .map((s) => ({ type: "setUnderlayDisplay" as const, sheetId: s.id, display: { ...display, ...(measured.get(s.id) ?? {}) } }))
            .filter((action) => Object.keys(action.display).length > 0),
        "Plan display",
      );
      // Contrast is Faded's alone: say so, where he asked for it on a plan that will not show it.
      const deaf = contrastWord !== undefined && toneWord === undefined ? sheetsOf(openJob(ctx.root, arg(args, 0, "the job")).document).filter((s) => underlayDisplayOf(s.viewport.underlay!).tone !== "faded").map((s) => drawingNumber(s.id)) : [];
      const notes = [
        ...(unread.length ? [`Plot could not draw ${unread.join(", ")} here to measure it, so it stays as it was. Give --tone and --contrast by hand.`] : []),
        ...(deaf.length ? [`${deaf.join(", ")} ${deaf.length === 1 ? "is" : "are"} not Faded, and only a Faded plan shows Contrast, so ${deaf.length === 1 ? "it prints" : "they print"} as before. Add --tone auto to let Plot pick the tone from the plan (Photo for an aerial, Faded for a line drawing).`] : []),
      ];
      const note = notes.length ? { note: notes.join(" ") } : {};
      if (flag(args, "dry-run") !== undefined) return { ...result, ...note };
      return { ...result, display: read(ctx, args, rows), ...note };

    },
  },
];

/**
 * One value of a flag for the camera at `index` of `count`: one number for all, or one per camera in the order named
 * (`device view <job> C-1-01,C-1-02 --outward 45,135`). The tester aimed 27 cameras one command each (blind test 11
 * job 04 commands.log), where `device aim` takes a list (KAL-612 fixes 173 item 5).
 */
function perCamera(args: Args, name: string, index: number, count: number): number | undefined {
  const value = flag(args, name);
  if (value === undefined) return undefined;
  const list = value.split(",").map((part) => part.trim());
  if (list.length !== 1 && list.length !== count) throw new ArgsError(`--${name} takes one value for all ${count} cameras, or one each (${count}), in the order named.`);
  const n = Number((list.length === 1 ? list[0] : list[index])!.replace(/°\s*$/, ""));
  if (!Number.isFinite(n)) throw new ArgsError(`--${name} takes a number, not "${value}"`);
  return n;
}

/** The view one camera of the list takes from the flags. */
function viewPatch(document: PlotDocument, ref: string, args: Args, index: number, count: number): DeviceViewPatch {
  const patch: { -readonly [K in keyof DeviceViewPatch]: DeviceViewPatch[K] } = {};
  const heading = perCamera(args, "heading", index, count);
  if (heading !== undefined) patch.headingDeg = heading;
  const angle = perCamera(args, "angle", index, count);
  if (angle !== undefined) patch.zoomDeg = angle;
  const purpose = flag(args, "purpose");
  if (purpose !== undefined) {
    if (!isViewPurpose(purpose.toLowerCase())) throw new ArgsError(`--purpose is one of ${DORI_PURPOSES.map((item) => item.id).join(", ")}.`);
    patch.purpose = purpose.toLowerCase() as DeviceViewPatch["purpose"];
  }
  const heads = flag(args, "heads");
  const optics = aimOptics(document, findDeviceRef(document, ref));
  const lenses = optics.kind === "lens" && optics.lens.layout === "heads" ? (optics.lens.sensors ?? 1) : 1;
  if (heads !== undefined) {
    if (/^\s*even\s*$/i.test(heads)) patch.headsDeg = null;
    else {
      if (count > 1) throw new ArgsError("--heads takes even for several cameras. Give each one's heads in its own command.");
      if (lenses < 2) throw new ArgsError(`${ref} has one lens: turn it with --heading.`);
      const list = heads.split(",").map((part) => Number(part.replace(/°\s*$/, "").trim()));
      if (list.length !== lenses || !list.every(Number.isFinite)) throw new ArgsError(`--heads takes ${lenses} headings in degrees, one per head, like ${Array.from({ length: lenses }, (_, k) => (360 * k) / lenses).join(",")}.`);
      patch.headsDeg = list;
    }
  }
  const outward = perCamera(args, "outward", index, count);
  if (outward !== undefined) {
    if (heads !== undefined) throw new ArgsError("Give --heads or --outward, not both.");
    patch.headingDeg = ((Math.round(outward) % 360) + 360) % 360;
    // A corner camera sees the half circle away from the walls: its heads from 90 degrees one side to 90 the other (Montgomery DPW gap 5).
    if (lenses >= 2) patch.headsDeg = outwardHeads(outward, lenses);
  }
  const reach = flag(args, "reach");
  if (reach !== undefined) {
    const one = reach.split(",").map((part) => part.trim());
    if (one.length !== 1 && one.length !== count) throw new ArgsError(`--reach takes one value for all ${count} cameras, or one each (${count}), in the order named.`);
    const word = (one.length === 1 ? one[0] : one[index])!;
    const feet = Number(word.replace(/(ft|')\s*$/i, "").trim());
    if (/^\s*none\s*$/i.test(word)) patch.reachFt = null;
    else if (!Number.isFinite(feet) || feet <= 0) throw new ArgsError("--reach takes feet, like 30, or none for the lens's reach.");
    else patch.reachFt = feet;
  }
  return patch;
}

/** A multisensor's heads spread evenly over the half circle facing `outward`, first to the left: 0 with four heads is 270, 330, 30, 90. */
export function outwardHeads(outward: number, count: number): number[] {
  return Array.from({ length: count }, (_, k) => Math.round(((((outward - 90 + (180 * k) / (count - 1)) % 360) + 360) % 360) * 10) / 10);
}
