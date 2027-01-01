import { NO_HOME_CLOSET, deviceField, dropSizeInches, type Block, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { noPanelDoor } from "../gear-model/closet-access.ts";
import { homeClosetOf, ownClosetOf } from "../links/closets.ts";
import { closetSpotsOf, closetTagPoint, closetsOf, type Closet } from "../links/types.ts";
import { deviceBox, shownBox, type Box } from "../shapes.ts";
import { viewportBoxInches, type Sheet } from "../sheet.ts";
import { closetPlanOf } from "../closets.ts";
import { MERCURY_CONTROLLER, MERCURY_ENCLOSURE_BOARDS } from "./catalog.ts";
import type { PanelBuild } from "./build.ts";
import { familyOfModel, isPanelDevice, type JobDoor, type PanelHost } from "./doors.ts";
import { panelJob } from "./index.ts";
import { subpanelEdits, type PanelFieldEdit } from "./subpanel-lead.ts";
import { isWirelessDoor } from "./wireless.ts";

/**
 * One press places the panels Plot guessed (KAL-1008). Plot works out which closet each door runs to and what panel it
 * takes there, and then left him to drop an ACP by hand in each closet for a tag. Here it drops them: one ACP in each
 * closet whose doors have no port, beside the closet's own tag, its Model blank so Plot keeps picking the controller
 * from the doors. A closet whose panel is full gets the next one (Isaiah, 2026-12-26: "if the closet fills up, I guess
 * we just add another panel").
 */

/** A closet whose doors have no port: none of its panels takes them, or the one that does is full. */
export type PanelNeed = {
  readonly closet: Closet;
  readonly doors: readonly JobDoor[];
  /** The full panel these doors land on now. Absent: the closet has no panel for them. */
  readonly full?: { readonly tag: string; readonly model: string };
};

/** Reader boards past what one Mercury or i-PRO enclosure holds; the doors on them need another enclosure. */
export function overFullBoards(build: PanelBuild): PanelBuild["boards"] {
  if (build.family !== "mercury" && build.family !== "ipro") return [];
  return build.boards.filter((board) => !board.product.module && !(board.product.doors === 0 && MERCURY_CONTROLLER.test(board.product.model))).slice(MERCURY_ENCLOSURE_BOARDS);
}

export function panelNeeds(host: PanelHost): PanelNeed[] {
  const closets = closetsOf(host as never);
  if (closets.length === 0) return [];
  const job = panelJob(host);
  const landed = new Set<string>();
  const out = new Map<string, { closet: Closet; doors: JobDoor[]; full?: { tag: string; model: string } }>();
  const add = (door: JobDoor, closet: Closet | undefined, full?: { tag: string; model: string }) => {
    if (!closet || !isWork(door.lead) || door.lead.homeClosetId === NO_HOME_CLOSET) return;
    const need = out.get(closet.id) ?? { closet, doors: [] };
    need.doors.push(door);
    if (full && !need.full) need.full = full;
    out.set(closet.id, need);
  };
  const homeOf = (door: JobDoor): Closet | undefined => {
    const own = ownClosetOf(host as never, door.lead);
    return own ? closets.find((closet) => closet.id === own) : homeClosetOf(host as never, door.lead)?.closet;
  };
  for (const kept of job.existing) for (const door of kept.doors) landed.add(door.id);
  for (const build of job.builds) {
    if (build.family === "lens") continue;
    for (const door of build.ownController) landed.add(door.id);
    for (const one of build.wireless) landed.add(one.door.id);
    const over = new Set(overFullBoards(build));
    for (const landing of build.landings) {
      landed.add(landing.door.id);
      if (landing.board && !over.has(landing.board)) continue;
      add(landing.door, homeOf(landing.door) ?? homeClosetOf(host as never, build.panel.device)?.closet, { tag: build.panel.tag, model: build.panel.model.trim() });
    }
  }
  const gateways = new Set(job.gateways.map((gateway) => gateway.id));
  for (const door of [...job.doors, ...job.gateways.filter((gateway) => !job.doors.includes(gateway))]) {
    // A door he named to a tag no ACP has is his to fix ("No panel" says so); a wireless lock lands by radio.
    if (landed.has(door.id) || door.panelText || noPanelDoor(door) || (!gateways.has(door.id) && isWirelessDoor(door))) continue;
    add(door, homeOf(door));
  }
  // The head-end closet first, so its panel holds the controller and the others hang off it (subpanel-lead.ts).
  const main = closetPlanOf(host as never).mainId;
  return [...out.values()].sort((a, b) => Number(b.closet.id === main) - Number(a.closet.id === main) || a.closet.buildingFloor - b.closet.buildingFloor || a.closet.name.localeCompare(b.closet.name, undefined, { numeric: true }));
}

/** The steps this needs from the document's own reducer: a drop, a closet, a field. */
export type PanelPlaceAction =
  | { readonly type: "dropDevice"; readonly sheetId: string; readonly blockId: string; readonly xIn: number; readonly yIn: number }
  | { readonly type: "createUnplacedDevice"; readonly blockId: string; readonly buildingFloor: number }
  | { readonly type: "setHomeCloset"; readonly deviceIds: readonly string[]; readonly closetId: string }
  | { readonly type: "editScheduleField"; readonly deviceId: string; readonly field: "model" | "panel"; readonly value: string };

/** Most rounds of "place one, look again": a closet past this many panels is a wrong plan, not a big one. */
const ROUNDS = 12;

/** Every panel the job's doors still need, placed. The same document back when none is needed or no ACP Block exists. */
export function placePanelsOn<D extends PanelHost>(document: D, apply: (current: D, action: PanelPlaceAction) => D, closetId?: string): D {
  const block = panelBlock(document);
  if (!block) return document;
  let doc = document;
  const stuck = new Set<string>();
  for (let round = 0; round < ROUNDS; round += 1) {
    const needs = panelNeeds(doc).filter((need) => !stuck.has(need.closet.id) && (!closetId || need.closet.id === closetId));
    if (needs.length === 0) break;
    const before = doc;
    const typed = new Set(doc.devices.filter((device) => deviceField(device, "panel").trim()).map((device) => device.id));
    const placed = new Map<string, string>();
    for (const need of needs) {
      const had = new Set(doc.devices.map((device) => device.id));
      doc = placeOne(doc, block, need, apply);
      const made = doc.devices.find((device) => !had.has(device.id));
      if (!made) continue;
      placed.set(need.closet.id, made.id);
      const home = (lead: Device) => {
        const was = before.devices.find((device) => device.id === lead.id);
        return was ? homeClosetOf(before as never, was)?.closet.id : undefined;
      };
      for (const edit of subpanelEdits(doc, new Set([made.id]), typed, home) satisfies PanelFieldEdit[]) doc = apply(doc, edit);
    }
    // A panel that took none of the doors it was placed for goes back: the panel check says why they have no port.
    const left = new Map(panelNeeds(doc).map((need) => [need.closet.id, need.doors.length] as const));
    const idle = needs.filter((need) => (left.get(need.closet.id) ?? 0) >= need.doors.length);
    for (const need of idle) stuck.add(need.closet.id);
    if (idle.length > 0) {
      // Place this round again without them, so nothing they changed stays.
      doc = before;
      if (idle.length === needs.length) break;
    }
  }
  return doc;
}

/** The ACP Block the job already uses, else the stencil's first. */
export function panelBlock(host: PanelHost): Block | undefined {
  const used = host.devices.find((device) => isPanelDevice(host.stencil, device))?.blockId;
  return host.stencil.blocks.find((block) => block.figure === "acp" && block.id === used) ?? host.stencil.blocks.find((block) => block.figure === "acp");
}

/** One Device of this Block in a closet: beside the closet's tag on its plan, or in Unplaced when the closet is on none. */
export function dropInCloset<D extends PanelHost>(document: D, block: Block, closet: Closet, apply: (current: D, action: PanelPlaceAction) => D): { doc: D; made: Device | undefined } {
  const had = new Set(document.devices.map((device) => device.id));
  const spot = spotFor(document, block, closet);
  let doc = apply(document, spot ? { type: "dropDevice", blockId: block.id, ...spot } : { type: "createUnplacedDevice", blockId: block.id, buildingFloor: closet.buildingFloor });
  const made = doc.devices.find((device) => !had.has(device.id));
  if (!made) return { doc: document, made };
  // Two closets close together, or one on no plan: it hangs in the closet it was placed for.
  if (homeClosetOf(doc as never, made)?.closet.id !== closet.id) doc = apply(doc, { type: "setHomeCloset", deviceIds: [made.id], closetId: closet.id });
  return { doc, made };
}

function placeOne<D extends PanelHost>(document: D, block: Block, need: PanelNeed, apply: (current: D, action: PanelPlaceAction) => D): D {
  const { doc: dropped, made } = dropInCloset(document, block, need.closet, apply);
  if (!made) return document;
  let doc = dropped;
  // The next panel is the same maker's. Verkada's and iSTAR's blank Model picks its own controller for the doors left.
  const family = need.full ? familyOfModel(need.full.model) : null;
  if (need.full && family && family !== "verkada" && family !== "istar") doc = apply(doc, { type: "editScheduleField", deviceId: made.id, field: "model", value: need.full.model });
  return doc;
}

/** Room between the closet's tag or a neighbour and the new panel, in paper inches. */
const GAP_IN = 0.08;

/** Beside the closet's tag on its plan, clear of the Devices and marks there. Null when the closet is on no plan. */
function spotFor(host: PanelHost, block: Block, closet: Closet): { sheetId: string; xIn: number; yIn: number } | null {
  const sheets = host.sections.flatMap((section) => section.sheets);
  for (const one of closetSpotsOf(closet)) {
    const sheet = sheets.find((item) => item.id === one.sheetId);
    if (!sheet || sheet.kind !== "plan") continue;
    const at = closetTagPoint(sheet.shapes.find((shape) => shape.id === one.shapeId));
    if (!at) continue;
    return { sheetId: sheet.id, ...clearSpot(host, sheet, at, dropSizeInches(block, sheet, symbolSize(host))) };
  }
  return null;
}

const symbolSize = (host: PanelHost): number | undefined => (host as { readonly symbolSizeIn?: number }).symbolSizeIn;

function clearSpot(host: PanelHost, sheet: Sheet, at: { xIn: number; yIn: number }, size: { widthIn: number; heightIn: number }): { xIn: number; yIn: number } {
  const taken: Box[] = [
    ...host.devices.flatMap((device) => (device.placement.kind === "placed" && device.placement.sheetId === sheet.id ? [deviceBox(device.placement)] : [])),
    ...sheet.shapes.filter((shape) => shape.geom.kind === "text" || shape.geom.kind === "callout").map((shape) => shownBox(shape)),
  ];
  const frame = viewportBoxInches(sheet);
  const step = Math.max(size.widthIn, size.heightIn) + GAP_IN;
  const hits = (x: number, y: number): boolean => {
    const box = { xIn: x - size.widthIn / 2, yIn: y - size.heightIn / 2, widthIn: size.widthIn, heightIn: size.heightIn };
    if (box.xIn < 0 || box.yIn < 0 || box.xIn + box.widthIn > frame.w || box.yIn + box.heightIn > frame.h) return true;
    return taken.some((other) => box.xIn < other.xIn + other.widthIn + GAP_IN && other.xIn < box.xIn + box.widthIn + GAP_IN && box.yIn < other.yIn + other.heightIn + GAP_IN && other.yIn < box.yIn + box.heightIn + GAP_IN);
  };
  for (let ring = 1; ring <= 8; ring += 1) {
    const turns = ring * 8;
    for (let turn = 0; turn < turns; turn += 1) {
      const angle = (turn / turns) * 2 * Math.PI;
      const x = at.xIn + Math.cos(angle) * ring * step;
      const y = at.yIn + Math.sin(angle) * ring * step;
      if (!hits(x, y)) return { xIn: x, yIn: y };
    }
  }
  return { xIn: Math.min(Math.max(at.xIn, size.widthIn / 2), frame.w - size.widthIn / 2), yIn: Math.min(Math.max(at.yIn, size.heightIn / 2), frame.h - size.heightIn / 2) };
}
