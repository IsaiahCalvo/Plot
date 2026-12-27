import { othersRowWords } from "../document/lock-others.ts";
import { keyWords } from "../document/typical-gen-input.ts";
import { shownPlacement } from "../document/underlay-clip.ts";
import type { Underlay } from "../document/underlay.ts";
import { floorLabel, sheetFloorLabel } from "../document/floor-label.ts";
import { cableSpecText, typicalSlotText } from "../document/device-links.ts";
import { isWork, STATUS_WORDS, statusOf } from "../document/device-status.ts";
import type { PlotDocument } from "../document/model.ts";
import { NO_HOME_CLOSET, type Device } from "../document/device.ts";
import { deviceHome, type HomeHost, type HomeReason } from "../document/closet-homes.ts";
import { allSheets, drawingNumber, isAuthoredSheetKind, type Sheet } from "../document/sheet.ts";
import { drawingScaleForSheet, pageScaleOf } from "../document/scale.ts";
import { frameOf } from "../document/frame-hold.ts";
import { typicalHeading, typicalCode, type Typical } from "../document/typicals.ts";
import { typicalWiring } from "../document/typical-gen-input.ts";
import { typicalAsPrinted } from "../document/detail-sheets.ts";
import { pendingTypicalCode } from "../document/block-defaults.ts";
import type { TypicalSpec } from "../document/typical-gen/types.ts";

/**
 * Plain JSON views of a job for an agent to read: what is there, named the
 * way the drawing names it. Small on purpose: an agent asks for the part it
 * needs (`plot device list`, `plot typical show A1`) instead of the whole PLT.
 */

const round = (n: number): number => Math.round(n * 1000) / 1000;

export function jobSummary(document: PlotDocument) {
  return {
    project: document.project.name,
    sheets: allSheets(document).length,
    devices: document.devices.length,
    placed: document.devices.filter((device) => device.placement.kind === "placed").length,
    typicals: document.typicals.map(typicalCode),
    cableTypes: document.cableTypes.map((type) => type.code),
    blocks: document.stencil.blocks.map((block) => block.name),
    updatedAt: document.project.updatedAt,
  };
}

export function sheetList(document: PlotDocument) {
  return allSheets(document).map((sheet) => {
    const frame = frameOf(sheet);
    return {
      sheet: drawingNumber(sheet.id),
      id: sheet.id,
      title: sheet.titleBlock.drawingTitle || sheet.name,
      kind: sheet.kind,
      // False: a draft, kept out of the Drawing List, Sheet N of M and Issue (plot sheet set --in-set).
      inSet: isAuthoredSheetKind(sheet.kind) && sheet.inSet !== false,
      buildingFloor: sheet.buildingFloor,
      // As the desk prints it: "2", "P1", "M1" (a mezzanine), "R" (the roof).
      floor: sheetFloorLabel(sheet),
      devices: document.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id).length,
      shapes: sheet.shapes.length,
      underlay: sheet.viewport.underlay ? true : false,
      ...(sheet.viewport.underlay ? { plan: planView(sheet, document.printPaper === "ansiB" ? "half" : "arch-d") } : {}),
      // Device and Shape points are Viewport inches; this is the clear area inside the frame.
      viewport: { x: round(frame.x), y: round(frame.y), w: round(frame.w), h: round(frame.h) },
    };
  });
}

/**
 * Where a Sheet's floor plan sits, in Viewport inches, and its Drawing Scale.
 * A spot on the plan's page (PDF points or image pixels from its top left) is
 * at x + px * pointIn, y + py * pointIn on the Sheet.
 */
function shownBox(underlay: Underlay) {
  const s = shownPlacement(underlay);
  return { x: round(s.xIn), y: round(s.yIn), w: round(s.widthIn), h: round(s.heightIn) };
}

