import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { archiveMatches, archivePageHtml, archiveToolsHtml, bulkMenuHtml, docMenuHtml, docRowHtml, homeLoadErrorHtml } from "../src/shell/home-docs.ts";
import { nextSelection } from "../src/shell/home-ledger.ts";
import { movedIds } from "../src/shell/home-project-drag.ts";
import { renderShortcutSheetHtml } from "../src/shell/shortcuts.ts";
import { homeToastHtml, homeToastMs } from "../src/shell/home-toast.ts";
import { SELECT_SWAP } from "../src/shell/home-select-motion.ts";
import { pressEndsTyping } from "../src/shell/home-typing.ts";
import { teamRowsHtml } from "../src/shell/home-team.ts";
import type { LandingPlot } from "../src/sheet/chrome-ui.ts";

/** KAL-988: what Home shares with Survey works, moves and looks as Survey's does. */
const css = readFileSync("src/styles/home.css", "utf8");
const main = readFileSync("src/main.ts", "utf8");
const tooltip = readFileSync("src/shell/tooltip.ts", "utf8");
const plot = { path: "Adelphi/Security.plt", name: "Security.plt", projectName: "Security", jobFolder: "Adelphi", modifiedAt: "2026-12-01T10:00:00Z" } as unknown as LandingPlot;

describe("picking rows", () => {
  const order = ["a", "b", "c", "d", "e"];
  it("a Shift click picks the run from the anchor and nothing else", () => {
    const first = nextSelection({ order, selected: new Set(["d", "e"]), anchor: "d", id: "b", mode: "run" });
    expect([...first.selected]).toEqual(["b", "c", "d"]);
    const second = nextSelection({ order, selected: first.selected, anchor: first.anchor, id: "e", mode: "run" });
    expect([...second.selected]).toEqual(["d", "e"]);
    expect(second.anchor).toBe("d");
  });
  it("Select mode adds the run to the rest", () => {
    expect([...nextSelection({ order, selected: new Set(["a", "d"]), anchor: "d", id: "e", mode: "range" }).selected].sort()).toEqual(["a", "d", "e"]);
  });
  it("shows each row's check in Select mode and once two are picked", () => {
    expect(docRowHtml(plot, { picked: false, canDelete: true })).toContain('data-home-check="');
    expect(css).toContain(".home-ledger-grid:not(.is-selecting) .home-row-check[class] { display: none; }");
    expect(css).toContain(".home-ledger:has([data-home-bulk-pane]) .home-ledger-grid:not(.is-selecting) .home-row-check[class] { display: flex; }");
  });
});

describe("the right-click menu", () => {
  it("acts on the whole selection when the row is one of several picked", () => {
    const html = bulkMenuHtml([plot, plot, plot], { canDelete: true, canShare: true });
    const words = [...html.matchAll(/<span>([^<]+)<\/span><\/button>/g)].map((each) => each[1]);
    expect(words).toEqual(["Duplicate", "Add labels…", "Export PDFs", "Invite people or copy link…", "Move to project…", "Copy to project…", "Delete 3 documents"]);
    expect(bulkMenuHtml([plot, plot], { canDelete: false, canShare: false })).not.toContain("Delete");
  });
  it("keeps Details for a phone, which has no Preview pane", () => {
    expect(docMenuHtml(plot, { canDelete: true })).toContain("home-phone-only");
    expect(css).toMatch(/\.home-phone-only,\s*#app \.home-menu \.home-phone-only \{ display: none; \}/);
  });
  it("holds Tab: the menu closes and its button takes the focus", () => {
    const keys = main.slice(main.indexOf("function bindHomeMenu("), main.indexOf("function openRowContextMenu("));
    expect(keys).toMatch(/event\.key === "Tab"\) \{[^}]*event\.preventDefault\(\);\s*closeHomeMenus\(\);\s*back\(\);/);
  });
});

describe("toasts", () => {
  it("keep Survey's clocks: a note 3s, trouble 9s, an Undo 5s for one file and 6s for more", () => {
    expect(homeToastMs({ text: "Saved" })).toBe(3000);
    expect(homeToastMs({ text: "No", kind: "error" })).toBe(9000);
    expect(homeToastMs({ text: "Careful", kind: "warn" })).toBe(9000);
    expect(homeToastMs({ text: "Moved to Archive", undo: "one" })).toBe(5000);
    expect(homeToastMs({ text: "Moved 2 documents to Archive", undo: "many" })).toBe(6000);
  });
  it("a click puts one away; a caution carries a triangle, not colour alone", () => {
    expect(homeToastHtml({ text: "Saved" })).toContain('data-tip="Dismiss"');
    expect(homeToastHtml({ text: "Careful", kind: "warn" })).toContain("home-toast-icon");
    expect(css).toMatch(/\.home-toast-action \{[^}]*text-decoration: underline;/);
  });
});

