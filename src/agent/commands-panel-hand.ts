import type { PlotAction, PlotDocument } from "../document/model.ts";
import { landingWords, mAText, panelJob, powerBudget, type PanelBuild } from "../document/panel-layout/index.ts";
import { tagSuffix } from "../document/panel-layout/build.ts";
import { supplyStem } from "../document/panel-layout/hand.ts";
import { doorWords, portOnBoard } from "../document/panel-layout/hand-build.ts";
import { doorLanding, ownControllerDoor } from "../document/panel-layout/hand-actions.ts";
import { ArgsError, arg, bool, flag, need, type Args } from "./args.ts";
import { findDeviceRef } from "./refs.ts";
import { applySteps, openJob } from "./session.ts";
import type { Command, Ctx } from "./command-types.ts";
import { findPanelRef } from "./commands-panel.ts";

/**
 * His hand changes to a panel from the command line (slice 11): a door's
 * board and port, a supply's model, a board hidden, shown or added. Each is
 * one undo step into the overrides store; the reply says where the door
 * lands now, which doors Plot moved to make room, and the panel's findings.
 */

/** Each door's port in short words: "Reader 2 on board A". */
const where = (doc: PlotDocument): Map<string, string> =>
  new Map(panelJob(doc).builds.flatMap((build) => build.landings.map((landing) => [landing.door.id, landing.board ? `${build.panel.tag}, ${portOnBoard(landing.board, landing.port)}` : `${build.panel.tag}, no port`] as const)));

/** The panel a hand edit is about: its tag and, when known, its ACP Device, since two buildings can share a tag. */
type PanelPick = { readonly tag: string; readonly id?: string };
const pickOf = (build: { readonly panel: { readonly tag: string; readonly device: { readonly id: string } } }): PanelPick => ({ tag: build.panel.tag, id: build.panel.device.id });

function writePanel(ctx: Ctx, args: Args, steps: (doc: PlotDocument) => PlotAction[], tag: (doc: PlotDocument) => PanelPick, doorId?: (doc: PlotDocument) => string, said?: (after: PlotDocument) => Record<string, string>) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const before = job.document;
  const panel = tag(before);
  const door = doorId?.(before);
  const { document: after, ...result } = applySteps(job, steps(before), { label: flag(args, "label"), dryRun: bool(args, "dry-run") });
  const was = where(before);
  const now = where(after);
  const doors = new Map(panelJob(after).builds.flatMap((build) => build.landings.map((landing) => [landing.door.id, landing.door] as const)));
  const moved = [...now].filter(([id, words]) => id !== door && was.has(id) && was.get(id) !== words).map(([id, words]) => `${doorWords(doors.get(id)!)} moves to ${words}`);
  const findings = panelJob(after).findings.filter((one) => (one.panelId && panel.id ? one.panelId === panel.id : one.panel === panel.tag)).map((one) => one.text);
  return { ...result, ...(door ? { landsOn: landingWords(panelJob(after), door) } : {}), ...(said ? said(after) : {}), ...(moved.length ? { moved } : {}), findings };
}

/**
 * The supply a change leaves on the panel, its model and the load it carries, read from the job after the change, so a
 * --dry-run names the model the real run would pick: a dry run of --plot said only "findings: []", and the FPO250-M8 it
 * picked showed only after applying it and reading panel show (blind test set 10, job 03 round 5, gap G2).
 */
function supplyWords(after: PlotDocument, build: PanelBuild, asked: string): Record<string, string> {
  const sfx = tagSuffix(build.panel.tag);
  const want = asked.trim().toUpperCase();
  const placed = build.supplies.find((one) => one.tag.toUpperCase() === want || supplyStem(one.tag, sfx).toUpperCase() === want);
  if (!placed) return { supply: `${build.panel.tag} has no ${asked.trim()}.` };
  const row = powerBudget(build).find((one) => one.supply === placed.tag);
  const product = `${placed.product.maker} ${placed.product.model}`.trim();
  const what = `${placed.tag} is ${/^[AEIOU]/i.test(product) ? "an" : "a"} ${product}.`;
  const gives = row?.capacityMa ?? 0;
  if (!row || gives <= 0) return { supply: what };
  return { supply: `${what} It carries ${mAText(row.totalMa)} of the ${mAText(gives)} it gives (${Math.round((row.totalMa / gives) * 100)} percent).` };
}

/** "Reader 3", "Door 2", "R1", "3": the port number. */
function portNumber(text: string): number {
  const m = /(\d+)\s*$/.exec(text.trim());
  if (!m) throw new ArgsError('Say which port: --port "Reader 2" or --port 2');
  return Number(m[1]);
}

