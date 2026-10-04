import type { PlotAction, PlotDocument } from "../document/model.ts";
import { addableGear, swapsFor, type Equipment } from "../document/wall-fields/catalog.ts";
import type { ClosetGear } from "../document/wall-fields/gear.ts";
import { fixedBox } from "../document/wall-fields/gear-edit.ts";
import { addActions, boxName, byActions, closetBoxes, findBox, GearError, hideActions, modelActions, offsetActions, resetActions, type BoxRow } from "../document/wall-fields/gear-actions.ts";
import { esc } from "./sheet-manage.ts";

/**
 * The closet card's Equipment table (BUILD-PLAN slice 10): every box on the
 * closet's wall and in its rack, with its model, who furnishes it, how far he
 * moved it on the plywood, Hide, and Plot's value back. A box he changed wears
 * the override dot. Every change goes to the one overrides store
 * (gear-actions.ts), so the page card lists it with Reset too.
 */

const eqName = (eq: Pick<Equipment, "maker" | "partNumber" | "description">): string => [eq.maker, eq.partNumber || eq.description].filter(Boolean).join(" ");

function modelCell(row: BoxRow): string {
  const g = row.item;
  const now = eqName(g) || g.label;
  if (fixedBox(g) || row.hidden) {
    const why = g.kind === "rack" ? "Pick the rack above." : row.hidden ? "Show it to change it." : `Change ${g.panelTag ?? "it"} on the plan.`;
    return `<span class="ce-fixed" title="${esc(why)}">${esc(now)}</span>`;
  }
  const options = swapsFor(g.kind).map((eq) => ({ value: eq.id, label: eqName(eq), on: eq.id === g.id }));
  if (!options.some((o) => o.on)) options.unshift({ value: "", label: now, on: true });
  const plotId = g.plot?.id ?? g.id;
  return `<select data-ce-model="${esc(g.key)}" aria-label="Model of ${esc(boxName(g))}">${options.map((o) => `<option value="${esc(o.value)}" ${o.on ? "selected" : ""}>${esc(o.label)}${o.value === plotId && !g.added ? " (Plot's)" : ""}</option>`).join("")}</select>`;
}

function moveCell(row: BoxRow): string {
  const g = row.item;
  if (row.where !== "wall" || row.hidden) return `<span class="ce-none" title="${row.where === "rack" ? "A box in the rack sits by rack unit." : ""}">-</span>`;
  const off = g.offset ?? { dxIn: 0, dyIn: 0 };
  const box = (axis: "x" | "y", value: number, words: string) => `<input type="number" step="1" class="ce-move" data-ce-move="${esc(g.key)}" data-axis="${axis}" value="${value}" aria-label="${esc(`${boxName(g)}: inches ${words}`)}" title="Inches ${words}">`;
  return `${box("x", off.dxIn, "right")}${box("y", off.dyIn, "down")}`;
}

