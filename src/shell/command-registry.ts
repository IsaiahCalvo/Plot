import type { DeskTool } from "../sheet/draw-ui.ts";
import { armTool, cameraApi, setSnap, statusFacts } from "./contracts.ts";
import { applyZoomChoice } from "./zoom-control.ts";
import { chromeState, openLeftPanel, setChromeState, type LeftPane } from "./chrome-state.ts";
import type { IconName } from "./icons.ts";
import { MARKER_KEY, TOOL_FACTS, ZOOM_EXTENTS_ALIAS, ZOOM_PREVIOUS_ALIAS } from "./tool-labels.ts";
import { keyText } from "./keymap.ts";
import { placeCommands, settingCommands } from "./setting-commands.ts";
import type { FoundCommand } from "./find-commands.ts";
import { toggleObjectTrack, togglePolarTrack, toggleOrtho } from "./tracking-toggles.ts";
import { plansOutOfFloorOrder } from "../document/sheet-actions.ts";
import { sheetHost } from "../sheet/sheet-manage.ts";
import { armFrom, armMidBetween, armPointFilter, armSnapOverride, armTempTrack, armTracking, FROM_POINT, MID_BETWEEN, POINT_FILTERS, SNAP_OVERRIDES, TEMP_TRACK, TRACKING } from "../sheet/snap-override.ts";
import { numberPlansByFloor } from "../sheet/sheet-menu.ts";
import { toggleFullScreen } from "./full-screen.ts";
import { recentBoost, rememberCommand } from "./command-history.ts";
import { setMode } from "../sheet/edit-state.ts";
import { startDimensionKind, startDimensionRun, startMeasure } from "../sheet/dimension-run.ts";

/**
 * Every action the command line can run. Tools arm through the `armTool` slot;
 * verbs click the one bound element `main.ts` or `desk.ts` already listens to,
 * so the command line never grows a second copy of any behavior.
 */
export type Command = {
  id: string;
  label: string;
  icon: IconName;
  key?: string | null;
  /** AutoCAD's typed name, an exact match like the key: RO, CO, PL, DIM. */
  alias?: string | null;
  /** More AutoCAD names that run it the same way: RECTANG for Rectangle. */
  aliases?: readonly string[];
  /** Extra words that should find it: "rec" finds Rectangle anyway; "pdf" finds Issue. */
  words?: string;
  run: () => void;
  enabled?: () => boolean;
};

function clickable(selector: string): HTMLElement | null {
  if (typeof document === "undefined") {
    return null;
  }
  const node = document.querySelector<HTMLElement>(selector);
  return node && !(node as HTMLButtonElement).disabled ? node : null;
}

function forward(id: string, label: string, icon: IconName, selector: string, extra: Partial<Command> = {}): Command {
  return {
    id,
    label,
    icon,
    run: () => clickable(selector)?.click(),
    enabled: () => clickable(selector) !== null,
    ...extra,
  };
}

function panel(pane: LeftPane, label: string, icon: IconName, key?: string, more = ""): Command {
  return { id: `panel:${pane}`, label: `${label} panel`, icon, key, words: `show open panel ${more}`.trim(), run: () => openLeftPanel(pane) };
}

function toolCommands(): Command[] {
  return (Object.keys(TOOL_FACTS) as DeskTool[]).filter((tool) => tool !== "freehand").map((tool) => ({
    id: `tool:${tool}`,
    label: TOOL_FACTS[tool].label,
    icon: TOOL_FACTS[tool].icon,
    key: TOOL_FACTS[tool].key ?? TOOL_FACTS[tool].alias ?? null,
    alias: TOOL_FACTS[tool].alias ?? null,
    ...(tool === "rectangle" ? { aliases: ["RECTANG"] } : {}),
    words: tool === "cropplan" ? "xclip clip pdfclip imageclip boundary floor plan underlay title block" : tool === "cloud" ? "revision markup" : tool === "text" ? "note label" : tool === "callout" ? "leader mleader qleader note" : tool === "rectangle" ? "box rec" : tool === "opening" ? "op door window" : tool === "zone" ? "z room area zone" : tool === "divider" ? "dv split room open office zone location" : tool === "matchline" ? "ml match line continue next sheet page" : tool === "wall" ? "w partition" : tool === "pathway" ? "pw cable route home run conduit j-hook hook tray" : tool === "ttr" ? "circle tangent tan tan radius" : tool === "ttt" ? "circle tangent tan tan tan inscribed" : tool === "hatch" ? "bhatch fill pattern bucket poche" : tool === "stamp" ? "draft review approved preset rubber stamp" : tool === "sticky" ? "sticky note comment" : tool === "hyperlink" ? "link url website web address page area" : tool === "pen" ? "freehand ink sketch" : tool === "erase" ? "erase rubber" : tool === "highlighter" ? "highlight marker yellow mark done checked" : tool === "patharray" ? "measure divide along path blocks devices speakers strobes corridor spacing" : "",
    run: () => armTool.peek()?.(tool),
    enabled: () => armTool.peek() !== null,
  }));
}

