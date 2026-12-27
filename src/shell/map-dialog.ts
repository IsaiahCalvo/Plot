import { DEFAULT_MAP_SOURCE, MAP_SOURCES, WEB_MAP_SOURCES, type MapSourceId } from "../document/map-sources.ts";
import { DEFAULT_MAP_WIDTH_FT, requireMapWidthFt } from "../document/map-place.ts";
import { mapKeySaved, saveMapKey } from "./map-fetch.ts";
import { mapsOnWeb } from "./map-web.ts";
import { runMapRequest } from "./map-run.ts";
import { showStatus } from "./contracts.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";


/**
 * Map background: one dialog to put a map picture under the Sheet and the
 * building's outline from OpenStreetMap on it. It lives on document.body, so
 * a repaint of the desk while the tiles load cannot close it. Words follow
 * docs/ui/writing-rules.md.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

let lastPlace = "";
let lastBackground: MapSourceId | "none" = DEFAULT_MAP_SOURCE;
let lastWidth = String(DEFAULT_MAP_WIDTH_FT);
let lastOutline = true;

/** Only the local app can keep a key, and only Esri's services would ask for one. */
const KEY_HTML = `<details class="map-key p-disclosure">
            <summary>ArcGIS key</summary>
            <p class="pp-note" data-map-key-state>None of these backgrounds needs a key.</p>
            <label class="p-row"><span class="p-label">Key</span><input class="p-input" data-map-key type="password" autocomplete="off" placeholder="Paste your ArcGIS key" /></label>
            <div class="map-key-save"><button type="button" class="p-btn" data-map-key-save>Save key</button></div>
          </details>`;

function dialogHtml(hasUnderlay: boolean): string {
  const sources = mapsOnWeb.on ? WEB_MAP_SOURCES : MAP_SOURCES;
  if (lastBackground !== "none" && !sources.some((source) => source.id === lastBackground)) lastBackground = sources[0]!.id;
  const options = [...sources.map((source) => [source.id, source.label] as const), ["none", "None: keep what is on the Page"] as const]
    .map(([value, label]) => `<option value="${value}" ${value === lastBackground ? "selected" : ""}>${esc(label)}</option>`)
    .join("");
  return `
    <div class="dialog-backdrop" data-map-dialog>
      <div class="dialog map-dialog" role="dialog" aria-modal="true" aria-labelledby="map-dialog-title">
        <div class="dialog-head">
          <h2 id="map-dialog-title">Map background</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-map-cancel aria-label="Close"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
        </div>
        <p class="dialog-sub">Put a map of the site under this Page, true to scale, and the building's outline on it.</p>
        <form class="dup-form" data-map-form novalidate>
          <label class="p-row"><span class="p-label">Place</span>
            <input class="p-input" data-map-place data-kind="name" type="text" value="${esc(lastPlace)}" placeholder="Address, or latitude, longitude" autocomplete="off" />
          </label>
          <label class="p-row"><span class="p-label">Background</span>
            <span class="pp-select"><select data-map-background aria-label="Background">${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>
          </label>
          <p class="pp-note" data-map-replace ${hasUnderlay && lastBackground !== "none" ? "" : "hidden"}>The map takes the place of the floor plan or photo on this Page. Your lines and Blocks stay.</p>
          <label class="p-row"><span class="p-label">Map width</span>
            <span class="p-field has-unit"><input class="p-input" data-map-width data-kind="feet" type="text" inputmode="decimal" value="${esc(lastWidth)}" aria-label="Map width in feet" /><span class="pp-unit">ft</span></span>
          </label>
          <label class="p-check"><input type="checkbox" data-map-outline ${lastOutline ? "checked" : ""} /><span>Add the building outline from OpenStreetMap</span></label>
          ${mapsOnWeb.on ? "" : KEY_HTML}
          <p class="pp-note" data-map-status role="status" aria-live="polite"></p>
          <p class="field-error" data-map-error hidden></p>
          <div class="dialog-actions">
            <button type="button" class="secondary" data-map-cancel>Cancel</button>
            <button type="submit" data-map-go>Get map</button>
          </div>
        </form>
      </div>
    </div>`;
}

