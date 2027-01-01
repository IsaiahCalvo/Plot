import { applyAction, type PlotAction, type PlotDocument } from "../document/model.ts";
import { doorLandings, keepLandingsActions, movedDoors } from "./keep-landings.ts";
import { panelCommandRef, wirelessOnlyPanelHint } from "../document/wireless-panel-hint.ts";
import { landingWords, panelJob, panelModelHint, powerBudget, familyWordsOf, type ExistingPanel, type PanelBuild } from "../document/panel-layout/index.ts";
import { familyOfModel, sheetBuildingOf } from "../document/panel-layout/doors.ts";
import { panelTypeSheet } from "../document/panel-sheets.ts";
import { KNOWN_PANEL_MODELS, knownPanelModel } from "../document/panel-layout/model-hint.ts";
import { typicalSheetOf } from "../document/detail-sheets.ts";
import { ArgsError, arg, flag, need, type Args } from "./args.ts";
import { AgentRefError, deviceRefWords, findClosetRef, findDeviceRef } from "./refs.ts";
import { drawingNumber } from "../document/sheet.ts";
import { read, write, type Command } from "./command-types.ts";
import { homeClosetOf } from "../document/links/index.ts";
import { deviceField, NO_HOME_CLOSET } from "../document/device.ts";
import { noLockSupplyWhy } from "./panel-lock-why.ts";
import { elevatorBoxesOf } from "../document/panel-layout/elevator-boxes.ts";
import { outputWords } from "../document/panel-layout/names.ts";
import type { Landing } from "../document/panel-layout/build.ts";

/** "LPS1-1-01 output 3"; on a supply with two distribution boards, the board's own: "LPS1-1-01-PDB2 output 1". */
function lockOutputText({ supply, output }: NonNullable<Landing["lockOutput"]>): string {
  if ((supply.product.distribution?.boards ?? 1) <= 1) return `${supply.tag} output ${output}`;
  return outputWords(supply, output).replace(` ${supply.product.outputWord} `, " output ");
}
import { cliWord } from "../document/cli-word.ts";
import { ALL_PANELS, panelElevatorRoomKey, panelPowerKey } from "../document/panel-layout/hand.ts";

/**
 * Panel layouts (Section H): each ACP Device is a panel. Its Model field
 * (AC42, LP1502, MonitorCast, LENS) says what it is; each door lands on the
 * ACP its cable lands on, else the one its Panel field names, else the
 * nearest. Panels are named by their ACP tag.
 */

function typeOf(document: PlotDocument, build: PanelBuild): { type: string; sheet: string | null } {
  // By the panel's id, not the build object: panelTypeSheet works the panel job out again for other hosts, so the
  // one-entry cache hands back new builds and a second panel matched none (bughunt nov17: ACP-2-01 had no type).
  const id = build.panel.device.id;
  const type = panelJob(document).types.find((item) => item.builds.some((one) => one.panel.device.id === id));
  const letter = type?.letter ?? "";
  return { type: letter, sheet: letter ? panelTypeSheet(document, letter, (id) => typicalSheetOf(document, id)) : null };
}

/** An ACP by its tag. A miss lists the ACPs. */
/** An ACP marked Existing, by tag or id: Plot builds nothing for it, but doors land on it and new boards hang on its bus. */
export function existingPanelRef(document: PlotDocument, ref: string): ExistingPanel | null {
  return panelJob(document).existing.find((one) => one.panel.tag.toUpperCase() === ref.trim().toUpperCase() || one.panel.device.id === ref.trim()) ?? null;
}

/** The tag of any ACP on the job, built or Existing: what a door's Panel field takes. */
function panelTagRef(document: PlotDocument, ref: string): string {
  const kept = existingPanelRef(document, ref);
  if (kept) return kept.panel.tag;
  const build = findPanelRef(document, ref);
  // A tag another building shares is written with its building, so the Panel field names this one (KAL-632).
  const shared = panelJob(document).builds.filter((one) => one.panel.tag === build.panel.tag).length > 1;
  return shared ? `${sheetBuildingOf(document)(build.panel.device)}/${build.panel.tag}` : build.panel.tag;
}

