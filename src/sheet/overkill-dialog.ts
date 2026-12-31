import { blocksEdits } from "../shell/save-guard.ts";
import { doubledDevices, doubledExtras } from "../document/device-doubles.ts";
import { OVERKILL_DEFAULTS, overkillOn, type OverkillIgnore } from "../document/edit-overkill.ts";
import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import type { PickItem } from "../document/model.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { parseTypedLength } from "./canvas-feedback.ts";
import { currentItems, editDesk, say, scaleOf, send, sendVerb, setPicks } from "./edit-command.ts";

/**
 * AutoCAD's OVERKILL and its Delete Duplicate Objects dialog box (Autodesk Help): Tolerance, Ignore
 * Object Property, Optimize Segments within Polylines, Combine Co-linear Objects that Partially
 * Overlap, and Combine Co-linear Objects when Aligned End to End. AutoCAD first asks for the objects;
 * Plot uses the pick, or the whole Sheet when nothing is picked. Devices only go when they are doubled
 * (device-doubles.ts: the same Block on the same spot, a plan pasted twice); a stack of different Blocks
 * stays. The extras go in one Delete, so one Undo brings them back.
 */

const IGNORE: readonly (readonly [OverkillIgnore, string])[] = [
  ["color", "Color"], ["layer", "Layer"], ["linetype", "Line type"], ["lineweight", "Line weight"], ["transparency", "Transparency"],
];

let open: HTMLElement | null = null;