/**
 * Commands other modules add. `var`, not `const`: some of those modules sit in an
 * import cycle with this file and register while it is still loading, and a
 * `const` would throw there ("Cannot access 'extra' before initialization").
 */
// eslint-disable-next-line no-var
var extra: Command[] | undefined;

/** The job's own things by name (find-commands.ts): Devices by tag, closets by name. `main.ts` provides it. */
let finder: ((query: string) => FoundCommand[]) | null = null;
/** What the finder last offered, so a click on its row can run it. */
let found: Command[] = [];

export function registerFinder(find: (query: string) => FoundCommand[]): void {
  finder = find;
}

/** `main.ts` adds the few verbs only it can run (title block, select all). */
export function registerCommand(command: Command): void {
  const list = (extra ??= []);
  const at = list.findIndex((item) => item.id === command.id);
  if (at >= 0) {
    list.splice(at, 1, command);
  } else {
    list.push(command);
  }
}

function nextStepCommand(): Command[] {
  const button = clickable(".pp-next-btn");
  const words = button?.textContent?.replace(/\s+/g, " ").trim();
  if (!button || !words) return [];
  return [{ id: "next-step", label: `Next: ${words}`, icon: "enter", alias: "next", words: "next step what now do", run: () => clickable(".pp-next-btn")?.click() }];
}

