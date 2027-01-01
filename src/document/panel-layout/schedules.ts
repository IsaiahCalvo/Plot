import { floorText } from "../floor-label.ts";
import { deviceField } from "../device.ts";
import { fireAlarmWords, releasesOnFire } from "../typical-gen/lock-fail.ts";
import { wetLockVolts, type Landing, type PanelBuild, type PlacedSupply } from "./build.ts";
import { wetFamily } from "./catalog.ts";
import type { Table } from "./draw-kit.ts";
import { rowKeys } from "../tables/spec.ts";
import { boardName, distributionName, supplyBoardsInUse, verkadaBoxTag } from "./names.ts";
import { lockText } from "./draw-tables.ts";
import { HUB_CLOSET_BATTERY, HUB_CLOSET_PART, hubClosetBoxes } from "./gateway-supply.ts";
import { ALTRONIX_LOCK_24 } from "./catalog.ts";

/**
 * Section H01 as Schneider prints it (SE-011 SEC-H01 and H02, Columbia and
 * Galaxy SEC-I): one row per board, then one per power supply board, then one
 * per distribution board. Fire alarm tie-in and the DIP switch and jumper
 * settings come from the makers' guides (docs/reference/products/
 * closet-gear-sources.md): the Altronix ACM8's SW1 to SW8 (OFF = the output
 * drops on a fire alarm), the supply boards' SW1 voltage switch, Verkada's
 * FAI, LifeSafety's FAI on the FPO, the MR52's address switches S1 to S5.
 */

/** The Typical Wiring Detail for the doors landing on one board or supply: "A1 (L01)". */
export type DetailOf = (build: PanelBuild, landings: readonly PanelBuild["landings"][number][]) => string;

const where = (b: PanelBuild) => b.panel.room || `${floorText(b.panel.device.buildingFloor)} closet`;
/** A supply in its own box is its own enclosure, named as its tag, the same as the wall and G01. */
const enclosureOf = (b: PanelBuild, s: PlacedSupply) => (s.outside ? s.enclosureTag ?? s.tag : b.panel.tag);
/** Floor fallback written as the wall field names a closet it found by floor ("Floor 1 closet"). */

/** "1 (S1 ON)", "3 (S1, S2 ON)", "0 (all OFF)". */
export function addressText(address: number, switches: number): string {
  const on = Array.from({ length: switches }, (_, k) => k).filter((k) => address & (1 << k)).map((k) => `S${k + 1}`);
  return `${address} (${on.length ? `${on.join(", ")} ON` : "all OFF"})`;
}

export const BOARD_HEAD = ["Location", "Enclosure Name", "Access Control Board Name", "Part Number", "Typical Wiring Detail", "Powered By", "Power From Output", "Board Address", "Notes"] as const;

export function boardRows(builds: readonly PanelBuild[], detail: DetailOf): string[][] {
  return builds.flatMap((b) => {
    let address = b.addressFrom ?? 0;
    const outputs = new Map<string, number>();
    return b.boards.map((x) => {
      const p = x.product;
      // With two board supplies, each board names the one that feeds it, and counts its own outputs (bughunt 15).
      // A lock supply that powers the boards too (the MaxFit) feeds them from its fused outputs when no board supply stands beside it.
      const boardPower = b.supplies.find((s) => s.role === "board" && (!s.feeds || s.feeds.includes(x.position))) ?? b.supplies.find((s) => s.role === "board") ?? b.supplies.find((s) => s.role === "lock" && s.product.boardsToo);
      const key = boardPower?.tag ?? "";
      if (!wetFamily(b.family) && !p.module) outputs.set(key, (outputs.get(key) ?? 0) + 1);
      const output = outputs.get(key) ?? 0;
      const builtIn = wetFamily(b.family);
      // An AC12 runs on PoE from its switch port, with no supply of its own to plug in (bughunt 28).
      const powered = builtIn ? (p.inputWords?.startsWith("PoE") ? p.inputWords : "Built-in supply, 120 VAC") : x.product.module ? boardName(b, b.boards.find((o) => o.position === x.position && !o.product.module)!) : boardPower ? (boardPower.product.distribution && boardPower.role === "board" ? distributionName(boardPower.tag) : boardPower.tag) : "";
      const addr = p.addressSwitches ? addressText(++address, p.addressSwitches) : /M2150-\dDC$/.test(p.model) ? "5 (link center and right pins)" : "N/A";
      // A wireless lock hub on the board's bus is a hub, not a door; its locks are the doors (blind test 5 job 02 round 8:
      // ACP-1-01's notes read "3 doors" for 3 hubs and 4 locks).
      const mine = b.landings.filter((l) => l.board === x);
      const hubs = mine.filter((l) => l.door.gateway);
      const ports = mine.length - hubs.length;
      const ids = new Set(hubs.map((l) => l.door.id));
      const locks = b.wireless.filter((w) => ids.has(w.gateway.id)).length;
      const radio = hubs.length ? `${hubs.length} ${hubs.length === 1 ? "hub" : "hubs"}${locks ? `, ${locks} wireless ${locks === 1 ? "door" : "doors"}` : ""}` : "";
      const jumpers = p.model.endsWith("LP1502") ? "J7 PASS (12 VDC in); J5 EOL on (bus end)" : p.model.endsWith("MR52") ? "J1 PT (12 VDC in); J4 EOL on only at the bus's last unit" : "";
      const notes = [p.module ? "Mounted on the controller" : "", jumpers, ports ? `${ports} ${p.portWord === "Input" ? (ports === 1 ? "door monitor point" : "door monitor points") : ports === 1 ? "door" : "doors"}` : "", radio].filter(Boolean).join(". ");
      return [where(b), builtIn ? verkadaBoxTag(b, x) : b.panel.tag, boardName(b, x), `${p.maker} ${p.orderAs ?? p.model}`, detail(b, b.landings.filter((l) => l.board === x)), powered, builtIn || p.module ? "N/A" : String(output), addr, notes];
    });
  });
}