function existingShow(document: PlotDocument, kept: ExistingPanel) {
  const job = panelJob(document);
  return {
    panel: kept.panel.tag,
    model: kept.panel.model,
    existing: true,
    room: kept.panel.room,
    newBoards: kept.added.map((board) => board.model),
    landings: kept.doors.map((door) => ({ door: door.name, devices: door.members.map((device) => device.name), landsOn: landingWords(job, door.id) })),
    note: "An Existing panel: Plot draws none of its own boards or supplies and buys only the new boards hung on its bus (plot panel board --add). Field verify ports and lock power.",
  };
}

export function findPanelRef(document: PlotDocument, ref: string): PanelBuild {
  const builds = panelJob(document).builds;
  // Tags restart in each building (KAL-632): "Main/ACP-1-01" names the building, and a bare tag two buildings share is refused.
  const named = builds.filter((build) => build.panel.tag.toUpperCase() === ref.trim().toUpperCase());
  if (named.length > 1) {
    const where = sheetBuildingOf(document);
    throw new AgentRefError(`${named[0]!.panel.tag} is in more than one building. Name the one you mean: ${named.map((build) => `${where(build.panel.device) || "No building"}/${build.panel.tag}`).join(", ")}.`);
  }
  const cut = ref.lastIndexOf("/");
  const inBuilding = cut > 0 ? builds.find((build) => build.panel.tag.toUpperCase() === ref.slice(cut + 1).trim().toUpperCase() && sheetBuildingOf(document)(build.panel.device).toUpperCase() === ref.slice(0, cut).trim().toUpperCase()) : undefined;
  const hit = named[0] ?? inBuilding ?? builds.find((build) => build.panel.device.id === ref.trim());
  if (hit) return hit;
  const have = builds.map((build) => build.panel.tag);
  const kept = existingPanelRef(document, ref);
  if (kept) throw new AgentRefError(`${kept.panel.tag} is marked Existing, so Plot builds no boards, supplies or Panel Type for it. Land doors on it with plot panel assign, hang a new board on its bus with plot panel board ${kept.panel.tag} --add MR52, and read it with plot panel show.`);
  throw new AgentRefError(`There is no ACP "${ref}". ${have.length ? `This job has: ${have.join(", ")}.` : "This job has no ACP yet; drop one with plot device add --block ACP."}`);
}

/** A Model that names no board Plot knows: one line saying which board Plot draws instead. */
function modelHint(document: PlotDocument, builds: readonly PanelBuild[], build: PanelBuild): { hint?: string; smallerModel?: string } {
  const hint = panelModelHint(build);
  // A new AC42 that runs only wireless lock hubs: EDC uses an AC12 there (wireless-panel-hint.ts). Its command names
  // the building when two buildings share the tag, as job check's hint does.
  const smaller = wirelessOnlyPanelHint(build, panelCommandRef(document, builds, build));
  return { ...(hint ? { hint } : {}), ...(smaller ? { smallerModel: smaller } : {}) };
}

/** A panel finding's `plot panel assign <job>`, `panel set <job>`, `panel board <job>` and `override clear <job>` lines, ready to paste for this job. */
const forJob = (text: string, job?: string): string => (job ? text.replace(/plot (panel (?:assign|set|board|place)|override clear) <job> /g, (_whole, verb: string) => `plot ${verb} "${job}" `) : text);

export function panelList(document: PlotDocument, jobName?: string) {
  const job = panelJob(document);
  return {
    panels: job.builds.map((build) => ({
      panel: build.panel.tag,
      model: build.panel.model,
      family: familyWordsOf(build),
      ...modelHint(document, job.builds, build),
      ...typeOf(document, build),
      room: build.panel.room,
      doors: build.landings.map((landing) => landing.door.name),
      boards: build.boards.map((board) => board.product.model),
      supplies: build.supplies.map((supply) => supply.product.model),
    })),
    ...(job.existing.length ? { existing: job.existing.map((kept) => ({ panel: kept.panel.tag, model: kept.panel.model, room: kept.panel.room, doors: kept.doors.map((door) => door.name), newBoards: kept.added.map((board) => board.model) })) } : {}),
    findings: job.findings.map((finding) => forJob(finding.text, jobName)),
  };
}

