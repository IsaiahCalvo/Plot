import { deviceField, poeMasterStation, type Device } from "../device.ts";
import { productNamedIn } from "./products.ts";
import { finding, fmt, tagList, typicalOfDevice, type FindingSystem, type SystemFinding, type SystemHost } from "./host.ts";
import { wallFieldPlan } from "../wall-fields/columns.ts";
import type { Equipment } from "../links/types.ts";
import { isOwnersSwitch, ownerGivesPort } from "../links/owners-switch.ts";
import { closetNetworkBy, closetSettingOf, closetSwitchByOthers } from "../closet-network.ts";
import { homeClosetOf } from "../links/closets.ts";
import { closetNameIn, type NamedCloset } from "../closets.ts";
import { jobOwnerFurnishes } from "../owner-furnish.ts";
import { frontOf, rfisOf, type FrontMatter } from "../front-matter.ts";
import { partsRating, switchPoe } from "../gear-ratings.ts";
import { supplyPoeOf, type SupplyPoe } from "../part-ratings-known.ts";

/**
 * PoE budget per switch (paging-design.md 5f rule 10, lens-design.md 8 rule
 * 13, clock-design.md 4e): the class figure of every PoE Device whose
 * Patching names that switch, against the switch's budget. Plot counts a
 * part's own `poe` figure, the Nyquist IP speaker at 13 W (Class 3) and the
 * Sapling IP clocks by class. The budget is the one the user
 * entered for the switch (its Specs, or the part typed in its closet), else
 * the known one of its model, else the "<n> W" its Model says. With none of
 * them it is 110 W (TP-Link TL-SG1016PE, an estimate).
 */

export const DEFAULT_POE_BUDGET_W = 110;
/** The catalog's biggest PoE switch (wall-fields/catalog.ts SW48BT): HPE Aruba Instant On 1960, 600 W. */
const BIG_POE_MODEL = "JL809A";
const BIG_POE_W = 600;

/**
 * Sapling's IP clocks: the SAP analog (SAP-4BS-12R-0) and the SBP 3000-series digital (SBP 3100). Hanwha's camera
 * mounts are SBP too (SBP-300WM, SBP-329HM), so a bare "SBP-" read a multi-sensor camera's wall mount as a clock and
 * filed its switch's PoE overload under "Clocks" (blind test set 7 job 03 bug 1).
 */
const SAPLING_IP = /\bSAP-\d|\bSBP[\s-]?3\d{3}\b/i;

const KNOWN: readonly [RegExp, number][] = [
  [/NQ-S1810/i, 13],
  [/\bSAP-\d|\bSBP[\s-]?3\d{3}\b.*2\.5/i, 4],
  [SAPLING_IP, 15.4],
];

export function poeWattsOf(host: SystemHost, device: Device): number {
  const model = deviceField(device, "model");
  const parts = typicalOfDevice(host, device)?.wiring?.parts ?? [];
  const own = parts.filter((p) => p.role !== "remote" && !p.byOthers).reduce((s, p) => s + (p.poe?.watts ?? 0), 0);
  if (own) return own;
  for (const [re, w] of KNOWN) if (re.test(model) || parts.some((p) => re.test(p.productId) && p.role !== "remote")) return w * (parts.filter((p) => re.test(p.productId) && p.role !== "remote").length || 1);
  // An intercom master station by its typed Model: the IX-MV7-W's 802.3af class figure (intercom-products.ts).
  if (!parts.length && poeMasterStation(model)) return productNamedIn(model, (one) => one.system === "access")?.poeW ?? 0;
  return 0;
}

/**
 * A Verkada AC12 on the owner's network runs on the owner's switch: 802.3at PoE+, 30 W (Verkada help center, "Power I/O
 * on the AC12"), with no injector (EDC's Ringwood, Rev A, 3-2-2026: "POE+ will be required to power the AC12 unit").
 * On EDC's network it takes its own PoE++ injector (set-schedules/bom.ts), so the switch feeds it nothing.
 */
export const AC12_POE_W = 30;