describe("tooltips", () => {
  it("hang under a Home or dialog control, 10px away, and show at once on Tab", () => {
    expect(tooltip).toContain('anchor.closest(TIP_BELOW) ? "bottom" : "top"');
    expect(tooltip).toContain("const GAP_PX = { top: 10, bottom: 10, left: 8, right: 8 } as const;");
    expect(tooltip).toContain('document.addEventListener("focusin", onFocusIn);');
  });
});

describe("projects", () => {
  it("a grip carries a project to its new place, by mouse or by arrows", () => {
    expect(movedIds(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(movedIds(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    const home = readFileSync("src/shell/home-project-page.ts", "utf8");
    expect(home).toMatch(/role="button" tabindex="0"[^>]*aria-label="Drag to rearrange"/);
    const drag = readFileSync("src/shell/home-project-drag.ts", "utf8");
    expect(drag).toContain('event.key === "ArrowUp" || event.key === "ArrowDown"');
    expect(drag).toContain('event.key === "Escape"');
  });
  it("the title renames where it stands: Enter saves, Escape backs out, leaving saves nothing", () => {
    const title = readFileSync("src/shell/home-project-title.ts", "utf8");
    expect(title).toContain('field.dataset.tip = "Click to rename"');
    expect(title).toContain('if (event.key === "Enter") commit();');
    expect(title).not.toContain('addEventListener("blur"');
  });
});

describe("Keyboard shortcuts", () => {
  it("is Survey's one list: 620px, 18px title, the one dialog x; one exit only", () => {
    const sheet = readFileSync("src/styles/edit-mode.css", "utf8");
    expect(renderShortcutSheetHtml()).toContain('class="rw-x" data-shortcut-close aria-label="Close keyboard shortcuts"');
    expect(sheet).toContain("width: min(620px, calc(100vw - 32px));");
    expect(sheet).toMatch(/\.keys-dialog > \.about-head h2 \{[^}]*font: 700 18px/);
    expect(sheet).not.toContain("is-leaving-keys");
  });
  it("opened from Help, hands the focus back to your picture", () => {
    expect(main).toMatch(/data-home-help\]"\)\) \{[^}]*data-home-profile-chip\]"\)\?\.focus/);
  });
});

describe("Manage team and the drive windows", () => {
  it("lists the owner first, names the creator, and escapes names", () => {
    const person = (userId: string, name: string, role: "Owner" | "Editor", creator = false) => ({ userId, name, role, creator, email: "", added: null });
    const view = { sort: { key: "default", dir: "asc" }, query: "", selecting: false, picked: new Set<string>(), canManage: true, busy: false } as const;
    const html = teamRowsHtml({ people: [person("u2", "Ana <b>", "Editor"), person("u1", "Lee Park", "Owner", true)], invites: [] }, view);
    expect(html.indexOf("Lee Park")).toBeLessThan(html.indexOf("Ana"));
    expect(html).toContain("<b>Ana &lt;b&gt;</b>");
    expect(html).toContain("<b>Lee Park · creator</b>");
    expect(html).toContain(">Owner</span>");
    expect(teamRowsHtml({ people: [], invites: [] }, view)).toContain("No one matches your search.");
  });
  it("both drive windows stand in Home's one dialog: its x, its exit, its focus back", () => {
    for (const file of ["src/shell/onedrive-modal.ts", "src/shell/google-drive-picker.ts"]) {
      const text = readFileSync(file, "utf8");
      expect(text).toContain("openHomeDialog({");
      expect(text).not.toContain('createElement("dialog")');
    }
    const drive = readFileSync("src/styles/onedrive.css", "utf8");
    expect(drive).toContain(".home-drive-list.is-steady { display: block; height: 220px; }");
  });
  it("New / Import holds still while it works", () => {
    const text = readFileSync("src/shell/home-import.ts", "utf8");
    expect(text).toContain("dialog.hold(");
    expect(text).not.toContain("autofocus");
  });
});

describe("typing on Home", () => {
  it("the first press elsewhere only ends the typing; openers, fields and Clear search work at once", () => {
    const search = { contains: (node: unknown) => node === field };
    const field = { matches: () => true, closest: (sel: string) => (sel.includes(".home-search") ? search : null) } as unknown as Element;
    const other = (opens: boolean) => ({ closest: () => (opens ? {} : null) }) as unknown as Element;
    expect(pressEndsTyping(field, other(false))).toBe(field);
    expect(pressEndsTyping(field, other(true))).toBeNull();
    expect(pressEndsTyping(field, field)).toBeNull();
    expect(pressEndsTyping({ matches: () => false } as unknown as Element, other(false))).toBeNull();
    const text = readFileSync("src/shell/home-typing.ts", "utf8");
    for (const part of ["[aria-haspopup]", "[data-landing-start]", ".home-empty button"]) expect(text).toContain(part);
  });
});

describe("motion", () => {
  it("Select mode's buttons swap in Survey's 200ms, and the Preview opens as it shuts", () => {
    expect(SELECT_SWAP).toEqual({ ms: 200, easing: "cubic-bezier(0.45, 0, 0.55, 1)", small: "0.6" });
    expect(main).toContain("swapSelectButtons(render);");
    const open = main.slice(main.indexOf("function glidePreview"), main.indexOf("function pickHomeDocument"));
    expect(open.indexOf('card.style.transition = "none"')).toBeLessThan(open.lastIndexOf('classList.add("is-shut")'));
  });
});

describe("Archive", () => {
  const plots = [{ path: "/a.plt", name: "A" }, { path: "/b.plt", name: "B" }].map((each) => ({ ...each, modifiedAt: "2026-12-01", bytes: 1 })) as never as Parameters<typeof archivePageHtml>[0];
  const view = (over: object = {}) => ({ query: "", sort: "archived" as const, selectMode: false, selected: new Set<string>(), picked: null, archivedAt: { "/a.plt": "2026-12-01", "/b.plt": "2026-12-02" }, ...over });
  const order = (over: object) => archiveMatches(plots, view(over)).map((plot) => plot.path).join(" ");

  it("sorts by its Name and Archived heads, each way", () => {
    expect(order({})).toBe("/b.plt /a.plt");
    expect(order({ dir: "asc" })).toBe("/a.plt /b.plt");
    expect(order({ sort: "name" })).toBe("/a.plt /b.plt");
    expect(order({ sort: "name", dir: "desc" })).toBe("/b.plt /a.plt");
    expect(archivePageHtml(plots, view())).toContain('data-home-archive-col="archived" aria-pressed="true"');
  });

  it("shuts its Preview with Survey's ×, and while selecting, without taking it off the page mid-glide", () => {
    expect(archivePageHtml(plots, view())).toContain('aria-label="Close preview"');
    expect(archivePageHtml(plots, view())).not.toContain("is-shut");
    for (const over of [{ previewClosed: true }, { selectMode: true }]) expect(archivePageHtml(plots, view(over))).toMatch(/has-preview is-shut[^]*<aside [^>]*inert/);
  });

  it("shows Restore and Delete forever as the Documents bar does its own, off until something is picked", () => {
    expect(archiveToolsHtml(view({ selectMode: true }), 2)).toMatch(/restore-selected aria-label="Restore" data-tip="Restore" disabled>[^]*is-danger" data-home-archive-forever-selected aria-label="Delete forever" data-tip="Delete forever" disabled>/);
  });

  it("asks once, names what goes, and holds the question while it deletes", () => {
    const ask = main.slice(main.indexOf("function deleteForever("), main.indexOf("function archiveWithUndo("));
    expect(ask).toContain('`Delete "${docName(plots[0]!)}" forever?`');
    expect(ask).toContain('busy: "Deleting…"');
    expect(readFileSync("src/shell/home-dialog.ts", "utf8")).toContain("dialog.hold(true)");
  });
});

describe("a list that could not load", () => {
  it("says so with Try again, and keeps the files already on screen", () => {
    expect(homeLoadErrorHtml("documents")).toMatch(/role="alert"[^]*Couldn't load documents\. Check your connection and try again\.[^]*Try again</);
    const list = main.slice(main.indexOf("async function refreshAllPlots("), main.indexOf("function fileNameFromRelativePath("));
    expect(list).toContain("state.plotsFailed = true;");
    expect(list).not.toContain("state.plots = [];");
  });
});
