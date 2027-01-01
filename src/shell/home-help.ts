import { openHomeDialog } from "./home-dialog.ts";
import { PLOT_VERSION } from "./home.ts";

/**
 * Help & support, as Survey's (help/HelpSupportDialog.jsx, KAL-907 round 5
 * P15): a short start guide, what to do when a page is stuck with a Reload
 * button, the help links, and the version line; Keyboard shortcuts and Done
 * at the foot. Plot's own words.
 */
export const HELP_STEPS = [
  ["Start a drawing", "Choose New / Import, or drag a Visio, PDF or job file onto Home."],
  ["Place devices", "Pick a device on the left and click the floor plan. Esc puts you back on Select."],
  ["Lay out the Pages", "Each Page has its title block. Add one from the Pages panel."],
  ["Issue a set", "Issue prints every Page to one PDF, ready to send."],
  ["Bring in your team", "Share a drawing to a Kal Voe project so everyone works on the same job."],
] as const;

export const HELP_TIPS = [
  "If a page looks stuck, reload Plot.",
  "Can't sign in? Close other Plot tabs, then sign in again.",
] as const;

/** The same rows, words and order in Survey, Walkthru and Plot (KAL-1001 E28); only Docs opens each app's own. */
export const HELP_LINKS = [
  ["Docs", "How each part of Plot works", "https://kalvoe.com/docs/plot"],
  ["Questions and answers", "Answers to common questions", "https://survey.kalvoe.com/faq/"],
  ["Email us", "support@kalvoe.com", "mailto:support@kalvoe.com"],
  ["Service status", "Is everything up right now?", "https://survey.kalvoe.com/status/"],
  ["What's new", "Recent changes", "https://survey.kalvoe.com/whats-new/"],
  ["Privacy", "What we keep and why", "https://kalvoe.com/privacy"],
  ["Terms", "The terms of use", "https://kalvoe.com/terms"],
] as const;

export function helpBodyHtml(build: string): string {
  return `<div class="home-help-heading is-first">Getting started</div>
    <ol class="home-help-steps" data-help-steps>${HELP_STEPS.map(([title, text]) => `<li><strong>${title}.</strong> ${text}</li>`).join("")}</ol>
    <div class="home-help-heading">Something not working?</div>
    <ul class="home-help-tips">${HELP_TIPS.map((text) => `<li>${text}</li>`).join("")}</ul>
    <button type="button" class="home-dialog-btn home-help-reload" data-help-reload>Reload Plot</button>
    <div class="home-help-heading">More help</div>
    <div class="home-help-links">${HELP_LINKS.map(([label, note, href]) => `<a class="home-help-link" href="${href}"${href.startsWith("mailto:") ? "" : ' target="_blank" rel="noopener noreferrer"'}><span>${label}</span><small>${note}</small></a>`).join("")}</div>
    <div class="home-help-version" data-help-version>Plot ${PLOT_VERSION}, build ${build}</div>`;
}

export function openHomeHelp(input: { build: string; shortcuts: () => void }): void {
  const dialog = openHomeDialog({
    title: "Help & support",
    width: 420,
    className: "home-help",
    bodyHtml: helpBodyHtml(input.build),
    footerHtml: `<button type="button" class="home-dialog-btn" data-help-shortcuts>Keyboard shortcuts</button><button type="button" class="home-dialog-btn is-primary" data-help-done>Done</button>`,
  });
  dialog.card.querySelector("[data-help-done]")?.addEventListener("click", () => dialog.close());
  dialog.card.querySelector("[data-help-reload]")?.addEventListener("click", () => window.location.reload());
  dialog.card.querySelector("[data-help-shortcuts]")?.addEventListener("click", () => {
    dialog.close();
    input.shortcuts();
  });
}