/** Each elevator controller, its enclosure tag and its room, and how to hang them in the elevator machine room instead. */
function elevatorWords(build: PanelBuild, jobName?: string) {
  const boxes = elevatorBoxesOf(build);
  const job = jobName ? cliWord(jobName) : "<job>";
  return {
    elevatorControllers: boxes.map((box) => `${box.tag}: ${box.product.maker} ${box.product.model}, ${box.product.description}, in ${box.room}`),
    // Once set, the room itself, as `panel set --elevator-room` took it (blind test 6 job 04 round 5 rough 2: the key went).
    ...(build.elevatorRoom?.trim() ? { elevatorRoom: build.elevatorRoom.trim() } : { elevatorRoom: `Plot hangs ${boxes.length === 1 ? "it" : "them"} beside ${build.panel.tag}. To hang ${boxes.length === 1 ? "it" : "them"} in the elevator machine room, name it: plot panel set ${job} ${build.panel.tag} --elevator-room "EMR 5-08". A closet's name puts ${boxes.length === 1 ? "it" : "them"} on that closet's wall.` }),
  };
}

export function panelShow(document: PlotDocument, build: PanelBuild, jobName?: string) {
  return {
    panel: build.panel.tag,
    model: build.panel.model,
    family: familyWordsOf(build),
    fixed: build.fixed,
    ...modelHint(document, panelJob(document).builds, build),
    ...typeOf(document, build),
    room: build.panel.room,
    doorsFrom: build.panel.device.closetDoors ? "its closet" : "every closet",
    ...(build.controller ? { controller: build.controller.tag } : {}),
    ...(build.subpanels?.length ? { subpanels: build.subpanels.map((one) => one.tag) } : {}),
    enclosure: build.enclosure?.model ?? null,
    boards: build.boards.map((board) => ({ position: board.position, model: board.product.model, where: board.where })),
    supplies: build.supplies.map((supply) => ({ tag: supply.tag, model: supply.product.model, role: supply.role })),
    ...(build.elevators?.length ? elevatorWords(build, jobName) : {}),
    ...noLockSupplyWhy(build),
    batteries: build.batteries.map((battery) => battery.model || `${battery.volts}V ${battery.ah}Ah`),
    landings: build.landings.map((landing) => ({
      door: landing.door.name,
      devices: landing.door.members.map((device) => device.name),
      board: landing.board?.position ?? null,
      port: landing.port,
      lock: landing.lockOutput ? lockOutputText(landing.lockOutput) : landing.dryLock ? "To Lock Power Supply" : null,
    })),
    // Wireless locks (C1) land by radio on a gateway, not on a port (decisions audit 3).
    wireless: build.wireless.map((w) => ({ door: w.door.name, gateway: w.gateway.name })),
    budget: powerBudget(build).map((row) => ({ supply: row.supply, product: row.product, totalMa: row.totalMa, capacityMa: row.capacityMa })),
    findings: panelJob(document).findings.filter((finding) => (finding.panelId ? finding.panelId === build.panel.device.id : finding.panel === build.panel.tag)).map((finding) => forJob(finding.text, jobName)),
  };
}

/**
 * A door with a closet of its own (`--closet MDF`) moves to the closet of the panel it is assigned to: assigned to a
 * subpanel in IDF 1, its reader cable rode the backbone outdoors from the MDF (OneKey Highland, hub job 133 gap 5).
 * A door with no closet of its own already follows its panel (closet-homes.ts panelCloset).
 */
