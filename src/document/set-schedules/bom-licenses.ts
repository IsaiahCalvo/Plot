import type { Device } from "../device.ts";
import { defaultDeskStations } from "../desk-station-default.ts";
import { licenseTermsOf, type LicenseYears } from "./license-years.ts";
import { partQty, typicalCode } from "../typicals.ts";
import { typicalSystem, type BomSystem } from "./bom-systems.ts";
import { blockOf, typicalOf, type SetScheduleHost } from "./table.ts";
import { panelJob, type PanelHost } from "../panel-layout/index.ts";
import { familyOfModel } from "../panel-layout/doors.ts";
import { deviceBuilding } from "../closet-homes.ts";
import { isExisting, isOwnerFurnished } from "../device-status.ts";
import { deviceField } from "../device.ts";
import { isVerkadaDesk } from "../desk-station.ts";

/**
 * Verkada's cloud licenses, which every Verkada camera, door, intercom and
 * alarm panel needs and which EDC buys on every Verkada job. Sources: EDC's
 * Davion calculators (verkada-calc.xlsm Parts Calculator and Bill of
 * Materials, ac-calc.xlsx and alarms.xlsx Hardware+ BOM, 2026): 27 single-sensor
 * cameras take LIC-CAM-3Y-CAP, 18 CY53 dual-sensor cameras LIC-CAM-MLT2-3Y-CAP,
 * 4 CH53 four-sensor cameras LIC-CAM-MLT4-3Y-CAP, 11 card-reader doors
 * LIC-AC-3Y-CAP, the TD53 intercom door LIC-TD-3Y-CAP (Davion's calc bought no
 * door license for it; Hillsdale's scope does, and the rule follows it), the BP52 panel LIC-BX-MA-3Y-CAP, and its ACC-CEL-LTE-2 communicator
 * LIC-BX-CEL-3Y-CAP ("Cellular Backup License for BP32 or ACC-CEL-LTE-2"), and each
 * iPad desk station LIC-TX-3Y-CAP (Hillsdale's calc buys LIC-TX-10Y-CAP).
 * EDC's term is five years unless the job picks another (license-years.ts) (`plot schedule licenses`); the names and descriptions are Verkada's.
 * The Advanced Video Alarms license is one per site, however many BP52s the site has (Cape May PD's alarms
 * calc: "License for 1 Site" for two panels; Nov 9 audit A-8). Plot's site is the Device's building.
 *
 * i-PRO's MonitorCast takes one IPMC-UL per door past the door licenses its Mercury boards carry: MC-MP1502
 * and MC-MR52 carry 2, MC-LP1501 1, MC-MR16IN none (EDC's Manchester calc: 17 doors on one MP1502 buy 15
 * IPMC-UL; South Amboy's calc lists each board's included licenses; Nov 9 audit C-1). It has no term.
 * A lock on a gateway nets against the boards' licenses like a wired door: Manchester's 17 are all NDEB locks
 * on GWEs. South Amboy's calc types 80 for 96 doors with 18 licenses on its boards, the count of its NDEB
 * locks; by Manchester's sum it is 78, and Plot prints 78 (Nov 9 re-issue; Isaiah may overrule).
 */
type License = { readonly part: string; readonly description: string; readonly maker?: string };

