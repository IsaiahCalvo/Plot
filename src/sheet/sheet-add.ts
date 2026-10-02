import { nextSheetId, SECTION_LETTERS, type SectionLetter } from "../document/model.ts";
import { drawingNumber } from "../document/sheet.ts";
import { addSheetAt, esc, nextFloor, sheetHost } from "./sheet-manage.ts";
import { floatBeside } from "../shell/float.ts";
import { SYSTEM_DIAGRAM_SECTION, SYSTEM_DIAGRAM_TITLE } from "../document/system-diagram.ts";
import { systemDiagramSteps } from "../document/system-diagram-steps.ts";

/** Add a system diagram Sheet, seeded from the job's products, and open it: one undo step. */
export function addSystemDiagramAt(letter: SectionLetter, name?: string, system?: "lens" | "paging" | "clock"): void {
  const host = sheetHost.peek();
  const doc = host?.document();
  if (!host || !doc) return;
  const { id, actions } = systemDiagramSteps(doc, { section: letter, name, system });
  const what = system ? RISER_WORDS[system] : "system diagram";
  host.run(actions, `Add ${what}`, `Added ${what} ${drawingNumber(id)}`, id);
}

const RISER_WORDS = { lens: "LENS riser", paging: "paging riser", clock: "clock riser" } as const;

/**
 * The Sheets panel's `+`: a small card that asks the three things a new Sheet
 * needs, each already filled in. Section (any letter, B by default or the one
 * he is on), the floor in the building (one above the highest there), and a
 * title (blank takes "Sheet B04"). Enter adds it and opens it.
 */
let closeOpen: (() => void) | null = null;

/** Esc's first job while the card is up; true when it closed it. */
export function closeAddSheet(): boolean {
  if (!closeOpen) return false;
  closeOpen();
  return true;
}

export function openAddSheet(anchor: HTMLElement): void {
  document.querySelector("[data-add-sheet-card]")?.remove();
  const host = sheetHost.peek();
  const doc = host?.document();
  if (!host || !doc) return;
  const current = host.current();
  const on = current ? doc.sections.find((section) => section.sheets.some((sheet) => sheet.id === current))?.letter : undefined;
  const start: SectionLetter = on && on !== "D" ? on : "B";
  const options = SECTION_LETTERS.map((letter) => {
    const title = doc.sections.find((item) => item.letter === letter)?.title ?? "";
    return `<option value="${letter}" ${letter === start ? "selected" : ""}>${letter}${title ? ` · ${esc(title)}` : ""}</option>`;
  }).join("");
  const card = document.createElement("form");
  card.className = "popover sheet-add";
  card.dataset.addSheetCard = "";
  card.setAttribute("aria-label", "Add a Sheet");
  card.innerHTML = `
    <p class="popover-head">Add a Sheet</p>
    <label class="menu-field"><span>Start with</span><span class="pp-select"><select data-add-kind aria-label="Start with"><option value="blank" selected>A blank Sheet</option><option value="diagram">A system diagram</option><option value="lens">A LENS riser</option><option value="paging">A paging riser</option><option value="clock">A clock riser</option></select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></label>
    <label class="menu-field"><span>Section</span><span class="pp-select"><select data-add-section aria-label="Section">${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></label>
    <label class="menu-field"><span>Floor in the building</span><input data-add-floor type="number" min="1" step="1" inputmode="numeric" value="${nextFloor(doc, start)}" /></label>
    <label class="menu-field"><span>Title</span><input data-add-name type="text" maxlength="120" placeholder="Sheet ${esc(drawingNumber(nextSheetId(doc, start)))}" /></label>
    <p class="sheet-add-error" data-add-error role="alert" hidden></p>
    <div class="sheet-add-actions"><button type="button" class="p-btn" data-add-cancel>Cancel</button><button type="submit" class="p-btn is-primary">Add Sheet</button></div>`;
  document.body.append(card);
  // Under its button, above it when there is no room below; follows the button on scroll.
  floatBeside(card, anchor, { placement: "bottom-start", gap: 6 });
  const section = card.querySelector<HTMLSelectElement>("[data-add-section]")!;
  const floor = card.querySelector<HTMLInputElement>("[data-add-floor]")!;
  const name = card.querySelector<HTMLInputElement>("[data-add-name]")!;
  const error = card.querySelector<HTMLElement>("[data-add-error]")!;
  const kind = card.querySelector<HTMLSelectElement>("[data-add-kind]")!;
  const floorField = floor.closest<HTMLElement>(".menu-field")!;
  const diagram = (): boolean => kind.value !== "blank";
  const system = (): "lens" | "paging" | "clock" | undefined => (kind.value === "lens" || kind.value === "paging" || kind.value === "clock" ? kind.value : undefined);
  const placeholder = (): void => {
    name.placeholder = system() ? `${RISER_WORDS[system()!][0]!.toUpperCase()}${RISER_WORDS[system()!].slice(1)}` : diagram() ? SYSTEM_DIAGRAM_TITLE : `Sheet ${drawingNumber(nextSheetId(doc, section.value as SectionLetter))}`;
  };
  section.addEventListener("change", () => {
    floor.value = String(nextFloor(doc, section.value as SectionLetter));
    placeholder();
  });
  // A system diagram goes in Section C (Schneider's SEC-D01 sits with the risers) and has no floor.
  kind.addEventListener("change", () => {
    if (diagram()) section.value = SYSTEM_DIAGRAM_SECTION;
    floorField.hidden = diagram();
    placeholder();
  });
  const away = (event: Event): void => {
    if (event.target instanceof Node && (card.contains(event.target) || anchor.contains(event.target))) return;
    close();
  };
  const close = (): void => {
    card.remove();
    closeOpen = null;
    window.removeEventListener("pointerdown", away, true);
  };
  closeOpen = close;
  window.addEventListener("pointerdown", away, true);
  card.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      anchor.focus({ preventScroll: true });
    }
  });
  card.querySelector("[data-add-cancel]")?.addEventListener("click", close);
  card.addEventListener("submit", (event) => {
    event.preventDefault();
    if (diagram()) {
      close();
      addSystemDiagramAt(section.value as SectionLetter, name.value.trim() || undefined, system());
      return;
    }
    const value = Number(floor.value);
    if (!Number.isInteger(value) || value < 1) {
      error.textContent = "Type a floor number of 1 or more.";
      error.hidden = false;
      floor.focus();
      return;
    }
    close();
    addSheetAt(section.value as SectionLetter, value, undefined, name.value.trim() || undefined);
  });
  name.focus();
}
