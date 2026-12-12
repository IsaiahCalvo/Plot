/**
 * The labor rate table: every hour Plot's labor estimate counts, each from one of EDC's own calculators, by sheet and
 * cell (docs/research/labor-rates.md). One table, so a company changes a rate in one place: in the jobs root a
 * `plot-labor-rates.json` beside the jobs overrides any rate's hours or dollars, and any crew's dollars an hour.
 * A system no calculator covers has no rate here, and the estimate lists it under "No rate" (blind test set 2,
 * KAL-612: 02 OneKey and 04 Drinq Linq lost 20 points for no labor).
 */

export const LABOR_RATES_FILE = "plot-labor-rates.json";

export type LaborSystem = "Access Control" | "Intrusion" | "Video" | "Paging" | "Radios" | "Emergency Notification" | "Clocks" | "Network" | "Demolition";

/** Who does the work, and what an hour of it sells for. */
export type LaborCrew = { readonly id: string; readonly name: string; readonly dollarsPerHour: number; readonly source: string };

/**
 * One rate: hours for each unit, worked by a crew, or dollars for each unit when the calculator gives dollars and no
 * hours (the access calculator's set-up and project management lines).
 */
export type LaborRate = {
  readonly id: string;
  readonly system: LaborSystem;
  readonly task: string;
  /** What one unit is: "door", "camera", "cable run", "closet", "job". */
  readonly per: string;
  readonly hours?: number;
  readonly dollars?: number;
  readonly crew?: string;
  readonly source: string;
};

export type LaborTable = { readonly crews: readonly LaborCrew[]; readonly rates: readonly LaborRate[] };

const AC = "EDC Access Control Labor Calculator (OneKey, V1.4 CORP 07/01/25), LaborCalc";
const AC2 = "EDC Access Control Calculator V2.1.3 (OWNCS, 09/16/2026), Labor Calculator";
const IPRO = "EDC i-PRO Video Surveillance Calculator 3.4 (Drinq Linq), CORP PRICE";
const VK = "EDC Verkada Calculator 3.7 (Lehmann School), Labor Calculator";
const VK_CARTERET = "EDC Verkada Calculator 3.7 (Carteret Chrome Park, 8-27-2025), Parts Calculator";
const IPRO3 = "EDC i-PRO Video Surveillance Calculator 3.4 (Drinq Linq), Labor Calculator";
const NQ = "EDC Nyquist Calculator (Eastern Regional, March 2025), C4000";
const LENS = "EDC LENS Quote Tool PAGING 1.6 (Eastern Regional), LENS Paging Calculator";
const NQ26 = "EDC Nyquist Calculator, January 2026 update (Simon & Schuster), C4000";
const AC3 = "EDC Access Control Calculator V2 (East Rockaway HS-MS Wireless Locks, 2026), Labor Calculator";
// EDC's Fiber Optic Calculator: one sheet, the same rows on Linde Keasbey (7/31/25, $150 an hour) and Trenton McKnight
// (6/11/2026, $175, with the Copper Calculator in the same book). Its hours breakdown is rows 94 to 101 (Trenton 97 to 104).
const FIBER = "EDC Fiber Optic Calculator (Trenton McKnight, 6-11-2026), Fiber Calculator";
const FIBER_LINDE = "EDC Fiber Optic Calculator (Linde Keasbey, 7-31-2025), Sheet1";
const COPPER = "EDC Copper Calculator (Trenton McKnight, 6-11-2026), Copper Calculator";
// No EDC calculator has a conduit hours row; its nearest is the S&S Nyquist calculator's one dollars line (E63).
const NECA_RGS = "NECA Manual of Labor Units, galvanized rigid steel conduit, as Champion Fiberglass's NECA Labor Units sheet (2022) lists it; EDC's only conduit line, EDC Nyquist Calculator, January 2026 update (Simon & Schuster), C4000!E63, is $15,000 for 1,000 ft, parts and labor";
// EDC prices an intrusion alarm on its access calculator: each motion sensor or contact a "Door Type 4 (DPI ONLY)"
// column (V1.3 LaborCalc H1 to H11, its defaults EXISTING, MONITOR ONLY, NEW WIRING, Normal <100FT), each hub or
// expander on "Number of Wireless PIMS/GWEs" and each hub's and siren's bus on "Shielded Runs" (Mountainside's
// bw-alarms and df-alarms LaborCalc, 41 and 61 points; Clifton's "AC+Alarms V1.3" LaborCalc; clickup-rebuilds/gaps
// 17 and 35). V2.1.3 sets a DPI point up at CONFIG.PER_DPI.
const AC_DPI = "EDC Access Control Labor Calculator V1.3 (South River ES, 1-29-26), LaborCalc";
const LENS_DB = "EDC LENS Quote Tool PAGING 1.6 (OWNCS Nyquist Calculator, Option A), Database (Parts_Table)";

export const LABOR_CREWS: readonly LaborCrew[] = [
  // V2.1.3, EDC's newest access calculator, and Beaufort's quote tool (06/15/2026) agree on $300, $180 and $250;
  // OneKey's V1.4 (07/01/25) had $175, $150 and $150 (rule-evidence-audit.md, "Access control crew rates").
  { id: "ac-door", name: "Field tech or locksmith (doors)", dollarsPerHour: 300, source: `${AC2}!B17 (Labor Database RATE.DOOR_TECH)` },
  { id: "ac-wiring", name: "Wiring tech", dollarsPerHour: 180, source: `${AC2}!B18 (Labor Database RATE.WIRING)` },
  { id: "ac-head", name: "Access control field tech (head end)", dollarsPerHour: 250, source: `${AC2}!B40 (Labor Database RATE.HEADEND)` },
  { id: "ac-training", name: "Access control training", dollarsPerHour: 150, source: `${AC2}!B47 ($900 a half day of 6 hours, C35)` },
  { id: "ipro", name: "i-PRO install crew", dollarsPerHour: 150, source: `${IPRO}!E2` },
  { id: "vk-install", name: "Verkada install and set-up crew", dollarsPerHour: 225, source: `${VK}!I17:I19` },
  { id: "vk-cable", name: "Verkada cabling crew", dollarsPerHour: 160, source: `${VK}!I20` },
  { id: "nq-install", name: "Nyquist install and set-up crew", dollarsPerHour: 225, source: `${NQ}!F51 ($450 for 2 hours)` },
  { id: "nq-cable", name: "Nyquist cabling crew", dollarsPerHour: 160, source: `${NQ}!F48 ($465 a run, 2.9 hours as ${VK}!E8)` },
  // Trenton's book (2026) is EDC's newest at $175; Linde's (2025) had $150 (rule-evidence-audit.md, "Fiber labor").
  { id: "cabling", name: "Cabling crew (fiber and copper)", dollarsPerHour: 175, source: `${FIBER}!C9` },
  { id: "lens-install", name: "LENS paging install crew", dollarsPerHour: 300, source: `${LENS}!F107 ($2,400 a day of 8 hours)` },
];

const r = (id: string, system: LaborSystem, task: string, per: string, size: { hours: number; crew: string } | { dollars: number }, source: string): LaborRate => ({ id, system, task, per, ...size, source });
const h = (hours: number, crew: string) => ({ hours, crew });
const usd = (dollars: number) => ({ dollars });