const LIC = {
  camera: { part: "LIC-CAM-3Y-CAP", description: "Verkada 3-Year Camera License, Capacity Increase" },
  two: { part: "LIC-CAM-MLT2-3Y-CAP", description: "Verkada 3-Year Two-Camera Multisensor License, Capacity Increase" },
  four: { part: "LIC-CAM-MLT4-3Y-CAP", description: "Verkada 3-Year Four-Camera Multisensor License, Capacity Increase" },
  door: { part: "LIC-AC-3Y-CAP", description: "Verkada 3-Year Door License, Capacity Increase" },
  intercom: { part: "LIC-TD-3Y-CAP", description: "Verkada 3-Year Intercom License, Capacity Increase" },
  alarms: { part: "LIC-BX-MA-3Y-CAP", description: "Verkada 3-Year Advanced Video Alarms License" },
  // The Basic tier, picked by hand on an estimate (`schedule licenses --part LIC-BX-MA-3Y-CAP=LIC-BX-MB-3Y-CAP`, Midland Park gap 2).
  basicAlarms: { part: "LIC-BX-MB-3Y-CAP", description: "Verkada 3-Year Basic Video Alarms License" },
  // An SV environmental sensor (vape, air quality): one license each (Beaufort, hub job 111 gap 1).
  sensor: { part: "LIC-SV-3Y-CAP", description: "Verkada 3-Year Environmental Sensor License, Capacity Increase" },
  desk: { part: "LIC-TX-3Y-CAP", description: "Verkada 3-Year Desk Station License, Capacity Increase" },
  // A VX52 viewing station: one license each (Hardyston, hub job 129 gap 6: EDC's calc buys LIC-VX-5Y-CAP per VX52).
  viewer: { part: "LIC-VX-3Y-CAP", description: "Verkada 3-Year Viewing Station License, Capacity Increase" },
  cellular: { part: "LIC-BX-CEL-3Y-CAP", description: "Verkada 3-Year Cellular Backup License for BP32 or ACC-CEL-LTE-2, Capacity Increase" },
  // Brivo Access, the cloud service an ACS6100 runs on: one door subscription per reader door (Bethlehem Township, hub job 128
  // gap 2). Brivo sells it through dealers by quote and publishes no part number, so the row names it in words.
  brivo: { part: "Brivo Access Door", description: "Brivo Access Cloud Subscription, per Door (term and tier per Brivo quote)", maker: "Brivo" },
  // The door license the owner's access software takes for each door on a Mercury or AMAG panel (blind test 3 job 02, gap
  // 10: EDC's East Rockaway BOM buys 46 LIC-AC-1Y-CAP for 46 doors, one a door, on Verkada). LenelS2 OnGuard, Genetec
  // Synergis and AMAG Symmetry each license per reader or door and sell by quote, so the row names it in words and he
  // types the part (`schedule licenses --part`), or turns it off when the owner's software has room.
  softwareDoor: { part: "Door license", description: "Access Control Software Door License, per Door, for the owner's software (LenelS2 OnGuard, Genetec Synergis, AMAG Symmetry: part and term per its quote)", maker: "Per quote" },
  monitorCast: { part: "IPMC-UL", description: "Monitor Cast License per Door, VI/Monitor Cast", maker: "i-PRO" },
  // The door licenses the MC- boards bring, listed so the set shows them: EDC's OWNCS scope says "Eleven bundled reader
  // licenses cover ten active readers and one spare input" (1 MC-MP1502, 4 MC-MR52-S3B, 1 MC-MP1501; blind test 2 job 09
  // gap 3). They come with the boards, so the row buys nothing on its own.
  monitorCastBundled: { part: "Bundled with boards", description: "MonitorCast Door License, bundled with the i-PRO boards (no separate charge)", maker: "i-PRO" },
  // A third-party camera on a Video Insight server takes one i-PRO single camera license with maintenance (Bedminster,
  // hub job 141 gap 4: typed by hand as "confirm part"); an i-PRO or ADVIDIA camera comes with its own (licenseLines).
  // Eagle Eye Cloud VMS, one PR1 30-day licence per camera (Brandywine, hub job 160 gap 1: 38 domes buy 38). Eagle Eye:
  // "All subscriptions are priced per camera"; PR1 records the preview stream to the cloud, D30 keeps 30 days (AN045, een.com).
  // The SKU names the term in months, so a 3-year job buys EN-PR1-D30-36 and a 5-year one EN-PR1-D30-60.
  eagleEye: { part: "EN-PR1-D30-36", description: "Eagle Eye Cloud VMS PR1, 30-Day Cloud Retention, per Camera, 3 Years", maker: "Eagle Eye Networks" },
  // Verkada's license list (help.verkada.com/command/licensing/manage-your-licenses, read 2026-11-16): "One access IO
  // controller license per controller" (AX11), and alarms take "one license per device" for the BZ11 horn speaker.
  // "One cellular gateway license per cellular gateway" (GC31-E; West Milford park, hub job 57: EDC typed LIC-GC-5Y-CAP x2).
  ioController: { part: "LIC-AX-3Y-CAP", description: "Verkada 3-Year IO Controller License, Capacity Increase" },
  horn: { part: "LIC-BZ-3Y-CAP", description: "Verkada 3-Year Horn Speaker License, Capacity Increase" },
  cellGateway: { part: "LIC-GC-3Y-CAP", description: "Verkada 3-Year Cellular Gateway License, Capacity Increase" },
  // ButterflyMX bills its software a property a year, priced by units or employees (butterflymx.com/cost, read 2026-11-16);
  // EDC's River Edge calc buys one "Commercial Intercom Software, 9-15 suites, 1 year" line (hub job 2 gap 20). No dealer SKU.
  butterflyMx: { part: "Commercial Intercom Software", description: "ButterflyMX Commercial Intercom Software, per property, 1 year (tier by suites per ButterflyMX quote)", maker: "ButterflyMX" },
  // Genetec Security Center's video module, Omnicast: a base package, which "does not include camera licenses", and one
  // camera connection license "per camera, encoder, or decoder", a multisensor counting once (GSC-Om-E and GSC-Om-E-1C,
  // netcamcenter.com Genetec listings, read 2026-11-26). The MTA garage estimate buys "Genetec Security Center - Omnicast
  // Enterprise - license", 1 EA, for its 98 cameras (blind test set 6 job 01, Internal Estimate, VSS line 1), and the run
  // typed 135 camera licenses by hand (job 01 gap 6). Enterprise is that estimate's tier; `schedule licenses --part` swaps it.
  genetecBase: { part: "GSC-Om-E", description: "Genetec Security Center Omnicast Enterprise, base package; camera licenses are sold apart", maker: "Genetec" },
  genetecCamera: { part: "GSC-Om-E-1C", description: "Genetec Omnicast Enterprise Camera License, per camera (a multisensor counts once)", maker: "Genetec" },
  // Pelco VideoXpert Professional: "1 camera license for VideoXpert Pro plus one year SUP" (VXP-1C) or "plus three year SUP"
  // (VXP-1C-3Y), one per camera (Pelco VxP v3.1 product specification C4050S-F.a, 01/07/19). Waterfowl's spec 16852 names
  // VXP-1C-3Y on each camera and a VXP-P2-96-6-D server (blind test set 8 job 04); the run kept it as a Typical note.
  videoXpert: { part: "VXP-1C-3Y", description: "Pelco VideoXpert Professional 1 Camera License, with 3-Year Software Upgrade Plan", maker: "Pelco" },
  videoXpertOneYear: { part: "VXP-1C", description: "Pelco VideoXpert Professional 1 Camera License, with 1-Year Software Upgrade Plan", maker: "Pelco" },
  // Milestone XProtect: "Generally, you need one device license per hardware device with a camera" (doc.milestonesys.com,
  // Licenses explained, 2025R1, read 2026-12-02). The device license's part follows the XProtect tier, so the row names it in
  // words, as the door license does, and `schedule licenses --part` types the tier's part.
  milestone: { part: "XProtect device license", description: "Milestone XProtect Device License, one per camera (part by XProtect tier, per Milestone quote)", maker: "Milestone" },
  // Avigilon Control Center sells one camera channel license per camera in its Core, Standard or Enterprise edition (ACC 7
  // data sheet, Rev 7, Dec 2020: editions by cameras per server, ordering through Avigilon sales), so the row names it in words.
  avigilonAcc: { part: "ACC camera license", description: "Avigilon Control Center Camera Channel License, one per camera (edition per Avigilon quote)", maker: "Avigilon" },
  videoInsight: { part: "IPSVC-UL", description: "Video Insight Single Camera License and Maintenance, for a third-party camera on the Video Insight server", maker: "i-PRO" },
} as const satisfies Record<string, License>;

/** Door licenses a MonitorCast board comes with, by its part (i-PRO's own words on EDC's calcs). */
const BOARD_DOORS: Readonly<Record<string, number>> = { "MC-MP1502": 2, "MC-LP1502": 2, "MC-MR52": 2, "MC-LP1501": 1, "MC-MR16IN": 0 };

