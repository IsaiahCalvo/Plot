import { deviceField, type Device } from "../device.ts";
import { finding, fmt, tagList, typicalOfDevice, type SystemFinding, type SystemHost } from "./host.ts";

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
    const budget = Number(/(\d+(?:\.\d+)?)\s*W\b/i.exec(named ? deviceField(named, "model") : "")?.[1] ?? DEFAULT_POE_BUDGET_W);
    const pct = (watts / budget) * 100;
    const words = `Switch ${sw} feeds ${fmt(watts)} W of PoE to ${tagList(list)}; its budget is ${fmt(budget, 0)} W${named ? "" : " (Plot's default for a TL-SG1016PE, an estimate)"}.`;
    if (pct > 100) out.push(finding("paging", "fail", `poe-${sw}`, `${words} Move Devices to another switch.`, list));
    else if (pct > 80) out.push(finding("paging", "warn", `poe-${sw}`, `${words} Keep it at 80% or less.`, list));
  }
  return out;
}
