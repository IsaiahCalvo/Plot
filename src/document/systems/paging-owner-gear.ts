import { deviceField, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { homeClosetOf } from "../links/closets.ts";
import { deviceBuilding } from "../closet-homes.ts";
import { closetNetworkBy, closetSettingOf } from "../closet-network.ts";
import { libraryCodeOf } from "../typical-numbers.ts";
import type { Typical, TypicalPart } from "../typicals.ts";
import { inExistingRack, PAGING_CABINET } from "../set-schedules/bom-cabinets.ts";
import { typicalOfDevice, type SystemHost } from "./host.ts";
import { ampProduct, isAmplifier, isIpSpeaker, isPagingSpeaker } from "./paging-zones.ts";
import { headSwitchOf } from "./paging-head-switch.ts";

/**
 * Nyquist head end (V17) and amplifier (V18) rows a job does not buy because the gear rides the owner's own rack and
 * network, as EDC's Nyquist calculator for Eastern Regional HS buys them (blind test set 2, job 05; calculator
 * "eastern_RHS_Nyquist Calc Update March 2025", C4000 sheet: MA-EWR-10-17SD 0, ADT1531 0, GRAN-HT813 0, BOGEN DDU250 0;
 * the System Surveyor layout puts the head end and five amplifier areas in the school's own closets).
 *
 * - The 10U wall cabinet: none in a closet whose rack is the owner's existing rack (`closet wall --rack existing`). The
 *   controller, preamp and I/O controller stand on EDC's rack shelf there and the amplifiers mount in the rack. New
 *   Hanover (hub job 107) and Linwood (job 112) put their Nyquist head ends in the existing rack and buy no cabinet
 *   either. Amity (blind test 04) has no existing rack and buys one (PAGING Bethany p3).
 * - The head end's own switch (the library's TL-SG1016PE), its HT813 phone tie-in and the DDU250 desk mic: none when
 *   the head end's closet network is the owner's and the job's IP speakers (Nyquist or SIP) ride that network. The controller,
 *   preamp, I/O and amplifiers then join the owner's network beside the speakers, the phone system ties in through
 *   Bogen's PBX integration service, and the admin phones page. A head end on EDC's network, or a job with no IP
 *   speakers (New Hanover, Amity, Linwood), keeps its switch and the rest as before. An owner's call
 *   (docs/research/rule-evidence-audit.md, fixes 30).
 */

type Host = Pick<SystemHost, "devices" | "stencil" | "typicals"> & Partial<Pick<SystemHost, "cableTypes">> & { readonly closets?: unknown; readonly overrides?: unknown };

const closetOf = (host: Host, device: Device) => ((host as { closets?: unknown }).closets ? homeClosetOf(host as never, device)?.closet : undefined);

/** A Nyquist head end or amplifier homed to a closet whose rack is the owner's existing rack. */
export function inOwnersRack(host: Host, device: Device): boolean {
  const closet = closetOf(host, device);
  return !!closet && closetSettingOf(host as never, closet.id)?.rack === "existing";
}

/** The job's IP speakers (new work, Nyquist or SIP), which ride a PoE switch, not an amplifier channel. */
function ipSpeakers(host: Host): Device[] {
  if (!host.cableTypes) return [];
  return host.devices.filter((device) => isWork(device) && isPagingSpeaker(host as never, device) && isIpSpeaker(host as never, device));
}

/** A head end on the owner's network: its closet's network is the owner's, and the job's IP speakers ride it. */
export function nyquistOnOwnersNetwork(host: Host, head: Device): boolean {
  const closet = closetOf(host, head);
  if (!closet || closetNetworkBy(host as never, closet.id) !== "others") return false;
  return ipSpeakers(host).length > 0;
}

const isCode = (typical: Typical | null | undefined, code: string): boolean => !!typical && libraryCodeOf(typical) === code;
const numberOf = (part: Pick<TypicalPart, "partNumber">): string => part.partNumber.trim().toUpperCase();

/** Rows a head end on the owner's network leaves out: the library's paging switch and the HT813. A typed switch (Amity's ADT1531) stays. */
const OWNER_NETWORK_ROWS = new Set(["TL-SG1016PE", "HT813"]);

/** Why this job does not buy a V17 or V18 row for this Device, or null when it does. */
export function ownerGearSkips(host: Host, typical: Typical | null | undefined, part: Pick<TypicalPart, "partNumber">, device: Device): string | null {
  if (!typical || !(isCode(typical, "V17") || isCode(typical, "V18"))) return null;
  const number = numberOf(part);
  if (number === PAGING_CABINET && !inExistingRack(typical) && inOwnersRack(host, device)) return "in the owner's existing rack";
  if (isCode(typical, "V17") && OWNER_NETWORK_ROWS.has(number) && nyquistOnOwnersNetwork(host, device)) return "on the owner's network";
  return null;
}

/**
 * A head end whose own switch the job does not buy (on the owner's network): its amplifiers patch to the closet's
 * network switch, and the riser and the amplifier's note stop naming the head end's switch.
 */
export function headSwitchSkipped(host: Host, head: Device): boolean {
  const typical = typicalOfDevice(host as never, head);
  return !!ownerGearSkips(host, typical, { partNumber: headSwitchOf(typical).model }, head);
}

/** The Typical's rows with qty 0 where no Device on it buys them, so its key prints "(not used)", as a qty 0 row does. */
export function withOwnerGearRows(host: Host, typical: Typical): Typical {
  if (!(isCode(typical, "V17") || isCode(typical, "V18")) || !host.stencil || !host.closets) return typical;
  const users = host.devices.filter((device) => isWork(device) && typicalOfDevice(host as never, device)?.id === typical.id);
  if (users.length === 0) return typical;
  let changed = false;
  const parts = typical.parts.map((part) => {
    if (part.qty === 0 || !users.every((device) => ownerGearSkips(host, typical, part, device))) return part;
    changed = true;
    return { ...part, qty: 0 };
  });
  return changed ? { ...typical, parts } : typical;
}

/**
 * Closets that hold new Nyquist amplifiers (NQ-A models) and no Nyquist head end: an amplifier closet. EDC buys each one
 * an admin phone (NQ-T1100), a 1500 VA UPS (LENSUPS1500) and a rack shelf (LENSSHELF1), as each head end's closet has:
 * Eastern Regional HS's calculator buys five of each for its five amplifier areas (blind test set 2, job 05; the System
 * Surveyor layout's five colored areas, "Amp 1" and "Amp 2" in the blue one), where Amity's one closet a school buys one
 * phone and Linwood's head end closets one phone and one UPS each (hub job 112).
 */
export function amplifierClosets(host: Host): { closet: { id: string; name: string }; amps: Device[] }[] {
  if (!(host as { closets?: unknown }).closets) return [];
  const heads = new Set(host.devices.filter((device) => isWork(device) && isCode(typicalOfDevice(host as never, device), "V17")).map((device) => closetOf(host, device)?.id).filter(Boolean));
  const out = new Map<string, { closet: { id: string; name: string }; amps: Device[] }>();
  for (const device of host.devices) {
    if (!isWork(device) || !isAmplifier(host as never, device) || !/^NQ-A\d/i.test(ampProduct(device, host as never)?.model ?? "")) continue;
    const closet = closetOf(host, device);
    if (!closet || heads.has(closet.id)) continue;
    const entry = out.get(closet.id) ?? { closet: { id: closet.id, name: closet.name }, amps: [] };
    entry.amps.push(device);
    out.set(closet.id, entry);
  }
  return [...out.values()];
}

/**
 * A building of the job that takes Nyquist amplifiers and no head end, while another building's new head end (V17)
 * pages it over the network: one NQ-P0100 pre-amp goes with its amplifiers, in its first amplifier closet, so a local
 * mic or input still feeds them. EDC's Brigantine design buys the middle school "2 amps and 1 pre-amp" and puts the one
 * controller and I/O box in the elementary school (blind test set 4, job 04, nyquist_Brigantine_MS+ES.pdf p.1). A
 * building whose own head end stays (the head end's pre-amp is in it), or an add-on to the owner's Nyquist system with
 * no new head end, buys none here.
 */
export function campusPreampClosets(host: Host & { readonly sections?: unknown }): { closet: { id: string; name: string }; amps: Device[]; building: string }[] {
  if (!host.sections) return [];
  const buildingOf = (device: Device) => deviceBuilding(host as never, device).trim().toLowerCase();
  const heads = host.devices.filter((device) => isWork(device) && isCode(typicalOfDevice(host as never, device), "V17"));
  if (heads.length === 0) return [];
  const headBuildings = new Set(heads.map(buildingOf));
  const out = new Map<string, { closet: { id: string; name: string }; amps: Device[]; building: string }>();
  for (const room of amplifierClosets(host)) {
    const building = room.amps.map(buildingOf).find(Boolean) ?? "";
    if (!building || headBuildings.has(building) || out.has(building)) continue;
    // One he typed for the building stands: an NQ-P0100 Device homed to its closet, or an Other Items line naming it.
    if (typedPreamp(host, room.closet)) { out.set(building, { ...room, building: "" }); continue; }
    out.set(building, { ...room, building: deviceBuilding(host as never, room.amps[0]!).trim() });
  }
  return [...out.values()].filter((room) => room.building);
}

function typedPreamp(host: Host, closet: { id: string; name: string }): boolean {
  const items = (host as { readonly bomItems?: readonly { readonly partNumber?: string; readonly note?: string; readonly option?: boolean }[] }).bomItems ?? [];
  if (items.some((item) => !item.option && /^NQ-P0100$/i.test((item.partNumber ?? "").trim()) && (item.note ?? "").trim().toLowerCase() === closet.name.trim().toLowerCase())) return true;
  return host.devices.some((device) => isWork(device) && /^NQ-P0100\b/i.test(deviceField(device, "model").trim()) && closetOf(host, device)?.id === closet.id);
}