export const LABOR_RATES: readonly LaborRate[] = [
  // Access control: each door's hours, then the head end's (EDC Access Control Labor Calculator).
  r("ac.door.new", "Access Control", "New door install", "door", h(1, "ac-door"), `${AC}!C3`),
  r("ac.reader.new", "Access Control", "Reader, new", "reader", h(1.25, "ac-door"), `${AC}!C4`),
  r("ac.reader.upgrade", "Access Control", "Reader, upgrade", "reader", h(0.75, "ac-door"), `${AC}!C4`),
  r("ac.reader.keep", "Access Control", "Reader, keep", "reader", h(0.5, "ac-door"), `${AC}!C4`),
  r("ac.type.reader", "Access Control", "Reader type: reader or keypad", "reader", h(0.25, "ac-door"), `${AC}!C5`),
  r("ac.type.intercom", "Access Control", "Reader type: intercom", "intercom", h(2, "ac-door"), `${AC}!C5`),
  r("ac.side.exterior", "Access Control", "Door: exterior", "door", h(0.5, "ac-door"), `${AC}!C6`),
  r("ac.side.interior", "Access Control", "Door: interior", "door", h(0.25, "ac-door"), `${AC}!C6`),
  r("ac.side.monitor", "Access Control", "Door: monitor only", "door", h(0.25, "ac-door"), `${AC}!C6`),
  r("ac.side.marked", "Access Control", "Door: marked exit", "door", h(0.75, "ac-door"), `${AC2}!B6 (DOOR_CAT.MARKED_EXIT)`),
  r("ac.lock.recessed", "Access Control", "Lock: recessed strike", "door", h(3, "ac-door"), `${AC}!C7`),
  r("ac.lock.rim", "Access Control", "Lock: rim surface strike", "door", h(2, "ac-door"), `${AC}!C7`),
  r("ac.lock.maglock", "Access Control", "Lock: maglock", "door", h(2.5, "ac-door"), `${AC}!C7`),
  r("ac.lock.exit", "Access Control", "Lock: electrified exit device", "door", h(5, "ac-door"), `${AC}!C7`),
  r("ac.lock.mortise", "Access Control", "Lock: electrified mortise lock or handle", "door", h(2, "ac-door"), `${AC}!C7`),
  r("ac.lock.handle", "Access Control", "Lock: electrified handle (lever)", "door", h(2, "ac-door"), `${AC2}!F7 (LOCK.EL_HANDLE)`),
  r("ac.leaf.pair", "Access Control", "Second leaf of a pair: electrified exit device", "leaf", h(5, "ac-door"), `${AC2}!J14 (M25 x LOCK.EL_EXIT)`),
  r("ac.elevator.field", "Access Control", "Elevator reader, field work", "elevator", h(5.5, "ac-door"), `${AC2}!M26 (into J14)`),
  r("ac.lock.wireless", "Access Control", "Lock: wireless", "door", h(0.75, "ac-door"), `${AC}!C7`),
  r("ac.wire.new", "Access Control", "New door wiring", "door", h(2, "ac-wiring"), `${AC}!C8`),
  r("ac.wire.normal", "Access Control", "Wiring distance: 25 to 100 ft", "door", h(0.5, "ac-wiring"), `${AC}!C9`),
  r("ac.wire.far", "Access Control", "Wiring distance: 100 to 300 ft", "door", h(1, "ac-wiring"), `${AC}!C9`),
  r("ac.wire.farther", "Access Control", "Wiring distance: 300 ft or more", "door", h(2, "ac-wiring"), `${AC}!C9`),
  // A door release or lockdown button (A57, A58) closes one panel input: the calculator's monitor-only point, its DPI
  // ONLY column (H6 MONITOR ONLY, H8 NEW WIRING, H9 distance), as a tamper switch takes it. Blind test set 10 job 03
  // (Ravenwood ES) listed its three under No rate (KAL-612 fix 169).
  r("ac.button.mount", "Access Control", "Door release or lockdown button, mount", "button", h(0.25, "ac-door"), `${AC_DPI}!H6 (Door Type 4, DPI ONLY: MONITOR ONLY)`),
  r("ac.button.wire", "Access Control", "Door release or lockdown button wiring, new", "button", h(2, "ac-wiring"), `${AC_DPI}!H8 (Door Type 4, DPI ONLY: NEW WIRING)`),
  r("ac.button.wire.normal", "Access Control", "Button wiring distance: 25 to 100 ft", "button", h(0.5, "ac-wiring"), `${AC_DPI}!H9 (Door Type 4: Normal <100FT); ${AC}!C9`),
  r("ac.button.wire.far", "Access Control", "Button wiring distance: 100 to 300 ft", "button", h(1, "ac-wiring"), `${AC}!C9`),
  r("ac.button.wire.farther", "Access Control", "Button wiring distance: 300 ft or more", "button", h(2, "ac-wiring"), `${AC}!C9`),
  r("ac.system.new", "Access Control", "Head end, new system", "door", h(0.15, "ac-head"), `${AC}!C23`),
  r("ac.system.existing", "Access Control", "Head end, add to a system", "door", h(0.25, "ac-head"), `${AC}!C23`),
  r("ac.closet", "Access Control", "Access control closet", "closet", h(1.75, "ac-head"), `${AC}!C25`),
  r("ac.board.ac12", "Access Control", "Controller, Verkada AC12", "controller", h(1, "ac-head"), `${AC}!C26`),
  r("ac.board.ac42", "Access Control", "Controller, Verkada AC42", "controller", h(1.5, "ac-head"), `${AC}!C27`),
  r("ac.board.ac43", "Access Control", "Controller, Verkada AC43 (4 doors)", "controller", h(1.5, "ac-head"), `${AC2}!C27 (HEADEND.TROVE_4DOOR, Verkada)`),
  r("ac.board.ac62", "Access Control", "Controller, Verkada AC62", "controller", h(3.75, "ac-head"), `${AC}!C29`),
  r("ac.board.mercury0", "Access Control", "Controller, Mercury 1501 or 1502", "controller", h(1.5, "ac-head"), `${AC}!C26 (i-Pro)`),
  // An AXIS A1210 (or the Sy-A1210G Powered by Genetec) runs one door from over it. No EDC calculator names it, and its
  // system is not Verkada, so it takes the calculator's 2-door controller row in the column for every other system
  // (C26 i-Pro, V2.1.3's 2 Door row beside HEADEND.TROVE_4DOOR), not the Verkada AC12 cell beside it. Worcester NCC
  // (blind test set 11 job 01, bug B1) read "Controller, Verkada AC12" on five Sy-A1210G with no Verkada on the job.
  r("ac.board.axis", "Access Control", "Controller, AXIS A1210 at its door", "controller", h(1.5, "ac-head"), `${AC}!C26 (i-Pro, the 2-door row for every system but Verkada)`),
  r("ac.board.mercury1", "Access Control", "Controller, Mercury 1502 with 1 sub board", "controller", h(3, "ac-head"), `${AC}!C27 (i-Pro)`),
  r("ac.board.mercury3", "Access Control", "Controller, Mercury 1502 with up to 3 sub boards", "controller", h(4.5, "ac-head"), `${AC}!C28 (i-Pro)`),
  r("ac.board.mercury7", "Access Control", "Controller, Mercury 1502 with up to 7 sub boards", "controller", h(6.5, "ac-head"), `${AC}!C29 (i-Pro)`),
  r("ac.board.io", "Access Control", "I/O board", "board", h(2, "ac-head"), `${AC2}!C31 (HEADEND.IO_BOARD)`),
  r("ac.board.run", "Access Control", "CAT 6 run to a controller", "cable run", h(1.5, "ac-wiring"), `${AC}!C34, priced at B18 (B43)`),
  r("ac.wire.shielded", "Access Control", "Shielded run (RS-485) to a gateway or sub board closet", "cable run", h(2, "ac-wiring"), `${AC2}!C33 (WIRING.SHIELDED; ${AC3}!A33 "How many Shielded Runs for GWE or Sub Boards")`),
  // A wireless lock gateway (PIM400-485, ENGAGE GWE, Verkada hub) is no door: its own row, C30 = B30 x 2.5, which the
  // calculator sums into both the head end (B37 = SUM(C23:C32)) and the wiring (B38 = C30 + C34 + C33). East Rockaway:
  // 15 GWEs, 37.5 h at $250 and 37.5 h at $180 (B42, B43).
  r("ac.gateway", "Access Control", "Wireless lock gateway (PIM or GWE), install", "gateway", h(2.5, "ac-head"), `${AC3}!C30 (into B37)`),
  r("ac.gateway.wiring", "Access Control", "Wireless lock gateway (PIM or GWE), wiring", "gateway", h(2.5, "ac-wiring"), `${AC3}!C30 (into B38)`),
  // A wireless lock gateway's own supply (Lock Power "at door"): EDC's calculator has no supply row. East Rockaway's
  // V2 prices its four AL600 gateway supplies inside the closet row (C25, 1.75 h, one per serving closet, each holding
  // its supply), so a supply hung beside a gateway outside any closet takes that row's hours (blind test 3 job 02
  // round 3, bug 2: 0 h). An owner's call in docs/research/rule-evidence-audit.md.
  r("ac.gateway.supply", "Access Control", "Wireless lock gateway power supply and battery, mount and wire", "supply", h(1.75, "ac-head"), `${AC3}!C25 (the closet row its AL600 gateway supplies are priced in)`),
  r("ac.wireless.door", "Access Control", "Wireless door, head end", "door", h(0.33, "ac-head"), `${AC3}!C32 (into B37)`),
  r("ac.intercom.run", "Access Control", "CAT 6A run to an intercom or master station", "cable run", h(1.5, "ac-wiring"), `${AC2}!C34 (WIRING.CAT6_CTRL)`),
  r("ac.intercom.mount", "Access Control", "Intercom master station, mount", "job", h(2, "ac-head"), `${AC2}!M28 (into B37)`),
  r("ac.intercom.setup", "Access Control", "Intercom, set up and test", "job", h(2, "ac-head"), `${AC2}!M29 (priced at B40 in B45)`),
  // M29's 2 h set up OWNCS's two stations, the IX-MV7-W master and one IX-DV door station (B34: 2 CAT 6A runs), so each
  // station past those two takes 1 h more: each is its own IP address, call list and door release in the maker's set-up
  // tool. Harrison's 4 door stations and a master (blind test set 8 job 03) took the one 2 h. Owner's call (fixes 134).
  r("ac.intercom.station", "Access Control", "Intercom, set up and test each station past the first two", "station", h(1, "ac-head"), `${AC2}!M29 (2 h for OWNCS's master and one door station, 1 h a station)`),
  r("ac.elevator.setup", "Access Control", "Elevator, set up and test", "elevator", h(8, "ac-head"), `${AC2}!M27 (priced at B40 in B45)`),
  // Intrusion alarms, on the access calculator's rows as EDC prices them (AC_DPI above; owner's call,
  // rule-evidence-audit.md, fixes 113). Blind test set 7 job 02 listed 64 motion sensors, 9 sirens, a keypad, the panel
  // and 11 expanders under No rate.
  r("ac.alarm.point", "Intrusion", "Alarm sensor (motion sensor or contact), mount", "sensor", h(0.25, "ac-door"), `${AC_DPI}!H6 (Door Type 4, DPI ONLY: MONITOR ONLY)`),
  r("ac.alarm.wire", "Intrusion", "Alarm sensor wiring, new", "sensor", h(2, "ac-wiring"), `${AC_DPI}!H8 (Door Type 4, DPI ONLY: NEW WIRING)`),
  r("ac.alarm.wire.normal", "Intrusion", "Alarm sensor wiring distance: 25 to 100 ft", "sensor", h(0.5, "ac-wiring"), `${AC_DPI}!H9 (Door Type 4: Normal <100FT); ${AC}!C9`),
  r("ac.alarm.wire.far", "Intrusion", "Alarm sensor wiring distance: 100 to 300 ft", "sensor", h(1, "ac-wiring"), `${AC}!C9`),
  r("ac.alarm.wire.farther", "Intrusion", "Alarm sensor wiring distance: 300 ft or more", "sensor", h(2, "ac-wiring"), `${AC}!C9`),
  r("ac.alarm.wireless", "Intrusion", "Wireless alarm sensor, pair at the head end", "sensor", h(0.33, "ac-head"), `${AC2}!C32 (HEADEND.WIRELESS_DOOR), as Mountainside's alarm LaborCalc prices wireless points`),
  r("ac.alarm.expander", "Intrusion", "Alarm expander or wireless hub, install", "board", h(2.5, "ac-head"), `${AC2}!C30 (HEADEND.PIMS_GWE, "Headend install only"), as Mountainside's alarm LaborCalc counts its hubs`),
  r("ac.alarm.bus", "Intrusion", "Alarm bus run (RS-485) to an expander, keypad or siren", "cable run", h(2, "ac-wiring"), `${AC2}!C33 (WIRING.SHIELDED), as Mountainside counts hubs and siren strobes`),
  r("ac.alarm.panel", "Intrusion", "Alarm panel and battery, mount and wire", "panel", h(1.75, "ac-head"), `${AC}!C25 (the closet row a panel's enclosure and supply are priced in)`),
  // The calculator's $75 a monitor point (CONFIG.PER_DPI) as hours of the head-end tech, as fixes 134 gave the Mercury
  // set-up: $75 / $250 (B40) = 0.3 h a sensor, so it counts in the hour total. Washington Irving's 7 points (blind test set 8
  // job 02) printed $525 and no hours. An owner's call (rule-evidence-audit.md, "Owner's calls (fixes 140)").
  r("ac.alarm.setup", "Intrusion", "Alarm set-up, each sensor", "sensor", h(0.3, "ac-head"), "EDC Access Control Calculator V2.1.3 (OWNCS, 09/16/2026), Labor Database!I76 (CONFIG.PER_DPI, Verkada, $75, as hours at B40's $250)"),
  // A kept alarm sensor tied to the new panel: the calculator's DPI ONLY column set EXISTING (H3, 0 h), MONITOR ONLY (H6,
  // 0.25 h) and REUSE WIRING (H8, 0 h), as EDC's Mt. Holly Brainerd calculator sets its kept doors (LaborCalc B3 EXISTING,
  // B8 REUSE WIRING). Its point is still set up (CONFIG.PER_DPI counts every DPI point, K2 = H2). A new cable to it takes the
  // new wiring rows as any sensor's. Begich's 48 kept door contacts (blind test set 9 job 03) and Baxter's kept sensors
  // (job 02, priced as new) took no or full hours (KAL-612 fixes 144).
  r("ac.alarm.keep", "Intrusion", "Kept alarm sensor, reconnect to the new panel and test", "sensor", h(0.25, "ac-door"), `${AC_DPI}!H6 (Door Type 4, DPI ONLY: EXISTING, MONITOR ONLY, REUSE WIRING; EDC Access Control Calculator (Mt. Holly Brainerd), LaborCalc B3 and B8)`),
  // The calculator's B45 adds its base set-up once a job (CONFIG.BASE, Verkada $375) on top of each point's; an alarm-only
  // job priced on it keeps that base. As hours at B40's $250, the way ac.alarm.setup takes the Verkada $75 a point.
  r("ac.alarm.setup.job", "Intrusion", "Alarm panel set-up and programming", "job", h(1.5, "ac-head"), "EDC Access Control Calculator V2.1.3 (OWNCS, 09/16/2026), Labor Calculator!B45 (Labor Database CONFIG.BASE, Verkada, $375, as hours at B40's $250)"),
  // The same half day a site (C35) when the job has an alarm and no access head end to train on: one calculator, one
  // training row (Begich, blind test set 9 job 03: none). `labor set --training` sets the half days.
  r("ac.alarm.training", "Intrusion", "Training, half day", "site", h(6, "ac-training"), `${AC}!C35 ($900, B47), the access calculator's training row an alarm job is priced on`),
  r("ac.training", "Access Control", "Training, half day", "site", h(6, "ac-training"), `${AC}!C35 ($900, B47)`),
  r("ac.setup.verkada.door", "Access Control", "System set-up, Verkada", "door", usd(112.5), `${AC}!B45`),
  r("ac.setup.verkada.sensor", "Access Control", "System set-up, Verkada", "monitor-only door", usd(75), `${AC}!B45`),
  r("ac.setup.verkada.job", "Access Control", "System set-up, Verkada", "job", usd(375), `${AC}!B45`),
  // The calculator's i-Pro set-up and project management (every non-Verkada system: Mercury, Lenel, AMAG, HID) are
  // dollars (Labor Database CONFIG.PER_DOOR $300, CONFIG.PER_DPI $100, CONFIG.BASE $1,200, PM.PER_DOOR $50). V2.1.3's B45
  // prices its other set-up work as hours at the head-end tech's B40 ("+(M27+M29)*B40"), so Plot gives these the same
  // dollars as hours of that crew: $300 / $250 = 1.2 h a door, 0.4 h a monitor-only door, 4.8 h a job, 0.2 h of project
  // management a door. Washington Irving and Waterfowl (blind test set 8 jobs 02 and 04) left them out of the hour total.
  // An owner's call in docs/research/rule-evidence-audit.md ("Owner's calls (fixes 134)"). Verkada stays in dollars.
  r("ac.setup.mercury.door", "Access Control", "System set-up, Mercury", "door", h(1.2, "ac-head"), `${AC2}!B45 (Labor Database CONFIG.PER_DOOR, i-Pro, $300, as hours at B40's $250)`),
  r("ac.setup.mercury.sensor", "Access Control", "System set-up, Mercury", "monitor-only door", h(0.4, "ac-head"), `${AC2}!B45 (Labor Database CONFIG.PER_DPI, i-Pro, $100, as hours at B40's $250)`),
  r("ac.setup.mercury.job", "Access Control", "System set-up, Mercury", "job", h(4.8, "ac-head"), `${AC2}!B45 (Labor Database CONFIG.BASE, i-Pro, $1,200, as hours at B40's $250)`),
  r("ac.pm.verkada", "Access Control", "Project management, engineering and documents", "door", usd(40), `${AC}!B46`),
  r("ac.pm.mercury", "Access Control", "Project management, engineering and documents", "door", h(0.2, "ac-head"), `${AC2}!B46 (Labor Database PM.PER_DOOR, i-Pro, $50, as hours at B40's $250)`),
  // Cameras: i-PRO from the CORP PRICE sheet EDC priced Drinq Linq with; Verkada from its Labor Calculator.
  r("ipro.indoor", "Video", "Indoor camera, mount and focus", "camera", h(1, "ipro"), `${IPRO}!C3`),
  r("ipro.outdoor", "Video", "Outdoor camera, mount and focus", "camera", h(2, "ipro"), `${IPRO}!C4`),
  // CORP PRICE has one cabling row, "Indoor Cabling Run", and EDC put every run on it, its 11 outdoor cameras' too
  // (Drinq Linq: 27 cameras, 18 runs on C5). So an outdoor camera's run takes the same 2 h, and the line says so
  // (blind test set 7 job 03 read "Indoor cable run" on its outdoor cameras).
  r("ipro.run", "Video", "Camera cable run, indoor or outdoor", "cable run", h(2, "ipro"), `${IPRO}!C5 ("Indoor Cabling Run", EDC's one row for every camera run)`),
  r("ipro.nvr", "Video", "NVR, rack and mount", "NVR", h(2, "ipro"), `${IPRO}!C6`),
  // A KVM switch, rack LCD console or VMS workstation hung with the recorders: no EDC calculator names one, so each
  // takes CORP PRICE's one head-end box row, "NVR – Rack & Mount", 2 h (blind test set 6 job 01: a KVM8, LCD19 and
  // WSSV took no hours). An owner's call (rule-evidence-audit.md, fixes 98).
  r("ipro.headend", "Video", "Head-end box (KVM, console or workstation), set in place and mount", "box", h(2, "ipro"), `${IPRO}!C6 (the NVR's rack and mount row)`),
  // CORP PRICE prices one VMS set-up a job; EDC priced Drinq Linq's 27 cameras at that one 8 h. Plot takes one 8 h for
  // each 32 cameras or part, so a 125-camera garage is not set up in a day (blind test set 6 job 01; owner's call,
  // rule-evidence-audit.md, "VMS set-up by camera count").
  r("ipro.vms", "Video", "Set up the VMS", "32 cameras", h(8, "ipro"), `${IPRO}!C7`),
  // New cameras on the owner's existing recorder (an NVR by others that says existing, or an existing NVR Device) still
  // have to be added to that VMS: named, streams and recording set, a quarter hour a camera, the same 8 h for each 32 as
  // the set-up row. Washington Irving's 89 cameras on the district's Avigilon ACC (blind test set 8 job 02) took none.
  // Owner's call (fixes 134). A new recorder another trade buys keeps no hours (fixes 113).
  r("ipro.vms.add", "Video", "Add the new cameras to the existing VMS", "32 cameras", h(8, "ipro"), `${IPRO}!C7 (the VMS set-up row, for each 32 cameras)`),
  // A pendant (hung on a pipe from the deck, a beam or a light grid) and a pole camera go up on a lift or tall ladder
  // like an outdoor one, so CORP PRICE's outdoor row prices them: EDC's Kuhl calculator (3.9) puts its pendant-cap
  // four-sensors on the Outdoor row (C7), and Carteret's pole cameras are outdoor rows too (owner's call,
  // rule-evidence-audit.md, "Camera hours by mount").
  r("ipro.pendant", "Video", "Pendant camera, hang on its pipe and focus", "camera", h(2, "ipro"), `${IPRO}!C4 (the outdoor row)`),
  r("ipro.pole", "Video", "Pole camera, mount and focus", "camera", h(2, "ipro"), `${IPRO}!C4 (the outdoor row)`),
  r("ipro.switch", "Video", "Network switch, rack, mount and set up", "switch", h(5, "ipro"), `${IPRO}!C8`),
  // The i-PRO calculator's Parts Calculator bills its Labor Calculator's floors on top of CORP PRICE: EDC left the Labor
  // Calculator's inputs at 0 on Drinq Linq, so C24 = MAX(G22, E24) gave $1,400 (E24: fewer than 5 cameras typed there)
  // and C27 = MAX(J22, E27) gave $50 (Parts Calculator J59 and J62, both bought, qty 1).
  // Both floors as hours, the same dollars (fixes 140; Washington Irving, blind test set 8 job 02, left them out of the hour
  // total): J59 "Prof Services - Cabling Parts & Labor" $1,400 is 8 h of the cabling crew ($175, Plot's fiber and copper
  // crew); J62 "Project Management" $50 is 0.2 h at the head-end tech's $250, the rate fixes 134 gives access project
  // management (PM.PER_DOOR $50 = 0.2 h). An owner's call (rule-evidence-audit.md, "Owner's calls (fixes 140)").
  r("ipro.cabling.min", "Video", "Cabling parts and labor, the calculator's minimum", "job", h(8, "cabling"), `${IPRO3}!C24 (E24; Parts Calculator!J59, $1,400 as hours at the cabling crew's $175)`),
  r("ipro.pm.min", "Video", "Project management, the calculator's minimum", "job", h(0.2, "ac-head"), `${IPRO3}!C27 (E27; Parts Calculator!J62, $50 as hours at B40's $250)`),
  r("vk.indoor", "Video", "Indoor camera, mount", "camera", h(2, "vk-cable"), `${VK}!O6`),
  r("vk.outdoor", "Video", "Outdoor camera, mount", "camera", h(4, "vk-cable"), `${VK}!O7`),
  // A camera's 0.15 h of data work (N6:N7) is priced 60 % set-up (I6:I7) and 40 % project management (J6:J7); a switch's
  // 4.9 h (N9) 90 % install (H9) and 10 % project management (J9). Hillsdale's 3.7: 12 cameras and a switch, $278.50 of PM.
  r("vk.setup", "Video", "Camera set-up", "camera", h(0.09, "vk-install"), `${VK}!I6:I7 (60% of N6:N7, 0.15 h)`),
  r("vk.run", "Video", "CAT 6 cable run", "cable run", h(2.9, "vk-cable"), `${VK}!O8`),
  r("vk.switch", "Video", "Network switch", "switch", h(4.41, "vk-install"), `${VK}!H9 (90% of N9, 4.9 h)`),
  r("vk.pm.camera", "Video", "Project management", "camera", usd(14), `${VK}!J6:J7 (40% of D7, MROUND($225 x 0.15 h, $5) = $35)`),
  r("vk.pm.switch", "Video", "Project management", "switch", usd(110.5), `${VK}!J9 (10% of D9, MROUND($225 x 4.9 h, $5) = $1,105)`),
  r("vk.pm.min", "Video", "Project management, the calculator's minimum", "job", usd(50), `${VK}!C19 (MAX(J14, E19))`),
  // C16 = MAX(G14, E16): the cabling (cameras' mounts and CAT 6 runs) is billed at least $2,800, or $1,400 under 5 cameras.
  r("vk.cabling.min", "Video", "Cabling, up to the calculator's minimum", "job", usd(2800), `${VK}!C16 (E16: $2,800, 5 cameras or more)`),
  r("vk.cabling.min.small", "Video", "Cabling, up to the calculator's minimum", "job", usd(1400), `${VK}!C16 (E16: $1,400, under 5 cameras)`),
  r("vk.training", "Video", "Training, half day", "job", h(4, "vk-install"), `${VK}!N13 (C13: 1)`),
  // The pole site's lines, bought on the Parts Calculator as dollars (Carteret Chrome Park, blind test 3 job 01).
  r("vk.lift", "Video", "Lift rental, 30 ft bucket truck, 2 weeks", "job", usd(3499), `${VK_CARTERET}!J61 ("EDC Lift Rental, 30' Bucket Truck 2 Week Rental")`),
  r("vk.gridless", "Video", "Gridless install, 2 men 1 day", "kit", usd(2800), `${VK_CARTERET}!J62 ("Prof Services - Gridless Install Labor (2 Man 1 Day)")`),
  r("vk.pole.enclosure", "Video", "Pole enclosure install", "enclosure", usd(2800), `${VK_CARTERET}!J63 ("Prof Services - Pole Enclosure Install Labor")`),
  // A lift for cameras mounted out of a ladder's reach (16 ft up or more) or on a pole: EDC's Copper Calculator rents
  // one by how many drops need it, "hands at 24'" (C22:D22: 1 day to 10, 1 week to 50, 1 month to 150, else 2 months).
  // Verkada's own pole line (vk.lift) stays on Verkada jobs.
  r("cam.lift.day", "Video", "Lift rental, 1 day (up to 10 cameras up high)", "job", usd(600), `${COPPER}!C22:D22 (1 to 10 drops that need a lift)`),
  r("cam.lift.week", "Video", "Lift rental, 1 week (11 to 50 cameras up high)", "job", usd(950), `${COPPER}!C22:D22 (11 to 50 drops)`),
  r("cam.lift.month", "Video", "Lift rental, 1 month (51 to 150 cameras up high)", "job", usd(1800), `${COPPER}!C22:D22 (51 to 150 drops)`),
  r("cam.lift.months", "Video", "Lift rental, 2 months (over 150 cameras up high)", "job", usd(3000), `${COPPER}!C22:D22 (over 150 drops)`),
  r("radio.mount", "Radios", "Wireless radio, mount", "radio", h(6, "vk-cable"), `${VK}!O10 (i-PRO calculator, Labor Calculator!O18, the same)`),
  r("radio.setup", "Radios", "Wireless radio, set up", "radio", h(2, "vk-install"), `${VK}!N10 (i-PRO calculator, Labor Calculator!N18, the same)`),
  // Paging: Nyquist from its calculator (dollars, with the hours its own words give); LENS speakers by mount.
  r("nq.device", "Paging", "Nyquist device, 1 hour set-up and 1 hour install", "device", h(2, "nq-install"), `${NQ}!E51:F51`),
  // A device the owner furnishes and programs (an install-only job): E51's install hour alone, at the Nyquist cabling crew,
  // as EDC's Verkada calculator splits mounting (cabling crew, $160) from set-up ($225; ${VK}!I17:I20). Worcester's district
  // programs its own Nyquist system, and Plot priced 570 owner devices at the set-up rate (blind test set 11 job 02, B4).
  r("nq.device.install", "Paging", "Nyquist device, install only (the owner sets it up)", "device", h(1, "nq-cable"), `${NQ}!E51 (its 1 hour install), at ${NQ}!F48's cabling crew`),
  r("nq.run", "Paging", "CAT 6 cable run", "cable run", h(2.9, "nq-cable"), `${NQ}!E48:F48`),
  r("nq.controller", "Paging", "Nyquist system controller, install and set up (a day and a half)", "controller", h(12, "nq-install"), `${NQ}!E50:F50`),
  r("nq.training", "Paging", "Training, half day", "head end", h(4, "nq-install"), `${NQ}!E54:F54`),
  // The January 2026 calculator's head-end lines (Simon & Schuster, blind test 3 job 03): a fixed price, no hours.
  r("nq.replace", "Paging", "Head end replacement for a customer with an existing system", "head end", usd(7000), `${NQ26}!E51:F51 (EDC Nyquist HE Replacement)`),
  r("nq.maintenance", "Paging", "EDC one year hardware maintenance", "head end", usd(1800), `${NQ26}!E52:F52 (EDC Maintenance)`),
  r("nq.logistics", "Paging", "Commercial warehouse logistics (lifts, aisles, site rules)", "job", usd(5600), `${NQ26}!C64:F64 (LABORMISCCWH)`),
  r("lens.ceiling", "Paging", "Ceiling speaker install", "speaker", h(1, "lens-install"), `${LENS}!P92, P99:P101`),
  r("lens.wall", "Paging", "Wall speaker install", "speaker", h(4 / 3, "lens-install"), `${LENS}!P93, P97:P98`),
  r("lens.horn", "Paging", "Outdoor horn install", "speaker", h(8 / 3, "lens-install"), `${LENS}!P94:P95`),
  // The tool's indoor horn is its own row: LENSSPKR6 "Indoor Loudspeaker ... Suitable for gyms, cafes" (row 96, P96 =
  // 2.667 h a horn, the same hours as the outdoor horns). OWNCS's gym horns (blind test 2 job 08) took the outdoor row.
  r("lens.hornIndoor", "Paging", "Indoor horn install (gym, cafeteria or warehouse)", "speaker", h(8 / 3, "lens-install"), `${LENS}!P96`),
  r("lens.days", "Paging", "Round speaker install up to whole days", "hour", h(1, "lens-install"), `${LENS}!E107 (ROUNDUP of hours / 8)`),
  // The tool's per-item install for a device hung on a sheetrock wall (LENSINSTALL1, $25 field and $225 cabling): EDC's
  // nearest line for an ATS signboard, a wireless clock or a clock repeater, which no calculator prices (its own
  // signboard row, LENSSIGN2, carries no install). The integrator beside the LENS cabinet is the tool's assembly install
  // within 20 ft (LENSINSTALL4). An owner's call in docs/research/rule-evidence-audit.md (blind test set 4, job 04).
  r("lens.sign", "Emergency Notification", "ATS signboard, hang on the wall", "signboard", usd(250), `${LENS_DB}!J94:K94 (LENSINSTALL1, "Drop Ceiling/Sheet Rock Wall (per item)")`),
  r("lens.integrator", "Emergency Notification", "ATS EverAlert integrator beside the LENS cabinet", "integrator", usd(100), `${LENS_DB}!K97 (LENSINSTALL4, "Installation as assembly, install within 20'")`),
  // A clock is that same $250 as hours of the LENS install crew ($300 an hour, F107), so a company can set its own hours
  // with `labor set --rate lens.clock --hours` (blind test 8 job 01: refused, the rate took dollars only). 5/6 h x $300 is
  // the $250 it was.
  r("lens.clock", "Clocks", "Wireless clock, clock repeater or Bluetooth bridge, hang on the wall", "item", h(5 / 6, "lens-install"), `${LENS_DB}!J94:K94 (LENSINSTALL1, "Drop Ceiling/Sheet Rock Wall (per item)", $250 at ${LENS}!F107's $300 an hour)`),
  // A wall volume control (Bogen AT10A or AT35A): one box on the speaker line, the line in and the speakers out, spliced.
  // No EDC calculator has a row for it; the LENS tool's hour for one device on that line (P92, a ceiling speaker) is the
  // nearest (an owner's call, rule-evidence-audit.md, "Owner's calls (fixes 127)"; blind test 8 job 01).
  r("lens.volume", "Paging", "Wall volume control install", "volume control", h(1, "lens-install"), `${LENS}!P92 (one device on the speaker line, as a ceiling speaker)`),
  // Purvis station alerting (KAL-612 fix 178, blind test set 11 job 03): a dorm remote is a wall box on one CAT 6 run
  // to a Dorm Remote Gateway port, and a noise sensor a small box on one pair to the ARXM. Purvis's own bills (Washoe
  // County 2021 and 2024) price the install as one lump sum, no hours, and no EDC calculator has a row. A dorm remote is
  // the LENS tool's per-item wall hang (as lens.clock) plus its run as one data drop (as cabling.drop.1); a noise sensor
  // is one device on a low-voltage line with its wire in the hour (as lens.volume). They were Nyquist devices with a
  // Nyquist CAT 6 run, 4.9 h each. An owner's call (rule-evidence-audit.md, fix 178).
  r("lens.dormRemote", "Paging", "Purvis dorm remote, hang on the wall", "dorm remote", h(5 / 6, "lens-install"), `${LENS_DB}!J94:K94 (LENSINSTALL1, as lens.clock)`),
  r("lens.dormRemote.run", "Paging", "Dorm remote CAT 6 run to its gateway port: pull and terminate both ends", "cable run", h(16 / 15, "cabling"), `${COPPER}!C158 (one data drop, as cabling.drop.1)`),
  // A Purvis head end (V48: SCU, amplifier, ARXM, DRG in its rack). Purvis bills price the install as one lump sum and no
  // EDC calculator has a Purvis row; the tester held the Nyquist controller's day and a half fair for the SCU (blind test
  // set 11 job 03, round 3 gap 7), so it takes those hours under its own name (an owner's call, rule-evidence-audit.md).
  r("lens.purvisHead", "Paging", "Purvis station alerting head end, install and set up (a day and a half)", "head end", h(12, "nq-install"), `${NQ}!E50:F50 (as nq.controller; no calculator has a Purvis row)`),
  r("lens.noiseSensor", "Paging", "Purvis noise sensor, its pair in the hour", "noise sensor", h(1, "lens-install"), `${LENS}!P92 (one device on a low-voltage line, as lens.volume)`),
  // A network volume controller under its own speaker (AXIS C8310 on V42): a single-gang box at light-switch height and a
  // few feet of lead from the speaker's I/O block, no home run (Worcester Addendum 3 Q21). No paging calculator has a row
  // for it. EDC's row for a small wall device with no run of its own is the access calculator's DPI ONLY, MONITOR ONLY
  // mount, 0.25 h (as ac.button.mount), at the Nyquist cabling crew that hangs its speaker. An owner's call
  // (rule-evidence-audit.md, fix 180; blind test set 11 job 02 round 2 bug B2 priced it as the speaker at $300 an hour).
  r("nq.volume", "Paging", "Network volume controller under its speaker, mount and wire", "volume controller", h(0.25, "nq-cable"), `${AC_DPI}!H6 (Door Type 4, DPI ONLY: MONITOR ONLY), as ac.button.mount; no paging calculator has a volume controller row`),
  // A speaker that stays on its old wire while its zone moves to a new amplifier: the zone line lands on the new amp and
  // each speaker on it is tested. No paging calculator has a row for it; EDC's own row for an old point kept on its wire
  // and landed on a new head end is the access calculator's DPI ONLY, EXISTING, REUSE WIRING column, 0.25 h a point
  // (ac.alarm.keep). Ravenwood ES kept 33 speakers on new NQ-A4060-G2 amps (blind test set 10 job 03; its E102 note C
  // reuses the gym and MPR speakers) with no hours. An owner's call (rule-evidence-audit.md, fixes 165).
  r("lens.keep", "Paging", "Kept speaker, its zone moved to a new amplifier: reconnect and test", "speaker", h(0.25, "lens-install"), `${AC_DPI}!H6 (Door Type 4, DPI ONLY: EXISTING, REUSE WIRING), as ac.alarm.keep; no paging calculator has a reconnect row`),
  // An amplifier on an analog job is a device on the Nyquist calculator's E51, "Analog SB/Matrix Mixer/IO Cont/Amps - Per
  // Device", 1 hour set-up and 1 hour install, as a Nyquist amp is (blind test 8 job 01: AMP-1-01 under No rate).
  r("nq.amp", "Paging", "Amplifier, 1 hour set-up and 1 hour install", "amplifier", h(2, "nq-install"), `${NQ}!E51:F51 ("Analog SB/Matrix Mixer/IO Cont/Amps - Per Device")`),
  // Fiber backbones (EDC Fiber Optic Calculator). Its total is ROUNDUP(misc + innerduct + run + connectors + enclosures +
  // test + breakout kits, 0), cell C11; Plot leaves out innerduct, lifts and breakout kits, which it can't see.
  r("fiber.setup", "Network", "Fiber job set-up and misc", "job", h(4, "cabling"), `${FIBER}!C97 (4 + ROUNDUP(runs / 5, 0)); ${FIBER_LINDE}!C94`),
  r("fiber.setup.runs", "Network", "Fiber set-up for each 5 runs", "5 runs", h(1, "cabling"), `${FIBER}!C97 (ROUNDUP(runs / 5, 0))`),
  r("fiber.run", "Network", "Pull fiber cable, with the calculator's run factors", "foot", h(0.008, "cabling"), `${FIBER}!C99 ((1 + B8:F8) x feet bought x 0.008)`),
  r("fiber.connector", "Network", "Fiber connector, terminate", "connector", h(1 / 6, "cabling"), `${FIBER}!C100 (connectors / 6)`),
  r("fiber.enclosure.rack", "Network", "Fiber enclosure, rack mount", "enclosure", h(0.5, "cabling"), `${FIBER}!C101 ((C73 + C75) x 0.5)`),
  r("fiber.enclosure.wall", "Network", "Fiber enclosure, wall mount", "enclosure", h(1, "cabling"), `${FIBER}!C101 (C72 + C74)`),
  r("fiber.test", "Network", "Certify fiber strands (a third of an hour a strand, each run)", "strand", h(1 / 3, "cabling"), `${FIBER}!C102 (A8 x runs, A8 = ROUNDUP(strands / 3, 1))`),
  r("fiber.round", "Network", "Round fiber hours up to whole hours", "hour", h(1, "cabling"), `${FIBER}!C11 (ROUNDUP of the hours, 0)`),
  // A wall rack a new fiber backbone lands in: no fiber row prices it, so the Copper Calculator's rack row in the same
  // book, "Supply and Install How many Open Bay Racks?", 2 hours a rack (an owner's call, rule-evidence-audit.md).
  // New conduit EDC runs (a conduit route, or a home run drawn with a trade size), by trade size: NECA's average
  // man-hours a 100 ft of rigid steel conduit, as Champion Fiberglass publishes them (3/4" 6, 1" 7, 1-1/4" 8, 1-1/2" 9,
  // 2" 11). No EDC calculator prices conduit; MTA's own estimate for blind test set 6 job 01 runs 3/4" RGS at 216 ft a
  // day for three men (0.11 h a foot, union, a lift on every item). Owner's call, rule-evidence-audit.md, "Conduit labor".
  r("cabling.conduit.075", "Network", "Conduit, 3/4 in. or smaller, run and fit", "foot", h(0.06, "cabling"), `${NECA_RGS} (3/4": 6 h a 100 ft)`),
  r("cabling.conduit.1", "Network", "Conduit, 1 in., run and fit", "foot", h(0.07, "cabling"), `${NECA_RGS} (1": 7 h a 100 ft)`),
  r("cabling.conduit.125", "Network", "Conduit, 1-1/4 in., run and fit", "foot", h(0.08, "cabling"), `${NECA_RGS} (1-1/4": 8 h a 100 ft)`),
  r("cabling.conduit.15", "Network", "Conduit, 1-1/2 in., run and fit", "foot", h(0.09, "cabling"), `${NECA_RGS} (1-1/2": 9 h a 100 ft)`),
  r("cabling.conduit.2", "Network", "Conduit, 2 in., run and fit", "foot", h(0.11, "cabling"), `${NECA_RGS} (2": 11 h a 100 ft)`),
  // Past 2 in., the same NECA units (KAL-612 fixes 159): 2-1/2" 15, 3" 20, 3-1/2" 25 and 4" 30 man-hours a 100 ft.
  r("cabling.conduit.25", "Network", "Conduit, 2-1/2 in., run and fit", "foot", h(0.15, "cabling"), `${NECA_RGS} (2-1/2": 15 h a 100 ft)`),
  r("cabling.conduit.3", "Network", "Conduit, 3 in., run and fit", "foot", h(0.2, "cabling"), `${NECA_RGS} (3": 20 h a 100 ft)`),
  r("cabling.conduit.35", "Network", "Conduit, 3-1/2 in., run and fit", "foot", h(0.25, "cabling"), `${NECA_RGS} (3-1/2": 25 h a 100 ft)`),
  r("cabling.conduit.4", "Network", "Conduit, 4 in., run and fit", "foot", h(0.3, "cabling"), `${NECA_RGS} (4": 30 h a 100 ft)`),
  // A pull box on a conduit run (pathway --pull-boxes; NYC DEP Waterfowl, blind test set 8 job 04, pull boxes 1 to 6 on
  // SC1-100). No EDC calculator has a row; NECA's Manual of Labor Units (2019-2020, p.197) gives a 12 x 12 x 4 NEMA 1
  // box 1.25 h, as cited on Mike Holt's forum ("Estimating 12 x 12 JB with NECA MLU"). The conduit rows above are NECA's too.
  r("cabling.pullbox", "Network", "Pull box, 12 x 12 x 4 in., set and fit", "box", h(1.25, "cabling"), "NECA Manual of Labor Units 2019-2020, p.197 (12 x 12 x 4 NEMA 1 box, 1.25 h); no EDC calculator has a pull box row, its only conduit line is EDC Nyquist Calculator, January 2026 update, C4000!E63"),
  r("cabling.rack", "Network", "Rack, supply and install", "rack", h(2, "cabling"), `${COPPER}!A9 (racks x 2), C159 "rack and plywood"`),
  // A patch panel or cable manager the job buys: the Copper Calculator buys them (C126:C131, Panduit C153:C154) with no
  // hours row, so each takes the Fiber Calculator's rack mount enclosure row in the same book, 0.5 h. Worcester NCC's 6
  // panels and 3 managers had no row; the tester typed 1.5 h each (blind test set 11 job 01, round 3). An owner's call
  // (rule-evidence-audit.md, fix 183).
  r("cabling.panel", "Network", "Patch panel or cable manager, mount and dress", "panel", h(0.5, "cabling"), `${FIBER}!C101 (a rack mount enclosure, 0.5 h); the Copper Calculator buys patch panels and wire managers (C126:C131, C153:C154) with no hours row`),
  // Copper drops (EDC Copper Calculator, KAL-612 fix 176). Its hours are ROUNDUP(misc + install and terminate + rack and
  // plywood + test + tray, 0), C23 and C157:C161. A drop is a wallplate's cables: one cable 16/15 h, two 16/12, three 16/9,
  // four 16/6, each pulled and ended at both ends (C158). Plot gave 0 h for 99 jacks (blind test set 11 job 01) and listed
  // 66 data outlets and 15 WAPs under No rate (job 03).
  r("cabling.copper.setup", "Network", "Copper job set-up and misc", "job", h(4, "cabling"), `${COPPER}!C157 (4 + (phases - 1) x 6)`),
  r("cabling.drop.1", "Network", "Data drop, 1 cable: pull and terminate both ends", "wallplate", h(16 / 15, "cabling"), `${COPPER}!C158 (single drops x 16/15)`),
  r("cabling.drop.2", "Network", "Data drop, 2 cables: pull and terminate both ends", "wallplate", h(16 / 12, "cabling"), `${COPPER}!C158 (dual drops x 16/12)`),
  r("cabling.drop.3", "Network", "Data drop, 3 cables: pull and terminate both ends", "wallplate", h(16 / 9, "cabling"), `${COPPER}!C158 (triple drops x 16/9)`),
  r("cabling.drop.4", "Network", "Data drop, 4 cables: pull and terminate both ends", "wallplate", h(16 / 6, "cabling"), `${COPPER}!C158 (quad drops x 16/6)`),
  r("cabling.drop.factors", "Network", "Data drops, the calculator's run factors", "hour", h(1, "cabling"), `${COPPER}!C158 ((1 + A8:F8 + F9) x the drops; F9 the average run, D8 a warehouse)`),
  r("cabling.test", "Network", "Test and certify copper drops (7.5 jacks an hour)", "hour", h(1, "cabling"), `${COPPER}!D9, C160 (ROUNDUP(jacks / 7.5, 0))`),
  r("cabling.tray", "Network", "Cable tray, hang", "foot", h(1 / 3, "cabling"), `${COPPER}!C161 (feet of Cablofil / 3)`),
  r("cabling.ladder", "Network", "Ladder rack over a rack, to the back wall", "section", h(0.6, "cabling"), `${COPPER}!B9 (racks x 0.6, "Secure Above Rack to back wall with ladder rack?")`),
  r("cabling.copper.round", "Network", "Round copper hours up to whole hours", "hour", h(1, "cabling"), `${COPPER}!C23 (ROUNDUP of the hours, 0)`),
  // A Wi-Fi access point hung on its drop. The Copper Calculator prices the AP's cable as a drop and has no row to hang the
  // AP; the same book's "WAP removal & reinstall" is 4 days of the cabling crew for 57 WAPs (Bill of Materials D29,
  // =175*8*4): 0.56 h an AP. An owner's call (rule-evidence-audit.md, "Owner's calls (fix 176)").
  r("cabling.wap", "Network", "Wi-Fi access point, hang and connect", "access point", h(32 / 57, "cabling"), "EDC Copper Calculator book (Trenton McKnight, 6-11-2026), Bill of Materials!D29 (\"WAP removal & reinstall\", 32 h for 57 WAPs)"),
  // A new multipair copper backbone (a 25-pair voice riser). No EDC calculator has a row: Plot prices each 4 pairs as one
  // single-cable drop (C158, 16/15 h), times 1 + the calculator's riser factor (D8: between floors floor by floor 1.0,
  // between buildings 0.2). An owner's call (rule-evidence-audit.md, "Owner's calls (fix 176)").
  r("cabling.backbone.copper", "Network", "Copper backbone, pull and terminate (each 4 pairs, with the riser factor)", "4 pairs", h(16 / 15, "cabling"), `${COPPER}!C158 (16/15 h a cable) and D8 (riser factors)`),
  // Demolition: each Device on the Demolition List (Remove, or the old unit a Replace takes out) that no calculator row
  // already prices. EDC's calculators have no removal row (rule-evidence-audit.md, "Removing the old access system"). EDC's
  // own Trenton McKnight book prices "WAP removal & reinstall" at 4 days for 57 WAPs (Bill of Materials D29, =175*8*4, at
  // the cabling crew's $175): 0.56 h to take one down and put it back. Estimators start demolition at half the install
  // labor and 0.5 h a device or fixture (Mike Holt forum, "Labor units for demolition"); half of CORP PRICE's indoor camera
  // (C3, 1 h) is 0.5 h. A head-end box (panel, recorder, amplifier, supply) is half its install row: CORP PRICE's NVR rack
  // and mount (C6, 2 h) gives 1 h. Owner's call (rule-evidence-audit.md, "Owner's calls (fixes 144)"; blind test set 9
  // jobs 01, 03 and 04 priced no demolition).
  r("demo.device", "Demolition", "Take out an old device and make its cable safe", "device", h(0.5, "cabling"), `Half of ${IPRO}!C3 (1 h); Mike Holt forum, "Labor units for demolition" (0.5 h a device, half the install); EDC Copper Calculator book (Trenton McKnight, 5-29-2026), Bill of Materials!D29 ("WAP removal & reinstall", 32 h for 57 WAPs)`),
  // A kept alarm sensor recabled onto a NAPCO single-point module's new loop: its old wire comes out back to the old
  // panel, the raceway kept (Ptarmigan ES, blind test set 10 job 04, E001 "replace ... all associated wiring", "existing
  // raceway that contained security wiring may be reused"). No EDC calculator has a removal row; half the install, as
  // demo.device takes it (Mike Holt forum), of the DPI ONLY column's new wiring (H8, 2 h) is 1 h. Owner's call
  // (rule-evidence-audit.md, "Owner's calls (fix 169)").
  r("demo.alarm.wire", "Demolition", "Take out a kept alarm sensor's old wire", "cable run", h(1, "cabling"), `Half of ${AC_DPI}!H8 (Door Type 4, DPI ONLY: NEW WIRING, 2 h); Mike Holt forum, "Labor units for demolition" (half the install)`),
  r("demo.headend", "Demolition","Take out an old head-end box (panel, recorder, amplifier or supply)", "box", h(1, "cabling"), `Half of ${IPRO}!C6 ("NVR – Rack & Mount", 2 h)`),
];

