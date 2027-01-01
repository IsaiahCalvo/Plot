import { withEdcBlockDefaults } from "../document/block-defaults.ts";
import { emptyDeviceCatalog, type Block, type Stencil } from "../document/device.ts";
import { generatedColumn } from "../document/typical-drawing.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";
import { artReady, loadArt } from "../document/typical-gen/art.ts";
import { libraryHay, libraryWords } from "../sheet/typicals-pane.ts";
import { compareTypicals, TYPICAL_KIND_INFO, typicalCode, type Typical } from "../document/typicals.ts";
import { blockFigureKey, figureSvg } from "../sheet/figures.ts";
import { currentLibrary } from "../sheet/typicals-library-client.ts";
import { homeEmptyStateHtml, searchedFor } from "./home-docs.ts";

/**
 * Home's Blocks and Typicals, laid out as Survey's Templates (KAL-907): the
 * groups on the left with their counts, the items in the middle, and the
 * picked one's Preview on the right, so a Typical shows its drawing as soon
 * as it is clicked. Search sits in the page head, as on every Home page.
 */

type Kind = "blocks" | "typicals";
const view: Record<Kind, { picked: string | null; category: string }> = {
  blocks: { picked: null, category: "" },
  typicals: { picked: null, category: "" },
};

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** "1 block", "118 blocks": the line under every Home page's title. */
export function homeCount(n: number, one: string): string {
  return `${n} ${n === 1 ? one : `${one}s`}`;
}

/** Survey's count line: the number 600 in the body colour, the word muted ("<b>2</b> documents"). */
export function countHtml(text: string): string {
  const match = /^(\d[\d,]*)(.*)$/s.exec(text);
  return match ? `<b>${match[1]}</b>${esc(match[2] ?? "")}` : esc(text);
}

/** The count under the Blocks or Typicals title. */
export function homeLibraryCountText(kind: Kind): string {
  return kind === "blocks" ? homeCount(homeStencil().blocks.length, "block") : homeCount(currentLibrary().typicals.length, "typical");
}

export function libraryEntryMatches(entry: { category: string; search: string }, category: string, words: readonly string[]): boolean {
  return (!category || entry.category === category) && words.every((word) => entry.search.includes(word));
}

type Entry = { id: string; category: string; search: string; row: string };
type Group = { id: string; label: string; count: number };

function groupsOf(entries: readonly Entry[], labels: ReadonlyMap<string, string>, allLabel: string): Group[] {
  const counts = new Map<string, number>();
  for (const entry of entries) counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);
  return [{ id: "", label: allLabel, count: entries.length }, ...[...counts].map(([id, count]) => ({ id, label: labels.get(id) || "No group", count }))];
}

/**
 * The head row of a Home list card, as Survey's (hub.css .hub-panel-head):
 * its 28px primary "New …" button, or a label, on one line with a hairline
 * under it, so every list starts at the same height (KAL-907).
 */
export function homeListHeadHtml(inner: string): string {
  return `<div class="home-list-head">${inner}</div>`;
}

function panesHtml(kind: Kind, input: { entries: readonly Entry[]; groups: readonly Group[]; columns: readonly string[]; preview: string; category: string }): string {
  const name = kind === "blocks" ? "Blocks" : "Typicals";
  return `<div class="home-panes is-three" data-home-library="${kind}">
    <section class="home-card home-list-card" aria-label="${name} groups">
      ${homeListHeadHtml(`<span class="home-section-label">Groups</span>`)}
      <ul class="home-list home-list-body">${input.groups.map((group) => `
        <li><button type="button" class="home-list-row is-bare" data-library-category="${esc(group.id)}" aria-pressed="${group.id === input.category}" ${group.id === input.category ? 'aria-current="true"' : ""}>
          <span class="home-list-text"><span class="home-list-name">${esc(group.label)}</span></span><span class="home-list-count num">${group.count}</span>
        </button></li>`).join("")}
      </ul>
    </section>
    <section class="home-card home-detail" aria-label="${name}">
      <div class="home-cols is-${kind}" role="presentation"><span></span>${input.columns.map((column) => `<span>${column}</span>`).join("")}</div>
      <ul class="home-rows" aria-label="${name}">${input.entries.map((entry) => entry.row).join("")}</ul>
      ${libraryNoneHtml(name, input.entries.some((entry) => !input.category || entry.category === input.category))}
    </section>
    <div class="home-card home-side-preview" data-home-library-pane>${input.preview}</div>
  </div>`;
}

