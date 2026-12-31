import { EXPORT_MARK_MODES, parsePageList, type ExportMarkMode, type ExportPageChoice } from "../document/export-pages.ts";
import type { PrintScope } from "../document/print.ts";
import { homeDialogEsc as esc, openHomeDialog } from "./home-dialog.ts";
import { icon } from "./icons.ts";
import { plainLoadWords } from "./load-failure.ts";

/**
 * Survey's Export PDF dialog (components/ExportPdfDialog.jsx, KAL-1001 E51,
 * E55), with the choices that fit Plot: how the marks go out and which pages.
 * Share's Export PDF…, Export PowerPoint and Print… each open it under their
 * own name. It stays up while the pages are drawn, saying which one, and says
 * a failure inside itself.
 */
export type ExportKind = "pdf" | "pptx" | "print";

export type ExportInfo = {
  /** Pages in the whole set's PDF, attached PDFs too. */
  readonly numPages: number;
  /** The open page's place in it; null for a draft or with no page open. */
  readonly currentPage: number | null;
  /** The pages with marks, read from the plans, so it comes a moment later. */
  readonly marked: Promise<readonly number[]>;
};

export type ExportChoice = { readonly mode: ExportMarkMode; readonly scope: PrintScope };

const KINDS: { readonly [kind in ExportKind]: { readonly title: string; readonly go: string; readonly icon: "filePdf" | "powerPoint" | "print"; readonly busy: string } } = {
  pdf: { title: "Export PDF", go: "Export", icon: "filePdf", busy: "Preparing export…" },
  pptx: { title: "Export PowerPoint", go: "Export", icon: "powerPoint", busy: "Preparing export…" },
  print: { title: "Print", go: "Print", icon: "print", busy: "Preparing to print…" },
};