function close(): void {
  document.querySelector("[data-map-dialog]")?.remove();
}

function sheetId(): string {
  return (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
}

export function openMapDialog(hasUnderlay = Boolean(document.querySelector("[data-underlay]"))): void {
  close();
  document.body.insertAdjacentHTML("beforeend", dialogHtml(hasUnderlay));
  const root = document.querySelector<HTMLElement>("[data-map-dialog]")!;
  const q = <T extends Element>(selector: string): T => root.querySelector<T>(selector)!;
  const status = q<HTMLElement>("[data-map-status]");
  const error = q<HTMLElement>("[data-map-error]");
  const say = (text: string, bad = false): void => {
    (bad ? error : status).textContent = text;
    error.hidden = !bad;
    if (bad) status.textContent = "";
  };
  q<HTMLInputElement>("[data-map-place]").focus();
  q<HTMLSelectElement>("[data-map-background]").addEventListener("change", (event) => {
    lastBackground = (event.target as HTMLSelectElement).value as MapSourceId | "none";
    q<HTMLElement>("[data-map-replace]").hidden = !hasUnderlay || lastBackground === "none";
  });
  root.querySelectorAll("[data-map-cancel]").forEach((button) => button.addEventListener("click", close));
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
  root.querySelector("details.map-key")?.addEventListener("toggle", () => {
    void mapKeySaved()
      .then((saved) => (q<HTMLElement>("[data-map-key-state]").textContent = saved ? "A key is saved on this computer. None of these backgrounds needs it." : "No key saved. None of these backgrounds needs one."))
      .catch((why: Error) => (q<HTMLElement>("[data-map-key-state]").textContent = why.message));
  });
  root.querySelector("[data-map-key-save]")?.addEventListener("click", () => {
    const field = q<HTMLInputElement>("[data-map-key]");
    void saveMapKey(field.value)
      .then((saved) => {
        field.value = "";
        q<HTMLElement>("[data-map-key-state]").textContent = saved ? "Key saved on this computer, not in the job file." : "Key cleared.";
      })
      .catch((why: Error) => say(why.message, true));
  });
  q<HTMLFormElement>("[data-map-form]").addEventListener("submit", (event) => {
    event.preventDefault();
    void submit(q, say);
  });
}

async function submit(q: <T extends Element>(selector: string) => T, say: (text: string, bad?: boolean) => void): Promise<void> {
  const go = q<HTMLButtonElement>("[data-map-go]");
  lastPlace = q<HTMLInputElement>("[data-map-place]").value.trim();
  lastWidth = q<HTMLInputElement>("[data-map-width]").value.trim();
  lastOutline = q<HTMLInputElement>("[data-map-outline]").checked;
  if (!lastPlace) {
    say("Type an address, or a latitude and longitude.", true);
    return;
  }
  let widthFt: number;
  try {
    widthFt = requireMapWidthFt(lastWidth);
  } catch (why) {
    say((why as Error).message, true);
    return;
  }
  if (lastBackground === "none" && !lastOutline) {
    say("Pick a background, the outline, or both.", true);
    return;
  }
  go.disabled = true;
  try {
    const done = await runMapRequest(sheetId(), { place: lastPlace, background: lastBackground, widthFt, outline: lastOutline }, (text) => say(text));
    close();
    showDone(done);
  } catch (why) {
    say(failureWords("Plot can't get that map.", why), true);
    go.disabled = false;
  }
}

/** The result in the app's toast, the way every other command reports. */
function showDone(text: string): void {
  showStatus.peek()?.(text);
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (from?.closest("[data-map-open]:not(:disabled)")) {
    openMapDialog();
  }
}

if (typeof document !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotMapDialog) {
    marks.__plotMapDialog = true;
    document.addEventListener("click", onClick);
  }
}
