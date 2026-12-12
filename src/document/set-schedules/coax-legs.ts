import type { Device } from "../device.ts";
import { findTypical, type Typical } from "../typicals.ts";
import { zoneLine } from "../systems/paging-zones.ts";
import type { SetScheduleHost } from "./table.ts";
import { allSheets } from "../sheet.ts";
import { closetPointOn } from "./route-estimate.ts";
import { homeClosetOf } from "./where.ts";

/**
 * A cellular booster's coax trunk, split into its legs (Black Horse Pike, hub job 169 gap 2: one nearest-first chain
 * per closet ran out of one antenna and went on from end-of-run antennas, which have no THRU to go on from).
 *
 * The plain rule, as EDC draws a WilsonPro design (Leg-1 to Leg-4):
 * - Each end-of-run antenna (its Typical has no tap: M4, M6, M8) ends one leg, and nothing runs on from it.
 *   An antenna with no Typical says nothing, so it is taken as a tap antenna.
 * - Each tap antenna joins the leg of the end-of-run antenna nearest it on its own plan; one on a plan with no
 *   end-of-run antenna joins the leg with the fewest antennas.
 * - Each leg runs nearest first from the head end through its tap antennas, then ends on its end-of-run antenna.
 * - Legs take the head end's INSIDE ports in the end antennas' tag order. More legs than ports need a splitter.
 * - No end-of-run antenna at all: the antennas make one leg, nearest first, as before.
 */

const COAX = /^J2$/i;

function typicalOf(host: SetScheduleHost, device: Device): Typical | undefined {
  return device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
}

/** True when the Device's Typical has coax and no tap: the antenna a leg ends on. */
export function endsLeg(host: SetScheduleHost, device: Device): boolean {
  const wiring = typicalOf(host, device)?.wiring;
  const coax = (wiring?.cables ?? []).filter((cable) => COAX.test(cable.code));
  if (!wiring || coax.length === 0) return false;
  const tap = wiring.parts.some((part) => /\btap\b/i.test(`${part.label ?? ""} ${part.keyText ?? ""}`));
  const leaving = coax.filter((cable) => !cable.plugTo && !cable.inBox && !cable.inRack);
  return !tap && leaving.length < 2;
}

/** The head end's INSIDE ports: the coax its Typical sends out of the box (a 4330 has 4, a 1300 has 1). */
export function insidePorts(host: SetScheduleHost, head: Device, bubble: number): number {
  const wiring = typicalOf(host, head)?.wiring;
  const leaving = (wiring?.cables ?? []).filter((cable) => COAX.test(cable.code) && !cable.plugTo && !cable.inBox && !cable.inRack);
  return leaving.length || bubble || 1;
}

/** "INSIDE 2" for a leg on a head end with several ports; past the last port, the leg needs a splitter. */
export function portWords(leg: number, ports: number): string {
  if (leg >= ports) return `INSIDE, needs a splitter (${ports} INSIDE port${ports === 1 ? "" : "s"})`;
  return ports > 1 ? `INSIDE ${leg + 1}` : "INSIDE";
}

const byTag = (a: Device, b: Device): number => a.buildingFloor - b.buildingFloor || a.seriesId.localeCompare(b.seriesId) || a.sequence - b.sequence || a.name.localeCompare(b.name);

function spot(device: Device): { sheetId: string; xIn: number; yIn: number } | null {
  const place = device.placement;
  return place.kind === "placed" ? place : null;
}

function nearest(devices: readonly Device[], head: Device | undefined): Device[] {
  return zoneLine({ speakers: devices.map((device) => ({ device })) as never, ...(head ? { amp: { device: head } } : {}) });
}

/** The legs of one closet's trunk, each in order from the head end out. */
export function coaxLegs(host: SetScheduleHost, head: Device | undefined, antennas: readonly Device[]): Device[][] {
  return legGroups(host, antennas).map((leg) => (leg.end ? [...(leg.taps.length ? nearest(leg.taps, head) : []), leg.end] : nearest(leg.taps, head)));
}

type LegGroup = { readonly end: Device | undefined; readonly taps: Device[] };

/** Each end-of-run antenna with the tap antennas nearest it, or every antenna as one leg when none ends a run. */
function legGroups(host: SetScheduleHost, antennas: readonly Device[]): LegGroup[] {
  const ends = antennas.filter((device) => endsLeg(host, device)).sort(byTag);
  if (ends.length === 0) return antennas.length ? [{ end: undefined, taps: [...antennas] }] : [];
  const legs = ends.map((end) => ({ end, taps: [] as Device[] }));
  for (const tap of antennas.filter((device) => !ends.includes(device))) {
    const at = spot(tap);
    let best: (typeof legs)[number] | undefined;
    let gap = Infinity;
    for (const leg of legs) {
      const there = spot(leg.end);
      if (!at || !there || there.sheetId !== at.sheetId) continue;
      const d = Math.abs(at.xIn - there.xIn) + Math.abs(at.yIn - there.yIn);
      if (d < gap) [best, gap] = [leg, d];
    }
    (best ?? legs.reduce((a, b) => (b.taps.length < a.taps.length ? b : a))).taps.push(tap);
  }
  return legs;
}

/**
 * A passive DAS's splitters (Demarest ERCES, hub job 174 gap 4): a Device whose Typical is a splitter or a branch tap
 * alone, no antenna, sending two or more coax runs on past its input (Wilson's 2-way splitter 781001, S1 to S5). It is
 * a branch point of the trunk, not an antenna on a leg.
 */
