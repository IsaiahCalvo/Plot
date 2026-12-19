import { floorText } from "../floor-label.ts";
import type { Device } from "../device.ts";
import { tagList, type SystemHost } from "./host.ts";
import { isHead, isLens3, lensDevices, type LensRole } from "./lens-roles.ts";
import { lensPlan } from "./lens-power.ts";
import type { RiserBox, RiserLink, SystemRiser } from "./riser-seed.ts";

/**
 * The LENS riser (docs/reference/lens-design.md 6): LENS IP by default, the
 * LENS-2 add-on riser when the job's head end is a LENS-2. Field Devices on
 * the left, counted per floor; the head end in the middle; police, phones,
 * the PA and the signboards on the right.
 */

const count = (devices: readonly Device[], words: string) => `${words} (${devices.length}): ${tagList(devices, 3)}`;

function fieldBoxes(list: ReturnType<typeof lensDevices>, roles: readonly LensRole[], words: string, id: string): RiserBox[] {
  const devices = list.filter((x) => roles.includes(x.role)).map((x) => x.device);
  const floors = [...new Set(devices.map((d) => d.buildingFloor))].sort((a, b) => a - b);
  return floors.map((f) => ({ id: `${id}-${f}`, col: 0, text: `${floorText(f)}: ${count(devices.filter((d) => d.buildingFloor === f), words)}` }));
}

export function lensRiser(host: SystemHost): SystemRiser {
  const list = lensDevices(host);
  const lens2 = list.some((x) => x.role === "head2") && !list.some((x) => x.role === "headIp");
  const heads = list.filter((x) => isHead(x.role));
  const head = heads[0]?.device.name ?? "LENS";
  const lens3 = lens2 && heads.some((x) => isLens3(x.device));
  // The same expansion count as the checker, schedule and wall layout: Plot's own EXPs are drawn too.
  const power = lensPlan(list);
  const exps = [...list.filter((x) => x.role === "exp"), ...power.added.map((device) => ({ device, role: "exp" as const }))];
  const boxes: RiserBox[] = [];
  const links: RiserLink[] = [];
  const buttons = fieldBoxes(list, lens2 ? ["ldbWired", "ldbIp"] : ["ldbIp", "ldbWired"], "Lockdown buttons", "ldb");
  const boxesOf = fieldBoxes(list, ["bb2", "bb4", "rss"], "Button boxes", "bb");
  const strobesAt = (supply: string) => power.loads.find((l) => l.supply.device.name === supply)?.strobes ?? [];
  boxes.push(...buttons, ...boxesOf);
  const headStrobes = strobesAt(head);
  if (headStrobes.length) boxes.push({ id: "st-head", col: 0, text: count(headStrobes, `Strobes on ${head}`) });
  for (const e of exps) {
    const s = strobesAt(e.device.name);
    if (s.length) boxes.push({ id: `st-${e.device.id}`, col: 0, text: count(s, `Strobes on ${e.device.name}`) });
  }
  const signs = list.filter((x) => x.role === "ats").map((x) => x.device);
  if (lens2) {
    // LENS-3 is the same board with EDC's wireless notification base station (LENSBASE3A); the base station's maker is not published.
    boxes.push({ id: "head", col: 1, text: `${head} ${lens3 ? "LENS-3" : "LENS-2"} Controller: 66 block, Viking DNA-510 announcer, Viking K-202-DVA dialer, AL1012ULXB 12 V supply${lens3 ? ", wireless notification base station (LENSBASE3A)" : ""}` });
  } else {
    boxes.push({ id: "head", col: 1, text: `${head} LENS IP Head End: InformaCast Fusion server (AC adapter on the UPS), IP-1522LR "AC Power and Battery" and "Reset and Strobes", K-202-DVA dialer, D-1384 fuses, AL400ULXB2 + 9 Ah battery` });
    boxes.push({ id: "switch", col: 1, text: "PoE switch (by others): lockdown buttons on their own ports" });
  }
  for (const e of exps) boxes.push({ id: e.device.id, col: 1, text: `${e.device.name} LENS Expansion: AL1012ULXB + ACM8` });
  if (signs.length) boxes.push({ id: "atsi", col: 1, text: "ATS EverAlert Integrator (beside the head end)" });
  boxes.push({ id: "police", col: 2, text: lens2 ? "Police: dialer call on a POTS line" : "Police: InformaCast 911 and dispatch call; dialer backup on a POTS line or ATA" });
  boxes.push({ id: "phones", col: 2, text: lens2 ? "Phone system: Trig1, Trig2 analog ports and one contact" : "Phones, PC pop-ups, SMS, app (InformaCast)" });
  boxes.push({ id: "pa", col: 2, text: "Paging head end: emergency all-call" });
  if (signs.length) boxes.push({ id: "signs", col: 2, text: count(signs, "ATS signboards (Wi-Fi, 120 VAC)") });
  const onUps = [...new Set(power.loads.flatMap((l) => l.model.ups))];
  boxes.push({ id: "power", col: 2, text: `120 VAC by the electrician; 1500 VA UPS${onUps.length ? ` feeds: ${onUps.join(", ")}` : ""}` });
  const into = lens2 ? "head" : "switch";
  for (const b of buttons) links.push({ from: b.id, to: lens2 ? "head" : into, label: lens2 ? "S2 (22/4)" : "A1 (CAT6, PoE)" });
  for (const b of boxesOf) links.push({ from: b.id, to: "head", label: "S2 / S3 (22/4, 22/6)" });
  if (headStrobes.length) links.push({ from: "st-head", to: "head", label: "S1 (18/2) home runs" });
  for (const e of exps) {
    if (strobesAt(e.device.name).length) links.push({ from: `st-${e.device.id}`, to: e.device.id, label: "S1 (18/2) home runs" });
    links.push({ from: "head", to: e.device.id, label: "E1 (22/2) trigger" });
  }
  if (!lens2) links.push({ from: "switch", to: "head", label: "A1 (CAT6)" });
  links.push({ from: "head", to: "police", label: lens2 ? "1 pair, RJ11" : "SIP, plus RJ11 backup", dashed: !lens2 });
  links.push({ from: "head", to: "phones", label: lens2 ? "2 analog ports" : "Network", dashed: !lens2 });
  links.push({ from: "head", to: "pa", label: lens2 ? "U4 audio, E1 relay" : "Network, or E1 to NQ-E7010", dashed: !lens2 });
  if (signs.length) {
    links.push({ from: "head", to: "atsi", label: "E2 (18/2), 15 ft max" });
    links.push({ from: "atsi", to: "signs", label: "Wi-Fi", dashed: true });
  }
  links.push({ from: "head", to: "power", label: "120 VAC" });
  return {
    title: lens3 ? "LENS-3 Riser" : lens2 ? "LENS-2 Riser" : "LENS IP Riser",
    columns: ["Field", "Head End", "Outside and Other Systems"],
    boxes,
    links,
    notes: [
      "Every lockdown button reaches police (Alyssa's Law). Strobes: one 18/2 home run each, never daisy-chained.",
      "Wired lockdown stations and strobe runs are not supervised: LENS is not a listed fire or mass notification panel.",
      ...(heads.length ? [] : ["This job has no LENS head end yet. Drag a LENS IP Block onto the plan."]),
    ],
  };
}