/** The panel and door a door Device lands on, or would on a port he pins (an intercom door that is its own controller). */
const portHome = (doc: PlotDocument, ref: string) => ownControllerDoor(doc as never, findDeviceRef(doc, ref).id) ?? doorLanding(doc, findDeviceRef(doc, ref).id);
const panelOfDoor = (doc: PlotDocument, ref: string): PanelBuild => portHome(doc, ref).build;

export const PANEL_HAND_COMMANDS: Command[] = [
  {
    name: "panel port",
    usage: 'plot panel port <job> <door device> --board B --port "Reader 2" | --plot',
    summary: "Land a door on a board and port you pick (it sticks when Plot draws again), or --plot to give it back to Plot. A port another door already has is kept and the panel check says so.",
    run: (ctx, args) => {
      const ref = arg(args, 1, "the door Device, like CR-1-02");
      const plot = bool(args, "plot") || bool(args, "reset");
      return writePanel(
        ctx,
        args,
        (doc) => {
          const doorId = findDeviceRef(doc, ref).id;
          if (plot) return [{ type: "setPanelPort", doorId, board: null, port: null, by: "cli" }];
          return [{ type: "setPanelPort", doorId, board: need(args, "board", "the board letter, like B"), port: portNumber(need(args, "port", 'the port, like "Reader 2"')), by: "cli" }];
        },
        (doc) => pickOf(panelOfDoor(doc, ref)),
        (doc) => portHome(doc, ref).landing.door.id,
      );
    },
  },
  {
    name: "panel supply",
    usage: "plot panel supply <job> <ACP> <LPS1|DPS1> --model AL600ULACM | --model none | --plot",
    summary: "Pick a power supply's model on a panel (AL600ULACM, AL175ULX for one or two locks, AL400ULPD8, FPO250-M8, FPO150-D8P), none to buy no supply (a Verkada board then powers its locks itself, as an AC12 on PoE+ does), or --plot for Plot's pick. The power budget and checks follow.",
    run: (ctx, args) => {
      const supply = arg(args, 2, "the supply, like LPS1");
      const model = bool(args, "plot") || bool(args, "reset") ? null : need(args, "model", "the model, like AL600ULACM, or --plot");
      return writePanel(ctx, args, (doc) => [{ type: "setPanelSupply", panelId: findPanelRef(doc, arg(args, 1, "the ACP")).panel.device.id, supply, model, by: "cli" }], (doc) => pickOf(findPanelRef(doc, arg(args, 1, "the ACP"))), undefined, (after) => supplyWords(after, findPanelRef(after, arg(args, 1, "the ACP")), supply));
    },
  },
  {
    name: "panel board",
    usage: "plot panel board <job> <ACP> --hide B | --show B | --add MR52",
    summary: "Hide one of Plot's boards, show it again, or add a board of the panel's family. Doors on a hidden board move to free ports. On an ACP marked Existing, --add hangs a new board on its bus: the Bill of Materials buys it and the doors that land on that panel read as on the new board (the existing panel's own boards are not drawn).",
    run: (ctx, args) => {
      const hide = flag(args, "hide");
      const show = flag(args, "show");
      const add = flag(args, "add");
      if ([hide, show, add].filter((one) => one !== undefined).length !== 1) throw new ArgsError("Say one thing: --hide B, --show B or --add MR52");
      return writePanel(
        ctx,
        args,
        (doc) => {
          // A new board on an existing panel's bus: bought, and this job's doors on that panel land on it.
          const kept = add !== undefined ? panelJob(doc).existing.find((one) => one.panel.tag.toUpperCase() === arg(args, 1, "the ACP").trim().toUpperCase()) : undefined;
          if (kept) return [{ type: "addPanelBoard", panelId: kept.panel.device.id, model: add!, by: "cli" }];
          const panelId = findPanelRef(doc, arg(args, 1, "the ACP")).panel.device.id;
          if (add !== undefined) return [{ type: "addPanelBoard", panelId, model: add, by: "cli" }];
          return [{ type: "setPanelBoard", panelId, position: (hide ?? show)!, hidden: hide !== undefined, by: "cli" }];
        },
        (doc) => {
          const kept = panelJob(doc).existing.find((one) => one.panel.tag.toUpperCase() === arg(args, 1, "the ACP").trim().toUpperCase());
          return kept ? { tag: kept.panel.tag } : pickOf(findPanelRef(doc, arg(args, 1, "the ACP")));
        },
      );
    },
  },
];
