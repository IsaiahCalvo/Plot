import { rs485Count, rs485Words } from "./riser-rs485.ts";
import { floorAbove, floorBelow } from "../floor-label.ts";
import { findCableType } from "../cable-types.ts";
import { closetLabel, closetLabelIn, sameBuilding, type Backbone } from "../closets.ts";
import type { BuildingPage, DrawInput, Placed, PlacedBox, PlacedRow } from "./riser-draw.ts";
import type { RiserClosetInfo } from "./riser-model.ts";
import { bottomEdgeU, pageOfCloset, pageOfFloor, TOP_EDGE_U } from "./riser-draw-links.ts";
import { widthU } from "./riser-bands.ts";
import { BACKBONE_LANE_GAP, U } from "./riser-geom.ts";
import { line, roundedPath, text, type RiserItem, type RiserTrace } from "./riser-items.ts";
import { buildingName } from "./riser-pages.ts";
import { addCables, cableCountText, floorNameIn } from "./riser-words.ts";
import { isWirelessBackbone, wirelessWords } from "./riser-wireless.ts";

/**
 * Backbone cables between closets (IDF to MDF: CAT6 by default, fiber when EDC installs it), drawn as Schneider
 * draws a riser trunk: one shared lane per column, just right of the boxes,
 * where no other box sits. Each closet steps into the lane once, and its tick
 * counts every backbone cable it sends: "(1) N1" at an IDF, "(6) N1" at the
 * MDF. Between columns the lanes meet at the foot of the lower band, under
 * every box. A lane that goes on to another Sheet says where, once per edge.
 */

/** "(1) L on to MDF": door cables that pass through a closet to their panel's closet (UI audit 16). */
export function onwardText(onward: RiserClosetInfo["onward"], input: Pick<DrawInput, "cableTypes"> & { readonly model?: Pick<DrawInput["model"], "closets"> }): string {
  const all = (input.model?.closets ?? []).map((info) => info.closet);
  return (onward ?? []).map((item) => `${cableCountText(item.cables, input.cableTypes)} on to ${closetLabelIn(item.closet, all)}`).join("; ");
}

export function backboneText(backbone: Backbone, input: Pick<DrawInput, "cableTypes">): string {
  if (backbone.wireless) return `Wireless Link: ${wirelessWords(backbone)}`;
  if (backbone.rs485) return `${backbone.cables.length > 0 ? cableCountText(backbone.cables, input.cableTypes) : rs485Count(backbone)}, ${rs485Words(backbone)}`;
  if (backbone.existing) return backbone.cables.length > 0 ? `${cableCountText(backbone.cables, input.cableTypes)}, ${EXISTING_WORDS}` : EXISTING_WORDS;
  return backbone.cables.length > 0 ? cableCountText(backbone.cables, input.cableTypes) : "Cable not set";
}

/** An owner's cable already in place: EDC pulls none of it (S21-6). */
export const EXISTING_WORDS = "Existing (By Others)";

/** `top`, `bottom`: one note per place the lane goes (a floor, another building), each its own lines. */
type Lane = { x: number; ys: number[]; top: string[][]; bottom: string[][]; ids: Set<string> };
export type EdgeNote = { readonly x: number; readonly top: boolean; readonly lines: readonly string[] };

const LANE_GAP = BACKBONE_LANE_GAP;
/** A second backbone between the same two closets (a redundant path) steps its stub up and its lane out by this much (bughunt 22). */
const TWIN_STEP = 8;
const TWIN_LANE = 5;

/**
 * The y (u) a same-floor run between two columns crosses at: halfway between the lower closet's
 * second line of words and the floor's name over the floor line. Null when no room is left there.
 */
/** The most a run between two closets on one floor drops under their words (u). */
const FOOT_DROP_MAX = 12;

