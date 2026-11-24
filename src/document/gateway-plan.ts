import type { Device } from "./device.ts";
import type { PlotDocument } from "./model.ts";
import { panelJob } from "./panel-layout/index.ts";
import { gatewayForLine, gatewayProductOf, isGatewaySpec, isStandaloneLock, lockLineOf, MERCURY_GATEWAYS, VERKADA_GATEWAYS, VERKADA_WIRELESS_LOCKS, type GatewayProduct } from "./panel-layout/wireless.ts";
import { planScaleOf } from "./pathways.ts";
import { deviceCoverage, isWirelessLock } from "./range-resolve.ts";
import { allSheets, drawingNumber, type Sheet } from "./sheet.ts";
import { typicalCode } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";

/**
 * Where a job's wireless locks need gateways (blind test 3 job 02, gap 8: Plot placed none, and EDC's East Rockaway
 * calc counts 15 GWE hubs for 46 locks). Each lock outside every gateway's reach on its scaled Sheet goes in a group
 * with the locks near it, up to the gateway's lock count and inside its reach, and each group gets one gateway at its
 * middle. The numbers are the makers':
 *
 * - PIM400-485, AD-400 locks: 16 locks, 200 ft through normal walls (Schlage data sheet 104447).
 * - ENGAGE GWE, LE and NDE locks: 5 locks, about 30 ft (Schlage data sheet 110842).
 * - Verkada WH32, AL54 locks: 16 locks, 150 ft (Verkada AL54 End-to-End Setup Guide).
 *
 * The spot is a start: move each gateway to a corridor wall near it, inside its circle.
 */

export type PlannedGateway = { readonly sheet: string; readonly sheetId: string; readonly at: { readonly xIn: number; readonly yIn: number }; readonly model: string; readonly typical: string; readonly locks: readonly string[] };
export type GatewayPlan = { readonly placed: readonly PlannedGateway[]; readonly notes: readonly string[]; readonly panels: readonly string[] };

type Spot = { readonly device: Device; readonly x: number; readonly y: number };
const round = (n: number): number => Math.round(n * 100) / 100;
const count = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The job's own Typical for this gateway, the one its gateways use first, else the library's code. */
function gatewayTypical(doc: PlotDocument, product: GatewayProduct): string {
  const used = doc.devices.map((device) => deviceTypical(doc as never, device)).find((typical) => typical && isGatewaySpec(typical.wiring) && gatewayProductOf(typical.wiring)?.line === product.line);
  const own = used ?? doc.typicals.find((typical) => isGatewaySpec(typical.wiring) && gatewayProductOf(typical.wiring)?.line === product.line);
  return own ? typicalCode(own) : `library:${product.type}`;
}

/** Groups of locks, each inside one gateway's reach of a middle spot and no bigger than its lock count. */
function groups(spots: Spot[], reachIn: number, most: number): { center: { x: number; y: number }; members: Spot[] }[] {
  const out: { center: { x: number; y: number }; members: Spot[] }[] = [];
  let left = [...spots];
  while (left.length > 0) {
    let best: Spot[] = [];
    let seed = left[0]!;
    for (const c of left) {
      const near = left.filter((s) => Math.hypot(s.x - c.x, s.y - c.y) <= reachIn).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)).slice(0, most);
      if (near.length > best.length) {
        best = near;
        seed = c;
      }
    }
    const mid = { x: best.reduce((s, m) => s + m.x, 0) / best.length, y: best.reduce((s, m) => s + m.y, 0) / best.length };
    const center = best.every((m) => Math.hypot(m.x - mid.x, m.y - mid.y) <= reachIn) ? mid : { x: seed.x, y: seed.y };
    out.push({ center, members: best });
    left = left.filter((s) => !best.includes(s));
  }
  return out;
}