function pickWords(shapes: number, devices: number): string {
  const one = (n: number, word: string): string => (n ? `${n} ${word}${n === 1 ? "" : "s"}` : "");
  return [one(shapes, "Annotation"), one(devices, "Block")].filter(Boolean).join(" and ") || "nothing";
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function close(): void {
  open?.remove();
  open = null;
}

export function openOverkill(): void {
  const d = editDesk();
  if (!d || blocksEdits()) return;
  close();
  const picked = currentItems().filter((i) => i.kind === "shape");
  const editable = (layerId: string): boolean => !isLayerHidden(d.sheet.layerStates, layerId) && !isLayerLocked(d.sheet.layerStates, layerId);
  const whole = d.sheet.shapes.filter((s) => editable(s.layerId)).map((s): PickItem => ({ kind: "shape", id: s.id }));
  const items = picked.length > 0 ? picked : whole;
  const anyPick = currentItems().length > 0;
  const pickedDevices = new Set(currentItems().filter((i) => i.kind === "device").map((i) => i.id));
  const editableDevices = d.document.devices.filter((x) => editable(x.layerId) && (!anyPick || pickedDevices.has(x.id)));
  const doubles = doubledDevices(editableDevices, d.sheet.id);
  const extras = doubledExtras(doubles);
  const shown = doubles.slice(0, 5).map((g) => `<li>${g.extras.map((x) => esc(x.name)).join(", ")} on ${esc(g.keep.name)}</li>`).join("");
  const more = doubles.length > 5 ? `<li>and ${doubles.length - 5} more</li>` : "";
  const dialog = document.createElement("div");
  dialog.className = "dialog-backdrop";
  dialog.dataset.overkill = "";
  const check = (name: string, label: string, on: boolean): string => `<label><input type="checkbox" data-ok="${name}" ${on ? "checked" : ""} /> ${label}</label>`;
  dialog.innerHTML = `
    <div class="dialog qselect" role="dialog" aria-modal="true" aria-labelledby="overkill-title">
      <h2 id="overkill-title">Delete Duplicate Objects</h2>
      <p class="overkill-scope">${anyPick ? `The ${pickWords(picked.length, pickedDevices.size)} you picked` : "Every Annotation and Block on this Page"}</p>
      <label>Tolerance<input data-ok="tolerance" data-kind="length" inputmode="decimal" placeholder="Exact, or a length like 1/8&quot;" aria-label="Tolerance" /></label>
      <fieldset class="qselect-how overkill-checks"><legend>Ignore these properties</legend>
        ${IGNORE.map(([key, label]) => check(`ignore-${key}`, label, false)).join("")}
      </fieldset>
      <fieldset class="qselect-how overkill-options"><legend>Options</legend>
        ${check("optimize", "Optimize segments within Polylines", OVERKILL_DEFAULTS.optimize)}
        ${check("partial", "Combine lines at one angle that partly overlap", OVERKILL_DEFAULTS.partial)}
        ${check("end", "Combine lines at one angle that meet end to end", OVERKILL_DEFAULTS.endToEnd)}
      </fieldset>
      <fieldset class="qselect-how overkill-options"><legend>Blocks</legend>
        <label><input type="checkbox" data-ok="doubles" ${extras.length ? "checked" : "disabled"} /> Doubled Blocks (${extras.length})</label>
        ${extras.length ? `<ul class="overkill-doubles">${shown}${more}</ul>` : ""}
      </fieldset>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-ok-cancel>Cancel</button>
        <button type="button" data-ok-go>OK</button>
      </div>
    </div>`;
  document.body.append(dialog);
  open = dialog;
  const box = (name: string): boolean => dialog.querySelector<HTMLInputElement>(`[data-ok="${name}"]`)?.checked === true;
  const apply = (): void => {
    const raw = dialog.querySelector<HTMLInputElement>('[data-ok="tolerance"]')?.value.trim() ?? "";
    let tolerance = OVERKILL_DEFAULTS.tolerance;
    if (raw !== "" && !/^0*\.?0*$/.test(raw)) {
      const typed = parseTypedLength(raw, scaleOf(d.sheet));
      if (typed === null) {
        say("Type a tolerance length, like 1/8\" or 0.01", "error");
        return;
      }
      tolerance = typed;
    }
    const options = {
      tolerance,
      ignore: IGNORE.map(([key]) => key).filter((key) => box(`ignore-${key}`)),
      optimize: box("optimize"),
      partial: box("partial"),
      endToEnd: box("end"),
    };
    const dropDoubles = box("doubles") && extras.length > 0;
    close();
    const counts = items.length > 0 ? overkillOn(d.sheet, items.map((i) => i.id), options) : { deleted: 0, combined: 0 };
    if (counts.deleted > 0 || counts.combined > 0) {
      const words = [
        counts.deleted ? `${counts.deleted} deleted` : "",
        counts.combined ? `${counts.combined} combined` : "",
      ].filter(Boolean).join(", ");
      const ok = sendVerb({ verb: "overkill", items, options }, `Duplicates: ${words}`, false);
      // Run on the whole Sheet, nothing was picked before and nothing is after.
      if (ok && picked.length === 0) setPicks([]);
    } else if (!dropDoubles) {
      say(items.length === 0 ? "No Annotations or doubled Blocks on this Page" : "No duplicates or overlaps found");
    }
    if (dropDoubles) {
      // A pick then Delete: the pick is no undo step, so the extras come back with one Undo.
      send({ type: "selectItems", sheetId: d.sheet.id, items: extras.map((id) => ({ kind: "device" as const, id })) }, "", false);
      send({ type: "deleteSelection" }, `Deleted ${extras.length} doubled Block${extras.length === 1 ? "" : "s"}`, false);
    }
  };
  dialog.querySelector("[data-ok-cancel]")?.addEventListener("click", close);
  dialog.querySelector("[data-ok-go]")?.addEventListener("click", apply);
  dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); event.stopPropagation(); apply(); }
  });
  dialog.querySelector<HTMLButtonElement>("[data-ok-go]")?.focus();
}

let installed = false;

export function installOverkill(): void {
  if (installed) return;
  installed = true;
  registerCommand({ id: "overkill", label: "Delete duplicates", icon: "removeCopies", alias: "OVERKILL", words: "overkill duplicate duplicates overlap overlapping clean up stacked lines", run: openOverkill });
}
