import { OVERKILL_DEFAULTS, overkillOn, type OverkillIgnore } from "../document/edit-overkill.ts";
import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import type { PickItem } from "../document/model.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { parseTypedLength } from "./canvas-feedback.ts";
import { currentItems, editDesk, say, scaleOf, sendVerb, setPicks } from "./edit-command.ts";

/**
 * AutoCAD's OVERKILL and its Delete Duplicate Objects dialog box (Autodesk Help): Tolerance, Ignore
 * Object Property, Optimize Segments within Polylines, Combine Co-linear Objects that Partially
 * Overlap, and Combine Co-linear Objects when Aligned End to End. AutoCAD first asks for the objects;
 * Plot uses the pick, or the whole Sheet when nothing is picked. Devices are left alone: each one is a
 * numbered row in the Schedules, so a stacked pair is for him to sort out.
 */

const IGNORE: readonly (readonly [OverkillIgnore, string])[] = [
  ["color", "Color"], ["layer", "Layer"], ["linetype", "Line type"], ["lineweight", "Line weight"], ["transparency", "Transparency"],
];

let open: HTMLElement | null = null;

function close(): void {
  open?.remove();
  open = null;
}

export function openOverkill(): void {
  const d = editDesk();
  if (!d) return;
  close();
  const picked = currentItems().filter((i) => i.kind === "shape");
  const editable = (layerId: string): boolean => !isLayerHidden(d.sheet.layerStates, layerId) && !isLayerLocked(d.sheet.layerStates, layerId);
  const whole = d.sheet.shapes.filter((s) => editable(s.layerId)).map((s): PickItem => ({ kind: "shape", id: s.id }));
  const items = picked.length > 0 ? picked : whole;
  const dialog = document.createElement("div");
  dialog.className = "dialog-backdrop";
  dialog.dataset.overkill = "";
  const check = (name: string, label: string, on: boolean): string => `<label><input type="checkbox" data-ok="${name}" ${on ? "checked" : ""} /> ${label}</label>`;
  dialog.innerHTML = `
    <div class="dialog qselect" role="dialog" aria-modal="true" aria-labelledby="overkill-title">
      <h2 id="overkill-title">Delete Duplicate Objects</h2>
      <p class="overkill-scope">${picked.length > 0 ? `The ${picked.length} picked Annotation${picked.length === 1 ? "" : "s"}` : "Every Annotation on this Page"}</p>
      <label>Tolerance<input data-ok="tolerance" data-kind="length" inputmode="decimal" placeholder="Exact, or a length like 1/8&quot;" aria-label="Tolerance" /></label>
      <fieldset class="qselect-how overkill-checks"><legend>Ignore these properties</legend>
        ${IGNORE.map(([key, label]) => check(`ignore-${key}`, label, false)).join("")}
      </fieldset>
      <fieldset class="qselect-how overkill-options"><legend>Options</legend>
        ${check("optimize", "Optimize segments within Polylines", OVERKILL_DEFAULTS.optimize)}
        ${check("partial", "Combine lines at one angle that partly overlap", OVERKILL_DEFAULTS.partial)}
        ${check("end", "Combine lines at one angle that meet end to end", OVERKILL_DEFAULTS.endToEnd)}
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
    close();
    if (items.length === 0) {
      say("No Annotations to check on this Page");
      return;
    }
    const counts = overkillOn(d.sheet, items.map((i) => i.id), options);
    if (counts.deleted === 0 && counts.combined === 0) {
      say("No duplicates or overlaps found");
      return;
    }
    const words = [
      counts.deleted ? `${counts.deleted} deleted` : "",
      counts.combined ? `${counts.combined} combined` : "",
    ].filter(Boolean).join(", ");
    const ok = sendVerb({ verb: "overkill", items, options }, `Duplicates: ${words}`, false);
    // Run on the whole Sheet, nothing was picked before and nothing is after.
    if (ok && picked.length === 0) setPicks([]);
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
  registerCommand({ id: "overkill", label: "Delete duplicates", icon: "eraser", alias: "OVERKILL", words: "overkill duplicate duplicates overlap overlapping clean up stacked lines", run: openOverkill });
}
