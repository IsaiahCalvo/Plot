import type { PlotAction, PlotDocument } from "../document/model.ts";
import type { Device } from "../document/device.ts";
import { deviceField } from "../document/device.ts";
import { panelJob } from "../document/panel-layout/index.ts";
import { familyOfModel, isIntercomDoor, isPanelDevice } from "../document/panel-layout/doors.ts";
import { familyOfDoors } from "../document/panel-layout/build.ts";
import { panelAtDoor } from "../document/panel-at-door.ts";
import { deviceBuilding } from "../document/closet-homes.ts";
import { typicalOfDevice } from "../document/systems/host.ts";
import { drawingNumber } from "../document/sheet.ts";
import { arg, bool, flag, type Args } from "./args.ts";
import { applySteps, openJob, type Step } from "./session.ts";
import type { Command } from "./command-types.ts";
import { addOneSteps, newCableActions, reuseCableActions, statusRefIds } from "./commands-device.ts";

/**
 * `panel at-door`: a one-door controller at each door, on the door's own drop, in place of a home run to a closet panel.
 * EDC's Ringwood design (Rev A, 3-2-2026, blind test 2 job 07) pp.1 to 4: "Cat5e wiring used for iSonos IP reader to be
 * reused for AC12 door controller. POE+ will be required to power the AC12 unit. Verkada AC12 will be installed and
 * wall mounted near the door", and on a new door "New Cat6 wiring to be ran for AC12". The door's reader, contact and
 * lock wire to the controller a few feet away (panel-at-door.ts); the controller takes its own CAT6 to its closet's switch.
 * The Worcester NCC bid (blind test set 11 job 01, spec p.6) puts an AXIS A1210 "Powered by Genetec" (Sy-A1210G)
 * "inside the building, directly above the door it controls": `--model A1210` or `--model Sy-A1210G`, and an Axis door
 * (A64, A65) or a Genetec job takes one by default.
 */

/** How far from the door the controller lands, in Viewport inches: near the door, clear of its symbol. */
const BESIDE_IN = 0.45;

type Pick = { readonly door: Device; readonly why?: string; readonly model?: string };

type Landed = { family: string; atDoor: boolean; tag: string; panelId: string };

function landedPanels(doc: PlotDocument): Map<string, Landed> {
  const out = new Map<string, Landed>();
  for (const build of panelJob(doc as never).builds) {
    for (const landing of build.landings) {
      if (landing.input) continue;
      for (const member of landing.door.members) out.set(member.id, { family: build.family, atDoor: panelAtDoor(build.panel.device), tag: build.panel.tag, panelId: build.panel.device.id });
    }
  }
  return out;
}

/** The job's own words about its systems: the Sheets' Systems lines and notes, and the closets' contents. */
function jobWords(doc: PlotDocument): string {
  const sheets = doc.sections.flatMap((section) => section.sheets);
  return [...sheets.map((sheet) => sheet.titleBlock.systemsDescription), ...sheets.flatMap((sheet) => sheet.notes?.notes.map((note) => note.text) ?? []), ...(doc.closets ?? []).flatMap((closet) => closet.contents ?? [])].join("\n");
}

/** The controller a door takes when he names none: an Axis door's A1210 (Genetec's on a Genetec job), else an AC12. */
function modelFor(doc: PlotDocument, door: Device): string {
  const typical = typicalOfDevice(doc as never, door);
  const family = familyOfDoors([{ wiring: typical?.wiring, typical } as never]);
  const genetec = /genetec|synergis|security center/i.test(jobWords(doc));
  if (family === "axis") return genetec ? "Sy-A1210G" : "A1210";
  if (family === "mercury" && genetec) return "Sy-A1210G";
  return "AC12";
}