function followPanelCloset(document: PlotDocument, deviceId: string, tag: string): PlotAction[] {
  const door = document.devices.find((device) => device.id === deviceId);
  if (!door?.homeClosetId || door.homeClosetId === NO_HOME_CLOSET || !tag) return [];
  const panel = document.devices.find((device) => device.name.toLowerCase() === tag.toLowerCase());
  const at = panel ? homeClosetOf(document as never, panel)?.closet : undefined;
  if (!at || at.id === door.homeClosetId) return [];
  return [{ type: "setHomeCloset", deviceIds: [deviceId], closetId: at.id } as PlotAction];
}

function setField(deviceId: string, field: "model" | "location" | "panel", value: string): PlotAction {
  return { type: "editScheduleField", deviceId, field, value };
}

/**
 * Whose power supplies a panel takes, or every panel (`all`): LifeSafety Power (FPO supplies in an E8M2) or Altronix,
 * Plot's default. Schneider's Lenel sets hang LifeSafety FPO (Galaxy levels 9 to 11, p14 to p21); EDC's jobs hang Altronix.
 */
function powerAction(document: PlotDocument, acpId: string, words: string): PlotAction {
  const key = panelPowerKey(acpId);
  const pick = words.trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (!pick || pick === "true" || pick === "plot") {
    if (document.overrides?.[key] === undefined) throw new ArgsError("Plot already picks the power supplies here. Nothing changed.");
    return { type: "resetOverride", key } as PlotAction;
  }
  const value = /^(lifesafety(power)?|lsp|fpo)$/.test(pick) ? "lifesafety" : /^altronix$/.test(pick) ? "altronix" : null;
  if (!value) throw new ArgsError(`Plot doesn't know the power supply maker ${words}. Use --power lifesafety, --power altronix, or blank for Plot's pick (Altronix).`);
  return { type: "setOverride", key, value, by: "cli" } as PlotAction;
}

