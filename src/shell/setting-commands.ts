import type { Command } from "./command-registry.ts";
import type { IconName } from "./icons.ts";
import { openMore, openRailWindow, revealPhoneProps } from "./rail-more.ts";
import { setChromeState } from "./chrome-state.ts";

/**
 * The find box's settings (right-rail redesign, 2026-10-07). The rail moved
 * rare settings into the Project window, More and the dock, so Search
 * (Ctrl K) finds every one of them by name and takes him to it: it opens the
 * window or the More popover the field lives in and puts the caret there.
 */

type Spot = { readonly id: string; readonly label: string; readonly icon: IconName; readonly at: string; readonly words: string };

const SPOTS: readonly Spot[] = [
  { id: "project-name", label: "Project name", icon: "file", at: '[data-pp-edit="project-name"]', words: "rename job title settings" },
  { id: "project-symbol", label: "Symbol size", icon: "block", at: '[data-pp-edit="project-symbol"]', words: "device block size project settings" },
  { id: "project-tag", label: "Tag size", icon: "text", at: '[data-pp-edit="project-tag"]', words: "tag height points project settings" },
  { id: "project-symbol-set", label: "Symbol set", icon: "block", at: "[data-pp-symbol-set]", words: "edc color line symbols project settings" },
  { id: "project-ink", label: "Symbol ink", icon: "print", at: "[data-pp-black-symbols]", words: "black color pdf print project settings" },
  { id: "project-paper", label: "Paper size", icon: "print", at: "[data-pp-paper]", words: "11x17 arch d sheet page size project settings" },
  { id: "project-licenses", label: "Verkada license term", icon: "ruler", at: "[data-project-window] [data-pc-license-years]", words: "licenses years 1 3 5 10 term bill of materials bom project settings" },
  { id: "project-rounding", label: "Cable length rounding", icon: "ruler", at: "[data-project-window] [data-pc-rounding]", words: "cable lengths round slack project settings" },
  { id: "project-closet-slack", label: "Closet slack", icon: "ruler", at: '[data-project-window] [data-allowance-key="closetSlackFt"]', words: "cable lengths allowance slack mdf idf telecom project settings" },
  { id: "project-device-slack", label: "Device slack", icon: "ruler", at: '[data-project-window] [data-allowance-key="deviceSlackFt"]', words: "cable lengths allowance slack block loop project settings" },
  { id: "project-ceiling-height", label: "Ceiling height", icon: "ruler", at: '[data-project-window] [data-allowance-key="ceilingFt"]', words: "cable lengths allowance drop mount height project settings" },
  { id: "project-floor-height", label: "Floor height", icon: "ruler", at: '[data-project-window] [data-allowance-key="floorToFloorFt"]', words: "cable lengths allowance floor to floor riser climb project settings" },
  { id: "project-cable-waste", label: "Extra for waste", icon: "ruler", at: '[data-project-window] [data-allowance-key="wastePct"]', words: "cable lengths allowance waste percent bom order project settings" },
  { id: "sheet-name", label: "Page name", icon: "sheet", at: '[data-pp-edit="sheet-name"]', words: "drawing title page sheet rename" },
  { id: "sheet-floor", label: "Floor", icon: "sheet", at: '[data-pp-edit="sheet-floor"]', words: "building level storey floor" },
  { id: "sheet-building", label: "Building of this plan", icon: "sheet", at: '[data-pp-edit="sheet-building"]', words: "building annex wing campus" },
  { id: "in-set", label: "In the set", icon: "sheet", at: "[data-pc-in-set]", words: "draft issue include" },
  { id: "for-record", label: "For Record stamp", icon: "sheet", at: "[data-for-record-set]", words: "record stamp red" },
  { id: "underlay-display", label: "Floor plan display", icon: "image", at: "[data-underlay-tone]", words: "faded color underlay pdf" },
  { id: "underlay-opacity", label: "Underlay opacity", icon: "image", at: "[data-underlay-opacity]", words: "faded transparent floor plan pdf" },
  { id: "replace-plan", label: "Replace floor plan", icon: "image", at: "[data-underlay-replace]", words: "underlay pdf swap" },
  { id: "remove-plan", label: "Remove floor plan", icon: "trash", at: "[data-underlay-remove]", words: "underlay pdf take off" },
  { id: "trace", label: "Trace outline", icon: "polygon", at: "[data-trace-start]", words: "building outline photo aerial" },
  { id: "trace-print", label: "Photo on the PDF", icon: "print", at: "[data-trace-print]", words: "hide photo print trace aerial" },
  { id: "position", label: "Position on the plan", icon: "move", at: '[data-pp-edit="device-x"]', words: "x y width height exact numbers" },
  { id: "rotation", label: "Rotation", icon: "rotate", at: '[data-pp-edit="device-turn"]', words: "turn angle degrees" },
  { id: "view-angle", label: "Camera view angle", icon: "rotate", at: '[data-pp-edit="cone-zoom"]', words: "zoom lens degrees field of view varifocal wide tele set to" },
  { id: "shows-on", label: "Shows on", icon: "route", at: '[data-pp-sect="show-on"]', words: "where pages riser schedule jump" },
  { id: "network", label: "Network", icon: "network", at: '[data-pp-sect="network"]', words: "ip switch port vlan mac patch" },
  { id: "legend-rows", label: "Legend rows", icon: "list", at: '[data-rail-window="front-legend"]', words: "legend symbols show hide words" },
  { id: "cable-types", label: "Cable Types on the Legend", icon: "table", at: '[data-rail-window="front-cables"]', words: "cable codes legend" },
  { id: "abbreviations", label: "Abbreviations", icon: "list", at: '[data-rail-window="front-abbr"]', words: "codes legend meaning" },
  { id: "attached", label: "Attached documents", icon: "file", at: '[data-rail-window="front-attach"]', words: "cut sheets drawing list" },
  { id: "rfis", label: "Pending RFIs", icon: "file", at: '[data-rail-window="front-rfi"]', words: "rfi log questions" },
  { id: "revisions", label: "Revisions", icon: "history", at: "[data-rev-add]", words: "revision issue title block" },
];