function ownersAc12Watts(host: SystemHost, device: Device): number {
  if (!/^\s*(?:verkada\s+)?ac[\s-]?12\b/i.test(deviceField(device, "model"))) return 0;
  const doc = host as SystemHost & { readonly equipment?: readonly Equipment[] };
  const name = device.patch.switch.trim().toUpperCase();
  const item = (doc.equipment ?? []).find((one) => one.kind === "switch" && one.name.toUpperCase() === name);
  return item?.closetId && closetNetworkBy(doc as never, item.closetId) === "others" ? AC12_POE_W : 0;
}

/** paging for a Nyquist IP part, clock for a Sapling IP clock, else null (a camera, an intercom, a reader). */
function poeSystemOf(host: SystemHost, device: Device): FindingSystem | null {
  const ids = [deviceField(device, "model"), ...(typicalOfDevice(host, device)?.wiring?.parts ?? []).filter((p) => p.role !== "remote").map((p) => p.productId)];
  if (ids.some((id) => /NQ-/i.test(id))) return "paging";
  if (ids.some((id) => SAPLING_IP.test(id))) return "clock";
  return null;
}

/**
 * The system a switch's PoE line is filed under: paging or clocks when every Block it feeds is one, else PoE. OWNCS
 * (blind test 2 job 09 bug 1) read "Paging: Switch SW-MDF ..." for an intercom on a job with no paging.
 */
function poeSystem(host: SystemHost, list: readonly Device[]): FindingSystem {
  const systems = new Set(list.map((device) => poeSystemOf(host, device)));
  const only = systems.size === 1 ? [...systems][0] : null;
  return only ?? "poe";
}

const poeLoadOf = (host: SystemHost, d: Device): number => poeWattsOf(host, d) || ownersAc12Watts(host, d);

type EquipmentHost = SystemHost & { readonly equipment?: readonly Equipment[]; readonly closets?: readonly NamedCloset[] };

/**
 * The closet switch a Device's Patching names. Two closets can each hold a second switch named SW-2: Worcester's
 * Chandler and Rice Square MDFs both did, and the check added their loads into one switch and held them to Chandler's
 * 8-port budget, "SW-2 feeds 535.5 W ... budget is 124 W (JL681A)" (blind test set 11 job 02 round 3, gap G5; KAL-612
 * fixes 182). So a name two closets share picks the one in the Device's own closet.
 */
function switchItemOf(host: SystemHost, name: string, device?: Device): Equipment | undefined {
  const doc = host as EquipmentHost;
  const named = (doc.equipment ?? []).filter((one) => one.kind === "switch" && one.name.toUpperCase() === name.toUpperCase());
  if (named.length < 2 || !device || !doc.closets) return named[0];
  const home = homeClosetOf(doc as never, device)?.closet.id;
  return named.find((one) => one.closetId === home) ?? named[0];
}

/** One switch's PoE load: its name, the closet it hangs in when another closet has a switch of the same name, its Devices. */
type SwitchLoad = { readonly sw: string; readonly item?: Equipment; readonly shared: boolean; readonly devices: Device[] };

function poeBySwitch(host: SystemHost): SwitchLoad[] {
  const bySwitch = new Map<string, SwitchLoad>();
  const wattsOf = (d: Device): number => poeLoadOf(host, d);
  for (const d of host.devices) {
    const sw = d.patch.switch.trim();
    if (!sw || wattsOf(d) <= 0) continue;
    const item = switchItemOf(host, sw, d);
    const key = `${sw.toUpperCase()}\u0000${item?.closetId ?? ""}`;
    const load = bySwitch.get(key) ?? { sw, item, shared: false, devices: [] };
    load.devices.push(d);
    bySwitch.set(key, load);
  }
  const loads = [...bySwitch.values()];
  const names = loads.map((load) => load.sw.toUpperCase());
  return loads.map((load) => ({ ...load, shared: names.filter((name) => name === load.sw.toUpperCase()).length > 1 }));
}

