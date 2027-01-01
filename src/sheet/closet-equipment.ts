import type { PlotAction, PlotDocument } from "../document/model.ts";
import { addableGear, swapsFor, type Equipment } from "../document/wall-fields/catalog.ts";
import type { ClosetGear } from "../document/wall-fields/gear.ts";
import { fixedBox } from "../document/wall-fields/gear-edit.ts";
import { addBoxActions } from "../document/wall-fields/gear-add.ts";
import { boxName, byActions, closetBoxes, findBox, GearError, hideActions, inRackUnits, modelActions, offsetActions, resetActions, type BoxRow } from "../document/wall-fields/gear-actions.ts";
import { TYPED_LIMITS, type TypedModel } from "../document/wall-fields/gear-overrides.ts";
import { esc } from "./sheet-manage.ts";

/**
 * The closet card's Equipment table (BUILD-PLAN slice 10): every box on the
 * closet's wall and in its rack, with its model, who furnishes it, how far he
 * moved it on the plywood, Hide, and Plot's value back. A box he changed wears
 * the override dot. Every change goes to the one overrides store
 * (gear-actions.ts), so the page card lists it with Reset too. The model
 * picker also takes a part number Plot does not know ("Type a part number"):
 * maker, part, a few words, its size, and a switch's PoE or a recorder's
 * storage for job check, drawn as a plain labeled box.
 */

const TYPED = "__typed";

const eqName = (eq: Pick<Equipment, "maker" | "partNumber" | "description">): string => [eq.maker, eq.partNumber || eq.description].filter(Boolean).join(" ");

function modelCell(row: BoxRow): string {
  const g = row.item;
  const now = eqName(g) || g.label;
  if (fixedBox(g) || row.hidden) {
    const why = g.kind === "rack" ? "Pick the rack above." : row.hidden ? "Show it to change it." : `Change ${g.panelTag ?? "it"} on the plan.`;
    return `<span class="ce-fixed" title="${esc(`${now}. ${why}`)}">${esc(now)}</span>`;
  }
  const options = swapsFor(g).map((eq) => ({ value: eq.id, label: eqName(eq), on: eq.id === g.id }));
  if (!options.some((o) => o.on)) options.unshift({ value: "", label: now, on: true });
  const plotId = g.plot?.id ?? g.id;
  const typed = `<option value="${TYPED}">${g.typed ? "Change the part you typed" : "Type a part number"}</option>`;
  return `<select data-ce-model="${esc(g.key)}" aria-label="Model of ${esc(boxName(g))}">${options.map((o) => `<option value="${esc(o.value)}" ${o.on ? "selected" : ""}>${esc(o.label)}${o.value === plotId && !g.added ? " (Plot's)" : ""}</option>`).join("")}${typed}</select>`;
}