function panelActions(document: PlotDocument, args: Args): PlotAction[] {
  const power = flag(args, "power");
  // A job-wide pick: every panel without its own takes it.
  if (/^all$/i.test(arg(args, 1, "the ACP, like ACP-1-01"))) {
    if (power === undefined || ["model", "enclosure", "battery", "batteries", "room", "controller", "elevator-room", "doors"].some((name) => flag(args, name) !== undefined)) throw new ArgsError("With all, Plot changes only --power: plot panel set <job> all --power lifesafety");
    return [powerAction(document, ALL_PANELS, power)];
  }
  const kept = existingPanelRef(document, arg(args, 1, "the ACP, like ACP-1-01"));
  const id = (kept?.panel ?? findPanelRef(document, arg(args, 1, "the ACP, like ACP-1-01")).panel).device.id;
  const out: PlotAction[] = [];
  const model = flag(args, "model");
  // A Model Plot doesn't know is refused, with the ones it does (Manchester Phase 3, ClickUp job 32 gap 1). An Existing
  // panel keeps any words: Plot builds nothing for it, and it may be another maker's.
  if (model !== undefined && model !== "true" && !kept && !knownPanelModel(model)) throw new ArgsError(`Plot doesn't know the panel model ${model}. Use ${KNOWN_PANEL_MODELS}.`);
  if (model !== undefined) out.push(setField(id, "model", model === "true" ? "" : model));
  // Plot names the first closet's controller in a new ACP's Panel field (a Mercury subpanel enclosure). A Model whose
  // boards cannot run on another panel's RS-485 (VertX, Verkada, AMAG...) ends that, so the field goes with it: a
  // second V100 panel kept ACP-1-01 there and failed the check (blind test set 8 job 01 bug 5).
  if (droppedController(document, id, model, args)) out.push(setField(id, "panel", ""));
  // The enclosure (Manchester Phase 3, job 32 gap 7): a Trove 1 kit where Plot drew a Trove 2. Blank or "plot" is Plot's pick.
  const enclosure = flag(args, "enclosure");
  if (enclosure !== undefined) out.push({ type: "setPanelEnclosure", panelId: id, model: enclosure === "true" ? null : enclosure } as PlotAction);
  // The panel's own batteries (Alpine Learning, job 31 gap 11; Manchester Phase 3, job 32 gap 8).
  const battery = flag(args, "battery");
  const count = flag(args, "batteries");
  if (count !== undefined && count !== "true" && count.trim() !== "" && !/^plot$/i.test(count.trim()) && !/^\d+$/.test(count.trim())) throw new ArgsError("Give --batteries as a whole number, like --batteries 3, or blank for Plot's count.");
  if (battery !== undefined || count !== undefined) {
    const countValue = count === undefined ? undefined : count === "true" || !count.trim() || /^plot$/i.test(count.trim()) ? null : Number(count.trim());
    out.push({ type: "setPanelBattery", panelId: id, ...(battery !== undefined ? { part: battery === "true" ? null : battery } : {}), ...(countValue !== undefined ? { count: countValue } : {}) } as PlotAction);
  }
  const room = flag(args, "room");
  if (room !== undefined) out.push(setField(id, "location", room));
  // A subpanel enclosure in another closet (Mountain Lakes HS gap 2): its Panel field names its controller.
  const controller = flag(args, "controller");
  if (controller !== undefined) {
    const tag = controller === "true" || /^none$/i.test(controller) ? "" : panelTagRef(document, controller);
    // The controller may be an Existing panel: a new Trove of MR52s on an old controller's RS-485 (Linden, job 173 gap 1).
    if (tag && (existingPanelRef(document, tag)?.panel ?? findPanelRef(document, tag).panel).device.id === id) throw new ArgsError("An ACP cannot be its own controller. Name the ACP whose controller runs this one's boards.");
    out.push(setField(id, "panel", tag));
  }
  // The room its elevator controllers hang in (elevator-boxes.ts): a closet, or the elevator machine room's words.
  const elevatorRoom = flag(args, "elevator-room");
  if (elevatorRoom !== undefined) {
    const key = panelElevatorRoomKey(id);
    const words = elevatorRoom === "true" ? "" : elevatorRoom.trim();
    if (kept) throw new ArgsError(`${kept.panel.tag} is an Existing panel: Plot buys no elevator controller for it.`);
    if (!words || /^plot$/i.test(words)) {
      if (document.overrides?.[key] === undefined) throw new ArgsError("Its elevator controllers already hang beside the panel. Nothing changed.");
      out.push({ type: "resetOverride", key } as PlotAction);
    } else {
      if (!findPanelRef(document, arg(args, 1, "the ACP")).elevators?.length) throw new ArgsError("This panel has no elevator controller: Plot buys one only for elevator cab readers (Type G1) on an AMAG panel.");
      out.push({ type: "setOverride", key, value: words, by: "cli" } as PlotAction);
    }
  }
  // Which doors it takes (KAL-1008): a new ACP keeps to its own closet's; "any" lets it serve every closet.
  const doors = flag(args, "doors");
  if (doors !== undefined) {
    const pick = /^(closet|own)$/i.test(doors) ? "closet" : /^(any|every|all)$/i.test(doors) ? "any" : null;
    if (!pick) throw new ArgsError("Give --doors closet (only its own closet's doors) or --doors any (doors from every closet).");
    if (Boolean(document.devices.find((one) => one.id === id)?.closetDoors) === (pick === "closet") && !out.length) throw new ArgsError(pick === "closet" ? "It already takes only its own closet's doors. Nothing changed." : "It already takes doors from every closet. Nothing changed.");
    out.push({ type: "setPanelDoors", deviceId: id, from: pick });
  }
  if (power !== undefined) {
    if (kept) throw new ArgsError(`${kept.panel.tag} is an Existing panel: Plot buys no power supply for it.`);
    out.push(powerAction(document, id, power));
  }
  if (!out.length) throw new ArgsError('Say what to change: --model AC42 (blank lets Plot pick), --room "1-03", --controller ACP-1-01, --enclosure MC-T1MK1F4SMC, --battery "12V 5Ah", --batteries 3, --doors any, --elevator-room "EMR 5-08" or --power lifesafety');
  return out;
}