export function planView(sheet: Sheet, paper: "half" | "arch-d" = "half") {
  const underlay = sheet.viewport.underlay;
  if (!underlay) return null;
  const { placement, source } = underlay;
  const scale = pageScaleOf(underlay);
  return {
    file: source.fileName,
    page: source.page,
    pages: source.pageCount,
    box: { x: round(placement.xIn), y: round(placement.yIn), w: round(placement.widthIn), h: round(placement.heightIn) },
    pointIn: Math.round((placement.widthIn / source.width) * 1e6) / 1e6,
    drawingScale: drawingScaleForSheet(sheet, paper),
    ...(scale ? { feetPerInch: round(1 / scale.paperInPerWorldIn / 12) } : {}),
    // Crop plan: the part of the page that shows (page points from its top left) and where it sits on the Sheet.
    ...(underlay.clip ? { crop: { ...underlay.clip }, shown: shownBox(underlay) } : {}),
  };
}

/**
 * Words when the plan's shown part runs past the Viewport's frame, or null: a snap to 1/4" on 11x17 made
 * Noor-Ul-Iman's plan 51 in wide, off the sheet, and nothing said so (S12 item 7, S3).
 */
export function planPastViewport(sheet: Sheet): string | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay) return null;
  const shown = shownPlacement(underlay);
  const frame = frameOf(sheet);
  const tol = 0.05;
  const past = shown.xIn < frame.x - tol || shown.yIn < frame.y - tol || shown.xIn + shown.widthIn > frame.x + frame.w + tol || shown.yIn + shown.heightIn > frame.y + frame.h + tol;
  if (!past) return null;
  const fits = shown.widthIn <= frame.w + tol && shown.heightIn <= frame.h + tol;
  const size = `${round(shown.widthIn)} x ${round(shown.heightIn)} in`;
  const view = `${round(frame.w)} x ${round(frame.h)} in`;
  return fits
    ? `The plan (${size}) runs past the Viewport (${view}). Move it inside with plot sheet plan --at, or Move plan.`
    : `The plan is ${size} at this scale and the Viewport is ${view}, so part of it prints off the sheet. Pick a smaller scale, or crop the plan (sheet plan --crop).`;
}

export function blockList(document: PlotDocument) {
  const categories = new Map(document.stencil.categories.map((category) => [category.id, category.name]));
  return document.stencil.blocks.map((block) => ({
    block: block.name,
    id: block.id,
    category: block.categoryId ? (categories.get(block.categoryId) ?? null) : null,
    defaultTypical: blockDefaultCode(document, block.defaultTypicalId),
  }));
}

/**
 * The code a Block's next Device takes: the job's Typical, or the library one
 * its default names until the first Device copies it in (LDB says X1 on a new job).
 */
function blockDefaultCode(document: PlotDocument, id: string | null | undefined): string | null {
  if (!id) return null;
  const own = document.typicals.find((t) => t.id === id);
  return own ? typicalCode(own) : pendingTypicalCode(id, document.typicals);
}

function spotXy(device: Device): [number, number] | null {
  const spot = device.placement;
  return spot.kind === "placed" ? [round(spot.xIn), round(spot.yIn)] : null;
}

export function deviceList(document: PlotDocument, sheetId?: string, blockIds?: readonly string[]) {
  const blocks = new Map(document.stencil.blocks.map((block) => [block.id, block.name]));
  return document.devices
    .filter((device) => !sheetId || (device.placement.kind === "placed" && device.placement.sheetId === sheetId))
    .filter((device) => !blockIds || blockIds.includes(device.blockId))
    .map((device) => ({
      device: device.name,
      id: device.id,
      block: blocks.get(device.blockId) ?? device.blockId,
      floor: device.buildingFloor,
      sheet: device.placement.kind === "placed" ? drawingNumber(device.placement.sheetId) : null,
      // The Device's real spot. A symbol moved off it (device symbol) is named beside it, so a list never gives the wrong spot.
      at: spotXy(device),
      ...(device.symbolAt && device.placement.kind === "placed" ? { symbolAt: [round(device.placement.xIn + device.symbolAt.dxIn), round(device.placement.yIn + device.symbolAt.dyIn)] } : {}),
      description: device.description,
      ...(device.status ? { status: device.status } : {}),
      ...(device.movedFrom ? { movedFrom: [round(device.movedFrom.xIn), round(device.movedFrom.yIn)] } : {}),
      ...(device.relocatedFrom ? { relocatedFrom: device.relocatedFrom } : {}),
      typical: typicalSlotText(device.typical, document.typicals) || null,
      // A Device that is not work (existing, removed, future) runs no new cable, as the Cable Schedule and BOM say: Fox Lane's
      // existing head end listed "A1,(30)U1" from its kept cable spec (blind test set 9 job 01, rounds 2 to 5).
      ...listedCable(document, device),
      fields: device.fields ?? {},
      patch: Object.fromEntries(Object.entries(device.patch).filter(([, value]) => value)),
      // The closet its cable runs home to, and why: its own (override), its floor's rule, or the nearest.
      ...homeOf(document, device),
      // Priced in an add alternate, apart from the base bid (device-alternate.ts).
      ...(device.alternate ? { alternate: device.alternate } : {}),
    }));
}

