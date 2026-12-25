import { TEXT, WEIGHT, pt, textWidth, wrap, type Prim } from "../typical-gen/geometry.ts";
import { keyAt } from "../typical-gen/av-view-parts.ts";
import type { ClosetGear, GearItem } from "./gear.ts";

/**
 * The words under a wall layout: the key (bubble, maker, description, part
 * number), the current table the electrician sizes the circuits from
 * (decision 9, summed from the parts), and the terminations: which Devices
 * land on which box, as tag ranges the way the riser writes them.
 */

const ROW = pt(8.5);

export type Block = { prims: Prim[]; h: number };

export function keyLine(g: GearItem): string {
  // The open ports the site walk found on a switch (`gear set --open-ports`) print with it, so the installer reads that
  // the owner's switch is full on the set, not only in job check (blind test set 4, job 03 round 3 gap 9; EDC's Kuhl
  // page calls out "9 open ports" on its switch photo).
  const open = g.kind === "networkSwitch" && g.openPorts !== undefined ? `${g.openPorts} open port${g.openPorts === 1 ? "" : "s"} at the site walk` : "";
  const mount = g.rackU ? `U${g.rackU.at} · ${g.rackU.units}U · ${g.size.d} in. deep` : "";
  const rear = g.rear ? `Rear: ${g.rear}` : "";
  const words = [g.maker, g.description, g.partNumber, mount, rear, open].filter(Boolean).join(", ");
  // The existing rack's description already ends "(by others)"; say it once (River Edge gap 9).
  return words + (g.byOthers && !/\(by others\)\s*$/i.test(words) ? " (by others)" : "");
}

export function keyList(entries: readonly { key: number; text: string }[], x: number, y: number, w: number): Block {
  const out: Prim[] = [{ t: "text", x, y: y + pt(6), s: "Key", size: TEXT.body, bold: true, tag: "keyHead" }];
  let cy = y + pt(16);
  for (const e of entries) {
    out.push(...keyAt(x + pt(5), cy - pt(1.8), e.key));
    const lines = wrap(e.text, TEXT.body, w - pt(16));
    lines.forEach((s, k) => out.push({ t: "text", x: x + pt(13), y: cy + k * ROW, s, size: TEXT.body, tag: "keyText" }));
    cy += Math.max(1, lines.length) * ROW + pt(3);
  }
  return { prims: out, h: cy - y };
}

/** Rows of two columns with rules, a bold header and a bold total. */
export function table(title: string, head: [string, string], rows: readonly [string, string][], total: [string, string] | null, x: number, y: number, w: number): Block {
  // The second column is as wide as its widest words, up to two fifths of the table: "120 VAC (not published)"
  // crossed the 52 pt cell's edge into the names (Manchester G02, look pass 8).
  const widest = Math.max(textWidth(head[1], TEXT.body, { bold: true }), ...rows.map((row) => textWidth(row[1], TEXT.body)), total ? textWidth(total[1], TEXT.body, { bold: true }) : 0);
  const w2 = Math.min(Math.max(pt(52), widest + pt(6)), w * 0.4);
  const w1 = w - w2;
  const out: Prim[] = [{ t: "text", x, y: y + pt(6), s: title, size: TEXT.body, bold: true, tag: "tableTitle" }];
  let cy = y + pt(10);
  const rule = (yy: number): Prim => ({ t: "line", x1: x, y1: yy, x2: x + w, y2: yy, w: WEIGHT.thin, tag: "tableRule" });
  const cell = (s: string, yy: number, right: boolean, bold: boolean): Prim => ({ t: "text", x: right ? x + w - pt(3) : x + pt(3), y: yy, s, size: TEXT.body, anchor: right ? "end" : "start", ...(bold ? { bold: true } : {}), tag: "tableCell" });
  const top = cy;
  out.push(rule(cy));
  const all: [string, string, boolean][] = [[head[0], head[1], true], ...rows.map(([a, b]) => [a, b, false] as [string, string, boolean]), ...(total ? [[total[0], total[1], true] as [string, string, boolean]] : [])];
  for (const [a, b, bold] of all) {
    const lines = wrap(a, TEXT.body, w1 - pt(6));
    lines.forEach((s, k) => out.push(cell(s, cy + pt(6.3) + k * ROW, false, bold)));
    out.push(cell(b, cy + pt(6.3), true, bold));
    cy += Math.max(1, lines.length) * ROW;
    out.push(rule(cy));
  }
  for (const xx of [x, x + w1, x + w]) out.push({ t: "line", x1: xx, y1: top, x2: xx, y2: cy, w: WEIGHT.thin, tag: "tableRule" });
  return { prims: out, h: cy - y };
}

