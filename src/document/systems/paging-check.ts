import { deviceField, type Device } from "../device.ts";
import { cableCodesOf, finding, fmt, tagList, typicalCodeOf, typicalOfDevice, type SystemFinding, type SystemHost } from "./host.ts";
import { isExisting, isWork } from "../device-status.ts";
import { isHead, lensDevices } from "./lens-roles.ts";
import { maxRunFt } from "./paging-products.ts";
import { productNamedIn } from "./products.ts";
import { hasTap, speakerTaps, tapsAt } from "./speaker-taps.ts";
import { homeClosetOf } from "../links/index.ts";
import { knownFeetOf, loadedFeetOf, longestOf } from "../set-schedules/paging.ts";
import type { SetScheduleHost } from "../set-schedules/table.ts";
import { ampEquipment } from "../gear-model/paging-feeds.ts";
import { wallFieldPlan } from "../wall-fields/columns.ts";
import { findGear } from "../wall-fields/catalog.ts";
import { tiesIntoExistingPaging } from "./paging-tie-in.ts";
import { amplifierClosets } from "./paging-owner-gear.ts";
import { nyquistAddOn, ownersNyquistHead } from "./paging-addon.ts";
import { purvisAmps, purvisHeads, purvisVoltageWarning } from "./paging-purvis.ts";
import { nyquistMicsOnPurvis, purvisOnlyHeads } from "./paging-purvis-mic.ts";
import { ampChannels, ampProduct, ampZones, drawnChannels, deviceTapWatts, isAmplifier, isCommandSpeaker, isIpSpeaker, isPagingSpeaker, isStationSpeaker, jobZoneCount, pagingZones, speakerTap, tapWords, type Zone, zoneTapVoltageWarnings } from "./paging-zones.ts";

/**
 * The paging checks (docs/reference/paging-design.md 5f): amplifier load,
 * Bogen's wire loss chart, one line voltage per zone, NQ-E7030 and Algo
 * 8373 limits, LENS on an emergency all-call input, every speaker in a zone.
 */

const P = "paging";

/**
 * A comma splits the Zone field, so a zone named "A Wing Halls, Bathrooms and Media Center" reads as two (Linwood, hub
 * job 112 gap 5). When the field has a comma and no quotes, the too-many-zones warning says how to keep a name whole.
 */