function listedCable(document: PlotDocument, device: Device): { cable: string | null; cableNote?: string } {
  const text = cableSpecText(device.cable, document.cableTypes) || null;
  if (!text || isWork(device)) return { cable: text };
  return { cable: null, cableNote: `${STATUS_WORDS[statusOf(device)]}: it runs no new cable, so the Cable Schedule and BOM list none.` };
}

function homeOf(document: PlotDocument, device: Device): { closet?: string; closetWhy?: HomeReason } {
  if (!(document.closets ?? []).length) return {};
  if (device.homeClosetId === NO_HOME_CLOSET) return { closet: "none", closetWhy: "override" };
  const home = deviceHome(document as unknown as HomeHost, device);
  return home ? { closet: home.closet.building ? `${home.closet.name}, ${home.closet.building}` : home.closet.name, closetWhy: home.reason } : {};
}

/** A wiring spec read back as the terminal editor shows it: parts with terminals, cables with landings. */
export function wiringView(spec: TypicalSpec) {
  return {
    context: spec.context.kind,
    parts: spec.parts.map((part) => ({
      id: part.id,
      kind: part.kind,
      label: part.label,
      product: part.productId,
      byOthers: part.byOthers ?? false,
      ...(part.drawMa ? { drawMa: part.drawMa } : {}),
      ...(part.poe ? { poe: part.poe } : {}),
      ...(part.ratings ? { ratings: part.ratings } : {}),
      terminals: part.terminals.map((t) => `${t.name}${t.role ? ` [${t.role}${t.contact ? ` ${t.contact}` : ""}]` : " [no role]"}${t.lead ? ` (${t.lead} lead)` : ""}`),
    })),
    cables: spec.cables.map((cable) => ({
      id: cable.id,
      code: cable.code || "no code",
      home: cable.home ?? null,
      conductors: cable.conductors.map((c) => `${c.color} -> ${c.to.length ? c.to.map((r) => `${r.part}.${r.terminal}`).join(" + ") : c.spare ? "spare" : "nowhere"}`),
      ...(cable.plugTo ? { plugTo: cable.plugJack ? `${cable.plugTo}:${cable.plugJack}` : cable.plugTo } : {}),
    })),
    jumpers: (spec.jumpers ?? []).map((j) => `${j.a.part}.${j.a.terminal} = ${j.b.part}.${j.b.terminal}`),
  };
}

