import type { PlotAction, PlotDocument } from "../document/model.ts";
import type { Device } from "../document/device.ts";
import { deviceField } from "../document/device.ts";
import { panelJob } from "../document/panel-layout/index.ts";
import { isPanelDevice } from "../document/panel-layout/doors.ts";
import { panelAtDoor } from "../document/panel-at-door.ts";
import { deviceBuilding } from "../document/closet-homes.ts";
import { typicalOfDevice } from "../document/systems/host.ts";
import { drawingNumber } from "../document/sheet.ts";
import { arg, bool, type Args } from "./args.ts";
import { applySteps, openJob, type Step } from "./session.ts";
import type { Command } from "./command-types.ts";
import { addOneSteps, newCableActions, reuseCableActions, statusRefIds } from "./commands-device.ts";

/**
 * `panel at-door`: a Verkada AC12 at each door, on the door's own drop, in place of a home run to a closet panel.
 * EDC's Ringwood design (Rev A, 3-2-2026, blind test 2 job 07) pp.1 to 4: "Cat5e wiring used for iSonos IP reader to be
 * reused for AC12 door controller. POE+ will be required to power the AC12 unit. Verkada AC12 will be installed and
 * wall mounted near the door", and on a new door "New Cat6 wiring to be ran for AC12". The door's reader, contact and
 * lock wire to the AC12 a few feet away (panel-at-door.ts); the AC12 takes its own CAT6 to its closet's switch.
 */

/** How far beside the door the AC12 lands, in Viewport inches: near the door, clear of its symbol. */
const BESIDE_IN = 0.45;

type Pick = { readonly door: Device; readonly why?: string };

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

function picks(doc: PlotDocument, refs: readonly string[]): Pick[] {
  const ids = [...new Set(refs.flatMap((ref) => statusRefIds(doc, ref)))];
  const landed = landedPanels(doc);
  return ids.map((id) => {
    const door = doc.devices.find((one) => one.id === id)!;
    const on = landed.get(id);
    const wiring = typicalOfDevice(doc as never, door)?.wiring;
    if (on && on.family !== "verkada") return { door, why: `it lands on ${on.tag}, a panel of another maker; an AC12 is Verkada's` };
    if (on?.atDoor) return { door, why: `it is on ${on.tag}, a controller at its door already` };
    if (!on && wiring?.parts.some((part) => part.kind === "intercom")) return { door, why: "its intercom runs it, so it takes no controller" };
    if (!on && !wiring?.parts.some((part) => part.kind === "cardReader")) return { door, why: "it lands on no panel and has no reader" };
    if (door.placement.kind !== "placed") return { door, why: "it is on no plan; place it first" };
    return { door };
  });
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

function atDoorSteps(root: string, job: string, doc: PlotDocument, door: Device, reuse: boolean): Step[] {
  const spot = door.placement.kind === "placed" ? door.placement : null;
  if (!spot) return [];
  const row: Args = {
    positional: [job],
    flags: new Map([
      ["block", ["ACP"]],
      ["sheet", [drawingNumber(spot.sheetId)]],
      ["at", [`${Math.round((spot.xIn + BESIDE_IN) * 100) / 100},${Math.round(spot.yIn * 100) / 100}`]],
      ["model", ["AC12"]],
      ["location", [`At door ${door.name}${deviceField(door, "location") ? `, ${deviceField(door, "location")}` : ""}`]],
    ]),
  };
  let before = new Set<string>();
  return [
    (now) => ((before = new Set(now.devices.map((one) => one.id))), []),
    ...addOneSteps(root, row),
    (now) => {
      const panel = now.devices.find((one) => !before.has(one.id) && isPanelDevice(now.stencil, one));
      if (!panel) throw new Error(`Plot could not place the AC12 for ${door.name}.`);
      const out: PlotAction[] = [{ type: "editScheduleField", deviceId: door.id, field: "panel", value: panelTag(now, panel) }];
      if (!reuse) return out;
      // The old drop is the AC12's now (Ringwood: the iSonos Cat5e "reused for AC12"); the door's own wires to the AC12 are new.
      out.push(...reuseCableActions(now, [panel.id]));
      out.push(...newCableActions(now, [door.id]));
      return out;
    },
  ];
}

export const PANEL_DOOR_COMMANDS: Command[] = [
  {
    name: "panel at-door",
    usage: "plot panel at-door <job> <door...|all|B01> [--reuse-cable] [--dry-run]",
    summary: "Put a Verkada AC12 at each door, wall mounted beside it, in place of a home run to a closet panel, as EDC does on a retrofit whose doors had IP readers (Ringwood, iSonos): the door's reader, contact and lock wire to the AC12 a few feet away, and the AC12 takes one CAT6 to its closet's switch on PoE+. --reuse-cable makes that CAT6 the old reader's drop, reused (A1 to A1X, off the Bill of Materials); a door that kept its old cable gets new door wire to the AC12. all names every access control door, a Sheet (B01) the doors on it. Doors an intercom runs, doors on another maker's panel and doors already on an AC12 at the door are left as they are, and the reply says why. A closet panel left with no door is named in the reply.",
    run: (ctx, args) => {
      const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
      const refs = args.positional.slice(1);
      if (refs.length === 0) throw new Error("Name the doors: their tags, all, or a Sheet like B01.");
      const chosen = picks(job.document, refs);
      const go = chosen.filter((one) => !one.why);
      const skipped = chosen.filter((one) => one.why).map((one) => `${replyRef(job.document, one.door)}: ${one.why}`);
      if (go.length === 0) throw new Error(`No door here takes an AC12 at the door. ${skipped.join(". ")}.`);
      const panelsBefore = new Map([...landedPanels(job.document).values()].map((one) => [one.panelId, replyRef(job.document, job.document.devices.find((d) => d.id === one.panelId)!)] as const));
      const steps = go.flatMap((one) => atDoorSteps(ctx.root, args.positional[0]!, job.document, one.door, bool(args, "reuse-cable")));
      const { document: doc, ...result } = applySteps(job, steps, { label: `Put an AC12 at ${go.length === 1 ? go[0]!.door.name : `${go.length} doors`}`, dryRun: bool(args, "dry-run") });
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
