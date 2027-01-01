import { suiteClient, suiteState } from "../suite/suite-account.ts";
import { loadCompany } from "../suite/suite-projects.ts";
import { LIBRARY_KIND, LIBRARY_SCOPE, LIBRARY_WORDS, libraryOutline, manageRefusal, type LibraryEntry, type LibraryScope } from "../vendor/survey-feel/library/libraryModel.js";
import { libraryStatusLine, libraryStoreFor, type LibraryAnswer, type LibraryState, type LibraryStore } from "../vendor/survey-feel/library/libraryStore.js";
import { homeConfirm, homeDialogEsc as esc, homePrompt } from "./home-dialog.ts";
import { homeEmptyStateHtml } from "./home-docs.ts";
import { showHomeToast } from "./home-toast.ts";
import { icon } from "./icons.ts";
import "../styles/home-library.css";

/**
 * Home's Library (KAL-1001 A95): Survey's own page (LibraryScreen.jsx) over
 * Survey's own store, so the Categories here are the ones Survey and Walkthru
 * show. A change with no connection is kept on this device and goes up later;
 * the list can still be read.
 */
export const EMPTY_LIBRARY: LibraryState = { entries: [], outbox: [], company: null, status: "idle", error: "" };

const page = {
  store: null as LibraryStore | null,
  owner: null as string | null,
  view: LIBRARY_SCOPE.MINE as LibraryScope,
  /** Until the server has answered once, an empty list says nothing: it may only not be here yet. */
  checked: false,
  typed: "",
  said: "",
  live: null as LibraryPageHooks | null,
};

const stateNow = (): LibraryState => page.store?.getState() ?? EMPTY_LIBRARY;
const scopeOf = (state: LibraryState): LibraryScope => (state.company?.id ? page.view : LIBRARY_SCOPE.MINE);

function outlineOf(state: LibraryState) {
  const scope = scopeOf(state);
  return libraryOutline(state.entries, scope === LIBRARY_SCOPE.COMPANY ? { scope, companyId: state.company?.id } : { scope, userId: page.owner });
}

/** The page's name: "My library", or "Library" once a company adds a second one. */
export function homeLibraryTitle(): string {
  return stateNow().company?.id ? "Library" : LIBRARY_WORDS.mine;
}

/** The line under the title: the count, as on every Home page. Changes that wait say so instead (KAL-1076). */
export function homeLibraryCountHtml(): string {
  if (!page.owner) return "";
  const state = stateNow();
  const line = libraryStatusLine(state);
  if (line !== "Synced" && line !== "Syncing…") return esc(line);
  const count = outlineOf(state).length;
  return `<b>${count}</b> ${count === 1 ? "category" : "categories"}`;
}

export function homeLibraryTabsHtml(state: LibraryState = stateNow()): string {
  if (!state.company?.id) return "";
  const now = scopeOf(state);
  return `<div class="home-library-tabs" role="tablist" aria-label="Library">${[LIBRARY_SCOPE.MINE, LIBRARY_SCOPE.COMPANY].map((key) =>
    `<button type="button" role="tab" data-library-view="${key}" aria-selected="${key === now}">${LIBRARY_WORDS[key]}</button>`).join("")}</div>`;
}

function rowHtml(entry: LibraryEntry, state: LibraryState, types = 0): string {
  const refusal = manageRefusal(entry, { userId: page.owner, company: state.company });
  const type = entry.kind === LIBRARY_KIND.CATEGORY_TYPE;
  const item = (act: string, label: string, glyph: "sPlus" | "sEdit" | "sTrash", why = "") =>
    `<button type="button" role="menuitem" class="home-menu-item${act === "remove" ? " is-danger" : ""}" data-library-do="${act}" data-library-id="${esc(entry.id)}"${why ? ` aria-disabled="true" data-tip="${esc(why)}"` : ""}>${icon(glyph, 14)}<span>${label}</span></button>`;
  return `<div class="home-library-row${type ? " is-type" : ""}"><span class="home-library-name">${esc(entry.name)}</span>${types ? `<span class="home-library-count num">${types} ${types === 1 ? "type" : "types"}</span>` : ""}<button type="button" class="home-icon-btn" data-home-menu data-library-more="${esc(entry.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(entry.name)}" data-tip="More for ${esc(entry.name)}">${icon("sMore", 14)}</button><div class="home-menu" role="menu" aria-label="${esc(entry.name)}" hidden><span class="home-menu-glide" aria-hidden="true"><span class="home-menu-glide-bar"></span></span>${type ? "" : item("type", "Add Category Type", "sPlus")}${item("rename", "Rename", "sEdit", refusal)}<div class="home-menu-sep" role="separator"></div>${item("remove", "Remove", "sTrash", refusal)}</div></div>`;
}

