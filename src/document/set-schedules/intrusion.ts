import { deviceField, hasWireGuardField, type Device } from "../device.ts";
import { FIRE_INPUT_POINTS, isPopexModule, ZONE_ROLES, BOSCH_ROLE_WORDS, DSC_ROLE_WORDS, NAPCO_ROLE_WORDS, intrusionPoints, INTRUSION_ROLE_WORDS, isWiredHead, isWirelessRole, type IntrusionPoint } from "../systems/intrusion-points.ts";
import { bubbleCableText, locationOf, sheetOf, typicalText, type SetColumn, type SetScheduleHost, type SetTable } from "./table.ts";
import { deviceTypical } from "../links/resolve.ts";
import { leadPart } from "./bom.ts";
import { keptParts } from "../door-kept.ts";
import { closetsOf, closetSpotsOf } from "../links/types.ts";
import { drawingNumber } from "../sheet.ts";
import { seriesPrefix } from "../systems/host.ts";
import { deviceLeaves } from "../door-leaves.ts";

/**
 * The Intrusion Zone Schedule (Davion, 2026-11-02): one row per Verkada alarm
 * Device, grouped as the installer wires it. Zones first (each contact and
 * motion on its board's zone, in zone order), then what rides the RS-485
 * ports (expanders, keypads, strobes), then the panel. Where each lands is
 * worked out in systems/intrusion-points.ts; "(auto)" marks Plot's pick.
 */

const COLUMNS: readonly SetColumn[] = [
  { key: "zone", header: "Zone", weight: 0.45, align: "center" },
  { key: "tag", header: "Point Name", weight: 0.9, edit: { kind: "field", field: "tag" }, align: "center" },
  { key: "device", header: "Block Tag", weight: 0.75, align: "center" },
  { key: "type", header: "Block Type", weight: 1.5 },
  { key: "location", header: "Location", weight: 1.4, edit: { kind: "field", field: "location" } },
  // The burglary area (Bosch's word; DSC's partition) each point arms with, as the engineer's point schedule lists it
  // (blind test set 9 job 03, answer E401 p12: AREA 1A to 2D BURG; KAL-612 fixes 141). Typed per Device.
  { key: "area", header: "Area", weight: 0.55, edit: { kind: "field", field: "alarmArea" }, align: "center" },
  // Each zone's type as the panel is programmed (Mantua, hub job 60 gap 6): typed per Device, blank on a bus Device.
  { key: "delay", header: "Zone Type", weight: 0.8, edit: { kind: "field", field: "alarmDelay" }, align: "center" },
  { key: "landsOn", header: "Panel/Expander and Input", weight: 1.3, edit: { kind: "field", field: "panel" }, align: "center" },
  { key: "cable", header: "Cable", weight: 0.5, edit: { kind: "link", field: "cable" }, align: "center" },
  { key: "typical", header: "Typical", weight: 0.5, edit: { kind: "link", field: "typical" }, align: "center" },
  // Each row names its plan Sheet, last, as on the Cable Schedule (beat Schneider, VA 28 05 00 1.6.F; look pass six, Nov 10).
  { key: "sheet", header: "Page", weight: 0.5, align: "center" },
];

/** A B299 Plot adds in a closet for the POPITs whose loops run there. */
const POPEX_WORDS = "POPEX Module (Bosch B299)";

/** The Device Tag column: the Block's tag prefix, "DPC", "MS". */
const TAG: Readonly<Record<IntrusionPoint["role"], string>> = { bp: "BP", be: "BE", kp: "KP", ms: "MS", ss: "SS", dpc: "DPC", wh: "WH", db: "DB", wds: "WDS", wms: "MS", om: "BE", pb: "PB", gb: "GB", mp: "MP", ks: "KS", sp: "SP" };

/**
 * A DSC or Bosch motion sensor, door contact or siren names the part its Typical draws, as the BOM buys it: "Motion Sensor
 * (Bosch ISC-PDL1-W18G)", where the row printed only "Motion Sensor" beside "Door Contact (GRI 4460A)" (blind test set 8
 * job 03 bug 5). A contact on an overhead door Typical says so. With no Typical, or no part number, the words stay.
 */