/** What the foot says will be made: "3 pages · marks burned in". */
export function exportSummary(pages: number, mode: ExportMarkMode): string {
  const words = [pages ? `${pages} page${pages === 1 ? "" : "s"}` : "", mode === "plain" ? "no marks" : "marks burned in"].filter(Boolean).join(" · ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The pages a choice stands for, or why it can't go out. */
export function exportScope(choice: ExportPageChoice, custom: string, info: { readonly numPages: number; readonly currentPage: number | null; readonly marked: readonly number[] }): PrintScope | { readonly error: string } {
  if (choice === "current") return info.currentPage ? { kind: "pages", pages: [info.currentPage] } : { error: "This page is a draft, so it is not in the set." };
  if (choice === "marked") return info.marked.length ? { kind: "pages", pages: info.marked } : { error: "No page has marks yet." };
  if (choice === "custom") {
    const list = parsePageList(custom, info.numPages);
    return "error" in list ? list : { kind: "pages", pages: list.pages };
  }
  return { kind: "all" };
}

function previewHtml(mode: ExportMarkMode): string {
  const marks = mode === "plain" ? "" : `<rect x="22" y="25" width="18" height="8" rx="1" class="xpdf-preview-mark"/><circle cx="42" cy="13" r="4.5" class="xpdf-preview-mark"/>`;
  return `<svg class="xpdf-preview" viewBox="0 0 64 48" aria-hidden="true" focusable="false"><rect x="14" y="3" width="36" height="42" rx="2" class="xpdf-preview-page"/><path d="M19 12h20M19 17h26M19 22h14M19 36h22M19 40h16" class="xpdf-preview-lines"/>${marks}</svg>`;
}

const modeDetail = (mode: ExportMarkMode, kind: ExportKind): string => {
  const short = kind === "pptx" && mode === "flattened" ? "Marks are burned into the slides." : EXPORT_MARK_MODES.find((item) => item.id === mode)!.short;
  return `${previewHtml(mode)}<p>${short}</p>`;
};

export function exportPdfBodyHtml(kind: ExportKind, info: Pick<ExportInfo, "numPages" | "currentPage">): string {
  const row = (id: ExportPageChoice, label: string, detail: string, count: number | null, off = false): string =>
    `<button type="button" role="radio" class="xpdf-page${id === "all" ? " is-on" : ""}" data-xpdf-pages="${id}" aria-checked="${id === "all"}" tabindex="${id === "all" ? 0 : -1}" ${off ? "disabled" : ""}><span class="xpdf-radio" aria-hidden="true"></span><span class="xpdf-page-label">${label}</span>${detail ? `<span class="xpdf-page-detail">${detail}</span>` : ""}<span class="xpdf-page-count" data-xpdf-count${count === null ? " hidden" : ""}>${count ?? ""}</span></button>`;
  return `<div class="xpdf-section">
      <span class="xpdf-label" id="xpdf-marks">Marks</span>
      <div class="p-seg" role="group" aria-labelledby="xpdf-marks">${EXPORT_MARK_MODES.map((mode, index) => `<button type="button" class="p-seg-btn" data-xpdf-mode="${mode.id}" aria-pressed="${index === 0}" aria-label="${mode.label}. ${mode.short}">${mode.label}</button>`).join("")}</div>
      <div class="xpdf-mode-detail" data-xpdf-detail>${modeDetail("flattened", kind)}</div>
    </div>
    <div class="xpdf-section">
      <span class="xpdf-label" id="xpdf-pages">Pages</span>
      <div class="xpdf-pages" role="radiogroup" aria-labelledby="xpdf-pages">
        ${row("all", "All pages", "", info.numPages)}
        ${row("current", "This page", info.currentPage ? `Page ${info.currentPage}` : "Not in the set", info.currentPage ? 1 : null, !info.currentPage)}
        ${row("marked", "Pages with marks", "", null)}
        ${row("custom", "Choose pages", "", null)}
      </div>
      <div class="xpdf-custom" data-xpdf-custom hidden><input class="home-dialog-field" data-kind="page-range" aria-label="Pages to export" placeholder="${info.numPages > 3 ? `Like 1-3, ${info.numPages}` : "Like 1-2"}" autocomplete="off" spellcheck="false" aria-describedby="xpdf-help" /><p class="xpdf-help" id="xpdf-help" data-xpdf-help>Pages and ranges, split by commas.</p></div>
    </div>
    <p class="xpdf-error" role="alert" data-xpdf-error hidden></p>`;
}

export type ExportChoices = {
  /** The pages that will go out, when that is known. */
  count(): number;
  mode(): ExportMarkMode;
  /** The choice in a few words, for a row that folds it away. */
  words(): string;
  /** The pages to print; throws the words to show when the choice can't go out. */
  choice(): Promise<ExportChoice>;
  /** PowerPoint's slides and the PDF say it differently. */
  forKind(kind: ExportKind): void;
  /** Puts the keys on the page field; false when it is not the choice. */
  focusField(): boolean;
};

/** Which marks and which pages, wherever a PDF or PowerPoint is made: this dialog and the save windows (KAL-1076). `changed` runs after each change. */
export function mountExportChoices(host: HTMLElement, kind: ExportKind, info: ExportInfo, { changed, enter }: { readonly changed: () => void; readonly enter?: () => void }): ExportChoices {
  host.innerHTML = exportPdfBodyHtml(kind, info);
  const get = <T extends HTMLElement>(selector: string): T => host.querySelector<T>(selector)!;
  const rows = [...host.querySelectorAll<HTMLButtonElement>("[data-xpdf-pages]")];
  const customBox = get("[data-xpdf-custom]");
  const field = customBox.querySelector("input")!;
  const help = get("[data-xpdf-help]");
  let mode: ExportMarkMode = "flattened";
  let pages: ExportPageChoice = "all";
  let marked: readonly number[] | null = null;

  const facts = () => ({ numPages: info.numPages, currentPage: info.currentPage, marked: marked ?? [] });
  const typed = () => pages === "custom" && field.value.trim() ? parsePageList(field.value, info.numPages) : null;
  const paint = (): void => {
    const list = typed();
    help.textContent = !list ? "Pages and ranges, split by commas." : "error" in list ? list.error : `${list.pages.length} page${list.pages.length === 1 ? "" : "s"}`;
    help.classList.toggle("is-error", Boolean(list && "error" in list));
    changed();
  };
  const pick = (row: HTMLButtonElement): void => {
    pages = row.dataset.xpdfPages as ExportPageChoice;
    for (const one of rows) {
      const on = one === row;
      one.classList.toggle("is-on", on);
      one.setAttribute("aria-checked", String(on));
      one.tabIndex = on ? 0 : -1;
    }
    customBox.hidden = pages !== "custom";
    paint();
  };
  const forKind = (next: ExportKind): void => {
    kind = next;
    get("[data-xpdf-detail]").innerHTML = modeDetail(mode, kind);
  };

  host.addEventListener("click", (event) => {
    const from = event.target instanceof Element ? event.target : null;
    const seg = from?.closest<HTMLElement>("[data-xpdf-mode]");
    if (seg) {
      mode = seg.dataset.xpdfMode as ExportMarkMode;
      host.querySelectorAll<HTMLElement>("[data-xpdf-mode]").forEach((one) => one.setAttribute("aria-pressed", String(one === seg)));
      forKind(kind);
      paint();
    }
    const row = from?.closest<HTMLButtonElement>("[data-xpdf-pages]");
    if (row && !row.disabled) {
      pick(row);
      if (pages === "custom") field.focus();
    }
  });
  // One Tab stop for the list; the arrows move the choice, as a radio list does.
  get(".xpdf-pages").addEventListener("keydown", (event) => {
    const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const live = rows.filter((row) => !row.disabled);
    const next = live[(live.findIndex((row) => row.dataset.xpdfPages === pages) + step + live.length) % live.length]!;
    pick(next);
    next.focus();
  });
  field.addEventListener("input", paint);
  field.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    enter?.();
  });
  void info.marked.then((list) => {
    marked = list;
    const row = rows.find((one) => one.dataset.xpdfPages === "marked")!;
    const count = row.querySelector<HTMLElement>("[data-xpdf-count]")!;
    count.textContent = String(list.length);
    count.hidden = false;
    row.disabled = list.length === 0;
    if (list.length === 0 && pages === "marked") pick(rows[0]!);
    else paint();
  }).catch(() => undefined);

  return {
    count: () => {
      const list = typed();
      return pages === "all" ? info.numPages : pages === "current" ? 1 : pages === "marked" ? marked?.length ?? 0 : list && "pages" in list ? list.pages.length : 0;
    },
    mode: () => mode,
    words: () => {
      const custom = field.value.trim();
      const which = pages === "current" ? "This page" : pages === "marked" ? "Pages with marks" : pages === "custom" ? custom ? `Pages ${custom}` : "Choose pages" : "All pages";
      return `${which}, ${mode === "plain" ? "no marks" : "marks burned in"}`;
    },
    choice: async () => {
      if (pages === "marked") marked = await info.marked;
      const scope = exportScope(pages, field.value, facts());
      if ("error" in scope) throw new Error(scope.error);
      return { mode, scope };
    },
    forKind,
    focusField: () => {
      if (pages !== "custom") return false;
      field.focus({ preventScroll: true });
      return true;
    },
  };
}