/** The Categories, their Types under them, or why there are none. */
export function homeLibraryListHtml(state: LibraryState = stateNow(), checked = page.checked): string {
  const outline = outlineOf(state);
  if (!outline.length) {
    if (!checked) return "";
    return scopeOf(state) === LIBRARY_SCOPE.COMPANY
      ? homeEmptyStateHtml({ glyph: "sLibrary", line: "Nothing in the Company library yet", description: "Categories your team adds show here. Add one above.", pad: 48 })
      : homeEmptyStateHtml({ glyph: "sLibrary", line: "Your library is empty", description: "Name a Category in a template, or add one above.", pad: 48 });
  }
  return `<ul class="home-library-list" aria-label="${LIBRARY_WORDS[scopeOf(state)]}">${outline.map((category) =>
    `<li>${rowHtml(category, state, category.types.length)}${category.types.length ? `<ul class="home-library-list" aria-label="${esc(category.name)} Category Types">${category.types.map((each) => `<li>${rowHtml(each, state)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ul>`;
}

export function homeLibraryPageHtml(): string {
  if (!suiteState().userId) {
    return `<section class="home-card home-library is-signed-out">${homeEmptyStateHtml({ glyph: "sLibrary", line: "Sign in to use your library", description: "It holds the Categories you use in Survey, Walkthru and Plot.", action: { label: "Sign in", attr: "data-library-sign-in", glyph: null }, pad: 96 })}</section>`;
  }
  const state = stateNow();
  return `<section class="home-card home-library" aria-label="${LIBRARY_WORDS[scopeOf(state)]}">
    <div class="home-library-head"><h2 class="home-part-label">Categories</h2><button type="button" class="home-icon-btn" data-library-focus aria-label="Add Category" data-tip="Add Category">${icon("sPlus", 14)}</button></div>
    <form class="home-library-add" data-library-add><input class="home-dialog-field" data-kind="name" name="name" type="text" value="${esc(page.typed)}" placeholder="New Category, for example Camera" aria-label="New Category in ${LIBRARY_WORDS[scopeOf(state)]}" maxlength="120" autocomplete="off" spellcheck="false" /><button type="submit" class="p-btn is-primary"${page.typed.trim() ? "" : " disabled"}>Add</button></form>
    <div class="home-library-body" data-library-list>${homeLibraryListHtml(state)}</div>
  </section>`;
}

export type LibraryPageHooks = {
  /** Bind the ⋮ menus of rows drawn in place. */
  readonly bindRows: (root: ParentNode) => void;
  readonly signIn: () => void;
};

/** Draw what a change left different, and leave the field alone: it may be typed in. */
function redraw(): void {
  const list = document.querySelector<HTMLElement>("[data-library-list]");
  if (!list || !page.live) return;
  const state = stateNow();
  const open = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.libraryMore : undefined;
  list.innerHTML = homeLibraryListHtml(state);
  page.live.bindRows(list);
  const title = document.querySelector<HTMLElement>(".home-shell .landing-title");
  if (title) title.textContent = homeLibraryTitle();
  const line = document.querySelector<HTMLElement>(".home-head .home-count");
  if (line) line.innerHTML = homeLibraryCountHtml();
  const tabs = document.querySelector<HTMLElement>("[data-library-tabs]");
  if (tabs) tabs.innerHTML = homeLibraryTabsHtml(state);
  const field = document.querySelector<HTMLInputElement>("[data-library-add] input");
  field?.setAttribute("aria-label", `New Category in ${LIBRARY_WORDS[scopeOf(state)]}`);
  if (open) document.querySelector<HTMLElement>(`[data-library-more="${CSS.escape(open)}"]`)?.focus({ preventScroll: true });
}

/** The store of whoever is signed in; another account starts its own. */
function start(): void {
  const owner = suiteState().userId ?? null;
  if (page.owner === owner) return;
  page.owner = owner;
  page.store = null;
  page.checked = false;
  page.view = LIBRARY_SCOPE.MINE;
  page.typed = "";
  page.said = "";
  if (!owner) return;
  const store = libraryStoreFor({ client: suiteClient(), userId: owner, loadCompany });
  page.store = store;
  store.subscribe(() => {
    if (page.store !== store) return;
    const { error } = store.getState();
    if (error && error !== page.said) showHomeToast({ text: error, kind: "error" });
    page.said = error;
    redraw();
  });
  void store.ready().then(() => {
    if (page.store === store) redraw();
    return store.refresh();
  }).catch(() => undefined).finally(() => {
    if (page.store !== store) return;
    page.checked = true;
    redraw();
  });
}

function report(answer: LibraryAnswer | undefined): boolean {
  if (answer && !answer.ok && answer.reason) showHomeToast({ text: answer.reason, kind: "error" });
  return Boolean(answer?.ok);
}

async function act(what: string, entry: LibraryEntry, store: LibraryStore): Promise<void> {
  const category = entry.kind === LIBRARY_KIND.CATEGORY;
  if (what === "type") {
    const name = await homePrompt({ title: `New Category Type under “${entry.name}”`, label: "Category Type", value: "", placeholder: "PTZ", confirm: "Add" });
    if (name !== null) report(store.add({ kind: LIBRARY_KIND.CATEGORY_TYPE, name, parentId: entry.id, scope: scopeOf(store.getState()) }));
  } else if (what === "rename") {
    const name = await homePrompt({ title: `Rename “${entry.name}”`, label: category ? "Category" : "Category Type", value: entry.name, confirm: "Rename" });
    if (name !== null) report(store.rename(entry.id, name));
  } else if (what === "remove") {
    const yes = await homeConfirm({ title: `Remove “${entry.name}”?`, message: "Templates linked to it keep their Categories and checklists. Only the library entry goes.", confirm: "Remove", danger: true });
    if (yes) report(store.remove(entry.id));
  }
}

/** After each paint of the Library page: start its store and bind its controls. */
export function bindHomeLibraryPage(hooks: LibraryPageHooks): void {
  const root = document.querySelector<HTMLElement>(".home-main:has(.home-library)");
  if (!root) return;
  page.live = hooks;
  const was = page.owner;
  start();
  if (was !== page.owner) redraw();
  root.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const view = target?.closest<HTMLElement>("[data-library-view]")?.dataset.libraryView as LibraryScope | undefined;
    const button = target?.closest<HTMLElement>("[data-library-do]");
    if (view) {
      page.view = view;
      redraw();
      root.querySelector<HTMLElement>(`[data-library-view="${view}"]`)?.focus({ preventScroll: true });
    } else if (target?.closest("[data-library-focus]")) root.querySelector<HTMLInputElement>("[data-library-add] input")?.focus();
    else if (target?.closest("[data-library-sign-in]")) hooks.signIn();
    else if (button && page.store && button.getAttribute("aria-disabled") !== "true") {
      const entry = page.store.getState().entries.find((each) => each.id === button.dataset.libraryId);
      if (entry) void act(button.dataset.libraryDo ?? "", entry, page.store);
    }
  });
  const form = root.querySelector<HTMLFormElement>("[data-library-add]");
  const field = form?.querySelector<HTMLInputElement>("input");
  const add = form?.querySelector<HTMLButtonElement>("button");
  field?.addEventListener("input", () => {
    page.typed = field.value;
    if (add) add.disabled = !field.value.trim();
  });
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!field?.value.trim() || !page.store) return;
    if (!report(page.store.add({ kind: LIBRARY_KIND.CATEGORY, name: field.value, scope: scopeOf(page.store.getState()) }))) return;
    page.typed = "";
    field.value = "";
    if (add) add.disabled = true;
    field.focus();
  });
}