function footed(pa: PlacedBox, pb: PlacedBox, band: { readonly top?: number; readonly bottom: number } | undefined, extra = 0, rows: readonly PlacedRow[] = []): number | null {
  if (!band) return null;
  // Group words in the columns the run passes under hang lower than the closets' own words when they are long.
  const [c0, c1] = [Math.min(pa.col, pb.col), Math.max(pa.col, pb.col)];
  const hung = rows.filter((row) => row.col >= c0 && row.col <= c1 && row.wordsBottom !== undefined && row.y > (band.top ?? -Infinity) && row.y < band.bottom).map((row) => row.wordsBottom! + 2);
  const words = Math.max(Math.max(pa.y + pa.h, pb.y + pb.h) + U.closetLabel + U.linePitch * (1 + extra) + 2, ...hung);
  const floorWords = band.bottom - U.floorText - 5;
  // Halfway down the room that is left, but never far under the words: on a floor that fills a Sheet the run
  // dropped a quarter of the Sheet below its closets.
  // A closet he dragged may stand anywhere, under its floor line too: its run still crosses just under its words.
  if (pa.moved || pb.moved) return floorWords - words >= 3 ? Math.min((words + floorWords) / 2, words + FOOT_DROP_MAX) : words + 3;
  return floorWords - words >= 3 ? Math.min((words + floorWords) / 2, words + FOOT_DROP_MAX) : null;
}

/** A field trunk's lane (riser-draw-links.ts): a backbone count stops short of it. */
export type TrunkWall = { readonly col: number; readonly side: "left" | "right"; readonly x: number; readonly lo: number; readonly hi: number };

/**
 * A backbone tick's count over its stub, broken at its commas into lines that fit before the
 * closet's right field trunk and stacked up from the stub, as the right feed's count is (bughunt 17:
 * IDF 1's "(1) A1, (2) L1 ... (1) E2" ran across the trunk into "A1,L2,L3,L4,E1,E2 (Typ.)").
 */
export function backboneCountLines(count: string, room: number): string[] {
  if (!Number.isFinite(room) || widthU(count) <= room) return [count];
  const lines: string[] = [];
  for (const part of count.split(", ")) {
    const last = lines.at(-1);
    if (last !== undefined && widthU(`${last}, ${part},`) <= room) lines[lines.length - 1] = `${last}, ${part}`;
    else lines.push(part);
  }
  return lines.map((one, k) => (k < lines.length - 1 ? `${one},` : one));
}

/**
 * A closet's "Backbone: ..." words, broken at their semicolons, then their commas, into lines that end
 * before the backbone's lane, so they never cross its line (bughunt 17, Left 7; UI audit 19).
 */
export function backboneWordLines(words: string, room: number): string[] {
  if (!Number.isFinite(room) || widthU(words) <= room) return [words];
  // Each piece keeps the comma or semicolon after it, so a broken line ends on its mark.
  const clauses = words.split("; ");
  const pieces = clauses.flatMap((clause, k) => {
    const parts = clause.split(", ");
    return parts.map((part, j) => `${part}${j < parts.length - 1 ? ", " : k < clauses.length - 1 ? "; " : ""}`);
  // A piece wider than the room on its own ("(1) L4 on to Main Distribution Frame (120)") breaks at its spaces.
  }).flatMap((piece) => (widthU(piece.trimEnd()) > room ? piece.split(/(?<= )/) : [piece]));
  const lines: string[] = [];
  let line = "";
  for (const piece of pieces) {
    if (line && widthU(`${line}${piece}`.trimEnd()) > room) {
      lines.push(line.trimEnd());
      line = "";
    }
    line += piece;
  }
  if (line) lines.push(line.trimEnd());
  return lines;
}

