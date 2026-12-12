import { cableTypeByCode, onDemandCableTypes, type CableType } from "../cable-types.ts";
import type { Device } from "../device.ts";
import { TURNSTILE_LANE_ROW } from "./bom-turnstile.ts";
import { deviceHomeFeet } from "./route-estimate.ts";
import { blockOf, locationOf, sheetOf, typicalOf, type SetRow, type SetScheduleHost } from "./table.ts";

/**
 * The cables of a bank of turnstile lanes that T1's own wiring does not carry, on the Cable Schedule, as Schneider's
 * 550 Madison turnstile system diagram lists them for each pedestal (SEC-T01, p.73, "Cables to Master PED 1", "Cables to
 * Master PED 2-5", "Cables to PED 6"):
 *
 * - "Turnstile Control Cable", 16C#22, from the "Push Button Controller" at the "1st Floor Lobby Desk" to each master
 *   pedestal ("(5) 16C#22"). It lands on the maker's desk control card in that lane (SEC-T04 p.76, "Typical Gunnebo DTC
 *   and Access Card Terminations (Per Turnstile Lane)": "To Desktop Pushbutton Controller at Lobby Desk, 16C#22AWG").
 * - "Power Cable for PED (Max 75 feet)", 3C#12, from its turnstile power supply in the security room, one supply for two
 *   masters ("Turnstile Power Supply 1 (PED 1 and 2)").
 * - "Manufacturer Supplied Cables", 12C#24, 2C#18 and 4C#22, from each pedestal to the next ("Adjacent Turnstiles"),
 *   "(Cables by turnstile manufacturer)", in the 1 1/4 in. conduit the maker recommends.
 *
 * The panel's own link to each lane (readers, valid outputs, fire alarm, general alarm) is T1's wiring, a cable each, as
 * SEC-T01's table has it: Schneider runs no RS-485 or RS-232 line from the panel to a pedestal. A lane alone keeps its
 * Typical's cables only (blind test set 6 job 04 round 6 gap 10: the bank's control cables were bought, never listed).
 */

export const TURNSTILE_HEADING = "Turnstile Bank";

/** The lanes standing side by side on each Sheet, in tag order: each Sheet's lanes are one bank (bom-turnstile.ts). */
export function turnstileBanks(host: SetScheduleHost): Device[][] {
  const banks = new Map<string, Device[]>();
  for (const device of host.devices) {
    if (device.placement.kind !== "placed") continue;
    if (!(typicalOf(host, device)?.parts ?? []).some((row) => TURNSTILE_LANE_ROW.test(row.description))) continue;
    banks.set(device.placement.sheetId, [...(banks.get(device.placement.sheetId) ?? []), device]);
  }
  return [...banks.values()].map((lanes) => lanes.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })));
}

/** The desk the push button controller sits at: the desk station nearest the bank's first lane, on its Sheet. */
function deskOf(host: SetScheduleHost, lane: Device): Device | null {
  const at = lane.placement;
  if (at.kind !== "placed") return null;
  let best: { device: Device; d: number } | null = null;
  for (const device of host.devices) {
    const there = device.placement;
    if (there.kind !== "placed" || there.sheetId !== at.sheetId || blockOf(host, device)?.figure !== "deskStation") continue;
    const d = Math.hypot(there.xIn - at.xIn, there.yIn - at.yIn);
    if (!best || d < best.d) best = { device, d };
  }
  return best?.device ?? null;
}

/** The maker's longest pedestal power cable: "Power Cable for PED (Max 75 feet)" (SEC-T01 p.73). */
export const POWER_MAX_FT = 75;

/**
 * Where a power supply stands, and its run: in the lane's closet when the lane's own run is in the maker's reach, else at
 * the desk whose push button controller the control cable runs to, when that is in reach (fixes 110, blind test 6 job 04:
 * Madison's lanes measure 115 to 130 ft to their closet, and its lobby desk 35 to 50 ft). The desk already takes 120 VAC
 * for the controller's 24 VDC plug-in supply (SEC-T01, p73), and Gunnebo feeds each master pedestal from a dedicated
 * mains line it asks the client to bring to it (SpeedStile FP operating manual: "three core, earthed", a breaker and a
 * lockable disconnect upstream). Neither in reach: within the maker's reach of the pedestal, placed in the field.
 *
 * One supply feeds two masters ("Turnstile Power Supply 1 (PED 1 and 2)"), so the pair's lanes share one spot: the closet
 * when both lanes reach it, else the desk when both reach that, else the field (tester report #644: lane 1 at the closet
 * and lane 2 at the desk named one supply in two rooms).
 */
type SupplySpot = "closet" | "desk" | "field";
type DeskReach = { where: string; tag: string; feet: number | null };

function supplySpot(pair: readonly { own: LaneRun | undefined; desk: DeskReach | null }[]): SupplySpot {
  const closets = new Set(pair.map(({ own }) => own?.closet));
  if (closets.size === 1 && pair.every(({ own }) => own && inReach(own))) return "closet";
  if (pair.every(({ desk }) => desk && desk.feet !== null && desk.feet <= POWER_MAX_FT)) return "desk";
  return "field";
}

