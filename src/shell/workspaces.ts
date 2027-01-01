import { chromeState, setChromeState, type LeftPane } from "./chrome-state.ts";
import { barsSize, BARS_SIZES, setBarsSize, type BarsSize } from "./bottom-bars.ts";
import { propsFold, setPropsOpen } from "./props-fold.ts";

/**
 * Workspaces, as Survey's Toolbars card has them (Survey src/utils/workspaces.js): how the screen is
 * laid out, saved under a name and put back with one press. Plot keeps the tool bar's size, the left
 * rail's panel and the properties panel. Never anything in the job. Saved on this device.
 */

export const WORKSPACES_KEY = "plot.workspaces.v1";
export const WORKSPACE_NAME_MAX = 40;
export const WORKSPACES_MAX = 20;

export type WorkspaceLayout = { readonly bars: BarsSize; readonly leftPanel: LeftPane | null; readonly props: boolean };
export type Workspace = { readonly id: string; readonly name: string; readonly layout: WorkspaceLayout };

const PANES: readonly LeftPane[] = ["sheets", "search", "layers", "stencil", "schedules", "typicals", "closets", "links", "notes", "markups", "history"];

export function cleanWorkspaceName(name: string): string {
  return name.replace(/\s+/g, " ").trim().slice(0, WORKSPACE_NAME_MAX);
}

function readLayout(raw: unknown): WorkspaceLayout {
  const input = (raw && typeof raw === "object" ? raw : {}) as Partial<WorkspaceLayout>;
  return {
    bars: BARS_SIZES.find((size) => size === input.bars) ?? "small",
    leftPanel: PANES.find((pane) => pane === input.leftPanel) ?? null,
    props: input.props !== false,
  };
}

export function loadWorkspaces(): Workspace[] {
  let list: unknown;
  try {
    list = JSON.parse(localStorage.getItem(WORKSPACES_KEY) ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter((each): each is Workspace => Boolean(each) && typeof each === "object" && typeof each.id === "string")
    .map((each) => ({ id: each.id, name: cleanWorkspaceName(String(each.name ?? "")) || "Workspace", layout: readLayout(each.layout) }))
    .slice(0, WORKSPACES_MAX);
}

function keep(list: readonly Workspace[]): void {
  try {
    localStorage.setItem(WORKSPACES_KEY, JSON.stringify(list));
  } catch {
    // No storage: nothing is kept.
  }
}

/** What the screen looks like now. */
export function captureLayout(): WorkspaceLayout {
  return { bars: barsSize.get(), leftPanel: chromeState().leftPanel, props: propsFold.get().open };
}

/** Save the screen as it is now; the same name (any case) is replaced. */
export function saveWorkspace(name: string, layout: WorkspaceLayout = captureLayout()): Workspace | null {
  const clean = cleanWorkspaceName(name);
  if (!clean) return null;
  const list = loadWorkspaces();
  const same = list.find((each) => each.name.toLowerCase() === clean.toLowerCase());
  const entry: Workspace = { id: same?.id ?? `ws-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, name: clean, layout };
  keep(same ? list.map((each) => (each.id === entry.id ? entry : each)) : [...list, entry].slice(-WORKSPACES_MAX));
  return entry;
}

export function deleteWorkspace(id: string): void {
  keep(loadWorkspaces().filter((each) => each.id !== id));
}

/** Put a layout back through each setting's own setter. */
export function applyWorkspace(id: string): boolean {
  const found = loadWorkspaces().find((each) => each.id === id);
  if (!found) return false;
  const { bars, leftPanel, props } = found.layout;
  setBarsSize(bars);
  setPropsOpen(props);
  setChromeState({ leftPanel, leftPanelChosen: true, ...(leftPanel ? { lastLeftPanel: leftPanel } : {}) });
  return true;
}