/** A license at the job's term: LIC-CAM-3Y-CAP becomes LIC-CAM-5Y-CAP, "3-Year" "5-Year". */
function forTerm(license: License, years: LicenseYears): License {
  if (years === 3) return license;
  // Eagle Eye bills a camera subscription for 1, 12, 36 or 60 months, the last number of the SKU ("HD1-D30-12: ... billed
  // every 12 months"; "All subscriptions are priced per camera": Eagle Eye AN045, Cloud VMS Subscriptions Explained,
  // een.com, read 2026-11-16). A 10-year job takes the longest Eagle Eye sells, 60 months, and says so.
  if (license.part.startsWith("EN-PR1-")) {
    const months = Math.min(years * 12, 60);
    const words = years * 12 > 60 ? "5 Years, Eagle Eye's longest term" : `${years} Year${years === 1 ? "" : "s"}`;
    return { ...license, part: license.part.replace(/-36$/, `-${months}`), description: license.description.replace(/\b3 Years\b/, words) };
  }
  return { part: license.part.replace(/-3Y-/, `-${years}Y-`), description: license.description.replace(/\b3-Year\b/, `${years}-Year`) };
}

/** The license a Verkada part takes, by its part number; a door's own license comes from the door, below. */
export function partLicense(partNumber: string): License | null {
  const part = partNumber.trim().toUpperCase();
  if (/^CY\d/.test(part)) return LIC.two;
  // A CH52-E too: Verkada's CH52-E datasheet lists LIC-CAM-MLT4 for it (docs.verkada.com, read 2026-11-10). The LIC-CH52-5Y
  // on Kent Place's old order is the SKU Verkada sold before and no longer does (B&H lists it "no longer available").
  if (/^CH\d/.test(part)) return LIC.four;
  // CR63-E: the remote LTE camera on its solar pole (Q9) takes the single-sensor license (Nov 9 audit A-4).
  if (/^C[BDFMPR]\d/.test(part)) return LIC.camera;
  if (/^TD\d/.test(part)) return LIC.intercom;
  if (/^BP\d/.test(part)) return LIC.alarms;
  if (/^SV\d/.test(part)) return LIC.sensor;
  if (/^VX\d/.test(part)) return LIC.viewer;
  if (part === "ACC-CEL-LTE-2") return LIC.cellular;
  if (/^AX\d/.test(part)) return LIC.ioController;
  if (/^BZ1\d/.test(part)) return LIC.horn;
  if (/^GC\d/.test(part)) return LIC.cellGateway;
  return null;
}

/** The words of a license part Plot knows, at the term its part number says (LIC-BX-MB-5Y-CAP: "5-Year Basic"). */
function licenseNamed(partNumber: string): string | undefined {
  const part = partNumber.trim().toUpperCase();
  const years = /-(\d+)Y-/.exec(part)?.[1];
  const base = part.replace(/-\d+Y-/, "-3Y-");
  const hit = (Object.values(LIC) as License[]).find((license) => license.part === base);
  return hit ? hit.description.replace(/\b3-Year\b/, `${years ?? 3}-Year`) : undefined;
}

const isVerkada = (maker: string) => maker.trim().toLowerCase() === "verkada";

export type LicenseLine = { readonly part: string; readonly description: string; readonly maker: string; readonly qty: number; readonly codes: ReadonlySet<string>; readonly ids: ReadonlySet<string>; readonly systems: ReadonlySet<BomSystem> };