function partWords(host: SetScheduleHost, p: IntrusionPoint, words: string): string {
  // The wired panic button names its part too, "Wired Panic Button (Potter HUSD-15BL)": set 8 job 03's SE-705A names each
  // point's device (KAL-612 fixes 158, owner OK 2026-12-02 to change kal612-fixes-128 and -135).
  if (!["ms", "dpc", "ss", "gb", "ks", "sp", "pb"].includes(p.role)) return words;
  const typical = deviceTypical(host as never, p.device);
  const lead = typical ? (typical.wiring ? leadPart(typical) : typical.parts.find((part) => part.key === 1)) : undefined;
  const part = `${lead?.maker ?? ""} ${lead?.partNumber ?? ""}`.trim();
  if (!lead || !lead.partNumber.trim() || lead.byOthers) return words;
  const base = words.replace(/\s*\(.*\)\s*$/, "");
  return `${p.role === "dpc" && /\boverhead\b/i.test(lead.description) ? `Overhead ${base}` : base} (${part})`;
}

/** What an old device on a POPIT is, by its Block's tag prefix. */
const KEPT_WORDS: Readonly<Record<string, string>> = { DPC: "door contact", DC: "door contact", GB: "glass break", MS: "motion sensor", MP: "relay", PB: "panic button" };

/**
 * A single-point module says what sits on its sensor loop, and the module itself is new (KAL-612 fixes 162 item 4): the
 * row read "Single-Point Module (Bosch D9127U), existing, kept" beside a BOM that bought 42 new D9127Us, and never said
 * "door contact" (blind test set 10 job 04 gap 10; answer E401 A4 names each point "1PT - DC"). A pair of doors reads
 * "double door contacts" (E202 note 9). A POPIT at a new detector names that detector.
 */
function popitWords(host: SetScheduleHost, p: IntrusionPoint, words: string): string {
  const typical = deviceTypical(host as never, p.device);
  const fresh = typical?.parts.find((part) => !part.byOthers && !part.existing && /glass break|motion/i.test(part.description));
  if (fresh) return `${words} at a new ${/glass break/i.test(fresh.description) ? "glass break" : "motion sensor"} (${`${fresh.maker} ${fresh.partNumber}`.trim()})`;
  const what = KEPT_WORDS[seriesPrefix(host, p.device).toUpperCase()] ?? "device";
  if (what === "door contact" && deviceLeaves(p.device, typical ?? undefined) === 2) return `${words} at the existing double door contacts`;
  return `${words} at the existing ${what}`;
}

/**
 * A door contact on a pair of doors says it is two contacts on one zone, one on each leaf, in series (KAL-612 fixes 167
 * item 5): the row read like one contact (blind test set 10 job 04 round 2 gap 6). Ptarmigan E201 and E202 note 1:
 * "double door contacts shall be daisy chained together and connected to (1) single point zone module"; E401 note 9.
 */
function pairWords(host: SetScheduleHost, p: IntrusionPoint): string {
  if (p.role !== "dpc") return "";
  return deviceLeaves(p.device, deviceTypical(host as never, p.device) ?? undefined) === 2 ? ", 2 in series, one on each leaf" : "";
}

/**
 * What the zones group holds, in the heading. A job with only contacts and motions keeps "Door Contacts and Motion
 * Sensors", with panic buttons "Door Contacts, Motion Sensors and Panic Buttons", as before; glass breaks, monitor points,
 * key switches and single-point modules join only when the job has them (KAL-612 fixes 141).
 */
function zoneHeading(zones: readonly IntrusionPoint[]): string {
  const has = (role: IntrusionPoint["role"]) => zones.some((p) => p.role === role);
  const words = ["Door Contacts", "Motion Sensors", ...(has("gb") ? ["Glass Breaks"] : []), ...(has("pb") ? ["Panic Buttons"] : []), ...(has("ks") ? ["Key Switches"] : []), ...(has("mp") ? ["Monitor Points"] : []), ...(has("sp") ? ["Single-Point Modules"] : [])];
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/**
 * A fire alarm input module names the relays its first four points hold (I41, I42; KAL-612 fixes 155), so the installer
 * programs them: "Fire Alarm Input Module (Bosch B208): Alarm, Trouble, Waterflow, Supervisory on points 11 to 14".
 */
function fireWords(p: IntrusionPoint, dsc: boolean, napco = false): string {
  const first = p.firePoints ?? 0;
  // NAPCO's F8ZCPIM plugs into the panel (I52; KAL-612 fixes 161).
  if (napco) return `Fire Alarm Input Module (NAPCO GEMC-F8ZCPIM): Alarm, Trouble, Waterflow, Supervisory on zones ${first} to ${first + FIRE_INPUT_POINTS - 1}`;
  return `Fire Alarm Input Module (${dsc ? "DSC HSM2108" : "Bosch B208"}): Alarm, Trouble, Waterflow, Supervisory on ${dsc ? "zones" : "points"} ${first} to ${first + FIRE_INPUT_POINTS - 1}`;
}

/**
 * The Page a module Plot adds prints: the plan its closet's spot is on, as the module hangs there. It printed the Page of
 * the first point that filled the panel (blind test set 10 job 04 gap 10: two B208s in Electrical 161, whose spot is on
 * B02, printed B01; KAL-612 fixes 162 item 6). A closet with no spot keeps that Page.
 */
function pageOf(host: SetScheduleHost, device: Device): string {
  if (!device.id.startsWith("virtual:") || !device.homeClosetId) return sheetOf(device);
  const closet = closetsOf(host as never).find((one) => one.id === device.homeClosetId);
  const plans = host.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.kind === "plan");
  const spots = closet ? closetSpotsOf(closet).filter((spot) => plans.some((sheet) => sheet.id === spot.sheetId)) : [];
  const floor = spots.find((spot) => plans.find((sheet) => sheet.id === spot.sheetId)?.buildingFloor === closet?.buildingFloor) ?? spots[0];
  return floor ? drawingNumber(floor.sheetId) : sheetOf(device);
}

