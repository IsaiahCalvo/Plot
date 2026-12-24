import { barsSize, toggleBarsCompact, toggleBarsShown } from "./bottom-bars.ts";
import { plotBuild } from "./build-id.ts";
import { chromeState, setChromeState } from "./chrome-state.ts";
import { reducedMotion } from "./dialog-fade.ts";
import { accountView, type AccountView } from "./head-menus.ts";
import { accountInitials, accountMenuHtml, accountMenuState, accountName, avatarFill } from "./home.ts";
import { icon } from "./icons.ts";
import { keyText } from "./keymap.ts";
import { slot } from "./paint-slots.ts";
import { renderSaveStateHtml } from "./title-bar.ts";
import { tipAttrs } from "./tooltip.ts";
import { applyWorkspace, deleteWorkspace, loadWorkspaces, saveWorkspace, WORKSPACE_NAME_MAX } from "./workspaces.ts";
import { keepFlipStartOnScreen, measureRailFlipBoxes, railFootFlipFrames, RAIL_FOOT_FLIP_EASE, RAIL_FOOT_FLIP_MS } from "../vendor/survey-feel/sidebar/railFootFlip.js";

/**
 * The foot of the left rail, as Survey's (PDFSidebar.jsx) and Walkthru's (floor-rail-foot.tsx) have it
 * (KAL-999): Toolbars and Keyboard shortcuts, then, under a line, History and your picture with the save
 * dot on it. With a panel open, History and the picture sit in one band across the rail and the panel
 * (rail-foot.css), and glide there and back.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function switchHtml(name: "shown" | "compact", label: string, sub: string, on: boolean, hidden = false): string {
  return `<button type="button" class="toolbars-switch" role="switch" data-toolbars-switch="${name}" aria-checked="${on}" ${hidden ? "hidden" : ""}><span class="toolbars-text"><span>${label}</span><span class="toolbars-sub">${sub}</span></span><span class="toolbars-knob" aria-hidden="true"></span></button>`;
}

let applied: string | null = null;

function workspacesHtml(): string {
  const list = loadWorkspaces();
  const rows = list
    .map(
      (each) => `<div class="toolbars-workspace" role="listitem"><button type="button" class="toolbars-workspace-row" data-workspace-apply="${esc(each.id)}"><span>${esc(each.name)}</span>${applied === each.id ? icon("check", 14) : ""}</button><button type="button" class="toolbars-workspace-delete" data-workspace-delete="${esc(each.id)}" aria-label="Delete workspace ${esc(each.name)}">${icon("x", 12)}</button></div>`,
    )
    .join("");
  return `<div class="toolbars-section">Workspaces</div>
    ${list.length ? `<div role="list">${rows}</div>` : `<p class="toolbars-hint">Save how your screen is laid out, then switch back with one press.</p>`}
    <form class="toolbars-save" data-workspace-form><input type="text" data-kind="name" maxlength="${WORKSPACE_NAME_MAX}" placeholder="Name this layout" aria-label="Workspace name" data-workspace-name autocomplete="off"><button type="submit" data-workspace-save disabled>Save</button></form>`;
}

/** Survey's Toolbars card (ToolbarsMenu.jsx): show or hide the tool bar, make it compact, and Workspaces. */
export function toolbarsMenuHtml(): string {
  const open = chromeState().flyout === "bars";
  const size = barsSize.get();
  const hidden = size === "hidden";
  return `<button type="button" class="rail-btn" data-flyout="bars" data-rail-flip="toolbars" aria-expanded="${open}" aria-haspopup="dialog" ${tipAttrs("Show or hide toolbars", null, "right").replace(/aria-label="[^"]*"/, 'aria-label="Toolbars"')}>${icon("toolbars", 18)}</button>
      <div class="popover flyout toolbars-card" role="dialog" aria-label="Toolbars" data-toolbars-card ${open ? "" : "hidden"}>
        <div class="toolbars-title">Toolbars</div>
        <div class="toolbars-switches">
          ${switchHtml("shown", "Tool bar", "All drawing tools and their settings", !hidden)}
          ${switchHtml("compact", "Compact tool bar", "A shorter bar with smaller buttons", size === "small", hidden)}
          <p class="toolbars-hint" data-toolbars-hint ${hidden ? "" : "hidden"}>Keys and the right-click menu still work.</p>
        </div>
        <div class="toolbars-workspaces" data-toolbars-workspaces>${workspacesHtml()}</div>
      </div>`;
}

/** Your picture, the same as on Home; a press opens the account menu there (main.ts bindAccountMenu). */
export function railAccountHtml(view: AccountView = accountView()): string {
  const name = accountName({ email: view.email, name: view.name ?? "", online: true });
  const open = accountMenuState().open;
  const profile = { userId: view.userId ?? null, email: view.email, name: view.name ?? "", online: true };
  return `<div class="home-profile rail-profile${open ? " is-open" : ""}" data-home-profile><button type="button" class="rail-picture" data-home-profile-chip aria-haspopup="menu" aria-expanded="${open}" aria-label="Account menu" data-tip="${esc(view.email || name)}" data-tip-side="right" style="background-color:${avatarFill(view.userId || view.email || name)}">${esc(accountInitials(name))}</button>${open ? `<div class="home-profile-scrim" data-home-profile-scrim aria-hidden="true"></div>${accountMenuHtml(profile, plotBuild(), true)}` : ""}</div>`;
}

