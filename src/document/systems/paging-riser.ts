import { fireAlarmInterfaceNote } from "./paging-backup.ts";
import { pagingPlanOf } from "../paging-plan.ts";
import { floorText } from "../floor-label.ts";
import { deviceField, type Device } from "../device.ts";
import { systemHead } from "../closet-homes.ts";
import { homeClosetOf } from "../links/index.ts";
import { fmt, typicalCodeOf, typicalOfDevice, type SystemHost } from "./host.ts";
import { closetSwitchWords } from "./closet-switch-name.ts";
import { HEAD_SWITCH_MODEL, headSwitchOf } from "./paging-head-switch.ts";
import { headSwitchSkipped, inOwnersRack, nyquistOnOwnersNetwork } from "./paging-owner-gear.ts";
import { isHead, lensDevices } from "./lens-roles.ts";
import { ampChannelPlan, ampOutputPlan, ampZones, ampProduct, isAmplifier, isPagingSpeaker, pagingZones } from "./paging-zones.ts";
import type { RiserBox, RiserLink, SystemRiser } from "./riser-seed.ts";
import { isSchoolJob } from "../paging-speaker-default.ts";

/**
 * The paging riser (docs/reference/paging-design.md 5a): a bubble per zone
 * ("Zone 3 Halls: 12 speakers, 24 W @ 70 V, AMP-1-01 Ch 2") on the left,
 * the Nyquist head end in the middle, the phone system, LENS and bells on
 * the right. E7030 stations draw as one bundled line per floor, IP speakers
 * as CAT6 to the switch.
 */
/** A part a riser box names: gear, not its rack, shelf, power strip or outlet. */
const NAMED_KINDS = new Set(["amplifier", "pagingInterface", "networkSwitch", "other", "controller"]);
const productWords = (productId: string) => productId.replace(/\s*\(by others\)\s*$/i, "");

/**
 * The paging riser (docs/reference/paging-design.md 5a): a bubble per zone
 * ("Zone 3 Halls: 12 speakers, 24 W @ 70 V, AMP-1-01 Ch 2") on the left,
 * the job's own head end in the middle, the phone system, LENS and bells on
 * the right. E7030 stations draw as one bundled line per floor, IP speakers
 * as CAT6 to the switch. The head end is the job's: a Nyquist C4000 when its
 * Typical holds the NQ-SYSCTRL or its amplifiers are Nyquist, else the parts its
 * Typical names (Specialty Steel, S13: an Algo 8301 into a TPU600-G2, no switch,
 * no Nyquist, no school network).
 */
