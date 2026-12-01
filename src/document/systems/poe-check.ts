import { deviceField, poeMasterStation, type Device } from "../device.ts";
import { productNamedIn } from "./products.ts";
import { finding, fmt, tagList, typicalOfDevice, type FindingSystem, type SystemFinding, type SystemHost } from "./host.ts";
import { wallFieldPlan } from "../wall-fields/columns.ts";
import type { Equipment } from "../links/types.ts";
import { isOwnersSwitch, ownerGivesPort } from "../links/owners-switch.ts";
import { closetNetworkBy, closetSettingOf } from "../closet-network.ts";
import { frontOf, rfisOf, type FrontMatter } from "../front-matter.ts";

/**
 * PoE budget per switch (paging-design.md 5f rule 10, lens-design.md 8 rule
 * 13, clock-design.md 4e): the class figure of every PoE Device whose
 * Patching names that switch, against the switch's budget. Plot counts a
 * part's own `poe` figure, the Nyquist IP speaker at 13 W (Class 3) and the
 * Sapling IP clocks by class. The budget is 110 W (TP-Link TL-SG1016PE, an
 * estimate) unless the switch Device's Model says "<n> W".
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

function poeBySwitch(host: SystemHost): Map<string, Device[]> {
  const bySwitch = new Map<string, Device[]>();
  const wattsOf = (d: Device): number => poeLoadOf(host, d);
  for (const d of host.devices) {
    const sw = d.patch.switch.trim();
    if (sw && wattsOf(d) > 0) bySwitch.set(sw, [...(bySwitch.get(sw) ?? []), d]);
  }
  return bySwitch;
}

/** An owner's switch with no model that feeds PoE: the budget is the owner's IT's to give. */
export type OwnersPoeQuestion = { readonly sw: string; readonly closet: string; readonly watts: number; readonly devices: readonly Device[] };