export function intrusionScheduleDevices(host: SetScheduleHost): Device[] {
  return intrusionPoints(host).map((p) => p.device);
}

function landsOn(p: IntrusionPoint, dsc = false, napco = false): string {
  // A DSC HS2128 reaches the network only through the communicator the owner picks; a NAPCO GEMC through its network
  // module, with its own dialer on the phone line as the backup path.
  if (p.role === "bp") return dsc ? "Communicator" : napco ? "Network (WAN) and Phone Line" : "Network (WAN)";
  // A panic button on a Verkada AX11 input (Type I14).
  if (p.role === "pb" && p.board === "AX11") return "AX11 input";
  if (p.role === "wh") return "Network";
  // A BK22 on its own CAT6 joins the panel over the network, not a port (Type I13).
  if (p.role === "kp" && p.input === "Network") return "Network (PoE)";
  if (isWirelessRole(p.role)) return p.board ? `${p.board}, wireless${p.auto ? " (auto)" : ""}` : "No wireless hub";
  if (!p.board) return ZONE_ROLES.has(p.role) ? "No free zone" : "No panel";
  if (!p.input) return `${p.board}, no RS-485 chain free`;
  return `${p.board} ${p.input}${p.auto ? " (auto)" : ""}`;
}

/** RS-485 1 before 2: chains in port order, each in chain order (the sort keeps the chain order inside a port). */
function portOf(p: IntrusionPoint): number {
  return Number(/RS-485 (\d)/.exec(p.input)?.[1] ?? 9);
}

