import { FLOOR_HINT, floorLabel, floorPlanTitle, parseFloor } from "../document/floor-label.ts";
import { nextSheetId, type SectionLetter } from "../document/model.ts";
import { drawingNumber } from "../document/sheet.ts";
import { addSheetAt, esc, nextFloor, sectionOptions, sheetHost } from "./sheet-manage.ts";
import { floatBeside } from "../shell/float.ts";
import { openLeftPanel } from "../shell/chrome-state.ts";
import { SYSTEM_DIAGRAM_SECTION, SYSTEM_DIAGRAM_TITLE } from "../document/system-diagram.ts";
import { systemDiagramSteps } from "../document/system-diagram-steps.ts";
import { nextFreeSheetId } from "../document/sheet-actions.ts";
import { customKind } from "../document/tables/custom.ts";
import { nextTableId } from "../document/tables/custom-actions.ts";

/** Add a system diagram Sheet, seeded from the job's products, and open it: one undo step. */
export function addSystemDiagramAt(letter: SectionLetter, name?: string, system?: "lens" | "paging" | "clock"): void {
  const host = sheetHost.peek();
  const doc = host?.document();
  if (!host || !doc) return;
  const { id, actions } = systemDiagramSteps(doc, { section: letter, name, system });
  const what = system ? RISER_WORDS[system] : "system diagram";
  host.run(actions, `Add ${what}`, `Added ${what} ${drawingNumber(id)}`, id);
}

/**
 * A table he makes himself (slice 17): a Sheet in the Section with a starter
 * table, opened in the grid under the canvas so he can type or paste at once.
 */
export function addCustomTableAt(letter: SectionLetter, name?: string): void {
  const host = sheetHost.peek();
  const doc = host?.document();
  if (!host || !doc) return;
  const id = nextFreeSheetId(doc.sections, letter);
  const kind = customKind(nextTableId(doc));
  const title = name ?? "Your table";
  host.run(
    [{ type: "addCustomTable", section: letter, title }, { type: "openSchedule", kind }],
    `Add ${title}`,
    `Added ${title} on ${drawingNumber(id)}. Type or paste its rows in the table below.`,
    id,
  );
}

/**
 * A wall or panel layout he draws himself (slice 18): a Sheet with the
 * Equipment Stencil on the left, opened so he can drag the first box in.
 */