/** The small form under a box's row for a part number Plot does not know; filled with what he typed before, else Plot's size. */
function typedFormHtml(row: BoxRow): string {
  const g = row.item;
  const t = g.typed;
  const size = g.plot?.size ?? g.size;
  const field = (name: string, label: string, value: string, more = "") => `<label class="ce-tf"><span>${esc(label)}</span><input type="text" data-kind="name" data-ce-tf="${name}" value="${esc(value)}" ${more}></label>`;
  const number = (name: string, label: string, value: number, min: number, max: number, step: string) => `<label class="ce-tf ce-tf-n"><span>${esc(label)}</span><input type="text" inputmode="decimal" data-kind="${step === "1" ? "whole" : "number"}" data-ce-tf="${name}" value="${value}" data-min="${min}" data-max="${max}" data-step="${step}"></label>`;
  // Blank: nobody said, so the check falls back on the words or stays quiet.
  const optional = (name: string, label: string, value: number | undefined, max: number, step: string) => `<label class="ce-tf ce-tf-n"><span>${esc(label)}</span><input type="text" inputmode="decimal" data-kind="number" data-ce-tf="${name}" value="${value ?? ""}" data-min="0" data-max="${max}" data-step="${step}" placeholder="Not known"></label>`;
  const units = inRackUnits(g);
  const sizeFields = units
    ? number("units", "Rack units", t?.units ?? g.plot?.units ?? g.units ?? 1, 1, TYPED_LIMITS.maxUnits, "1")
    : `${number("widthIn", "Width (in)", t?.widthIn ?? size.w, TYPED_LIMITS.minIn, TYPED_LIMITS.maxIn, "0.5")}${number("heightIn", "Height (in)", t?.heightIn ?? size.h, TYPED_LIMITS.minIn, TYPED_LIMITS.maxIn, "0.5")}`;
  // Under the table, not in it: the table scrolls sideways on a narrow window, the form never does.
  return `<div class="ce-typed" data-ce-typed="${esc(g.key)}" role="group" aria-label="${esc(`Part for ${boxName(g)}`)}">
    <p class="ce-tf-head">${esc(`Type the part for ${boxName(g)}. It draws as a plain box.`)}</p>
    <div class="ce-tf-grid">
      ${field("maker", "Maker", t?.maker ?? "", `maxlength="${TYPED_LIMITS.maker}" placeholder="Eaton"`)}
      ${field("partNumber", "Part number", t?.partNumber ?? "", `maxlength="${TYPED_LIMITS.part}" placeholder="5PX1500RT2U" required`)}
      ${field("description", "What it is", t?.description ?? "", `maxlength="${TYPED_LIMITS.description}" placeholder="${esc(g.label)}"`)}
      ${sizeFields}
      <label class="ce-tf ce-tf-n"><span>Amps at 120 VAC</span><input type="text" inputmode="decimal" data-kind="number" data-ce-tf="amps" value="${t?.amps ?? ""}" data-min="0" data-max="${TYPED_LIMITS.maxAmps}" data-step="0.1" placeholder="${g.amps ?? ""}"></label>
      ${g.kind === "networkSwitch" ? optional("poeW", "PoE it can give in all (W)", t?.poeW, TYPED_LIMITS.maxPoeW, "1") : ""}${g.kind === "nvr" ? optional("storageTb", "Usable storage (TB)", t?.storageTb, TYPED_LIMITS.maxTb, "0.1") : ""}
    </div>
    <p class="ce-tf-say" role="alert" data-ce-tf-say></p>
    <div class="ce-tf-actions"><button type="button" class="pp-btn" data-ce-tf-cancel>Cancel</button><button type="button" class="p-btn is-primary" data-ce-tf-save>Use this part</button></div>
  </div>`;
}

function moveCell(row: BoxRow): string {
  const g = row.item;
  if (row.where !== "wall" || row.hidden) return `<span class="ce-none" title="${row.where === "rack" ? "A box in the rack sits by rack unit." : ""}">-</span>`;
  const off = g.offset ?? { dxIn: 0, dyIn: 0 };
  const box = (axis: "x" | "y", value: number, words: string) => `<input type="text" inputmode="decimal" data-kind="signed" data-step="1" class="ce-move" data-ce-move="${esc(g.key)}" data-axis="${axis}" value="${value}" aria-label="${esc(`${boxName(g)}: inches ${words}`)}" title="Inches ${words}">`;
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
  return `<tr class="${row.hidden ? "is-hidden" : ""}" data-ce-row="${esc(g.key)}"><th scope="row">${dot}<span>${esc(boxName(g))}</span></th><td>${modelCell(row)}</td><td><span class="ce-mid">${by}</span></td><td><span class="ce-mid">${moveCell(row)}</span></td><td class="ce-act">${hide}${reset}</td></tr>`;
}

/** Each closet's row order as last shown, by box key. */
const shownOrder = new Map<string, readonly string[]>();

/**
 * The rows in the order he last saw them. Hide used to send its row to the
 * table's foot, so the next row slid under the pointer and a second click hid
 * that one too; Excel and Visio's Shape Data keep a hidden row where it was.
 * A box he adds lands at Plot's place for it (riser walk, 2026-10-21).
 */