export function planGateways(doc: PlotDocument, onlySheet?: Sheet): GatewayPlan {
  const placed: PlannedGateway[] = [];
  const notes: string[] = [];
  const sheets = onlySheet ? [onlySheet] : allSheets(doc);
  for (const sheet of sheets) {
    const here = doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id);
    const locks = here.filter((device) => isWirelessLock(doc as never, device) && !isStandaloneLock(deviceTypical(doc as never, device)?.wiring));
    if (locks.length === 0) continue;
    // The plan's scale, or a Drawing Scale typed on a Sheet with no floor plan (pathways.ts).
    const scale = planScaleOf(sheet);
    const perFt = scale && scale > 0 && Number.isFinite(scale) ? scale * 12 : null;
    if (!perFt) {
      notes.push(`${drawingNumber(sheet.id)} has ${locks.length} wireless locks and no Drawing Scale, so Plot cannot measure their reach. Set its scale first.`);
      continue;
    }
    const gateways = here.flatMap((device) => {
      const coverage = deviceCoverage(doc as never, device);
      const line = gatewayProductOf(deviceTypical(doc as never, device)?.wiring)?.line ?? null;
      return coverage?.role === "gateway" && coverage.reachFt > 0 && device.placement.kind === "placed" ? [{ x: device.placement.xIn, y: device.placement.yIn, reachIn: coverage.reachFt * perFt, line }] : [];
    });
    const byLine = new Map<GatewayProduct, Spot[]>();
    for (const lock of locks) {
      if (lock.placement.kind !== "placed") continue;
      const line = lockLineOf(deviceTypical(doc as never, lock)?.wiring);
      const product = gatewayForLine(line);
      if (!product?.locks || !product.reachFt) {
        notes.push(`${lock.name}: Plot does not know which gateway its lock talks to. Place one by hand.`);
        continue;
      }
      const { xIn: x, yIn: y } = lock.placement;
      // A gateway of another radio does not serve it: an ENGAGE lock never pairs with a PIM.
      if (gateways.some((g) => (g.line === null || g.line === line) && Math.hypot(g.x - x, g.y - y) <= g.reachIn)) continue;
      byLine.set(product, [...(byLine.get(product) ?? []), { device: lock, x, y }]);
    }
    for (const [product, spots] of byLine) {
      const typical = gatewayTypical(doc, product);
      for (const group of groups(spots, product.reachFt! * perFt, product.locks!)) {
        placed.push({ sheet: drawingNumber(sheet.id), sheetId: sheet.id, at: { xIn: round(group.center.x), yIn: round(group.center.y - 0.3) }, model: product.name, typical, locks: group.members.map((m) => m.device.name) });
      }
    }
  }
  return { placed, notes, panels: panelRoom(doc, placed.length) };
}

/** What the panels take: a Verkada controller 4 gateways and 16 locks, a Mercury reader port 8 gateways. */
function panelRoom(doc: PlotDocument, more: number): string[] {
  let job: ReturnType<typeof panelJob>;
  try {
    job = panelJob(doc as never);
  } catch {
    return [];
  }
  const out: string[] = [];
  const gateways = job.builds.reduce((s, build) => s + build.landings.filter((l) => l.pimBus !== undefined).length, 0) + more;
  const locks = doc.devices.filter((device) => device.placement.kind === "placed" && isWirelessLock(doc as never, device)).length;
  const families = new Set(job.builds.map((build) => build.family));
  if (families.has("verkada")) out.push(`Verkada: each AC12 or AC42 takes ${VERKADA_GATEWAYS} gateways and ${VERKADA_WIRELESS_LOCKS} wireless locks (Verkada AD Series setup), so ${count(gateways, "gateway")} ${gateways === 1 ? "needs" : "need"} at least ${count(Math.max(Math.ceil(gateways / VERKADA_GATEWAYS), Math.ceil(locks / VERKADA_WIRELESS_LOCKS)), "controller")}.`);
  if (families.has("mercury") || families.has("ipro")) out.push(`Mercury: each reader port takes ${MERCURY_GATEWAYS} gateways (LP1502 data sheet), so ${count(gateways, "gateway")} ${gateways === 1 ? "needs" : "need"} at least ${count(Math.ceil(gateways / MERCURY_GATEWAYS), "reader port")}.`);
  return out;
}