export function allCommands(): Command[] {
  const zoom = (label: string, run: () => void, key?: string, more?: { alias: string; words: string }): Command => ({
    id: `zoom:${label}`,
    label,
    icon: "search",
    key: key ?? more?.alias,
    alias: more?.alias ?? null,
    words: `zoom view ${more?.words ?? ""}`.trim(),
    run,
    enabled: () => cameraApi.peek() !== null,
  });
  return [
    ...toolCommands(),
    // AutoCAD's MEASURE (ME) with a Block: Path array by spacing.
    { id: "tool:patharray-measure", label: "Path array by spacing", icon: "pathArray", key: "ME", alias: "ME", words: "measure along path every spacing", run: () => { setMode("patharray", "spacing"); armTool.peek()?.("patharray"); }, enabled: () => armTool.peek() !== null },
    // AutoCAD's DIMCONTINUE and DIMBASELINE: Dimension in Chained or Baseline, from the picked Dimension.
    { id: "tool:dimension-chained", label: "Chained dimension", icon: "dimension", key: "DCO", alias: "DIMCONTINUE", words: "continue chain string dimension", run: () => startDimensionRun("chained"), enabled: () => armTool.peek() !== null },
    // AutoCAD's DIMANGULAR, DIMRADIUS and DIMDIAMETER: the Dimension command set to that kind.
    { id: "tool:dimension-angular", label: "Angle dimension", icon: "dimension", key: "DAN", alias: "DIMANGULAR", words: "angular angle degrees dimension", run: () => startDimensionKind("angle"), enabled: () => armTool.peek() !== null },
    { id: "tool:dimension-radius", label: "Radius dimension", icon: "dimension", key: "DRA", alias: "DIMRADIUS", words: "radius circle arc dimension", run: () => startDimensionKind("radius"), enabled: () => armTool.peek() !== null },
    { id: "tool:dimension-diameter", label: "Diameter dimension", icon: "dimension", key: "DDI", alias: "DIMDIAMETER", words: "diameter circle arc dimension", run: () => startDimensionKind("diameter"), enabled: () => armTool.peek() !== null },
    { id: "tool:dimension-baseline", label: "Baseline dimension", icon: "dimension", key: "DBA", alias: "DIMBASELINE", words: "baseline stacked dimension from first point", run: () => startDimensionRun("baseline"), enabled: () => armTool.peek() !== null },
    { id: "measure:length", label: "Measure a length", icon: "measureLength", key: keyText("measure-length"), words: "distance", run: () => startMeasure("distance"), enabled: () => armTool.peek() !== null },
    { id: "measure:perimeter", label: "Measure a perimeter", icon: "measurePerimeter", key: keyText("measure-perimeter"), words: "way round outline", run: () => startMeasure("perimeter"), enabled: () => armTool.peek() !== null },
    { id: "measure:area", label: "Measure an area", icon: "measureArea", key: keyText("measure-area"), words: "square feet", run: () => startMeasure("area"), enabled: () => armTool.peek() !== null },
    // AutoCAD's single object snaps, typed at a point prompt: END, MID, INT ... for the next point only.
    ...SNAP_OVERRIDES.map((o): Command => ({
      id: `snap-override:${o.kind}`,
      label: o.kind === "none" ? "No snap, next point" : `${o.label} snap, next point`,
      icon: "magnet",
      alias: o.alias,
      words: "osnap object snap override",
      run: () => armSnapOverride(o.kind),
    })),
    ...POINT_FILTERS.map((f): Command => ({
      id: `snap-override:filter-${f.axis}`,
      label: f.label,
      icon: "magnet",
      alias: f.alias,
      words: "osnap point filter coordinate filter",
      run: () => armPointFilter(f.axis),
    })),
    {
      id: "snap-override:tracking",
      label: TRACKING.label,
      icon: "magnet",
      alias: TRACKING.alias,
      words: "track tracking ortho temporary points",
      run: armTracking,
    },
    {
      id: "snap-override:tt",
      label: TEMP_TRACK.label,
      icon: "magnet",
      alias: TEMP_TRACK.alias,
      words: "osnap tracking temporary otrack",
      run: armTempTrack,
    },
    {
      id: "snap-override:from",
      label: FROM_POINT.label,
      icon: "magnet",
      alias: FROM_POINT.alias,
      words: "osnap offset base point",
      run: armFrom,
    },
    ...[MID_BETWEEN.alias, MID_BETWEEN.alt].map((alias): Command => ({
      id: `snap-override:${alias.toLowerCase()}`,
      label: alias === MID_BETWEEN.alias ? MID_BETWEEN.label : `${MID_BETWEEN.label} (${alias})`,
      icon: "magnet",
      alias,
      words: "osnap object snap midpoint between two",
      run: armMidBetween,
    })),
    ...placeCommands(),
    ...settingCommands(),
    // The right panel's Next card, by its own words: "next" or "access panel" finds the step it offers now.
    // With the keys alone the card was some forty Tabs from the plan (keys-only walk, fault 43).
    ...nextStepCommand(),
    forward("place-floor-plan", "Place floor plan", "image", "[data-underlay-proxy]", { words: "underlay pdf dxf cad image import" }),
    forward("calibrate", "Calibrate Drawing Scale", "pageScale", "[data-calibrate-start]", { words: "scale measure" }),
    forward("notes-frame", "Keynotes frame", "notes", "[data-add-notes]", { key: "N", words: "notes frame" }),
    forward("marker", "Keynote", "marker", "[data-place-marker]", { key: MARKER_KEY, words: "mk marker balloon bubble" }),
    forward("group", "Group", "group", "[data-group-pick]", { key: keyText("group") }),
    forward("ungroup", "Ungroup", "ungroup", "[data-ungroup-pick]", { key: keyText("ungroup") }),
    forward("delete", "Delete selection", "trash", "[data-delete-selected]", { key: keyText("delete"), words: "remove erase" }),
    forward("issue", "Issue", "filePdf", "#print-set", { words: "issue pdf set revision export" }),
    forward("print", "Print", "print", '#head-menu-share [data-head-item="export-print"]', { key: keyText("print"), words: "printer paper pdf page set" }),
    forward("save", "Save now", "save", "#save-plot", { key: keyText("save") }),
    forward("new-project", "New / Import", "folderPlus", "[data-empty-create]", { words: "create job new project document import" }),
    forward("open-plt", "Open another Document", "folder", "[data-open-another]", { words: "open job project document file plt" }),
    forward("add-sheet", "Add a Page", "plus", "[data-add-sheet]", { words: "new page sheet" }),
    forward("duplicate-sheet", "Duplicate this Page", "sheet", "[data-duplicate-sheet]", { words: "copy floor sheet" }),
    {
      // Bughunt 23: plan Pages added out of floor order number P2, P1, 1, 2 ... in one step.
      id: "plans-by-floor",
      label: "Number plan Pages by floor",
      icon: "sheet",
      words: "renumber order floors sort parking level roof sheets",
      run: () => {
        numberPlansByFloor("B");
      },
      enabled: () => {
        const doc = sheetHost.peek()?.document();
        return doc ? plansOutOfFloorOrder(doc.sections, "B") : false;
      },
    },
    { id: "full-screen", label: "Full screen", icon: "expand", key: keyText("full-screen"), words: "fullscreen browser bars hide focus", run: () => void toggleFullScreen() },
    {
      id: "shortcuts",
      label: "Keyboard shortcuts",
      icon: "keyboard",
      key: keyText("shortcuts"),
      alias: "?",
      words: "help keys hotkeys shortcut sheet f1",
      run: () => document.querySelector<HTMLElement>("[data-open-shortcuts]")?.click(),
    },
    panel("sheets", "Pages", "pages", keyText("pane-1"), "sheets"),
    panel("search", "Search text", "search", keyText("find"), "find words tag room keynote"),
    panel("layers", "Layers", "layers", keyText("pane-2")),
    panel("stencil", "Blocks", "block", keyText("pane-3"), "stencil template libraries"),
    panel("schedules", "Schedules", "table", keyText("pane-4")),
    panel("typicals", "Typicals", "typical", keyText("pane-5"), "edc library detail cable types mounting heights"),
    // What he does there, so Search finds it by the job (bughunt 21): "backbone", "land all", "rack".
    panel("closets", "Closets", "network", keyText("pane-6"), "riser backbone fiber rack land all send to closet mdf idf building campus"),
    panel("links", "Links", "route", keyText("pane-7")),
    panel("notes", "Keynotes", "notes", keyText("pane-8"), "notes markers"),
    panel("markups", "Annotations", "annotations", keyText("pane-9")),
    panel("history", "History", "history"),
    // Keeps the old "zoom:Fit sheet" id; "sheet" still finds it.
    { ...zoom("Fit page", () => cameraApi.peek()?.apply("fit-sheet"), keyText("fit-sheet")), id: "zoom:Fit sheet", words: "zoom view sheet" },
    zoom("Fit width", () => cameraApi.peek()?.apply("fit-width"), keyText("fit-width")),
    zoom("Fit height", () => cameraApi.peek()?.apply("fit-height"), keyText("fit-height")),
    zoom("Zoom to 100%", () => applyZoomChoice("actual")),
    zoom("Zoom in", () => cameraApi.peek()?.step(1), keyText("zoom-in")),
    zoom("Zoom out", () => cameraApi.peek()?.step(-1), keyText("zoom-out")),
    // AutoCAD's ZOOM Extents (Z, E): "Zooms to display the maximum extents of all objects."
    zoom("Zoom extents", () => { if (cameraApi.peek()?.extents?.() === false) sheetHost.peek()?.say("Nothing drawn to zoom to"); }, undefined, { alias: ZOOM_EXTENTS_ALIAS, words: "z e all everything drawing whole plan" }),
    // AutoCAD's ZOOM Previous (Z, P): "Zooms to display the previous view. You can restore up to 10 previous views."
    zoom("Zoom previous", () => { if (cameraApi.peek()?.previous?.() === false) sheetHost.peek()?.say("No previous view"); }, undefined, { alias: ZOOM_PREVIOUS_ALIAS, words: "z p back last before undo view" }),
    {
      id: "snap",
      label: "Snap on or off",
      icon: "magnet",
      words: "snapping toggle",
      run: () => {
        const next = !statusFacts.get().snapOn;
        const slot = setSnap.peek();
        if (slot) slot(next);
        else statusFacts.set({ ...statusFacts.get(), snapOn: next });
      },
    },
    { id: "object-track", label: "Snap tracking on or off", icon: "crosshair", words: "object snap tracking otrack line up", key: keyText("object-track"), run: toggleObjectTrack },
    { id: "polar-track", label: "Polar tracking on or off", icon: "draftingCompass", words: "polar tracking angle guides", key: keyText("polar-track"), run: togglePolarTrack },
    { id: "ortho", label: "Ortho on or off", icon: "draftingCompass", words: "ortho orthogonal square horizontal vertical orthomode", key: keyText("ortho"), run: toggleOrtho },
    ...(extra ?? []),
  ];
}

