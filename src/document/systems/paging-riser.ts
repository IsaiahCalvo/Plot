import { floorText } from "../floor-label.ts";
import { deviceField } from "../device.ts";
import { fmt, typicalCodeOf, type SystemHost } from "./host.ts";
import { closetSwitchWords } from "./closet-switch-name.ts";
import { isHead, lensDevices } from "./lens-roles.ts";
import { ampProduct, isAmplifier, isPagingSpeaker, pagingZones } from "./paging-zones.ts";
import type { RiserBox, RiserLink, SystemRiser } from "./riser-seed.ts";

/**
 * The paging riser (docs/reference/paging-design.md 5a): a bubble per zone
 * ("Zone 3 Halls: 12 speakers, 24 W @ 70 V, AMP-1-01 Ch 2") on the left,
 * the Nyquist head end in the middle, the phone system, LENS and bells on
 * the right. E7030 stations draw as one bundled line per floor, IP speakers
 * as CAT6 to the switch.
 */
export function pagingRiser(host: SystemHost): SystemRiser {
  const zones = pagingZones(host);
  const amps = host.devices.filter((d) => isAmplifier(host, d));
  const stations = host.devices.filter((d) => isPagingSpeaker(host, d) && typicalCodeOf(host, d) === "V14");
  const boxes: RiserBox[] = [];
  const links: RiserLink[] = [];
  for (const z of zones) {
    const volts = z.lineVs.map((v) => `${v} V`).join(" / ") || "70 V";
    // A zone past its amplifier's channels is on no channel (decisions audit 6): no line to the amplifier, a plain note instead.
    const feed = z.amp ? `, ${z.amp.device.name} Ch ${z.amp.channel}` : z.pastChannels ? ", no amplifier channel" : "";
    const ip = z.speakers.every((s) => s.ip);
    boxes.push({ id: `z-${z.key}`, col: 0, text: `Zone ${[z.number, z.name].filter(Boolean).join(" ")}: ${z.speakers.length} speaker${z.speakers.length === 1 ? "" : "s"}${ip ? " (IP)" : `, ${fmt(z.watts)} W @ ${volts}${feed}`}` });
    if (!ip && z.pastChannels) continue;
    links.push({ from: `z-${z.key}`, to: ip ? "switch" : z.amp ? `amp-${z.amp.device.id}` : "head", label: ip ? "A1 (CAT6) each" : `${z.code}${z.number ? `-Z${z.number}` : `, ${z.name}`} (${z.gauge}/2)` });
  }
  const floors = [...new Set(stations.map((d) => d.buildingFloor))].sort((a, b) => a - b);
  for (const f of floors) {
    const n = stations.filter((d) => d.buildingFloor === f).length;
    boxes.push({ id: `stn-${f}`, col: 0, text: `${floorText(f)}: ${n} classroom stations (speaker and call switch)` });
    links.push({ from: `stn-${f}`, to: "e7030", label: `U5 (${n})` });
  }
  boxes.push({ id: "head", col: 1, text: "Nyquist C4000: NQ-SYSCTRL, NQ-P0100 preamp, NQ-E7010 I/O, DDU250 desk mic (10U wall cabinet, UPS)" });
  boxes.push({ id: "switch", col: 1, text: "TL-SG1016PE switch, 8 PoE+ ports" });
  for (const a of amps) {
    const product = ampProduct(a, host);
    const watts = product?.rating ? `, ${product.channels ?? 2} x ${product.rating} W` : "";
    boxes.push({ id: `amp-${a.id}`, col: 1, text: `${a.name}: ${deviceField(a, "model") || product?.model || "NQ-A4060-G2"}${watts}` });
    links.push({ from: "switch", to: `amp-${a.id}`, label: "A1" });
  }
  if (stations.length) boxes.push({ id: "e7030", col: 1, text: `NQ-E7030 station bridges (${Math.ceil(stations.length / 24)})` });
  links.push({ from: "switch", to: "head", label: "A1" });
  boxes.push({ id: "phone", col: 2, text: "Phone system (by others): page code is All Call" });
  links.push({ from: "head", to: "phone", label: "HT813 ATA, RJ11" });
  if (lensDevices(host).some((x) => isHead(x.role))) {
    boxes.push({ id: "lens", col: 2, text: "LENS: emergency all-call" });
    links.push({ from: "head", to: "lens", label: "U3 into NQ-E7010 input 1" });
  }
  boxes.push({ id: "bells", col: 2, text: "Bells: Nyquist schedule; clocks share the school's NTP server" });
  // The head end's uplink lands on the closet switch, named as G02 names it; the amplifiers stay on the cabinet's TL-SG1016PE.
  const closetSw = closetSwitchWords(host, host.devices.filter((d) => typicalCodeOf(host, d) === "V17"));
  boxes.push({ id: "net", col: 2, text: closetSw ? `School network: ${closetSw}` : "School network (by others)" });
  links.push({ from: "switch", to: "net", label: "A1 uplink" });
  return {
    title: "Paging Riser",
    columns: ["Zones and Stations", "Head End (MDF)", "Phone, LENS, Bells"],
    boxes,
    links,
    notes: [
      "Each 70 V zone rides one bridged amplifier channel at 80% or less. 18/2 (U1) by default; 16/2 (U1H) where Bogen's wire loss chart asks for it.",
      ...(zones.length ? [] : ["No zones yet: type a Zone on each speaker (\"3 Halls\") and the zones each amplifier feeds (\"1, 2\")."]),
    ],
  };
}