/** `run` makes and hands over the file; it throws the words to show when it can't. */
export function openExportPdfDialog(input: {
  readonly kind: ExportKind;
  readonly fileName: string;
  readonly info: ExportInfo;
  readonly run: (choice: ExportChoice, say: (words: string) => Promise<void>) => Promise<void>;
}): void {
  if (document.querySelector(".home-dialog-scrim:not(.is-leaving) .xpdf")) return;
  const { kind, info } = input;
  const words = KINDS[kind];
  const dialog = openHomeDialog({
    title: words.title,
    message: input.fileName,
    width: 560,
    className: "xpdf",
    bodyHtml: " ",
    footerHtml: `<span class="xpdf-summary" role="status" data-xpdf-summary></span><button type="button" class="home-dialog-btn" data-xpdf-cancel>Cancel</button><button type="button" class="home-dialog-btn is-primary" data-xpdf-go autofocus>${icon(kind === "print" ? "print" : "fileDown", 14)}<span>${words.go}</span></button>`,
  });
  const { card } = dialog;
  card.querySelector(".home-dialog-head")!.insertAdjacentHTML("afterbegin", `<span class="xpdf-head-icon" aria-hidden="true">${icon(words.icon, 18)}</span>`);
  const get = <T extends HTMLElement>(selector: string): T => card.querySelector<T>(selector)!;
  const summary = get("[data-xpdf-summary]");
  const cancel = get<HTMLButtonElement>("[data-xpdf-cancel]");
  const go = get<HTMLButtonElement>("[data-xpdf-go]");
  let busy = false;

  const complain = (text: string): void => {
    const wrong = get("[data-xpdf-error]");
    wrong.textContent = text;
    wrong.hidden = !text;
  };
  const paint = (): void => {
    if (!busy) summary.textContent = exportSummary(choices.count(), choices.mode());
  };
  const choices = mountExportChoices(get(".home-dialog-body"), kind, info, {
    changed: () => {
      complain("");
      paint();
    },
    enter: () => void start(),
  });
  const setBusy = (on: boolean, says = ""): void => {
    busy = on;
    dialog.hold(on);
    card.setAttribute("aria-busy", String(on));
    get(".home-dialog-body").inert = on;
    cancel.disabled = on;
    go.disabled = on;
    summary.innerHTML = on ? `<span class="home-spinner" aria-hidden="true"></span><span data-xpdf-says>${esc(says)}</span>` : "";
    if (on) {
      // The pressed button is off now: the card keeps the keys, so Tab and Escape still belong to it.
      card.tabIndex = -1;
      card.focus({ preventScroll: true });
    } else paint();
  };
  const start = async (): Promise<void> => {
    if (busy) return;
    complain("");
    setBusy(true, words.busy);
    try {
      await input.run(await choices.choice(), async (text) => {
        const line = summary.querySelector("[data-xpdf-says]");
        if (line) line.textContent = text;
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      });
      dialog.hold(false);
      dialog.close();
    } catch (error) {
      setBusy(false);
      complain(error instanceof Error && error.message ? plainLoadWords(error.message) : "Export failed.");
      if (!choices.focusField()) go.focus({ preventScroll: true });
    }
  };
  cancel.addEventListener("click", () => dialog.close());
  go.addEventListener("click", () => void start());
  paint();
}