/** The licenses the bought Devices need, one line per license, in Verkada's order above. */
export function licenseLines(host: SetScheduleHost, devices: readonly Device[]): LicenseLine[] {
  // The job lists no licenses (`plot schedule licenses <job> none`).
  if ((host as { readonly licensesOff?: true }).licensesOff) return [];
  const lines = new Map<string, { part: string; description: string; maker: string; qty: number; codes: Set<string>; ids: Set<string>; systems: Set<BomSystem>; sites?: Set<string> }>();
  // The job's license term (Camden gap 5); EDC's default is five years (license-years.ts). Doors, and intercoms with their
  // desk stations, may each take their own (Paterson gap 3: LIC-TD-5Y-CAP beside 3-year cameras).
  const terms = licenseTermsOf(host as never);
  const at = (license: License): License => forTerm(license, license === LIC.door ? terms.door : license === LIC.intercom || license === LIC.desk ? terms.intercom : terms.job);
  const add = (license: License, device: Device, code: string, system: BomSystem): void => {
    const line = lines.get(license.part) ?? { part: license.part, description: license.description, maker: license.maker ?? "Verkada", qty: 0, codes: new Set<string>(), ids: new Set<string>(), systems: new Set<BomSystem>() };
    if (license.part === at(LIC.alarms).part) {
      // One a site: a second panel in the same building adds its tag, not a second license.
      const site = deviceBuilding(host as never, device).trim().toLowerCase();
      line.sites ??= new Set<string>();
      if (!line.sites.has(site)) line.qty += 1;
      line.sites.add(site);
    } else line.qty += 1;
    line.codes.add(code);
    line.ids.add(device.id);
    line.systems.add(system);
    lines.set(license.part, line);
  };
  // Every door on a Verkada panel takes a door license, whoever furnishes its reader or lock: a wired door
  // on a port, a wireless lock on a gateway (Hillsdale S26-6, Avon 13). An intercom door that is its own
  // controller takes none: Verkada includes the door in the intercom license ("Configure a Video Intercom as
  // a 1-Door AC", help.verkada.com), and EDC's calculators buy it that way (St Leo's 9 door + 4 intercom,
  // Davion 11, Somerset 3 + 1). A scope that buys one anyway (Hillsdale's 90) adds it as an Other Item.
  const onVerkada = new Set<string>();
  const bought = new Set(devices.map((device) => device.id));
  // Counted a building at a time: South Amboy's two schools each run their own MonitorCast server, so the
  // Elementary School controller's included license is no use to the Middle/High School's doors.
  const pools = new Map<string, { doors: Device[]; included: number }>();
  const poolOf = (device: Device) => {
    const key = deviceBuilding(host as never, device).trim().toLowerCase();
    if (!pools.has(key)) pools.set(key, { doors: [], included: 0 });
    return pools.get(key)!;
  };
  const job = panelJob(host as unknown as PanelHost);
  // An exit reader is its door's second reader: the door buys one license (Haledon Municipal, hub job 98 gap 1).
  const exitReaders = new Set(job.doors.filter((door) => door.exitOf).map((door) => door.id));
  // A PIM400-1501 hub is its own MonitorCast controller, an LP1501 inside with its one door license: its AD-400
  // doors take a license each too (South Amboy's 11, which no panel port holds; Nov 9 audit).
  if (job.builds.some((build) => build.family === "ipro")) {
    const hubs = new Set<string>();
    for (const { door, gateway } of job.ownGateway ?? []) {
      if (!bought.has(door.lead.id)) continue;
      const pool = poolOf(gateway.lead);
      if (!pool.doors.includes(door.lead)) pool.doors.push(door.lead);
      if (!hubs.has(gateway.id) && bought.has(gateway.lead.id)) pool.included += BOARD_DOORS["MC-LP1501"]!;
      hubs.add(gateway.id);
    }
  }
  // A software license he already typed under Other Items stands: no second row.
  const typedSoftware = ((host as { readonly bomItems?: readonly { readonly description?: string; readonly partNumber?: string }[] }).bomItems ?? []).some((item) => /licen[cs]e/i.test(`${item.description ?? ""} ${item.partNumber ?? ""}`) && /door|reader|onguard|lenel|genetec|synergis|symmetry/i.test(`${item.description ?? ""} ${item.partNumber ?? ""}`));
  const softwareDoors = new Set<string>();
  for (const build of job.builds) {
    if (build.family === "ipro") {
      const monitorCast = poolOf(build.panel.device);
      const gateways = new Set(build.wireless.map((lock) => lock.gateway.id));
      const leads = [...build.landings.filter((landing) => !landing.input && !gateways.has(landing.door.id) && landing.door.typical?.kind !== "misc").map((landing) => landing.door.lead), ...build.wireless.map((lock) => lock.door.lead)];
      for (const lead of leads) if (bought.has(lead.id) && !monitorCast.doors.includes(lead)) monitorCast.doors.push(lead);
      if (bought.has(build.panel.device.id)) for (const board of build.boards) monitorCast.included += BOARD_DOORS[board.product.model.toUpperCase()] ?? 0;
    }
    // A Brivo subscription he already typed under Other Items (the rebuild's BAC-STD-DOOR row) stands: no second one.
    const typedBrivo = ((host as { readonly bomItems?: readonly { readonly description?: string; readonly partNumber?: string }[] }).bomItems ?? []).some((item) => /brivo/i.test(`${item.description ?? ""} ${item.partNumber ?? ""}`) && /subscription|\bBAC-/i.test(`${item.description ?? ""} ${item.partNumber ?? ""}`));
    if (build.family === "brivo" && !typedBrivo) {
      for (const landing of build.landings) {
        const lead = landing.door.lead;
        if (landing.input || landing.door.typical?.kind === "misc" || landing.door.exitOf || !bought.has(lead.id)) continue;
        const t = typicalOf(host, lead);
        add(LIC.brivo, lead, t ? typicalCode(t) : "", "Access Control");
      }
    }
    // Only a panel whose Model names Mercury or AMAG (LP1502, Lenel, Symmetry): a panel with no Model is Plot's guess from
    // its doors, and a job that names no access software has not said whose license it buys (the demo job's bare ACP).
    // A Lenel panel (its Model, or the job's Systems line or notes, name Lenel or OnGuard) has said whose software it
    // runs: OnGuard, one door license a door (blind test 6 job 02 gap 3: "No OnGuard door license row").
    // A subpanel enclosure (its Panel field names its controller, no Model of its own) runs on its controller's software:
    // its doors take the controller's licenses (blind test set 8 job 03 bug 2: three doors on ACP-2-01's MR52s, under
    // ACP-1-01's LP1502, bought none, so the BOM bought 9 for 12 doors).
    const head = build.panel.controller ? host.devices.find((device) => device.id === build.panel.controller!.id) : undefined;
    const named = build.panel.lenel ? "mercury" : familyOfModel(build.panel.model) ?? (head ? familyOfModel(deviceField(head, "model")) : null);
    if ((build.family === "mercury" || build.family === "amag") && (named === "mercury" || named === "amag") && !typedSoftware) {
      const gateways = new Set(build.wireless.map((lock) => lock.gateway.id));
      const leads = [...build.landings.filter((landing) => !landing.input && !gateways.has(landing.door.id) && landing.door.typical?.kind !== "misc" && !landing.door.exitOf).map((landing) => landing.door.lead), ...build.wireless.map((lock) => lock.door.lead)];
      for (const lead of leads) {
        if (!bought.has(lead.id) || softwareDoors.has(lead.id)) continue;
        softwareDoors.add(lead.id);
        const t = typicalOf(host, lead);
        add(LIC.softwareDoor, lead, t ? typicalCode(t) : "", "Access Control");
      }
    }
    if (build.family !== "verkada") continue;
    const gateways = new Set(build.wireless.map((lock) => lock.gateway.id));
    // An intercom door lands on a port only when he pins it there (`panel port`, its relay into the panel; Haledon,
    // hub job 98 gap 3: EDC's schedule lists D-1-02's TD33 on ACP-1-03 port 2 as a managed opening). It is then a door on
    // the AC panel, and Verkada sells "One door license per door on" AC62, AC42, AC41 and AC12, on top of "One Intercom
    // license per intercom device" (help.verkada.com/command/licensing/manage-your-licenses, read 2026-11-16). An intercom
    // that is its own 1-door controller (Plot's default) takes none: "You do not need a separate door license when
    // configuring the intercom as a 1-door controller" (help.verkada.com, Configure a Video Intercom as a 1-Door AC).
    // A door monitor point on an AUX input takes no door license (hub job 138 gap 1: EDC's calculator bought none).
    for (const landing of build.landings) if (!landing.input && !gateways.has(landing.door.id) && landing.door.typical?.kind !== "misc" && !landing.door.exitOf) onVerkada.add(landing.door.lead.id);
    for (const lock of build.wireless) onVerkada.add(lock.door.lead.id);
  }
  // A reader on a door a Door Block leads: the door took its license on the panel's count above, under the Door Block, so
  // the reader's own door Typical takes no second (blind test round 2 bug 1: one door, two licenses).
  const licensedDoorMembers = new Set(job.doors.filter((door) => onVerkada.has(door.lead.id)).flatMap((door) => door.members.filter((member) => member.id !== door.lead.id).map((member) => member.id)));
  // A license line he already typed under Other Items (Hardyston's LIC-VX before Plot counted it) stands: no second one.
  const typedParts = new Set(((host as { readonly bomItems?: readonly { readonly partNumber?: string }[] }).bomItems ?? []).map((item) => (item.partNumber ?? "").trim().toUpperCase()));
  // Only for the lines Plot began counting after the rebuilds typed them (VX, AX, BZ, GC). A typed door license is an
  // extra on top of Plot's count (Hillsdale's 90), so it never stands in for Plot's line.
  const standsAlone = new Set([LIC.viewer, LIC.ioController, LIC.horn, LIC.cellGateway].map((license) => at(license).part));
  const typedLine = (part: string): boolean => standsAlone.has(part) && typedParts.has(part);
  for (const device of devices) {
    const typical = typicalOf(host, device);
    if (!typical) {
      // A Door Block its reader's Typical draws names that Typical (blind test 01, round 3 bug 5: Item read ", A1", not "A1, B1").
      const doorTypical = onVerkada.has(device.id) ? job.doors.find((door) => door.lead.id === device.id)?.typical : undefined;
      if (onVerkada.has(device.id)) add(at(LIC.door), device, doorTypical ? typicalCode(doorTypical) : "", "Access Control");
      // The iPad desk station runs Verkada's Desk Station app, one license each: "One Desk Station license per iPad running
      // the Verkada Desk Station app" (help.verkada.com/command/licensing/manage-your-licenses); Hillsdale's calc, S26-7.
      // Not a phone of another maker's placed with the same figure (a Nyquist NQ-T1000: blind test 04, round 2 gap 8).
      if (blockOf(host, device)?.figure === "deskStation" && isVerkadaDesk(device)) add(at(LIC.desk), device, blockOf(host, device)?.name ?? "DS", "Intercom");
      continue;
    }
    // A desk station drawn with a Typical of his own still runs the app: one license, unless the Typical keys LIC-TX itself.
    // Not another maker's master station on its own Typical (K3 Aiphone IX-MV7-HB-L, K4 Grandstream GSC3570): it runs
    // no Verkada app, so it takes no Verkada license (KAL-612 fixes 129).
    const otherMaster = typical.kind === "intercom" && typical.parts.some((part) => !part.byOthers && /^(Aiphone|Grandstream|2N)$/i.test(part.maker.trim()));
    if (blockOf(host, device)?.figure === "deskStation" && !otherMaster && !typical.parts.some((part) => /^LIC-TX-/i.test(part.partNumber.trim()))) add(at(LIC.desk), device, typicalCode(typical), "Intercom");
    const code = typicalCode(typical);
    const system = typicalSystem(typical);
    const verkada = typical.parts.filter((part) => isVerkada(part.maker) && !part.byOthers && partQty(part) > 0);
    const found = verkada.flatMap((part) => partLicense(part.partNumber) ?? []);
    // An owner-furnished camera or intercom comes with its own license: the owner buys the unit and its seat (Schweid, hub job 101 gap 2,
    // a cable-and-terminate job bought five camera licenses). A door's license below still counts, whoever furnishes the reader.
    if (!isOwnerFurnished(device)) for (const license of new Set(found)) if (!typedLine(at(license).part)) add(at(license), device, code, system);
    // A door with Verkada hardware EDC buys takes one even with no panel drawn yet; an intercom that is its
    // door's controller (A9) takes one only on a panel's count above.
    if (onVerkada.has(device.id) || (typical.kind === "door" && verkada.length > 0 && !found.includes(LIC.intercom) && !exitReaders.has(device.id) && !licensedDoorMembers.has(device.id))) add(at(LIC.door), device, code, system || "Access Control");
  }
  // A desk station Plot buys for a site's intercoms runs the app too: one license each (desk-station-default.ts).
  for (const site of defaultDeskStations(host, devices)) add(at(LIC.desk), site.intercoms[0]!, "DS", "Intercom");
  // An existing camera kept on a Verkada Command Connector takes a camera license a channel (Hopatcong PD, hub job 67 gap 3:
  // 27 cameras stay on a CC500). Read off an Existing camera Device whose words say Command Connector or name a CC model.
  for (const device of host.devices) {
    if (!isExisting(device) || blockOf(host, device)?.categoryId !== "cameras") continue;
    if (!/command connector|\bCC\d{3}\b/i.test(`${device.description ?? ""} ${deviceField(device, "model")} ${deviceField(device, "location")}`)) continue;
    if (!typedLine(at(LIC.camera).part)) add(at(LIC.camera), device, "CC", "Video");
  }
  // Cameras that record to a Video Insight server: the job says so on a closet's contents, a gear edit (the NVR's model)
  // or a Device's words. Each third-party camera EDC buys takes one camera license; a typed line stands. An i-PRO or
  // ADVIDIA camera takes none, on a new server or an old one: "With VideoInsight VMS, there are no camera license fees
  // when using i-PRO and Advidia cameras" (i-pro.com, VMS Solution, read 2026-11-17; rule-evidence-audit.md).
  if (videoInsightJob(host) && !typedParts.has(LIC.videoInsight.part)) {
    for (const device of devices) {
      if (blockOf(host, device)?.categoryId !== "cameras" || isOwnerFurnished(device) || isExisting(device)) continue;
      const typical = typicalOf(host, device);
      if (typical?.parts.some((part) => isVerkada(part.maker)) || /verkada/i.test(deviceField(device, "model"))) continue;
      if (viLicensedCamera(typical?.parts ?? [], deviceField(device, "model"))) continue;
      add(LIC.videoInsight, device, typical ? typicalCode(typical) : "", "Video");
    }
  }
  // Cameras that record to Genetec Security Center (a Streamvault, or the job's words): one Omnicast camera license each
  // and one base package a job. A typed base package (GSC-Om-S, -P or -E, Omnicast's Standard, Professional and
  // Enterprise tiers) stands for Plot's base, and a typed camera license (GSC-Om-E-1C) for Plot's camera lines. Any other
  // GSC-Om add-on, such as a Federation license (GSC-Om-FED), adds to them and replaces neither (blind test set 6 job 01
  // bug 2: typing GSC-Om-FED wiped out the base and all 125 camera licenses).
  const typedBase = [...typedParts].some((part) => /^GSC-OM-[SPE]$/.test(part));
  const typedCameras = [...typedParts].some((part) => /^GSC-OM-[SPE]-\d*C$/.test(part));
  if (genetecJob(host) && !(typedBase && typedCameras)) {
    let first: Device | undefined;
    for (const device of devices) {
      if (blockOf(host, device)?.categoryId !== "cameras" || isOwnerFurnished(device) || isExisting(device)) continue;
      const typical = typicalOf(host, device);
      if (typical?.parts.some((part) => isVerkada(part.maker)) || /verkada/i.test(deviceField(device, "model"))) continue;
      if (eagleEyeCamera(typical?.parts ?? [], deviceField(device, "model"))) continue;
      first ??= device;
      if (!typedCameras) add(LIC.genetecCamera, device, typical ? typicalCode(typical) : "", "Video");
    }
    // An AXIS video door station is one more camera on Security Center: the Worcester NCC bid buys GSC-Om-E-1C for every
    // camera plus one, 21 for 20 cameras and the A8207 (p.3-4), then 23 for 22 (Addendum 1 p.10-11; blind test set 11 job 01).
    for (const device of devices) {
      if (typedCameras || isOwnerFurnished(device) || isExisting(device)) continue;
      const typical = typicalOf(host, device);
      const station = (typical?.parts ?? []).some((part) => !part.byOthers && partQty(part) > 0 && AXIS_STATION.test(`${part.maker} ${part.description} ${part.partNumber}`)) || (blockOf(host, device)?.categoryId === "intercoms" && AXIS_STATION.test(deviceField(device, "model")));
      if (!station) continue;
      first ??= device;
      add(LIC.genetecCamera, device, typical ? typicalCode(typical) : "", "Intercom");
    }
    // Security Center the owner already runs needs no new base package: NCC's district keeps its own (Addendum 3), and the
    // bid buys camera licenses only.
    if (first && !typedBase && !existingGenetec(host)) add(LIC.genetecBase, first, "", "Video");
  }
  // Cameras that record to a VMS the job names (Pelco VideoXpert, Milestone XProtect, Avigilon Control Center): one camera
  // license each, as Genetec's Omnicast above. Not on a Genetec or Video Insight job, which count their own; a typed line
  // of that VMS stands (KAL-612 fixes 140, blind test set 8 job 04: Pelco licenses could not be bought).
  const vms = genetecJob(host) || videoInsightJob(host) ? null : namedVms(host);
  if (vms) {
    const license = vms === "videoXpert" ? (terms.job === 1 ? LIC.videoXpertOneYear : LIC.videoXpert) : LIC[vms];
    const typedVms = [...typedParts].some((part) => (vms === "videoXpert" ? /^VXP-1C\b/ : vms === "milestone" ? /^XP\w*DL$|XPROTECT/ : /^ACC\d?-|^ACC CAMERA/).test(part));
    if (!typedVms) {
      for (const device of devices) {
        if (blockOf(host, device)?.categoryId !== "cameras" || isOwnerFurnished(device) || isExisting(device)) continue;
        const typical = typicalOf(host, device);
        if (typical?.parts.some((part) => isVerkada(part.maker)) || /verkada/i.test(deviceField(device, "model"))) continue;
        if (eagleEyeCamera(typical?.parts ?? [], deviceField(device, "model"))) continue;
        add(license, device, typical ? typicalCode(typical) : "", "Video");
      }
    }
  }
  // An Eagle Eye camera EDC buys takes one PR1 licence; so does an existing camera moved onto the job's CMVR, read off its
  // words (Arbor Terrace, hub job 165 gap 4: 7 new + 9 existing domes buy 16). A typed EN-PR1 line stands.
  const eagleEyeLicense = at(LIC.eagleEye);
  const typedEagleEye = [...typedParts].some((part) => part.startsWith("EN-PR1-"));
  if (!typedEagleEye) {
    let any = false;
    for (const device of devices) {
      if (blockOf(host, device)?.categoryId !== "cameras" || isOwnerFurnished(device) || isExisting(device)) continue;
      const typical = typicalOf(host, device);
      if (!eagleEyeCamera(typical?.parts ?? [], deviceField(device, "model"))) continue;
      add(eagleEyeLicense, device, typical ? typicalCode(typical) : "", "Video");
      any = true;
    }
    if (any) {
      for (const device of host.devices) {
        if (!isExisting(device) || blockOf(host, device)?.categoryId !== "cameras") continue;
        if (!/eagle ?eye|\bCMVR\b|\bbridge\b/i.test(`${device.description ?? ""} ${deviceField(device, "model")} ${deviceField(device, "location")}`)) continue;
        add(eagleEyeLicense, device, "EE", "Video");
      }
    }
  }
  // No Aruba Central subscription is bought for an Aruba AP: the one EDC Aruba design (Escher SRO, hub job 154) bought
  // none, and the Rahway jobs' APs are the District's. A job that sells Central types its Q9Y..AAE line under Other Items.
  // An AX11 IO controller he typed under Other Items (St John's, hub job 38 item 6; Adelphi, job 40 item 6: Plot draws no AX11
  // box) takes its controller license, one each, unless he typed the license too.
  const ioItems = ((host as { readonly bomItems?: readonly { readonly partNumber?: string; readonly maker?: string; readonly qty?: number; readonly id?: string }[] }).bomItems ?? []).filter((item) => /^AX11\b/i.test((item.partNumber ?? "").trim()));
  const ioLicense = at(LIC.ioController);
  if (ioItems.length && ![...typedParts].some((part) => /^LIC-AX-/.test(part))) {
    const qty = ioItems.reduce((sum, item) => sum + (Number.isFinite(item.qty) && item.qty! > 0 ? item.qty! : 1), 0);
    const line = lines.get(ioLicense.part) ?? { part: ioLicense.part, description: ioLicense.description, maker: "Verkada", qty: 0, codes: new Set<string>(), ids: new Set<string>(), systems: new Set<BomSystem>() };
    line.qty += qty;
    line.systems.add("Access Control");
    lines.set(ioLicense.part, line);
  }
  // ButterflyMX: one software subscription a property (butterflymx.com/cost), read as a building with a ButterflyMX intercom
  // EDC buys (River Edge, hub job 2 gap 20: one panel, one line). A typed ButterflyMX software line stands.
  const typedButterfly = ((host as { readonly bomItems?: readonly { readonly description?: string; readonly partNumber?: string; readonly maker?: string }[] }).bomItems ?? []).some((item) => /butterfly/i.test(`${item.maker ?? ""} ${item.description ?? ""}`) && /software|subscription|licen/i.test(`${item.description ?? ""} ${item.partNumber ?? ""}`));
  if (!typedButterfly) {
    const sites = new Set<string>();
    for (const device of devices) {
      if (isOwnerFurnished(device) || isExisting(device)) continue;
      const typical = typicalOf(host, device);
      // The maker, or the words, since the library key reads "Video Intercom, ButterflyMX 8 in. Surface" (door-butterflymx.ts).
      if (!typical?.parts.some((part) => /butterfly/i.test(`${part.maker} ${part.description} ${part.partNumber}`) && !part.byOthers && !part.existing && partQty(part) > 0)) continue;
      const site = deviceBuilding(host as never, device).trim().toLowerCase();
      const fresh = !sites.has(site);
      sites.add(site);
      if (fresh) add(LIC.butterflyMx, device, typicalCode(typical), "Intercom");
      else {
        const line = lines.get(LIC.butterflyMx.part)!;
        line.ids.add(device.id);
        line.codes.add(typicalCode(typical));
      }
    }
  }
  const short = [...pools.values()].filter((pool) => pool.doors.length > pool.included);
  const extra = short.reduce((sum, pool) => sum + pool.doors.length - pool.included, 0);
  // A line he already typed under Other Items (the rebuilt jobs added IPMC-UL by hand before Plot counted it) stands: no second one.
  const typed = ((host as { readonly bomItems?: readonly { readonly partNumber?: string }[] }).bomItems ?? []).some((item) => (item.partNumber ?? "").trim().toUpperCase() === LIC.monitorCast.part);
  if (extra > 0 && !typed) {
    // The reason on the line (i-PRO: "Door licenses are bundled when Mercury controllers are purchased from i-PRO",
    // i-pro.com MonitorCast Access sheet; IPMC-UL is i-PRO's per door fee): the doors less what the boards include.
    const doors = short.reduce((sum, pool) => sum + pool.doors.length, 0);
    const included = short.reduce((sum, pool) => sum + pool.included, 0);
    const reason = `${doors} door${doors === 1 ? "" : "s"} less ${included} the boards include`;
    const line = { part: LIC.monitorCast.part, description: `${LIC.monitorCast.description}: ${reason}`, maker: LIC.monitorCast.maker, qty: extra, codes: new Set<string>(), ids: new Set<string>(), systems: new Set<BomSystem>(["Access Control"]) };
    for (const door of short.flatMap((pool) => pool.doors)) {
      line.ids.add(door.id);
      const typical = typicalOf(host, door);
      if (typical) line.codes.add(typicalCode(typical));
    }
    lines.set(line.part, line);
  }
  // Every door within what the boards bring: the bundled licenses still show, as EDC's scope counts them.
  const covered = [...pools.values()].filter((pool) => pool.doors.length > 0 && pool.included > 0);
  if (short.length === 0 && covered.length > 0 && !typed) {
    const doors = covered.reduce((sum, pool) => sum + pool.doors.length, 0);
    const included = covered.reduce((sum, pool) => sum + pool.included, 0);
    const line = { part: LIC.monitorCastBundled.part, description: `${LIC.monitorCastBundled.description}: ${doors} door${doors === 1 ? "" : "s"} use ${doors} of ${included}`, maker: LIC.monitorCastBundled.maker, qty: included, codes: new Set<string>(), ids: new Set<string>(), systems: new Set<BomSystem>(["Access Control"]) };
    for (const door of covered.flatMap((pool) => pool.doors)) {
      line.ids.add(door.id);
      const typical = typicalOf(host, door);
      if (typical) line.codes.add(typicalCode(typical));
    }
    lines.set(line.part, line);
  }
  const order: string[] = Object.values(LIC).map((license) => at(license).part);
  // His own counts and parts (`plot schedule licenses --count, --part`): the estimate's word over Plot's rule.
  const edits = (host as { readonly licenseEdits?: Readonly<Record<string, { readonly qty?: number; readonly part?: string }>> }).licenseEdits ?? {};
  return [...lines.values()]
    .sort((a, b) => order.indexOf(a.part) - order.indexOf(b.part))
    .flatMap((line) => {
      const edit = edits[line.part];
      if (!edit) return [line];
      if (edit.qty === 0) return [];
      // A part he swapped in takes its own words when Plot knows it: the Basic tier printed "Advanced" (Midland Park gap 2).
      const known = edit.part ? licenseNamed(edit.part) : undefined;
      return [{ ...line, ...(edit.qty !== undefined ? { qty: edit.qty } : {}), ...(edit.part ? { part: edit.part } : {}), ...(known ? { description: known } : {}) }];
    });
}