function powerRun(spot: SupplySpot, own: LaneRun | undefined, desk: DeskReach | null): { end: string; pathway: string; length: string; feet: number | null } {
  if (spot === "closet" && own) return { end: own.closet, pathway: own.pathway, length: own.length, feet: feetOf(own.length) };
  if (spot === "desk" && desk && desk.feet !== null) return { end: desk.where, pathway: `Estimate: to the desk at ${desk.tag}`, length: `${desk.feet} ft`, feet: desk.feet };
  return { end: `Within ${POWER_MAX_FT} ft of the pedestal, verify in field`, pathway: "", length: "TBD", feet: null };
}

const feetOf = (length: string): number | null => {
  const feet = Number(/(\d+)\s*ft/.exec(length)?.[1] ?? NaN);
  return Number.isFinite(feet) ? feet : null;
};

/** The lane's own run is no longer than the power cable may be. */
function inReach(own: LaneRun): boolean {
  const feet = feetOf(own.length);
  return feet !== null && feet <= POWER_MAX_FT;
}

/** The control and power cables' codes: the job's own Cable Types, else Plot's (cable-types.ts). */
export const CONTROL_CODE = "D5";
export const POWER_CODE = "F2";

/**
 * The Cable Type a turnstile code stands for: the job's, when it has the code for the same cable, else Plot's own. Null
 * when the job uses the code for another cable: the row then prints no code, as before.
 */
export function turnstileCableType(host: Pick<SetScheduleHost, "cableTypes">, code: string): CableType | null {
  const seed = onDemandCableTypes().find((type) => type.code === code) ?? null;
  const own = cableTypeByCode(host.cableTypes ?? [], code);
  if (!own || !seed) return own ?? seed;
  const plain = (text: string) => text.replace(/\s+/g, "").toUpperCase();
  return plain(own.description) === plain(seed.description) ? own : null;
}

/** A lane's own cable, as the Cable Schedule lists it: its tag, closet, length and pathway. */
export type LaneRun = { readonly tag: string; readonly closet: string; readonly length: string; readonly pathway: string };

/** One bank cable we buy: its code and measured feet (null: not measured). */
export type TurnstileBuy = { readonly code: string; readonly feet: number | null; readonly laneId: string };

/**
 * The bank's rows, and the coded cables among them for the Bill of Materials. `runsOf` gives each lane's own cables (the
 * first one sets the tags' numbers and the power cable's closet, length and pathway). Banks of one lane give none.
 */
export function turnstileBank(host: SetScheduleHost, runsOf: (device: Device) => readonly LaneRun[]): { rows: SetRow[]; buys: TurnstileBuy[] } {
  const rows: SetRow[] = [];
  const buys: TurnstileBuy[] = [];
  const control = turnstileCableType(host, CONTROL_CODE) ? CONTROL_CODE : "";
  const power = turnstileCableType(host, POWER_CODE) ? POWER_CODE : "";
  let supply = 0;
  for (const lanes of turnstileBanks(host)) {
    if (lanes.length < 2) continue;
    const desk = deskOf(host, lanes[0]!);
    const deskWhere = desk ? (locationOf(desk, host).split(",")[0] ?? "").trim() || "Desk" : "Desk, verify in field";
    const reach = lanes.map((lane) => {
      const deskFeet = desk ? (deviceHomeFeet(host as never, lane, desk)?.feet ?? null) : null;
      return { own: runsOf(lane)[0], deskFeet, desk: desk ? { where: deskWhere, tag: desk.name, feet: deskFeet } : null };
    });
    lanes.forEach((lane, i) => {
      const { own, deskFeet } = reach[i]!;
      const number = own?.tag.replace(/^[^-]*-/, "") || lane.name;
      const where = locationOf(lane, host);
      const page = sheetOf(lane);
      const first = i - (i % 2);
      const supplyAt = powerRun(supplySpot(reach.slice(first, first + 2)), own, reach[i]!.desk);
      if (i % 2 === 0) supply += 1;
      const next = lanes[i + 1];
      const locked = { locked: ["tag", "location", "length"] };
      rows.push(
        { deviceIds: [], cells: [`TSC-${number}`, control, "Turnstile Control Cable, 16 conductor 22 AWG", lane.name, where, deskWhere, "Turnstile Push Button Controller", "", deskFeet != null ? `Estimate: to the desk at ${desk!.name}` : "", deskFeet != null ? `${deskFeet} ft` : "TBD", "", page], ...locked },
        { deviceIds: [], cells: [`TSP-${number}`, power, `Turnstile Power Cable, 3 conductor 12 AWG, ${POWER_MAX_FT} ft at most`, lane.name, where, supplyAt.end, `Turnstile Power Supply ${supply}`, "", supplyAt.pathway, supplyAt.length, "", page], ...locked },
        { deviceIds: [], cells: [`TSI-${number}`, "", "Pedestal Interconnect, 12C#24, 2C#18 and 4C#22 (by turnstile maker)", lane.name, where, next ? locationOf(next, host) : where, next ? `${next.name} pedestal` : "End pedestal", "", "1 1/4 in. conduit, as the turnstile maker advises", "", "", page], ...locked },
      );
      if (control) buys.push({ code: control, feet: deskFeet, laneId: lane.id });
      if (power) buys.push({ code: power, feet: supplyAt.feet, laneId: lane.id });
    });
  }
  return { rows, buys };
}

/** The bank's rows on the Cable Schedule (turnstileBank). */
export function turnstileBankCableRows(host: SetScheduleHost, runsOf: (device: Device) => readonly LaneRun[]): SetRow[] {
  return turnstileBank(host, runsOf).rows;
}
