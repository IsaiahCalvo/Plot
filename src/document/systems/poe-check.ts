import { deviceField, type Device } from "../device.ts";
import { finding, fmt, tagList, typicalOfDevice, type SystemFinding, type SystemHost } from "./host.ts";
import { wallFieldPlan } from "../wall-fields/columns.ts";
import type { Equipment } from "../links/types.ts";

/**
 * PoE budget per switch (paging-design.md 5f rule 10, lens-design.md 8 rule
 * 13, clock-design.md 4e): the class figure of every PoE Device whose
 * Patching names that switch, against the switch's budget. Plot counts a
 * part's own `poe` figure, the Nyquist IP speaker at 13 W (Class 3) and the
 * Sapling IP clocks by class. The budget is 110 W (TP-Link TL-SG1016PE, an
 * estimate) unless the switch Device's Model says "<n> W".
 */

export const DEFAULT_POE_BUDGET_W = 110;

const KNOWN: readonly [RegExp, number][] = [
  [/NQ-S1810/i, 13],
  [/SAP-|SBP-.*2\.5/i, 4],
  [/SBP-/i, 15.4],
];

export function poeWattsOf(host: SystemHost, device: Device): number {
  const model = deviceField(device, "model");
  const parts = typicalOfDevice(host, device)?.wiring?.parts ?? [];
  const own = parts.filter((p) => p.role !== "remote" && !p.byOthers).reduce((s, p) => s + (p.poe?.watts ?? 0), 0);
  if (own) return own;
  for (const [re, w] of KNOWN) if (re.test(model) || parts.some((p) => re.test(p.productId) && p.role !== "remote")) return w * (parts.filter((p) => re.test(p.productId) && p.role !== "remote").length || 1);
  return 0;
}

export function poeChecks(host: SystemHost): SystemFinding[] {
  const out: SystemFinding[] = [];
  const bySwitch = new Map<string, Device[]>();
  for (const d of host.devices) {
    const sw = d.patch.switch.trim();
    if (sw && poeWattsOf(host, d) > 0) bySwitch.set(sw, [...(bySwitch.get(sw) ?? []), d]);
  }
  for (const [sw, list] of bySwitch) {
    const watts = list.reduce((s, d) => s + poeWattsOf(host, d), 0);
    const named = host.devices.find((d) => d.name.toUpperCase() === sw.toUpperCase());
    const rack = named ? null : rackSwitchWords(host, sw);
    const budget = Number(wattsIn(named ? deviceField(named, "model") : rack?.words ?? "") ?? DEFAULT_POE_BUDGET_W);
    const pct = (watts / budget) * 100;
    const words = `Switch ${sw} feeds ${fmt(watts)} W of PoE to ${tagList(list)}; its budget is ${fmt(budget, 0)} W${named ? "" : rack && wattsIn(rack.words) ? ` (${rack.model})` : " (Plot's default for a TL-SG1016PE, an estimate)"}.`;
    if (pct > 100) out.push(finding("paging", "fail", `poe-${sw}`, `${words} Move Devices to another switch.`, list));
    else if (pct > 80) out.push(finding("paging", "warn", `poe-${sw}`, `${words} Keep it at 80% or less.`, list));
  }
  return out;
}

const wattsIn = (words: string): string | undefined => /(\d+(?:\.\d+)?)\s*W\b/i.exec(words)?.[1];

/**
 * A closet switch no Device stands for (SW-MDF, SW-2 on the wall): its own typed Model when it has one, else the
 * switch the closet's rack draws for it (JL675A, 370 W PoE; Kent, shared.md S24-4), as G02 and the parts list name it.
 */
function rackSwitchWords(host: SystemHost, name: string): { words: string; model: string } | null {
  const doc = host as SystemHost & { readonly equipment?: readonly Equipment[]; readonly overrides?: unknown };
  const item = (doc.equipment ?? []).find((one) => one.kind === "switch" && one.name.toUpperCase() === name.toUpperCase());
  if (!item) return null;
  const own = item.model ?? "";
  if (wattsIn(own)) return { words: own, model: own };
  if (item.model || !item.closetId || !("cableTypes" in doc)) return null;
  // Only a switch the closet's rack draws under that tag: a name typed in Patching alone is no rack switch.
  const gear = wallFieldPlan(doc as never).gear.find((one) => one.closet.key === item.closetId);
  const drawn = gear?.rack?.items.find((one) => one.kind === "networkSwitch" && one.tag.toUpperCase() === name.toUpperCase());
  return drawn ? { words: drawn.description, model: drawn.partNumber } : null;
}