export function railFootHtml(): string {
  const history = chromeState().leftPanel === "history";
  return `<div class="icon-rail-foot">
        <div class="rail-toolbars">${slot("rail-toolbars", toolbarsMenuHtml())}</div>
        <button type="button" class="rail-btn" data-open-shortcuts data-rail-flip="shortcuts" ${tipAttrs("Keyboard shortcuts", keyText("shortcuts"), "right")}>${icon("sKeyboard", 18)}</button>
      </div>
      <div class="rail-account">
        <span class="rail-history-holder" data-rail-flip="history"><button type="button" class="rail-btn rail-history" data-left-panel="history" aria-pressed="${history}" ${tipAttrs("History", null, "right")}><span class="rail-history-plate">${icon("history", 16)}</span></button></span>
        <span class="head-face" data-rail-face data-rail-flip="picture">${slot("head-account", railAccountHtml())}${renderSaveStateHtml()}</span>
      </div>`;
}

/** The card's switches follow the bars wherever they were changed (a workspace, another press). */
export function syncToolbarsCard(root: ParentNode = document): void {
  const size = barsSize.get();
  const hidden = size === "hidden";
  root.querySelector('[data-toolbars-switch="shown"]')?.setAttribute("aria-checked", String(!hidden));
  const compact = root.querySelector<HTMLElement>('[data-toolbars-switch="compact"]');
  compact?.setAttribute("aria-checked", String(size === "small"));
  if (compact) compact.hidden = hidden;
  const hint = root.querySelector<HTMLElement>("[data-toolbars-hint]");
  if (hint) hint.hidden = !hidden;
}

function redrawWorkspaces(card: Element): void {
  const host = card.querySelector("[data-toolbars-workspaces]");
  if (host) host.innerHTML = workspacesHtml();
}

/** Once, from bindChrome: the card's switches and Workspaces. `apply` draws the chrome as it stands now. */
export function installToolbarsCard(apply: () => void): void {
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const card = target?.closest("[data-toolbars-card]");
    if (!target || !card) return;
    const flip = target.closest<HTMLElement>("[data-toolbars-switch]");
    const row = target.closest<HTMLElement>("[data-workspace-apply]");
    const gone = target.closest<HTMLElement>("[data-workspace-delete]");
    if (flip) {
      if (flip.dataset.toolbarsSwitch === "shown") toggleBarsShown();
      else toggleBarsCompact();
    } else if (row) {
      const id = row.dataset.workspaceApply ?? "";
      if (!applyWorkspace(id)) return;
      applied = id;
      redrawWorkspaces(card);
      apply();
      card.querySelector<HTMLElement>(`[data-workspace-apply="${id}"]`)?.focus({ preventScroll: true });
    } else if (gone) {
      deleteWorkspace(gone.dataset.workspaceDelete ?? "");
      redrawWorkspaces(card);
      card.querySelector<HTMLElement>("[data-workspace-name]")?.focus({ preventScroll: true });
    }
  });
  document.addEventListener("input", (event) => {
    const field = event.target instanceof HTMLInputElement && event.target.matches("[data-workspace-name]") ? event.target : null;
    const save = field?.form?.querySelector<HTMLButtonElement>("[data-workspace-save]");
    if (field && save) save.disabled = field.value.trim() === "";
  });
  document.addEventListener("submit", (event) => {
    const form = event.target instanceof HTMLFormElement && event.target.matches("[data-workspace-form]") ? event.target : null;
    if (!form) return;
    event.preventDefault();
    const card = form.closest("[data-toolbars-card]");
    const entry = saveWorkspace(form.querySelector<HTMLInputElement>("[data-workspace-name]")?.value ?? "");
    if (!entry || !card) return;
    applied = entry.id;
    redrawWorkspaces(card);
    card.querySelector<HTMLElement>("[data-workspace-name]")?.focus({ preventScroll: true });
  });
  // Escape gives the focus back to the Toolbars button, as Survey's card does.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || chromeState().flyout !== "bars") return;
    event.preventDefault();
    event.stopPropagation();
    setChromeState({ flyout: null });
    apply();
    document.querySelector<HTMLElement>('[data-flyout="bars"]')?.focus({ preventScroll: true });
  }, true);
}

/**
 * Around the change that opens or shuts the left panel: where each thing at the foot stood, then the glide
 * to where it stands now (Survey's RailFootFlip, its own numbers).
 */
export function glideRailFoot(frame: ParentNode): () => void {
  const rail = frame.querySelector<HTMLElement>(".icon-rail");
  if (!rail || reducedMotion()) return () => undefined;
  const was = measureRailFlipBoxes(rail);
  if (!was.size) return () => undefined;
  return () => {
    const now = measureRailFlipBoxes(rail);
    rail.querySelectorAll<HTMLElement>("[data-rail-flip]").forEach((node) => {
      const key = node.dataset.railFlip ?? "";
      const frames = keepFlipStartOnScreen(railFootFlipFrames(was.get(key), now.get(key)), now.get(key));
      if (frames) node.animate(frames, { duration: RAIL_FOOT_FLIP_MS, easing: RAIL_FOOT_FLIP_EASE });
    });
  };
}
