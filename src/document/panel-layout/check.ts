import { readerSwapOnly } from "../door-takeover.ts";
import { withCatalogRoles } from "../circuit/catalog.ts";
import { checkCircuit } from "../circuit/check.ts";
import { portFeeds } from "../circuit/check-rules.ts";
import { deriveHomeRoles } from "../circuit/homes.ts";
import { buildNetlist } from "../circuit/netlist.ts";
import { switchStates } from "../circuit/walk.ts";
import { isLockCable } from "../typical-gen/lock-home.ts";
import { drawOf } from "../part-ratings.ts";
import type { CableSpec, PartSpec, TypicalSpec } from "../typical-gen/types.ts";
import { ESTIMATE_MA, mAText, powerBudget, supplyLimitMa } from "./budget.ts";
import { wetLockVolts, type Landing, type PanelBuild } from "./build.ts";
import { isIntercomDoor } from "./doors.ts";
import { MERCURY_1501_ADDRESSES, MERCURY_CONTROLLER, MERCURY_ENCLOSURE_BOARDS, supplyVolts } from "./catalog.ts";
import { namesListed } from "./hub-groups.ts";
import { gatewayModel, gatewayProductOf, hasPim, MERCURY_ADDRESSES, MERCURY_GATEWAYS, VERKADA_GATEWAYS, VERKADA_NO_WIRELESS } from "./wireless.ts";

/**
 * The circuit checker run over the panel side. A door typical checks its own
 * circuit against "To Access Control Panel"; here each home run lands on the
 * real board port, lock output and supply the panel layout gave it, so Plot
 * also finds what only the panel can show: a terminal the board does not
 * have, a shared AUX output that four doors overload together, a lock
 * output or supply asked for more than it gives, a door with no port left.
 */

export interface PanelFinding {
  readonly panel: string;
  /** The ACP Device the finding is about: two buildings can each have an ACP-1-01 (blind test set 10 job 02 round 2 bug 2). */
  readonly panelId?: string;
  readonly door?: string;
  /** The Device Issue's Show me picks on the plan. */
  readonly deviceId?: string;
  readonly kind: "port" | "landing" | "overload" | "volts" | "budget" | "boards";
  readonly text: string;
}

const LOCKS = new Set(["strike", "lock", "maglock", "exitDevice"]);
const READER_POWER = new Set(["+", "VO"]);
const AUX = /AUX/i;
/** The board's shared 12 V outputs: every door on the board adds to them. */
const SHARED_AUX = /^12V AUX2? output$/;

/** The door's typical with its home ends on this panel's real ports and ratings. */
export function landedSpec(spec: TypicalSpec, landing: Landing, tag: string): TypicalSpec {
  const board = landing.board?.product;
  const port = landing.aux ? "AUX" : `${board?.portWord ?? "Door"} ${landing.port}`;
  const parts: PartSpec[] = spec.parts.map((p) => (LOCKS.has(p.kind) && p.drawMa === undefined && !drawOf(p) && ESTIMATE_MA[p.kind] ? { ...p, drawMa: ESTIMATE_MA[p.kind] } : p));
  const cables = spec.cables.map((c): CableSpec => {
    if (!c.home || c.plugTo) return c;
    const lock = isLockCable(spec, c);
    if (lock && landing.lockOutput) {
      const { supply, output } = landing.lockOutput;
      const volts = supplyVolts(supply.product);
      const rating = { port: `${supply.product.outputWord} ${output}`, mA: supply.product.outputAmps * 1000, ...(volts ? { volts } : {}) };
      return { ...c, home: `To ${supply.tag}`, homeRatings: Object.fromEntries(c.conductors.filter((k) => /red/i.test(k.color)).map((k) => [k.color, rating])) };
    }
    if (!board || /lock power/i.test(c.home)) return c;
    const ratings: NonNullable<CableSpec["homeRatings"]> = {};
    for (const k of c.conductors) {
      const at = c.homeTerminals?.[k.color];
      const moved = at && AUX.test(at) && /\+/.test(at) ? landing.rexPower : undefined;
      if (moved === "reader") ratings[k.color] = { port: `${port} reader port`, mA: board.readerMa };
      else if (moved === "aux2") ratings[k.color] = { port: "12V AUX2 output", mA: board.auxMa ?? 0 };
      else if (at && READER_POWER.has(at)) ratings[k.color] = { port: `${port} reader port`, mA: board.readerMa };
      else if (at && AUX.test(at) && /\+/.test(at) && board.auxMa) ratings[k.color] = { port: "12V AUX output", mA: board.auxMa };
      else if (lock && board.wetLockMa && /red/i.test(k.color)) {
        const at24 = board.wetLockMa24 !== undefined && wetLockVolts(landing.door) === 24;
        ratings[k.color] = { port: `${port} lock relay${at24 ? " at 24 VDC" : ""}`, mA: at24 ? board.wetLockMa24! : board.wetLockMa };
      }
    }
    return { ...c, home: `To ${tag}`, homeRatings: { ...c.homeRatings, ...ratings } };
  });
  return { ...spec, parts, cables };
}

