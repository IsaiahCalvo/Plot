import type { Sheet } from "../sheet.ts";
import { PANEL_SECTION, panelLayoutPages, type PanelSheetHost } from "../panel-sheets.ts";
import { tagSuffix, type PanelBuild } from "./build.ts";
import { doorWords, portOnBoard } from "./hand-build.ts";
import { ALL_PANELS, panelKeyOf, supplyStem } from "./hand.ts";
import { panelJob } from "./index.ts";

/**
 * His panel changes in words (slice 11), for the page card's "Your changes
 * on this page", the Links pane and `plot override list`: what he changed,
 * whether its item is still there, and the H Sheet that draws it.
 */

export type HandFacts = { readonly words: string; readonly used: boolean; readonly sheetIds: readonly string[] };

/** The H Sheet each panel is drawn on, by ACP Device id (the first panel of a Panel Type is the one drawn). */
export function panelSheetIds(host: PanelSheetHost & { readonly sections: readonly { readonly letter: string; readonly sheets: readonly Sheet[] }[] }): Map<string, string> {
  const pages = panelLayoutPages(host, () => null);
  const sheets = host.sections.find((section) => section.letter === PANEL_SECTION)?.sheets.filter((sheet) => sheet.kind === "detail") ?? [];
  const out = new Map<string, string>();
  pages.forEach((page, index) => {
    const sheet = sheets[index];
    if (page.kind === "type" && sheet) for (const build of page.type.builds) out.set(build.panel.device.id, sheet.id);
  });
  return out;
}

/** A reader for `panel/…` keys: each key and value in words, with its page. */
export function panelHandFacts(host: PanelSheetHost): (key: string, value: unknown) => HandFacts | null {
  const builds = new Map(panelJob(host).builds.map((build) => [build.panel.device.id, build] as const));
  const sheets = panelSheetIds(host as Parameters<typeof panelSheetIds>[0]);
  return (key, value) => {
    const at = panelKeyOf(key);
    if (!at) return null;
    const powerWords = (pick: unknown): string => (pick === "lifesafety" ? "LifeSafety Power" : "Altronix");
    if (at.kind === "power" && at.acpId === ALL_PANELS) return { words: `Power supplies: ${powerWords(value)} on every panel that has no pick of its own`, used: true, sheetIds: [] };
    const build = builds.get(at.acpId);
    const sheetIds = build && sheets.has(at.acpId) ? [sheets.get(at.acpId)!] : [];
    const gone = (words: string): HandFacts => ({ words, used: false, sheetIds: [] });
    if (!build) return gone("Panel change: an ACP no longer on the job");
    const tag = build.panel.tag;
    if (at.kind === "port") {
      const landing = build.landings.find((one) => one.door.id === at.doorId);
      if (!landing) return gone(`Moved door: a door that no longer lands on ${tag}`);
      const pin = value as { board?: string; port?: number };
      const asked = build.boards.find((one) => one.position === pin.board);
      const words = landing.board && landing.pinned ? portOnBoard(landing.board, landing.port) : `${asked ? portOnBoard(asked, pin.port ?? 0) : `board ${pin.board ?? "?"}, port ${pin.port ?? "?"}`} (not used: see the panel check)`;
      return { words: `Moved door: ${doorWords(landing.door)} to ${words}`, used: true, sheetIds };
    }
    if (at.kind === "supply") {
      const supply = build.supplies.find((one) => supplyStem(one.tag, tagSuffix(tag)) === at.stem);
      if (!supply) return gone(`Supply model: ${at.stem} on ${tag}, which no longer has it`);
      return { words: `Supply model: ${supply.tag} is ${supply.product.maker} ${supply.product.model}${supply.plot ? ` (Plot's: ${supply.plot.model})` : ""}`, used: true, sheetIds };
    }
    if (at.kind === "hidden") {
      const board = (build.hiddenBoards ?? []).find((one) => one.position === at.position);
      return board ? { words: `Hid board: ${board.position} (${board.product.model}) on ${tag}`, used: true, sheetIds } : gone(`Hid board: ${at.position} on ${tag}, which no longer has it`);
    }
    if (at.kind === "enclosure") return { words: `Enclosure: ${build.enclosure ? `${build.enclosure.maker} ${build.enclosure.model}` : String(value)} on ${tag}`, used: !!build.enclosure && build.enclosure.model === value, sheetIds };
    if (at.kind === "battery") {
      const own = build.batteryHand ? build.batteries.slice(0, build.batteryHand.own) : [];
      const first = own[0];
      return build.batteryHand ? { words: `Batteries: ${own.length} x ${first ? `${[first.maker, first.model].filter(Boolean).join(" ") || "battery"}, ${first.volts} V ${first.ah} Ah` : "none"} on ${tag}`, used: true, sheetIds } : gone(`Batteries on ${tag} that Plot can't use`);
    }
    if (at.kind === "power") return { words: `Power supplies: ${powerWords(value)} on ${tag}`, used: true, sheetIds };
    if (at.kind === "elevatorRoom") return build.elevators?.length ? { words: `Elevator controller room: ${String(value)} for ${(build.elevatorTags ?? []).join(", ")} on ${tag}`, used: true, sheetIds: [] } : gone(`Elevator controller room on ${tag}, which has no elevator controller`);
    const added = [...build.boards, ...(build.hiddenBoards ?? [])].filter((one) => one.added);
    return added.length > 0 ? { words: `Added ${added.length === 1 ? "board" : "boards"}: ${added.map((one: PanelBuild["boards"][number]) => `${one.position} (${one.product.model})`).join(", ")} on ${tag}`, used: true, sheetIds } : gone(`Added boards on ${tag} that Plot can't use`);
  };
}