function libraryRowHtml(kind: Kind, entry: { id: string; category: string; search: string; picked: boolean; hidden: boolean; label: string; cells: string }): string {
  return `<li class="home-row${entry.picked ? " is-picked" : ""}" data-library-entry="${esc(entry.category)}" data-library-search="${esc(entry.search)}" ${entry.hidden ? "hidden" : ""}>
      <button type="button" class="home-row-main is-${kind}" data-library-pick="${esc(entry.id)}" aria-pressed="${entry.picked}" aria-label="${esc(entry.label)}">${entry.cells}</button>
    </li>`;
}

function factsHtml(facts: readonly (readonly [string, string] | null)[]): string {
  return `<dl class="home-facts">${facts.filter((fact): fact is readonly [string, string] => Boolean(fact)).map(([term, value]) => `<div><dt>${esc(term)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>`;
}

function paneHead(title: string, meta: string): string {
  return `<div class="home-preview-head"><span class="home-section-label">Preview</span></div>
    <h2 class="home-preview-title">${esc(title)}</h2>${meta ? `<p class="home-preview-meta">${esc(meta)}</p>` : ""}`;
}

// --- Blocks -----------------------------------------------------------------

function homeStencil(): Stencil {
  return withEdcBlockDefaults(emptyDeviceCatalog().stencil);
}

function blockPreviewHtml(stencil: Stencil, block: Block | undefined): string {
  if (!block) return `<aside class="home-preview" data-home-preview><p class="landing-empty-note">Pick a Block to see it.</p></aside>`;
  const group = stencil.categories.find((category) => category.id === block.categoryId)?.name ?? "No group";
  const series = stencil.series.find((each) => each.id === block.seriesId)?.name ?? "";
  const typical = block.defaultTypicalId ? currentLibrary().typicals.find((each) => each.id === block.defaultTypicalId || each.library?.id === block.defaultTypicalId) : undefined;
  return `<aside class="home-preview" data-home-preview aria-label="${esc(block.name)}">
    ${paneHead(block.name, group)}
    <div class="home-preview-page is-symbol">${figureSvg(blockFigureKey(block))}</div>
    ${factsHtml([
      ["Group", group],
      series ? ["Tag series", series] : null,
      typical ? ["Typical", `${typicalCode(typical)} ${typical.subtitle || typical.title}`.trim()] : ["Typical", "None"],
      ["Size on paper", `${block.defaultWidthIn} × ${block.defaultHeightIn} in`],
      block.ip === null ? null : ["Network device", block.ip ? "Yes" : "No"],
    ])}
    <p class="home-preview-hint">Every new project starts with these Blocks. To add a Block or change one, open a project and use its Template panel; Save as job template keeps the set for later projects.</p>
  </aside>`;
}

export function homeBlocksHtml(input: { picked?: string | null; category?: string } = {}): string {
  const stencil = homeStencil();
  const picked = input.picked !== undefined ? input.picked : view.blocks.picked;
  const category = input.category !== undefined ? input.category : view.blocks.category;
  const labels = new Map(stencil.categories.map((each) => [each.id, each.name]));
  const blocks = [...stencil.blocks].sort((a, b) => (labels.get(a.categoryId ?? "") ?? "~").localeCompare(labels.get(b.categoryId ?? "") ?? "~") || a.name.localeCompare(b.name));
  const chosen = blocks.find((block) => block.id === picked) ?? blocks.find((block) => !category || block.categoryId === category);
  const entries: Entry[] = blocks.map((block) => {
    const label = labels.get(block.categoryId ?? "") ?? "";
    const search = `${block.name} ${label}`.toLowerCase();
    const cells = `<span class="home-library-icon">${figureSvg(blockFigureKey(block))}</span><span translate="no" class="landing-row-title">${esc(block.name)}</span><span class="landing-row-job">${esc(label)}</span>`;
    return { id: block.id, category: block.categoryId ?? "", search, row: libraryRowHtml("blocks", { id: block.id, category: block.categoryId ?? "", search, picked: block.id === chosen?.id, hidden: Boolean(category && block.categoryId !== category), label: `${block.name}, ${label || "no group"}`, cells }) };
  });
  return panesHtml("blocks", { entries, groups: groupsOf(entries, labels, "All Blocks"), columns: ["Name", "Group"], preview: blockPreviewHtml(stencil, chosen), category });
}

// --- Typicals ---------------------------------------------------------------

function typicalDrawingHtml(typical: Typical): string {
  if (typical.drawing.kind === "image") {
    const { mimeType, bytesBase64 } = typical.drawing;
    return `<img src="data:${mimeType};base64,${esc(bytesBase64)}" alt="${esc(typicalCode(typical))} drawing" decoding="async" />`;
  }
  const drawing = generatedColumn(typical);
  if (drawing?.ok) return `<svg viewBox="0 0 ${drawing.column.box.w} ${drawing.column.box.h}" role="img" aria-label="${esc(typicalCode(typical))} drawing">${generatedColumnSvg({ x: 0, y: 0, scale: 1, column: drawing.column, typicalId: typical.id })}</svg>`;
  return `<span class="home-preview-note">${esc(drawing && !drawing.ok ? drawing.reason : "This Typical has no drawing yet.")}</span>`;
}

function typicalPreviewHtml(typical: Typical | undefined): string {
  if (!typical) return `<aside class="home-preview" data-home-preview><p class="landing-empty-note">Pick a Typical to see its drawing.</p></aside>`;
  const discipline = TYPICAL_KIND_INFO[typical.kind].label;
  const title = typical.subtitle || typical.title || discipline;
  const parts = typical.parts.map((part) => [part.maker, part.partNumber, part.description].filter(Boolean).join(" ")).filter(Boolean);
  return `<aside class="home-preview" data-home-preview aria-label="${esc(title)}">
    ${paneHead(title, `${typicalCode(typical)} · ${discipline}`)}
    <div class="home-preview-page is-drawing" data-typical-drawing="${esc(typical.id)}">${typicalDrawingHtml(typical)}</div>
    ${parts.length ? `<div class="home-section-label">Parts</div><ul class="home-parts">${parts.map((part) => `<li>${esc(part)}</li>`).join("")}</ul>` : ""}
    <p class="home-preview-hint">To change a Typical or add one, open a project and use its Typicals panel, then Save back to library.</p>
  </aside>`;
}

export function homeTypicalsHtml(input: { picked?: string | null; category?: string } = {}): string {
  const typicals = [...currentLibrary().typicals].sort(compareTypicals);
  const picked = input.picked !== undefined ? input.picked : view.typicals.picked;
  const category = input.category !== undefined ? input.category : view.typicals.category;
  const labels = new Map(typicals.map((typical) => [typical.kind as string, TYPICAL_KIND_INFO[typical.kind].label]));
  const chosen = typicals.find((typical) => typical.id === picked) ?? typicals.find((typical) => !category || typical.kind === category);
  const entries: Entry[] = typicals.map((typical) => {
    const discipline = TYPICAL_KIND_INFO[typical.kind].label;
    const title = typical.subtitle || typical.title || discipline;
    const search = libraryHay(typical);
    const cells = `<span class="home-code num">${esc(typicalCode(typical))}</span><span translate="no" class="landing-row-title">${esc(title)}</span><span class="landing-row-job">${esc(discipline)}</span>`;
    return { id: typical.id, category: typical.kind, search, row: libraryRowHtml("typicals", { id: typical.id, category: typical.kind, search, picked: typical.id === chosen?.id, hidden: Boolean(category && typical.kind !== category), label: `${typicalCode(typical)} ${title}, ${discipline}`, cells }) };
  });
  return panesHtml("typicals", { entries, groups: groupsOf(entries, labels, "All Typicals"), columns: ["Code", "Name", "Kind"], preview: typicalPreviewHtml(chosen), category });
}

function previewFor(kind: Kind, id: string | null): string {
  if (kind === "blocks") {
    const stencil = homeStencil();
    return blockPreviewHtml(stencil, stencil.blocks.find((block) => block.id === id));
  }
  return typicalPreviewHtml(currentLibrary().typicals.find((typical) => typical.id === id));
}

/** Draws the Typical again once the drawing art lands (the test site loads it after its first screen). */
function redrawWhenArt(pane: HTMLElement, kind: Kind): void {
  if (kind !== "typicals" || artReady()) return;
  void loadArt().then(() => {
    if (pane.isConnected) pane.innerHTML = previewFor(kind, view.typicals.picked ?? pane.querySelector<HTMLElement>("[data-typical-drawing]")?.dataset.typicalDrawing ?? null);
  });
}

/** What a list says when its search or group leaves no row: the words typed and the way back (KAL-1003). */
export function libraryNoneHtml(name: string, hidden: boolean): string {
  return `<div data-library-empty${hidden ? " hidden" : ""}>${homeEmptyStateHtml({ glyph: "sSearch", line: `No ${name.toLowerCase()} match your search`, description: " ", secondary: { label: "Clear search", attr: "data-library-clear-search" }, pad: 48 })}</div>`;
}

/** The head's search field and the page's groups narrow the rows, on every Home list that carries them. */
export function filterHomeRows(page: ParentNode): void {
  const typed = page.ownerDocument?.querySelector<HTMLInputElement>("[data-home-filter]")?.value ?? "";
  const words = libraryWords(typed);
  const current = page.querySelector<HTMLElement>("[data-library-category][aria-pressed='true']")?.dataset.libraryCategory ?? "";
  let count = 0;
  for (const entry of page.querySelectorAll<HTMLElement>("[data-library-entry]")) {
    entry.hidden = !libraryEntryMatches({ category: entry.dataset.libraryEntry ?? "", search: entry.dataset.librarySearch ?? "" }, current, words);
    if (!entry.hidden) count++;
  }
  const empty = page.querySelector<HTMLElement>("[data-library-empty]");
  if (!empty) return;
  empty.hidden = count > 0;
  const said = empty.querySelector<HTMLElement>(".home-empty-note");
  if (said) said.textContent = typed.trim() ? searchedFor(typed) : "This group is empty.";
  const clear = empty.querySelector<HTMLElement>("[data-library-clear-search]");
  if (clear) clear.hidden = !typed.trim();
}

export function bindHomeLibrary(root: ParentNode): void {
  const page = root.querySelector<HTMLElement>("[data-home-page]") ?? (root instanceof HTMLElement && root.matches("[data-home-page]") ? root : null);
  const doc = typeof document === "undefined" ? null : document;
  doc?.querySelector<HTMLInputElement>("[data-home-filter]")?.addEventListener("input", () => {
    const now = doc.querySelector<HTMLElement>("[data-home-page]");
    if (now) filterHomeRows(now);
  });
  page?.querySelector<HTMLButtonElement>("[data-library-clear-search]")?.addEventListener("click", () => {
    const field = doc?.querySelector<HTMLInputElement>("[data-home-filter]");
    if (field) field.value = "";
    filterHomeRows(page);
    field?.focus({ preventScroll: true });
  });
  for (const section of root.querySelectorAll<HTMLElement>("[data-home-library]")) {
    const kind = section.dataset.homeLibrary as Kind;
    const pane = section.querySelector<HTMLElement>("[data-home-library-pane]");
    if (pane) redrawWhenArt(pane, kind);
    section.querySelectorAll<HTMLButtonElement>("[data-library-category]").forEach((button) => button.addEventListener("click", () => {
      view[kind].category = button.dataset.libraryCategory ?? "";
      section.querySelectorAll<HTMLButtonElement>("[data-library-category]").forEach((each) => {
        each.setAttribute("aria-pressed", String(each === button));
        if (each === button) each.setAttribute("aria-current", "true");
        else each.removeAttribute("aria-current");
      });
      filterHomeRows(page ?? section);
    }));
    section.querySelectorAll<HTMLButtonElement>("[data-library-pick]").forEach((button) => button.addEventListener("click", () => {
      const id = button.dataset.libraryPick ?? null;
      view[kind].picked = id;
      section.querySelectorAll<HTMLButtonElement>("[data-library-pick]").forEach((each) => {
        const on = each === button;
        each.setAttribute("aria-pressed", String(on));
        each.closest(".home-row")?.classList.toggle("is-picked", on);
      });
      if (pane) {
        pane.innerHTML = previewFor(kind, id);
        redrawWhenArt(pane, kind);
      }
    }));
  }
}