export function addHandLayoutAt(letter: SectionLetter, kind: "wall" | "panel", name?: string): void {
  const host = sheetHost.peek();
  const doc = host?.document();
  if (!host || !doc) return;
  const id = nextFreeSheetId(doc.sections, letter);
  const what = kind === "wall" ? "wall layout" : "panel layout";
  // The Equipment Stencil is where the first box comes from, so it opens.
  openLeftPanel("stencil");
  host.run(
    [{ type: "addHandLayout", section: letter, kind, ...(name ? { title: name } : {}) }],
    `Add ${name ?? `a ${what}`}`,
    `Added ${drawingNumber(id)}. Drag parts from the Equipment Template on the left.`,
    id,
  );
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
  const options = sectionOptions(doc, start);
  const card = document.createElement("form");
  card.className = "popover sheet-add";
  card.dataset.addSheetCard = "";
  card.setAttribute("aria-label", "Add a Page");
  card.innerHTML = `
    <p class="popover-head">Add a Page</p>
    <label class="menu-field"><span>Start with</span><span class="pp-select"><select data-add-kind aria-label="Start with"><option value="blank" selected>A blank Page</option><option value="diagram">A system diagram</option><option value="lens">A LENS riser</option><option value="paging">A paging riser</option><option value="clock">A clock riser</option><option value="table">A table you make yourself</option><option value="handWall">A wall layout you draw yourself</option><option value="handPanel">A panel layout you draw yourself</option></select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></label>
    <label class="menu-field"><span>Section</span><span class="pp-select"><select data-add-section aria-label="Section">${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></label>
    <label class="menu-field"><span>Floor</span><input data-add-floor data-kind="floor" type="text" spellcheck="false" autocomplete="off" title="1 and up, or P1 below grade" value="${floorLabel(nextFloor(doc, start))}" /></label>
    <label class="menu-field"><span>Title</span><input data-add-name data-kind="name" type="text" maxlength="120" placeholder="${esc(start === "B" ? floorPlanTitle(nextFloor(doc, start)) : `Page ${drawingNumber(nextSheetId(doc, start))}`)}" /></label>
    <p class="sheet-add-hint" data-add-table-hint hidden>Name it, then type or paste its rows. It prints like a schedule.</p>
    <p class="sheet-add-hint" data-add-hand-hint hidden>Drag plywood, racks and boxes from the Equipment Template. Each lands at its real size, and the key and current tables add up what you place.</p>
    <p class="sheet-add-error" data-add-error role="alert" hidden></p>
    <div class="sheet-add-actions"><button type="button" class="p-btn" data-add-cancel>Cancel</button><button type="submit" class="p-btn is-primary">Add Page</button></div>`;
  document.body.append(card);
  // Under its button, above it when there is no room below; follows the button on scroll.
  floatBeside(card, anchor, { placement: "bottom-start", gap: 6 });
  const section = card.querySelector<HTMLSelectElement>("[data-add-section]")!;
  const floor = card.querySelector<HTMLInputElement>("[data-add-floor]")!;
  const name = card.querySelector<HTMLInputElement>("[data-add-name]")!;
  const error = card.querySelector<HTMLElement>("[data-add-error]")!;
  const kind = card.querySelector<HTMLSelectElement>("[data-add-kind]")!;
  const floorField = floor.closest<HTMLElement>(".menu-field")!;
  const tableHint = card.querySelector<HTMLElement>("[data-add-table-hint]")!;
  const handHint = card.querySelector<HTMLElement>("[data-add-hand-hint]")!;
  const table = (): boolean => kind.value === "table";
  const hand = (): "wall" | "panel" | null => (kind.value === "handWall" ? "wall" : kind.value === "handPanel" ? "panel" : null);
  const diagram = (): boolean => kind.value !== "blank" && !table() && !hand();
  const system = (): "lens" | "paging" | "clock" | undefined => (kind.value === "lens" || kind.value === "paging" || kind.value === "clock" ? kind.value : undefined);
  const placeholder = (): void => {
    name.placeholder = hand() === "wall" ? "Wall Layout" : hand() === "panel" ? "Panel Layout" : table() ? "Owner Equipment" : system() ? `${RISER_WORDS[system()!][0]!.toUpperCase()}${RISER_WORDS[system()!].slice(1)}` : diagram() ? SYSTEM_DIAGRAM_TITLE : planTitle() ?? `Page ${drawingNumber(nextSheetId(doc, section.value as SectionLetter))}`;
  };
  // A blank Sheet in the floor plan Section is a floor plan: it takes its floor's name, as the job's first plan does.
  const planTitle = (): string | null => {
    if (kind.value !== "blank" || section.value !== "B") return null;
    const value = parseFloor(floor.value);
    return value === null ? null : floorPlanTitle(value);
  };
  floor.addEventListener("input", placeholder);
  section.addEventListener("change", () => {
    floor.value = floorLabel(nextFloor(doc, section.value as SectionLetter));
    placeholder();
  });
  // A system diagram goes in Section C (Schneider's SEC-D01 sits with the risers) and has no floor.
  kind.addEventListener("change", () => {
    if (diagram()) section.value = SYSTEM_DIAGRAM_SECTION;
    // Wall layouts live in G with Plot's own, panel layouts in H.
    if (hand()) section.value = hand() === "wall" ? "G" : "H";
    floorField.hidden = diagram() || table() || hand() !== null;
    tableHint.hidden = !table();
    handHint.hidden = !hand();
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
  // Esc and Cancel hand the keys back to the + they came from; a press elsewhere keeps them where he pressed.
  const back = (): void => {
    close();
    if (anchor.isConnected) anchor.focus({ preventScroll: true });
  };
  closeOpen = back;
  window.addEventListener("pointerdown", away, true);
  card.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      back();
    }
  });
  card.querySelector("[data-add-cancel]")?.addEventListener("click", back);
  card.addEventListener("submit", (event) => {
    event.preventDefault();
    const handKind = hand();
    if (handKind) {
      close();
      addHandLayoutAt(section.value as SectionLetter, handKind, name.value.trim() || undefined);
      return;
    }
    if (table()) {
      close();
      addCustomTableAt(section.value as SectionLetter, name.value.trim() || undefined);
      return;
    }
    if (diagram()) {
      close();
      addSystemDiagramAt(section.value as SectionLetter, name.value.trim() || undefined, system());
      return;
    }
    const value = parseFloor(floor.value);
    if (value === null) {
      error.textContent = `${FLOOR_HINT}.`;
      error.hidden = false;
      floor.focus();
      return;
    }
    const title = name.value.trim() || planTitle() || undefined;
    close();
    addSheetAt(section.value as SectionLetter, value, undefined, title);
  });
  name.focus();
}