/**
 * Rayon's ranking, close enough: the exact shortcut first ("l" is Line), then
 * names that start with what he typed, then words inside names, then anything
 * that contains it. Disabled actions sink to the bottom but stay findable.
 */
/** True when `q` (lower case) is one of the command's AutoCAD names. */
function namedAs(command: Command, q: string): boolean {
  return (command.alias ?? "").toLowerCase() === q || (command.aliases ?? []).some((name) => name.toLowerCase() === q);
}

export function searchCommands(query: string, limit = 5): Command[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return [];
  }
  const terms = q.split(/\s+/);
  const scored = allCommands()
    .map((command) => {
      const label = command.label.toLowerCase();
      const key = (command.key ?? "").toLowerCase();
      const named = label.split(/\s+/);
      const extra = (command.words ?? "").toLowerCase().split(/\s+/);
      const words = [...named, ...extra];
      let score = 0;
      if (key === q || namedAs(command, q)) score = 100;
      else if (label.startsWith(q)) score = 80 - label.length / 100;
      else if (named.some((word) => word.startsWith(q))) score = 60 - label.length / 100;
      // A word he can't see on the row comes after one he can: "picture" ran Wipeout, not Place Picture (KAL-972).
      else if (extra.includes(q)) score = 55.5 - label.length / 100;
      else if (extra.some((word) => word.startsWith(q))) score = 54 - label.length / 100;
      // Two words ("move plan", "cable sched"): each one starts a word of the name or its extra words.
      else if (terms.length > 1 && terms.every((term) => words.some((word) => word.startsWith(term)))) score = 55 - label.length / 100;
      else if (label.includes(q)) score = 40;
      if (score > 0 && command.enabled && !command.enabled()) score -= 30;
      // One he ran lately comes first among names that match as well (command-history.ts).
      if (score > 0 && score < 100) score += recentBoost(command.id);
      return { command, score };
    })
    .filter((item) => item.score > 0);
  const things = finder?.(query) ?? [];
  found = things.map((item) => item.command);
  return [...scored, ...things].sort((a, b) => b.score - a.score).slice(0, limit).map((item) => item.command);
}