/** "SW-2", or "SW-2 in IDF 1" when another closet has a switch of that name too ("SW-2 in MDF, Rice Square" on a campus). */
function switchWords(host: SystemHost, load: SwitchLoad): string {
  const all = (host as EquipmentHost).closets ?? [];
  const mine = load.shared && load.item?.closetId ? all.find((one) => one.id === load.item!.closetId) : undefined;
  const closet = mine ? closetNameIn(mine, all) : undefined;
  return closet ? `${load.sw} in ${closet}` : load.sw;
}

/** An owner's switch with no model that feeds PoE: the budget is the owner's IT's to give. */
export type OwnersPoeQuestion = { readonly sw: string; readonly closet: string; readonly watts: number; readonly devices: readonly Device[] };

export function ownersPoeQuestions(host: SystemHost): OwnersPoeQuestion[] {
  return poeBySwitch(host).flatMap((load) => {
    if (host.devices.some((d) => d.name.toUpperCase() === load.sw.toUpperCase())) return [];
    const closet = ownersUnknownOf(host, load);
    return closet ? [{ sw: load.sw, closet, watts: load.devices.reduce((sum, d) => sum + poeLoadOf(host, d), 0), devices: load.devices }] : [];
  });
}

/**
 * The Pending RFI Log's row for each owner's switch whose PoE budget nobody gave: the owner's IT sizes it, as it gives
 * the ports ("port by owner IT"). EDC's OWNCS scope: "OWNCS sizes PoE and backup power using EDC's requirements ...
 * Confirm actual switch" (blind test 2 job 09 bug B2). A typed RFI that already asks about PoE on that switch or its
 * closet stands for it.
 */
export function ownersPoeRfiWords(host: SystemHost, typed: readonly string[]): string[] {
  return ownersPoeQuestions(host).flatMap((q) => {
    const named = (text: string) => /\bPoE\b/i.test(text) && (text.toUpperCase().includes(q.sw.toUpperCase()) || text.toUpperCase().includes(q.closet.toUpperCase()));
    if (typed.some(named)) return [];
    return [`Owner's IT: confirm the PoE budget of switch ${q.sw} in ${q.closet}. It feeds ${fmt(q.watts)} W to ${tagList(q.devices)}.`.slice(0, 200)];
  });
}

const owedFinding = (system: FindingSystem, rule: string, text: string, devices: readonly Device[]): SystemFinding => ({ ...finding(system, "warn", rule, text, devices), owed: true });

export function poeChecks(host: SystemHost): SystemFinding[] {
  const out: SystemFinding[] = [];
  for (const load of poeBySwitch(host)) {
    const { sw, devices: list } = load;
    const said = switchWords(host, load);
    const rule = load.shared ? `poe-${said}` : `poe-${sw}`;
    const watts = list.reduce((s, d) => s + poeLoadOf(host, d), 0);
    const named = host.devices.find((d) => d.name.toUpperCase() === sw.toUpperCase());
    const rack = named ? null : rackSwitchWords(host, load.item);
    // The owner's switch with no model: nobody knows its budget, and the head end's TL-SG1016PE is not it (blind test
    // set 2, job 05 bug B4: "its budget is 110 W" on a switch the job never buys). Ask for it instead of guessing.
    const unknown = named ? null : ownersUnknownOf(host, load);
    const system = poeSystem(host, list);
    // The set asks the owner's IT on the Pending RFI Log (ownersPoeRfiWords), as it leaves the ports to them, so this
    // warning is owed and passes job check: OWNCS failed job check on it with an RFI already asking (blind test 2 job 09 B2).
    if (unknown) {
      out.push(owedFinding(system, rule, `Switch ${said} is the owner's, and Plot does not know its PoE budget. It feeds ${fmt(watts)} W of PoE to ${tagList(list)}. The Pending RFI Log asks the owner's IT for it. To check it here, give its model: plot gear set <job> "${unknown}" ${sw} --model <part number>.`, list));
      continue;
    }
    const own = named ? deviceBudget(host, named) : null;
    const depends = (own ?? rack)?.depends;
    if (depends) {
      const finds = supplyFinding(system, rule, `Switch ${said} feeds ${fmt(watts)} W of PoE to ${tagList(list)}`, watts, depends, !!named, list);
      if (finds) out.push(finds);
      continue;
    }
    const budget = (named ? own?.watts : rack?.watts) ?? DEFAULT_POE_BUDGET_W;
    const pct = (watts / budget) * 100;
    const words = `Switch ${said} feeds ${fmt(watts)} W of PoE to ${tagList(list)}; its budget is ${fmt(budget, 0)} W${named ? "" : rack?.watts ? ` (${rack.model}${rack.on ? ` with ${rack.on}` : ""})` : " (Plot's default for a TL-SG1016PE, an estimate)"}.`;
    // A drawn rack switch can take a bigger catalog one in its slot: Newmark (hub job 142 gap 3) fixed 428 W with the
    // 600 W JL809A, which the warning never named.
    const bigger = rack?.closet && watts <= BIG_POE_W * 0.8 && rack.model.toUpperCase() !== BIG_POE_MODEL ? ` Or set the 600 W switch in its slot: plot gear set <job> "${rack.closet}" ${sw} --model ${BIG_POE_MODEL}.` : "";
    // A budget Plot only guessed, on a switch the Pending RFI Log already asks about: the answer is owed, so it is a note
    // that passes job check, as the owner's switch above is (blind test set 5 job 02 round 2: an RFI naming PoE and the
    // MDF left "SW-MDF feeds 90 W ... 110 W" failing job check and Issue).
    const guessed = !named && !rack?.watts;
    if (guessed && (pct > 80) && rfiAsks(host, sw, load.item)) out.push(owedFinding(system, rule, `${words} The Pending RFI Log asks for its real budget.`, list));
    else if (pct > 100) out.push(finding(system, "fail", rule, `${words} Move Blocks to another switch.${bigger}`, list));
    else if (pct > 80) out.push(finding(system, "warn", rule, `${words} Keep it at 80% or less.`, list));
  }
  return out;
}