function rowHtml(row: BoxRow): string {
  const g = row.item;
  const mine = (g.hand?.length ?? 0) > 0;
  const dot = mine ? `<span class="ov-dot" aria-label="Changed by you" title="Changed by you"></span>` : "";
  const by = `<input type="checkbox" data-ce-by="${esc(g.key)}" ${g.byOthers ? "checked" : ""} ${row.hidden ? "disabled" : ""} aria-label="${esc(boxName(g))} by others">`;
  const fixedHide = fixedBox(g) && !row.hidden;
  const hide = `<button type="button" class="pp-btn ce-btn" data-ce-hide="${esc(g.key)}" ${fixedHide ? `disabled title="${esc(g.kind === "rack" ? "Pick the rack above." : `Delete or move ${g.panelTag ?? "it"} on the plan.`)}"` : ""}>${row.hidden ? "Show" : g.added ? "Remove" : "Hide"}</button>`;
  const reset = mine && !g.added ? `<button type="button" class="pp-btn ce-btn" data-ce-reset="${esc(g.key)}" title="${esc(`Plot's pick: ${g.plot ? eqName(g.plot) || g.plot.description : ""}${g.plot?.byOthers ? ", by others" : ""}`)}">Use Plot's</button>` : "";
  return `<tr class="${row.hidden ? "is-hidden" : ""}" data-ce-row="${esc(g.key)}"><th scope="row">${dot}<span>${esc(boxName(g))}</span></th><td>${modelCell(row)}</td><td class="ce-c">${by}</td><td class="ce-c">${moveCell(row)}</td><td class="ce-act">${hide}${reset}</td></tr>`;
}

export function equipmentHtml(gear: ClosetGear): string {
  const rows = closetBoxes(gear);
  const add = addableGear().map((eq) => `<option value="${esc(eq.id)}" ${eq.units !== undefined && !gear.rack ? "disabled" : ""}>${esc(`${eq.label}, ${eqName(eq)}`)}</option>`).join("");
  const changed = rows.some((row) => (row.item.hand?.length ?? 0) > 0) || (gear.hidden?.length ?? 0) > 0;
  return `
    <p class="closet-card-sub ce-head">Equipment</p>
    <div class="ce-wrap"><table class="ce-table">
      <thead><tr><th scope="col">Box</th><th scope="col">Model</th><th scope="col" class="ce-c">By others</th><th scope="col" class="ce-c" title="Inches right and down on the plywood">Move (in)</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>${rows.map((row) => rowHtml(row)).join("")}</tbody>
    </table></div>
    <div class="ce-add"><span class="pp-select"><select data-ce-add aria-label="Box to add">${add}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span><button type="button" class="pp-btn" data-ce-add-go>Add a box</button></div>
    ${changed ? `<div class="ce-add"><button type="button" class="pp-btn" data-ce-reset-all>Use Plot's choices for every box</button></div>` : ""}`;
}

export type EquipmentRun = (actions: readonly PlotAction[], label: string, words: string) => void;

/** Wire the table: each control builds its actions from the latest gear, and a refusal shows its words. */
export function bindEquipment(card: HTMLElement, doc: () => PlotDocument | null, gearOf: () => ClosetGear | null, send: EquipmentRun, say: (words: string) => void): void {
  const act = (work: (gear: ClosetGear, document: PlotDocument) => PlotAction[], label: string, words: string): void => {
    const gear = gearOf();
    const document = doc();
    if (!gear || !document) return;
    try {
      const actions = work(gear, document);
      if (actions.length) send(actions, label, words);
    } catch (error) {
      if (error instanceof GearError) say(error.message);
      else throw error;
    }
  };
  const row = (gear: ClosetGear, key: string): BoxRow => findBox(gear, key);
  card.querySelectorAll<HTMLSelectElement>("[data-ce-model]").forEach((select) => select.addEventListener("change", () => {
    const key = select.dataset.ceModel!;
    if (!select.value) return;
    const name = select.getAttribute("aria-label")?.replace(/^Model of /, "") ?? "the box";
    act((gear) => modelActions(gear, row(gear, key), select.value) as PlotAction[], "Change a box", `Changed the model of ${name}`);
  }));
  card.querySelectorAll<HTMLInputElement>("[data-ce-by]").forEach((box) => box.addEventListener("change", () => {
    const key = box.dataset.ceBy!;
    act((gear) => byActions(gear, row(gear, key), box.checked) as PlotAction[], "Change a box", box.checked ? "Marked by others" : "Marked by EDC");
  }));
  card.querySelectorAll<HTMLInputElement>("[data-ce-move]").forEach((input) => input.addEventListener("change", () => {
    const key = input.dataset.ceMove!;
    const pair = [...card.querySelectorAll<HTMLInputElement>(`[data-ce-move="${CSS.escape(key)}"]`)];
    const value = (axis: string) => Number(pair.find((one) => one.dataset.axis === axis)?.value || 0);
    act((gear) => offsetActions(gear, row(gear, key), { dxIn: value("x"), dyIn: value("y") }) as PlotAction[], "Move a box", "Moved the box on the wall");
  }));
  card.querySelectorAll<HTMLButtonElement>("[data-ce-hide]").forEach((button) => button.addEventListener("click", () => {
    const key = button.dataset.ceHide!;
    act((gear, document) => { const r = row(gear, key); return hideActions(document, gear, r, !r.hidden) as PlotAction[]; }, "Hide a box", button.textContent === "Show" ? "The box is back" : "Took the box off the wall layout");
  }));
  card.querySelectorAll<HTMLButtonElement>("[data-ce-reset]").forEach((button) => button.addEventListener("click", () => {
    const key = button.dataset.ceReset!;
    act((gear, document) => resetActions(document, gear.closet.key, key) as PlotAction[], "Use Plot's value", "Plot's choice is back");
  }));
  card.querySelector<HTMLButtonElement>("[data-ce-reset-all]")?.addEventListener("click", () => {
    act((gear, document) => resetActions(document, gear.closet.key) as PlotAction[], "Use Plot's values", "Plot's choices are back");
  });
  card.querySelector<HTMLButtonElement>("[data-ce-add-go]")?.addEventListener("click", () => {
    const pick = card.querySelector<HTMLSelectElement>("[data-ce-add]")?.value ?? "";
    act((gear, document) => addActions(document, gear, pick) as PlotAction[], "Add a box", "Added the box");
  });
}
