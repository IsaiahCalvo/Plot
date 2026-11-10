import { MIN_TAG_PT } from "./device.ts";
import type { Device, Stencil } from "./device.ts";
import { isHeadEnd } from "./closet-homes.ts";
import { isWork } from "./device-status.ts";
import { drawnSymbol, type SymbolHost } from "./plan-symbols.ts";
import type { BubbleHost } from "./tag-bubble.ts";

/**
 * Many like panels at one closet. Head-end gear prints as a bare boxed symbol
 * (tagsOnPlan), so 23 access panels placed side by side at an MDF printed as
 * a solid block of "ACP" with no tag (Cape May PD B01, Hillsdale; look pass
 * 4). Tagged gear did no better: Kent Place's seven amplifiers printed seven
 * boxes in a strip and seven bubbles on crossing leaders (look pass 5), so a
 * stack takes tagged gear too and its run of tags stands in for the bubbles
 * (taggedDevices leaves a stack's Devices out). Schneider draws one box for each kind of gear at a closet, whatever the
 * count (SE-011 SEC-B06: one ACP, one RACK, one NVR), and leaves the count to
 * the riser and the wall layout. Plot does the same and adds what the block
 * lacked, a tag: three or more like head-end symbols that touch draw
 * as one symbol, the one nearest the middle, with "ACP-1-01 to ACP-1-23"
 * under it. Only the drawing changes. Each Device keeps its own point, and on
 * the desk the stack opens while one of its Devices is picked.
 */

type Placed = Device & { placement: Extract<Device["placement"], { kind: "placed" }> };
type StackHost = BubbleHost & SymbolHost & { readonly stencil: Stencil };

/** Fewer than this stay as they are: two panels side by side read fine. */
export const STACK_FROM = 3;
/** Two like symbols whose centers are within this many symbol sizes touch. */
const TOUCH = 1.3;
/** The label's size, as a share of the job's tag size. */
export const STACK_LABEL_SHARE = 0.7;
/** The stack label's type for a Tags size, canvas points: never under the floor for text on a plan (4.5 pt on 11x17). */
export function stackLabelPt(tagPt: number): number {
  return Math.max(MIN_TAG_PT, tagPt * STACK_LABEL_SHARE);
}

export type HeadEndStack = {
  /** The one that draws. */
  readonly lead: Placed;
  /** The rest: on the plan, not drawn. */
  readonly rest: readonly Placed[];
  readonly label: string;
};

/** "ACP-1-01 to ACP-1-23" for a run of tags, else "23 x ACP-1-01...". */
export function stackLabel(names: readonly string[]): string {
  const sorted = [...names].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const parts = sorted.map((name) => /^(.*?)(\d+)$/.exec(name));
  const run = parts.every((part, index) => part && part[1] === parts[0]![1] && Number(part[2]) === Number(parts[0]![2]) + index);
  return run ? `${first} to ${last}` : `${first} and ${sorted.length - 1} more`;
}

export function headEndStacks(host: StackHost, shown: readonly Placed[]): HeadEndStack[] {
  const bare = shown.filter((device) => isWork(device) && isHeadEnd(host, device));
  if (bare.length < STACK_FROM) return [];
  const keyOf = new Map(bare.map((device) => [device.id, drawnSymbol(host, device)?.key ?? ""]));
  const parent = bare.map((_, index) => index);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i]!)));
  for (let a = 0; a < bare.length; a += 1) {
    for (let b = a + 1; b < bare.length; b += 1) {
      const pa = bare[a]!.placement;
      const pb = bare[b]!.placement;
      if (keyOf.get(bare[a]!.id) !== keyOf.get(bare[b]!.id)) continue;
      if (Math.abs(pa.xIn - pb.xIn) <= TOUCH * Math.max(pa.widthIn, pb.widthIn) && Math.abs(pa.yIn - pb.yIn) <= TOUCH * Math.max(pa.heightIn, pb.heightIn)) parent[root(b)] = root(a);
    }
  }
  const groups = new Map<number, Placed[]>();
  bare.forEach((device, index) => groups.set(root(index), [...(groups.get(root(index)) ?? []), device]));
  return [...groups.values()]
    .filter((group) => group.length >= STACK_FROM)
    .map((group) => {
      const cx = group.reduce((sum, d) => sum + d.placement.xIn, 0) / group.length;
      const cy = group.reduce((sum, d) => sum + d.placement.yIn, 0) / group.length;
      const lead = group.reduce((best, d) => (Math.hypot(d.placement.xIn - cx, d.placement.yIn - cy) < Math.hypot(best.placement.xIn - cx, best.placement.yIn - cy) - 1e-9 ? d : best));
      return { lead, rest: group.filter((d) => d !== lead), label: stackLabel(group.map((d) => d.name)) };
    });
}