/** Home-run landings the board does not have: a Verkada typical on a Mercury board says "A", and an MR52 has no A. */
function landingFindings(landing: Landing, tag: string): PanelFinding[] {
  const board = landing.board?.product;
  const spec = landing.door.wiring;
  // An intercom door pinned to a port (hub job 98 gap 3) homes its cables to the intercom's own inputs, not the board's.
  if (!board || !spec || isIntercomDoor(landing.door)) return [];
  const known = new Set([...board.port, ...board.shared]);
  for (const c of spec.cables) {
    // A cable that lands on a part of the door's own Typical (A65's D1 on its door station) never reaches the board.
    if (!c.homeTerminals || c.homePart || /lock power|poe|switch/i.test(c.home ?? "")) continue;
    for (const k of c.conductors) {
      const at = c.homeTerminals[k.color];
      // A man-trap interlock run (A10) lands on the paired door's relay and lock supply, named as such.
      if (!at || known.has(at) || /paired door/.test(at)) continue;
      // E2's monitor point names "a free AUX IN" and its GND, not which one: AUX IN1 or IN2 on an AC42 or AC62, AUX on an
      // AC12 (Meadowbrook, hub job 167 gap 1: every E2 point read as a wrong landing).
      if (/^(GND \()?AUX IN\)?$/.test(at) && board.shared.some((name) => /^AUX IN\d$|^AUX$/.test(name))) continue;
      const text = `Wrong landing: ${landing.door.name}'s ${c.code} ${k.color} lands on ${at}, and the ${board.maker} ${board.model} ${board.portWord.toLowerCase()} port has no ${at}. Give the door a typical made for ${board.maker} boards.`;
      return [{ panel: tag, door: landing.door.name, kind: "landing", text }];
    }
  }
  return [];
}

/** A lock on a supply output that gives other volts than it takes: a 24 V strike on a supply set to 12 V. */
function lockVoltFindings(build: PanelBuild): PanelFinding[] {
  const tag = build.panel.tag;
  const strikes = (build.intercomLocks ?? []).map((item): Landing => ({ door: item.door, board: null, port: 0, lockOutput: { supply: item.supply, output: item.output }, dryLock: true }));
  return [...build.landings, ...strikes].flatMap((landing) => {
    const spec = landing.door.wiring;
    if (!spec || !landing.lockOutput) return [];
    const supply = landing.lockOutput.supply.tag;
    return checkCircuit(landedSpec(withCatalogRoles(spec), landing, tag)).problems
      .filter((p) => p.kind === "volts" && p.text.toLowerCase().includes(supply.toLowerCase()))
      .map((p): PanelFinding => ({
        panel: tag, door: landing.door.name, kind: "volts",
        // Every output of a lock supply gives the volts the supply is set to, so another output is no way out.
        text: fixCase(p.text, supply).replace(/^Wrong volts: the /, `Wrong volts at ${landing.door.name}: `).replace("Use an output that gives", "Put it on a supply set to"),
      }));
  });
}