export function isSplitter(host: SetScheduleHost, device: Device): boolean {
  const wiring = typicalOf(host, device)?.wiring;
  if (!wiring || wiring.parts.some((part) => part.kind === "serverAntenna") || !wiring.parts.some((part) => part.kind === "splitter")) return false;
  return wiring.cables.filter((cable) => COAX.test(cable.code) && !cable.plugTo && !cable.inBox && !cable.inRack).length >= 3;
}

/** How many branches a splitter feeds: its coax runs less its input. */
function outputsOf(host: SetScheduleHost, device: Device): number {
  const wiring = typicalOf(host, device)?.wiring;
  return Math.max(1, (wiring?.cables ?? []).filter((cable) => COAX.test(cable.code) && !cable.plugTo && !cable.inBox && !cable.inRack).length - 1);
}

/** "OUTPUT 2" on a splitter; past its last output, the branch needs a bigger splitter. */
export function outputWords(n: number, outputs: number): string {
  return n >= outputs ? `OUTPUT, needs a bigger splitter (${outputs} outputs)` : `OUTPUT ${n + 1}`;
}

export type CoaxLink = { readonly device: Device; readonly prev: Device; readonly port?: string; readonly out?: string };

/**
 * One closet's trunk as links, each Device fed from the one before it. With no splitter Device, the legs run from the
 * head end's INSIDE ports as before. With splitters, Wilson's schematic (Demarest ERCES pp. 10-11): the head end feeds
 * the splitter nearest it; each next splitter, nearest the head end first, is fed by the nearest splitter before it
 * with an output free; each leg (an end-of-run antenna and its taps) takes the nearest free splitter output, nearest
 * pair first, and runs from it tap to tap out to its end.
 */
export function coaxLinks(host: SetScheduleHost, head: Device | undefined, devices: readonly Device[], headPorts: number): CoaxLink[] {
  const splitters = devices.filter((device) => isSplitter(host, device));
  const antennas = devices.filter((device) => !splitters.includes(device));
  const out: CoaxLink[] = [];
  const chain = (feed: Device, leg: readonly Device[], first: { port?: string; out?: string }) => {
    if (!leg.length) return;
    out.push({ device: leg[0]!, prev: feed, ...first });
    leg.slice(1).forEach((device, i) => out.push({ device, prev: leg[i]! }));
  };
  if (!head || !splitters.length) {
    coaxLegs(host, head, antennas).forEach((leg, n) => (head ? chain(head, leg, { port: portWords(n, headPorts) }) : leg.slice(1).forEach((device, i) => out.push({ device, prev: leg[i]! }))));
    return out;
  }
  const used = new Map<string, number>();
  const take = (feed: Device): { port?: string; out?: string } => {
    const n = used.get(feed.id) ?? 0;
    used.set(feed.id, n + 1);
    return feed === head ? { port: portWords(n, headPorts) } : { out: outputWords(n, outputsOf(host, feed)) };
  };
  const free = (feed: Device) => (used.get(feed.id) ?? 0) < outputsOf(host, feed);
  const gap = (a: Device, b: Device): number => {
    const p = spot(a);
    const q = spot(b);
    return p && q && p.sheetId === q.sheetId ? Math.abs(p.xIn - q.xIn) + Math.abs(p.yIn - q.yIn) : Infinity;
  };
  const fromHead = (device: Device): number => {
    const at = spot(device);
    const sheet = at ? allSheets(host as never).find((item) => item.id === at.sheetId) : undefined;
    const closet = homeClosetOf(host, head);
    const point = sheet && closet ? closetPointOn(host as never, closet, sheet) : null;
    const own = spot(head);
    const base = point ?? (own && at && own.sheetId === at.sheetId ? own : null);
    return at && base ? Math.abs(at.xIn - base.xIn) + Math.abs(at.yIn - base.yIn) : Infinity;
  };
  const placed: Device[] = [];
  for (const splitter of [...splitters].sort((a, b) => fromHead(a) - fromHead(b) || byTag(a, b))) {
    const near = [...placed].sort((a, b) => gap(splitter, a) - gap(splitter, b));
    const feed = near.find((one) => free(one) && gap(splitter, one) < Infinity) ?? near.find((one) => gap(splitter, one) < Infinity) ?? head;
    out.push({ device: splitter, prev: feed, ...take(feed) });
    placed.push(splitter);
  }
  const legs = legGroups(host, antennas).map((leg) => [...leg.taps, ...(leg.end ? [leg.end] : [])]);
  const reach = (leg: readonly Device[], feed: Device) => Math.min(...leg.map((device) => gap(device, feed)));
  const waiting = new Set(legs.map((_, i) => i));
  while (waiting.size) {
    let best: { i: number; feed: Device; d: number } | undefined;
    for (const i of waiting) for (const feed of placed.filter(free)) {
      const d = reach(legs[i]!, feed);
      if (d < Infinity && (!best || d < best.d)) best = { i, feed, d };
    }
    // No splitter output left on the leg's plan: the nearest splitter there anyway, else the head end.
    const i = best?.i ?? [...waiting][0]!;
    const feed = best?.feed ?? [...placed].sort((a, b) => reach(legs[i]!, a) - reach(legs[i]!, b)).find((one) => reach(legs[i]!, one) < Infinity) ?? head;
    waiting.delete(i);
    const leg = legs[i]!;
    const end = leg.find((device) => endsLeg(host, device));
    const taps = leg.filter((device) => device !== end);
    chain(feed, [...(taps.length ? nearest(taps, feed) : []), ...(end ? [end] : [])], take(feed));
  }
  return out;
}