/** The controller a new Model drops from this ACP's Panel field (`panel set --model`), when its boards are no subpanels. */
function droppedController(document: PlotDocument, id: string, model: string | undefined, args: Args): string | null {
  if (model === undefined || model === "true" || flag(args, "controller") !== undefined) return null;
  const family = familyOfModel(model);
  if (!family || family === "mercury" || family === "ipro") return null;
  const device = document.devices.find((one) => one.id === id);
  const named = device ? deviceField(device, "panel").trim() : "";
  return named && document.devices.some((one) => one.id !== id && one.name.toLowerCase() === named.toLowerCase()) ? named : null;
}

export const PANEL_COMMANDS: Command[] = [
  { name: "panel list", usage: "plot panel list <job>", summary: "Every ACP panel: model, family, Panel Type and its H Sheet, the doors it lands, boards, supplies, and the panel findings.", run: (ctx, args) => read(ctx, args, (doc) => panelList(doc, arg(args, 0, "the job"))) },
  {
    name: "panel show",
    usage: "plot panel show <job> <ACP>",
    summary: "One panel as Section H draws it: enclosure, boards, supplies, batteries, each door's board and port, the power budget and findings.",
    run: (ctx, args) => read(ctx, args, (doc) => {
      const kept = existingPanelRef(doc, arg(args, 1, "the ACP, like ACP-1-01"));
      return kept ? existingShow(doc, kept) : panelShow(doc, findPanelRef(doc, arg(args, 1, "the ACP, like ACP-1-01")), arg(args, 0, "the job"));
    }),
  },
  {
    name: "panel set",
    usage: 'plot panel set <job> <ACP> [--model AC42|AC41|AC12|LP1502|MP1502|MonitorCast|LNL-X3300|LNL-X4420|AMAG|"iSTAR Ultra SE"|LENS|"Brivo ACS6100"|V1000|V100|""] [--room 1-03] [--controller ACP-1-01|none] [--enclosure Trove1|MC-T1MK1F4SMC|...|""] [--battery "<maker> <part> 12V 5Ah"|""] [--batteries N|""] [--elevator-room "EMR 5-08"|""] [--power lifesafety|altronix|""] [--doors closet|any]  |  plot panel set <job> all --power lifesafety|altronix|""',
    summary: "Set what an ACP is (its Model field) or its room. A blank model lets Plot pick from the doors' Typicals. --controller makes it a subpanel enclosure: it holds MR52s (Mercury or i-PRO) that run on that ACP's controller (a new one or an Existing one) over RS-485, and take no network cable. Between two closets the riser draws the RS-485 run; anywhere else the subpanel gets its own G1 run to its controller on the Cable Schedule (its Panel field names the controller; none makes it a full panel again). A model Plot doesn't know is refused, with the ones it knows. Lenel (LNL-X3300, LNL-X4420, LNL-X2220, or Lenel alone) draws Mercury's boards under LenelS2 part numbers: an LNL-X3300 with LNL-1320s (an LNL-1300 for an odd last door, an LNL-1100 for monitor points); a blank Model on a job whose Systems line or notes name Lenel or OnGuard does the same. AMAG draws M2150 boards in an MN-CAB enclosure; the plain door Typicals land on them, and a contact-only door lands on an AC8/4 or AC24/4 input. Software House iSTAR (iSTAR Ultra SE, iSTAR Ultra G2 or iSTAR Ultra) draws a GCM and one ACM a group of eight readers in the maker's kit (USTAR008-SE or USTAR016-SE, 16 readers at most); the BOM buys the kit, not its boards, and the locks take an Altronix lock supply. A subpanel enclosure takes its controller's make (LNL-1320s under a Lenel controller). A Mercury enclosure holds eight reader boards (16 doors): past that, doors fill another ACP in the same closet (its Model blank or a maker alone), which runs on this one's controller. --enclosure picks the box: Mercury takes Trove2M2, T1MK1F4 (Trove1 kit) or E8M2; i-PRO takes MC-T2MK7F8MC, MC-T1MK1F4SMC, MC-T1MK1F4SQMC or E8M2; AMAG takes MN-CAB3A, MN-CAB4A or MN-CAB5; iSTAR takes its 8 or 16 reader kit; Brivo its regular or large chassis (blank is Plot's pick). --battery and --batteries change the panel's own batteries, the ones in its box: the part (volts and amp hours, with maker and part if known) and how many. The BOM and the H Sheet follow; blank puts Plot's back. --elevator-room names the room an AMAG panel's elevator controllers (M2150-ELEV, one for up to four G1 cabs) hang in: a closet's name or room hangs them on that closet's wall; other words (the elevator machine room) give each its own Enclosure Schedule row in that room. Blank hangs them beside the panel again. --power picks whose power supplies a Mercury, Lenel, i-PRO or AMAG panel takes: lifesafety puts the boards and LifeSafety FPO supplies in an E8M2 (an AMAG panel keeps its cabinet and takes an FPO lock supply); altronix keeps Altronix, Plot\'s default. With all in place of the ACP it sets every panel that has no pick of its own. A picked enclosure wins over it; blank goes back to Plot\'s pick.",
    run: (ctx, args) => {
      let dropped: string | null = null;
      const result = write(ctx, args, (doc) => {
        const kept = existingPanelRef(doc, arg(args, 1, "the ACP"));
        if (!kept && !/^all$/i.test(arg(args, 1, "the ACP"))) dropped = droppedController(doc, findPanelRef(doc, arg(args, 1, "the ACP")).panel.device.id, flag(args, "model"), args);
        return panelActions(doc, args);
      });
      if (flag(args, "model") === undefined) return result;
      const hint = read(ctx, args, (doc) => (existingPanelRef(doc, arg(args, 1, "the ACP")) ? null : panelModelHint(findPanelRef(doc, arg(args, 1, "the ACP")))));
      const tag = arg(args, 1, "the ACP");
      const own = dropped ? `${tag} now has its own controller: ${flag(args, "model")} boards cannot run on ${dropped}'s RS-485, so Plot cleared its Panel field.` : null;
      const hints = [own, hint].filter((one): one is string => !!one);
      return hints.length ? { ...result, hints } : result;
    },
  },
  {
    name: "panel place",
    usage: "plot panel place <job> [<closet>]",
    summary: "Place the access panels the job's doors still need, in one undo step: one ACP in each closet whose doors have no port, beside the closet's tag on its plan, with a blank Model so Plot picks the controller from the doors. A closet whose panel is full gets the next one, the same maker's. Name a closet to place only its own. Until you place one, panel list shows none; job check says which closets have doors and no panel.",
    run: (ctx, args) => {
      let start: PlotDocument | undefined;
      let end: PlotDocument | undefined;
      const result = write(ctx, args, (doc) => {
        start = doc;
        const name = args.positional[1];
        const closet = name === undefined ? undefined : findClosetRef(doc, name);
        const action: PlotAction = { type: "placePanels", ...(closet ? { closetId: closet.id } : {}) };
        end = applyAction({ document: doc, action });
        return [action];
      });
      if (!start || !end) return result;
      const had = new Set(start.devices.map((device) => device.id));
      const doc = end;
      const sheets = doc.sections.flatMap((section) => section.sheets);
      const panels = panelJob(doc).builds.filter((build) => !had.has(build.panel.device.id)).map((build) => {
        const at = build.panel.device.placement;
        const sheet = at.kind === "placed" ? sheets.find((one) => one.id === at.sheetId) : undefined;
        return {
          panel: build.panel.tag,
          closet: homeClosetOf(doc as never, build.panel.device)?.closet.name ?? build.panel.room,
          sheet: sheet ? drawingNumber(sheet.id) : null,
          ...(sheet ? {} : { note: "Its closet has no tag on a plan, so this panel waits in Unplaced." }),
          boards: build.boards.map((board) => board.product.model),
          ...(build.controller ? { controller: build.controller.tag } : {}),
          doors: build.landings.map((landing) => landing.door.name),
        };
      });
      return { ...result, panels };
    },
  },
  {
    name: "panel assign",
    usage: "plot panel assign <job> <door device...> --panel <ACP>|none  |  plot panel assign <job> --pairs \"D-1-01=AC12-1-01,D-1-02=AC12-1-02\"",
    summary: "Land doors on an ACP through their Panel field, or none to go back to the nearest ACP. --pairs lands many doors, each on its own panel, in one undo step. To put a door on one board and port, use plot panel port.",
    run: (ctx, args) => {
      // A door he does not name stays where it is: Plot writes its Panel field when landing the named ones would move it,
      // and the reply names each one kept or moved (blind test set 5 job 02 round 2: assigning GW-2-09 and GW-2-10 also
      // moved GW-2-01 and GW-2-02, and the reply said only "then 1 more edit").
      let kept: PlotAction[] = [];
      let moved: string[] = [];
      let start: PlotDocument | undefined;
      const result = write(ctx, args, (doc) => {
        start = doc;
        const before = doorLandings(doc);
        const named = assignActions(doc, args);
        const ids = new Set(named.flatMap((action) => (action.type === "editScheduleField" ? [action.deviceId] : [])));
        const keep = (next: PlotDocument): PlotAction[] => {
          kept = keepLandingsActions(before, next, ids);
          const after = kept.reduce((current, action) => applyAction({ document: current, action }), next);
          moved = movedDoors(before, after, ids);
          return kept;
        };
        return [...named, keep];
      });
      const tags = new Map((start?.devices ?? []).map((device) => [device.id, device.name] as const));
      const byPanel = new Map<string, string[]>();
      for (const action of kept) if (action.type === "editScheduleField") byPanel.set(String(action.value), [...(byPanel.get(String(action.value)) ?? []), tags.get(action.deviceId) ?? action.deviceId]);
      const keptWords = [...byPanel].map(([panel, list]) => `${listOf(list)} ${list.length === 1 ? "stays" : "stay"} on ${panel}: Plot set ${list.length === 1 ? "its" : "their"} Panel field so ${list.length === 1 ? "it does" : "they do"} not move.`);
      return { ...result, ...(keptWords.length ? { kept: keptWords } : {}), ...(moved.length ? { doorsMoved: moved } : {}) };
    },
  },
];

