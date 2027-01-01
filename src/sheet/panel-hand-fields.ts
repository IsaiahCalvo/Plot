import type { PlotAction, PlotDocument } from "../document/model.ts";
import type { PanelBuild, Landing } from "../document/panel-layout/index.ts";
import { tagSuffix } from "../document/panel-layout/build.ts";
import { doorWords, portOnBoard } from "../document/panel-layout/hand-build.ts";
import { boardChoices, panelPortKey, SUPPLY_CHOICES, supplyStem, type PortPin } from "../document/panel-layout/hand.ts";
import { overrideRows } from "../document/overrides-list.ts";
import { ppKit } from "../shell/selection-panel.ts";

/**
 * His panel changes on the desk (slice 11): a door's board and port in the
 * door's panel; each supply's model, each board shown or hidden, and Add
 * board in the ACP's panel. Every pick is one step into the overrides store;
 * a field he changed wears the dot, with "Use Plot's value" beside it.
 */

const dot = `<span class="ov-dot" aria-label="You changed this"></span>`;
const off = (): string => (ppKit.canEdit() ? "" : "disabled");

function resetButton(key: string, words = "Use Plot's value"): string {
  return `<button type="button" class="pp-btn pc-reset" data-pc-reset="${ppKit.esc(key)}" ${off()}>${ppKit.esc(words)}</button>`;
}

/** The door's Port row: every port on its panel, Plot's pick first. `label` names the row ("Port" on the door's card, its tag on the panel's). */
export function doorPortRows(build: PanelBuild, landing: Landing, pick?: PortPin, label = "Port"): string {
  const { esc, row, selectBox, stat } = ppKit;
  if (landing.pimBus !== undefined || landing.aux) return row(label, stat("On the gateway chain", "Plot places every wireless lock gateway on the RS-485 chain"));
  const holder = new Map(build.landings.filter((one) => one.board).map((one) => [`${one.board!.position}|${one.port}`, one] as const));
  const reserved = new Set(build.landings.filter((one) => one.pimBus !== undefined && !one.aux && one.board).map((one) => one.board!));
  const here = landing.board ? portOnBoard(landing.board, landing.port) : "no port left";
  const options = [{ value: "", label: landing.pinned ? "Plot's pick" : `${here} (Plot's pick)`, on: !landing.pinned }];
  for (const board of build.boards) {
    for (let port = reserved.has(board) ? 2 : 1; port <= board.product.doors; port += 1) {
      const other = holder.get(`${board.position}|${port}`);
      const has = other && other !== landing ? ` (has ${doorWords(other.door)})` : "";
      options.push({ value: `${board.position}|${port}`, label: `${portOnBoard(board, port)}${has}`, on: !!landing.pinned && landing.board === board && landing.port === port });
    }
  }
  // His pick that another of his picks holds stays in the job, unused: say so, and offer it back to Plot.
  const unused = !landing.pinned && pick ? build.boards.find((one) => one.position === pick.board) : undefined;
  const note = !landing.pinned && pick ? `<span class="pp-hint">Your pick, ${esc(unused ? portOnBoard(unused, pick.port) : `board ${pick.board}`)}, is taken, so Plot gave this door ${esc(here)}. See the panel check.</span>` : "";
  const attrs = `data-panel-hand="port" data-door-id="${esc(landing.door.id)}" ${off()}`;
  const mine = landing.pinned || !!pick;
  const reset = mine ? resetButton(panelPortKey(build.panel.device.id, landing.door.id), "Use Plot's port") : "";
  return row(label, `<div class="pp-hand"><span class="pp-hand-pick">${mine ? dot : ""}${selectBox(attrs, options, "Board and port")}</span>${note}${reset}</div>`, mine ? "data-override" : "");
}