/** "motion sensor", "reader": the plain name of a part in a finding. */
function shortName(part: PartSpec): string {
  if (part.kind === "rex") return /motion/i.test(part.label) ? "motion sensor" : "REX";
  if (part.kind === "cardReader") return "reader";
  return part.label.toLowerCase();
}

/** A home run's words are lower case ("the acp-1-01's Door 1"): the panel's tag, and its lock supply's, go back as printed. */
const tagged = (text: string, landing: Landing, tag: string): string => {
  const supply = landing.lockOutput?.supply.tag;
  return supply ? fixCase(fixCase(text, tag), supply).replace(`the ${supply}'s`, `${supply}'s`) : fixCase(text, tag);
};
const fixCase = (text: string, tag: string): string => text.replaceAll(tag.toLowerCase(), tag);

const ORDINALS = ["second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];

/**
 * How to split a bus of too many hubs by where they hang (hub-groups.ts), not by tag: the group holding most of the
 * panel's first hubs stays, each other group gets a controller of its own. EDC groups each closet's hubs into short
 * chains by place (South River ES design p.1: "AC12 (3) GWE-14 -> 1 -> 2"), so the words never name a tag-order tail.
 * `spare`: controllers already in the same closet with nothing on them, in the order to fill. Each group they take is
 * named on its controller with the panel assign line to paste (South River ES round 8: the words still asked for "a
 * second controller" with ACP-1-02 and ACP-1-03 already in the closet, and gave no command).
 */
function hubSplitWords(groups: readonly (readonly string[])[], first: readonly string[], tag: string, spare: readonly string[] = []): string {
  const kept = groups.map((group) => group.filter((name) => first.includes(name)).length);
  const stay = kept.indexOf(Math.max(...kept));
  const others = groups.filter((_, i) => i !== stay);
  const lead = `Split them by where they hang, so each controller runs one short chain. Keep ${namesListed(groups[stay]!)} on ${tag}; put`;
  if (spare.length === 0) {
    const moves = others.map((group, i) => `${namesListed(group)} on ${i === 0 ? "a second controller" : `a ${ORDINALS[i] ?? "further"}`}`);
    return `${lead} ${moves.join("; ")}. Add each controller in the same closet, then move its hubs with panel assign.`;
  }
  const onto = others.map((group, i) => ({ group, panel: spare[i] }));
  const fresh = onto.filter((one) => !one.panel).length;
  const moves = onto.map((one, i) => `${namesListed(one.group)} on ${one.panel ?? (i === onto.length - fresh ? "a new controller" : "another")}`);
  const add = fresh === 0 ? "" : ` Add ${fresh === 1 ? "that controller" : `those ${fresh} controllers`} in the same closet, then move ${fresh === 1 ? "its" : "their"} hubs with panel assign.`;
  const run = onto.filter((one) => one.panel).map((one) => `plot panel assign <job> ${one.group.join(" ")} --panel ${one.panel}`);
  return `${lead} ${moves.join("; ")}. Run ${run.join(", then ")}.${add}`;
}

/** A one-board Verkada controller in the build's closet that nothing lands on: it takes a group of the split hubs. */
const idleHere = (build: PanelBuild, other: PanelBuild): boolean =>
  other !== build && other.family === "verkada" && other.boards.length === 1 && other.panel.room === build.panel.room && other.landings.length === 0 && other.wireless.length === 0;

/**
 * The closet's empty controllers this panel's split takes, in tag order: a panel earlier in tag order with its own
 * split takes its share first, so two crowded panels in one closet never name the same controller.
 */
function spareControllers(build: PanelBuild, others: readonly PanelBuild[]): string[] {
  const byTag = (a: PanelBuild, b: PanelBuild) => a.panel.tag.localeCompare(b.panel.tag, undefined, { numeric: true });
  const idle = others.filter((other) => idleHere(build, other)).sort(byTag).map((other) => other.panel.tag);
  const before = others.filter((other) => other !== build && other.panel.room === build.panel.room && (other.hubGroups?.length ?? 0) > 1 && byTag(other, build) < 0);
  const taken = before.reduce((sum, other) => sum + other.hubGroups!.length - 1, 0);
  return idle.slice(taken);
}

/**
 * Wireless locks and their gateways (ruling 2026-10-03, audit 3 C1; sources in wireless.ts): a
 * Verkada AC62 or AC43 takes no PIM400-485, a PIM serves 16 locks, a Verkada controller 4 PIMs,
 * and a Mercury LP1502 counts wired doors and wireless locks together, 64 at most.
 */
function wirelessFindings(build: PanelBuild, others: readonly PanelBuild[] = []): PanelFinding[] {
  const tag = build.panel.tag;
  const gateways = build.landings.filter((l) => l.door.gateway).map((l) => l.door);
  // A C2 door draws its PIM with the lock: it lands its PIM on a reader port too (decisions audit 4).
  const pimLandings = build.landings.filter((l) => l.door.gateway || hasPim(l.door.wiring));
  if (gateways.length === 0 && build.wireless.length === 0 && pimLandings.length === 0) return [];
  const out: PanelFinding[] = [];
  const names = (list: readonly { name: string }[]) => [...new Set(list.map((d) => d.name))].join(", ");
  if (build.family === "verkada") {
    // Only the AC62 and AC43 take no PIM (ruling 2026-10-03); an AC12 or AC42 takes it with no message.
    const onWrong = pimLandings.filter((l) => VERKADA_NO_WIRELESS.test(l.board?.product.model ?? ""));
    const wrong = onWrong.length > 0 ? [onWrong[0]!.board!.product.model] : pimLandings.length === 0 ? build.boards.map((b) => b.product.model).filter((m) => VERKADA_NO_WIRELESS.test(m)) : [];
    if (wrong.length > 0) {
      const pimName = (d: { name: string; gateway?: boolean; lead: { name: string } }) => (d.gateway ? d.name : d.name === d.lead.name ? `${d.name}'s PIM` : `the PIM at door ${d.name}`);
      const list = [...new Set(onWrong.map((l) => pimName(l.door)))];
      const who = onWrong.length > 0 ? (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list[0]!) : names(build.wireless.map((w) => w.gateway));
      out.push({ panel: tag, kind: "landing", text: `No wireless locks on the ${wrong[0]}: Verkada's ${wrong[0]} does not take a Schlage ${onWrong[0] ? gatewayModel(onWrong[0].door) : "PIM400-485"}, so ${who} cannot land on ${tag}. Land the PIM on a Verkada AC12 (Reader 1) or AC42 (Door 1), or use a lock Verkada supports there.` });
    }
    // AC12 and AC42: a board's PIMs share its Door 1 RS-485, four at most (build.ts pimBusOf); the fifth warns.
    const bus = build.landings.filter((l) => l.pimBus !== undefined);
    const overBoard = build.boards.find((b) => bus.filter((l) => l.board === b).length > VERKADA_GATEWAYS);
    if (overBoard) {
      const b = overBoard.product;
      const mine = bus.filter((l) => l.board === overBoard);
      const over = mine.filter((l) => l.pimBus! > VERKADA_GATEWAYS).map((l) => l.door.name);
      const extra = over.length > 1 ? `${over.slice(0, -1).join(", ")} and ${over.at(-1)}` : over[0]!;
      const fix = build.hubGroups && build.hubGroups.length > 1 ? hubSplitWords(build.hubGroups, mine.filter((l) => l.pimBus! <= VERKADA_GATEWAYS).map((l) => l.door.name), tag, spareControllers(build, others)) : `Move ${extra} to another controller.`;
      out.push({ panel: tag, kind: "port", text: `Too many ${gatewayModel(mine[0]!.door) === "PIM400-485" ? "PIMs" : "gateways"}: ${mine.length} ${gatewayModel(mine[0]!.door)}s share ${b.model === "AC41" ? "the AUX cassette" : `${b.portWord} 1`} on ${tag}'s ${b.model}, and Verkada allows ${VERKADA_GATEWAYS}. ${fix}` });
    } else if (bus.length === 0 && gateways.length > VERKADA_GATEWAYS * Math.max(1, build.boards.length)) out.push({ panel: tag, kind: "port", text: `Too many gateways: ${gateways.length} ${gatewayModel(gateways[0]!)}s land on ${tag}. A Verkada controller takes ${VERKADA_GATEWAYS} at most. Move some to another controller.` });
  }
  // Each gateway serves its own maker's count: a PIM400-485 16 locks, an ENGAGE GWE 5 (wireless.ts).
  const per = new Map<string, { gateway: (typeof build.wireless)[number]["gateway"]; n: number }>();
  for (const w of build.wireless) per.set(w.gateway.id, { gateway: w.gateway, n: (per.get(w.gateway.id)?.n ?? 0) + 1 });
  for (const { gateway, n } of per.values()) {
    const product = gatewayProductOf(gateway.wiring);
    const most = product?.locks;
    const type = gateway.typical ? `${gateway.typical.family}${gateway.typical.number}` : product?.type || "gateway";
    if (most && n > most) out.push({ panel: tag, kind: "port", text: `Too many locks: ${n} wireless locks talk to ${gateway.name}, and a ${product!.model} serves ${most} (${product!.source}). Add another Type ${type} gateway near some of them.` });
  }
  if (build.family === "mercury" || build.family === "ipro") {
    const controller = build.boards.find((b) => MERCURY_CONTROLLER.test(b.product.model));
    const controllers = build.boards.filter((b) => MERCURY_CONTROLLER.test(b.product.model)).length || 1;
    const doors = build.landings.filter((l) => !l.door.gateway).length + build.wireless.length;
    const model = controller?.product.model.replace(/^MC-/, "") ?? "LP1502";
    const most = /1501$/.test(model) ? MERCURY_1501_ADDRESSES : MERCURY_ADDRESSES;
    if (doors > most * controllers) out.push({ panel: tag, kind: "port", text: `Too many doors: ${tag} has ${doors} doors with its wireless locks, and its ${model} manages ${most}. Split them over two panels.` });
    // Every gateway multi-drops on the controller's one RS-485 reader port, 8 at most (build.ts).
    const bus = build.landings.filter((l) => l.pimBus !== undefined);
    // Each controller in the box takes its own chain of eight (build.ts mercuryBusBoards).
    const overLandings = bus.filter((l) => l.pimBus! > MERCURY_GATEWAYS);
    if (overLandings.length > 0) {
      const board = overLandings[0]!.board;
      const port = overLandings[0]!.port || 1;
      const shared = bus.filter((l) => l.board === board && (l.port || 1) === port).length;
      const over = overLandings.map((l) => l.door.name);
      const extra = over.length > 1 ? `${over.slice(0, -1).join(", ")} and ${over.at(-1)}` : over[0]!;
      out.push({ panel: tag, kind: "port", text: `Too many gateways: ${shared} gateways share ${board?.product.portWord ?? "Reader"} ${port} on ${tag}'s ${model}, and Mercury multi-drops ${MERCURY_GATEWAYS} on one RS-485 port. Move ${extra} to the other reader port, or to another panel.` });
    }
  }
  return out;
}

/**
 * What to do about a full 12 V AUX (bughunt 20): an AC42 has the AC43 as its successor, whose reader ports
 * have room for the sensor (rex-power.ts); a board with a free door port lends its reader 12 V; else a
 * separate supply or another panel. "An unused reader port" read wrong on a full AC42.
 */
function auxFix(build: PanelBuild, position: string): string {
  const board = build.boards.find((b) => b.position === position);
  if (board?.product.model === "AC42") return "Set the panel's Model to AC43: each motion sensor then takes 12 V from its own reader port. Or power some of them from a separate 12 V supply.";
  const used = build.landings.filter((l) => l.board === board && !l.aux && (l.pimBus ?? 1) === 1).length;
  if (board && used < board.product.doors) return "Power some of them from an unused reader port or a separate 12 V supply.";
  return "Power some of them from a separate 12 V supply, or move a door to another panel.";
}

/** Door ports a panel has free: its boards' ports less the doors on them. */
export function freeDoorPorts(build: PanelBuild): number {
  const ports = build.boards.reduce((s, b) => s + b.product.doors, 0);
  const used = build.landings.filter((l) => l.board && !l.aux && (l.pimBus ?? 1) === 1).length;
  return Math.max(0, ports - used);
}

/**
 * The panel of the same system with room for the doors, so a "No port" finding can name where the door fits (bughunt
 * 22, Left 3). A panel in the same closet comes first: the doors' cables already run there. A Mercury subpanel
 * enclosure (or one with a blank Model) grows a board for each two doors up to its eight, so it has room though it
 * holds no board yet: a round 2 file with boards hidden by hand left 8 doors on no port, and the finding sent them to a
 * panel on another floor while the subpanel beside them held none (blind test 6 job 04 round 3 bug 2). Then the most
 * free door ports, nearest floor first on a tie. Null when none has room.
 */
function roomElsewhere(build: PanelBuild, others: readonly PanelBuild[]): { tag: string; free: number; grows: number; here: boolean } | null {
  const floor = build.panel.device.buildingFloor;
  const room = build.panel.room.trim().toLowerCase();
  const here = (other: PanelBuild) => !!room && other.panel.room.trim().toLowerCase() === room;
  const grows = (other: PanelBuild): number => {
    const mercury = other.family === "mercury" || other.family === "ipro";
    if (!mercury || !(other.controller || !other.panel.model.trim())) return 0;
    const counted = other.boards.filter((b) => !b.product.module && !(b.product.doors === 0 && MERCURY_CONTROLLER.test(b.product.model))).length;
    return Math.max(0, MERCURY_ENCLOSURE_BOARDS - counted) * 2;
  };
  const roomOf = (other: PanelBuild) => freeDoorPorts(other) + grows(other);
  const fits = others
    .filter((other) => other !== build && other.family === build.family && roomOf(other) > 0)
    .sort((a, b) => Number(here(b)) - Number(here(a)) || roomOf(b) - roomOf(a) || Math.abs(a.panel.device.buildingFloor - floor) - Math.abs(b.panel.device.buildingFloor - floor));
  const best = fits[0];
  return best ? { tag: best.panel.tag, free: freeDoorPorts(best), grows: grows(best), here: here(best) } : null;
}

/**
 * Boards that take a slot of their own. A plug-in module rides its board (catalog.ts `module`): the AC8/4 on an
 * M2150-8DBC, which Schneider's 550 Madison hangs alone in an MN-CAB3A (ACP-SC2-01, SEC-G01 p. 22), so it never
 * counts against the cabinet (blind test 6 job 04 bug 3: every AMAG panel failed "needs 2 boards").
 */
// A termination box module (iSTAR I/8, R/8) hangs beside the panel and takes no slot either.
const slotted = (build: PanelBuild): number => build.boards.filter((b) => !b.product.module && b.where !== "box").length;

/** Every finding for one panel. `others` is every panel on the job, so a full one can name one with room. */
export function checkPanel(build: PanelBuild, others: readonly PanelBuild[] = []): PanelFinding[] {
  const tag = build.panel.tag;
  // What his hand changes broke (slice 11): a port another door already has, a board gone, a supply Plot doesn't know.
  const hand = (build.handNotes ?? []).map((note): PanelFinding => ({ panel: tag, ...(note.door ? { door: note.door } : {}), kind: "port", text: note.text }));
  const out: PanelFinding[] = [...hand, ...wirelessFindings(build, others)];
  const lost = build.landings.filter((l) => !l.board);
  if (lost.length > 0) {
    const ports = build.boards.reduce((s, b) => s + b.product.doors, 0);
    const model = build.boards.map((b) => b.product.model).join(" and ");
    // Name the doors left out, not the ones that took the ports (bughunt 6).
    const names = lost.map((l) => l.door.name).join(", ");
    const one = lost.length === 1;
    const room = roomElsewhere(build, others);
    const set = `set ${one ? "the door's" : "their"} Panel to ${room?.tag}`;
    // Boards he hid hold no doors: showing one again lands them here (the panel's hand, slice 11).
    const hidden = build.hiddenBoards?.length ? ` Or show a board you hid: plot panel board <job> ${tag} --show ${build.hiddenBoards[0]!.position}.` : "";
    const fix = room && room.grows > 0
      ? `${room.tag}${room.here ? " in the same closet" : ""} takes up to ${room.free + room.grows} more doors: ${set}.${hidden}`
      : room
        ? `${room.tag} has ${room.free} free door port${room.free === 1 ? "" : "s"}: ${set}, or use a bigger controller.${hidden}`
        : build.family === "istar"
          // One iSTAR kit carries 16 readers; a blank ACP beside it hangs the next kit (doors.ts withIstarPeers).
          ? `Add an ACP in the same closet and leave its Model blank: Plot hangs another iSTAR kit there and moves the doors past ${ports} to it.${hidden}`
          : `Use a bigger controller, or land ${one ? "that door" : "them"} on another panel.${hidden}`;
    out.push({ panel: tag, kind: "port", text: `No port: ${lost.length} door${one ? "" : "s"} (${names}) can't land on ${tag}. Its ${model} has ${ports} door port${ports === 1 ? "" : "s"}, and other doors take ${ports === 1 ? "it" : "them"}. ${fix}` });
  }
  const enc = build.enclosure;
  // A Mercury enclosure holds eight reader boards (catalog.ts MERCURY_ENCLOSURE_BOARDS); a controller with no reader
  // port (LNL-X3300) hangs on the door and takes none of them.
  const mercury = build.family === "mercury" || build.family === "ipro";
  const counted = mercury ? build.boards.filter((b) => !b.product.module && !(b.product.doors === 0 && MERCURY_CONTROLLER.test(b.product.model))).length : build.boards.length;
  if (enc && mercury && counted > MERCURY_ENCLOSURE_BOARDS) {
    out.push({ panel: tag, kind: "boards", text: `Too many boards: ${tag} needs ${counted} boards, and one enclosure holds ${MERCURY_ENCLOSURE_BOARDS}. Add an ACP in the same closet and leave its Model blank: it runs on ${build.controller?.tag ?? tag}'s controller and takes the doors past ${MERCURY_ENCLOSURE_BOARDS} boards.` });
  } else if (enc && slotted(build) > enc.slots + enc.doorSlots) {
    out.push({ panel: tag, kind: "boards", text: `Too many boards: ${tag} needs ${slotted(build)} boards, and the ${enc.maker} ${enc.model} holds ${enc.slots + enc.doorSlots}. Split the doors over two panels.` });
  }
  const shared = new Map<string, { words: string; mA: number; fed: { door: string; part: PartSpec }[] }>();
  for (const landing of build.landings) {
    out.push(...landingFindings(landing, tag));
    const spec = landing.door.wiring;
    if (!spec || !landing.board) continue;
    const landed = landedSpec(withCatalogRoles(spec), landing, tag);
    // The typical's own overloads show in its editor; here only what the real port adds.
    const portOf = (key: string): string => (key.split("|").pop() ?? "").replace(/^(Door|Reader) \d+ /, "");
    const before = new Set(checkCircuit(spec).problems.filter((p) => p.kind === "overload").map((p) => portOf(p.key)));
    for (const p of checkCircuit(landed).problems) {
      const port = portOf(p.key);
      if (p.kind !== "overload" || before.has(port) || SHARED_AUX.test(port)) continue;
      out.push({ panel: tag, door: landing.door.name, kind: "overload", text: tagged(p.text.replace(/^Overload: /, `Overload at ${landing.door.name}: `), landing, tag) });
    }
    const net = buildNetlist(landed);
    deriveHomeRoles(net);
    // A takeover door's REX is the old one on its own power (Pinelands, hub job 161 gap 2).
    const takeover = landing.door.members.some(readerSwapOnly);
    for (const feed of portFeeds(net, switchStates(net))) {
      if (!SHARED_AUX.test(feed.port) || takeover) continue;
      const key = `${landing.board.position}|${feed.port}`;
      const entry = shared.get(key) ?? { words: `${tag} ${landing.board.product.model} (Position ${landing.board.position})'s ${feed.port}`, mA: feed.mA, fed: [] };
      entry.fed.push(...feed.fed.map((part) => ({ door: landing.door.name, part })));
      shared.set(key, entry);
    }
  }
  out.push(...lockVoltFindings(build));
  const caught = new Set<string>();
  for (const [key, entry] of shared) {
    const total = entry.fed.reduce((s, f) => s + (f.part.drawMa ?? 0), 0);
    if (total <= entry.mA) continue;
    caught.add(key);
    const who = entry.fed.map((f) => `${f.door}'s ${shortName(f.part)} (${f.part.drawMa} mA)`);
    out.push({ panel: tag, kind: "overload", text: `Overload: ${entry.words} feeds ${who.length} devices, ${mAText(total)} in all: ${who.join(", ")}. It gives ${mAText(entry.mA)} at most. ${auxFix(build, key.split("|")[0]!)}` });
  }
  for (const row of powerBudget(build)) {
    // Any shared AUX the budget finds over its rating, even where the wire trace above missed it (bughunt 20, Left 1).
    const at = /\(Position (\w+)\) 12 V (AUX2?)$/.exec(row.supply);
    const position = at ? `${at[1]}|12V ${at[2]} output` : "";
    if (row.aux && row.capacityMa !== null && row.totalMa > row.capacityMa && !caught.has(position)) {
      const who = row.loads.map((l) => `${l.door}'s ${l.what.toLowerCase()} (${mAText(l.mA)})`);
      out.push({ panel: tag, kind: "overload", text: `Overload: ${tag} ${row.supply.replace(/ 12 V (AUX2?)$/, "'s 12V $1 output")} feeds ${who.length} devices, ${mAText(row.totalMa)} in all: ${who.join(", ")}. It gives ${mAText(row.capacityMa)} at most. ${auxFix(build, at![1]!)}` });
      continue;
    }
    if (row.aux || row.capacityMa === null) continue;
    // A kit supply rated at the maker's fully loaded draw is held to that draw, not 80 percent of it (iSTAR Ultra SE).
    const fullLoad = build.supplies.some((s) => s.tag === row.supply && s.product.fullLoad);
    const limit = fullLoad ? row.capacityMa : supplyLimitMa(row.capacityMa);
    if (row.totalMa <= limit) continue;
    // Past 80 percent but within its rating: it works, but leaves no room to charge or for inrush (bughunt 16).
    if (row.totalMa <= row.capacityMa) {
      const share = Math.round((row.totalMa / row.capacityMa) * 100);
      out.push({ panel: tag, kind: "budget", text: `Over 80 percent: ${row.supply} (${row.product}) carries ${mAText(row.totalMa)} of the ${mAText(row.capacityMa)} it gives (${share} percent). Keep a supply at or under ${mAText(limit)}, so it can charge its batteries. Add a supply or move doors to another panel.` });
      continue;
    }
    out.push({ panel: tag, kind: "budget", text: `Over budget: ${row.supply} (${row.product}) feeds ${row.loads.length} loads, ${mAText(row.totalMa)} in all. It gives ${mAText(row.capacityMa)}. Add a supply or move doors to another panel.` });
  }
  return out;
}