function steadyRows(closetKey: string, rows: readonly BoxRow[]): BoxRow[] {
  const was = shownOrder.get(closetKey) ?? [];
  const out = rows.filter((row) => was.includes(row.item.key)).sort((a, b) => was.indexOf(a.item.key) - was.indexOf(b.item.key));
  rows.forEach((row, at) => {
    if (!was.includes(row.item.key)) out.splice(Math.min(at, out.length), 0, row);
  });
  shownOrder.set(closetKey, out.map((row) => row.item.key));
  return out;
}

export function equipmentHtml(gear: ClosetGear): string {
  const rows = steadyRows(gear.closet.key, closetBoxes(gear));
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
  const openTyped = (key: string, select: HTMLSelectElement): void => {
    const gear = gearOf();
    const wrap = card.querySelector(".ce-wrap");
    if (!gear || !wrap) return;
    const was = [...select.options].findIndex((one) => one.defaultSelected);
    card.querySelectorAll(".ce-typed").forEach((one) => one.remove());
    wrap.insertAdjacentHTML("afterend", typedFormHtml(row(gear, key)));
    const form = wrap.nextElementSibling as HTMLElement;
    form.scrollIntoView({ block: "nearest" });
    const back = (): void => {
      form.remove();
      select.selectedIndex = Math.max(0, was);
    };
    const value = (name: string): string => form.querySelector<HTMLInputElement>(`[data-ce-tf="${name}"]`)?.value ?? "";
    const n = (name: string): number | undefined => (form.querySelector(`[data-ce-tf="${name}"]`) ? Number(value(name).trim() === "" ? NaN : value(name)) : undefined);
    const save = (): void => {
      const typed: TypedModel = { partNumber: value("partNumber"), maker: value("maker"), description: value("description"), ...(n("units") !== undefined ? { units: n("units") } : {}), ...(n("widthIn") !== undefined ? { widthIn: n("widthIn"), heightIn: n("heightIn") } : {}), ...(value("amps").trim() !== "" ? { amps: Number(value("amps")) } : {}), ...(value("poeW").trim() !== "" ? { poeW: Number(value("poeW")) } : {}), ...(value("storageTb").trim() !== "" ? { storageTb: Number(value("storageTb")) } : {}) };
      const name = select.getAttribute("aria-label")?.replace(/^Model of /, "") ?? "the box";
      const gear = gearOf();
      if (!gear) return;
      // A refusal shows in the form, beside what he typed.
      const tell = form.querySelector<HTMLElement>("[data-ce-tf-say]");
      try {
        const actions = modelActions(gear, row(gear, key), typed) as PlotAction[];
        if (actions.length) send(actions, "Change a box", `${name} is now ${[typed.maker?.trim(), typed.partNumber.trim()].filter(Boolean).join(" ")}`);
        else back();
      } catch (error) {
        if (!(error instanceof GearError)) throw error;
        if (tell) tell.textContent = error.message;
      }
    };
    form.querySelector("[data-ce-tf-save]")?.addEventListener("click", save);
    form.querySelector("[data-ce-tf-cancel]")?.addEventListener("click", back);
    form.addEventListener("keydown", (event) => {
      if (event.key === "Enter") { event.preventDefault(); save(); }
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); back(); select.focus(); }
    });
    form.querySelector<HTMLInputElement>('[data-ce-tf="partNumber"]')?.focus();
  };
  card.querySelectorAll<HTMLSelectElement>("[data-ce-model]").forEach((select) => select.addEventListener("change", () => {
    const key = select.dataset.ceModel!;
    if (select.value === TYPED) {
      openTyped(key, select);
      return;
    }
    if (!select.value) return;
    const name = select.getAttribute("aria-label")?.replace(/^Model of /, "") ?? "the box";
    act((gear) => modelActions(gear, row(gear, key), select.value) as PlotAction[], "Change a box", `Changed the model of ${name}`);
  }));
  card.querySelectorAll<HTMLInputElement>("[data-ce-by]").forEach((box) => box.addEventListener("change", () => {
    const key = box.dataset.ceBy!;
    act((gear) => byActions(gear, row(gear, key), box.checked) as PlotAction[], "Change a box", box.checked ? "Marked by others" : "Marked as yours");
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
    act((gear, document) => addBoxActions(document, gear, pick), "Add a box", "Added the box");
  });
}