function find(at: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  return document.querySelector<HTMLElement>(at);
}

/** Opens what holds the field (a window, a More popover), then puts the caret in it. */
export function goToSetting(at: string): void {
  const node = find(at);
  if (!node) return;
  const win = node.closest<HTMLElement>("[data-rail-window-pop]")?.dataset.railWindowPop;
  const more = node.closest<HTMLElement>("[data-rail-more-pop]")?.dataset.railMorePop;
  if (win) openRailWindow(win);
  else if (more) openMore(more);
  else revealPhoneProps(node);
  setChromeState({ flyout: null });
  requestAnimationFrame(() => {
    const again = find(at);
    if (!again) return;
    if (again.matches("[data-rail-window]")) {
      again.click();
      return;
    }
    const target = again.matches("input, select, textarea, button") ? again : again.querySelector<HTMLElement>("input, select, textarea, button");
    target?.focus({ preventScroll: false });
    // The value comes picked, as when Tab reaches it: type to replace it.
    if (target?.matches("input:not([type]), input[type=text]")) (target as HTMLInputElement).select?.();
    const row = again.closest<HTMLElement>(".pp-row, .pp-sect");
    row?.classList.add("is-found");
    window.setTimeout(() => row?.classList.remove("is-found"), 1600);
  });
}

export function settingCommands(): Command[] {
  return SPOTS.map((spot) => ({
    id: `setting:${spot.id}`,
    label: spot.label,
    icon: spot.icon,
    words: `setting ${spot.words}`,
    run: () => goToSetting(spot.at),
    enabled: () => find(spot.at) !== null,
  }));
}

/** The Project window and Saved tools on the dock, by name. */
export function placeCommands(): Command[] {
  return [{
    id: "setting:project",
    label: "Project settings",
    icon: "file",
    words: "setting job symbols tags paper",
    run: () => openRailWindow("project"),
  }, {
    id: "setting:tool-sets",
    label: "Saved tools",
    icon: "bookmarkPlus",
    words: "setting saved tools presets chest",
    run: () => setChromeState({ flyout: "g-sets" }),
  }];
}