export function typicalView(document: PlotDocument, typical: Typical) {
  const wiring = typicalWiring(typical);
  const users = document.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id).map((device) => device.name);
  // What the page prints beside what the Typical holds: its notes with this job's own names (its one closet for "the
  // IDF", its Typical numbers; hub, Rahway, 2026-11-12), a paging speaker's bought model and a tie-in's words (NWR7,
  // blind test 05 round 4 gap 3: an agent that read the job got the zone words V01 does not print).
  const shown = typicalAsPrinted(document, typical);
  const partLines = (of: Typical) => of.parts.map(othersRowWords).map((part) => `${part.key}. ${keyWords({ ...part, qty: 1 }) || [part.maker, part.partNumber].filter(Boolean).join(", ")}${part.byOthers ? " (by others)" : ""}${part.qty === 0 ? " (not used)" : part.qty && part.qty > 1 ? ` (Qty ${part.qty})` : ""}`);
  const parts = partLines(typical);
  const printedParts = partLines(shown);
  const printed = shown.notes;
  const reworded = printed.length !== typical.notes.length || printed.some((line, at) => line !== typical.notes[at]);
  const shownWiring = typicalWiring(shown);
  const wiringNow = wiring ? wiringView(wiring) : null;
  const wiringShown = shownWiring && shownWiring !== wiring ? wiringView(shownWiring) : null;
  const differs = {
    heading: typicalHeading(shown) !== typicalHeading(typical),
    parts: printedParts.join("\n") !== parts.join("\n"),
    notes: reworded,
    cableLabelRule: shown.cableLabelRule !== typical.cableLabelRule,
    wiring: !!wiringShown && JSON.stringify(wiringShown) !== JSON.stringify(wiringNow),
  };
  const note = asPrintedNote(Object.entries(differs).filter(([, on]) => on).map(([field]) => field));
  return {
    typical: typicalCode(typical),
    id: typical.id,
    heading: typicalHeading(typical),
    ...(differs.heading ? { headingAsPrinted: typicalHeading(shown) } : {}),
    kind: typical.kind,
    drawing: typical.drawing.kind,
    ...(note ? { asPrinted: note } : {}),
    parts,
    ...(differs.parts ? { partsAsPrinted: printedParts } : {}),
    operation: typical.operation,
    notes: typical.notes,
    ...(differs.notes ? { notesAsPrinted: printed } : {}),
    defaultCable: cableSpecText(typical.defaultCable, document.cableTypes) || null,
    cableLabelRule: typical.cableLabelRule,
    ...(differs.cableLabelRule ? { cableLabelRuleAsPrinted: shown.cableLabelRule } : {}),
    devices: users,
    wiring: wiringNow,
    ...(differs.wiring ? { wiringAsPrinted: wiringShown } : {}),
    // The summary above is for reading; the wiring to change and send back is another shape (Mt Vernon gap 9).
    ...(wiring ? { wiringToEdit: `plot spec from <job> ${typicalCode(typical)} --out wiring.json` } : {}),
  };
}

/**
 * Which list is which, when the page prints other words than the Typical holds (NWR7, blind test 05 round 5 gap 2:
 * `parts` and `wiring` still named the library's WBR speaker and the zone notes beside the right AsPrinted lists, so
 * an agent that read the plain lists first got the wrong part). Null when the page prints what the Typical holds.
 */
export function asPrintedNote(fields: readonly string[]): string | null {
  if (fields.length === 0) return null;
  const list = (names: readonly string[]) => (names.length === 1 ? names[0]! : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
  return `The page prints other words than this Typical holds. Read ${list(fields.map((one) => `${one}AsPrinted`))} for what the set shows. ${list(fields)} ${fields.length === 1 ? "is" : "are"} what the Typical itself holds: the words your edits change.`;
}

export function typicalList(document: PlotDocument) {
  return document.typicals.map((typical) => {
    // The heading the set prints, when the job's panel changes it: E1 holds "Mercury MR16IN" and prints a Lenel job's
    // LNL-1100-S3, and the list gave only the first (blind test set 8 job 04 bug 4), as `typical show` gives both.
    const printed = typicalHeading(typicalAsPrinted(document, typical));
    const heading = typicalHeading(typical);
    return {
      typical: typicalCode(typical),
      id: typical.id,
      heading,
      ...(printed !== heading ? { headingAsPrinted: printed } : {}),
      drawing: typical.drawing.kind,
      wired: typicalWiring(typical) ? true : false,
    };
  });
}

export function cableTypeList(document: PlotDocument) {
  return document.cableTypes.map((type) => ({ ...type }));
}
