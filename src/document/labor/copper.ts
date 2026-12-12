import type { PlotDocument } from "../model.ts";
import { findBlock, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { isDataCode } from "../links/slots.ts";
import { closetPlanOf } from "../closets.ts";
import { isFiberType } from "../set-schedules/fiber-backbone.ts";
import { isUnboughtCable } from "../cable-types.ts";
import { homeClosetOf } from "../set-schedules/where.ts";
import type { SetScheduleHost } from "../set-schedules/table.ts";
import { supportRoutes } from "../support-routes.ts";
import { wallFieldPlan } from "../wall-fields/columns.ts";
import type { CableRun } from "../set-schedules/cable.ts";
import type { CopperCtx } from "./estimate.ts";

const DROP_CATEGORIES = new Set(["data", "waps"]);
const WAREHOUSE = /\b(warehouse|distribution cent(er|re)|loading dock|high[- ]bay)\b/i;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** A Device's new data cables EDC pulls, one a cable (a composite counted once). */
function dataCables(runs: readonly CableRun[]): CableRun[] {
  const seen = new Set<string>();
  return runs.filter((run, at) => {
    if (run.existing || run.byOthers || !isDataCode(run.code)) return false;
    const key = run.part ? `${run.deviceId}|${run.composite}` : `#${at}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Structured cabling, as EDC's Copper Calculator prices it (rates.ts cabling.*): set-up once, each data outlet's and
 * Wi-Fi access point's wallplate by its cable count, the run factors, testing at 7.5 jacks an hour, the racks the drops
 * land in, the job's cable tray and ladder rack, a new multipair copper backbone, and the sum rounded up to whole hours
 * (C23). J-hooks take no hours of their own: the calculator buys them as parts, their hanging inside each drop's hours.
 */
export function copperLabor(ctx: CopperCtx): void {
  const { doc, t } = ctx;
  const start = t.hoursSoFar("cabling");
  const plates = [0, 0, 0, 0];
  let jacks = 0;
  const feet: number[] = [];
  const closets = new Set<string>();
  const tags = (device: Device) => ctx.tag(device);
  for (const device of doc.devices) {
    const category = findBlock(doc.stencil, device.blockId)?.categoryId ?? "";
    if (!DROP_CATEGORIES.has(category) || !isWork(device) || ctx.handled.has(device.id)) continue;
    const cables = dataCables(ctx.runs.get(device.id) ?? []);
    const drawn = ctx.drawn.get(device.id) ?? [];
    ctx.handled.add(device.id);
    if (category === "waps") t.add("cabling.wap", 1, tags(device));
    if (cables.length === 0) {
      if (drawn.length === 0) t.miss("Network", findBlock(doc.stencil, device.blockId)?.name ?? "Data outlet", tags(device), "No cable on it yet, so it adds no drop hours: give it one (plot device set --cable).");
      continue;
    }
    jacks += cables.length;
    for (const run of cables) if (run.feet !== null) feet.push(run.feet);
    for (let left = cables.length; left > 0; left -= 4) {
      const n = Math.min(4, left);
      plates[n - 1] = (plates[n - 1] ?? 0) + 1;
      t.add(`cabling.drop.${n}`, 1, tags(device));
    }
    const home = homeClosetOf(doc as unknown as SetScheduleHost, device);
    if (home) closets.add(home.id);
  }
  const dropHours = plates.reduce((sum, count, at) => sum + count * (t.rate(`cabling.drop.${at + 1}`).hours ?? 0), 0);
  const routes = supportRoutes(doc.sections.flatMap((section) => section.sheets));
  const hasWork = jacks > 0 || routes.tray.length > 0;
  if (!hasWork && !copperBackbones(doc).length) return wrapUp(ctx, start);
  if (jacks > 0) {
    t.add("cabling.copper.setup", 1);
    // F9 reads the average run; D8 a warehouse (the fiber rows read the same words).
    const words: string[] = [];
    const average = feet.length ? feet.reduce((sum, one) => sum + one, 0) / feet.length : 0;
    const run = average > 200 ? 0.25 : average > 160 ? 0.15 : average > 120 ? 0.05 : 0;
    if (run) words.push(`${run} for a ${Math.round(average)} ft average run`);
    const named = `${doc.project.name} ${closetPlanOf(doc as never).closets.map((closet) => `${closet.name} ${closet.room ?? ""}`).join(" ")}`;
    const warehouse = WAREHOUSE.test(named) ? 0.5 : 0;
    if (warehouse) words.push("0.5 for an occupied warehouse");
    if (run + warehouse > 0) t.add("cabling.drop.factors", round2(dropHours * (run + warehouse)));
    t.notes.push(`Data drops count ${jacks} cable${jacks === 1 ? "" : "s"} on ${plates.reduce((a, b) => a + b, 0)} wallplates${words.length ? `, plus ${words.join(", ")}` : ""}. J-hooks add no hours: their hanging is inside each drop.`);
    t.add("cabling.test", Math.ceil(jacks / 7.5));
  }
  for (const tray of routes.tray) t.add("cabling.tray", tray.feet, tray.pathways.join(", "));
  closetGear(ctx, closets);
  backboneLabor(ctx);
  wrapUp(ctx, start);
}

/** The racks the drops land in (2 h each, unless the fiber rows priced it), ladder rack, and gear no row prices. */
function closetGear(ctx: CopperCtx, closets: ReadonlySet<string>): void {
  const { doc, t } = ctx;
  for (const gear of wallFieldPlan(doc).gear) {
    const name = gear.closet.name;
    if (closets.has(gear.closet.key) && gear.rack && !gear.rack.frame.byOthers && !ctx.racked.has(gear.closet.key)) {
      ctx.racked.add(gear.closet.key);
      t.add("cabling.rack", 1, name);
    }
    if (closets.has(gear.closet.key)) panelLabor(ctx, gear);
    for (const item of gear.wall) {
      if (item.kind !== "closetHardware" || item.byOthers) continue;
      if (/^LADDER/.test(item.id)) t.add("cabling.ladder", 1, name);
      else t.miss("Network", item.label, item.tag ? `${item.tag} in ${name}` : name, "No EDC calculator gives hours for this.");
    }
  }
}

/**
 * The patch panels and cable managers the job buys in a closet its drops land in, each mounted and dressed (rates.ts
 * cabling.panel). The ones the BOM leaves to the owner are left out here too: by others, or in an owner's closet with no
 * rack, where the cable lands on the owner's own panel (set-schedules/bom.ts). The owner's, installed by you, count.
 */
function panelLabor(ctx: CopperCtx, gear: ReturnType<typeof wallFieldPlan>["gear"][number]): void {
  if (gear.closet.enclosure) return;
  const owners = gear.closet.setting.network === "others" && gear.closet.setting.rack === "none";
  const seen = new Set<string>();
  const boxes = [...gear.wall, ...(gear.rack?.items ?? [])].filter((item) => !seen.has(item.key) && Boolean(seen.add(item.key)));
  const ours = boxes.filter((item) => (item.kind === "patchPanel" || item.kind === "cableManager") && (item.ownerFurnished || (!item.byOthers && (!owners || item.added))));
  for (const item of ours) ctx.t.add("cabling.panel", 1, item.tag ? `${item.tag} in ${gear.closet.name}` : gear.closet.name);
}

/** New multipair copper backbones the job buys: 25-pair voice risers, never a 4-pair data cable or fiber. */
function copperBackbones(doc: PlotDocument) {
  const plan = closetPlanOf(doc as never);
  return plan.backbones.filter((line) => !line.existing).flatMap((line) => line.cables.flatMap((item) => {
    const type = (doc.cableTypes ?? []).find((one) => one.id === item.cableTypeId);
    if (!type || item.count <= 0 || isUnboughtCable(type) || isFiberType(type)) return [];
    const pairs = Number(/\b(\d+)\s*(?:P\b|-?pairs?\b|twisted pairs?\b)/i.exec(`${type.description} ${type.partNumber}`)?.[1] ?? 0);
    return pairs >= 6 ? [{ line, type, count: item.count, pairs }] : [];
  }));
}

function backboneLabor(ctx: CopperCtx): void {
  const { doc, t } = ctx;
  const closets = closetPlanOf(doc as never).closets;
  for (const one of copperBackbones(doc)) {
    const ends = closets.filter((closet) => closet.id === one.line.fromClosetId || closet.id === one.line.toClosetId);
    const buildings = new Set(ends.map((closet) => (closet.building ?? "").trim().toLowerCase()));
    const floors = new Set(ends.map((closet) => closet.buildingFloor));
    const riser = buildings.size > 1 ? 0.2 : floors.size > 1 ? 1 : 0;
    const groups = Math.ceil(one.pairs / 4) * one.count;
    t.add("cabling.backbone.copper", groups * (1 + riser), `${ends.map((closet) => closet.name).join(" to ")} (${one.type.code})`);
    t.notes.push(`Copper backbone ${one.type.code} counts ${groups} groups of 4 pairs${riser ? `, plus ${riser} for a riser ${riser === 1 ? "between floors" : "between buildings"}` : ""}.`);
  }
}

/** The calculator rounds its whole total up to the hour (C23). */
function wrapUp(ctx: CopperCtx, start: number): void {
  const hours = ctx.t.hoursSoFar("cabling") - start;
  const up = round2(Math.ceil(hours - 0.001) - hours);
  if (hours > 0 && up > 0) ctx.t.add("cabling.copper.round", up);
}