/** What a company's `plot-labor-rates.json` may hold: new hours or dollars by rate id, new dollars an hour by crew id. */
export type LaborOverrides = {
  readonly rates?: Readonly<Record<string, { readonly hours?: number; readonly dollars?: number }>>;
  readonly crews?: Readonly<Record<string, number>>;
};

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

/**
 * The table with a company's changes on top. A rate keeps its kind: hours stay hours and dollars stay dollars.
 * Returns the table and what it could not use, in words, so a typo is never silent.
 */
export function laborTable(overrides: unknown = {}): { table: LaborTable; changed: string[]; problems: string[] } {
  const changed: string[] = [];
  const problems: string[] = [];
  const o = (overrides && typeof overrides === "object" ? overrides : {}) as LaborOverrides;
  const rateEdits = o.rates && typeof o.rates === "object" ? o.rates : {};
  const crewEdits = o.crews && typeof o.crews === "object" ? o.crews : {};
  for (const id of Object.keys(rateEdits)) if (!LABOR_RATES.some((rate) => rate.id === id)) problems.push(`No rate is "${id}". plot labor rates lists them.`);
  for (const id of Object.keys(crewEdits)) if (!LABOR_CREWS.some((crew) => crew.id === id)) problems.push(`No crew is "${id}". plot labor rates lists them.`);
  const crews = LABOR_CREWS.map((crew) => {
    const value = crewEdits[crew.id];
    if (value === undefined) return crew;
    if (!isNumber(value)) return problems.push(`Crew "${crew.id}" needs dollars an hour as a number.`), crew;
    changed.push(`crew ${crew.id}`);
    return { ...crew, dollarsPerHour: value, source: LABOR_RATES_FILE };
  });
  const rates = LABOR_RATES.map((rate) => {
    const edit = rateEdits[rate.id];
    if (!edit) return rate;
    const field = rate.hours !== undefined ? "hours" : "dollars";
    const value = (edit as Record<string, unknown>)[field];
    if (!isNumber(value)) return problems.push(`Rate "${rate.id}" takes ${field} as a number.`), rate;
    changed.push(rate.id);
    return { ...rate, [field]: value, source: LABOR_RATES_FILE };
  });
  return { table: { crews, rates }, changed, problems };
}