export function pagingRiser(host: SystemHost): SystemRiser {
  const zones = pagingZones(host);
  const amps = host.devices.filter((d) => isAmplifier(host, d));
  // The head end: the PA Device, else an amplifier whose Typical holds its own paging interface.
  const partsOf = (d: Device) => (typicalOfDevice(host, d)?.wiring?.parts ?? []).filter((p) => p.role !== "remote");
  const pa = host.devices.filter((d) => systemHead(host as never, d) === "pa");
  const heads = pa.length ? pa : amps.filter((a) => partsOf(a).some((p) => p.kind === "pagingInterface"));
  const headIds = new Set(heads.map((d) => d.id));
  const headParts = heads.flatMap(partsOf);
  const has = (re: RegExp) => headParts.some((p) => re.test(p.productId));
  const nyquist = has(/NQ-SYSCTRL/i) || (!heads.length && amps.some((a) => /^NQ-/i.test(ampProduct(a, host)?.model ?? "")));
  const switchPart = headParts.find((p) => p.kind === "networkSwitch");
  const sip = !nyquist && has(/\bAlgo 83\d\d\b/i);
  const stations = host.devices.filter((d) => isPagingSpeaker(host, d) && typicalCodeOf(host, d) === "V14");
  const ipZones = zones.some((z) => z.speakers.some((s) => s.ip && !s.onLine));
  // A head end on the owner's network buys no switch, HT813 or desk mic of its own: the IP zones, amplifiers and
  // head end ride the closet's network, and the phone system ties in through Bogen's PBX integration (Eastern
  // Regional HS, blind test set 2 job 05).
  const ownNet = nyquist && heads.length > 0 && heads.every((d) => headSwitchSkipped(host as never, d));
  const hasSwitch = (nyquist || !!switchPart || ipZones) && !ownNet;
  const sw = ownNet ? "net" : "switch";
  const boxes: RiserBox[] = [];
  const links: RiserLink[] = [];
  for (const z of zones) {
    const volts = z.lineVs.map((v) => `${v} V`).join(" / ") || "70 V";
    // A zone past its amplifier's channels is on no channel (decisions audit 6): no line to the amplifier, a plain note instead.
    const feed = z.amp ? `, ${z.amp.device.name} Ch ${z.amp.channel}` : z.pastChannels ? ", no amplifier channel" : "";
    // Strobes and relays on the line ride the zone but are not its speakers.
    const speakers = z.speakers.filter((s) => !s.onLine);
    const ip = speakers.length > 0 && speakers.every((s) => s.ip);
    boxes.push({ id: `z-${z.key}`, col: 0, text: `Zone ${[z.number, z.name].filter(Boolean).join(" ")}: ${speakers.length} speaker${speakers.length === 1 ? "" : "s"}${ip ? " (IP)" : `, ${fmt(z.watts)} W @ ${volts}${feed}`}` });
    if (!ip && z.pastChannels) continue;
    const to = ip ? sw : z.amp ? (headIds.has(z.amp.device.id) ? "head" : `amp-${z.amp.device.id}`) : "head";
    links.push({ from: `z-${z.key}`, to, label: ip ? "A1 (CAT6) each" : `${z.code}${z.number ? `-Z${z.number}` : `, ${z.name}`} (${z.gauge}/2)` });
  }
  // A zone an amplifier lists by name that has no new speaker on the plan runs on the school's existing 70 V wiring:
  // its bubble still says which channel feeds it (Linwood and New Hanover, hub jobs 112 gap 3 and 107 gap 2).
  for (const amp of amps) {
    ampZones(amp).forEach((name, at) => {
      const channel = at + 1;
      if (/^\d+$/.test(name.trim()) || zones.some((z) => z.amp?.device.id === amp.id && z.amp.channel === channel)) return;
      const id = `z-existing-${amp.id}-${channel}`;
      boxes.push({ id, col: 0, text: `Zone ${name}: existing wiring, ${amp.name} Ch ${channel}` });
      links.push({ from: id, to: headIds.has(amp.id) ? "head" : `amp-${amp.id}`, label: "Existing 70 V" });
    });
  }
  const floors = [...new Set(stations.map((d) => d.buildingFloor))].sort((a, b) => a - b);
  for (const f of floors) {
    const n = stations.filter((d) => d.buildingFloor === f).length;
    boxes.push({ id: `stn-${f}`, col: 0, text: `${floorText(f)}: ${n} classroom stations (speaker and call switch)` });
    links.push({ from: `stn-${f}`, to: "e7030", label: `U5 (${n})` });
  }
  const closet = heads.length && (host as { closets?: unknown }).closets ? homeClosetOf(host as never, heads[0]!)?.closet ?? null : null;
  const headName = heads.map((d) => d.name).join(", ");
  const enclosure = headParts.find((p) => p.kind === "mountKit" && /rack|cabinet/i.test(p.productId));
  const named = [...new Set(headParts.filter((p) => NAMED_KINDS.has(p.kind) && p.kind !== "networkSwitch" && !p.byOthers).map((p) => productWords(p.productId)))];
  const mic = !heads.some((d) => nyquistOnOwnersNetwork(host as never, d));
  const rack = heads.length > 0 && heads.every((d) => inOwnersRack(host as never, d));
  const headText = nyquist
    ? `Nyquist C4000: NQ-SYSCTRL, NQ-P0100 preamp, NQ-E7010 I/O${mic ? ", DDU250 desk mic" : ""} (${rack ? "owner's rack" : "10U wall cabinet"}, UPS)`
    : named.length ? `${named.join(", ")}${enclosure ? ` (${productWords(enclosure.productId)})` : ""}` : "Paging head end";
  boxes.push({ id: "head", col: 1, text: headName ? `${headName}: ${headText}` : headText });
  if (hasSwitch) {
    // A head end whose row buys the sale's own switch names it (Amity's ADT1531, blind test round 4 gap 2).
    const switchHead = heads.find((d) => partsOf(d).some((p) => p.kind === "networkSwitch")) ?? heads[0];
    const own = headSwitchOf(switchHead ? typicalOfDevice(host, switchHead) : null);
    const ports = /(\d+)-port( PoE\+?)?/i.exec(own.description);
    const text = own.model !== HEAD_SWITCH_MODEL
      ? `${[own.maker, own.model].filter(Boolean).join(" ")} switch${ports ? `, ${ports[1]}${ports[2] ?? ""} ports` : ""}`
      : `${switchPart ? productWords(switchPart.productId).replace(/^TP-Link\s+/i, "") : HEAD_SWITCH_MODEL} switch, 8 PoE+ ports`;
    boxes.push({ id: "switch", col: 1, text });
    links.push({ from: "switch", to: "head", label: "A1" });
  }
  for (const a of amps.filter((x) => !headIds.has(x.id))) {
    const product = ampProduct(a, host);
    // A four-channel NQ-A G2 on three zones reads "1 x 240 W + 2 x 120 W" (hub job 107 gap 1).
    const plan = ampOutputPlan(host as never, a, product)?.filter((one) => one.zoneAt !== null) ?? ampChannelPlan(host as never, a, product);
    const groups = [...new Set(plan.map((one) => one.rating))].map((rating) => `${plan.filter((one) => one.rating === rating).length} x ${rating} W`);
    const watts = product?.rating ? `, ${groups.join(" + ")}` : "";
    const where = (host as { closets?: unknown }).closets ? homeClosetOf(host as never, a)?.closet?.name : undefined;
    boxes.push({ id: `amp-${a.id}`, col: 1, text: `${a.name}${where && where !== closet?.name ? ` (${where})` : ""}: ${deviceField(a, "model") || product?.model || "NQ-A4060-G2"}${watts}` });
    // A Nyquist amplifier is on the network; any other takes the head end's line out.
    links.push(/^NQ-/i.test(product?.model ?? "") && (hasSwitch || ownNet) ? { from: sw, to: `amp-${a.id}`, label: "A1" } : { from: "head", to: `amp-${a.id}`, label: "Line out" });
  }
  if (stations.length) boxes.push({ id: "e7030", col: 1, text: `NQ-E7030 station bridges (${Math.ceil(stations.length / 24)})` });
  if (nyquist || has(/HT813/i)) {
    boxes.push({ id: "phone", col: 2, text: "Phone system (by others): page code is All Call" });
    links.push({ from: "head", to: "phone", label: ownNet ? "Bogen PBX integration" : "HT813 ATA, RJ11" });
  } else if (sip) {
    boxes.push({ id: "phone", col: 2, text: "Phone system (by others): SIP page extension" });
    links.push({ from: "head", to: "phone", label: "SIP" });
  }
  if (lensDevices(host).some((x) => isHead(x.role))) {
    boxes.push({ id: "lens", col: 2, text: "LENS: emergency all-call" });
    links.push({ from: "head", to: "lens", label: nyquist ? "U3 into NQ-E7010 input 1" : "U3" });
  }
  // School words only on a school: a warehouse read "School network" and "the school's NTP server" (blind test 3, Simon & Schuster bug 5).
  const school = isSchoolJob(host as unknown as Parameters<typeof isSchoolJob>[0]);
  if (nyquist) boxes.push({ id: "bells", col: 2, text: `Bells: Nyquist schedule; clocks share the ${school ? "school's" : "site's"} NTP server` });
  else if (has(/\bAlgo 8301\b/i)) boxes.push({ id: "bells", col: 2, text: "Bells: Algo 8301 schedule" });
  if (hasSwitch || sip || ownNet) {
    // The head end's uplink lands on the closet switch, named as G02 names it; the amplifiers stay on the cabinet's switch.
    const closetSw = closetSwitchWords(host, heads.length ? heads : host.devices.filter((d) => typicalCodeOf(host, d) === "V17"));
    const net = nyquist && school ? "School network" : "Network";
    boxes.push({ id: "net", col: 2, text: closetSw ? (/network/i.test(closetSw) ? closetSw : `${net}: ${closetSw}`) : `${net} (by others)` });
    links.push({ from: hasSwitch ? "switch" : "head", to: "net", label: "A1 uplink" });
  }
  const fire = pagingPlanOf(host).fireAlarmInterface;
  if (fire) {
    boxes.push({ id: "fire-alarm", col: 2, text: `Fire alarm relay ${fire.relayId}${fire.sheetRef ? `, see ${fire.sheetRef}` : ""}` });
    links.push({ from: "fire-alarm", to: "head", label: [fire.contactState, fire.supervision].filter(Boolean).join(", ") });
  }
  return {
    title: "Paging Riser",
    columns: ["Zones and Stations", `Head End (${closet?.name ?? "MDF"})`, "Phone, LENS, Bells"],
    boxes,
    links,
    notes: [
      ...(fire ? [fireAlarmInterfaceNote(fire)] : []),
      nyquist || amps.some((a) => (ampProduct(a, host)?.channels ?? 1) > 1)
        ? "Each 70 V zone rides one bridged amplifier channel at 80% or less. 18/2 (U1) by default; 16/2 (U1H) where Bogen's wire loss chart asks for it."
        : "Each 70 V zone rides one amplifier channel at 80% or less, looped speaker to speaker. 18/2 (U1) by default; 16/2 (U1H) where Bogen's wire loss chart asks for it.",
      ...(zones.length || boxes.some((b) => b.id.startsWith("z-existing-")) ? [] : ["No zones yet: type a Zone on each speaker (\"3 Halls\") and the zones each amplifier feeds (\"1, 2\")."]),
    ],
  };
}
