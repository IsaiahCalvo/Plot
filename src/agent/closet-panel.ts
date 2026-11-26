import { deviceField, NO_HOME_CLOSET, type Device } from "../document/device.ts";
import { homeClosetOf } from "../document/links/index.ts";
import { applyAction, type PlotAction, type PlotDocument } from "../document/model.ts";
import { MERCURY_CONTROLLER, MERCURY_ENCLOSURE_BOARDS } from "../document/panel-layout/catalog.ts";
import { panelJob } from "../document/panel-layout/index.ts";
import type { PanelBuild } from "../document/panel-layout/build.ts";
import type { Step } from "./session.ts";

/** What `device set --closet` did to the doors' panels: doors it moved, and doors it could not. */
export interface ClosetPanelWords {
  readonly moved: string[];
  readonly hints: string[];
}

/** A Mercury enclosure past its eight reader boards (catalog.ts MERCURY_ENCLOSURE_BOARDS). */
function overFull(build: PanelBuild): boolean {
  if (build.family !== "mercury" && build.family !== "ipro") return false;
  const readers = build.boards.filter((b) => !b.product.module && !(b.product.doors === 0 && MERCURY_CONTROLLER.test(b.product.model)));
  return readers.length > MERCURY_ENCLOSURE_BOARDS;
}

const setPanel = (deviceId: string, value: string): PlotAction => ({ type: "editScheduleField", deviceId, field: "panel", value });

/**
 * `device set --closet` on a door: its cables run to the new closet, so the door lands on a panel there. A door whose
 * Panel field still named the old closet's panel stayed on it with no word, so its reader cable ran west while its port
 * was east (blind test 6 job 02 bug 1: CR-P2-17 sent to C1W.TR stayed on ACP-P1-02 in C1E.TR; Plot itself had written
 * that Panel field when ACP-P1-02 became a subpanel). Plot moves it to the panel in the new closet that has a free port,
 * and pins it there. With no such panel, it stays, and the reply says why and how to move it.
 */
export function closetPanelStep(ids: () => readonly string[], words: ClosetPanelWords): Step {
  return (next) => {
    const want = new Set(ids());
    words.moved.length = 0;
    words.hints.length = 0;
    const closetOf = (doc: PlotDocument, device: Device) => homeClosetOf(doc as never, device)?.closet;
    const actions: PlotAction[] = [];
    let doc = next;
    const landings = panelJob(next).builds.flatMap((build) => build.landings.map((landing) => ({ build, door: landing.door })));
    for (const { build, door } of landings) {
      const mine = door.members.find((member) => want.has(member.id) && member.homeClosetId !== NO_HOME_CLOSET);
      if (!mine) continue;
      const sent = closetOf(doc, mine);
      const was = closetOf(doc, build.panel.device);
      if (!sent || !was || sent.id === was.id) continue;
      const stays = `${door.name} still lands on ${build.panel.tag} in ${was.name}`;
      const byHand = `land it by hand: plot panel assign <job> ${door.lead.name} --panel <ACP>`;
      if (door.landedOnId) {
        words.hints.push(`${stays}: its cable lands on that panel. Land the cable in ${sent.name}, or ${byHand}.`);
        continue;
      }
      const typed = door.members.filter((member) => deviceField(member, "panel").trim());
      const clear = typed.map((member) => setPanel(member.id, ""));
      const trial = clear.reduce((current, action) => applyAction({ document: current, action }), doc);
      const there = panelJob(trial).builds.find((one) => one.landings.some((landing) => landing.door.id === door.id && landing.board));
      const fits = there && closetOf(trial, there.panel.device)?.id === sent.id && !overFull(there);
      if (!fits) {
        const any = panelJob(doc).builds.some((one) => closetOf(doc, one.panel.device)?.id === sent.id);
        words.hints.push(any
          ? `${stays}: no ACP in ${sent.name} has a free reader port. Add an ACP in ${sent.name} and leave its Model blank, or ${byHand}.`
          : `${stays}: ${sent.name} has no ACP. Add one there, or ${byHand}.`);
        continue;
      }
      const pin = [...clear.filter((action) => action.type === "editScheduleField" && action.deviceId !== door.lead.id), setPanel(door.lead.id, there.panel.tag)];
      doc = pin.reduce((current, action) => applyAction({ document: current, action }), doc);
      actions.push(...pin);
      words.moved.push(`${door.name} now lands on ${there.panel.tag} in ${sent.name} (was ${build.panel.tag})`);
    }
    return actions;
  };
}