export function intrusionSchedule(host: SetScheduleHost): SetTable {
  const points = intrusionPoints(host);
  const familyOf = (p: IntrusionPoint) => isWiredHead(host, p.device);
  const dscOf = (p: IntrusionPoint) => familyOf(p) === "dsc";
  const row = (p: IntrusionPoint) => ({
    deviceIds: [p.device.id],
    cells: [
      p.zone ? String(p.zone) : "",
      p.device.name,
      // An output module prints its own Block's tag prefix: a relay module on the RO Block that `block find "relay output"`
      // names printed "BE" (KAL-612 fixes 167 item 7; blind test set 10 job 04 round 2 gap 6). On the BE Block it stays BE.
      p.role === "om" ? seriesPrefix(host, p.device).toUpperCase() || TAG.om : TAG[p.role],
      // The part, never the Device's own words: a panic button typed "Panic button under the front desk" printed that
      // where every other row names its part (blind test set 8 job 03 bug 4). The words stay on the Device.
      // A sensor kept on the new panel says so, so the installer tests and rewires it instead of hanging a new one.
      `${p.firePoints ? fireWords(p, dscOf(p), familyOf(p) === "napco") : p.role === "be" && isPopexModule(p.device) ? POPEX_WORDS : p.role === "sp" ? popitWords(host, p, partWords(host, p, BOSCH_ROLE_WORDS.sp!)) : familyOf(p) ? partWords(host, p, (familyOf(p) === "bosch" ? BOSCH_ROLE_WORDS[p.role] : familyOf(p) === "napco" ? NAPCO_ROLE_WORDS[p.role] : DSC_ROLE_WORDS[p.role]) || INTRUSION_ROLE_WORDS[p.role]) : INTRUSION_ROLE_WORDS[p.role]}${pairWords(host, p)}${keptParts(p.device).has("device") && p.role !== "sp" ? ", existing, kept" : ""}${hasWireGuardField(p.device) ? ", with wire guard" : ""}`,
      locationOf(p.device, host),
      deviceField(p.device, "alarmArea"),
      deviceField(p.device, "alarmDelay"),
      landsOn(p, dscOf(p), familyOf(p) === "napco"),
      bubbleCableText(host, p.device),
      typicalText(host, p.device),
      pageOf(host, p.device),
    ],
  });
  const byPanel = (a: IntrusionPoint, b: IntrusionPoint) => a.panel.localeCompare(b.panel, undefined, { numeric: true });
  const zones = points.filter((p) => ZONE_ROLES.has(p.role)).sort((a, b) => byPanel(a, b) || (a.zone || 1e6) - (b.zone || 1e6));
  const networked = (p: IntrusionPoint) => p.role === "kp" && p.input === "Network";
  const bus = points.filter((p) => (p.role === "be" || p.role === "om" || p.role === "kp" || p.role === "ss") && !networked(p)).sort((a, b) => byPanel(a, b) || portOf(a) - portOf(b));
  const headRows = points.filter((p) => p.role === "bp" || p.role === "wh" || networked(p));
  const wireless = points.filter((p) => isWirelessRole(p.role)).sort((a, b) => a.board.localeCompare(b.board, undefined, { numeric: true }) || (a.role === b.role ? 0 : a.role === "wds" ? -1 : 1));
  const wirelessWords = [wireless.some((p) => p.role === "wds") ? "Door Sensors" : "", wireless.some((p) => p.role === "wms") ? "Motion Sensors" : "", wireless.some((p) => p.role === "db") ? "Panic Buttons" : ""].filter(Boolean).join(wireless.length && new Set(wireless.map((p) => p.role)).size > 2 ? ", " : " and ");
  // Panic buttons on zones join the heading only when the job has one, so a job with none keeps its page as it was.
  const zoneWords = zoneHeading(zones);
  // Two panels (two schools on one set): each panel's zones and RS-485 Devices under its own heading, as each is wired.
  const panels = [...new Set(points.filter((p) => p.role === "bp").map((p) => p.panel))];
  const split = panels.length > 1;
  const of = (list: IntrusionPoint[], panel: string) => (split ? list.filter((p) => p.panel === panel) : list);
  // A DSC panel's expanders and keypads ride Corbus and its sirens the Bell output, not RS-485 ports.
  const busWords = (panel: string) => {
    const mine = points.filter((p) => p.role === "bp" && (!split || p.panel === panel));
    const modules = points.some((p) => p.role === "om" && (!split || p.panel === panel));
    if (mine.length > 0 && mine.every((p) => familyOf(p) === "bosch")) return "SDI2 and Output Blocks (Expanders, Keypads and Sirens)";
    if (mine.length > 0 && mine.every((p) => familyOf(p) === "napco")) return "Burg Bus Blocks (Expanders, Keypads and Fire Alarm Input)";
    return mine.length > 0 && mine.every(dscOf) ? `Corbus and Bell Blocks (Expanders, ${modules ? "Output Modules, " : ""}Keypads and Sirens)` : "RS-485 Blocks (Expanders, Keypads and Siren Strobes)";
  };
  const groups = [
    ...(split ? panels : [""]).flatMap((panel) => [
      { heading: `${split ? `${panel}: ` : ""}Zones (${zoneWords})`, rows: of(zones, panel).map(row) },
      { heading: `${split ? `${panel}: ` : ""}${busWords(panel)}`, rows: of(bus, panel).map(row) },
    ]),
    // A point that found no panel stays on the schedule, never dropped.
    ...(split ? [{ heading: "No Panel", rows: [...zones, ...bus].filter((p) => !panels.includes(p.panel)).map(row) }] : []),
    { heading: `Wireless Blocks (${wirelessWords || "Panic Buttons"})`, rows: wireless.map(row) },
    { heading: headRows.some(networked) ? "Alarm Panels and Network Blocks" : "Alarm Panels", rows: headRows.map(row) },
  ].filter((g) => g.rows.length > 0);
  // The Area and Zone Type columns print once a Device has one typed; a job that types none keeps its page as it was.
  // An import reads them all (`everyColumn`, tables/excel.ts), so the first file of areas still lands.
  const every = (host as { everyColumn?: boolean }).everyColumn === true;
  const off = new Set([["area", "alarmArea"], ["delay", "alarmDelay"]].filter(([, field]) => !every && !points.some((p) => deviceField(p.device, field as "alarmArea").trim())).map(([key]) => COLUMNS.findIndex((column) => column.key === key)));
  if (off.size === 0) return { title: "Intrusion Zone Schedule", columns: COLUMNS, groups };
  return { title: "Intrusion Zone Schedule", columns: COLUMNS.filter((_, i) => !off.has(i)), groups: groups.map((g) => ({ ...g, rows: g.rows.map((r) => ({ ...r, cells: r.cells.filter((_, i) => !off.has(i)) })) })) };
}