/** A typed Pending RFI Log row that asks about PoE on this switch, or on the closet it stands in. */
function rfiAsks(host: SystemHost, name: string, item: Equipment | undefined): boolean {
  const doc = host as SystemHost & { readonly front?: FrontMatter } & EquipmentHost;
  const closet = item?.closetId ? (doc.closets ?? []).find((one) => one.id === item.closetId)?.name : undefined;
  const words = [name, ...(closet ? [closet] : [])].map((word) => word.toUpperCase());
  return rfisOf(frontOf(doc)).some((rfi) => /\bPoE\b/i.test(rfi.description) && words.some((word) => new RegExp(`(^|[^A-Z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^A-Z0-9]|$)`).test(rfi.description.toUpperCase())));
}

/**
 * The closet of the owner's switch whose PoE budget nobody gave, else null: an owner's switch with no model
 * (links/owners-switch.ts), or, on a job the owner furnishes (`job furnish owner`), a switch by others whose model only
 * Plot picked, by its port count, that would warn. Worcester's district furnishes its own PoE switches (bid page 60, two CX 6300M at
 * Chandler); Plot's 8-port and 24-port picks for its second switches failed PoE, a must-fix nobody on the job could act
 * on (blind test set 11 job 02 round 3, gap G5; KAL-612 fixes 182). A model he typed (gear set) is checked as typed.
 */
function ownersUnknownOf(host: SystemHost, load: SwitchLoad): string | null {
  const rack = rackSwitchWords(host, load.item);
  if (!(rack && (rack.watts || rack.model.trim()))) return ownersUnknown(host, load.item);
  const doc = host as EquipmentHost;
  const item = load.item;
  if (!item || !rack.assumed || !item.closetId || !jobOwnerFurnishes(doc as never) || !closetSwitchByOthers(doc as never, item.closetId)) return null;
  // Only where Plot's pick would warn: a load it carries passes as before.
  const budget = rack.watts ?? DEFAULT_POE_BUDGET_W;
  if (load.devices.reduce((sum, d) => sum + poeLoadOf(host, d), 0) <= budget * 0.8) return null;
  return rack.closet ?? (doc.closets ?? []).find((one) => one.id === item.closetId)?.name ?? null;
}