/** "A", "A and B", "A, B and C". */
const listOf = (words: readonly string[]): string => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

/** The Panel field writes `panel assign` makes for the doors it names. */
function assignActions(doc: PlotDocument, args: Args): PlotAction[] {
  // Many doors on many panels at once: 23 doors on 23 AC12s took 23 commands (Cape May gap 18).
  const pairs = flag(args, "pairs");
  if (pairs !== undefined) {
    const items = pairs.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean);
    if (!items.length) throw new ArgsError('Give --pairs as "D-1-01=AC12-1-01,D-1-02=AC12-1-02"');
    return items.map((item) => {
      const [door, panel] = item.split("=").map((word) => word?.trim() ?? "");
      if (!door || !panel) throw new ArgsError(`"${item}" is not door=panel, like D-1-01=AC12-1-01`);
      const id = findDeviceRef(doc, door).id;
      const tag = /^none$/i.test(panel) ? "" : panelTagRef(doc, panel);
      return [setField(id, "panel", tag), ...followPanelCloset(doc, id, tag)];
    }).flat();
  }
  const refs = args.positional.slice(1);
  if (!refs.length) throw new ArgsError("Name at least one door Device by its tag");
  const want = need(args, "panel", "the ACP tag, or none");
  const tag = /^none$/i.test(want) ? "" : panelTagRef(doc, want);
  return deviceRefWords(doc, refs).flatMap((ref) => {
    const id = findDeviceRef(doc, ref).id;
    return [setField(id, "panel", tag), ...followPanelCloset(doc, id, tag)];
  });
}
