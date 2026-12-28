import {
  activeToolSet,
  cleanName,
  MAX_PRESETS,
  MAX_SET_NAME,
  MAX_TOOL_SETS,
  newId,
  QUICK_COLORS,
  printedPaint,
  quickColorsFor,
  withToolPaint,
  type PaintTool,
  type ToolPaint,
  type ToolPreset,
  type ToolSet,
  type ToolSettings,
} from "./tool-settings.ts";

/**
 * Tool sets: Walkthu's favorite-tools-store, as pure steps on Plot's tool
 * settings. A preset is a tool and its full paint; a set is a named list of
 * them; one set is active. Every step returns new settings or throws a
 * sentence he can act on.
 */

/** "Line · Red", "Cloud · 0.03 in": the tool, then what sets this one apart. */
export function presetLabel(toolLabel: string, paint: ToolPaint): string {
  const quick = [...QUICK_COLORS, ...(quickColorsFor("pen") ?? []), ...(quickColorsFor("highlighter") ?? [])].find((c) => c.value === paint.stroke.color)?.label;
  const dash = paint.stroke.dash.length > 0 ? " dashed" : "";
  const color = quick ?? "Custom color";
  return `${toolLabel} · ${color}${dash}`;
}

function signature(tool: PaintTool, paint: ToolPaint): string {
  return JSON.stringify({ tool, stroke: paint.stroke, background: paint.background ?? null });
}

function withActive(settings: ToolSettings, change: (set: ToolSet) => ToolSet): ToolSettings {
  const active = activeToolSet(settings);
  return { ...settings, toolSets: settings.toolSets.map((set) => (set.id === active.id ? change(set) : set)) };
}

function findSet(settings: ToolSettings, id: string): ToolSet {
  const set = settings.toolSets.find((item) => item.id === id);
  if (!set) throw new Error("That Tool set is gone");
  return set;
}

/** Save the tool as it is now into the active set. The same tool and paint twice is one preset. */
export function savePreset(settings: ToolSettings, tool: PaintTool, paint: ToolPaint, label: string): ToolSettings {
  const set = activeToolSet(settings);
  const kept = printedPaint(paint);
  if (set.presets.some((p) => signature(p.tool, p.paint) === signature(tool, kept))) {
    throw new Error(`${set.name} already has this tool`);
  }
  if (set.presets.length >= MAX_PRESETS) {
    throw new Error(`A Tool set holds ${MAX_PRESETS} tools. Remove one first.`);
  }
  const preset: ToolPreset = { id: newId("preset"), tool, label: cleanName(label) ?? tool, paint: kept };
  return withActive(settings, (s) => ({ ...s, presets: [...s.presets, preset] }));
}

export function removePreset(settings: ToolSettings, presetId: string): ToolSettings {
  return withActive(settings, (s) => ({ ...s, presets: s.presets.filter((p) => p.id !== presetId) }));
}

/** Picking a preset: its tool now draws with its paint (Walkthu arms tool and style together). */
export function usePreset(settings: ToolSettings, presetId: string): { settings: ToolSettings; tool: PaintTool } {
  const preset = activeToolSet(settings).presets.find((p) => p.id === presetId);
  if (!preset) throw new Error("That tool is gone from the set");
  return { settings: { ...settings, paint: { ...settings.paint, [preset.tool]: preset.paint } }, tool: preset.tool };
}

function roomForSet(settings: ToolSettings): void {
  if (settings.toolSets.length >= MAX_TOOL_SETS) {
    throw new Error(`You can keep ${MAX_TOOL_SETS} Tool sets. Delete one first.`);
  }
}

/** A new, empty set, named "Tool set 2" and so on, and made active. */
export function createToolSet(settings: ToolSettings, name?: string): ToolSettings {
  roomForSet(settings);
  const names = new Set(settings.toolSets.map((s) => s.name));
  let n = settings.toolSets.length + 1;
  while (names.has(`Tool set ${n}`)) n += 1;
  const set: ToolSet = { id: newId("tool-set"), name: cleanName(name) ?? `Tool set ${n}`, presets: [] };
  return { ...settings, toolSets: [...settings.toolSets, set], activeSetId: set.id };
}

/** Named as every copy in the suite: "Name (copy)", then "Name (copy 2)". The base is cut so the whole fits. */
function freeSetCopyName(name: string, taken: readonly string[]): string {
  const base = name.replace(/(?: \(copy(?: \d+)?\))+$/i, "") || name;
  const used = new Set(taken.map((each) => each.toLowerCase()));
  for (let n = 1; ; n++) {
    const end = n === 1 ? " (copy)" : ` (copy ${n})`;
    const each = `${base.slice(0, MAX_SET_NAME - end.length).trimEnd()}${end}`;
    if (!used.has(each.toLowerCase())) return each;
  }
}

export function duplicateToolSet(settings: ToolSettings, id: string): ToolSettings {
  roomForSet(settings);
  const source = findSet(settings, id);
  const copy: ToolSet = {
    id: newId("tool-set"),
    name: freeSetCopyName(source.name, settings.toolSets.map((s) => s.name)),
    presets: source.presets.map((p) => ({ ...p, id: newId("preset") })),
  };
  const at = settings.toolSets.indexOf(source) + 1;
  const toolSets = [...settings.toolSets.slice(0, at), copy, ...settings.toolSets.slice(at)];
  return { ...settings, toolSets, activeSetId: copy.id };
}

/** A blank name is refused; the set keeps the name it had. */
export function renameToolSet(settings: ToolSettings, id: string, name: string): ToolSettings {
  findSet(settings, id);
  const clean = cleanName(name);
  if (!clean) throw new Error("Type a name for the Tool set");
  return { ...settings, toolSets: settings.toolSets.map((s) => (s.id === id ? { ...s, name: clean } : s)) };
}

/** Move a set up (-1) or down (+1) the list. At either end it stays put. */
export function moveToolSet(settings: ToolSettings, id: string, step: -1 | 1): ToolSettings {
  const from = settings.toolSets.indexOf(findSet(settings, id));
  const to = from + step;
  if (to < 0 || to >= settings.toolSets.length) return settings;
  const toolSets = [...settings.toolSets];
  const [moved] = toolSets.splice(from, 1);
  toolSets.splice(to, 0, moved!);
  return { ...settings, toolSets };
}

/** The last set stays. Deleting the active one makes its neighbor active (Walkthu). */
export function deleteToolSet(settings: ToolSettings, id: string): ToolSettings {
  if (settings.toolSets.length <= 1) throw new Error("Keep at least one Tool set");
  const index = settings.toolSets.indexOf(findSet(settings, id));
  const toolSets = settings.toolSets.filter((s) => s.id !== id);
  const activeSetId = id === settings.activeSetId ? toolSets[Math.min(index, toolSets.length - 1)]!.id : settings.activeSetId;
  return { ...settings, toolSets, activeSetId };
}

export function switchToolSet(settings: ToolSettings, id: string): ToolSettings {
  return { ...settings, activeSetId: findSet(settings, id).id };
}