function commaHint(amp: Device, extra: readonly string[], zones: readonly Zone[]): string {
  const raw = deviceField(amp, "zone");
  if (!raw.includes(",") || /["\u201c\u201d]/.test(raw)) return "";
  // Only a worded piece no speaker's zone answers to can be half a name; "1, 2, 3" past the channels is just too many.
  const drawn = new Set(zones.filter((z) => z.speakers.length).flatMap((z) => [z.name, z.number, z.key].map((w) => w.trim().toLowerCase())));
  if (!extra.some((piece) => /[a-z]/i.test(piece) && !drawn.has(piece.trim().toLowerCase()))) return "";
  return ' If a zone\'s own name holds a comma, put that name in quotes in the Zone field ("A Wing Halls, Bathrooms and Media Center").';
}

export function pagingChecks(host: SystemHost): SystemFinding[] {
  const speakers = host.devices.filter((d) => isPagingSpeaker(host, d));
  const amps = host.devices.filter((d) => isAmplifier(host, d));
  if (!speakers.length && !amps.length) return [];
  const out: SystemFinding[] = [];
  const zones = pagingZones(host);
  for (const z of zones) zoneChecks(out, z, loopFeet(host, z));
  ampChecks(out, zones);
  upsLoad(out, host, amps);
  // A zone past the amplifier's channels runs no line (the line count stops at the channels), so say so.
  for (const amp of amps) {
    const channels = ampChannels(host, amp);
    const extra = ampZones(amp).slice(channels);
    if (channels < 1 || extra.length === 0) continue;
    const names = extra.map((z) => `Zone ${z}`);
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]!;
    // The amplifier's own model says so when it has fewer channels than its Typical draws.
    const code = channels < drawnChannels(host, amp) ? ampProduct(amp, host)?.model ?? "" : typicalCodeOf(host, amp);
    out.push(finding(P, "warn", "channels", `${amp.name} lists ${channels + extra.length} zones, but its ${code || "amplifier"} has ${channels} channel${channels === 1 ? "" : "s"}, so ${list} get${extra.length === 1 ? "s" : ""} no 70 V line. Feed ${extra.length === 1 ? "it" : "them"} from another amplifier.${commaHint(amp, extra, zones)}`, [amp]));
  }
  // An amplifier that lists a zone of classroom stations only: the stations run from their bridge (bughunt 18).
  for (const amp of amps) {
    const idle = ampZones(amp).filter((words) => zones.some((z) => z.speakers.length > 0 && z.speakers.every((s) => s.station) && sameZone(z, words)));
    if (idle.length === 0) continue;
    const list = idle.map((words) => `Zone ${words}`).join(" and ");
    out.push(finding(P, "warn", "stationzone", `Take ${list} off ${amp.name}'s Zone field: ${idle.length === 1 ? "its" : "their"} classroom stations run from their NQ-E7030 bridge, not an amplifier channel.`, [amp]));
  }
  controllerCheck(out, host, amps);
  purvisChecks(out, host);
  bundleCheck(out, host);
  // A speaker-only add-on ties into the owner's paging, so its speakers need no zone of Plot's (KAL-695, NWR7 blind test 05).
  const loose = speakers.filter((d) => !deviceField(d, "zone").trim() && !isStation(host, d) && !isCommandSpeaker(host, d) && !tiesIntoExistingPaging(host, d));
  if (loose.length) out.push(finding(P, "warn", "zone", `Give ${tagList(loose)} a Zone: a speaker in no zone hears no page and no All Call.`, loose));
  stations(out, host, speakers.filter((d) => isStation(host, d)));
  lensTieIn(out, host, speakers, amps);
  tapChecks(out, host, speakers);
  return out;
}

/**
 * A tap typed on one speaker must be one its own part has (Saddle River 6), by the maker's sheet (speaker-taps.ts). When
 * Plot has no sheet for that speaker it says so, once for each product: nobody else would know the tap was not checked.
 */
function tapChecks(out: SystemFinding[], host: SystemHost, speakers: readonly Device[]): void {
  const unknown = new Map<string, { product: string; lineV: 70 | 25; devices: Device[] }>();
  for (const d of speakers) {
    const own = deviceTapWatts(d);
    if (own === null || !isWork(d) || isIpSpeaker(host, d) || isStation(host, d) || isCommandSpeaker(host, d)) continue;
    const taps = speakerTaps(host, d);
    if (!taps) continue;
    const lineV = speakerTap(host, d).lineV ?? 70;
    const offered = tapsAt(taps, lineV);
    if (!offered) {
      const key = `${taps.product}|${lineV}`;
      const row = unknown.get(key) ?? { product: taps.product, lineV, devices: [] };
      row.devices.push(d);
      unknown.set(key, row);
    } else if (!hasTap(offered, own)) {
      out.push(finding(P, "warn", "tap", `${d.name}'s tap ${tapWords(own)} W is not one its speaker has (${offered.map((w) => `${tapWords(w)} W`).join(", ")}).`, [d]));
    }
  }
  for (const { product, lineV, devices } of unknown.values()) {
    out.push(finding(P, "info", "tap-unknown", `Plot doesn't know the watt settings of the ${product} on a ${lineV} V line. Check the tap on ${tagList(devices)} against the maker's sheet.`, devices));
  }
}

/** Typicals that land LENS on an emergency input: Algo 8301 on OVERRIDE, NQ-E7010, PCM2000 OVERRIDE, the DNA-510, the Nyquist head end's E7010. */
const TIE_INS = ["V12", "V15", "V16", "V17", "X12"];

const isStation = (host: SystemHost, d: Device) => isStationSpeaker(host, d);
/** A zone the way an AMP's Zone field names it: "3" or "3 Halls" is zone 3; words match whole, in any case. */
function sameZone(z: Zone, words: string): boolean {
  const text = words.trim().toLowerCase().replace(/\s+/g, " ");
  const first = text.split(" ")[0]!;
  return /^\d+$/.test(first) ? z.number === first : !z.number && z.name.toLowerCase().replace(/\s+/g, " ") === text;
}
const zoneWords = (z: Zone) => `Zone ${[z.number, z.name].filter(Boolean).join(" ")}`;

/**
 * The zone's line in feet, as the Zone Schedule prints it: the drawn runs when every one is drawn, else the Cable
 * Schedule's loop with its estimates (Specialty Steel, Nov 9 audit: the schedule printed a 1,330 ft loop on 18/2 that
 * Bogen's chart caps at 104 ft, and the check said nothing because no run was drawn). `estimate` when it is Plot's.
 * `loaded` is the line's loaded feet (loadedFeetOf), which the chart is judged on when every run has a length.
 */
type LoopFeet = { feet: number; loaded: number | null; estimate: boolean; atLeast?: true };

function loopFeet(host: SystemHost, z: Zone): LoopFeet | null {
  if (!host.sections) return z.longestFt !== null ? { feet: z.longestFt, loaded: null, estimate: false } : null;
  const feet = longestOf(host as unknown as SetScheduleHost, z);
  if (feet !== null) return { feet, loaded: loadedFeetOf(host as unknown as SetScheduleHost, z), estimate: z.longestFt === null };
  // A run with no length left the check silent on a line its other runs already fail (Amity Orange, blind test 04).
  const known = knownFeetOf(host as unknown as SetScheduleHost, z);
  return known ? { feet: known.feet, loaded: known.loaded, estimate: true, atLeast: true } : null;
}

function zoneChecks(out: SystemFinding[], z: Zone, line: LoopFeet | null): void {
  const devices = z.speakers.map((s) => s.device);
  for (const warning of zoneTapVoltageWarnings(z)) out.push(finding(P, "fail", "tap-voltage", warning, devices));
  if (z.lineVs.length > 1) out.push(finding(P, "fail", "volts", `Use one line voltage on ${zoneWords(z)}: it mixes 70 V and 25 V taps. Set every speaker's tap for the zone's line.`, devices));
  // A tap near the amplifier loses less than one at the far end: the chart puts every watt at the end, so the line is
  // judged on its loaded feet (OWNCS p.6 works its 25 V trees this way). Every 25 V zone failed on its full length.
  const judged = line ? line.loaded ?? line.feet : 0;
  if (line && z.maxFt !== null && judged > z.maxFt) {
    // 16/2 only helps when it reaches: 391 W allows 179 ft on 16/2, so a 1,330 ft loop must be split.
    const volts = z.lineVs.length === 1 && z.lineVs[0] === 25 ? 25 : 70;
    const heavy = z.gauge > 16 ? maxRunFt(z.watts, 16, volts) : null;
    // 14/2 (U1L) is the last step (paging-wire-step.ts): the command line moves a zone onto it by itself.
    const heaviest = z.gauge > 14 ? maxRunFt(z.watts, 14, volts) : null;
    const fix = heavy !== null && judged <= heavy ? "Use 16/2 (U1H) or split the zone"
      : heaviest !== null && judged <= heaviest ? "Use 14/2 (U1L) or split the zone"
      : heaviest !== null ? `Split the zone: even 14/2 (U1L) allows only ${heaviest.toLocaleString("en-US")} ft at this load` : "Split the zone";
    const about = line.atLeast ? "at least " : line.estimate ? "about " : "";
    const how = line.estimate ? " by Plot's estimate" : "";
    const length = `${about}${line.feet.toLocaleString("en-US")} ft of ${z.gauge}/2${how}`;
    const chart = `Bogen's chart allows ${z.maxFt.toLocaleString("en-US")} ft`;
    const most = line.atLeast ? "at least " : "";
    const unknown = line.atLeast ? " One run on it has no length yet, so the line is longer still." : "";
    const words = line.loaded !== null && line.loaded < line.feet
      ? `${zoneWords(z)} has ${fmt(z.watts)} W on ${length}. It loses as much power as ${most}${line.loaded.toLocaleString("en-US")} ft with every speaker at the far end, and ${chart}.`
      : `${zoneWords(z)} has ${fmt(z.watts)} W on ${length}; ${chart}.`;
    out.push(finding(P, "fail", "loss", `${words}${unknown} ${fix}.`, devices));
  }
  if (!z.amp && !z.pastChannels && z.speakers.some((s) => !s.ip && !s.station)) out.push(finding(P, "warn", "noamp", `Feed ${zoneWords(z)} from an amplifier: type ${z.number ? "its zone number" : `\"${z.name}\"`} in an AMP's Zone field, one zone per channel, or in the existing PA head end's Zone field when the new speakers tie into its line.${z.name.includes(",") ? ` Its name holds a comma, and a Zone list splits on commas: put the name in quotes there ("${z.name}").` : ""}`, devices));
}

function ampChecks(out: SystemFinding[], zones: readonly Zone[]): void {
  const byAmp = new Map<Device, Zone[]>();
  for (const z of zones) if (z.amp) byAmp.set(z.amp.device, [...(byAmp.get(z.amp.device) ?? []), z]);
  for (const [amp, list] of byAmp) {
    const product = list[0]!.amp!.product;
    // An amplifier whose watts Plot cannot read is not checked against a made-up 120 W channel (Specialty Steel gap 1).
    for (const z of list) {
      const rating = z.amp!.rating ?? product?.rating;
      if (!rating) continue;
      const pct = (z.watts / rating) * 100;
      const words = `${amp.name} channel ${z.amp!.channel} carries ${fmt(z.watts)} W of speakers on a ${rating} W channel (${fmt(pct, 0)}%).`;
      if (pct > 100) out.push(finding(P, "fail", `amp${z.amp!.channel}`, `${words} Move some speakers or use a bigger amplifier.`, [amp]));
      else if (pct > 80) out.push(finding(P, "warn", `amp${z.amp!.channel}`, `${words} Keep it at 80% or less.`, [amp]));
    }
    if (/8373/.test(deviceField(amp, "model"))) {
      const total = list.reduce((s, z) => s + z.watts, 0);
      if (total > 500) out.push(finding(P, "fail", "8373", `${amp.name}'s Algo 8373 switches ${fmt(total)} W; it takes 500 W at 70 V. Split the zones over two adapters.`, [amp]));
    }
  }
}

function stations(out: SystemFinding[], host: SystemHost, list: readonly Device[]): void {
  const bridges = new Map<string, Device[]>();
  for (const d of list) {
    const bridge = /bridge\s*(\d+)/i.exec(deviceField(d, "panel"))?.[1] ?? "1";
    bridges.set(bridge, [...(bridges.get(bridge) ?? []), d]);
    if (!cableCodesOf(host, d).includes("U5")) out.push(finding(P, "warn", "talkback", `${d.name} talks back on unshielded cable. Bogen allows it, but use U5 (shielded) where the room is noisy.`, [d]));
    const tap = speakerTap(host, d);
    if (tap.lineV === 70) out.push(finding(P, "fail", "e7030v", `Set ${d.name} to a 25 V tap: every NQ-E7030 station runs at 25 V.`, [d]));
    if (tap.watts > 40) out.push(finding(P, "fail", "e7030port", `${d.name} takes ${tap.watts} W; an NQ-E7030 port gives 40 W.`, [d]));
  }
  for (const [n, ds] of bridges) {
    const watts = ds.reduce((s, d) => s + speakerTap(host, d).watts, 0);
    if (ds.length > 24) out.push(finding(P, "fail", "e7030count", `Bridge ${n} has ${ds.length} stations; an NQ-E7030 takes 24. Add a bridge.`, ds));
    if (watts > 120) out.push(finding(P, "fail", "e7030watts", `Bridge ${n} carries ${fmt(watts)} W; an NQ-E7030 gives 120 W. Add a bridge.`, ds));
  }
}

function lensTieIn(out: SystemFinding[], host: SystemHost, speakers: readonly Device[], amps: readonly Device[]): void {
  const heads = lensDevices(host).filter((x) => isHead(x.role));
  if (!heads.length) return;
  const codes = new Set(host.typicals.map((t) => `${t.family}${t.number}`));
  const tied = TIE_INS.some((c) => codes.has(c)) || host.devices.some((d) => TIE_INS.includes(typicalCodeOf(host, d)));
  if (tied) return;
  const pa = host.devices.filter((d) => /^PA$/i.test(deviceField(d, "panel")) || typicalCodeOf(host, d) === "V17");
  if (!speakers.length && !amps.length && !pa.length) return;
  // LENS and the amplifiers both already there: the tie is already made, the job adds to it (Elmwood Park, hub job 132 gap 5).
  const heads0 = [...amps, ...pa];
  if (heads.every((h) => isExisting(h.device)) && heads0.length > 0 && heads0.every((d) => isExisting(d))) return;
  out.push(finding(P, "fail", "lens", "Tie LENS into paging as an emergency all-call: Type V15 (Nyquist NQ-E7010 input) or V16 (PCM2000 OVERRIDE). A LENS page on a normal page input does not cut in.", heads.map((h) => h.device)));
}

/**
 * A Nyquist amplifier (V18) pages only through a Nyquist system controller, the V17 head end's
 * (bughunt 28). An AMP on a job with no V17 named a head end and a switch the job does not have.
 */
/** A C4000 bundle typed on a head end that holds fewer zones than the job pages (Linwood, hub job 112 gap 1). */
function bundleCheck(out: SystemFinding[], host: SystemHost): void {
  const heads = host.devices.filter((device) => isWork(device) && typicalOfDevice(host, device)?.parts.some((part) => /^NQ-C4000-B\d/i.test(part.partNumber.trim()) && !part.byOthers && part.qty !== 0));
  // Two schools on one job each run their own controller: count the zones of the amplifiers in each one's closet.
  const closetOf = (device: Device): string | undefined => ((host as { closets?: unknown }).closets ? homeClosetOf(host as never, device)?.closet?.id : undefined);
  for (const device of heads) {
    const row = typicalOfDevice(host, device)!.parts.find((part) => /^NQ-C4000-B\d/i.test(part.partNumber.trim()))!;
    const here = closetOf(device);
    const zones = heads.length > 1 && here ? jobZoneCount(host, (amp) => closetOf(amp) === here) : jobZoneCount(host);
    const bundle = productNamedIn(row.partNumber, (product) => /^NQ-C4000-B\d$/i.test(product.model));
    // Zone packs keyed on the head end or typed as Other Items add 3 zones each (Bogen 750-00031E: NQ-C4000PZK).
    const packRows = typicalOfDevice(host, device)!.parts.filter((part) => /^NQ-C4000PZK$/i.test(part.partNumber.trim()) && part.qty !== 0).reduce((sum, part) => sum + (part.qty ?? 1), 0);
    const packItems = ((host as { bomItems?: readonly { partNumber?: string; qty?: number }[] }).bomItems ?? []).filter((item) => /^NQ-C4000PZK$/i.test((item.partNumber ?? "").trim())).reduce((sum, item) => sum + Math.max(0, item.qty ?? 0), 0);
    const packs = packRows + (heads.length > 1 ? 0 : packItems);
    if (!bundle?.rating || zones <= bundle.rating + 3 * packs) continue;
    const next = ["NQ-C4000-B1", "NQ-C4000-B2", "NQ-C4000-B3"].map((model) => productNamedIn(model, (product) => product.model === model)).find((product) => (product?.rating ?? 0) >= zones);
    const more = Math.ceil((zones - bundle.rating - 3 * packs) / 3);
    const holds = bundle.rating + 3 * packs;
    out.push(finding(P, "warn", "bundle", `${device.name}'s ${bundle.model}${packs ? ` with ${packs} zone pack${packs === 1 ? "" : "s"}` : ""} holds ${holds} zones, and it pages ${zones}.${next ? ` Use ${next.model} (${next.rating} zones), or add ${more} NQ-C4000PZK zone pack${more === 1 ? "" : "s"} (3 zones each).` : " Split the zones over two controllers."}`, [device]));
  }
}

/**
 * A Purvis head end's amplifiers each run one line voltage (paging-purvis.ts purvisVoltageWarning), and its pages come
 * from Purvis's own mic, not a Nyquist one (paging-purvis-mic.ts). Blind test set 11 job 03 gap 8 and bug 3 (fixes 181).
 */
function purvisChecks(out: SystemFinding[], host: SystemHost): void {
  for (const head of purvisHeads(host)) {
    const list = purvisAmps(host, head);
    list.forEach((amp, at) => {
      const words = purvisVoltageWarning(head, amp, list.length > 1 ? ` ${at + 1}` : "");
      if (words) out.push(finding(P, "warn", `purvisvolts${at + 1}`, words, [head]));
    });
  }
  const mics = nyquistMicsOnPurvis(host);
  if (mics.length === 0) return;
  const head = purvisOnlyHeads(host)[0]!;
  const one = mics.length === 1;
  out.push(finding(P, "warn", "purvismic", `${tagList(mics)} ${one ? "is a Bogen Nyquist paging mic" : "are Bogen Nyquist paging mics"}, and ${one ? "it does" : "they do"} not work with the Purvis head end ${head.name}: a Nyquist mic pages through a Nyquist controller, and the job has none. Give ${one ? "it" : "them"} Typical V50, Purvis's own paging mic.`, mics));
}

function controllerCheck(out: SystemFinding[], host: SystemHost, amps: readonly Device[]): void {
  const library = (d: Device) => typicalOfDevice(host, d)?.library?.id;
  // The owner's own head end, kept, is the controller on an add-on to his Nyquist system (Hawthorne, blind test set 3
  // job 04 bug 1: "need a Nyquist system controller" though PA-1-01 was the existing campus controller).
  if (host.devices.some((d) => (isWork(d) || isExisting(d)) && library(d) === "lib-av-v17") || ownersNyquistHead(host)) return;
  const nyquist = amps.filter((d) => isWork(d) && library(d) === "lib-av-v18");
  if (nyquist.length === 0) return;
  const one = nyquist.length === 1;
  out.push(finding(P, "warn", "controller", `${tagList(nyquist)} ${one ? "needs" : "need"} a Nyquist system controller to page, and the job has none. Add a PA head end (Type V17), or give ${one ? "it" : "them"} the Typical of the amplifier you use.`, nyquist));
}

/** The head end's LENSUPS1500 (1500 VA): at 80 % and 120 V it carries about 10 A. */
const HEAD_UPS_A = (1500 * 0.8) / 120;

/**
 * Amplifiers whose Typical says to plug into the UPS draw on the head end's 1500 VA one (Rumson, hub job 145 gap 5: six
 * NQ-A4060-G2 at 4 A each in the existing rack, V2 note 4 "into a UPS receptacle", and nothing warned).
 */
function upsLoad(out: SystemFinding[], host: SystemHost, amps: readonly Device[]): void {
  // On an add-on the amplifiers plug into the owner's own UPS, which Plot cannot size: EDC sold none (Hawthorne, blind
  // test set 3 job 04; an owner's call in docs/research/rule-evidence-audit.md).
  if (nyquistAddOn(host)) return;
  const plugged = amps.filter((amp) => isWork(amp) && (typicalOfDevice(host, amp)?.notes ?? []).some((note) => /\binto (a|the) UPS\b/i.test(note)));
  // Each closet's amplifiers load that closet's UPS: Amity's two schools added all four onto one (blind test 04, KAL-672).
  const closets = (host as { closets?: unknown }).closets;
  const byCloset = new Map<string, Device[]>();
  for (const amp of plugged) {
    const key = (closets ? homeClosetOf(host as never, amp)?.closet?.id : undefined) ?? "";
    byCloset.set(key, [...(byCloset.get(key) ?? []), amp]);
  }
  // An amplifier closet's own LENSUPS1500 carries its amplifiers (paging-owner-gear.ts amplifierClosets), not the head
  // end's in another room (blind test set 2, job 05 bug B2: the warning named the head end's UPS).
  const ampRooms = closets ? new Map(amplifierClosets(host as never).map((room) => [room.closet.id, room.closet.name])) : new Map<string, string>();
  for (const [closetId, onUps] of byCloset) {
    const amperes = onUps.reduce((sum, amp) => sum + (ampEquipment(amp, host as never).amps ?? 0), 0);
    // UPSs he added to the amplifiers' closet (`gear add UPSW`) carry them too (Amity, blind test 04 round 2 gap 5: three
    // wall UPSs a school and the warning still named only the head end's). APC rates the SMT1500C at 1440 VA (gear catalog).
    const addedVa = addedUpsVa(host, onUps);
    const carries = HEAD_UPS_A + (addedVa * 0.8) / 120;
    if (amperes <= carries) continue;
    const room = ampRooms.get(closetId);
    const base = room ? `${room}'s own 1500 VA UPS` : "the head end's 1500 VA UPS";
    const what = addedVa > 0 ? `${base} and the ${fmt(addedVa, 0)} VA you added carry about ${fmt(carries, 0)} A at 80%` : `${base} carries about ${fmt(HEAD_UPS_A, 0)} A at 80%`;
    out.push(finding(P, "warn", "ups", `${tagList(onUps)} plug into the UPS and draw ${fmt(amperes)} A; ${what}. Add a UPS sized for the amplifiers in their closet (\`plot gear add <job> <closet> UPSE\` buys one more of EDC's 1500 VA LENSUPS1500), or plug them into building power and change their note.`, onUps));
  }
}

/** The output of the UPSs he added (`gear add`) to the closet these amplifiers live in, in VA. A UPS by others or with no rating counts nothing. */
function addedUpsVa(host: SystemHost, amps: readonly Device[]): number {
  if (!(host as { closets?: unknown }).closets) return 0;
  let plan: ReturnType<typeof wallFieldPlan>;
  try {
    plan = wallFieldPlan(host as never);
  } catch {
    return 0;
  }
  const ids = new Set(amps.map((amp) => amp.id));
  const named = amps.map((amp) => homeClosetOf(host as never, amp)?.closet?.name?.trim().toLowerCase()).find(Boolean);
  const gear = plan.gear.find((one) => [...one.closet.field, ...one.closet.headEnds].some((device) => ids.has(device.id))) ?? (named ? plan.gear.find((one) => one.closet.name.trim().toLowerCase() === named) : undefined);
  if (!gear) return 0;
  const boxes = [...gear.wall, ...(gear.rack?.items ?? [])].filter((item) => item.kind === "ups" && item.added && !item.byOthers);
  return boxes.reduce((sum, item) => sum + (findGear(item.partNumber)?.outputVa ?? 0), 0);
}