/**
 * The one action whose short name is exactly what he typed: its key ("L") or
 * its AutoCAD name ("RO", "DIM"). Space runs only this, as in AutoCAD; any
 * other Space is a space, so "move plan" can be typed (UI audit 9, Left 1).
 */
export function exactShortName(query: string): Command | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  const hits = allCommands().filter((command) => (command.key ?? "").toLowerCase() === q || namedAs(command, q));
  return hits.find((command) => !command.enabled || command.enabled()) ?? hits[0];
}

/**
 * What Space runs. A whole word that also starts a longer name types on: "Replace floor plan" ran Replace
 * at its first space and put the rest in Search text (KAL-1016). Enter still runs it.
 */
export function spaceRuns(query: string): Command | undefined {
  const hit = exactShortName(query);
  const q = `${query.trim().toLowerCase()} `;
  if (hit && q.length > 4 && allCommands().some((command) => command !== hit && command.label.toLowerCase().startsWith(q) && (!command.enabled || command.enabled()))) return undefined;
  return hit;
}

export function commandById(id: string): Command | undefined {
  return allCommands().find((command) => command.id === id) ?? found.find((command) => command.id === id);
}

/** A single snap is not a command: Space still repeats the one before it. */
function lastCommandId(): string | null {
  return chromeState().lastCommand ?? null;
}

/** Runs a command and remembers it for Space. Returns false when it cannot run now. */
export function runCommand(command: Command): boolean {
  if (command.enabled && !command.enabled()) {
    return false;
  }
  rememberCommand(command.id);
  setChromeState({ commandLine: { open: false, query: "", active: 0 }, lastCommand: command.id.startsWith("snap-override:") ? lastCommandId() : command.id.startsWith("panel:") || command.id.startsWith("find:") ? null : command.id });
  command.run();
  return true;
}