/** The ACP's own rows: supplies, boards, Add board, and his changes to this panel. */
export function panelHandRows(document: PlotDocument, build: PanelBuild): string {
  const { esc, row, selectBox } = ppKit;
  const id = esc(build.panel.device.id);
  const sfx = tagSuffix(build.panel.tag);
  const supplies = build.supplies.map((supply) => {
    const stem = supplyStem(supply.tag, sfx);
    const plot = supply.plot ?? supply.product;
    const options = [{ value: "", label: `Plot's pick: ${plot.model}`, on: !supply.plot }, ...SUPPLY_CHOICES.filter((one, i, all) => all.findIndex((other) => other.model === one.model) === i && one.model !== plot.model && (one.maker !== "AMAG" || build.family === "amag")).map((one) => ({ value: one.model, label: `${one.maker} ${one.model}`, on: supply.product.model === one.model }))];
    return row(supply.tag, `<span class="pp-hand-pick">${supply.plot ? dot : ""}${selectBox(`data-panel-hand="supply" data-panel-id="${id}" data-supply="${esc(stem)}" ${off()}`, options, `${supply.tag} model`)}</span>`);
  });
  const boards = [...build.boards, ...(build.hiddenBoards ?? [])].sort((a, b) => a.position.localeCompare(b.position)).map((board) => {
    const hidden = !build.boards.includes(board);
    const options = [{ value: "shown", label: `${board.product.model}${board.added ? " (added)" : ""}`, on: !hidden }, { value: "hidden", label: board.added ? "Take out" : "Hidden", on: hidden }];
    return row(`Board ${board.position}`, `<span class="pp-hand-pick">${hidden || board.added ? dot : ""}${selectBox(`data-panel-hand="board" data-panel-id="${id}" data-position="${esc(board.position)}" ${off()}`, options, `Board ${board.position}`)}</span>`);
  });
  const models = boardChoices(build.family);
  const add = models.length ? row("Add board", selectBox(`data-panel-hand="add" data-panel-id="${id}" ${off()}`, [{ value: "", label: "Pick a board", on: true }, ...models.map((one) => ({ value: one.model, label: `${one.maker} ${one.model}`, on: false }))], "Add a board")) : "";
  const mine = overrideRows(document).filter((one) => one.key.startsWith("panel/") && one.key.includes(`/${build.panel.device.id}/`));
  const changes = mine.length ? `<p class="pp-note">A dot marks what you changed. Plot keeps it when it draws the panel again.</p><ul class="pc-changes fp-changes">${mine.map((one) => `<li class="pc-change"><span class="ov-dot" aria-hidden="true"></span><span class="pc-change-words">${esc(one.words)}</span>${resetButton(one.key)}</li>`).join("")}</ul>` : "";
  return [...supplies, ...boards, add, changes].join("");
}

type Edit = { action: PlotAction; done: string };

/** A pick in one of the selects above, as one step. */
export function panelHandSelectAction(field: HTMLSelectElement): Edit | null {
  const kind = field.dataset.panelHand;
  const panelId = field.dataset.panelId ?? "";
  const value = field.value;
  if (kind === "port") {
    const doorId = field.dataset.doorId ?? "";
    if (!value) return { action: { type: "setPanelPort", doorId, board: null, port: null }, done: "The door is back on Plot's port" };
    const [board, port] = value.split("|");
    return { action: { type: "setPanelPort", doorId, board: board ?? "", port: Number(port) }, done: `Door moved to ${field.selectedOptions[0]?.textContent?.replace(/ \(has .*\)$/, "") ?? "that port"}` };
  }
  if (kind === "doors") return { action: { type: "setPanelDoors", deviceId: panelId, from: value === "any" ? "any" : "closet" }, done: value === "any" ? "Takes doors from every closet" : "Takes its own closet's doors" };
  if (kind === "supply") return { action: { type: "setPanelSupply", panelId, supply: field.dataset.supply ?? "", model: value || null }, done: value ? `Supply set to ${value}` : "The supply is back on Plot's pick" };
  if (kind === "board") return { action: { type: "setPanelBoard", panelId, position: field.dataset.position ?? "", hidden: value === "hidden" }, done: value === "hidden" ? "Board hidden" : "Board shown" };
  if (kind === "add" && value) return { action: { type: "addPanelBoard", panelId, model: value }, done: `${value} added` };
  return null;
}