/** Does this door's lock let go on a fire alarm? What was typed in Unlock on FA wins; else its Typical (lock-fail.ts). */
function dropsOnFire(l: Landing): boolean {
  const typed = l.door.members.map((m) => deviceField(m, "fireRelease").trim()).find(Boolean);
  if (typed) return /^y/i.test(typed);
  const spec = l.door.wiring;
  return spec ? releasesOnFire(spec.parts, spec.cables, l.door.typical?.operation.fireAlarm || fireAlarmWords(spec)) : false;
}

/** "SW1-SW3, SW5": runs of switch numbers. */
function switchRuns(nums: readonly number[]): string {
  const runs: [number, number][] = [];
  for (const n of nums) {
    const last = runs.at(-1);
    if (last && n === last[1] + 1) last[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([a, z]) => (a === z ? `SW${a}` : `SW${a}-SW${z}`)).join(", ");
}

/**
 * The ACM8 output switches: OFF for every output whose lock lets go on a fire alarm (the door's
 * Unlock on FA, as I01 prints it), ON for the rest. A fail-secure lock that stays locked stays ON
 * (UI audit 12; it used to drop every output a lock landed on).
 */
function acmSwitches(b: PanelBuild, s: PlacedSupply): string {
  const used = b.landings.filter((l) => l.lockOutput?.supply === s && dropsOnFire(l)).map((l) => l.lockOutput!.output).sort((x, y) => x - y);
  if (used.length === 0) return "SW1-SW8 ON (no output follows the fire alarm)";
  return `${switchRuns(used)} OFF (drop on fire alarm)${used.length < 8 ? ", rest ON" : ""}; FACP jumper intact (dry contact)`;
}

/**
 * A supply whose size or rating is not from a published sheet in the repo. Only AMAG's has no sheet at all; the
 * note said so on every such supply, an Altronix kit on an i-PRO job among them (content check, Manchester HS,
 * 2026-11-10).
 */
export function supplyCheckNote(p: { readonly maker: string; readonly check?: boolean }): string {
  if (!p.check) return "";
  if (p.maker === "AMAG") return "AMAG publishes no rating sheet for this supply";
  return `Verify ratings against ${p.maker ? `the ${p.maker}` : "the maker's"} data sheet`;
}

/**
 * A Verkada board's door voltage switches: 12VDC, but None on a door whose relay only triggers a supply of its own
 * (exit device or lock supply at the door) or opens a door operator: "Door voltage switches: 12VDC; Doors 4, 6: None (dry)" (KAL-699 gap 4;
 * Verkada AC62 guide: set the switch to None for a dry contact). G01 said 12VDC for every door.
 */
export function voltageSwitches(landings: readonly Landing[]): string {
  // A door whose relay triggers a lock supply output beside the controller is dry too (A44: Verkada's AC42 guide sets
  // None for a dry contact; EDC's Norwood modular building, "AC43/TD53 dry relays trigger one Altronix lock output").
  const ports = (some: readonly Landing[]): string => {
    const list = some.map((l) => l.port).sort((a, z) => a - z);
    return `${list.length === 1 ? "Door" : "Doors"} ${list.join(", ")}`;
  };
  const isDry = (l: Landing): boolean => /\(dry\)/.test(lockText(l)) || (!!l.lockOutput && l.board?.product.maker === "Verkada");
  const dry = landings.filter(isDry);
  // A lock that takes only 24 VDC has its switch at 24VDC (build.ts wetLockVolts).
  const locked = landings.filter((l) => !isDry(l) && /\(wet\)/.test(lockText(l)));
  const at24 = locked.filter((l) => wetLockVolts(l.door) === 24);
  const all24 = at24.length > 0 && at24.length === locked.length;
  return [
    `Door voltage switches: ${all24 ? 24 : 12}VDC`,
    ...(at24.length > 0 && !all24 ? [`${ports(at24)}: 24VDC`] : []),
    ...(dry.length > 0 ? [`${ports(dry)}: None (dry)`] : []),
  ].join("; ");
}

export const SUPPLY_HEAD = ["Location", "Enclosure Name", "Power Supply Board Name", "Part Number", "Typical Wiring Detail", "Output Voltage", "Fire Alarm Tie-In", "Dip Switch & Jumper Settings", "Notes"] as const;

export function supplyRows(builds: readonly PanelBuild[], detail: DetailOf): string[][] {
  return builds.flatMap((b) => {
    const own = wetFamily(b.family)
      ? b.boards.map((x) => {
        const fai = x.product.fai;
        const mine = b.landings.filter((l) => l.board === x);
        // A job with no fire alarm tie-in (every door a takeover, or `job fire-alarm no`) marks no board Yes: H01's
        // notes say "This job adds no fire alarm tie-in" (KAL-699 gap 17; Mt Holly G01 still said Yes on all 9 boards).
        const fire = b.noFireTie ? "No" : fai ? "Yes" : "No";
        const note = b.noFireTie || fai ? "" : x.product.model === "AC41" ? "No FAI: power fire alarm locks from a lock power supply" : "No FAI: put the fire alarm relay's NC in series with the lock";
        return [where(b), verkadaBoxTag(b, x), `${boardName(b, x)} (built in)`, `${x.product.maker} ${x.product.model}`, detail(b, mine), "12", fire, voltageSwitches(mine), note];
      })
      : [];
    const rows = b.supplies.map((s) => {
      const p = s.product;
      const enclosure = enclosureOf(b, s);
      const fa = b.noFireTie ? "No" : p.fai ? "Yes" : p.distribution?.fai ? `No (on ${p.distribution.model})` : "No";
      return [where(b), enclosure, s.tag, `${p.maker} ${p.board ?? p.model}`, detail(b, []), "12", fa, p.voltageSetting ?? "N/A", supplyCheckNote(p)];
    });
    return [...own, ...rows];
  });
}

/**
 * Each closet's hub supply (gateway-supply.ts hubClosetBoxes) as a Power Supply Board Schedule row, with the panel it is
 * filed under: the AL600ULACMCB the BOM buys and H01's Power Budget places had no row here or on G01 (blind test set 5
 * job 02 round 6). It feeds hubs, not locks, so it takes no fire alarm tie-in.
 */
export function hubSupplyBoardRows(builds: readonly PanelBuild[], detail: DetailOf): { readonly row: string[]; readonly panel: PanelBuild }[] {
  return hubClosetBoxes(builds).map((box) => {
    const hubs = box.feeds.length === 1 ? "1 hub" : `${box.feeds.length} hubs`;
    const note = `Feeds ${hubs}, one on each output. Battery: ${HUB_CLOSET_BATTERY.maker} ${HUB_CLOSET_BATTERY.model}, 12 V ${HUB_CLOSET_BATTERY.ah} Ah`;
    // The kit the BOM buys (AL600ULACMCB): Schneider's board schedules name the AL600ULXB board with the ACM8CB on a row
    // of its own (Columbia SEC-J07), and the hub supply has no distribution row, so the board name alone left the ACM8CB
    // out (KAL-612 fixes 158, owner OK 2026-12-02 to change kal612-fixes-82).
    const board = `${ALTRONIX_LOCK_24.maker} ${HUB_CLOSET_PART}`;
    return { row: [where(box.panel), box.name, box.name.replace(/^Hub Supply/, "Hub Power"), board, detail(box.panel, box.feeds), "12", "No", "SW1 ON (12 VDC)", note], panel: box.panel };
  });
}

export const DISTRIBUTION_HEAD = ["Location", "Enclosure Name", "Power Distribution Board Name", "Part Number", "Typical Wiring Detail", "Powered By", "Fire Alarm Tie-In", "Dip Switch & Jumper Settings", "Notes"] as const;

export function distributionRows(builds: readonly PanelBuild[], detail: DetailOf): string[][] {
  return builds.flatMap((b) =>
    // One row a board: an FPO250's two M8s are PDB1 and PDB2, as Schneider's Galaxy J04 lists them (p. 26).
    // The second M8 only once a lock lands on it: an FPO250-M8 carries one (names.ts boardsInUse).
    b.supplies.filter((s) => s.product.distribution).flatMap((s) => Array.from({ length: supplyBoardsInUse(b, s) }, (_, i) => {
      const d = s.product.distribution!;
      const enclosure = enclosureOf(b, s);
      const settings = d.model === "ACM8" ? acmSwitches(b, s) : /^M8/.test(d.model) ? "Zones set in NetLink: FAI on each lock zone" : "N/A";
      return [where(b), enclosure, distributionName(s.tag, i + 1), `${s.product.maker} ${d.model}`, detail(b, []), s.tag, d.fai && !b.noFireTie ? "Yes" : "No", settings, ""];
    })),
  );
}

/** Each H01 table's columns as the Board grid's keys (tables/board.ts), in print order. */
export const BOARD_KEYS = ["location", "enclosure", "name", "part", "detail", "poweredBy", "output", "address", "notes"] as const;
export const SUPPLY_KEYS = ["location", "enclosure", "name", "part", "detail", "voltage", "fire", "settings", "notes"] as const;
export const DISTRIBUTION_KEYS = ["location", "enclosure", "name", "part", "detail", "poweredBy", "fire", "settings", "notes"] as const;

type RowsOf = (builds: readonly PanelBuild[], detail: DetailOf) => string[][];

/** Each row's panel, one build at a time, as the Board grid reads them. */
function panelsOf(builds: readonly PanelBuild[], detail: DetailOf, rows: RowsOf): string[][] {
  return builds.flatMap((build) => rows([build], detail).map(() => [build.panel.device.id]));
}

/** The three H01 tables, Schneider's order. */
export function h01Tables(builds: readonly PanelBuild[], detail: DetailOf): Table[] {
  // A job with no distribution board (every Verkada job) leaves its table out
  // rather than printing an empty header row (bughunt 4).
  const distribution = distributionRows(builds, detail);
  const hubs = hubSupplyBoardRows(builds, detail);
  const supply = [...supplyRows(builds, detail), ...hubs.map((one) => one.row)];
  const board = boardRows(builds, detail);
  const fireCol = SUPPLY_HEAD.indexOf("Fire Alarm Tie-In");
  // An ACM8 marked Yes takes the relay too (Sample School: every supply "No (on ACM8)", the ACM8s Yes).
  const distFire = DISTRIBUTION_HEAD.indexOf("Fire Alarm Tie-In");
  const foot = supply.some((row) => row[fireCol] === "Yes") || distribution.some((row) => row[distFire] === "Yes") ? "Fire Alarm Tie-In: wire the fire alarm relay (by others) as a dry contact to each board marked Yes." : undefined;
  // The Board grid's row keys, as tables/board.ts makes them: by board name, the three tables in a row.
  const keys = rowKeys([...board, ...supply, ...distribution].map((row) => ({ first: `board:${row[2] ?? ""}` })));
  const cells = (from: number, count: number, names: readonly string[], rows: RowsOf, more: string[][] = []) => ({ kind: "board", keys: names, rows: keys.slice(from, from + count), devices: [...panelsOf(builds, detail, rows), ...more] });
  return [
    { title: "Access Control System Board Schedule", head: [...BOARD_HEAD], rows: board, tableRef: "table:board", cells: cells(0, board.length, BOARD_KEYS, boardRows) },
    { title: "Power Supply Board Schedule", head: [...SUPPLY_HEAD], rows: supply, ...(foot ? { foot } : {}), tableRef: "table:board", cells: cells(board.length, supply.length, SUPPLY_KEYS, supplyRows, hubs.map((one) => [one.panel.panel.device.id])) },
    ...(distribution.length > 0 ? [{ title: "Power Distribution Board Schedule", head: [...DISTRIBUTION_HEAD], rows: distribution, tableRef: "table:board", cells: cells(board.length + supply.length, distribution.length, DISTRIBUTION_KEYS, distributionRows) }] : []),
  ];
}
