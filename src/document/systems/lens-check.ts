import { deviceField, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { ATS_SIGN_CODE, cliRef, extraIntegrators } from "./lens-sign-typicals.ts";
import { cableCodesOf, finding, fmt, gaugeOf, runLengths, tagList, type SystemFinding, type SystemHost } from "./host.ts";
import { headName, isButton, isHead, isStrobe, lensDevices, strobeProduct, type LensDevice } from "./lens-roles.ts";
import { baseHoldsStrobes, batteryNeedAh, isVirtual, LENS2_BASE_STROBES, lensPlan, voltageDrop, type LensPlan, type SupplyLoad } from "./lens-power.ts";
import { sameTagGroups } from "../tag-buildings.ts";
import { lensWiringFindings } from "./lens-wiring-check.ts";
import { strobeTypicalSwaps } from "./lens-strobe-typicals.ts";
import { ETHERNET_MAX_RUN_FT } from "../max-run.ts";

/**
 * The LENS checks (docs/reference/lens-design.md 8): police path, supply and
 * output budgets, battery, strobe voltage drop, home runs, network runs,
 * reset path, loop guard and supervision. Each finding is one sentence that
 * says what is wrong and what to do.
 */

const L = "lens";
const STROBE_MIN_V = 10.5;
const SUPPLY_V = 13.8;

export function lensChecks(host: SystemHost): SystemFinding[] {
  const list = lensDevices(host);
  if (!list.length) return [];
  const out: SystemFinding[] = [];
  const heads = list.filter((x) => isHead(x.role));
  const buttons = list.filter((x) => isButton(x.role)).map((x) => x.device);
  const strobes = list.filter((x) => isStrobe(x.role)).map((x) => x.device);
  policePath(out, heads, buttons);
  const power = lensPlan(list);
  autoExpNote(out, power);
  if (power.orphans.length) out.push(finding(L, "fail", "no-supply", `Add a LENS head end: ${tagList(power.orphans)} ${power.orphans.length === 1 ? "has" : "have"} no supply to land on.`, power.orphans));
  if (power.chained.length) out.push(finding(L, "fail", "daisy", `Give ${tagList(power.chained)} ${power.chained.length === 1 ? "its own home run" : "their own home runs"}: EDC never daisy-chains strobes. Set Panel to a head end or expansion.`, power.chained));
  if (power.unknown.length) out.push(finding(L, "warn", "panel", `Check the Panel on ${tagList(power.unknown)}: it names no LENS head end or expansion, so Plot lands ${power.unknown.length === 1 ? "it" : "them"} where there is room.`, power.unknown));
  for (const load of power.loads) supplyChecks(out, load, power);
  strobeTypicals(out, host, power);
  strobeRuns(out, host, strobes);
  for (const s of strobes) {
    const model = deviceField(s, "model");
    if (/clear|white/i.test(model)) out.push(finding(L, "warn", "clear", `Use a blue lens on ${s.name}: a clear strobe means fire. LENS strobes are blue unless the district plan says otherwise.`, [s]));
    if (/facp|nac|fire/i.test(deviceField(s, "panel"))) out.push(finding(L, "fail", "nac", `Move ${s.name} off the fire alarm: LENS strobes never ride an FACP circuit. Link to the fire alarm only by a dry contact.`, [s]));
  }
  networkRuns(out, host, list);
  if (strobes.length && !list.some((x) => x.role === "bb2" || x.role === "bb4" || x.role === "ldbWired" || x.role === "rss")) {
    // Strobes with no lockdown button at all are set off from another system (Rutgers gap 15: InformaCast and
    // Verkada), which resets them too: a note, not a fault.
    // A LENS IP head end resets from InformaCast through its "Reset and Strobes" relay, as EDC's designs draw it
    // with no button box (job 127 gap 3): a note. A LENS-2 has no such path, so it still needs a Reset key.
    if (buttons.length && heads.length && heads.every((h) => h.role === "headIp")) out.push(finding(L, "info", "reset", "IP lockdown buttons have no reset key: InformaCast resets the strobes through the head end's \"Reset and Strobes\" relay. Add a button box with Reset if the school wants one on the wall."));
    else if (buttons.length) out.push(finding(L, "warn", "reset", "Add a button box with Reset: IP lockdown buttons have no reset key, so nothing on the plan turns the strobes off."));
    else out.push(finding(L, "info", "reset", "No lockdown button on the plan: the strobes are set off and reset from another system (InformaCast, Verkada, the phone system). Say which in the notes."));
  }
  // Head ends at two sites on their own Sheets are two systems, not two controllers that trigger each other (job 127 gap 1).
  const bySite = new Map<string, LensDevice[]>();
  for (const h of heads) bySite.set(h.site ?? "", [...(bySite.get(h.site ?? "") ?? []), h]);
  // Head ends the job only keeps (both existing) are the owner's systems as they stand: the job adds no link between
  // them, so no TDR is owed. Two existing LENS IP heads, one in each building of a campus, failed the set though
  // nothing ties them (Brigantine, blind test set 4 job 04 bug 4). EDC's TDR is for controllers it links, each
  // building's contact to the other (multi-building LENS3 flowchart, docs/reference/lens-design.md item 6).
  const linked = [...bySite.values()].filter((group) => group.length > 1 && group.some((h) => isWork(h.device))).flat();
  const tdr = linked.filter((h) => !/tdr/i.test(deviceField(h.device, "model")));
  if (linked.length > 1 && tdr.length) out.push(finding(L, "fail", "tdr", `Add a TDR (time delay relay) each way between ${tagList(linked.map((h) => h.device))}: two LENS controllers that trigger each other loop without one. Note "TDR" in each head end's Model.`, tdr.map((h) => h.device)));
  // One EverAlert integrator a system, the other ATS signs on Wi-Fi (blind test set 4, job 04 bug 2).
  for (const { keep, extra } of extraIntegrators(host)) {
    const one = extra.length === 1;
    out.push(finding(L, "warn", "ats-integrator", `Set ${tagList(extra)} to Type ${ATS_SIGN_CODE}: ${keep.name}'s EverAlert integrator serves every signboard in the system over Wi-Fi, so ${one ? "it buys" : "each buys"} a second integrator and an 18/2 it does not need. plot device set <job> ${extra.map((d) => cliRef(host, d)).join(" ")} --typical ${ATS_SIGN_CODE}`, extra));
  }
  for (const h of heads.filter((x) => x.role === "head2")) out.push(finding(L, "info", "pbx", `${h.device.name}: the phone code trigger needs two analog station ports (Trig1, Trig2) and jumper J3 on ENA.`, [h.device]));
  const wired = list.filter((x) => x.role === "ldbWired" || isStrobe(x.role)).map((x) => x.device);
  if (wired.length) out.push(finding(L, "info", "unsupervised", "Wired lockdown stations and strobe runs are not supervised: LENS is not a listed fire or mass notification panel. The page says so in its notes.", wired));
  dupes(out, list, host.sections);
  out.push(...lensWiringFindings(host));
  return out;
}

/** A strobe whose Typical draws the other supply prints the wrong picture (lens-strobe-typicals.ts). */
function strobeTypicals(out: SystemFinding[], host: SystemHost, power: LensPlan): void {
  for (const group of strobeTypicalSwaps(host, undefined, power)) {
    const one = group.strobes.length === 1;
    const where = group.onExp ? "the LENS expansion" : "a head-end relay";
    out.push(finding(L, "warn", `strobe-typical-${group.code}`, `Set ${tagList(group.strobes)} to Type ${group.code}: ${one ? "it lands" : "they land"} on ${where}, but ${one ? "its" : "their"} Typical draws the other supply. plot device strobe-typicals <job> sets every strobe to the Typical for where it lands.`, group.strobes));
  }
}

function policePath(out: SystemFinding[], heads: readonly LensDevice[], buttons: readonly Device[]): void {
  if (!buttons.length) return;
  if (!heads.length) {
    out.push(finding(L, "fail", "police", `Add a LENS head end: ${tagList(buttons)} ${buttons.length === 1 ? "reaches" : "reach"} no police call. Alyssa's Law needs every lockdown button linked to police.`, buttons));
    return;
  }
  if (heads.every((h) => h.role === "head2")) {
    // LENS-3 is the LENS-2 board with a wireless base: the same one dialer. It reads as itself (Amity Orange, blind test round 3 gap 4).
    const names = [...new Set(heads.map((h) => headName(h.device, h.role)))].sort().join(" and ");
    out.push(finding(L, "warn", "police-one", `Only the dialer calls police on this ${names} job. Keep its phone line live, or add an InformaCast 911 call as a second path.`, heads.map((h) => h.device)));
  }
}

/** Expansions Plot adds are a note, not a must-fix (ruling 2026-10-03, decisions audit 3 C6). */
function autoExpNote(out: SystemFinding[], power: LensPlan): void {
  if (!power.added.length) return;
  const ids = new Set(power.added.map((d) => d.id));
  // One line per head end: three schools' expansions all read "beside LENS-1-01" (Great Meadows, hub job 163 gap 3).
  const where = (supply: { readonly site?: string; readonly building?: string }) => `${supply.site ?? ""}\u0000${supply.building ?? ""}`;
  const groups = new Map<string, SupplyLoad[]>();
  for (const load of power.loads) if (ids.has(load.supply.device.id)) groups.set(where(load.supply), [...(groups.get(where(load.supply)) ?? []), load]);
  for (const [key, loads] of groups) {
    const own = power.loads.find((l) => l.supply.role !== "exp" && where(l.supply) === key)?.supply;
    const head = own?.device ?? power.loads.find((l) => l.supply.role !== "exp")?.supply.device;
    // Each school numbers its own tags, so two schools both have LENS-1-01: name the school too.
    const at = groups.size > 1 && own?.place ? ` at ${own.place}` : "";
    const exps = loads.map((l) => l.supply.device);
    const strobes = loads.flatMap((l) => l.strobes);
    const one = exps.length === 1;
    out.push(finding(L, "info", "auto-exp", `Plot adds ${tagList(exps)} beside ${head?.name ?? "the head end"}${at} for ${strobes.length} ${strobes.length === 1 ? "strobe" : "strobes"}: the head end holds only so many at 80%. To place ${one ? "it" : "them"} yourself, put an EXP on the plan.`, [...(head ? [head] : []), ...strobes]));
  }
}

function supplyChecks(out: SystemFinding[], load: SupplyLoad, power: LensPlan): void {
  const { model, supply } = load;
  const tag = supply.device.name;
  const hasExp = power.loads.some((l) => l.supply.role === "exp");
  const real = (list: readonly Device[]) => list.filter((d) => !isVirtual(d));
  const pct = (load.totalA / model.ratingA) * 100;
  const guess = [...model.base.filter((b) => b.estimate).map((b) => b.estimate!), ...(load.strobes.some((s) => strobeProduct(s).estimate) ? [strobeProduct(load.strobes.find((s) => strobeProduct(s).estimate)!).estimate!] : [])];
  const est = guess.length ? ` (${guess.join("; ")}.)` : "";
  const fix = !power.autoAllowed && !hasExp
    ? "Move strobes off it, or take \"No EXP\" out of its Model so Plot adds an expansion"
    : supply.role === "exp" || hasExp ? "Move strobes to another expansion" : "Add a LENS expansion (EXP) for the extra strobes";
  const words = `${tag} carries ${fmt(load.totalA)} A on its ${fmt(model.ratingA, 0)} A ${model.psu} (${fmt(pct, 0)}%).`;
  // A LENS-2 base on 14 strobes or fewer is as EDC sells it (lens-power.ts baseHoldsStrobes): a question, not a must-fix.
  if (pct > 100 && baseHoldsStrobes(load) && !power.loads.some((l) => l.supply.role === "exp" && (l.supply.building ?? "") === (supply.building ?? ""))) out.push(finding(L, "warn", "psu", `${words} EDC's LENS-2 base takes up to ${LENS2_BASE_STROBES} strobes with no expansion, so Plot adds none. Check the strobes' current with the maker, or put an EXP on the plan.${est}`, real([supply.device, ...load.strobes])));
  else if (pct > 100) out.push(finding(L, "fail", "psu", `${words} ${fix}.${est}`, real([supply.device, ...load.strobes])));
  else if (pct > 80) out.push(finding(L, "warn", "psu", `${words} Keep it at 80% or less: ${fix[0]!.toLowerCase()}${fix.slice(1)}.${est}`, real([supply.device, ...load.strobes])));
  load.outputAmps.forEach((amps, i) => {
    if (amps > model.outputA) out.push(finding(L, "fail", `output${i + 1}`, `${tag} output ${i + 1} carries ${fmt(amps)} A of strobes, over its ${fmt(model.outputA)} A limit (${model.outputWords}). Spread the strobes or add an expansion.`, real([supply.device])));
  });
  if (supply.role === "head2" && load.strobes.length > 14) out.push(finding(L, "warn", "positions", `${tag} has ${load.strobes.length} strobes; the punch block holds 7 per circuit (14). Put the rest on a LENS Exp-2.`, real([supply.device])));
  if (model.batteryAh > 0) {
    const need = batteryNeedAh(load.baseA, load.totalA);
    if (need > model.batteryAh) out.push(finding(L, "warn", "battery", `${tag} needs a ${fmt(need)} Ah battery for 4 hours standby and 15 minutes of strobes; the cabinet holds ${model.batteryAh} Ah. Use a bigger battery or move strobes.${est}`, real([supply.device])));
  }
}

function strobeRuns(out: SystemFinding[], host: SystemHost, strobes: readonly Device[]): void {
  const runs = runLengths(host);
  for (const s of strobes) {
    const codes = cableCodesOf(host, s);
    const gauge = codes.map((c) => gaugeOf(host, c)).find((g): g is number => g !== null) ?? 18;
    const feet = runs.get(s.id);
    if (codes.length > 1) out.push(finding(L, "warn", "cables", `${s.name} lists ${codes.length} cables. A strobe takes one 18/2 home run (S1).`, [s]));
    if (feet === undefined) continue;
    const amps = strobeProduct(s).steadyA!;
    const drop = voltageDrop(amps, feet, gauge);
    if (gauge > 18 && feet > 50) out.push(finding(L, "fail", "gauge", `Use 18/2 (S1) for ${s.name}: ${gauge} AWG is too thin for a ${feet} ft strobe run.`, [s]));
    else if (drop > SUPPLY_V - STROBE_MIN_V) out.push(finding(L, "fail", "drop", `${s.name} loses ${fmt(drop)} V on ${feet} ft of ${gauge} AWG, so it gets ${fmt(SUPPLY_V - drop)} V; it needs ${STROBE_MIN_V} V. Use 16/2 or land it on a closer expansion.`, [s]));
    else if (feet > 250) out.push(finding(L, "warn", "long", `${s.name} runs ${feet} ft. Past 250 ft, check the voltage at the strobe (${fmt(SUPPLY_V - drop)} V here).`, [s]));
  }
}

function networkRuns(out: SystemFinding[], host: SystemHost, list: readonly LensDevice[]): void {
  const runs = runLengths(host);
  const ip = list.filter((x) => x.role === "ldbIp" || x.role === "headIp");
  for (const { device } of ip) {
    const feet = runs.get(device.id);
    if (feet !== undefined && feet > ETHERNET_MAX_RUN_FT) out.push(finding(L, "fail", "cat6", `${device.name} runs ${feet} ft of CAT6; CAT6 stops at ${ETHERNET_MAX_RUN_FT} ft. Add a closer switch.`, [device]));
  }
  const ports = new Map<string, Device[]>();
  for (const device of host.devices) {
    const { switch: sw, switchPort: port } = device.patch;
    if (sw.trim() && port.trim()) ports.set(`${sw.trim()}|${port.trim()}`, [...(ports.get(`${sw.trim()}|${port.trim()}`) ?? []), device]);
  }
  for (const { device } of list.filter((x) => x.role === "ldbIp")) {
    const key = `${device.patch.switch.trim()}|${device.patch.switchPort.trim()}`;
    const shared = ports.get(key) ?? [];
    if (shared.length > 1) out.push(finding(L, "warn", "port", `Give ${device.name} its own switch port: it shares ${device.patch.switch} port ${device.patch.switchPort} with ${tagList(shared.filter((d) => d !== device))}.`, shared));
  }
}

function dupes(out: SystemFinding[], list: readonly LensDevice[], sections?: SystemHost["sections"]): void {
  // Inside one Building only: two schools may each have LDS-1-01 (blind test 04, KAL-672).
  for (const { building, devices } of sameTagGroups(list.map((x) => x.device), sections)) out.push(finding(L, "warn", "tag", `Give each Block its own tag: ${devices.length} LENS Blocks${building ? ` in ${building}` : ""} are ${devices[0]!.name}.`, devices));
}