/** An Eagle Eye camera: its Typical's camera is Eagle Eye's, or its typed model is an EN- part. */
function eagleEyeCamera(parts: readonly { readonly maker: string; readonly byOthers?: boolean }[], model: string): boolean {
  if (/^\s*EN-[A-Z]{2,6}-/i.test(model)) return true;
  if (model.trim()) return false;
  return parts.some((part) => /eagle ?eye/i.test(part.maker) && !part.byOthers);
}

/** An i-PRO (Panasonic) or ADVIDIA camera, which comes with its Video Insight license: by its typed model, else its Typical's camera. */
function viLicensedCamera(parts: readonly { readonly maker: string; readonly partNumber: string; readonly description?: string; readonly byOthers?: boolean }[], model: string): boolean {
  const own = /i-?pro|panasonic|advidia/i;
  if (model.trim()) return /^\s*WV-/i.test(model) || own.test(model);
  return parts.some((part) => own.test(part.maker) && !part.byOthers && (/^WV-/i.test(part.partNumber.trim()) || /camera/i.test(part.description ?? "")));
}

/** The job records to a Video Insight server: a closet's contents, a gear edit or a Device's words name it. */
function videoInsightJob(host: SetScheduleHost): boolean {
  const vi = /video\s?insight/i;
  const h = host as { readonly closets?: readonly { readonly contents?: readonly string[] }[]; readonly overrides?: unknown };
  if ((h.closets ?? []).some((closet) => (closet.contents ?? []).some((item) => vi.test(item)))) return true;
  if (h.overrides && vi.test(JSON.stringify(h.overrides))) return true;
  return host.devices.some((device) => vi.test(`${device.description ?? ""} ${deviceField(device, "model")}`));
}

