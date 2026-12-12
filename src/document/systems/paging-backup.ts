import type { SystemHost } from "./host.ts";
import { closetAmps } from "./paging-amp-sizing.ts";

/**
 * The independent analog backup path EDC hangs beside a Nyquist head end when the RFP asks for "an analog microphone or
 * equivalent independent failover path" (blind test set 2, job 08 gap 1: OWNCS RFP section 5; EDC's OWNCS Nyquist PA,
 * Rev G, p.1 and p.6). EDC's set for OWNCS, 8 zones at 25 V and 70 V:
 * - two Bogen TPU250 backup amplifiers, one for the 25 V zones and one for the 70 V gym. Bogen's TPU manual
 *   (54-5900-01E p.11) rates the TPU250 250 W RMS with 25 V and 70 V outputs; Plot loads it to 80%, 200 W, as Bogen's
 *   NQ-A G2 rule does, and adds a TPU250 a line voltage for each 200 W more;
 * - one Altronix RB1224 two-pole transfer relay a zone (NC the Nyquist channel, NO the backup amp, COM the field run);
 * - one Altronix AL600ULACMCB 24 V supply for the relay coils;
 * - two Altronix RBSNTTL push-to-talk relays, one master at the MDF and one at the backup mic in a BC100 box;
 * - a Bogen VAR1 on its PRS40C supply when a zone is the gym, to mute the gym's AV system during a page (p.6).
 * The DDU250 backup mic stays on the parts list beside a placed Nyquist phone once a TPU250 hangs in a closet (bom.ts).
 */

export type FireAlarmInterface = {
  readonly relayId: string;
  readonly contactState: "NO" | "NC";
  readonly supervision: string;
  readonly priority: string;
  readonly cause: string;
  readonly effect: string;
  readonly sheetRef?: string;
};

export function parseFireAlarmInterface(raw: unknown): FireAlarmInterface | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const fields = raw as Record<string, unknown>;
  const words = (key: string) => typeof fields[key] === "string" ? fields[key].trim() : "";
  const relayId = words("relayId");
  const contactState = fields.contactState;
  if (!relayId || (contactState !== "NO" && contactState !== "NC")) return undefined;
  const sheetRef = words("sheetRef");
  return { relayId, contactState, supervision: words("supervision"), priority: words("priority"),
    cause: words("cause"), effect: words("effect"), ...(sheetRef ? { sheetRef } : {}) };
}

export function fireAlarmInterfaceNote(fire: FireAlarmInterface): string {
  return [`Fire alarm relay ${fire.relayId} (${fire.contactState})`, fire.supervision, fire.priority,
    [fire.cause, fire.effect].filter(Boolean).join(" → "), fire.sheetRef ? `See ${fire.sheetRef}` : ""].filter(Boolean).join(". ");
}

export type BackupLine = { readonly id: string; readonly qty: number; readonly why: string };

const TPU_WATTS = 200;
const GYM = /\bgym/i;

/** The backup set the job's 70 V and 25 V zones take, box by box. Empty when no zone has a speaker on an amplifier. */
export function pagingBackupKit(host: SystemHost, job: string): BackupLine[] {
  const zones = closetAmps(host, job).flatMap((closet) => closet.zones);
  if (zones.length === 0) return [];
  const amps = ([25, 70] as const).flatMap((lineV) => {
    const at = zones.filter((zone) => zone.lineV === lineV);
    if (at.length === 0) return [];
    const watts = at.reduce((sum, zone) => sum + zone.watts, 0);
    return [{ lineV, watts, qty: Math.max(1, Math.ceil(watts / TPU_WATTS)) }];
  });
  const tpu = amps.reduce((sum, one) => sum + one.qty, 0);
  const gym = zones.filter((zone) => GYM.test(zone.zone));
  return [
    { id: "TPU250", qty: tpu, why: amps.map((one) => `${one.qty} for the ${one.lineV} V zones (${Math.round(one.watts)} W, 200 W a TPU250 at 80%)`).join(", ") },
    { id: "RB1224", qty: zones.length, why: `one transfer relay a zone, ${zones.length} zones` },
    { id: "AL600CB", qty: 1, why: "24 V for the relay coils" },
    { id: "RBSNTTL", qty: 2, why: "push-to-talk relays: one master here, one at the backup mic" },
    { id: "BC100", qty: 1, why: "holds the push-to-talk relay at the backup mic" },
    ...(gym.length ? [{ id: "VAR1", qty: 1, why: `mutes the gym AV system during a page (${gym.map((zone) => zone.zone).join(", ")})` }, { id: "PRS40C", qty: 1, why: "the VAR1's supply" }] : []),
  ];
}