export const amps = (n: number) => `${n.toFixed(2)} A`;

/** This many boxes of one part with the same draw share one Current row. */
export const SAME_PART_ROW = 4;

/** Every powered thing in the closet, the rack as its UPS. */
export function currentRows(gear: ClosetGear): { rows: [string, string][]; total: number } {
  const rows: [string, string][] = [];
  let total = 0;
  const add = (g: GearItem, name: string) => {
    if (g.amps !== undefined) { rows.push([name, amps(g.amps)]); total += g.amps; }
    else if (g.power) rows.push([name, g.power]);
  };
  // A closet's PoE++ injectors, one per camera, take one row together, so a few cameras never crowd the table.
  // With a UPS in the rack they plug into it instead, and its row carries them.
  const onUps = injectorsOnUps(gear);
  const injectors = injectorGroups(gear.wall);
  // Many boxes of one part that draw the same (23 one-door controllers on PoE) take one row together too: a row
  // each made the wall's tables a third longer than the wall and shrank the whole column (look pass 3, Cape May PD G02).
  const alike = new Map<string, GearItem[]>();
  const likeKey = (g: GearItem) => `${g.partNumber}|${g.amps ?? ""}|${g.power ?? ""}`;
  for (const g of gear.wall) {
    if (g.kind === "rack" || g.kind === "poeInjector" || onUps.includes(g) || !g.partNumber || (g.amps === undefined && !g.power)) continue;
    alike.set(likeKey(g), [...(alike.get(likeKey(g)) ?? []), g]);
  }
  for (const g of gear.wall) {
    if (g.kind === "ups" && gear.rack) continue; // its row comes last, with the rack's load
    if (g.kind === "rack" || onUps.includes(g) || (g.kind === "poeInjector" && injectors.get(g.partNumber)!.length > 1 && injectors.get(g.partNumber)![0] !== g)) continue;
    const same = g.kind === "poeInjector" ? [] : alike.get(likeKey(g)) ?? [];
    if (same.length >= SAME_PART_ROW) {
      if (same[0] !== g) continue;
      const sum = same.reduce((t, i) => t + (i.amps ?? 0), 0);
      rows.push([`${tagRanges(same.map((i) => i.tag))}, ${g.partNumber} (${same.length})`, g.amps !== undefined ? amps(sum) : g.power!]);
      total += sum;
      continue;
    }
    const group = g.kind === "poeInjector" ? injectors.get(g.partNumber)! : [g];
    if (group.length > 1) {
      const sum = group.reduce((t, i) => t + (i.amps ?? 0), 0);
      rows.push([`${tagRanges(group.map((i) => i.tag))}, ${g.partNumber} (${group.length})`, amps(sum)]);
      total += sum;
    } else add(g, `${g.tag}, ${g.partNumber || g.label}`);
  }
  // The UPS takes what the rack behind it draws, not its own 16 A nameplate.
  // A UPS on a wall shelf feeds the rack as one in the rack does (Community Center, content check round 2).
  const ups = closetUps(gear);
  const rack = gear.rack?.items.filter((g) => g.kind !== "ups") ?? [];
  if (ups && gear.rack) {
    const load = [...rack, ...onUps].reduce((s, g) => s + (g.amps ?? 0), 0);
    rows.push([`${ups.tag}, ${ups.partNumber || ups.label} (feeds the rack)`, amps(load)]);
    total += load;
  } else if (rack.some((g) => g.amps)) {
    // A rack with its UPS hidden still draws: the closet's total and its circuit count keep the rack's load.
    const load = rack.reduce((s, g) => s + (g.amps ?? 0), 0);
    rows.push(["Rack equipment (no UPS)", amps(load)]);
    total += load;
  }
  return { rows, total };
}