function picks(doc: PlotDocument, refs: readonly string[], typed: string | undefined): Pick[] {
  const ids = [...new Set(refs.flatMap((ref) => statusRefIds(doc, ref)))];
  const landed = landedPanels(doc);
  return ids.map((id) => {
    const door = doc.devices.find((one) => one.id === id)!;
    const on = landed.get(id);
    const typical = typicalOfDevice(doc as never, door);
    const wiring = typical?.wiring;
    const model = typed ?? modelFor(doc, door);
    const family = familyOfModel(model);
    if (on && !typed && on.family !== family) return { door, why: `it lands on ${on.tag}, a panel of another maker. To move it, name the controller with --model` };
    if (on?.atDoor) return { door, why: `it is on ${on.tag}, a controller at its door already` };
    // Only an intercom that runs its door itself takes no controller: a Verkada TD, or one whose cables all land on its own
    // parts. A station that releases through a panel input (A41's Aiphone, A65's AXIS A8207) needs one (blind test set 11
    // job 01 bug B1: the front door was skipped, then landed on another door's AC12).
    if (!on && wiring && isIntercomDoor({ wiring } as never)) return { door, why: "its intercom runs it, so it takes no controller" };
    if (!on && !wiring?.parts.some((part) => part.kind === "cardReader" || part.kind === "intercom")) return { door, why: "it lands on no panel and has no reader" };
    if (door.placement.kind !== "placed") return { door, why: "it is on no plan; place it first" };
    return { door, model };
  });
}

/**
 * Where the controller lands: a step from the door toward the Devices around it, so it hangs inside, over the door. A
 * fixed step to the right put the AC12 outside on east-facing exterior doors (blind test set 11 job 01 bug B2: x 31.4
 * beside a door on the east wall at x 31.0); the bid wants it "inside the building, directly above the door" (spec p.6).
 */
function insideSpot(doc: PlotDocument, door: Device): { x: number; y: number } | null {
  const at = door.placement.kind === "placed" ? door.placement : null;
  if (!at) return null;
  const around = doc.devices
    .flatMap((one) => (one.id !== door.id && one.placement.kind === "placed" && one.placement.sheetId === at.sheetId && !isPanelDevice(doc.stencil, one) ? [{ x: one.placement.xIn - at.xIn, y: one.placement.yIn - at.yIn }] : []))
    .map((v) => ({ ...v, d: Math.hypot(v.x, v.y) }))
    .filter((v) => v.d > 0.05)
    .sort((a, b) => a.d - b.d)
    .slice(0, 8);
  const sum = around.reduce((acc, v) => ({ x: acc.x + v.x, y: acc.y + v.y }), { x: 0, y: 0 });
  const len = Math.hypot(sum.x, sum.y);
  const step = around.length >= 2 && len > 1e-6 ? { x: sum.x / len, y: sum.y / len } : { x: 1, y: 0 };
  return { x: Math.round((at.xIn + step.x * BESIDE_IN) * 100) / 100, y: Math.round((at.yIn + step.y * BESIDE_IN) * 100) / 100 };
}

/**
 * A Device as the reply names it: with its building on a job of several buildings, as the command line reads it
 * ("Peter Cooper ES/CR-1-01"). Ringwood's reply said "CR-1-01: its intercom runs it" twice and "ACP-1-02 run no door"
 * with four schools each holding such a tag (blind test 2 round 4, job 07 bug 4).
 */
function replyRef(doc: PlotDocument, device: Device): string {
  const buildings = new Set(doc.devices.map((one) => deviceBuilding(doc as never, one).trim()).filter(Boolean));
  const building = deviceBuilding(doc as never, device).trim();
  return buildings.size > 1 && building ? `${building}/${device.name}` : device.name;
}

/** The tag a door's Panel field takes: with its building when another building has a panel of the same tag (KAL-632). */
function panelTag(doc: PlotDocument, panel: Device): string {
  const shared = doc.devices.filter((one) => one.name === panel.name && isPanelDevice(doc.stencil, one)).length > 1;
  return shared ? `${deviceBuilding(doc as never, panel)}/${panel.name}` : panel.name;
}

function atDoorSteps(root: string, job: string, doc: PlotDocument, door: Device, model: string, reuse: boolean): Step[] {
  const spot = door.placement.kind === "placed" ? door.placement : null;
  const inside = insideSpot(doc, door);
  if (!spot || !inside) return [];
  const row: Args = {
    positional: [job],
    flags: new Map([
      ["block", ["ACP"]],
      ["sheet", [drawingNumber(spot.sheetId)]],
      ["at", [`${inside.x},${inside.y}`]],
      ["model", [model]],
      ["location", [`At door ${door.name}${deviceField(door, "location") ? `, ${deviceField(door, "location")}` : ""}`]],
    ]),
  };
  let before = new Set<string>();
  return [
    (now) => ((before = new Set(now.devices.map((one) => one.id))), []),
    ...addOneSteps(root, row),
    (now) => {
      const panel = now.devices.find((one) => !before.has(one.id) && isPanelDevice(now.stencil, one));
      if (!panel) throw new Error(`Plot could not place the ${model} for ${door.name}.`);
      const out: PlotAction[] = [{ type: "editScheduleField", deviceId: door.id, field: "panel", value: panelTag(now, panel) }];
      if (!reuse) return out;
      // The old drop is the controller's now (Ringwood: the iSonos Cat5e "reused for AC12"); the door's own wires to the AC12 are new.
      out.push(...reuseCableActions(now, [panel.id]));
      out.push(...newCableActions(now, [door.id]));
      return out;
    },
  ];
}