/** The words that name each VMS Plot counts camera licenses for: its name, or its servers' parts (VideoXpert's VXP-). */
const VMS_WORDS: readonly ["videoXpert" | "milestone" | "avigilonAcc", RegExp][] = [
  ["videoXpert", /video ?xpert|\bVXP-[A-Z0-9]/i],
  ["milestone", /\bmilestone\b|\bx ?protect\b/i],
  ["avigilonAcc", /avigilon control center|avigilon unity|\bACC ?[5-9](?:\.\d+)?\b(?!-)/i],
];

/**
 * The VMS the job names, read where `genetecJob` reads: a closet's contents, a gear edit (a recorder's model or maker), a
 * Device's words, and the Sheets' Systems line.
 */
function namedVms(host: SetScheduleHost): "videoXpert" | "milestone" | "avigilonAcc" | null {
  const h = host as { readonly closets?: readonly { readonly contents?: readonly string[] }[]; readonly overrides?: unknown; readonly sections?: readonly { readonly sheets: readonly { readonly titleBlock?: { readonly systemsDescription?: string } }[] }[] };
  const texts = [
    ...(h.closets ?? []).flatMap((closet) => closet.contents ?? []),
    h.overrides ? JSON.stringify(h.overrides) : "",
    ...(h.sections ?? []).flatMap((section) => section.sheets.map((sheet) => sheet.titleBlock?.systemsDescription ?? "")),
    ...host.devices.map((device) => `${device.description ?? ""} ${deviceField(device, "model")}`),
  ].join("\n");
  return VMS_WORDS.find(([, words]) => words.test(texts))?.[0] ?? null;
}