export function drawBackbones(input: DrawInput, page: BuildingPage, placed: Placed, walls: readonly TrunkWall[] = []): { items: RiserItem[]; notes: EdgeNote[] } {
  const { u, model } = input;
  const out: RiserItem[] = [];
  const high = Math.max(...placed.floors);
  const low = Math.min(...placed.floors);
  const byId = new Map(model.closets.map((info) => [info.closet.id, info.closet]));
  const lanes = new Map<number, Lane>();
  // A twin (the second backbone between the same two closets) gets its own lane, stub and count, so a redundant path shows.
  const laneOf = (col: number, twin = 0): Lane => {
    const geom = page.columns[col]!;
    const key = col + twin * 1000;
    // A column's lane goes with its dragged closet; with closets on other floors too, it clears the one farthest right.
    const moved = [...placed.boxes.values()].filter((box) => box.col === col).map((box) => box.dx ?? 0);
    const over = moved.length === 0 ? 0 : moved.every((dx) => dx === moved[0]) ? moved[0]! : Math.max(0, ...moved);
    const lane = lanes.get(key) ?? { x: geom.boxX + over + geom.boxW + LANE_GAP + twin * TWIN_LANE, ys: [], top: [], bottom: [], ids: new Set() };
    lanes.set(key, lane);
    return lane;
  };
  const stubs = new Map<string, { closetId: string; twin: number; backbones: Backbone[] }>();
  const pairs = new Map<string, number>();
  /** Backbones between two columns on two floors that draw their whole run (no break mark). */
  const linked = new Set<string>();
  /** Where such a run crosses: under the upper closet's words, over its floor line; null with no room there. */
  const crossFoot = (pa: PlacedBox, pb: PlacedBox, a: { readonly buildingFloor: number }, b: { readonly buildingFloor: number }): number | null => {
    const [up, upFloor, low] = a.buildingFloor > b.buildingFloor ? [pa, a.buildingFloor, pb] : [pb, b.buildingFloor, pa];
    return footed(up, { ...up, col: low.col }, placed.bands.get(upFloor), 0, placed.rows);
  };
  const joined: [PlacedBox, PlacedBox, Backbone, number, { readonly bottom: number } | undefined, readonly string[], number][] = [];
  // Lines past the first that each closet's backbone words take; the run along the band's foot drops under them.
  const extraLines = new Map<string, number>();
  const far = new Map<string, string[]>();
  const across = new Set<string>();
  const continuation = (floor: number): string[] => {
    const at = pageOfFloor(input.pages, page.building, floor);
    const name = floorNameIn(model.floorNames, page.building, floor);
    return at >= 0 ? [`To ${name}`, `(See ${input.numbers[at]}`, "for Continuation)"] : [`To ${name}`];
  };
  // A wireless link takes its own stub and lane beside a closet's wired backbone, so its words and dashes stay its own.
  const wiredAt = new Set(model.backbones.filter((one) => !isWirelessBackbone(one)).flatMap((one) => [one.fromClosetId, one.toClosetId]));
  for (const backbone of model.backbones) {
    const a = byId.get(backbone.fromClosetId);
    const b = byId.get(backbone.toClosetId);
    if (!a || !b) continue;
    const ends = [a, b].filter((closet) => sameBuilding(closet.building, page.building));
    if (ends.length === 0) continue;
    const boxes = [a, b].map((closet) => placed.boxes.get(closet.id));
    // Neither end here: draw it only when it runs through this Sheet's floors.
    if (!boxes[0] && !boxes[1] && !(ends.length === 2 && Math.max(a.buildingFloor, b.buildingFloor) > high && Math.min(a.buildingFloor, b.buildingFloor) < low)) continue;
    const pair = [a.id, b.id].sort().join("|");
    const twin = isWirelessBackbone(backbone) ? Number(wiredAt.has(a.id) || wiredAt.has(b.id)) : (pairs.get(pair) ?? 0);
    if (!isWirelessBackbone(backbone)) pairs.set(pair, twin + 1);
    const col = page.columnOf.get((boxes[0] ? a : b).id) ?? 0;
    const lane = laneOf(boxes[0]?.col ?? boxes[1]?.col ?? col, twin);
    lane.ids.add(backbone.id);
    [a, b].forEach((closet, index) => {
      const box = boxes[index];
      if (box) {
        const key = `${closet.id}#${twin}`;
        const stub = stubs.get(key) ?? { closetId: closet.id, twin, backbones: [] };
        stub.backbones.push(backbone);
        stubs.set(key, stub);
        return;
      }
      if (!sameBuilding(closet.building, page.building)) {
        const at = pageOfFloor(input.pages, closet.building, closet.buildingFloor);
        lane.top.push([`To ${closetLabel(closet)}, ${floorNameIn(model.floorNames, closet.building, closet.buildingFloor)}, ${buildingName(closet.building)}${at >= 0 ? ` (See ${input.numbers[at]})` : ""}`]);
      } else if (closet.buildingFloor > high) lane.top.push(continuation(floorAbove(high)));
      else if (closet.buildingFloor < low) lane.bottom.push(continuation(floorBelow(low)));
    });
    // Between two columns on one floor the run goes down each lane and across the band's foot, under the
    // closets' words (CLI-E2E-2). Elsewhere no line is drawn along the floor: each end's label names the other closet.
    const [pa, pb] = boxes;
    const foot = pa && pb && pa.col !== pb.col && a.buildingFloor === b.buildingFloor ? footed(pa, pb, placed.bands.get(a.buildingFloor), 0, placed.rows) : null;
    if (pa && pb && foot !== null) {
      joined.push([pa, pb, backbone, foot, placed.bands.get(a.buildingFloor), [a.id, b.id], twin]);
    } else if (pa && pb && pa.col !== pb.col && twin === 0 && a.buildingFloor !== b.buildingFloor && !pa.moved && !pb.moved && crossFoot(pa, pb, a, b) !== null) {
      // Two columns and two floors: down the upper closet's lane to the clear room over its floor line, across,
      // and along the lower closet's lane to its stub. A break mark and "to MDF" in words left the run ending
      // in the air beside a trunk that goes the same way (Watchung's IDF 10, look pass ten).
      const foot = crossFoot(pa, pb, a, b)!;
      const trace: RiserTrace = { kind: "backbone", id: backbone.id };
      const [xa, xb] = [laneOf(pa.col).x, laneOf(pb.col).x];
      const [ya, yb] = [pa.y + pa.h - 8, pb.y + pb.h - 8];
      out.push(line(u.x(xa), u.x(Math.min(ya, foot)), u.x(xa), u.x(Math.max(ya, foot)), u.pt(U.lineW), trace));
      out.push(line(u.x(Math.min(xa, xb)), u.x(foot), u.x(Math.max(xa, xb)), u.x(foot), u.pt(U.lineW), trace));
      out.push(line(u.x(xb), u.x(Math.min(yb, foot)), u.x(xb), u.x(Math.max(yb, foot)), u.pt(U.lineW), trace));
      across.add(backbone.id);
      linked.add(backbone.id);
    } else if (pa && pb && pa.col !== pb.col) {
      far.set(a.id, [...(far.get(a.id) ?? []), closetLabel(b)]);
      far.set(b.id, [...(far.get(b.id) ?? []), closetLabel(a)]);
      across.add(backbone.id);
    } else if ((pa || pb) && !(pa && pb) && !input.rowJoined?.has(backbone.id)) {
      // The other closet stands on these floors but in another row or Sheet of the same riser (more closets abreast
      // than fit): the run stops at a break mark and the words say where it goes, "to MDF (See C01)".
      const [here, there] = pa ? [a, b] : [b, a];
      const at = pageOfCloset(input.pages, there);
      if (sameBuilding(there.building, page.building) && there.buildingFloor <= high && there.buildingFloor >= low && at >= 0 && !page.columnOf.has(there.id)) {
        // In another row of this same Sheet the name alone says it.
        const see = at !== input.pageIndex && input.numbers[at] ? ` (See ${input.numbers[at]})` : "";
        far.set(here.id, [...(far.get(here.id) ?? []), `${closetLabel(there)}${see}`]);
        across.add(backbone.id);
      }
    }
  }
  // Lines of backbone words each closet has printed so far: a twin's own line goes under the first's.
  const rowsUsed = new Map<string, number>();
  const twinStubs: { col: number; twin: number; y: number; x0: number; x1: number; trace: RiserTrace }[] = [];
  const outerTwin = new Map<string, number>();
  for (const stub of stubs.values()) outerTwin.set(stub.closetId, Math.max(outerTwin.get(stub.closetId) ?? 0, stub.twin));
  for (const stub of stubs.values()) {
    const { closetId, twin } = stub;
    const box = placed.boxes.get(closetId)!;
    const lane = laneOf(box.col, twin);
    const y = box.y + box.h - 8 - twin * TWIN_STEP;
    const alone = stub.backbones.every((backbone) => across.has(backbone.id));
    if (!alone) lane.ys.push(y);
    const trace: RiserTrace = { kind: "backbone", id: stub.backbones[0]!.id };
    if (twin > 0) twinStubs.push({ col: box.col, twin, y, x0: box.x + box.w, x1: lane.x, trace });
    else {
      // One stub line per backbone that shares it, one on the other, so each turns into its own lane on a bend:
      // drawn once, the second backbone's lane ended square beside the first's bend (Davion's stray tick, look pass ten).
      for (const backbone of stub.backbones) out.push(line(u.x(box.x + box.w), u.x(y), u.x(lane.x), u.x(y), u.pt(U.lineW), { kind: "backbone", id: backbone.id }));
    }
    // A run only to another column stops at a break mark; the words under the box say where it goes.
    // (A run to a closet in another row of this Sheet runs on: the page draws it, riser-draw.ts.)
    const runsOn = stub.backbones.some((backbone) => input.rowJoined?.has(backbone.id) || linked.has(backbone.id));
    if (alone && !runsOn) out.push(line(u.x(lane.x - 1.15), u.x(y + 2.25), u.x(lane.x + 1.15), u.x(y - 2.25), u.pt(U.lineW), trace));
    const cables = stub.backbones.reduce((sum, backbone) => addCables(sum, backbone.cables), [] as Backbone["cables"][number][]);
    const to = far.get(closetId);
    if (stub.backbones.every(isWirelessBackbone)) {
      // A radio hop: no cable, no tick, no count. Its words under the box name the radios at each end.
      const said = backboneWordLines(`Wireless Link: ${stub.backbones.map(wirelessWords).join("; ")}${to && alone ? ` to ${[...new Set(to)].join(", ")}` : ""}`, laneOf(box.col).x - 3 - (box.x + 6));
      const before = rowsUsed.get(closetId) ?? 0;
      rowsUsed.set(closetId, before + said.length);
      extraLines.set(closetId, before + said.length - 1);
      said.forEach((one, k) => out.push(text(u.x(box.x + 6), u.x(box.y + box.h + U.closetLabel + U.linePitch * (1 + before + k)), one, { size: u.pt(U.textPt), trace: { ...trace, under: closetId } })));
      continue;
    }
    // A copper uplink lands on the owner's existing switch: the owner's IT gives the port (Isaiah, 2026-10-02).
    const copper = cables.length > 0 && cables.every((item) => /^A\d$/i.test(findCableType(input.cableTypes, item.cableTypeId)?.code ?? ""));
    // Door cables going on ride the first backbone only; a twin counts its own cables.
    const onwardOf = twin === 0 ? model.closets.find((info) => info.closet.id === closetId)?.onward : undefined;
    const onward = onwardText(onwardOf, input);
    // The owner's cable already in place says so, and an empty one is not "Cable not set" (S21-6).
    const existing = stub.backbones.every((backbone) => backbone.existing);
    // A controller's RS-485 to its subpanels says so, and counts 22/1P when the job has no G1 code.
    const bus = stub.backbones.filter((backbone) => backbone.rs485);
    const busCount = bus.length > 0 && cables.length === 0 ? bus.map(rs485Count).join(", ") : "";
    const cableWords = `${cables.length > 0 ? `${cableCountText(cables, input.cableTypes)}${existing ? `, ${EXISTING_WORDS}` : ""}` : busCount || (existing ? EXISTING_WORDS : "Cable not set")}${bus.length > 0 ? `, ${bus.map(rs485Words).join("; ")}` : ""}`;
    const ports = [...new Set(stub.backbones.map((run) => run.fromClosetId === closetId ? run.fromPort : run.toPort).filter(Boolean))];
    const words = `${cableWords}${ports.length ? `, ${ports.join(", ")}` : ""}${to && alone ? ` to ${[...new Set(to)].join(", ")}` : ""}${copper && !existing && !ports.length ? ", port by owner IT" : ""}${onward ? `; ${onward}` : ""}`;
    const tx = box.x + box.w + LANE_GAP / 2;
    // One tick per run, at its far end from the main closet (the IDF), as Schneider ticks each run once.
    const sends = stub.backbones.some((backbone) => backbone.fromClosetId === closetId);
    // Its count beside the lane, just over the stub, as every other tick has its words.
    // Door cables going on to their panel ride the same backbone: the tick counts them too, "(1) A1, (1) L".
    const riding = (onwardOf ?? []).reduce((sum, item) => addCables(sum, item.cables), cables);
    if (sends) {
      const count = riding.length > 0 ? cableCountText(riding, input.cableTypes) : busCount || (existing ? EXISTING_WORDS : "Cable not set");
      // The nearest field trunk right of the lane whose span the words would cross.
      const wall = Math.min(...walls.filter((one) => one.col === box.col && one.side === "right" && one.x > lane.x && one.hi >= y - 12 && one.lo <= y).map((one) => one.x));
      // Past the closet's outermost twin lane, so no count crosses a redundant path's line.
      const textX = laneOf(box.col, outerTwin.get(closetId) ?? 0).x + 4;
      const lines = backboneCountLines(count, wall - textX - 3);
      lines.forEach((one, k) => out.push(text(u.x(textX), u.x(y - 2.5 - (lines.length - 1 - k) * U.linePitch), one, { size: u.pt(U.textPt), trace, bold: riding.length === 0 && !existing && !busCount })));
    }
    if (sends) out.push({ kind: "tick", cx: u.x(tx), cy: u.x(y), rx: u.x(U.tickRx), ry: u.x(U.tickRy), widthPt: u.pt(U.lineW), trace });
    // The words take a second line under the closet's name, so the two never meet.
    // A twin's words take their own line under the first's: "Backbone #2: (1) N1, (2) A1".
    const said = backboneWordLines(`Backbone${twin > 0 ? ` #${twin + 1}` : ""}: ${words}`, laneOf(box.col).x - 3 - (box.x + 6));
    const before = rowsUsed.get(closetId) ?? 0;
    rowsUsed.set(closetId, before + said.length);
    extraLines.set(closetId, before + said.length - 1);
    const under: RiserTrace = { ...trace, under: closetId };
    said.forEach((one, k) => out.push(text(u.x(box.x + 6), u.x(box.y + box.h + U.closetLabel + U.linePitch * (1 + before + k)), one, { size: u.pt(U.textPt), trace: under, bold: cables.length === 0 && !existing })));
  }
  // A twin's stub crosses the inner lanes on its way out: it breaks 2.5 u each side where a lane runs past, crossed, not joined.
  const edgeAt = bottomEdgeU(placed);
  for (const stub of twinStubs) {
    const cuts = Array.from({ length: stub.twin }, (_, t) => lanes.get(stub.col + t * 1000))
      .filter((lane): lane is Lane => !!lane)
      .filter((lane) => {
        const ys = [...lane.ys, ...(lane.top.length ? [TOP_EDGE_U] : []), ...(lane.bottom.length ? [edgeAt] : [])];
        return ys.length > 1 && Math.min(...ys) < stub.y - 0.5 && Math.max(...ys) > stub.y + 0.5;
      })
      .map((lane) => lane.x)
      .sort((a, b) => a - b);
    let from = stub.x0;
    for (const cut of [...cuts, stub.x1 + 2.5]) {
      const to = Math.min(cut - 2.5, stub.x1);
      if (to > from) out.push(line(u.x(from), u.x(stub.y), u.x(to), u.x(stub.y), u.pt(U.lineW), stub.trace));
      from = cut + 2.5;
    }
  }
  // A closet with no backbone drawn still says where its door cables go on to.
  for (const info of model.closets) {
    const box = placed.boxes.get(info.closet.id);
    const onward = onwardText(info.onward, input);
    if (!box || !onward || stubs.has(`${info.closet.id}#0`)) continue;
    out.push(text(u.x(box.x + 6), u.x(box.y + box.h + U.closetLabel + U.linePitch), onward, { size: u.pt(U.textPt), trace: { kind: "closet", id: info.closet.id } as RiserTrace }));
  }
  for (const [pa, pb, backbone, first, band, ends, twin] of joined) {
    const extra = Math.max(...ends.map((id) => extraLines.get(id) ?? 0));
    const lowest = band && !pa.moved && !pb.moved ? band.bottom - U.floorText - 5 : Infinity;
    // A twin's run crosses a little lower than the first's, never into the floor's name.
    const foot = Math.min(((extra > 0 ? footed(pa, pb, band, extra, placed.rows) : null) ?? first) + twin * 2.5, lowest);
    const trace: RiserTrace = { kind: "backbone", id: backbone.id };
    // He dragged one closet clear over the other: the run crosses between them, not down through the lower
    // box to a foot under both.
    const [up, down] = pa.y <= pb.y ? [pa, pb] : [pb, pa];
    const under = up.y + up.h + U.closetLabel + U.linePitch * (1 + extra) + 2;
    if ((pa.moved || pb.moved) && down.y - under >= 6) {
      const clear = down.y - under;
      const lastTwin = Math.max(0, ...ends.map((id) => outerTwin.get(id) ?? 0));
      const step = Math.min(2.5, clear / (lastTwin + 2));
      const mid = (under + down.y) / 2 + (twin - lastTwin / 2) * step;
      const [ux, dx] = [laneOf(up.col, twin).x, laneOf(down.col, twin).x];
      out.push(line(u.x(ux), u.x(up.y + up.h - 8 - twin * TWIN_STEP), u.x(ux), u.x(mid), u.pt(U.lineW), trace));
      if (Math.abs(ux - dx) > 0.01) out.push(line(u.x(Math.min(ux, dx)), u.x(mid), u.x(Math.max(ux, dx)), u.x(mid), u.pt(U.lineW), trace));
      out.push(line(u.x(dx), u.x(mid), u.x(dx), u.x(down.y + down.h - 8 - twin * TWIN_STEP), u.pt(U.lineW), trace));
      continue;
    }
    const xs = [pa, pb].map((box) => {
      const x = laneOf(box.col, twin).x;
      out.push(line(u.x(x), u.x(box.y + box.h - 8 - twin * TWIN_STEP), u.x(x), u.x(foot), u.pt(U.lineW), trace));
      return x;
    });
    out.push(line(u.x(Math.min(...xs)), u.x(foot), u.x(Math.max(...xs)), u.x(foot), u.pt(U.lineW), trace));
  }
  const notes: EdgeNote[] = [];
  const edgeBottom = bottomEdgeU(placed);
  for (const [key, lane] of lanes) {
    const col = key % 1000;
    const ys = [...lane.ys, ...(lane.top.length ? [TOP_EDGE_U] : []), ...(lane.bottom.length ? [edgeBottom] : [])];
    const trace: RiserTrace = { kind: "backbone", id: [...lane.ids][0]! };
    if (ys.length > 1) {
      // Where a copper feed crosses the lane, the fiber breaks 2.5 u each side: crossed, not joined.
      const lo = Math.min(...ys);
      const hi = Math.max(...ys);
      const feeds = new Set(model.closets.filter((info) => info.bundles.right.length > 0).map((info) => info.closet.id));
      const cuts = [...placed.boxes.entries()]
        .filter(([id, box]) => feeds.has(id) && box.col === col && box.anchors.right.x < lane.x)
        .map(([, box]) => box.anchors.right.y)
        .filter((y) => y > lo + 3 && y < hi - 3 && !lane.ys.some((one) => Math.abs(one - y) < 3))
        .sort((a, b) => a - b);
      let from = lo;
      for (const cut of [...cuts, hi + 2.5]) {
        const to = Math.min(cut - 2.5, hi);
        if (to > from) out.push(line(u.x(lane.x), u.x(from), u.x(lane.x), u.x(to), u.pt(U.lineW), trace));
        from = cut + 2.5;
      }
    }
    // One note per place; edgeNotes (riser-draw-links.ts) sets two that meet on one line each.
    for (const lines of lane.top) notes.push({ x: lane.x, top: true, lines });
    for (const lines of lane.bottom) notes.push({ x: lane.x, top: false, lines });
  }
  // A wireless link draws dashed all along (stubs, lanes, the run under the closets).
  const dash: readonly [number, number] = [u.x(WIRELESS_DASH[0]), u.x(WIRELESS_DASH[1])];
  const dashed = out.map((item) => (item.kind === "line" && item.trace?.kind === "backbone" && isWirelessBackbone({ id: item.trace.id }) ? { ...item, dash } : item));
  return { items: roundTurns(dashed, u.x(U.bend)), notes };
}

/** A wireless link's dash and gap (u): shorter than a closet box's dashes, so the two never read as one. */
export const WIRELESS_DASH: readonly [number, number] = [2.4, 1.6];

type LineItem = Extract<RiserItem, { kind: "line" }>;

/**
 * A backbone that turns a corner (a closet's stub into the end of its lane, the lane down to the run
 * along the band's foot) turns on a bend, as Schneider turns a trunk out of the MDF's panel into its
 * riser (SE-011 SEC-C01) and as Plot's own field trunks already do. Two runs of one backbone that meet
 * end to end at a right angle, with nothing else touching that point, join into one rounded path; a
 * T, where a lane runs on past a stub, stays square.
 */
export function roundTurns(items: readonly RiserItem[], r: number): RiserItem[] {
  const eps = 1e-6;
  const key = (x: number, y: number): string => `${Math.round(x / eps)}:${Math.round(y / eps)}`;
  const traceKey = (item: LineItem): string => JSON.stringify(item.trace ?? null);
  const lines = items.filter((item): item is LineItem => item.kind === "line" && item.trace?.kind === "backbone");
  const ends = new Map<string, LineItem[]>();
  const endKey = (item: LineItem, x: number, y: number): string => `${traceKey(item)}@${key(x, y)}`;
  for (const item of lines) {
    // Per backbone: two backbones that share a stretch out of one closet (Davion's two IDFs off one MDF port
    // side) each turn their own corners, one path on the other, so the shared corner is a bend too.
    for (const [x, y] of [[item.x1, item.y1], [item.x2, item.y2]] as const) ends.set(endKey(item, x, y), [...(ends.get(endKey(item, x, y)) ?? []), item]);
  }
  /** Whether some other line passes through (x, y) between its ends: a T. */
  const through = (x: number, y: number): boolean =>
    items.some((item) => {
      if (item.kind !== "line") return false;
      const len = Math.hypot(item.x2 - item.x1, item.y2 - item.y1);
      if (len < eps) return false;
      const t = ((x - item.x1) * (item.x2 - item.x1) + (y - item.y1) * (item.y2 - item.y1)) / (len * len);
      if (t <= eps || t >= 1 - eps) return false;
      return Math.hypot(item.x1 + (item.x2 - item.x1) * t - x, item.y1 + (item.y2 - item.y1) * t - y) < eps * 10;
    });
  const turnAt = (of: LineItem, x: number, y: number): [LineItem, LineItem] | null => {
    const here = ends.get(endKey(of, x, y)) ?? [];
    if (here.length !== 2 || through(x, y)) return null;
    const [a, b] = here as [LineItem, LineItem];
    if (traceKey(a) !== traceKey(b)) return null;
    const dot = (a.x2 - a.x1) * (b.x2 - b.x1) + (a.y2 - a.y1) * (b.y2 - b.y1);
    return Math.abs(dot) < eps ? [a, b] : null;
  };
  const used = new Set<LineItem>();
  /** Each joined chain's first run stands for the whole path; its other runs drop. */
  const replace = new Map<LineItem, RiserItem | null>();
  for (const start of lines) {
    if (used.has(start)) continue;
    // Walk out both ways from this run while each end turns into exactly one more run of the same backbone.
    const chain: [number, number][] = [[start.x1, start.y1], [start.x2, start.y2]];
    const members = [start];
    used.add(start);
    for (const forward of [true, false]) {
      for (;;) {
        const [x, y] = forward ? chain.at(-1)! : chain[0]!;
        const next = turnAt(start, x, y)?.find((item) => !used.has(item));
        if (!next) break;
        used.add(next);
        members.push(next);
        const far: [number, number] = key(next.x1, next.y1) === key(x, y) ? [next.x2, next.y2] : [next.x1, next.y1];
        if (forward) chain.push(far);
        else chain.unshift(far);
      }
    }
    if (members.length < 2) continue;
    const path = roundedPath(chain, r, start.widthPt, start.trace);
    replace.set(start, start.dash ? { ...path, dash: start.dash } as RiserItem : path);
    for (const other of members.slice(1)) replace.set(other, null);
  }
  return items.flatMap((item) => {
    if (item.kind !== "line" || !replace.has(item)) return [item];
    const path = replace.get(item);
    return path ? [path] : [];
  });
}
