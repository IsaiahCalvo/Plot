import type { PlotDocument } from "../document/model.ts";
import { deviceField, type Device } from "../document/device.ts";
import { doorRoleOf } from "../document/door-schedule.ts";
import { isWork, statusOf, STATUS_WORDS } from "../document/device-status.ts";
import { typicalSheetOf } from "../document/detail-sheets.ts";
import { isPanelDevice } from "../document/panel-layout/doors.ts";
import { familyWordsOf, landingWords, panelJob, panelModelHint, panelTypeOf } from "../document/panel-layout/index.ts";
import { panelTypeSheet } from "../document/panel-sheets.ts";
import { ppKit } from "../shell/selection-panel.ts";
import { doorPortRows, panelHandRows } from "./panel-hand-fields.ts";
import { panelHandOf } from "../document/panel-layout/hand.ts";
import type { PanelBuild } from "../document/panel-layout/index.ts";

/**
 * The panel a Device belongs to, in the right panel. An ACP takes a Model
 * (what the panel is); a door's hardware takes a Panel (which ACP it lands
 * on, blank for the nearest). Both show where Plot put it on Section H.
 */

export const MODEL_HINT = "AC43, AC62, LP1502, MonitorCast, LENS";

/**
 * Every door on this panel with its board and port, in one list on the panel's card: moving a door to
 * another port meant picking that door on the plan first, one door at a time (Make panel layouts and
 * typicals easy, 2026-11-13). Each row is the door card's own Port pick, so it writes the same one step.
 */
export function doorPortList(document: PlotDocument, build: PanelBuild, heading = "Door ports"): string {
  if (!build.landings.length) return "";
  const picks = panelHandOf(document, build.panel.device.id).ports;
  const rows = build.landings.map((landing) => doorPortRows(build, landing, picks.get(landing.door.id), doorTag(landing.door)));
  return `<p class="p-group">${ppKit.esc(heading)}</p>${rows.join("")}`;
}

/** The door's lead tag for a row label ("CR-1-02"); its name, if any, shows in the port list's words. */
function doorTag(door: PanelBuild["landings"][number]["door"]): string {
  return door.lead.name;
}

export function panelSection(document: PlotDocument, device: Device): string {
  const { esc, row, section, stat, input } = ppKit;
  const who = `data-device-id="${esc(device.id)}"`;
  const job = panelJob(document);
  if (isPanelDevice(document.stencil, device)) {
    const build = job.builds.find((item) => item.panel.device.id === device.id);
    const type = panelTypeOf(job, device.name);
    const sheet = type ? panelTypeSheet(document, type.letter, (id) => typicalSheetOf(document, id)) : null;
    const kept = job.existing.find((item) => item.panel.device.id === device.id);
    const doors = build?.landings.length ?? kept?.doors.length ?? 0;
    const findings = job.findings.filter((item) => item.panel === device.name).length;
    // An existing panel gets nothing new from Plot: its doors land on it, and its boards are field verified (River Edge gap 2).
    const what = build ? `${familyWordsOf(build)}, ${build.boards.map((b) => b.product.model).join(" + ") || "no boards"}` : kept ? "Nothing new: existing panel, field verify its boards" : "";
    // A Model naming no board Plot knows keeps the fallback, and says which board Plot draws (bughunt 6, item 9).
    const hint = build ? panelModelHint(build) : null;
    const rows = `
      ${row("Model", input({ edit: "device-model", value: deviceField(device, "model"), label: "Model", placeholder: `Blank: Plot picks. ${MODEL_HINT}`, data: who }))}
      ${hint ? row("", `<span class="pp-hint" data-panel-model-hint>${esc(hint)}</span>`, "data-override-note") : ""}
      ${kept ? "" : row("Controller", input({ edit: "device-panel", value: deviceField(device, "panel"), label: "Controller", placeholder: "Blank: its own. An ACP's tag: subpanels on its RS-485", data: `${who} data-acp-controller` }))}
      ${kept ? "" : row("Doors from", ppKit.selectBox(`data-panel-hand="doors" data-panel-id="${esc(device.id)}" title="Which doors Plot lands here: the ones whose cables run to this panel's closet, or the nearest ones from any closet" ${ppKit.canEdit() ? "" : "disabled"}`, [{ value: "closet", label: "Its closet", on: Boolean(device.closetDoors) }, { value: "any", label: "Every closet", on: !device.closetDoors }], "Doors from"))}
      ${build?.controller ? row("", `<span class="pp-hint">Subpanels only, on ${esc(build.controller.tag)}'s RS-485 from ${esc(build.controller.room || "its closet")}</span>`, "data-override-note") : ""}
      ${build?.subpanels?.length ? row("Subpanels", stat(build.subpanels.map((one) => (one.room ? `${one.tag} (${one.room})` : one.tag)).join(", "), "Enclosures in other closets whose MR52s run on this panel's controller over RS-485")) : ""}
      ${what ? row("Builds", stat(what, `What Plot puts in this panel: ${what}`)) : ""}
      ${row("Doors", stat(`${doors} door${doors === 1 ? " lands" : "s land"} here`))}
      ${type ? row("Layout", stat(`Panel Type ${type.letter}${sheet ? ` on ${sheet}` : ""}`, "The panel layout Page in Section H")) : ""}
      ${findings ? row("Checks", stat(`${findings} to fix. See Issue.`, "Panel-side circuit checks")) : ""}
      ${build ? doorPortList(document, build) : ""}
      ${build ? panelHandRows(document, build) : ""}`;
    return section("panel", "Panel", rows);
  }
  if (!doorRoleOf(document.stencil, device)) return "";
  const door = job.doors.find((item) => item.members.some((member) => member.id === device.id));
  const lands = door ? landingWords(job, door.id) : null;
  const landed = door ? job.builds.flatMap((build) => build.landings.filter((landing) => landing.door.id === door.id).map((landing) => ({ build, landing })))[0] : undefined;
  const named = deviceField(device, "panel") || door?.panelText || "";
  // Short: the panel, the port and the lock output; the board's position stays in the tooltip (bughunt 7: the port was dropped).
  // A door marked Existing or Remove lands on no panel; "No ACP on this job yet" read wrong on a job with two (bughunt 37).
  const idle = !lands && !isWork(device) ? `None: you marked it ${STATUS_WORDS[statusOf(device)]}` : null;
  const short = lands ? lands.split(", ").filter((_, i, all) => all.length < 3 || i !== 1).join(", ") : idle ?? (named ? `No ACP is named ${named}` : "No ACP on this job yet");
  const rows = `
    ${row("Panel", input({ edit: "device-panel", value: deviceField(device, "panel"), label: "Panel", placeholder: "Blank: Plot picks the ACP", data: who }))}
    ${row("Lands on", stat(short, lands ?? "The board and port Plot gave this door"))}
    ${landed ? doorPortRows(landed.build, landed.landing, panelHandOf(document, landed.build.panel.device.id).ports.get(landed.landing.door.id)) : ""}`;
  return section("panel", "Panel", rows);
}