/**
 * The job records to Genetec Security Center: a closet's contents, a gear edit (a Streamvault recorder) or a Device's words
 * name Genetec, Streamvault, Omnicast or Security Center.
 */
function genetecJob(host: SetScheduleHost): boolean {
  // A door controller "Powered by Genetec" (Sy-A1210G) runs on Security Center too (Worcester NCC bid: "Genetec as the
  // surveillance/security control software"), and so does a job whose Systems line or a Sheet note names it ("the
  // existing Genetec Security Center", the tester's note on that job).
  const words = /genetec|stream\s?vault|omnicast|security center|\bSV-\d{4}|"NVRSV"|\bSy-A12\d\d/i;
  const h = host as { readonly closets?: readonly { readonly contents?: readonly string[] }[]; readonly overrides?: unknown };
  if ((h.closets ?? []).some((closet) => (closet.contents ?? []).some((item) => words.test(item)))) return true;
  if (h.overrides && words.test(JSON.stringify(h.overrides))) return true;
  if ([...systemsLines(host), ...sheetNotes(host)].some((line) => words.test(line))) return true;
  return host.devices.some((device) => words.test(`${device.description ?? ""} ${deviceField(device, "model")}`));
}

/** An AXIS network video door station (A8105, A8207). */
const AXIS_STATION = /\baxis\b.*\bA8[12]\d\d\b|\bA8[12]\d\d-VE\b/i;

