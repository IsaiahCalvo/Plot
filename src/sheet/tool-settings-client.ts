import { defaultToolSettings, parseToolSettings, type ToolSettings } from "../document/tool-settings.ts";

/**
 * His tool settings as the desk sees them: paint per tool and his Tool sets.
 * Loaded once from the local server (`/api/tool-settings`, a file in the jobs
 * root, or the demo's browser store) and written back after each change.
 * Without a server (a test page) they still work for the session.
 */

let current: ToolSettings = defaultToolSettings();
let loaded: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let lastError = "";
const listeners = new Set<() => void>();

export function toolSettings(): ToolSettings {
  return current;
}

export function onToolSettingsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The last save's failure, in words he can act on; empty when the last save worked. */
export function toolSettingsError(): string {
  return lastError;
}

function announce(): void {
  for (const listener of listeners) listener();
}

export function loadToolSettings(): Promise<void> {
  loaded ??= (async () => {
    try {
      const response = await fetch("/api/tool-settings");
      if (!response.ok) return;
      const body = (await response.json()) as { settings?: unknown };
      current = parseToolSettings(body.settings);
      announce();
    } catch {
      // No server: the defaults stand for this session.
    }
  })();
  return loaded;
}

/** Take the new settings now; write them a beat later, so a burst of picks is one write. */
export function setToolSettings(next: ToolSettings): void {
  current = next;
  announce();
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = undefined;
    void writeNow();
  }, 250);
}

/** Write any pending change now (tests and page unload). */
export async function flushToolSettings(): Promise<void> {
  if (saveTimer === undefined) return;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  await writeNow();
}

async function writeNow(): Promise<void> {
  try {
    const response = await fetch("/api/tool-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings: current }),
    });
    lastError = response.ok ? "" : "Plot can't save your tool settings";
  } catch {
    lastError = "";
  }
}

/** Tests start from a clean slate. */
export function resetToolSettingsForTest(next: ToolSettings = defaultToolSettings()): void {
  current = next;
  loaded = null;
  lastError = "";
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = undefined;
}