export function ownersPoeQuestions(host: SystemHost): OwnersPoeQuestion[] {
  return [...poeBySwitch(host)].flatMap(([sw, list]) => {
    if (host.devices.some((d) => d.name.toUpperCase() === sw.toUpperCase())) return [];
    const rack = rackSwitchWords(host, sw);
    const closet = !(rack && (wattsIn(rack.words) || rack.model.trim())) ? ownersUnknown(host, sw) : null;
    return closet ? [{ sw, closet, watts: list.reduce((sum, d) => sum + poeLoadOf(host, d), 0), devices: list }] : [];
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
  const bySwitch = poeBySwitch(host);
  for (const [sw, list] of bySwitch) {
    const watts = list.reduce((s, d) => s + poeLoadOf(host, d), 0);
    const named = host.devices.find((d) => d.name.toUpperCase() === sw.toUpperCase());
    const rack = named ? null : rackSwitchWords(host, sw);
    // The owner's switch with no model: nobody knows its budget, and the head end's TL-SG1016PE is not it (blind test
    // set 2, job 05 bug B4: "its budget is 110 W" on a switch the job never buys). Ask for it instead of guessing.
    const unknown = !named && !(rack && (wattsIn(rack.words) || rack.model.trim())) ? ownersUnknown(host, sw) : null;
    const system = poeSystem(host, list);
    // The set asks the owner's IT on the Pending RFI Log (ownersPoeRfiWords), as it leaves the ports to them, so this
    // warning is owed and passes job check: OWNCS failed job check on it with an RFI already asking (blind test 2 job 09 B2).
    if (unknown) {
      out.push(owedFinding(system, `poe-${sw}`, `Switch ${sw} is the owner's, and Plot does not know its PoE budget. It feeds ${fmt(watts)} W of PoE to ${tagList(list)}. The Pending RFI Log asks the owner's IT for it. To check it here, give its model: plot gear set <job> "${unknown}" ${sw} --model <part number>.`, list));
      continue;
    }
    const budget = Number(wattsIn(named ? deviceField(named, "model") : rack?.words ?? "") ?? DEFAULT_POE_BUDGET_W);
    const pct = (watts / budget) * 100;
    const words = `Switch ${sw} feeds ${fmt(watts)} W of PoE to ${tagList(list)}; its budget is ${fmt(budget, 0)} W${named ? "" : rack && wattsIn(rack.words) ? ` (${rack.model})` : " (Plot's default for a TL-SG1016PE, an estimate)"}.`;
    // A drawn rack switch can take a bigger catalog one in its slot: Newmark (hub job 142 gap 3) fixed 428 W with the
    // 600 W JL809A, which the warning never named.
    const bigger = rack?.closet && watts <= BIG_POE_W * 0.8 && rack.model.toUpperCase() !== BIG_POE_MODEL ? ` Or set the 600 W switch in its slot: plot gear set <job> "${rack.closet}" ${sw} --model ${BIG_POE_MODEL}.` : "";
    // A budget Plot only guessed, on a switch the Pending RFI Log already asks about: the answer is owed, so it is a note
    // that passes job check, as the owner's switch above is (blind test set 5 job 02 round 2: an RFI naming PoE and the
    // MDF left "SW-MDF feeds 90 W ... 110 W" failing job check and Issue).
    const guessed = !named && !(rack && wattsIn(rack.words));
    if (guessed && (pct > 80) && rfiAsks(host, sw)) out.push(owedFinding(system, `poe-${sw}`, `${words} The Pending RFI Log asks for its real budget.`, list));
    else if (pct > 100) out.push(finding(system, "fail", `poe-${sw}`, `${words} Move Blocks to another switch.${bigger}`, list));
    else if (pct > 80) out.push(finding(system, "warn", `poe-${sw}`, `${words} Keep it at 80% or less.`, list));
  }
  return out;
}

/** A typed Pending RFI Log row that asks about PoE on this switch, or on the closet it stands in. */
function rfiAsks(host: SystemHost, name: string): boolean {
  const doc = host as SystemHost & { readonly front?: FrontMatter; readonly equipment?: readonly Equipment[]; readonly closets?: readonly { id: string; name: string }[] };
  const item = (doc.equipment ?? []).find((one) => one.kind === "switch" && one.name.toUpperCase() === name.toUpperCase());
  const closet = item?.closetId ? (doc.closets ?? []).find((one) => one.id === item.closetId)?.name : undefined;
  const words = [name, ...(closet ? [closet] : [])].map((word) => word.toUpperCase());
  return rfisOf(frontOf(doc)).some((rfi) => /\bPoE\b/i.test(rfi.description) && words.some((word) => new RegExp(`(^|[^A-Z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^A-Z0-9]|$)`).test(rfi.description.toUpperCase())));
}

/** The closet of the owner's switch by this name that has no model, else null (links/owners-switch.ts). */
function ownersUnknown(host: SystemHost, name: string): string | null {
  const doc = host as SystemHost & { readonly equipment?: readonly Equipment[]; readonly closets?: readonly { id: string; name: string }[] };
  const item = (doc.equipment ?? []).find((one) => one.kind === "switch" && one.name.toUpperCase() === name.toUpperCase());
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

const wattsIn = (words: string): string | undefined => /(\d+(?:\.\d+)?)\s*W\b/i.exec(words)?.[1];

/**
 * A closet switch no Device stands for (SW-MDF, SW-2 on the wall): its own typed Model when it has one, else the
 * switch the closet's rack draws for it (JL675A, 370 W PoE; Kent, shared.md S24-4), as G02 and the parts list name it.
 */
function rackSwitchWords(host: SystemHost, name: string): { words: string; model: string; closet?: string } | null {
  const doc = host as SystemHost & { readonly equipment?: readonly Equipment[]; readonly overrides?: unknown };
  const item = (doc.equipment ?? []).find((one) => one.kind === "switch" && one.name.toUpperCase() === name.toUpperCase());
  if (!item) return null;
  const own = item.model ?? "";
  if (wattsIn(own)) return { words: own, model: own };
  if (item.model || !item.closetId || !("cableTypes" in doc)) return null;
  // Only a switch the closet's rack draws under that tag: a name typed in Patching alone is no rack switch.
  const gear = wallFieldPlan(doc as never).gear.find((one) => one.closet.key === item.closetId);
  const drawn = gear?.rack?.items.find((one) => one.kind === "networkSwitch" && one.tag.toUpperCase() === name.toUpperCase());
  return drawn ? { words: drawn.description, model: drawn.partNumber, closet: gear!.closet.name } : null;
}