/** The Sheets' Systems lines. */
function systemsLines(host: SetScheduleHost): string[] {
  const h = host as { readonly sections?: readonly { readonly sheets: readonly { readonly titleBlock?: { readonly systemsDescription?: string } }[] }[] };
  return (h.sections ?? []).flatMap((section) => section.sheets.map((sheet) => sheet.titleBlock?.systemsDescription ?? ""));
}

/** The Sheets' notes. */
function sheetNotes(host: SetScheduleHost): string[] {
  const h = host as { readonly sections?: readonly { readonly sheets: readonly { readonly notes?: { readonly notes: readonly { readonly text: string }[] } | null }[] }[] };
  return (h.sections ?? []).flatMap((section) => section.sheets.flatMap((sheet) => sheet.notes?.notes.map((note) => note.text) ?? []));
}

/** The job says Security Center is the owner's already: "existing Genetec" in a closet's contents, a Systems line, a Sheet note or a Device's words. */
function existingGenetec(host: SetScheduleHost): boolean {
  const words = /\bexisting\b[^.\n]{0,30}\b(?:genetec|security center|omnicast)\b|\b(?:genetec|security center|omnicast)\b[^.\n]{0,30}\b(?:existing|by (?:the )?owner)\b/i;
  const h = host as { readonly closets?: readonly { readonly contents?: readonly string[] }[] };
  const texts = [
    ...(h.closets ?? []).flatMap((closet) => closet.contents ?? []),
    ...systemsLines(host),
    ...sheetNotes(host),
    ...host.devices.map((device) => `${device.description ?? ""} ${deviceField(device, "model")}`),
  ];
  return texts.some((text) => words.test(text));
}
