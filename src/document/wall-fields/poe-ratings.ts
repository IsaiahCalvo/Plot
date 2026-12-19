import type { Device } from "../device.ts";
import type { ClosetGear, GearItem } from "./gear.ts";
import { portWatts } from "./enclosure-power.ts";
import type { WallFieldHost } from "./closets.ts";

/**
 * Does the gear on a camera's cable give the power its camera needs (blind test 5 job 01, Red Bank Marine Park, gap 5)?
 * The CH63-E's pole detail says its switch and any surge protector must carry 802.3bt, yet Plot hung the CH63-E on an
 * outdoor enclosure's hardened switch that gives PoE+ only, and job check passed. Watts each part gives a port, from
 * its maker's data sheet:
 * - Altronix NetWaySP8WP and NetWaySP8X: 802.3af/at, 30 W a port (two ports can give 60 W Hi-PoE, not 802.3bt);
 *   DS_NetWaySP8WP, DS_NetWaySP8X2 (altronix.com, read 2026-11-25).
 * - Altronix NetWay5BT(Q): four 802.3af/at/bt ports, 90 W each, 240 W in all; DS_NetWay5BTQ. NetWaySP4BTWPX, the
 *   NetWay4E1BT and NetWaySP8BT ports: 802.3bt, 90 W (DS_NetWaySP8BTWPX: four 90 W ports, four 30 W ports).
 * - DITEK DTK-MRJPOE, DTK-MRJPOES, DTK-MRJPOEX: 802.3af, at and bt Type 3 and Type 4, up to 144 W (DITEK's listing
 *   and the 2024 MRJPOES and MRJPOEX data sheets). DITEK's older DTK-MRJPOE sheet named 802.3af/at only, and EDC's
 *   Carteret calculator buys DTK-MRJPOE for each CH63-E, so the surge passes (docs/research/rule-evidence-audit.md).
 * - Any part whose words name its class: "802.3bt" or "PoE++" 60 W (90 W for Type 4 or "90 W"), "802.3at" or "PoE+"
 *   30 W, "802.3af" 15.4 W. A part Plot can't read is not checked.
 */
export function wattsGiven(item: Pick<GearItem, "partNumber" | "description" | "label" | "kind">, port?: number): number | undefined {
  const part = item.partNumber.trim().toUpperCase().replace(/^ALT-/, "");
  if (/^NETWAYSP8BT/.test(part)) return port !== undefined && port > 4 ? 30 : 90;
  if (/^NETWAY(?:5BT|SP4BT|4E1?BT|4BT)/.test(part)) return 90;
  if (/^NETWAYSP8/.test(part)) return 30;
  if (/^(?:DITEK-)?DTK-MRJPOE[SX]?$/.test(part)) return 144;
  const words = `${item.description} ${item.label}`;
  if (/802\.3bt[^,;]*(?:type 4|class [78])|\b9[05]\s*W\b/i.test(words)) return 90;
  if (/802\.3bt|poe\+\+|\bhi-?poe\b/i.test(words)) return 60;
  if (/802\.3at|\bpoe\+(?!\+)|class\s*4/i.test(words)) return 30;
  if (/802\.3af/i.test(words)) return 15.4;
  return undefined;
}

/** The words for a port's class: 802.3bt (60 W), 802.3at (30 W). */
export function classWords(watts: number): string {
  if (watts > 60) return `802.3bt (${Math.round(watts)} W)`;
  if (watts > 30) return "802.3bt (60 W)";
  if (watts > 15.4) return "802.3at (30 W)";
  return "802.3af (15.4 W)";
}

export type PoeShort = {
  readonly closet: string;
  readonly tag: string;
  readonly part: string;
  readonly kind: "switch" | "surge" | "injector";
  readonly gives: number;
  readonly needs: number;
  readonly cameras: readonly string[];
};

const KINDS: Partial<Record<GearItem["kind"], PoeShort["kind"]>> = { networkSwitch: "switch", surge: "surge", poeInjector: "injector" };

/**
 * Each switch, surge protector or injector in a closet whose port gives less than a camera landed on it needs. A box
 * the owner furnishes or Plot can't read is left alone.
 */
export function poeShortsIn(host: WallFieldHost, gear: ClosetGear): PoeShort[] {
  const devices = new Map(host.devices.map((device) => [device.id, device]));
  const out: PoeShort[] = [];
  const boxes = [...gear.wall, ...(gear.rack?.items ?? [])];
  // A camera an injector feeds takes its power there: the switch only carries its data.
  const injected = new Set(boxes.filter((item) => item.kind === "poeInjector").flatMap((item) => item.lands.map((land) => land.deviceId)));
  for (const item of boxes) {
    const kind = KINDS[item.kind];
    if (!kind || item.byOthers || item.lands.length === 0) continue;
    const short = new Map<number, { gives: number; cameras: string[] }>();
    for (const land of item.lands) {
      const device: Device | undefined = devices.get(land.deviceId);
      // A closet switch with an 802.3bt camera and no injector already warns (poe-injectors.ts poePlusPlusWarning).
      if (!device || (kind === "switch" && (injected.has(device.id) || !gear.closet.enclosure))) continue;
      const port = Number(/(\d+)\s*$/.exec(land.at ?? "")?.[1] ?? Number.NaN);
      const gives = wattsGiven(item, Number.isFinite(port) ? port : undefined);
      const needs = portWatts(host, device);
      if (gives === undefined || needs <= gives) continue;
      const row = short.get(needs) ?? { gives, cameras: [] };
      row.cameras.push(device.name);
      short.set(needs, row);
    }
    for (const [needs, row] of short) out.push({ closet: gear.closet.name, tag: item.tag || item.label, part: [item.maker, item.partNumber].filter(Boolean).join(" ") || item.description, kind, gives: row.gives, needs, cameras: row.cameras });
  }
  return out;
}

/** The fix for each kind of box: the 802.3bt part Plot knows, in words and as the model to give. */
const FIX: Record<PoeShort["kind"], { words: string; model: string }> = {
  switch: { words: "an 802.3bt switch, such as Altronix's NetWay5BTQ board (four 90 W ports)", model: "NETWAY5BTQ" },
  surge: { words: "a surge protector rated for 802.3bt, such as DITEK's DTK-MRJPOES", model: "DTK-MRJPOES" },
  injector: { words: "an 802.3bt injector, such as Verkada's 90 W ACC-POE-90W-NA", model: "POE90" },
};

/** Job check's words for one short box. */
export function poeShortText(short: PoeShort): string {
  const who = short.cameras.length === 1 ? `${short.cameras[0]} needs` : `${short.cameras.join(", ")} need`;
  const closet = short.closet.split(" (")[0]!;
  const fix = FIX[short.kind];
  return `${who} ${classWords(short.needs)} power, but ${short.tag} in ${closet} (${short.part}) gives ${classWords(short.gives)} a port. Use ${fix.words}: plot gear set <job> "${closet}" "${short.tag}" --model ${fix.model}.`;
}