/** The closet of the owner's switch that has no model, else null (links/owners-switch.ts). */
function ownersUnknown(host: SystemHost, item: Equipment | undefined): string | null {
  const doc = host as EquipmentHost;
  // An existing closet's switch by others is the owner's existing one too, as its rack prints it ("Owner's existing PoE
  // switch, field verify"): blind test set 7 job 03 bug 1 held it to the TL-SG1016PE's 110 W. A new closet's switch by
  // others keeps the guessed budget (KAL-612 fixes 73 item 6).
  if (!item || item.model?.trim() || !(isOwnersSwitch(doc as never, item) || existingClosetSwitch(doc, item))) return null;
  return (doc.closets ?? []).find((one) => one.id === item.closetId)?.name ?? "MDF";
}

/** A switch by others, not set EDC's, in a closet whose wall is the owner's existing one (closet add --wall existing). */
function existingClosetSwitch(doc: SystemHost, item: Equipment): boolean {
  return !!item.closetId && !item.deviceId && closetSettingOf(doc as never, item.closetId)?.wall === "existing" && ownerGivesPort(doc as never, item);
}

/**
 * A switch whose budget turns on the power supplies fitted, which nobody gave: quiet while one supply carries the load
 * at 80%, a must-fix past what two give, else a warning that names both figures and where to type the right one.
 */
function supplyFinding(system: FindingSystem, rule: string, feeds: string, watts: number, row: SupplyPoe, block: boolean, list: readonly Device[]): SystemFinding | null {
  if (watts <= row.one * 0.8) return null;
  if (watts > row.two) return finding(system, "fail", rule, `${feeds}. A ${row.part} gives ${row.two} W at most with two ${row.supplyW} W supplies. Move Blocks to another switch.`, list);
  const where = block ? "its Specs" : "its closet card";
  return finding(system, "warn", rule, `${feeds}. Plot does not know its budget: a ${row.part} gives ${row.one} W with one ${row.supplyW} W supply and ${row.two} W with two. Type its number in ${where}, under "PoE it can give in all".`, list);
}

type Budget = { watts?: number; on?: string; depends?: SupplyPoe };

/** A switch Block's own budget: its Typical's Specs, else its Model. */
function deviceBudget(host: SystemHost, device: Device): Budget {
  const parts = (typicalOfDevice(host, device)?.wiring?.parts ?? []).filter((part) => part.role !== "remote" && !part.byOthers);
  const watts = partsRating(parts, "poeBudgetW");
  if (watts) return { watts };
  const said = switchPoe({ partNumber: deviceField(device, "model") });
  return said.watts || said.depends ? said : switchPoe({ partNumber: parts.map((part) => part.productId ?? "").find((product) => supplyPoeOf(product)) ?? "" });
}

/**
 * A closet switch no Device stands for (SW-MDF, SW-2 on the wall): its own typed Model when it has one, else the
 * switch the closet's rack draws for it (JL675A, 370 W PoE; Kent, shared.md S24-4), as G02 and the parts list name it.
 * assumed: the rack's model is Plot's own pick, not one he typed or changed with gear set.
 */
function rackSwitchWords(host: SystemHost, item: Equipment | undefined): (Budget & { model: string; closet?: string; assumed?: boolean }) | null {
  const doc = host as SystemHost & { readonly equipment?: readonly Equipment[]; readonly overrides?: unknown };
  if (!item) return null;
  const own = item.model ?? "";
  const said = switchPoe({ partNumber: own });
  if (said.watts || said.depends) return { ...said, model: own };
  if (item.model || !item.closetId || !("cableTypes" in doc)) return null;
  // Only a switch the closet's rack draws under that tag: a name typed in Patching alone is no rack switch.
  const gear = wallFieldPlan(doc as never).gear.find((one) => one.closet.key === item.closetId);
  const drawn = gear?.rack?.items.find((one) => one.kind === "networkSwitch" && one.tag.toUpperCase() === item.name.toUpperCase());
  return drawn ? { ...switchPoe(drawn), model: drawn.partNumber, closet: gear!.closet.name, assumed: !drawn.hand?.includes("model") && !drawn.typed } : null;
}