/** "an AC12", "an LP1502", "a Sy-A1210G": a model's letters read aloud. */
const withArticle = (model: string): string => `${/^(?:[AEIOFHLMNRSX][A-Z\d-]*\d|[AEIOU])/.test(model) && !/^Sy-/i.test(model) ? "an" : "a"} ${model}`;

export const PANEL_DOOR_COMMANDS: Command[] = [
  {
    name: "panel at-door",
    usage: "plot panel at-door <job> <door...|all|B01> [--model AC12|A1210|Sy-A1210G] [--reuse-cable] [--dry-run]",
    summary: "Put a one-door controller at each door, inside, over the door: a Verkada AC12, or with --model an AXIS A1210 (Sy-A1210G for the one Powered by Genetec). An Axis door Typical (A64, A65) takes an A1210 by default, and on a job whose Systems or notes name Genetec, Sy-A1210G. It takes the place of a home run to a closet panel: the door's reader, contact and lock wire to the controller a few feet away, and the controller takes one CAT6 to its closet's switch on PoE+. --reuse-cable makes that CAT6 the old reader's drop, reused (A1 to A1X, off the Bill of Materials); a door that kept its old cable gets new door wire to the controller. all names every access control door, a Sheet (B01) the doors on it. Doors an intercom runs by itself (a Verkada TD), doors on another maker's panel (unless --model names the controller) and doors already on a controller at the door are left as they are, and the reply says why. A closet panel left with no door is named in the reply.",
    run: (ctx, args) => {
      const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
      const refs = args.positional.slice(1);
      if (refs.length === 0) throw new Error("Name the doors: their tags, all, or a Sheet like B01.");
      const typed = flag(args, "model")?.trim();
      if (typed !== undefined && !familyOfModel(typed)) throw new Error(`Plot does not know the controller "${typed}". Use AC12, A1210 or Sy-A1210G.`);
      const chosen = picks(job.document, refs, typed);
      const go = chosen.filter((one) => !one.why);
      const skipped = chosen.filter((one) => one.why).map((one) => `${replyRef(job.document, one.door)}: ${one.why}`);
      const word = typed ?? (chosen[0] ? modelFor(job.document, chosen[0].door) : "AC12");
      if (go.length === 0) throw new Error(`No door here takes ${withArticle(word)} at the door. ${skipped.join(". ")}.`);
      const panelsBefore = new Map([...landedPanels(job.document).values()].map((one) => [one.panelId, replyRef(job.document, job.document.devices.find((d) => d.id === one.panelId)!)] as const));
      const steps = go.flatMap((one) => atDoorSteps(ctx.root, args.positional[0]!, job.document, one.door, one.model!, bool(args, "reuse-cable")));
      const models = [...new Set(go.map((one) => one.model!))];
      const { document: doc, ...result } = applySteps(job, steps, { label: `Put ${models.length === 1 ? withArticle(models[0]!) : "a controller"} at ${go.length === 1 ? go[0]!.door.name : `${go.length} doors`}`, dryRun: bool(args, "dry-run") });
      const panelsAfter = new Set([...landedPanels(doc).values()].map((one) => one.panelId));
      const empty = [...panelsBefore].filter(([id]) => !panelsAfter.has(id)).map(([, tag]) => tag);
      return {
        ...result,
        atDoor: go.map((one) => replyRef(job.document, one.door)),
        ...(skipped.length ? { skipped } : {}),
        ...(empty.length ? { note: `${empty.join(", ")} ${empty.length === 1 ? "runs" : "run"} no door now. Delete ${empty.length === 1 ? "it" : "them"} if the closet needs no panel: plot device delete <job> \"${empty[0]}\".` } : {}),
      };
    },
  },
];