/** "C-1-01 thru C-1-04, C-1-07": consecutive tags of one series become a range. */
export function tagRanges(tags: readonly string[]): string {
  const parsed = tags.map((t) => { const m = /^(.*?)(\d+)$/.exec(t); return m ? { pre: m[1]!, n: Number(m[2]), t } : { pre: t, n: NaN, t }; });
  const out: string[] = [];
  for (let i = 0; i < parsed.length; ) {
    let j = i;
    while (j + 1 < parsed.length && parsed[j + 1]!.pre === parsed[i]!.pre && parsed[j + 1]!.n === parsed[j]!.n + 1) j += 1;
    out.push(j - i >= 2 ? `${parsed[i]!.t} thru ${parsed[j]!.t}` : parsed.slice(i, j + 1).map((p) => p.t).join(", "));
    i = j + 1;
  }
  return out.join(", ");
}

/**
 * The wall's PoE++ injectors that plug into the rack's UPS: all of them when the rack has one. Each stands in for
 * the 802.3bt switch port its camera needs, and the switch is on the UPS, so the injector goes on it too and the
 * camera stays up with the switch. The Rack Power table lists them and the UPS check counts them.
 */
export function injectorsOnUps(gear: { wall: readonly GearItem[]; rack?: { items: readonly GearItem[] } | null }): GearItem[] {
  return gear.rack && closetUps(gear) ? gear.wall.filter((g) => g.kind === "poeInjector") : [];
}

/** The closet's UPS: the one in the rack, or one on a wall shelf beside it. */
export function closetUps(gear: { wall: readonly GearItem[]; rack?: { items: readonly GearItem[] } | null }): GearItem | undefined {
  return gear.rack?.items.find((g) => g.kind === "ups") ?? gear.wall.find((g) => g.kind === "ups");
}

/** Rack Power rows for the injectors on the UPS: one row per part number, naming the cameras they feed. */
export function injectorPowerRows(items: readonly GearItem[]): { row: [string, string]; amps: number }[] {
  return [...injectorGroups(items).values()].map((group) => {
    const sum = group.reduce((t, i) => t + (i.amps ?? 0), 0);
    const first = group[0]!;
    const name = group.length > 1 ? `${tagRanges(group.map((i) => i.tag))}, ${first.partNumber} (${group.length})` : `${first.tag}, ${first.partNumber}`;
    const cameras = tagRanges([...new Set(group.flatMap((i) => i.lands.map((l) => l.tag)))]);
    return { row: [cameras ? `${name}, for ${cameras}` : name, amps(sum)], amps: sum };
  });
}

/** The PoE++ injectors on a wall, by part number, in wall order. */
function injectorGroups(items: readonly GearItem[]): Map<string, GearItem[]> {
  const out = new Map<string, GearItem[]>();
  for (const g of items) if (g.kind === "poeInjector") out.set(g.partNumber, [...(out.get(g.partNumber) ?? []), g]);
  return out;
}

export function terminationRows(items: readonly GearItem[]): [string, string][] {
  const injectors = injectorGroups(items);
  return items.filter((g) => g.lands.length > 0 && (g.kind !== "poeInjector" || injectors.get(g.partNumber)![0] === g)).map((g) => {
    const group = g.kind === "poeInjector" ? injectors.get(g.partNumber)! : [g];
    if (group.length > 1) {
      const lands = group.flatMap((i) => i.lands);
      return [`${tagRanges(group.map((i) => i.tag))} (${g.partNumber}): ${tagRanges([...new Set(lands.map((l) => l.tag))])}`, String(lands.length)];
    }
    const name = g.tag ? `${g.tag} (${g.partNumber || g.label})` : g.label;
    // A looped 70 V line is one run for all its speakers (gear.ts, `looped`).
    const runs = g.lands.filter((l) => !l.looped).length || g.lands.length;
    // A Device that lands two cables here says so, so the names add up to the count beside them:
    // "IPS-1-01 (2 runs), LENS-1-01" against 3, not two names against 3 (look pass 11, CPC and Calvary).
    const times = new Map<string, number>();
    for (const land of g.lands) if (!land.looped) times.set(land.tag, (times.get(land.tag) ?? 0) + 1);
    const names = [...new Set(g.lands.map((l) => l.tag))];
    const once = names.filter((tag) => (times.get(tag) ?? 1) < 2);
    const more = names.filter((tag) => (times.get(tag) ?? 1) >= 2).map((tag) => `${tag} (${times.get(tag)} runs)`);
    const listed = more.length === 0 ? tagRanges(names) : [once.length > 0 ? tagRanges(once) : "", ...more].filter(Boolean).join(", ");
    return [`${name}: ${listed}`, String(runs)];
  });
}
