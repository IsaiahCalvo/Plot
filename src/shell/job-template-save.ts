import { currentDocument, showStatus } from "./contracts.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";

/**
 * The file menu's "Save as job template…" dialog (job-templates.ts has the
 * New Project side). It sits on <body>, outside the desk's repaints, so a
 * render under it can't wipe what you typed.
 */

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function saveDialogHtml(name: string, error: string, busy: boolean): string {
  return `
    <div class="dialog create-dialog job-template-dialog" role="dialog" aria-modal="true" aria-labelledby="save-job-template-title">
      <h2 id="save-job-template-title">Save as job template</h2>
      <form data-job-template-form>
        <label>Job template name
          <input id="job-template-name" data-kind="file-name" value="${escapeHtml(name)}" autocomplete="off" ${error ? `aria-invalid="true" aria-describedby="job-template-error"` : ""} />
          ${error ? `<span class="field-error" id="job-template-error" role="alert">${escapeHtml(error)}</span>` : ""}
          <span class="field-hint">Keeps the Pages, title block, Template, Layers and settings. Leaves out Blocks, Pathways, floor plans and the site's details.</span>
        </label>
        <div class="dialog-actions">
          <button type="button" class="p-btn" data-job-template-cancel ${busy ? "disabled" : ""}>Cancel</button>
          <button type="submit" class="p-btn is-primary" ${busy ? `disabled aria-busy="true"` : ""}>Save</button>
        </div>
      </form>
    </div>`;
}

/** Saves the open job as a job template. `saved` runs after a save, so New Project reads the list again. */
export function openSaveJobTemplate(saved: () => void): void {
  const job = currentDocument.peek()?.() ?? null;
  if (!job) {
    showStatus.peek()?.("Open a Document first, then save it as a job template.", "error");
    return;
  }
  document.querySelector("[data-job-template-dialog]")?.remove();
  const backdrop = document.createElement("div");
  backdrop.className = "dialog-backdrop";
  backdrop.dataset.jobTemplateDialog = "";
  const paint = (name: string, error: string, busy: boolean): void => {
    backdrop.innerHTML = saveDialogHtml(name, error, busy);
    const field = backdrop.querySelector<HTMLInputElement>("#job-template-name");
    field?.focus();
    field?.select();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };
  const close = (): void => {
    backdrop.remove();
    document.removeEventListener("keydown", onKey, true);
  };
  backdrop.addEventListener("click", (event) => {
    const target = event.target as Element;
    if (target === backdrop || target.closest("[data-job-template-cancel]")) close();
  });
  backdrop.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = backdrop.querySelector<HTMLInputElement>("#job-template-name")?.value ?? "";
    const latest = currentDocument.peek()?.() ?? job;
    paint(name, "", true);
    void fetch("/api/job-templates/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, document: latest }) })
      .then(async (response) => {
        const reply = (await response.json()) as { name?: string; error?: string };
        if (!response.ok) throw new Error(reply.error ?? `The Plot server answered ${response.status}`);
        close();
        saved();
        showStatus.peek()?.(`Job template ${reply.name ?? name} is ready. Pick it in New Document, under Job templates.`, "ok");
      })
      .catch((error: unknown) => paint(name, failureWords("Plot can't save the job template.", error), false));
  });
  document.addEventListener("keydown", onKey, true);
  document.body.append(backdrop);
  paint(job.project.name, "", false);
}
